import { z } from "zod";
import { HTTPException } from "hono/http-exception";
import * as auth from "./auth";
import type { C } from "./core";
const sources = ["instagram","telegram","google","linkedin","youtube","facebook","tiktok","direct","other"] as const;
const schema = z.strictObject({ id: z.uuid(), source: z.enum(sources), campaign: z.string().regex(/^[a-z0-9_-]{1,64}$/).nullable() });
export async function visit(c: C) {
  const {id, source, campaign} = schema.parse(await c.req.json());
  let signedIn = false;
  try {
    await auth.authenticate(c);
    signedIn = c.var.user.role === "student";
    // Avoid counting administrator activity in student analytics.
    if (!signedIn) return c.json({ok:true});
  } catch (e) {
    if (!(e instanceof HTTPException) || e.status !== 401) throw e;
  }
  await c.var.db.batch([
    [`insert into traffic_sessions (id,source,campaign,authenticated) values($1,$2,$3,$4)
      on conflict(id) do update set seen=now(),authenticated=traffic_sessions.authenticated or excluded.authenticated`,id,source,campaign,signedIn],
    ["insert into traffic_hours(session,hour) values($1,date_trunc('hour',now())) on conflict do nothing",id],
    ["delete from traffic_sessions where seen < now()-interval '90 days'"],
  ]);
  return c.json({ok:true});
}
export async function summary(c: C) {
  const [[metrics],sources,hours,campaigns,daily] = await c.var.db.batch([
    [`select count(*)::int sessions, count(*) filter(where not authenticated)::int anonymous,
       count(*) filter(where authenticated)::int authenticated,
       count(*) filter(where seen >= now()-interval '5 minutes')::int active,round(coalesce(avg(extract(epoch from seen-started)),0)/60,1)::float8 average_observed_minutes
       from traffic_sessions where started>=now()-interval '30 days'`],
    [`select source,count(*)::int sessions,count(*) filter(where authenticated)::int authenticated
       from traffic_sessions where started>=now()-interval '30 days'
       group by source order by sessions desc,source`],
    [`select extract(hour from hour at time zone 'Asia/Tashkent')::int as "hour",count(*)::int sessions
       from traffic_hours where hour>=now()-interval '30 days' group by 1 order by 1`],
    [`select source,campaign,count(*)::int sessions,count(*) filter(where authenticated)::int authenticated
       from traffic_sessions where started>=now()-interval '30 days' and campaign is not null
       group by source,campaign order by sessions desc limit 30`],
    [`select (started at time zone 'Asia/Tashkent')::date::text as "day",count(*)::int sessions,
     count(*) filter (where authenticated)::int authenticated,count(*) filter(where not authenticated)::int anonymous
     from traffic_sessions where started>=now()-interval '30 days' group by 1 order by 1`],
  ]);
  return c.json({metrics,sources,hours,campaigns,daily});
}

