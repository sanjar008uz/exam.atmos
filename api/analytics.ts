import { z } from "zod";
import type { C } from "./core";

// No session tokens, OAuth subjects, profile photos or answer keys in analytics.
export async function analytics(c: C) {
  const [[metrics], activity, subjects, modes] = await c.var.db.batch([
    [
      `select
      (select count(*)::int from users) users,
      (select count(*)::int from users where created_at >= now()-interval '7 days') new_users,
      (select count(distinct student)::int from attempts where started >= now()-interval '7 days') active_users,
      (select count(distinct student)::int from attempts where started >= now()-interval '1 day') exam_dau,
      (select count(distinct student)::int from attempts where started >= now()-interval '30 days') exam_mau,
      (select count(*)::int from (select student from attempts group by student having count(*)>1) rpt) repeat_students,
      count(*)::int attempts,
      count(*) filter(where finished is not null)::int completed,
      count(*) filter(where finished is null and (expires is null or expires>now()))::int ongoing,
      count(*) filter(where finished is null and expires<=now())::int expired,
      round(avg(100.0*score/nullif(total*points,0)) filter(where finished is not null),1)::float8 accuracy,
      (select count(*)::int from questions) questions,
      (select count(*)::int from pool) available,
      (select count(*)::int from questions where status='draft') drafts,
      (select count(*)::int from subject_definitions where active) subjects
    from attempts`,
    ],
    [
      `with dates as (
      select d::date as day from generate_series(
        (now() at time zone 'Asia/Tashkent')::date-13,
        (now() at time zone 'Asia/Tashkent')::date,
        interval '1 day') d
    ), registrations as (
      select (created_at at time zone 'Asia/Tashkent')::date as day, count(*)::int users
      from users where created_at>=((now() at time zone 'Asia/Tashkent')::date-13)::timestamp at time zone 'Asia/Tashkent' group by 1
    ), activity as (
      select (started at time zone 'Asia/Tashkent')::date as day, count(*)::int attempts
      from attempts where started>=((now() at time zone 'Asia/Tashkent')::date-13)::timestamp at time zone 'Asia/Tashkent' group by 1
    )
    select to_char(d.day,'YYYY-MM-DD') as day,coalesce(r.users,0) users,coalesce(a.attempts,0) attempts
    from dates d left join registrations r using(day) left join activity a using(day) order by d.day`,
    ],
    [
      `select d.id,d.name,count(*)::int attempts,
      count(a.finished)::int completed,
      round(avg(100.0*a.score/nullif(a.total*a.points,0)) filter(where a.finished is not null),1)::float8 accuracy
      from attempts a join subjects s on s.id=a.subject join subject_definitions d on d.id=s.definition group by d.id,d.name
      order by count(*) desc,d.name,d.id limit 8`,
    ],
    [
      `select mode,count(*)::int attempts from attempts group by mode order by mode`,
    ],
  ]);
  return c.json({ metrics, activity, subjects, modes });
}
const paging = z.object({
  page: z.coerce.number().int().min(0).max(100000).default(0),
  search: z.string().trim().max(200).default(""),
});
const size = 25;
export async function users(c: C) {
  const { page, search } = paging.parse(c.req.query());
  const filter = `where ($1='' or strpos(lower(u.name),lower($1))>0
    or strpos(lower(coalesce(u.email,'')),lower($1))>0
    or (u.provider='password' and strpos(u.sub,lower($1))>0)
    or strpos(lower(coalesce(u.preferences->>'displayName','')),lower($1))>0)`;
  const [[total], rows] = await c.var.db.batch([
    [`select count(*)::int total from users u ${filter}`, search],
    [
      `select u.id,coalesce(nullif(u.preferences->>'displayName',''),u.name) name,
       u.email,case when u.provider='password' then u.sub end as login,u.role,u.created_at,u.preferences->>'university' university,
       a.attempts,a.completed,a.last_exam
       from users u left join lateral (
         select count(*)::int attempts,count(finished)::int completed,max(started) last_exam
         from attempts where student=u.id
       ) a on true ${filter}
       order by u.created_at desc nulls last,u.id limit $2 offset $3`,
      search,
      size,
      page * size,
    ],
  ]);
  return c.json({ rows, total: total.total, page, size });
}
export async function attempts(c: C) {
  const { page, search, status } = paging
    .extend({
      status: z.enum(["all", "completed", "ongoing", "expired"]).default("all"),
    })
    .parse(c.req.query());
  const from = `from attempts a join users u on u.id=a.student join subjects s on s.id=a.subject`;
  const filter = `where ($1='' or strpos(lower(u.name),lower($1))>0
    or strpos(lower(coalesce(u.preferences->>'displayName','')),lower($1))>0
    or strpos(lower(coalesce(u.email,'')),lower($1))>0 or strpos(lower(s.name),lower($1))>0)
    and ($2='all' or ($2='completed' and a.finished is not null)
      or ($2='ongoing' and a.finished is null and (a.expires is null or a.expires>now()))
      or ($2='expired' and a.finished is null and a.expires<=now()))`;
  const [[total], rows] = await c.var.db.batch([
    [`select count(*)::int total ${from} ${filter}`, search, status],
    [
      `select a.id,coalesce(nullif(u.preferences->>'displayName',''),u.name) student,
        s.name subject,a.mode,a.started,a.finished,a.total,a.score,a.points,
        case when a.finished is not null then 'completed' when a.expires<=now() then 'expired' else 'ongoing' end status
      ${from} ${filter} order by a.started desc,a.id limit $3 offset $4`,
      search,
      status,
      size,
      page * size,
    ],
  ]);
  return c.json({ rows, total: total.total, page, size });
}

