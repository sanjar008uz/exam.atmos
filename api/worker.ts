import { Client } from "@neondatabase/serverless";
import { app } from "./app";
import type { Config } from "./core";
type Bindings = Config & {
  DATABASE_URL: string;
  LIMIT: { limit: (arg: { key: string }) => Promise<{ success: boolean }> };
};
const api = app((c) => ({
  async tx(fn) {
    const client = new Client((c.env as Bindings).DATABASE_URL);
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
    return api.fetch(req, { ...env, ORIGIN: origin });
  },
};
