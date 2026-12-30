import { neon, Client, NeonDbError } from "@neondatabase/serverless";
import { app } from "./app";
import type { Config } from "./core";
type Bindings = Config & {
  DATABASE_URL: string;
  AUTH_LIMIT?: { limit: (arg: { key: string }) => Promise<{ success: boolean }> };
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
    if (req.method === "POST" && /^\/api\/auth\/(register|login|recover)\/?$/.test(new URL(req.url).pathname)) {
      if (!env.AUTH_LIMIT) return Response.json({ error: 503 }, { status: 503, headers: { "Cache-Control": "no-store" } });
      if (!(await env.AUTH_LIMIT.limit({ key: req.headers.get("CF-Connecting-IP") || "unknown" })).success)
        return Response.json({ error: 429 }, { status: 429, headers: { "Cache-Control": "no-store" } });
    }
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
    return api.fetch(req, { ...env, ORIGIN: origin, DATABASE_URL: uri });
  },
};
