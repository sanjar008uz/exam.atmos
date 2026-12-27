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
    DATABASE_URL:
      "psql 'postgresql://test:test@ep-test.example.neon.tech/neondb'",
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

test("Neon failures expose only fixed categories during session lookup", async (t) => {
  const env = {
    ORIGIN: "https://example.test",
    GOOGLE_CLIENT_ID: "test",
    GOOGLE_CLIENT_SECRET: "test",
    DATABASE_URL: "postgresql://test:private@ep-test.example.neon.tech/neondb",
    LIMIT: { limit: async () => ({ success: true }) },
  };
  let response: Response;
  t.mock.method(globalThis, "fetch", async () => response);
  const log = t.mock.method(console, "error", () => {});
  const cases = [
    [400, "28P01", "secret", "DB_AUTH"],
    [400, "42501", "secret", "DB_PERMISSION"],
    [400, "42703", "secret", "DB_SCHEMA"],
    [
      400,
      undefined,
      "password authentication failed for user secret",
      "DB_AUTH",
    ],
    [400, undefined, "endpoint not found: secret", "DB_ENDPOINT"],
    [400, undefined, "unknown secret", "DB_DRIVER"],
    [403, undefined, "secret", "DB_HTTP_CLIENT"],
    [503, undefined, "secret", "DB_HTTP_SERVER"],
  ] as const;
  for (const [status, code, message, expected] of cases) {
    response = Response.json({ code, message }, { status });
    const res = await worker.fetch(
      new Request(env.ORIGIN + "/api/me", {
        headers: { cookie: "session=invalid-connection-check" },
      }),
      env,
    );
    assert.equal(res.status, 500);
    assert.equal(res.headers.get("X-Exam-Check"), expected);
    assert.deepEqual(await res.json(), { error: 500 });
    assert.doesNotMatch(
      JSON.stringify(log.mock.calls.at(-1)?.arguments),
      /secret|private/,
    );
  }
});

test("Google callback labels the original 500 and rejects a replay without the flow cookie", async (t) => {
  const { generateKeyPair, exportJWK, SignJWT } = await import("jose");
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  const env = {
    ORIGIN: "https://example.test",
    GOOGLE_CLIENT_ID: "client",
    GOOGLE_CLIENT_SECRET: "private-secret",
    DATABASE_URL: "postgresql://test:private@ep-test.example.neon.tech/neondb",
    LIMIT: { limit: async () => ({ success: true }) },
  };
  let token: string | undefined;
  const log = t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (url: string | URL | Request) => {
    if (String(url).includes("/token")) {
      if (!token) throw new Error("private-token-error");
      return Response.json({ id_token: token });
    }
    if (String(url).includes("/certs"))
      return Response.json({ keys: [{ ...jwk, kid: "test" }] });
    return Response.json(
      { code: "42501", message: "private-database-error" },
      { status: 400 },
    );
  });
  for (const check of ["GOOGLE_TOKEN", "DB_PERMISSION"]) {
    const start = await worker.fetch(
      new Request(env.ORIGIN + "/api/auth/google/start"),
      env,
    );
    const params = new URL(start.headers.get("location")!).searchParams;
    const cookie = start.headers.get("set-cookie")!.split(";")[0];
    if (check === "DB_PERMISSION") {
      token = await new SignJWT({
        nonce: params.get("nonce"),
        email_verified: true,
        email: "private@example.test",
      })
        .setProtectedHeader({ alg: "RS256", kid: "test" })
        .setIssuer("https://accounts.google.com")
        .setSubject("example")
        .setAudience(env.GOOGLE_CLIENT_ID)
        .setIssuedAt()
        .setExpirationTime("1m")
        .sign(privateKey);
    }
    const url =
      env.ORIGIN +
      "/api/auth/google/callback?code=private-code&state=" +
      params.get("state");
    const first = await worker.fetch(
      new Request(url, { headers: { cookie } }),
      env,
    );
    assert.equal(first.status, 500);
    assert.deepEqual(await first.json(), { error: 500, check });
    assert.equal(first.headers.get("cache-control"), "no-store");
    assert.match(first.headers.get("set-cookie")!, /^flow=;.*Max-Age=0/i);
    assert.equal(first.headers.getSetCookie().length, 1);
    const replay = await worker.fetch(new Request(url), env);
    assert.equal(replay.status, 403);
    assert.deepEqual(await replay.json(), {
      error: 403,
      check: "FLOW_MISSING",
    });
  }
  assert.doesNotMatch(
    JSON.stringify(log.mock.calls.map((c) => c.arguments)),
    /private/,
  );
});
