import Papa from "papaparse";
import { z } from "zod";
import { check, type C, type Query } from "./core";
const label = z.string().trim().min(1).max(250);
const long = z.string().trim().min(1).max(5000);
const base = z.strictObject({ name: label, active: z.boolean() });
const schemas = {
  exam_types: base,
  universities: base,
  sources: base.extend({ category: label, citation: long }),
};
export async function overview(c: C) {
  const tables = Object.keys(schemas);
  const rows = await c.var.db.batch([
    ...tables.map((table): [string] => [
      "select * from " + table + " order by name",
    ]),
    ["select * from faculty_definitions order by name"],
    ["select * from subject_definitions order by name"],
    [
      "select f.*,u.name university_name from faculties f join universities u on u.id=f.university order by u.name,f.name",
    ],
    [
      "select s.*,f.name faculty_name,u.name university_name,e.name kind_name from subjects s join faculties f on f.id=s.faculty join universities u on u.id=f.university join exam_types e on e.id=s.kind order by u.name,f.name,s.name",
    ],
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
    faculties: rows[tables.length],
    subjects: rows[tables.length + 1],
    faculty_links: rows[tables.length + 2],
    subject_links: rows[tables.length + 3],
    questions: rows[tables.length + 4],
    metrics: rows[tables.length + 5][0],
  });
}

export async function catalog(c: C) {
  const table = z
    .enum(["exam_types", "universities", "sources"])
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
// Shared names can be registered before any institution is assigned.
export async function definitions(c: C) {
  const type = z.enum(["faculties", "subjects"]).parse(c.req.param("table"));
  const table =
    type === "faculties" ? "faculty_definitions" : "subject_definitions";
  const raw = await c.req.json();
  const input = z
    .union([
      z.strictObject({ names: z.array(label).min(1).max(200) }),
      base.extend({ id: z.uuid() }),
    ])
    .parse(raw);
  return c.json(
    await c.var.db.tx(async (q) => {
      if ("names" in input) {
        const rows = await q(
          `insert into ${table}(name) select value from unnest($1::text[]) as value
         on conflict(lower(btrim(name))) do nothing returning id`,
          input.names,
        );
        return { added: rows.length };
      }
      const [row] = await q(
        `update ${table} set name=$2,active=$3 where id=$1 returning id`,
        input.id,
        input.name,
        input.active,
      );
      check(row, 404);
      await q(
        `update ${type} set name=$2 where definition=$1`,
        input.id,
        input.name,
      );
      return row;
    }),
  );
}

// The existing faculty and subject IDs represent offerings, not the bank.
// Editing an offering only toggles availability; it cannot change old attempts.
export async function link(c: C) {
  const type = z
    .enum(["faculty_links", "subject_links"])
    .parse(c.req.param("table"));
  const raw = z.record(z.string(), z.unknown()).parse(await c.req.json());
  const table = type === "faculty_links" ? "faculties" : "subjects";
  if ("id" in raw) {
    const v = z.strictObject({ id: z.uuid(), active: z.boolean() }).parse(raw);
    const [row] = await c.var.db.tx((q) =>
      q(
        `update ${table} set active=$2 where id=$1 returning id`,
        v.id,
        v.active,
      ),
    );
    check(row, 404);
    return c.json(row);
  }
  if (type === "faculty_links") {
    const v = z
      .strictObject({
        definition: z.uuid(),
        university: z.uuid(),
        active: z.boolean(),
      })
      .parse(raw);
    const [row] = await c.var.db.tx((q) =>
      q(
        `insert into faculties(name,university,definition,active)
       select d.name,u.id,d.id,$3 from faculty_definitions d cross join universities u
       where d.id=$1 and u.id=$2 and d.active and u.active
       on conflict(university,definition) do update set active=excluded.active returning id`,
        v.definition,
        v.university,
        v.active,
      ),
    );
    check(row);
    return c.json(row);
  }
  const v = z
    .strictObject({
      definition: z.uuid(),
      faculty: z.uuid(),
      kind: z.uuid(),
      active: z.boolean(),
    })
    .parse(raw);
  const [row] = await c.var.db.tx((q) =>
    q(
      `insert into subjects(name,faculty,kind,definition,active)
     select d.name,f.id,e.id,d.id,$4 from subject_definitions d cross join faculties f cross join exam_types e
     join faculty_definitions fd on true join universities u on true
     where d.id=$1 and f.id=$2 and e.id=$3 and fd.id=f.definition and u.id=f.university
     and d.active and f.active and fd.active and u.active and e.active
     on conflict(faculty,kind,definition) do update set active=excluded.active returning id`,
      v.definition,
      v.faculty,
      v.kind,
      v.active,
    ),
  );
  check(row);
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
        (await q("select id from subject_definitions where active")).map(
          (x) => x.id,
        ),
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
