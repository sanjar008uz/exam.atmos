import { z } from "zod";
import { check, settings, type C, type Query } from "./core";

import { evaluate } from "../scoring";
import { sharedOffering } from "./shared";

export function mark(a: Record<string, any>) {
  const result =
    a.finished && a.mode === "exam"
      ? evaluate(a.rules, a.total, a.score / a.points)
      : null;
  return { ...a, result };
}
const score = z.number().min(0).max(100).multipleOf(0.01);
const assessment = z
  .strictObject({
    currentMax: score.min(1).max(99),
    current: score,
    minimum: score,
    target: z.int().min(3).max(5),
  })
  .refine(
    (r) =>
      r.current <= r.currentMax &&
      Math.round(r.minimum * 100) + Math.round(r.currentMax * 100) <= 10000,
  );

export async function create(c: C) {
  const limits = settings(c);
  const { id, subject: requestedSubject, sharedKind, total, minutes, mode, rules, topic } = z
    .strictObject({
      id: z.uuid(),
      subject: z.uuid(),
      sharedKind: z.uuid().optional(),
      total: z.int().positive().max(limits.count),
      minutes: z.int().positive().max(limits.minutes).nullable(),
      mode: z.enum(["practice", "exam"]).optional(),
      rules: assessment.nullable().default(null),
      topic: z.string().min(1).max(250).nullable().default(null),
    })
    .parse(await c.req.json());
  check((mode === "exam") === !!rules);
  check(mode === "practice" || (minutes !== null && topic === null));
  const student = c.var.user.id;
  return c.json(
    await c.var.db.tx(async (q) => {
      const subject = sharedKind ? await sharedOffering(q,student,requestedSubject,sharedKind) : requestedSubject;
      const inserted = await q(
        `insert into attempts(id,student,subject,total,minutes,points,started,expires,mode,rules,topic)
values($1,$2,$3,$4,$5,$6,statement_timestamp(),statement_timestamp()+make_interval(mins=>$5),$7,$8::jsonb,$9)
on conflict do nothing returning id`,
        id,
        student,
        subject,
        total,
        minutes,
        limits.points,
        mode ?? "legacy",
        rules ? JSON.stringify(rules) : null,
        topic,
      );
      if (!inserted.length) {
        check(
          (
            await q(
              "select from attempts where id=$1 and student=$2 and subject=$3 and total=$4 and minutes is not distinct from $5 and mode=$6 and rules is not distinct from $7::jsonb and topic is not distinct from $8",
              id,
              student,
              subject,
              total,
              minutes,
              mode ?? "legacy",
              rules ? JSON.stringify(rules) : null,
              topic,
            )
          ).length,
          409,
        );
        return { id };
      }
      const rows = await q(
        `with chosen as (
 select p.id,p.shuffle,p.options,s.name,s.citation,random() r from pool p join sources s on s.id=p.source join catalog c on c.bank=p.subject where c.id=$2 and ($4::text is null or p.topic=$4) order by r limit $3)
 insert into items(attempt,version,position,source_name,citation,ordering)
 select $1,id,row_number() over(order by r),name,citation,
 array(select n from generate_subscripts(options,1) n order by case when shuffle then random() else n end)
 from chosen returning id`,
        id,
        subject,
        total,
        topic,
      );
      check(rows.length === total);
      return { id };
    }),
  );
}
async function finalize(q: Query, id: string, submit = false) {
  await q(
    `update attempts a set finished=least(clock_timestamp(),expires),
 score=points*(select count(*) from items i join question_versions v on v.id=i.version where i.attempt=a.id and i.ordering[i.selected]=v.correct)
 where id=$1 and finished is null and ($2 or expires<=clock_timestamp())`,
    id,
    submit,
  );
}
export async function history(c: C) {
  const page = z.coerce
    .number()
    .int()
    .min(0)
    .max(100000)
    .parse(c.req.query("page") || 0);
  const student = c.var.user.id;
  // Lock before grading so the next statement sees all acknowledged answers.
  const [, , rows] = await c.var.db.batch([
    [
      "select id from attempts where student=$1 and finished is null and expires<=transaction_timestamp() order by id for update",
      student,
    ],
    [
      `update attempts a set finished=expires,
    score=points*(select count(*) from items i join question_versions v on v.id=i.version where i.attempt=a.id and i.ordering[i.selected]=v.correct)
    where student=$1 and finished is null and expires<=transaction_timestamp()`,
      student,
    ],
    [
      "select a.*,s.name from attempts a join subjects s on s.id=a.subject where student=$1 order by started desc limit 11 offset $2",
      student,
      page * 10,
    ],
  ]);
  return c.json(rows.map(mark));
}
export async function attempt(c: C) {
  const id = z.uuid().parse(c.req.param("id"));
  const answer =
    c.req.method === "PUT"
      ? z
          .strictObject({
            selected: z.int().positive().nullable(),
            flag: z.boolean(),
            seq: z.int().positive().max(2147483647),
          })
          .parse(await c.req.json())
      : null;
  const data = await c.var.db.tx(async (q) => {
    const [owned] = await q(
      "select id,mode from attempts where id=$1 and student=$2 for update",
      id,
      c.var.user.id,
    );
    check(owned, 404);
    await finalize(q, id, c.req.method === "POST");
    if (answer) {
      const item = z.uuid().parse(c.req.param("item"));
      const [saved] = await q(
        `update items i set selected=$3,flag=$4,seq=$5,answered=clock_timestamp()
from attempts a where a.id=i.attempt and a.id=$1 and i.id=$2 and a.finished is null and (a.expires is null or clock_timestamp()<a.expires)
and (a.mode<>'practice' or i.selected is null or i.selected=$3)
and ($3::int is null or $3 between 1 and cardinality(ordering))
and (seq<$5 or (seq=$5 and selected is not distinct from $3 and flag=$4)) returning i.seq`,
        id,
        item,
        answer.selected,
        answer.flag,
        answer.seq,
      );
      if (saved && owned.mode === "practice" && answer.selected != null) {
        const [feedback] = await q(
          "select array_position(i.ordering,v.correct) correct,v.explanation from items i join question_versions v on v.id=i.version where i.id=$1 and i.attempt=$2",
          item,
          id,
        );
        return { ...saved, ...feedback };
      }
      return saved || null;
    }
    const [a] = await q(
      "select a.*,s.name,clock_timestamp() as server_time from attempts a join subjects s on s.id=a.subject where a.id=$1",
      id,
    );
    const items = await q(
      `select i.id,selected,flag,seq,v.body,v.topic,
 array(select v.options[n] from unnest(i.ordering) with ordinality as t(n,pos) order by pos) options
 ${a.finished ? ",array_position(i.ordering,v.correct) correct,v.explanation,v.locator,i.source_name source,i.citation" : a.mode === "practice" ? ",case when i.selected is not null then array_position(i.ordering,v.correct) end correct, case when i.selected is not null then v.explanation end explanation" : ""}
 from items i join question_versions v on v.id=i.version join sources s on s.id=v.source
 where i.attempt=$1 order by position`,
      id,
    );
    return { ...mark(a), items };
  });
  check(data, 409);
  return c.json(data);
}

