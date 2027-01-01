import {z} from "zod";
import { check, type C } from "./core";
const message = z.strictObject({ title: z.string().trim().min(1).max(120), body: z.string().trim().min(1).max(2000) });
export async function publish(c:C) {
 const {title,body}=message.parse(await c.req.json());
 const [[row]]=await c.var.db.batch([["insert into notifications(title,body) values($1,$2) returning id",title,body]]);
 return c.json(row,201);
}
export async function inbox(c:C) {
 const [rows]=await c.var.db.batch([[`select n.id,n.title,n.body,n.created,(r.student is not null) read
 from notifications n left join notification_reads r on r.notification=n.id and r.student=$1
 order by n.created desc,n.id limit 50`,c.var.user.id]]);
 return c.json(rows);
}
export async function read(c:C) {
 const id=z.uuid().parse(c.req.param("id"));
 const [[row]]=await c.var.db.batch([[`insert into notification_reads(notification,student)
 select id,$2 from notifications where id=$1 on conflict(notification,student)
 do update set read_at=notification_reads.read_at returning notification`,id,c.var.user.id]]);
 check(row,404);
 return c.json({ok:true});
}
export async function sent(c:C) {
 const [rows]=await c.var.db.batch([[`select n.id,n.title,n.body,n.created,count(r.student)::int reads
 from notifications n left join notification_reads r on r.notification=n.id
 group by n.id order by n.created desc,n.id limit 50`]]);
 return c.json(rows);
}
