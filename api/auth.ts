import { HTTPException } from "hono/http-exception";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { base64url, createRemoteJWKSet, jwtVerify } from "jose";
import { check, type C } from "./core";
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const random = () =>
  base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (s: string) =>
  base64url.encode(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
  );
const cookie = (c: C, maxAge: number) => ({
  httpOnly: true,
  sameSite: "Lax" as const,
  secure: c.env.ORIGIN.startsWith("https:"),
  path: "/",
  maxAge,
});
export async function login(
  c: C,
  provider: string,
  sub: string,
  name: string,
  email?: string,
  avatar?: string,
  role = "student",
) {
  const token = random(),
    digest = await hash(token);
  console.info("auth_login: database_write_started");
  await c.var.db.batch([
    [
      `with profile as (insert into users(provider,sub,name,email,avatar,role) values($1,$2,$3,$4,$5,$6)
on conflict(provider,sub) do update set name=excluded.name,email=excluded.email,avatar=excluded.avatar,updated_at=now() returning id)
insert into sessions(token,student,expires) select $7,id,now()+interval '7 days' from profile`,
      provider,
      sub,
      name,
      email ?? null,
      avatar ?? null,
      role,
      digest,
    ],
  ]);
  console.info("auth_login: database_write_completed");
  setCookie(c, "session", token, cookie(c, 604800));
  return c.redirect("/");
}
export async function authenticate(c: C) {
  const token = getCookie(c, "session");
  check(token, 401);
  const digest = await hash(token);
  const [[u]] = await c.var.db.batch([
    [
      "select u.id,name,email,avatar,role from users u join sessions s on s.student=u.id where token=$1 and expires>now()",
      digest,
    ],
  ]);
  check(u, 401);
  c.set("user", u as C["var"]["user"]);
}
export async function logout(c: C) {
  const digest = await hash(getCookie(c, "session")!);
  await c.var.db.batch([["delete from sessions where token=$1", digest]]);
  deleteCookie(c, "session", { path: "/" });
  return c.json({ ok: true });
}
function params(c: C) {
  check(
    c.env.GOOGLE_CLIENT_ID &&
      c.env.GOOGLE_CLIENT_SECRET &&
      c.env.ORIGIN.startsWith("https:"),
  );
  return {
    client_id: c.env.GOOGLE_CLIENT_ID,
    redirect_uri: c.env.ORIGIN + "/api/auth/google/callback",
  };
}
export async function start(c: C) {
  const state = random(),
    nonce = random(),
    verifier = random();
  setCookie(c, "flow", [state, nonce, verifier].join("."), cookie(c, 600));
  return c.redirect(
    "https://accounts.google.com/o/oauth2/v2/auth?" +
      new URLSearchParams({
        ...params(c),
        state,
        nonce,
        scope: "openid email profile",
        response_type: "code",
        code_challenge_method: "S256",
        code_challenge: await hash(verifier),
      }),
  );
}
export async function callback(c: C) {
  const [state, nonce, verifier] = (getCookie(c, "flow") || "").split(".");
  const code = c.req.query("code");
  check(
    state && state === c.req.query("state") && nonce && verifier && code,
    403,
  );
  deleteCookie(c, "flow", { path: "/" });
  console.info("oauth_callback: state_validated");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      ...params(c),
      client_secret: c.env.GOOGLE_CLIENT_SECRET,
      code,
      code_verifier: verifier,
      grant_type: "authorization_code",
    }),
  });
  console.info("oauth_callback: token_exchange", { status: res.status });
  check(res.ok, 401);
  const { id_token } = (await res.json()) as { id_token: string };
  const { payload: p } = await jwtVerify(id_token, keys, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: c.env.GOOGLE_CLIENT_ID,
    algorithms: ["RS256"],
    requiredClaims: ["exp", "iat", "sub"],
  }).catch(() => {
    throw new HTTPException(401);
  });
  check(
    p.sub &&
      p.nonce === nonce &&
      p.email_verified === true &&
      typeof p.email === "string",
    401,
  );
  console.info("oauth_callback: identity_validated");
  return login(
    c,
    "google",
    p.sub,
    String(p.name || "Talaba"),
    p.email,
    typeof p.picture === "string" &&
      p.picture.startsWith("https://lh3.googleusercontent.com/")
      ? p.picture
      : undefined,
  );
}
