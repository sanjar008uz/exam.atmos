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
