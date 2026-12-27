import type { Key } from "./i18n";
export class Failure extends Error {
  constructor(public status: number) {
    super("HTTP " + status);
  }
}
export function failureKey(e: unknown): Key {
  if (!(e instanceof Failure)) return "unavailable";
  switch (e.status) {
    case 401:
      return "loginAgain";
    case 403:
      return "forbidden";
    case 404:
      return "missing";
    case 409:
      return "changed";
    case 429:
      return "slow";
    default:
      return e.status >= 500 ? "unavailable" : "badInput";
  }
}
export async function request(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
) {
  let r: Response;
  try {
    r = await fetch("/api/" + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Failure(503);
  }
  if (!r.ok) throw new Failure(r.status);
  return r.redirected ? null : r.json();
}
export type Row = Record<string, any>;
export const go = (path = "") => {
  location.hash = path;
};
