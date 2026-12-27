export class Failure extends Error {
  constructor(public status: number) {
    super(
      status === 429
        ? "So‘rovlar ko‘p. Biroz kuting."
        : status === 401
          ? "Qayta kiring."
          : status === 409
            ? "Holat o‘zgardi. Sahifani yangilang."
            : status >= 500
              ? "Xizmat vaqtincha ishlamayapti."
              : "Ma’lumotlarni tekshiring.",
    );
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
