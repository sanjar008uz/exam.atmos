import { z } from "zod";
import { deleteCookie } from "hono/cookie";
import { check, type C } from "./core";
import { mark } from "./exams";
const text = z.string().trim().max(200);
const schema = z.strictObject({
  displayName: text.min(1),
  university: text,
  faculty: text,
  year: z.int().min(0).max(8),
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
  const [[row]] = await c.var.db.batch([
    [
      "update users set preferences=$2::jsonb,updated_at=now() where id=$1 returning preferences",
      c.var.user.id,
      JSON.stringify(value),
    ],
  ]);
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
