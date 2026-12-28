import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { demo } from "../demo";
import { app } from "../api/app";
test("OIDC redirect, PKCE, signature, nonce and returning profile with simulated provider", async (t) => {
  const { pg, db } = await demo();
  t.after(() => pg.close());
  const api = app(() => db);
  const env = {
    ORIGIN: "https://example.test",
    GOOGLE_CLIENT_ID: "test-client",
    GOOGLE_CLIENT_SECRET: crypto.randomUUID(),
  };
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = await exportJWK(publicKey);
  async function flow(invalid = false, adminEmail?: string, verified = true) {
    const start = await api.request("/api/auth/google/start", {}, env);
    const query = new URL(start.headers.get("location")!).searchParams;
    const cookie = start.headers.get("set-cookie")!.split(";")[0];
    assert.equal(query.get("code_challenge_method"), "S256");
    assert(query.get("code_challenge"));
    const token = await new SignJWT({
      nonce: invalid ? "invalid" : query.get("nonce"),
      email_verified: verified,
      email: "test@example.test",
    })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer("https://accounts.google.com")
      .setSubject("same")
      .setAudience(env.GOOGLE_CLIENT_ID)
      .setIssuedAt()
      .setExpirationTime("1m")
      .sign(privateKey);
    globalThis.fetch = async (url) =>
      String(url).includes("certs")
        ? Response.json({ keys: [{ ...jwk, kid: "test" }] })
        : Response.json({ id_token: token });
    const res = await api.request(
      "/api/auth/google/callback?code=test&state=" + query.get("state"),
      { headers: { cookie } },
      { ...env, ADMIN_EMAIL: adminEmail },
    );
    assert.equal(res.status, invalid || !verified ? 401 : 302);
  }
  const real = globalThis.fetch;
  try {
    await flow(true);
    await flow();
    const [original] = await db.tx((q) =>
      q("select id,role from users where provider='google'"),
    );
    assert.equal(original.role, "student");
    await flow(false, "someone-else@example.test");
    assert.equal(
      (
        await db.tx((q) => q("select role from users where id=$1", original.id))
      )[0].role,
      "student",
    );
    await flow(false, "test@example.test", false);
    assert.equal(
      (
        await db.tx((q) => q("select role from users where id=$1", original.id))
      )[0].role,
      "student",
    );
    await flow(false, "test@example.test");
    assert.equal(
      (
        await db.tx((q) => q("select role from users where id=$1", original.id))
      )[0].role,
      "admin",
    );
    await flow();
    assert.equal(
      (
        await db.tx((q) => q("select role from users where id=$1", original.id))
      )[0].role,
      "admin",
    );
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(
    (await db.tx((q) => q("select id from users where provider='google'")))
      .length,
    1,
  );
});

test("callback rejects incomplete attempts before token exchange with only safe labels", async (t) => {
  const env = {
    ORIGIN: "https://example.test",
    GOOGLE_CLIENT_ID: "client",
    GOOGLE_CLIENT_SECRET: "private-secret",
  };
  const api = app(() => ({
    batch: async () => assert.fail("unexpected database write"),
    tx: async () => assert.fail("unexpected transaction"),
  }));
  const warn = t.mock.method(console, "warn", () => {});
  const network = t.mock.method(globalThis, "fetch", async () =>
    assert.fail("unexpected network call"),
  );
  const start = await api.request("/api/auth/google/start", {}, env);
  const cookie = start.headers.get("set-cookie")!.split(";")[0];
  const state = new URL(start.headers.get("location")!).searchParams.get(
    "state",
  );
  assert.ok(state);
  const good = "state=" + state + "&code=private-code";
  const cases = [
    ["", good, "FLOW_MISSING"],
    ["flow=partial", good, "FLOW_INVALID"],
    [cookie, "code=private-code", "STATE_MISSING"],
    [cookie, "state=different&code=private-code", "STATE_MISMATCH"],
    [cookie, "state=" + state + "&error=private-error", "PROVIDER_ERROR"],
    [cookie, "state=" + state, "CODE_MISSING"],
  ] as const;
  for (const [value, query, reason] of cases) {
    const res = await api.request(
      "/api/auth/google/callback?" + query,
      { headers: value ? { cookie: value } : {} },
      env,
    );
    assert.equal(res.status, 403);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.headers.get("set-cookie"), null);
    assert.deepEqual(await res.json(), { error: 403, check: reason });
    assert.deepEqual(warn.mock.calls.at(-1)?.arguments, [
      "oauth_callback: rejected",
      { reason },
    ]);
  }
  assert.equal(warn.mock.callCount(), cases.length);
  assert.equal(network.mock.callCount(), 0);
});
