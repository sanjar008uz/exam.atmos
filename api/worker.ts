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
    const origin = new URL(req.url).origin;
    if (
      !origin.startsWith("https://") ||
      origin !== env.ORIGIN ||
      !env.GOOGLE_CLIENT_ID?.trim() ||
      !env.GOOGLE_CLIENT_SECRET?.trim() ||
      !env.DATABASE_URL?.trim()
    ) {
      return Response.json(
        { error: 503 },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    return api.fetch(req, env);
  },
};
