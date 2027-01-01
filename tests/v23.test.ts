import test from "node:test";
import assert from "node:assert/strict";
import { demo, config } from "../demo";
import { attribution } from "../src/traffic";
test("profile choices, pseudonymous traffic and administrator notifications", async t => {
 const {api,pg,db}=await demo(); t.after(()=>pg.close());
 async function call(path:string,cookie="",body?:unknown,status=200,method=body?"POST":"GET"){
  const res=await api.request("/api/"+path,{method,headers:{cookie,origin:config.ORIGIN,"content-type":"application/json"},body:body?JSON.stringify(body):undefined},config);
  assert.equal(res.status,status,path);
  return status===302?res.headers.get("set-cookie")!.split(";")[0]:res.json() as any;
 }
 const admin=await call("local/admin","",{},302), student=await call("local/student","",{},302);
 const {universities,faculties,subjects}=await call("catalog",student);
 const u=universities[0],f=faculties[0],s=subjects[0];
 const preferences={displayName:"Student",university:"",faculty:"",universityId:u.id,facultyId:f.id,subjectIds:[s.id,s.id],year:1,language:"uz",theme:"light",photo:null};
 await call("profile",student,{...preferences,facultyId:crypto.randomUUID()},400,"PUT");
 await call("profile",student,{...preferences,subjectIds:[crypto.randomUUID()]},400,"PUT");
 const saved=await call("profile",student,preferences,200,"PUT");
 assert.equal(saved.university,u.name);
 assert.equal(saved.faculty,f.name);
 assert.deepEqual(saved.subjectIds,[s.id]);
 assert.deepEqual((await call("me",student)).preferences,saved);
 const [[course]]=await db.batch([["insert into academic_curriculum(faculty,program,name,source) values($1,'Program',$2,'https://example.edu/plan') returning id",f.id,s.name]]);
 const matched=await call("profile",student,{...preferences,subjectIds:[],curriculumIds:[course.id]},200,"PUT");
 assert.deepEqual(matched.subjectIds,[s.id]);assert.deepEqual(matched.curriculumIds,[course.id]);

 const v={id:crypto.randomUUID(),source:"instagram",campaign:"promo_02"};
 await call("traffic","",v); await call("traffic","",v);
 await call("traffic","",{...v,id:crypto.randomUUID(),source:"telegram"});
 await call("traffic",student,v);
 await call("traffic",admin,{...v,id:crypto.randomUUID()});
 await call("traffic","",{...v,campaign:"x@example.com"},400);
 await call("admin/traffic","",undefined,401);await call("admin/traffic",student,undefined,403);
 const report=await call("admin/traffic",admin);
 assert.equal(report.metrics.sessions,2);assert.equal(report.daily.reduce((n:number,r:any)=>n+r.sessions,0),2);assert.equal(report.metrics.anonymous,1);assert.equal(report.metrics.authenticated,1);
 assert.equal(report.hours.reduce((n:number,r:any)=>n+r.sessions,0),2);
 assert.equal(report.sources.find((r:any)=>r.source==="instagram").sessions,1);
 assert.ok(!JSON.stringify(report).includes(v.id));
 await call("admin/notifications",student,{title:"No",body:"No"},403);
 const sent=await call("admin/notifications",admin,{title:"Update",body:"New tests"},201);
 const inbox=await call("notifications",student);assert.equal(inbox[0].id,sent.id);assert.equal(inbox[0].read,false);
 await call("notifications/"+sent.id+"/read",student,{});await call("notifications/"+sent.id+"/read",student,{});
 assert.equal((await call("notifications",student))[0].read,true);
 assert.equal((await call("admin/notifications",admin))[0].reads,1);
 await call("notifications/"+crypto.randomUUID()+"/read",student,{},404);
 const target=await call("admin/notifications",admin,{title:"Group",body:"For your faculty",audience:"faculty",audienceId:f.id},201);
 const later=await call("admin/notifications",admin,{title:"Later",body:"Scheduled",publishAt:new Date(Date.now()+86400000).toISOString()},201);
 const list=await call("notifications",student);
 assert.ok(list.some((r:any)=>r.id===target.id));assert.ok(!list.some((r:any)=>r.id===later.id));
 await call("notifications/"+later.id+"/read",student,{},404);
 await db.batch([["update traffic_sessions set seen=now()-interval '91 days' where id=$1",v.id]]);
 await call("traffic","",{...v,id:crypto.randomUUID()});
 assert.equal((await db.batch([["select from traffic_sessions where id=$1",v.id]]))[0].length,0);
});
test("attribution retains known channel and a safe campaign slug only",()=>{
 assert.deepEqual(attribution(new URL("https://examatmos.uz/?utm_source=instagram&utm_campaign=promo_02"),""),{source:"instagram",campaign:"promo_02"});
 assert.deepEqual(attribution(new URL("https://examatmos.uz/"),"https://t.me/example?secret=1"),{source:"telegram",campaign:null});
 assert.deepEqual(attribution(new URL("https://examatmos.uz/?utm_campaign=person%40mail.test"),"https://instagram.com.evil.test/"),{source:"other",campaign:null});
});

