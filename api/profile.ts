import { z } from "zod";
import { deleteCookie } from "hono/cookie";
import { check, type C } from "./core";
import { mark } from "./exams";
import { normalizeCatalogName } from "../src/catalogSearch";
const text = z.string().trim().max(200);
const schema = z.strictObject({
  displayName: text.min(1),
  university: text,
  faculty: text,
  year: z.int().min(0).max(8),
  universityId: z.uuid().nullable().optional(),
  facultyId: z.uuid().nullable().optional(),
  subjectIds: z.array(z.uuid()).max(200).optional(),
  sharedSubjectIds: z.array(z.uuid()).max(200).optional(),
  curriculumIds: z.array(z.uuid()).max(200).optional(),
  personalSubjects: z.array(z.string().trim().min(1).max(120)).max(40).optional(),
  theme: z.enum(["system", "light", "dark"]),
  language: z.enum(["uz", "en", "ru"]),
  photo: z
    .string()
    .max(135000)
    .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/)
    .nullable(),
});
export async function update(c: C) {
  const value = schema.parse(await c.req.json());
  const row = await c.var.db.tx(async (q) => {
    const { universityId, facultyId, subjectIds } = value;
    const selected = [...new Set(subjectIds ?? [])];
    const shared = [...new Set(value.sharedSubjectIds ?? [])];
    if (shared.length) {
      check(universityId && (facultyId || value.faculty.trim()));
      const rows = await q("select id from subject_definitions where id=any($1::uuid[])",shared);
      check(rows.length===shared.length);
    }
    if (value.sharedSubjectIds) value.sharedSubjectIds=shared;
    check(!facultyId || universityId);
    const curriculum = [...new Set(value.curriculumIds ?? [])];
    check(!(selected.length || curriculum.length) || facultyId);
    if (value.personalSubjects) value.personalSubjects = [...new Set(value.personalSubjects)];
    if (universityId) {
      const [u] = await q("select name from universities where id=$1 and active", universityId);
      check(u);
      value.university = u.name;
      if (facultyId) {
        const [f] = await q(
          "select f.name from faculties f join faculty_definitions d on d.id=f.definition where f.id=$1 and f.university=$2 and f.active and d.active",
          facultyId, universityId,
        );
        check(f);
        value.faculty = f.name;
      } // A student-entered faculty is private profile data, never an official catalog entry.
    }
    if (selected.length) {
      const rows = await q(
        "select c.id from catalog c join subjects s on s.id=c.id where s.faculty=$1 and c.id=any($2::uuid[])",
        facultyId, selected,
      );
      check(rows.length === selected.length);
    }
    let savedCurriculum: string[]=[];
    if (curriculum.length) {
      const rows = await q("select id,name from academic_curriculum where faculty=$1 and id=any($2::uuid[])",facultyId,curriculum);
      check(rows.length === curriculum.length);
      savedCurriculum=rows.map(r=>r.name);
    }
    if(facultyId && (savedCurriculum.length || value.personalSubjects?.length)){
      const names=new Set([...savedCurriculum,...(value.personalSubjects??[])].map(normalizeCatalogName));
      const offerings=await q("select c.id,c.name from catalog c join subjects s on s.id=c.id where s.faculty=$1",facultyId);
      for(const row of offerings)if(names.has(normalizeCatalogName(row.name))&&!selected.includes(row.id))selected.push(row.id);
      check(selected.length<=200);
    }
    if (value.curriculumIds) value.curriculumIds=curriculum;
    if (subjectIds || selected.length) value.subjectIds = selected;
    const [updated] = await q(
      "update users set preferences=$2::jsonb,updated_at=now() where id=$1 returning preferences",
      c.var.user.id, JSON.stringify(value),
    );
    return updated;
  });
  check(row, 404);
  return c.json(row.preferences);
}
export async function remove(c: C) {
  const { confirm } = z
    .strictObject({ confirm: z.literal("DELETE") })
    .parse(await c.req.json());
  const id = c.var.user.id;
  check(confirm && c.var.user.role === "student", 403);
  await c.var.db.tx(async (q) => {
    const [student] = await q(
      "select id from users where id=$1 and role='student' for update",
      id,
    );
    check(student, 403);
    check(
      !(
        await q("select 1 from question_versions where reviewer=$1 limit 1", id)
      ).length,
      409,
    );
    await q(
      "delete from items where attempt in (select id from attempts where student=$1)",
      id,
    );
    await q("delete from attempts where student=$1", id);
    await q("delete from users where id=$1", id);
  });
  deleteCookie(c, "session", { path: "/" });
  return c.json({ ok: true });
}
export async function summary(c: C) {
  const [rows] = await c.var.db.batch([
    [
      "select total,score,points,rules,mode,finished from attempts where student=$1 and finished is not null order by finished desc",
      c.var.user.id,
    ],
  ]);
  const scores = rows.filter((a) => a.mode === "exam").map(mark);
  return c.json({
    completed: rows.length,
    exams: scores.length,
    average: scores.length
      ? scores.reduce((s, a) => s + a.result!.sum, 0) / scores.length
      : null,
    best: scores.reduce((s, a) => Math.max(s, a.result!.sum), 0),
    rate: scores.length
      ? (100 * scores.filter((a) => a.result!.pass).length) / scores.length
      : null,
    recent: scores
      .slice(0, 7)
      .reverse()
      .map((a) => a.result!.sum),
  });
}

