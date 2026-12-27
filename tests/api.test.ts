import test from "node:test";
import assert from "node:assert/strict";
import { demo, config } from "../demo";
import { app } from "../api/app";
test("Postgres exam lifecycle", async (t) => {
  const { pg, api, db } = await demo();
  t.after(() => pg.close());
  async function call(
    path: string,
    cookie = "",
    body?: unknown,
    status = 200,
    method = body ? "POST" : "GET",
  ) {
    const res = await api.request(
      "/api/" + path,
      {
        method,
        headers: {
          cookie,
          origin: config.ORIGIN,
          "content-type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      },
      config,
    );
    assert.equal(res.status, status, path + " returned " + res.status);
    return status === 302
      ? res.headers.get("set-cookie")!.split(";")[0]
      : (res.json() as any);
  }
  const student = await call("local/student", "", {}, 302),
    admin = await call("local/admin", "", {}, 302),
    other = await call("local/other", "", {}, 302);
  await t.test("identity and isolation", async () => {
    assert.equal(
      (await call("me", student)).id,
      (await call("me", await call("local/student", "", {}, 302))).id,
    );
    await call("admin/data", student, undefined, 403);
    await call("me", "", undefined, 401);
    assert.equal(
      (
        await app(() => db).request(
          "/api/local/admin",
          {
            method: "POST",
            headers: {
              origin: config.ORIGIN,
              "content-type": "application/json",
            },
          },
          config,
        )
      ).status,
      401,
    );
    assert.equal(
      (
        await api.request(
          "/api/auth/logout",
          { method: "POST", headers: { cookie: student } },
          config,
        )
      ).status,
      403,
    );
  });
  const { subjects } = await call("catalog", student);
  assert.equal(subjects.length, 5);
  const start = {
    id: crypto.randomUUID(),
    subject: subjects[0].id,
    minutes: 1,
    total: 5,
  };
  const path = "attempts/" + start.id;
  await t.test("pool and input limits", async () => {
    for (const change of [
      { minutes: 0 },
      { total: 0 },
      { total: 6 },
      { subject: subjects[1].id },
    ])
      await call("attempts", student, { ...start, ...change }, 400);
  });
  await call("attempts", student, start);
  await call("attempts", student, start);
  const a = await call(path, student),
    items = a.items;
  await t.test("stable snapshot, no keys", async () => {
    assert.equal(new Set(items.map((v: any) => v.body)).size, 5);
    assert.deepEqual(items, (await call(path, student)).items);
    assert(!JSON.stringify(items).match(/correct|explanation|ordering/));
    await call(path, other, undefined, 404);
  });
  const url = path + "/answers/" + items[0].id;
  const answer = { selected: 1, flag: true, seq: 1 };
  await call(url, other, answer, 404, "PUT");
  await call(url, student, { ...answer, selected: 8 }, 409, "PUT");
  await call(url, student, answer, 200, "PUT");
  await call(url, student, answer, 200, "PUT");
  assert.equal((await call(path, student)).items[0].selected, 1);
  const result = await call(path + "/submit", student, {});
  assert.equal(result.score, Number(result.items[0].correct === 1));
  assert.deepEqual(
    result.items,
    (await call(path + "/submit", student, {})).items,
  );
  await call(url, student, { ...answer, seq: 2 }, 409, "PUT");
  await t.test("expiry finalizes on late write", async () => {
    const id = crypto.randomUUID();
    await call("attempts", student, { ...start, id });
    const p = "attempts/" + id;
    const first = (await call(p, student)).items[0];
    await db.tx((q) =>
      q(
        "update attempts set expires=clock_timestamp()-interval '1 second' where id=$1",
        id,
      ),
    );
    await call(p + "/answers/" + first.id, student, answer, 409, "PUT");
    assert.equal((await call(p, student)).score, 0);
    assert.equal((await call("history", student)).length, 2);
  });
  await t.test("draft import, review and version history", async () => {
    const { questions } = await call("admin/data", admin);
    const { status, ...v } = questions[0];
    await call("admin/question", admin, { ...v, body: "DEMO edited" });
    assert.deepEqual((await call(path, student)).items, result.items);
    const { id, revision, ...row } = v;
    const batch = (r: any, commit: boolean) =>
      call("admin/import", admin, {
        format: "json",
        text: JSON.stringify([r]),
        commit,
      });
    assert.equal(
      (await batch({ ...row, options: ["a", "A"] }, true)).errors.length,
      1,
    );
    assert.equal((await batch(row, false)).valid.length, 1);
    const csv = await call("admin/import", admin, {
      format: "csv",
      commit: false,
      text: `subject,source,topic,body,options,correct,explanation\n${row.subject},${row.source},DEMO,Q,"[""a"",""b""]",1,DEMO`,
    });
    assert.equal(csv.valid.length, 1);
    await batch(row, true);
    assert.equal((await call("catalog", student)).subjects[0].available, 4);
    await call("admin/review", admin, { id, revision: 2, status: "approved" });
    assert.equal((await call("catalog", student)).subjects[0].available, 5);
  });
  await call("auth/logout", student, {});
  await call("me", student, undefined, 401);
});
