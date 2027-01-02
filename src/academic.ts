import { normalizeCatalogName } from "./catalogSearch";
import type { Row } from "./client";

const normalized = (value: unknown) => normalizeCatalogName(typeof value === "string" ? value : "");
// Only unambiguous exact/prefix matches are suggested; no changes to the database until save.
function uniqueMatch(rows: Row[], value: unknown): Row | undefined {
  const key = normalized(value);
  if (key.length < 3) return;
  const exact = rows.filter(r => normalized(r.name) === key);
  if (exact.length === 1) return exact[0];
  const partial = rows.filter(r => normalized(r.name).split(" ").some(word => word.startsWith(key)) || normalized(r.name).startsWith(key));
  return partial.length === 1 ? partial[0] : undefined;
}
export function academicProfile(prefs: Row | undefined, catalog: Row) {
  const p = prefs ?? {};
  const university = catalog.universities.find((u:Row) => u.id === p.universityId) ?? uniqueMatch(catalog.universities,p.university);
  const faculties = catalog.faculties.filter((f:Row)=>f.university_id===university?.id);
  const faculty = faculties.find((f:Row)=>f.id===p.facultyId) ?? uniqueMatch(faculties,p.faculty);
  const offerings: Row[] = catalog.subjects.filter((s:Row)=>s.faculty_id===faculty?.id);
  const curriculum = (catalog.curriculum ?? []).filter((s:Row)=>s.faculty_id===faculty?.id);
  const savedCurriculum: Row[] = curriculum.filter((s:Row)=>(p.curriculumIds??[]).includes(s.id));
  const personal: string[] = Array.isArray(p.personalSubjects) ? p.personalSubjects : [];
  const names = new Set([...savedCurriculum.map(s=>normalized(s.name)),...personal.map(normalized)]);
  const sharedIds = new Set<string>(p.sharedSubjectIds ?? []);
  const shared: Row[] = university && (faculty || String(p.faculty ?? "").trim())
    ? (catalog.sharedSubjects ?? []).filter((s:Row) => {
      if (!faculty && !s.offering_id) return false;
      const existing=offerings.some(o=>o.definition_id===s.id && o.kind_id===s.kind_id);
      const blocked=(catalog.blockedShared??[]).some((o:Row)=>o.faculty_id===faculty?.id && o.definition_id===s.id && o.kind_id===s.kind_id);
      return !existing && !blocked;
    }).map((s:Row)=>({...s,shared:true,definition_id:s.id,faculty_id:faculty?.id,faculty:faculty?.name??p.faculty,university:university.name}))
    : [];
  const selected = [...offerings,...shared].filter(s=>(p.subjectIds??[]).includes(s.id)&&!s.shared || sharedIds.has(s.definition_id) || names.has(normalized(s.name)));
  return { university, faculty, offerings, curriculum, savedCurriculum, selected, personal, shared };
}
export function completeAcademicProfile(p?:Row){return !!p?.universityId && !!(p.facultyId || String(p.faculty??"").trim()) && !!((p.subjectIds?.length??0)+(p.sharedSubjectIds?.length??0)+(p.curriculumIds?.length??0)+(p.personalSubjects?.length??0));}
