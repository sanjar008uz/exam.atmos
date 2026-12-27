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
  async function flow(invalid = false) {
    const start = await api.request("/api/auth/google/start", {}, env);
    const query = new URL(start.headers.get("location")!).searchParams;
    const cookie = start.headers.get("set-cookie")!.split(";")[0];
    assert.equal(query.get("code_challenge_method"), "S256");
    assert(query.get("code_challenge"));
    const token = await new SignJWT({
      nonce: invalid ? "invalid" : query.get("nonce"),
      email_verified: true,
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
      env,
    );
    assert.equal(res.status, invalid ? 401 : 302);
  }
  const real = globalThis.fetch;
  try {
    await flow(true);
    await flow();
    await flow();
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(
    (await db.tx((q) => q("select id from users where provider='google'")))
      .length,
    1,
  );
});
