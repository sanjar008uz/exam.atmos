import test from "node:test";
import assert from "node:assert/strict";
import { demo, config } from "../demo";

test("admin analytics includes previously registered zero-attempt users and protects private records", async (t) => {
  const { api, pg, db } = await demo();
  t.after(() => pg.close());
  async function call(path: string, cookie = "", body?: unknown, status = 200) {
    const r = await api.request(
      "/api/" + path,
      {
        method: body ? "POST" : "GET",
        headers: {
          cookie,
          origin: config.ORIGIN,
          "content-type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      },
      config,
    );
    assert.equal(r.status, status, path);
    return status === 302
      ? r.headers.get("set-cookie")!.split(";")[0]
      : r.json();
  }
  const admin = await call("local/admin", "", {}, 302),
    student = await call("local/student", "", {}, 302);
  await db.batch([
    [
      "insert into users(provider,sub,name,email,created_at) values ('google','old-id','Earlier Member','earlier@example.test',now()-interval '90 days')",
    ],
  ]);
  for (const path of ["admin/analytics", "admin/users", "admin/attempts"]) {
    await call(path, "", undefined, 401);
    await call(path, student, undefined, 403);
  }
  const result = await call("admin/analytics", admin);
  assert.equal(result.metrics.users, 3);
  assert.equal(result.metrics.new_users, 2);
  assert.equal(result.metrics.attempts, 0);
  assert.equal(result.activity.length, 14);
  const first = await call("admin/users?search=earlier", admin);
  assert.equal(first.total, 1);
  assert.equal(first.rows[0].email, "earlier@example.test");
  assert.equal(first.rows[0].attempts, 0);
  for (const key of ["sub", "provider", "token", "preferences", "avatar"])
    assert.equal(key in first.rows[0], false);
  await call("admin/users?page=-1", admin, undefined, 400);
  await call("admin/attempts?status=invalid", admin, undefined, 400);
  assert.equal((await call("admin/users?page=1", admin)).rows.length, 0);
  const { subjects } = await call("catalog", student);
  const id = crypto.randomUUID();
  await call("attempts", student, {
    id,
    subject: subjects[0].id,
    total: 1,
    minutes: 10,
  });
  assert.equal((await call("admin/attempts?status=ongoing", admin)).total, 1);
  await call("attempts/" + id + "/submit", student, {});
  const completed = await call("admin/attempts?status=completed", admin);
  assert.equal(completed.total, 1);
  assert.equal(completed.rows[0].score, 0);
  assert.equal((await call("admin/analytics", admin)).metrics.completed, 1);
});
