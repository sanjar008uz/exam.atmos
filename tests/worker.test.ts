import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../api/worker";
test("Worker checks HTTPS origin, bindings and rate limits before auth", async () => {
  const env = {
    ORIGIN: "https://example.test",
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "test",
    DATABASE_URL: "test",
    LIMIT: { limit: async () => ({ success: true }) },
  };
  const req = new Request(env.ORIGIN + "/api/mode");
  assert.deepEqual(await (await worker.fetch(req, env)).json(), {
    local: false,
  });
  for (const key of [
    "DATABASE_URL",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_CLIENT_ID",
    "ORIGIN",
  ]) {
    assert.equal((await worker.fetch(req, { ...env, [key]: "" })).status, 503);
  }
  assert.equal(
    (await worker.fetch(new Request("https://other.test/api/mode"), env))
      .status,
    503,
  );
  assert.equal(
    (
      await worker.fetch(req, {
        ...env,
        LIMIT: { limit: async () => ({ success: false }) },
      })
    ).status,
    429,
  );
});

test("Worker normalizes production origin consistently without disclosing values", async () => {
  const env = {
    ORIGIN: " https://example.test/ ",
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "hidden",
    DATABASE_URL: "private",
    LIMIT: { limit: async () => ({ success: true }) },
  };
  const mode = new Request("https://example.test/api/mode");
  assert.equal((await worker.fetch(mode, env)).status, 200);
  const start = await worker.fetch(
    new Request("https://example.test/api/auth/google/start"),
    env,
  );
  assert.equal(
    new URL(start.headers.get("location")!).searchParams.get("redirect_uri"),
    "https://example.test/api/auth/google/callback",
  );
  const bad = {
    ...env,
    ORIGIN: "https://example.test/path",
    GOOGLE_CLIENT_ID: " ",
  };
  const response = await worker.fetch(mode, bad);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    error: 503,
    check: ["ORIGIN", "GOOGLE_CLIENT_ID"],
  });
  assert.deepEqual(
    await (
      await worker.fetch(new Request("https://example.test/api/me"), bad)
    ).json(),
    { error: 503 },
  );
});

test("Worker looks up sessions over Neon HTTPS and rejects unknown sessions", async (t) => {
  const env = {
    ORIGIN: "https://example.test",
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "test",
    DATABASE_URL: "psql 'postgresql://test:test@ep-test.example.neon.tech/neondb'",
    LIMIT: { limit: async () => ({ success: true }) },
  };
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      results: [{ fields: [], rows: [], rowCount: 0, command: "SELECT" }],
    }),
  );
  const req = new Request(env.ORIGIN + "/api/me", {
    headers: { cookie: "session=invalid-connection-check" },
  });
  const response = await worker.fetch(req, env);
  assert.equal(response.status, 401);
  assert.equal(fetchMock.mock.callCount(), 1);
  const [url, init] = fetchMock.mock.calls[0].arguments as unknown as [
    string,
    RequestInit,
  ];
  assert.match(String(url), /^https:\/\//);
  assert.match(String(init.body), /join sessions/);
  assert.doesNotMatch(String(init.body), /invalid-connection-check/);
});
test("database setup diagnostics never expose a malformed secret", async () => {
  const env = {
    ORIGIN: "https://example.test",
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "test",
    DATABASE_URL: "private-invalid-url",
    LIMIT: { limit: async () => ({ success: true }) },
  };
  const res = await worker.fetch(
    new Request(env.ORIGIN + "/api/me", {
      headers: { cookie: "session=test" },
    }),
    env,
  );
  assert.equal(res.status, 500);
  assert.equal(res.headers.get("X-Exam-Check"), "DB_URL");
  assert.deepEqual(await res.json(), { error: 500 });
});
