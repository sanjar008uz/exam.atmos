import test from "node:test";
import assert from "node:assert/strict";
import { demo, config } from "../demo";
import { academicProfile } from "../src/academic";

test("students in another university reuse a reviewed bank without duplicating questions", async t=>{
  const {api,pg,db}=await demo();t.after(()=>pg.close());
  async function call(path:string,cookie="",body?:unknown,status=200,method=body?"POST":"GET"){
    const res=await api.request("/api/"+path,{method,headers:{cookie,origin:config.ORIGIN,"content-type":"application/json"},body:body?JSON.stringify(body):undefined},config);
    assert.equal(res.status,status,path);
    return status===302?res.headers.get("set-cookie")!.split(";")[0]:res.json() as any;
  }
  const student=await call("local/student","",{},302), admin=await call("local/admin","",{},302), other=await call("local/other","",{},302);
  const original=await call("catalog",student);
  const bank=original.sharedSubjects.find((s:any)=>s.name==="Amaliy matematika");
  assert.ok(bank);
  assert.ok(!("available" in bank));
  const {id:uni}=await call("admin/catalog/universities",admin,{name:"Second university",active:true});
  const {id:faculty}=await call("admin/link/faculty_links",admin,{definition:original.faculties[0].id,university:uni,active:true});
  const prefs={displayName:"Second student",university:"",faculty:"",universityId:uni,facultyId:faculty,year:1,language:"uz",theme:"light",photo:null,subjectIds:[],sharedSubjectIds:[bank.id]};
  await call("profile",student,{...prefs,sharedSubjectIds:[crypto.randomUUID()]},400,"PUT");
  const saved=await call("profile",student,prefs,200,"PUT");
  const data=await call("catalog",student);
  const rows=academicProfile(saved,data).selected;
  assert.equal(rows.length,1);
  assert.equal(rows[0].shared,true);
  assert.equal(rows[0].university,"Second university");
  const before=(await call("admin/data",admin)).questions.length;
  const request={id:crypto.randomUUID(),subject:bank.id,sharedKind:bank.kind_id,total:2,minutes:null,mode:"practice",rules:null,topic:null};
  await call("attempts",other,request,400);
  // A profile with a different subject cannot forge a shared selection.
  await call("profile",other,{...prefs,sharedSubjectIds:[],personalSubjects:["History"]},200,"PUT");
  await call("attempts",other,request,403);
  await call("attempts",student,request);
  await call("attempts",student,request);
  const result=await call("attempts/"+request.id,student);
  assert.equal(result.items.length,2);
  const [[offering]]=await db.batch([["select a.subject,s.faculty,s.definition from attempts a join subjects s on s.id=a.subject where a.id=$1",request.id]]);
  assert.equal(offering.faculty,faculty);assert.equal(offering.definition,bank.id);
  assert.equal((await call("admin/data",admin)).questions.length,before);
  const updated=academicProfile(saved,await call("catalog",student)).selected;
  assert.equal(updated.length,1);assert.equal(updated[0].id,offering.subject);
  // Existing manual/curriculum names automatically match the same approved bank.
  const {id:third}=await call("admin/catalog/universities",admin,{name:"Third university",active:true});
  const {id:thirdFaculty}=await call("admin/link/faculty_links",admin,{definition:original.faculties[0].id,university:third,active:true});
  const [[course]]=await db.batch([["insert into academic_curriculum(faculty,program,name,source) values($1,'Program','AMALIY MATEMATIKA','https://example.edu/plan') returning id",thirdFaculty]]);
  const curriculumPrefs=await call("profile",other,{...prefs,universityId:third,facultyId:thirdFaculty,sharedSubjectIds:[],curriculumIds:[course.id]},200,"PUT");
  assert.equal(academicProfile(curriculumPrefs,await call("catalog",other)).selected[0].shared,true);
  await call("attempts",other,{...request,id:crypto.randomUUID()});
  // Admin-disabled links cannot be reactivated by students.
  await call("admin/link/subject_links",admin,{id:offering.subject,active:false});
  assert.equal(academicProfile(saved,await call("catalog",student)).selected.length,0);
  await call("attempts",student,{...request,id:crypto.randomUUID()},403);
  const [[disabled]]=await db.batch([["select active from subjects where id=$1",offering.subject]]);
  assert.equal(disabled.active,false);
  // A manually recorded faculty can use the same shared bank without adding
  // a faculty to the public directory.
  const custom=await call("profile",other,{...prefs,facultyId:null,faculty:"Unlisted faculty",sharedSubjectIds:[],personalSubjects:["amaliy matematika"]},200,"PUT");
  assert.equal(academicProfile(custom,await call("catalog",other)).selected[0].shared,true);
  await call("attempts",other,{...request,id:crypto.randomUUID()});
  assert.ok(!(await call("catalog",other)).faculties.some((f:any)=>f.name==="Unlisted faculty"));
});
