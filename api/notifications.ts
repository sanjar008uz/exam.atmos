import {z} from "zod";
import {check,type C} from "./core";
const message=z.strictObject({
 title:z.string().trim().min(1).max(120),body:z.string().trim().min(1).max(2000),
 audience:z.enum(["all","university","faculty","subject"]).default("all"),
 audienceId:z.uuid().nullable().default(null),
 publishAt:z.iso.datetime().nullable().default(null)
});
const visible=`n.publish_at<=now() and (
 n.audience='all' or (n.audience='university' and u.preferences->>'universityId'=n.audience_id::text)
 or (n.audience='faculty' and u.preferences->>'facultyId'=n.audience_id::text)
 or (n.audience='subject' and coalesce(u.preferences->'subjectIds','[]'::jsonb) ? n.audience_id::text)
)`;
export async function publish(c:C){
 const v=message.parse(await c.req.json());
 check((v.audience==="all")===(v.audienceId===null));
 check(!v.publishAt||Date.parse(v.publishAt)<=Date.now()+366*86400000);
 const row=await c.var.db.tx(async q=>{
  if(v.audienceId){
   const sql={university:"select id from universities where id=$1 and active",faculty:"select id from faculties where id=$1 and active",subject:"select id from catalog where id=$1",all:"select null where false"}[v.audience];
   check((await q(sql,v.audienceId)).length===1);
  }
  const [r]=await q("insert into notifications(title,body,audience,audience_id,publish_at) values($1,$2,$3,$4,coalesce($5::timestamptz,now())) returning id",v.title,v.body,v.audience,v.audienceId,v.publishAt);
  return r;
 });
 return c.json(row,201);
}
export async function inbox(c:C){
 const [rows]=await c.var.db.batch([[`select n.id,n.title,n.body,n.publish_at created,(r.student is not null) read
 from notifications n cross join users u left join notification_reads r on r.notification=n.id and r.student=u.id
 where u.id=$1 and ${visible} order by n.publish_at desc,n.id limit 50`,c.var.user.id]]);
 return c.json(rows);
}
export async function read(c:C){
 const id=z.uuid().parse(c.req.param("id"));
 const [[row]]=await c.var.db.batch([[`insert into notification_reads(notification,student)
 select n.id,u.id from notifications n cross join users u where n.id=$1 and u.id=$2 and ${visible}
 on conflict(notification,student) do update set read_at=notification_reads.read_at returning notification`,id,c.var.user.id]]);
 check(row,404);return c.json({ok:true});
}
export async function sent(c:C){
 const [rows]=await c.var.db.batch([[`select n.id,n.title,n.body,n.created,n.publish_at,n.audience,n.audience_id,count(r.student)::int reads
 from notifications n left join notification_reads r on r.notification=n.id group by n.id order by n.created desc,n.id limit 50`]]);
 return c.json(rows);
}
