import { HTTPException } from "hono/http-exception";
import type { Context } from "hono";
export type Query = (
  s: string,
  ...params: unknown[]
) => Promise<Record<string, any>[]>;
export type Statement = [sql: string, ...args: unknown[]];
export type DB = {
  batch: (statements: Statement[]) => Promise<Record<string, any>[][]>;
  tx: <T>(fn: (query: Query) => Promise<T>) => Promise<T>;
};
export type Config = {
  ORIGIN: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  // Server-only bootstrap for the owner; never embedded in the web bundle.
  ADMIN_EMAIL?: string;
  MAX_COUNT?: string;
  MAX_MINUTES?: string;
  POINTS?: string;
};
export type Env = {
  Bindings: Config;
  Variables: {
    db: DB;
    user: { id: string; role: string };
    loginStage?:
      "GOOGLE_TOKEN" | "GOOGLE_IDENTITY" | "SESSION" | `DB_${string}`;
  };
};
export type C = Context<Env>;
export function check(
  condition: unknown,
  status: 400 | 401 | 403 | 404 | 409 = 400,
): asserts condition {
  if (!condition) throw new HTTPException(status);
}
export function settings(c: C) {
  function limit(value: string | undefined, fallback: number, max: number) {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= max ? n : fallback;
  }
  return {
    count: limit(c.env.MAX_COUNT, 100, 500),
    minutes: limit(c.env.MAX_MINUTES, 180, 1440),
    points: limit(c.env.POINTS, 1, 1000),
  };
}
