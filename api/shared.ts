import { check, type Query } from "./core";
import { normalizeCatalogName } from "../src/catalogSearch";

// Only approved, reviewed questions from active sources are eligible. A bank
// can be used by many faculties; its question and version IDs never change.
export const sharedCatalogSQL = `select d.id,d.name,e.id kind_id,e.name kind,true ready,
  (select c.id from catalog c join subjects s on s.id=c.id where c.bank=d.id and s.kind=e.id order by c.id limit 1) offering_id,
  coalesce((select json_agg(t) from (select distinct topic from pool where subject=d.id order by topic)t),'[]'::json) topics
  from subject_definitions d cross join exam_types e
  where d.active and e.active and exists(select 1 from pool p where p.subject=d.id)
  and (e.name='Sessiya imtihoni' or exists(select 1 from catalog c join subjects s on s.id=c.id where c.bank=d.id and s.kind=e.id))
  order by d.name,e.name`;

export async function sharedOffering(q:Query, student:string, bank:string, kind:string) {
  const [user] = await q("select preferences from users where id=$1", student);
  const p = user?.preferences ?? {};
  check(p.universityId && (p.facultyId || String(p.faculty ?? "").trim()));
  const [university] = await q("select id from universities where id=$1 and active", p.universityId);
  check(university);
  const [subject] = await q("select d.id,d.name from subject_definitions d join exam_types e on e.id=$2 and e.active where d.id=$1 and d.active and exists(select 1 from pool where subject=d.id) and (e.name='Sessiya imtihoni' or exists(select 1 from catalog c join subjects s on s.id=c.id where c.bank=d.id and s.kind=e.id))",bank,kind);
  check(subject);
  const curriculum = p.facultyId && Array.isArray(p.curriculumIds) && p.curriculumIds.length
    ? await q("select name from academic_curriculum where faculty=$1 and id=any($2::uuid[])",p.facultyId,p.curriculumIds)
    : [];
  const names = [...curriculum.map(r=>r.name),...(Array.isArray(p.personalSubjects)?p.personalSubjects:[])].filter((s):s is string=>typeof s==="string").map(normalizeCatalogName);
  check((Array.isArray(p.sharedSubjectIds) && p.sharedSubjectIds.includes(bank)) || names.includes(normalizeCatalogName(subject.name)),403);
  if (p.facultyId) {
    const [faculty] = await q("select f.id from faculties f join faculty_definitions d on d.id=f.definition where f.id=$1 and f.university=$2 and f.active and d.active",p.facultyId,p.universityId);
    check(faculty);
    // Do not reactivate an offering explicitly disabled by an administrator.
    await q(`insert into subjects(name,faculty,kind,definition,active)
      values($1,$2,$3,$4,true) on conflict(faculty,kind,definition) do nothing`,subject.name,faculty.id,kind,bank);
    const [offering] = await q("select c.id from catalog c join subjects s on s.id=c.id where s.faculty=$1 and s.kind=$2 and c.bank=$3",faculty.id,kind,bank);
    check(offering,403);
    return offering.id as string;
  }
  // A privately entered faculty is not added to the official directory.
  // Use a live offering of the same bank; the student's own profile is kept.
  const [offering] = await q("select c.id from catalog c join subjects s on s.id=c.id where c.bank=$1 and s.kind=$2 order by c.id limit 1",bank,kind);
  check(offering);
  return offering.id as string;
}
