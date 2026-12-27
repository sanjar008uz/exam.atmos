import { z } from "zod";
import { check, settings, type C, type Query } from "./core";

export async function create(c: C) {
  const limits = settings(c);
  const { id, subject, total, minutes } = z
    .strictObject({
      id: z.uuid(),
      subject: z.uuid(),
      total: z.int().positive().max(limits.count),
      minutes: z.int().positive().max(limits.minutes),
    })
    .parse(await c.req.json());
  const student = c.var.user.id;
  return c.json(
    await c.var.db.tx(async (q) => {
      const inserted = await q(
        `insert into attempts(id,student,subject,total,minutes,points,started,expires)
values($1,$2,$3,$4,$5,$6,statement_timestamp(),statement_timestamp()+make_interval(mins=>$5))
on conflict do nothing returning id`,
        id,
        student,
        subject,
        total,
        minutes,
        limits.points,
      );
      if (!inserted.length) {
        check(
          (
            await q(
              "select from attempts where id=$1 and student=$2 and subject=$3 and total=$4 and minutes=$5",
              id,
              student,
              subject,
              total,
              minutes,
            )
          ).length,
          409,
        );
        return { id };
      }
      const rows = await q(
        `with chosen as (
 select p.id,p.shuffle,p.options,s.name,s.citation,random() r from pool p join sources s on s.id=p.source join catalog c on c.id=p.subject where p.subject=$2 order by r limit $3)
 insert into items(attempt,version,position,source_name,citation,ordering)
 select $1,id,row_number() over(order by r),name,citation,
 array(select n from generate_subscripts(options,1) n order by case when shuffle then random() else n end)
 from chosen returning id`,
        id,
        subject,
        total,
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
  return c.json(rows);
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
      "select id from attempts where id=$1 and student=$2 for update",
      id,
      c.var.user.id,
    );
    check(owned, 404);
    await finalize(q, id, c.req.method === "POST");
    if (answer) {
      const item = z.uuid().parse(c.req.param("item"));
      const [saved] = await q(
        `update items i set selected=$3,flag=$4,seq=$5,answered=clock_timestamp()
from attempts a where a.id=i.attempt and a.id=$1 and i.id=$2 and a.finished is null and clock_timestamp()<a.expires
and ($3::int is null or $3 between 1 and cardinality(ordering))
and (seq<$5 or (seq=$5 and selected is not distinct from $3 and flag=$4)) returning i.seq`,
        id,
        item,
        answer.selected,
        answer.flag,
        answer.seq,
      );
      return saved || null;
    }
    const [a] = await q(
      "select a.*,s.name,clock_timestamp() as server_time from attempts a join subjects s on s.id=a.subject where a.id=$1",
      id,
    );
    const items = await q(
      `select i.id,selected,flag,seq,v.body,
 array(select v.options[n] from unnest(i.ordering) with ordinality as t(n,pos) order by pos) options
 ${a.finished ? ",array_position(i.ordering,v.correct) correct,v.explanation,v.locator,i.source_name source,i.citation" : ""}
 from items i join question_versions v on v.id=i.version join sources s on s.id=v.source
 where i.attempt=$1 order by position`,
      id,
    );
    return { ...a, items };
  });
  check(data, 409);
  return c.json(data);
}
