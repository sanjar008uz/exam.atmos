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
  assert.ok(subjects.every((s: any) => typeof s.ready === 'boolean' && !('available' in s) && !('bank' in s) && s.topics.every((t: any) => !('available' in t))));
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
    assert.equal((await call("catalog", student)).subjects[0].ready, true);
    await call("admin/review", admin, { id, revision: 2, status: "approved" });
    assert.equal((await call("catalog", student)).subjects[0].ready, true);
  });
  await t.test(
    "weighted exams keep answers private until submission",
    async () => {
      const rules = { currentMax: 60, current: 48.15, minimum: 10, target: 4 };
      const exam = { ...start, id: crypto.randomUUID(), mode: "exam", rules };
      for (const change of [
        { rules: null },
        { minutes: null },
        { rules: { ...rules, current: 61 } },
        { rules: { ...rules, minimum: 41 } },
        { rules: { ...rules, current: 23.001 } },
      ])
        await call("attempts", other, { ...exam, ...change }, 400);
      await call("attempts", other, exam);
      await call("attempts", other, exam);
      await call(
        "attempts",
        other,
        { ...exam, rules: { ...rules, current: 25 } },
        409,
      );
      const p = "attempts/" + exam.id;
      const a = await call(p, other);
      assert.equal(a.result, null);
      assert.ok(!("correct" in a.items[0]));
      assert.deepEqual(
        await call(p + "/answers/" + a.items[0].id, other, answer, 200, "PUT"),
        { seq: 1 },
      );
      const finished = await call(p + "/submit", other, {});
      assert.equal(finished.result.sum, finished.score ? 56.15 : 48.15);
      assert.equal(finished.result.grade, 2);
      assert.deepEqual(
        (await call("history", other))[0].result,
        finished.result,
      );
    },
  );
  await t.test(
    "untimed topic practice gives feedback only for answered items",
    async () => {
      const topic = subjects[0].topics[0].topic;
      const practice = {
        ...start,
        id: crypto.randomUUID(),
        mode: "practice",
        minutes: null,
        total: 1,
        topic,
      };
      await call("attempts", other, practice);
      const p = "attempts/" + practice.id;
      const a = await call(p, other);
      assert.equal(a.expires, null);
      assert.equal(a.items[0].topic, topic);
      assert.equal(a.items[0].correct, null);
      const url = p + "/answers/" + a.items[0].id;
      const feedback = await call(url, other, answer, 200, "PUT");
      assert.ok(feedback.correct && feedback.explanation);
      await call(url, other, { ...answer, seq: 2, selected: 2 }, 409, "PUT");
      assert.equal((await call(p, other)).items[0].correct, feedback.correct);
      assert.ok((await call(p + "/submit", other, {})).finished);
      const stats = await call("summary", other);
      assert.equal(stats.exams, 1);
      assert.equal(stats.completed, 2);
      assert.equal(stats.recent[0], stats.average);
    },
  );
  await t.test(
    "profile isolation, validation and student deletion",
    async () => {
      const prefs = {
        displayName: "Student",
        year: 1,
        university: "TUIT",
        faculty: "Economics",
        language: "uz",
        theme: "dark",
        photo: null,
      };
      await call("profile", other, { ...prefs, role: "admin" }, 400, "PUT");
      await call("profile", other, prefs, 200, "PUT");
      assert.deepEqual((await call("me", other)).preferences, prefs);
      assert.equal((await call("me", student)).preferences, null);
      await call("profile", admin, { confirm: "DELETE" }, 403, "DELETE");
      await call("profile", other, { confirm: "" }, 400, "DELETE");
      await call("profile", other, { confirm: "DELETE" }, 200, "DELETE");
      await call("me", other, undefined, 401);
      await call("me", student);
    },
  );
  await t.test(
    "shared bank and institution links preserve question and attempt identities",
    async () => {
      const before = await call("admin/data", admin);
      const bank = before.subjects.find(
        (r: any) => r.name === "Amaliy matematika",
      );
      const faculty = before.faculties.find(
        (r: any) => r.name === "AKT sohasi Iqtisodiyot va Menejment",
      );
      const { id: uni } = await call("admin/catalog/universities", admin, {
        name: "New university",
        active: true,
      });
      let directory = await call("catalog", student);
      assert.ok(directory.universities.some((r: any) => r.id === uni));
      assert.ok(
        !directory.subjects.some((r: any) => r.university === "New university"),
      );
      await call(
        "admin/definitions/subjects",
        student,
        { names: ["Unauthorized"] },
        403,
      );
      assert.equal(
        (
          await call("admin/definitions/subjects", admin, {
            names: [
              " amaliy matematika ",
              "Another subject",
              "another subject",
            ],
          })
        ).added,
        1,
      );
      assert.equal(
        (
          await call("admin/definitions/faculties", admin, {
            names: [" AKT SOHASI IQTISODIYOT VA MENEJMENT "],
          })
        ).added,
        0,
      );
      const { id: f } = await call("admin/link/faculty_links", admin, {
        definition: faculty.id,
        university: uni,
        active: true,
      });
      const link = {
        definition: bank.id,
        faculty: f,
        kind: before.exam_types[0].id,
        active: true,
      };
      const { id: offering } = await call(
        "admin/link/subject_links",
        admin,
        link,
      );
      assert.equal(
        (await call("admin/link/subject_links", admin, link)).id,
        offering,
      );
      assert.notEqual(offering, bank.id);
      directory = await call("catalog", student);
      const shared = directory.subjects.find((r: any) => r.id === offering);
      assert.equal(shared.ready, true);
      assert.equal(shared.available, undefined);
      assert.equal(shared.bank, undefined);
      assert.deepEqual(
        shared.topics,
        directory.subjects.find((r: any) => r.id === bank.id).topics,
      );
      const exam = { ...start, id: crypto.randomUUID(), subject: offering };
      await call("attempts", student, exam);
      const p = "attempts/" + exam.id;
      const generated = await call(p, student);
      assert.equal(generated.items.length, 5);
      assert.deepEqual(
        new Set(generated.items.map((r: any) => r.body)),
        new Set(
          (await call("admin/data", admin)).questions
            .filter((r: any) => r.status === "approved")
            .map((r: any) => r.body),
        ),
      );
      await call("admin/link/subject_links", admin, {
        id: offering,
        active: false,
      });
      assert.ok(
        !(await call("catalog", student)).subjects.some(
          (r: any) => r.id === offering,
        ),
      );
      await call(
        "attempts",
        student,
        { ...exam, id: crypto.randomUUID() },
        400,
      );
      assert.deepEqual((await call(p, student)).items, generated.items);
      assert.equal(
        (await call("admin/data", admin)).questions.length,
        before.questions.length,
      );
      assert.deepEqual((await call(path, student)).items, result.items);
    },
  );
  await call("auth/logout", student, {});
  await call("me", student, undefined, 401);
});
