import { neon, Client, NeonDbError } from "@neondatabase/serverless";
import { app } from "./app";
import type { Config } from "./core";
type Bindings = Config & {
  DATABASE_URL: string;
  LIMIT: { limit: (arg: { key: string }) => Promise<{ success: boolean }> };
};
// Neon HTTP errors do not always carry a SQLSTATE. Only publish fixed
// categories, never the driver message, identifiers or connection parameters.
function databaseFailure(e: NeonDbError) {
  switch (e.code) {
    case "28P01":
    case "28000":
      return "DB_AUTH";
    case "42501":
      return "DB_PERMISSION";
    case "3D000":
      return "DB_DATABASE";
    case "42P01":
    case "42703":
    case "3F000":
    case "42P10":
      return "DB_SCHEMA";
    case "53300":
    case "53400":
      return "DB_LIMIT";
    case "25006":
      return "DB_READ_ONLY";
    case "57014":
      return "DB_TIMEOUT";
    case "57P03":
      return "DB_UNAVAILABLE";
  }
  if (e.sourceError) return "DB_NETWORK";
  const msg = e.message;
  if (
    /password authentication failed|incorrect password|invalid password|authentication failed for user/i.test(
      msg,
    )
  )
    return "DB_AUTH";
  if (/database .*does not exist/i.test(msg)) return "DB_DATABASE";
  if (/role .*does not exist/i.test(msg)) return "DB_ROLE";
  if (
    /channel_binding|unsupported startup parameter|unsupported connection parameter/i.test(
      msg,
    )
  )
    return "DB_OPTIONS";
  if (
    /IP address|IP allow|IP not allowed|not allowed to connect|network access/i.test(
      msg,
    )
  )
    return "DB_ACCESS";
  if (
    /quota|compute time|exceeded the .* limit|too many connections/i.test(msg)
  )
    return "DB_LIMIT";
  if (
    /endpoint.*(disabled|suspend|inactive)|project.*(disabled|suspend|inactive)/i.test(
      msg,
    )
  )
    return "DB_UNAVAILABLE";
  if (/endpoint|hostname|host is not|project not found|SNI/i.test(msg))
    return "DB_ENDPOINT";
  if (/connection string|connection parameters|invalid url/i.test(msg))
    return "DB_URL";
  if (/timed out|timeout/i.test(msg)) return "DB_TIMEOUT";
  if (/connect to compute|connection refused|connection closed/i.test(msg))
    return "DB_CONNECT";
  if (/^Server error \(HTTP status 429\)/.test(msg)) return "DB_HTTP_LIMIT";
  if (/^Server error \(HTTP status 5\d\d\)/.test(msg)) return "DB_HTTP_SERVER";
  if (/^Server error \(HTTP status 4\d\d\)/.test(msg)) return "DB_HTTP_CLIENT";
  if (e.code?.startsWith("08")) return "DB_CONNECT";
  if (e.code === "XX000") return "DB_INTERNAL";
  if (e.code === "42601") return "DB_SYNTAX";
  return e.code ? "DB_SQL" : "DB_DRIVER";
}
const api = app((c) => ({
  // Fixed SQL batches need no persistent socket in the Worker.
  async batch(statements) {
    const url = (c.env as Bindings).DATABASE_URL.trim();
    let stage: `DB_${string}` = "DB_URL";
    try {
      const parsed = new URL(url);
      if (
        !["postgres:", "postgresql:"].includes(parsed.protocol) ||
        !parsed.hostname ||
        !parsed.username ||
        !parsed.password
      )
        throw new Error("Invalid database configuration");
      const sql = neon(url, {
        fetchOptions: { signal: AbortSignal.timeout(12000) },
      });
      stage = "DB_REQUEST";
      return await sql.transaction(
        statements.map(([text, ...args]) => sql.query(text, args)),
      );
    } catch (e) {
      if (stage === "DB_REQUEST" && e instanceof NeonDbError) {
        stage = databaseFailure(e);
      }
      // Never return raw driver errors, connection strings or SQL parameters.
      console.error("database_batch_failed", {
        stage,
        code:
          e instanceof NeonDbError && /^[0-9A-Z]{5}$/.test(e.code ?? "")
            ? e.code
            : undefined,
      });
      if (c.req.path === "/api/auth/google/callback")
        c.set("loginStage", stage);
      if (c.req.path === "/api/me") c.header("X-Exam-Check", stage);
      throw e;
    }
  },
  async tx(fn) {
    const client = new Client({
      connectionString: (c.env as Bindings).DATABASE_URL.trim(),
      connectionTimeoutMillis: 10000,
    });
    client.neonConfig.pipelineConnect = false;
    client.on("error", () => console.error("Neon connection interrupted"));
    await client.connect();
    try {
      await client.query("begin");
      const value = await fn(
        async (sql, ...args) => (await client.query(sql, args)).rows,
      );
      await client.query("commit");
      return value;
    } catch (e) {
      await client.query("rollback");
      throw e;
    } finally {
      await client.end();
    }
  },
}));
// Temporary, fixed production initialization. Remove after rollout.
// No request input is incorporated into SQL. No reference data is seeded.
const rolloutSQL = `do $release$ begin
    perform pg_advisory_xact_lock(44950704);
    if not exists(select from pg_attribute where attrelid='items'::regclass and attname='source_name' and not attisdropped) then
      -- Retain the displayed attribution even when a source is subsequently edited.
alter table items add column source_name text, add column citation text;
update items i set source_name=s.name,citation=s.citation
from question_versions v join sources s on s.id=v.source where v.id=i.version;
alter table items alter column source_name set not null, alter column citation set not null;

    end if;
    insert into migrations(version) values ('003.sql') on conflict do nothing;
    if not exists(select from migrations where version='004.sql') then
      perform i.source_name, i.citation from items i limit 0;
      -- Preserve existing attempts and Google identities. Old timed attempts stay on raw points.
alter table users add column if not exists preferences jsonb;
alter table attempts add column if not exists mode text not null default 'legacy'
  check(mode in ('legacy','exam','practice')),
  add column if not exists rules jsonb,
  add column if not exists topic text,
  alter column minutes drop not null,
  alter column expires drop not null;
alter table attempts add constraint attempt_clock check(
 (minutes is not null and expires is not null)
 or (mode='practice' and minutes is null and expires is null));
alter table attempts add constraint attempt_rules check ((mode='exam')=(rules is not null));

      insert into migrations(version) values ('004.sql');
    end if;
    perform u.preferences,a.mode,a.rules,a.topic from users u, attempts a limit 0;
    end $release$;`;
