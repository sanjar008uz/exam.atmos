import test from "node:test";
import assert from "node:assert/strict";
import { demo, config } from "../demo";
import worker from "../api/worker";

test("personal accounts: case-insensitive login, hashed credentials, recovery and isolation", async (t) => {
  const { pg, api } = await demo();
  t.after(() => pg.close());
  const before = (await pg.query<{n:number}>("select count(*)::int n from users")).rows[0];
  async function call(path: string, body?: unknown, cookie = "", origin = config.ORIGIN) {
    return api.request("/api/" + path, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: { origin, "content-type": "application/json", cookie }
    }, config);
  }
  const account = { name: "Test Student", login: "Test_Student", password: "Sample!secure12" };
  assert.equal((await call("auth/register", {...account, password: "123456"})).status, 400);
  assert.equal((await call("auth/register", {...account, role: "admin"})).status, 400);
  assert.equal((await call("auth/register", account, "", "https://wrong.test")).status, 403);
  const registered = await call("auth/register", account);
  assert.equal(registered.status, 201);
  const session = registered.headers.get("set-cookie")!.split(";")[0];
  assert.match(registered.headers.get("set-cookie")!, /HttpOnly/i);
  const result = await registered.json() as { login: string; recoveryCode: string };
  assert.equal(result.login, "test_student");
  assert.equal(result.recoveryCode.length, 43);
  const saved = (await pg.query<{password_hash:string;recovery_digest:string}>("select password_hash,recovery_digest from account_credentials")).rows[0];
  assert.match(saved.password_hash, /^\$2[aby]\$12\$/);
  assert.notEqual(saved.password_hash, account.password);
  assert.notEqual(saved.recovery_digest, result.recoveryCode);
  assert.equal((await call("auth/register", {...account,login:"TEST_student"})).status,409);
  const me = await (await call("me", undefined, session)).json() as any;
  assert.equal(me.role, "student");
  assert.equal(me.login, "test_student");
  assert(!JSON.stringify(me).includes("password_hash"));
  assert.equal((await call("admin/users",undefined,session)).status,403);
  assert.equal((await call("auth/login", {login:account.login,password:"wrongpass"})).status,401);
  const login = await call("auth/login", {login:account.login,password:account.password});
  assert.equal(login.status,200);
  const secondSession = login.headers.get("set-cookie")!.split(";")[0];
  assert.equal((await (await call("me",undefined,secondSession)).json() as any).id,me.id);
  const recovery = await call("auth/recover",{recoveryCode:result.recoveryCode,password:"Changed!pass123"});
  assert.equal(recovery.status,200);
  const rotated = await recovery.json() as typeof result;
  assert.equal(rotated.login, "test_student");
  assert.notEqual(rotated.recoveryCode,result.recoveryCode);
  assert.equal((await call("me",undefined,session)).status,401);
  assert.equal((await call("me",undefined,secondSession)).status,401);
  assert.equal((await call("auth/recover",{recoveryCode:result.recoveryCode,password:"Changed!pass124"})).status,401);
  assert.equal((await call("auth/login",{login:account.login,password:account.password})).status,401);
  await pg.exec("update account_credentials set attempts=8, attempt_window=now()");
  assert.equal((await call("auth/login",{login:account.login,password:"Changed!pass123"})).status,401);
  await pg.exec("update account_credentials set attempt_window=now()-interval '2 minutes'");
  const renewed = await call("auth/login",{login:account.login,password:"Changed!pass123"});
  assert.equal(renewed.status,200);
  const cookie = renewed.headers.get("set-cookie")!.split(";")[0];
  assert.equal((await (await call("me",undefined,cookie)).json() as any).id, me.id);
  assert.equal((await call("catalog",undefined,cookie)).status,200);
  assert.equal((await pg.query<{n:number}>("select count(*)::int n from users")).rows[0].n,Number(before.n)+1);
});
test("credential endpoints fail closed when auth limit binding is missing or denied", async () => {
  const env = { ORIGIN:"https://example.test", GOOGLE_CLIENT_ID:"id", GOOGLE_CLIENT_SECRET:"secret", DATABASE_URL:"postgresql://demo:demo@example.test/demo", LIMIT:{limit:async()=>({success:true})} };
  const req=()=>new Request(env.ORIGIN+"/api/auth/login",{method:"POST"});
  assert.equal((await worker.fetch(req(),env)).status,503);
  assert.equal((await worker.fetch(req(),{...env,AUTH_LIMIT:{limit:async()=>({success:false})}})).status,429);
});
