import { neon, Client, NeonDbError } from "@neondatabase/serverless";
import { app } from "./app";
import type { Config } from "./core";
type Bindings = Config & {
  DATABASE_URL: string;
  LIMIT: { limit: (arg: { key: string }) => Promise<{ success: boolean }> };
};
const api = app((c) => ({
  // Fixed SQL batches need no persistent socket in the Worker.
  async batch(statements) {
    const url = (c.env as Bindings).DATABASE_URL.trim();
    let stage = "DB_URL";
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
        switch (e.code) {
          case "28P01":
          case "28000":
            stage = "DB_AUTH";
            break;
          case "42501":
            stage = "DB_PERMISSION";
            break;
          case "42P01":
          case "3D000":
            stage = "DB_SCHEMA";
            break;
          default:
            stage = e.sourceError ? "DB_NETWORK" : "DB_QUERY";
        }
      }
      // Never return raw driver errors, connection strings or SQL parameters.
      console.error("database_batch_failed", { stage, code: e instanceof NeonDbError && /^[0-9A-Z]{5}$/.test(e.code ?? "") ? e.code : undefined });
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