let initialized = false;
export default {
  async fetch(req: Request, env: Bindings) {
    if (
      !(
        await env.LIMIT.limit({
          key: req.headers.get("CF-Connecting-IP") || "unknown",
        })
      ).success
    )
      return new Response(null, { status: 429 });
    // Reject preview hosts and incomplete production settings before opening a session.
    const url = new URL(req.url);
    const origin = env.ORIGIN?.trim().replace(/\/$/, "");
    const issues: string[] = [];
    if (url.protocol !== "https:" || url.origin !== origin)
      issues.push("ORIGIN");
    for (const key of [
      "GOOGLE_CLIENT_ID",
      "GOOGLE_CLIENT_SECRET",
      "DATABASE_URL",
    ] as const) {
      if (!env[key]?.trim()) issues.push(key);
    }
    if (issues.length) {
      return Response.json(
        url.pathname === "/api/mode"
          ? { error: 503, check: issues }
          : { error: 503 },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    // Neon Console can copy a complete psql command. Extract just its URI.
    const raw = env.DATABASE_URL.trim();
    const uri =
      raw.match(/^(?:psql\s+)?(['"])(postgres(?:ql)?:\/\/[^\s'"]+)\1$/)?.[2] ??
      raw;
    if (origin === "https://exam-atmos.datateem.workers.dev" && !initialized) {
      try {
        const db = neon(uri, {
          fetchOptions: { signal: AbortSignal.timeout(15000) },
        });
        await db.transaction([
          db.query(rolloutSQL, []),
          db.query(
            "select u.preferences,a.rules,a.topic,a.mode,i.citation,i.source_name from users u, attempts a, items i limit 0",
            [],
          ),
        ]);
        initialized = true;
      } catch (error) {
        const stage =
          error instanceof NeonDbError ? databaseFailure(error) : "DB_CONNECT";
        console.error("schema_004_failed", { stage });
        return Response.json(
          { error: 503, check: stage },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
      }
    }
    const response = await api.fetch(req, {
      ...env,
      ORIGIN: origin,
      DATABASE_URL: uri,
    });
    if (initialized && url.pathname === "/api/mode")
      response.headers.set("X-Exam-Schema", "004");
    return response;
  },
};
