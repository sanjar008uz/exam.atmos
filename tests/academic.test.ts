import test from "node:test";
import assert from "node:assert/strict";
import { academicProfile, completeAcademicProfile } from "../src/academic";
const catalog={universities:[{id:"u",name:"TATU — Toshkent axborot texnologiyalari universiteti"},{id:"o",name:"Boshqa universitet"}],faculties:[{id:"f",name:"AKT sohasi Iqtisodiyot va Menejment",university_id:"u"},{id:"f2",name:"Dasturiy injiniring",university_id:"u"},{id:"outside",name:"Iqtisodiyot",university_id:"o"}],subjects:[{id:"x",faculty_id:"f",name:"Iqtisodiy Ta'limotlar Tarixi",ready:true},{id:"y",faculty_id:"f",name:"Falsafa",ready:true},{id:"z",faculty_id:"outside",name:"Falsafa",ready:true}],curriculum:[{id:"c",faculty_id:"f",name:"Iqtisodiy ta’limotlar tarixi"},{id:"n",faculty_id:"outside",name:"Falsafa"}]};
test("legacy profile suggests a unique university and faculty rather than losing them",()=>{
 const a=academicProfile({university:"TATU",faculty:"IQTISOD"},catalog);
 assert.equal(a.university?.id,"u");assert.equal(a.faculty?.id,"f");assert.deepEqual(a.offerings.map(s=>s.id),["x","y"]);
});
test("saved curriculum maps only to the exact exam course within the selected faculty",()=>{
 const a=academicProfile({universityId:"u",facultyId:"f",curriculumIds:["c","n"],subjectIds:["z"]},catalog);
 assert.deepEqual(a.selected.map(s=>s.id),["x"]);assert.equal(a.savedCurriculum.length,1);
});
test("onboarding completeness requires actual saved academic choices",()=>{
 assert.equal(completeAcademicProfile({university:"TATU",faculty:"IQTISOD"}),false);
 assert.equal(completeAcademicProfile({universityId:"u",facultyId:"f",subjectIds:["x"]}),true);
 assert.equal(completeAcademicProfile({universityId:"u",faculty:"Other faculty",personalSubjects:["Mathematics"]}),true);
 assert.equal(completeAcademicProfile({universityId:"u",facultyId:"f",subjectIds:[]}),false);
});
