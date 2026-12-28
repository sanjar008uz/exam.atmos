import Papa from "papaparse";
import { z } from "zod";
import { check, type C, type Query } from "./core";
const label = z.string().trim().min(1).max(250);
const long = z.string().trim().min(1).max(5000);
const base = z.strictObject({ name: label, active: z.boolean() });
const schemas = {
  exam_types: base,
  universities: base,
  faculties: base.extend({ university: z.uuid() }),
  subjects: base.extend({ faculty: z.uuid(), kind: z.uuid() }),
  sources: base.extend({ category: label, citation: long }),
};
export async function overview(c: C) {
  const tables = Object.keys(schemas);
  const rows = await c.var.db.batch([
    ...tables.map((table): [string] => [
      "select * from " + table + " order by name",
    ]),
    [
      `select q.id,q.status,q.subject,q.revision,v.topic,v.body,v.options,v.correct,v.explanation,v.source,v.locator,v.difficulty,v.shuffle
       from questions q join question_versions v on q.id=v.question and q.revision=v.revision order by q.created_at desc`,
    ],
    [
      "select count(*) total,count(finished) done,count(distinct student) students from attempts",
    ],
  ]);
  return c.json({
    ...Object.fromEntries(tables.map((table, i) => [table, rows[i]])),
    questions: rows[tables.length],
    metrics: rows[tables.length + 1][0],
  });
}

export async function catalog(c: C) {
  const table = z
    .enum(["exam_types", "universities", "faculties", "subjects", "sources"])
    .parse(c.req.param("table"));
  const { id, ...raw } = z
    .record(z.string(), z.unknown())
    .parse(await c.req.json());
  const data = schemas[table].parse(raw);
  const cols = Object.keys(data),
    values = Object.values(data);
  const slots = cols.map((_, i) => "$" + (i + 1));
  const sql = id
    ? `update ${table} set ${cols.map((k, i) => k + "=" + slots[i])} where id=$${values.length + 1}`
    : `insert into ${table}(${cols}) values(${slots})`;
  if (id) values.push(z.uuid().parse(id));
  const [row] = await c.var.db.tx((q) => q(sql + " returning id", ...values));
  check(row, 404);
  return c.json(row);
}
const question = z
  .strictObject({
    subject: z.uuid(),
    source: z.uuid(),
    topic: label,
    body: long,
    explanation: long,
    options: z.array(long).min(2).max(8),
    correct: z.int().positive(),
    shuffle: z.boolean().default(false),
    difficulty: z.string().max(100).default(""),
    locator: z.string().max(500).default(""),
  })
  .refine(
    (v) =>
      v.correct <= v.options.length &&
      new Set(v.options.map((x) => x.normalize().toLowerCase())).size ===
        v.options.length,
    { message: "badOptions" },
  );
async function write(
  q: Query,
  v: z.infer<typeof question>,
  id?: string,
  revision?: number,
) {
  const [row] = id
    ? await q(
        "update questions set revision=revision+1,status='draft' where id=$1 and revision=$2 and subject=$3 returning *",
        id,
        revision,
        v.subject,
      )
    : await q(
        "insert into questions(subject) values($1) returning *",
        v.subject,
      );
  check(row, 409);
  await q(
    `insert into question_versions(question,revision,topic,body,explanation,source,locator,difficulty,options,correct,shuffle)
values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    row.id,
    row.revision,
    v.topic,
    v.body,
    v.explanation,
    v.source,
    v.locator,
    v.difficulty,
    v.options,
    v.correct,
    v.shuffle,
  );
  return row;
}
export async function edit(c: C) {
  const { id, revision, ...raw } = z
    .record(z.string(), z.unknown())
    .parse(await c.req.json());
  const v = question.parse(raw);
  return c.json(
    await c.var.db.tx((q) =>
      write(
        q,
        v,
        z.uuid().optional().parse(id),
        z.int().optional().parse(revision),
      ),
    ),
  );
}
export async function review(c: C) {
  const { id, revision, status } = z
    .strictObject({
      id: z.uuid(),
      revision: z.int(),
      status: z.enum(["approved", "draft", "archived"]),
    })
    .parse(await c.req.json());
  return c.json(
    await c.var.db.tx(async (q) => {
      const [row] = await q(
        "update questions set status=$3 where id=$1 and revision=$2 returning id",
        id,
        revision,
        status,
      );
      check(row, 409);
      if (status === "approved") {
        const reviewed = await q(
          `update question_versions v set reviewer=$3,reviewed_at=now() from sources s
where v.question=$1 and revision=$2 and s.id=v.source and s.active returning v.id`,
          id,
          revision,
          c.var.user.id,
        );
        check(reviewed.length);
      }
      return row;
    }),
  );
}
export async function batch(c: C) {
  const { format, text, commit } = z
    .strictObject({
      format: z.enum(["csv", "json"]),
      text: long.max(400000),
      commit: z.boolean(),
    })
    .parse(await c.req.json());
  let rows: unknown[];
  if (format === "csv") {
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: "greedy",
    });
    check(!parsed.errors.length && !parsed.meta.renamedHeaders);
    rows = parsed.data.map((r) => {
      try {
        return {
          ...r,
          options: JSON.parse(r.options),
          correct: Number(r.correct),
          shuffle: JSON.parse(r.shuffle || "false"),
        };
      } catch {
        return null;
      }
    });
  } else rows = JSON.parse(text);
  check(Array.isArray(rows) && rows.length && rows.length <= 100);
  return c.json(
    await c.var.db.tx(async (q) => {
      const subjects = new Set(
        (await q("select id from subjects where active")).map((x) => x.id),
      );
      const sources = new Set(
        (await q("select id from sources where active")).map((x) => x.id),
      );
      const errors: string[] = [],
        valid: z.infer<typeof question>[] = [];
      rows.forEach((r, i) => {
        const v = question.safeParse(r);
        if (!v.success)
          errors.push(
            i +
              1 +
              ": " +
              v.error.issues
                .map(
                  (e) =>
                    e.path.join(".") ||
                    (e.code === "custom" ? "badOptions" : "badRow"),
                )
                .join(", "),
          );
        else if (!subjects.has(v.data.subject) || !sources.has(v.data.source))
          errors.push(i + 1 + ": badSource");
        else valid.push(v.data);
      });
      if (commit && !errors.length) for (const v of valid) await write(q, v);
      return { errors, valid };
    }),
  );
}
