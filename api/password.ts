import { z } from "zod";
import { base64url } from "jose";
import { setCookie, deleteCookie } from "hono/cookie";
import { check, type C } from "./core";

const username = z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,32}$/);
const password = z.string().min(6).max(128);
const newPassword = password.refine(p =>
  !/^(.)\1+$/.test(p) && !/^(123456(?:7890?)?|123123|password|qwerty|qwerty123|111111|000000|abcdef|iloveyou|admin123|12345678)$/i.test(p)
);
const random = () => base64url.encode(crypto.getRandomValues(new Uint8Array(32)));
async function digest(s: string) {
  return base64url.encode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));
}
function session(c: C, token: string) {
  setCookie(c, "session", token, {
    httpOnly: true, sameSite: "Lax", secure: c.env.ORIGIN.startsWith("https:"),
    path: "/", maxAge: 604800,
  });
}
// A fixed-length, domain-separated SHA-256 prehash avoids bcrypt's 72-byte
// truncation. The database stores only a unique salted bcrypt hash.
const prehash = (p: string) => digest("exam-atmos/password/v1\0" + p);
export async function register(c: C) {
  const data = z.strictObject({ name: z.string().trim().min(2).max(100), login: username, password: newPassword }).parse(await c.req.json());
  const recoveryCode = random(), token = random();
  const [[created]] = await c.var.db.batch([[
    `with profile as (
      insert into users(provider,sub,name,role) values('password',$1,$2,'student')
      on conflict(provider,sub) do nothing returning id
    ), credential as (
      insert into account_credentials(student,password_hash,recovery_digest)
      select id,crypt($3,gen_salt('bf',12)),$4 from profile returning student
    ) insert into sessions(token,student,expires)
      select $5,student,now()+interval '7 days' from credential returning student`,
    data.login, data.name, await prehash(data.password), await digest(recoveryCode), await digest(token),
  ]]);
  check(created, 409);
  session(c, token);
  return c.json({ login: data.login, recoveryCode }, 201);
}
export async function signIn(c: C) {
  const data = z.strictObject({ login: username, password }).parse(await c.req.json());
  const secret = await prehash(data.password);
  // Count attempts atomically before checking the hash, even across Worker locations.
  const [[result]] = await c.var.db.batch([[
    `with tried as (
      update account_credentials a set
        attempts=case when attempt_window<=now()-interval '1 minute' then 1 else attempts+1 end,
        attempt_window=case when attempt_window<=now()-interval '1 minute' then now() else attempt_window end
      from users u where u.id=a.student and u.provider='password' and u.sub=$1 and u.role='student'
        and (a.attempt_window<=now()-interval '1 minute' or a.attempts<8)
      returning a.student,a.password_hash
    ) select student,password_hash,
        crypt($2,coalesce(password_hash,gen_salt('bf',12)))=password_hash as valid
      from (select 1) dummy left join tried on true`, data.login, secret
  ]]);
  check(result?.valid && result.student, 401);
  const token = random();
  // A concurrent recovery cannot create a session from a superseded hash.
  const [[created]] = await c.var.db.batch([[
    `with verified as (
      update account_credentials set attempts=0 where student=$1 and password_hash=$2 returning student
    ) insert into sessions(token,student,expires)
      select $3,student,now()+interval '7 days' from verified returning student`,
    result.student, result.password_hash, await digest(token),
  ]]);
  check(created, 401);
  session(c, token);
  return c.json({ ok: true });
}
export async function recover(c: C) {
  const data = z.strictObject({
    recoveryCode: z.string().trim().regex(/^[A-Za-z0-9_-]{43}$/), password: newPassword,
  }).parse(await c.req.json());
  const replacement = random();
  const [[updated]] = await c.var.db.batch([[
    `with changed as (
      update account_credentials a set password_hash=crypt($2,gen_salt('bf',12)),
        recovery_digest=$3, attempts=0, attempt_window=now()
      from users u where u.id=a.student and u.provider='password' and u.role='student'
        and a.recovery_digest=$1 returning a.student,u.sub
    ), revoked as (
      delete from sessions s using changed c where s.student=c.student returning s.token
    ) select sub as login from changed`,
    await digest(data.recoveryCode), await prehash(data.password), await digest(replacement),
  ]]);
  check(updated, 401);
  deleteCookie(c, "session", { path: "/" });
  return c.json({ login: updated.login, recoveryCode: replacement });
}
