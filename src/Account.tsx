import { useEffect, useState } from "react";
import { ArrowLeft, Settings2, Trash2 } from "lucide-react";
import { LanguagePicker, useLanguage, type Key } from "./i18n";
import { request, go, failureKey, type Row } from "./client";
import { Logo } from "./Landing";
import { Footer } from "./Footer";
import Avatar from "./Avatar";
import { academicProfile, completeAcademicProfile } from "./academic";

export function Overview() {
  const { t, lang } = useLanguage();
  const [stats, set] = useState<Row>(),
    [error, fail] = useState<Key>();
  useEffect(() => {
    request("summary")
      .then(set)
      .catch((e) => fail(failureKey(e)));
  }, []);
  if (!stats) return <p>{t(error ?? "loading")}</p>;
  const fmt = (n: number) =>
    n.toLocaleString(lang, { maximumFractionDigits: 2 });
  const recent: number[] = stats.recent;
  const cells: [Key, string][] = [
    ["allAttempts", String(stats.completed)],
    ["average", stats.exams ? fmt(stats.average) : "—"],
    ["best", stats.exams ? fmt(stats.best) : "—"],
    ["passRate", stats.exams ? fmt(stats.rate) + "%" : "—"],
  ];
  return (
    <section className="card overview">
      <h2>{t("examStats")}</h2>
      <div className="metrics">
        {cells.map(([k, v]) => (
          <div key={k}>
            <small>{t(k)}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      {recent.length ? (
        <>
          <h3>{t("trend")}</h3>
          <div className="bars">
            {recent.map((v, i) => (
              <div key={i}>
                <b>{fmt(v)}</b>
                <div style={{ height: Math.max(2, v) + "px" }} />
                <small>#{stats.exams - recent.length + i + 1}</small>
              </div>
            ))}
          </div>
          <small>{t("statsHint")}</small>
        </>
      ) : (
        <small>{t("noStats")}</small>
      )}
    </section>
  );
}

async function avatar(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5000000
  )
    throw new Error();
  const bitmap = await createImageBitmap(file);
  const size = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 240;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 240, 240);
  ctx.drawImage(
    bitmap,
    (bitmap.width - size) / 2,
    (bitmap.height - size) / 2,
    size,
    size,
    0,
    0,
    240,
    240,
  );
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.86);
}
export function Account({
  user,
  welcome,
  save,
  embedded = false,
}: {
  user: Row;
  welcome: boolean;
  save: (v: Row) => void;
  embedded?: boolean;
}) {
  const { t, lang } = useLanguage();
  const initial = {
    displayName: user.name.slice(0, 200) || "Student",
    university: "",
    faculty: "",
    universityId: null,
    facultyId: null,
    subjectIds: [],
    sharedSubjectIds: [],
    curriculumIds: [],
    personalSubjects: [],
    year: 0,
    theme: "light",
    photo: null,
    ...user.preferences,
  };
  const [p, edit] = useState(initial),
    [busy, wait] = useState(false),
    [error, fail] = useState<Key>(),
    [confirm, ask] = useState("");
  const [schools, list] = useState<Row>({ universities: [], faculties: [], subjects: [], curriculum: [] });
  useEffect(() => {
    request("catalog")
      .then((c) => { list(c); edit((old:Row)=>{const a=academicProfile(old,c);return {...old,universityId:a.university?.id??old.universityId,university:a.university?.name??old.university,facultyId:a.faculty?.id??old.facultyId,faculty:a.faculty?.name??old.faculty};}); })
      .catch((e) => fail(failureKey(e)));
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = p.theme;
  }, [p.theme, user]);
  const label = lang === "uz" ? "Mening fanlarim" : lang === "ru" ? "Мои предметы" : "My subjects";
  const subjects: Row[] = schools.subjects.filter((s: Row) => s.faculty_id === p.facultyId);
  const shared = academicProfile({...p, personalSubjects:[]},schools).shared;
  const sharedChoices = [...new Map(shared.filter(s=>!subjects.some(o=>o.definition_id===s.id)).map(s=>[s.id,s])).values()];
  const [program,setProgram]=useState("");
  const [manual,setManual] = useState<string>((p.personalSubjects ?? []).join("\n"));
  const curriculum: Row[] = (schools.curriculum ?? []).filter((s: Row) => s.faculty_id === p.facultyId);
  const localLabel = (uz:string,ru:string,en:string) => lang==="uz"?uz:lang==="ru"?ru:en;
  const programmes = [...new Set<string>(curriculum.map(s=>s.program))];
  const valid = completeAcademicProfile({...p,personalSubjects:manual.split(/\n/).map(x=>x.trim()).filter(Boolean)});
  async function submit(skip = false) {
    if (welcome && !valid) { fail("badInput"); return; }
    wait(true);
    fail(undefined);
    try {
      const preferences = await request(
        "profile",
        { ...(skip ? initial : p), personalSubjects: skip ? (initial.personalSubjects ?? []) : manual.split(/\n/).map(x=>x.trim()).filter(Boolean), language: lang },
        "PUT",
      );
      document.documentElement.dataset.theme = preferences.theme;
      go(welcome ? "" : "profile");
      save({ ...user, preferences });
    } catch (e) {
      fail(failureKey(e));
    } finally {
      wait(false);
    }
  }
  async function remove() {
    if (confirm !== "DELETE") return;
    wait(true);
    try {
      await request("profile", { confirm }, "DELETE");
      location.replace("/");
      location.reload();
    } catch (e) {
      fail(failureKey(e));
      wait(false);
    }
  }
  return (
    <>
      {!embedded && <header>
        <div className="wrap row">
          <Logo />
          <LanguagePicker />
        </div>
      </header>}
      <div className={embedded ? "studio-settings accountPage" : "inner wrap accountPage"}>
        {!welcome && (
          <a href="#profile" className="actions">
            <ArrowLeft size={18} />
            {t("profile")}
          </a>
        )}
        <div className="studio-account-heading"><div><h1>{t(welcome?"welcome":"setupProfile")}</h1><p>{localLabel("Ta’lim profilingizni bir marta sozlang. Keyingi sinovlarda qayta tanlash shart emas.","Настройте учебный профиль один раз.","Set up your academic profile once.")}</p></div></div>
        <section className="card academic-form">
          <div className="row">
            <h2>{localLabel("Ta’lim ma’lumotlari","Учебные данные","Academic details")}</h2>
            <Settings2 />
          </div>
          <p>{localLabel("OTM, fakultet va fanlarni saqlang. Ro‘yxatda yo‘q ma’lumotni qo‘lda kiriting.","Сохраните вуз, факультет и предметы.","Save your institution, faculty and subjects.")}</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="identity">
              <Avatar
                src={p.photo || user.avatar}
                name={p.displayName || user.name}
              />
              <div>
                <b>{p.displayName || user.name}</b>
                <small>{user.email ?? user.login}</small>
              </div>
            </div>
            <div className="inputs">
              <label>
                {t("display")}
                <input
                  required
                  maxLength={200}
                  value={p.displayName}
                  onChange={(e) => edit({ ...p, displayName: e.target.value })}
                />
              </label>
              <label>
                {t("year")}
                <select
                  value={p.year}
                  onChange={(e) => edit({ ...p, year: +e.target.value })}
                >
                  {Array.from({ length: 9 }, (_, i) => (
                    <option key={i} value={i}>
                      {i || t("notSet")}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("uni")}
                <select value={p.universityId || ""} onChange={(e) => {
                  const u = schools.universities.find((s: Row) => s.id === e.target.value);
                  edit({ ...p, universityId: u?.id ?? null, university: u?.name ?? "", facultyId: null, faculty: "", subjectIds: [], sharedSubjectIds: [], curriculumIds: [] }); setManual(""); setProgram("");
                }}>
                  <option value="">{p.university || t("notSet")}</option>
                  {schools.universities.map((s: Row) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
              <label>
                {t("faculty")}
                <select value={p.facultyId || ""} disabled={!p.universityId} onChange={(e) => {
                  const f = schools.faculties.find((s: Row) => s.id === e.target.value && s.university_id === p.universityId);
                  edit({ ...p, facultyId: f?.id ?? null, faculty: f?.name ?? "", subjectIds: [], sharedSubjectIds: [], curriculumIds: [] }); setManual(""); setProgram("");
                }}>
                  <option value="">{p.faculty || t("notSet")}</option>
                  {schools.faculties.filter((f: Row) => f.university_id === p.universityId).map((f: Row) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </label>
            </div>
            {p.universityId && !p.facultyId && <label>
              {localLabel("Fakultetingiz ro‘yxatda yo‘qmi? Nomini yozing", "Нет факультета в списке? Введите название", "Faculty not listed? Enter its name")}
              <input maxLength={200} value={p.faculty} onChange={e=>edit({...p,faculty:e.target.value})}/>
            </label>}
            {p.facultyId && <fieldset className="academic-subjects">
              <legend>{label} · {localLabel("Test fanlari","Доступные тесты","Exam subjects")}</legend>
              {subjects.length ? subjects.map((s) => <label key={s.id}>
                <input type="checkbox" checked={(p.subjectIds ?? []).includes(s.id) || (p.sharedSubjectIds??[]).includes(s.definition_id)} onChange={(e) => {
                  const checked = e.target.checked;
                  edit((old: Row) => ({ ...old, subjectIds: checked ? [...new Set([...(old.subjectIds ?? []), s.id])] : (old.subjectIds ?? []).filter((id: string) => id !== s.id),sharedSubjectIds: (old.sharedSubjectIds??[]).filter((id:string)=>id!==s.definition_id) }));
                }} />
                {s.name}{!s.ready&&<small>{t("comingSoon")}</small>}
              </label>) : <small>{sharedChoices.length ? localLabel("Fakultetga alohida test biriktirilmagan. Quyidagi umumiy fanlardan tanlang.","Выберите общие предметы ниже.","Choose from the shared subjects below.") : t("noSubjects")}</small>}
            </fieldset>}
            {sharedChoices.length > 0 && p.universityId && (p.facultyId || p.faculty.trim()) && <fieldset className="academic-subjects">
              <legend>{localLabel("Umumiy test fanlari","Общие тестовые предметы","Shared exam subjects")}</legend>
              <small>{localLabel("Platformada mavjud testlar. O‘zingiz o‘qiydigan fanlarni belgilang.","Доступные тесты платформы. Выберите свои предметы.","Available platform tests. Select the subjects you study.")}</small>
              {sharedChoices.map(s=><label key={s.id}><input type="checkbox" checked={(p.sharedSubjectIds??[]).includes(s.id)} onChange={e=>{const checked=e.target.checked;edit((old:Row)=>({...old,sharedSubjectIds:checked?[...new Set([...(old.sharedSubjectIds??[]),s.id])]:(old.sharedSubjectIds??[]).filter((id:string)=>id!==s.id)}));}}/>{s.name}</label>)}
            </fieldset>}
            {curriculum.length > 0 && <fieldset className="academic-subjects">
              <legend>{localLabel("Rasmiy o‘quv reja fanlari","Предметы учебного плана","Official curriculum subjects")}</legend>
              <small>{localLabel("Fanlar o‘quv dasturiga tegishli; hammasida test mavjud bo‘lmasligi mumkin.","Предметы учебного плана; тесты доступны не для всех.","Curriculum subjects; not all have tests yet.")}</small>
              {programmes.length>1&&<label>{localLabel("Yo‘nalish","Направление","Program")}<select value={program} onChange={e=>setProgram(e.target.value)}><option value="">{localLabel("Barcha yo‘nalishlar","Все направления","All programs")}</option>{programmes.map(v=><option key={v}>{v}</option>)}</select></label>}
              {curriculum.filter(s=>!program||s.program===program).map(s=><label key={s.id}><input type="checkbox" checked={(p.curriculumIds??[]).includes(s.id)} onChange={e=>{const checked=e.target.checked;edit((old:Row)=>({...old,curriculumIds:checked?[...new Set([...(old.curriculumIds??[]),s.id])]:(old.curriculumIds??[]).filter((id:string)=>id!==s.id)}));}}/>{s.name} · {s.program}</label>)}
            </fieldset>}
            {p.universityId && <label>{localLabel("Ro‘yxatda yo‘q fanlar (har satrga bittadan)","Другие предметы (по одному в строке)","Other subjects (one per line)")}
              <textarea value={manual} maxLength={4800} rows={3} onChange={e=>setManual(e.target.value)}/>
              <small>{localLabel("Faqat shaxsiy profilingizda saqlanadi.","Сохраняются только в вашем профиле.","Saved only in your own profile.")}</small>
            </label>}
            <label>
              {t("photoUpload")} · JPG, PNG, WebP ≤ 5 MB
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  wait(true);
                  fail(undefined);
                  try {
                    const photo = await avatar(f);
                    edit((old: Row) => ({ ...old, photo }));
                  } catch {
                    fail("badInput");
                  } finally {
                    wait(false);
                  }
                }}
              />
            </label>
            {p.photo && (
              <button
                type="button"
                className="quiet"
                onClick={() => edit({ ...p, photo: null })}
              >
                {t("resetPhoto")}
              </button>
            )}
            <div className="row">
              <b>{t("language")}</b>
              <LanguagePicker />
            </div>
            <b>{t("theme")}</b>
            <div className="seg">
              {(["system", "light", "dark"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={p.theme === v}
                  onClick={() => edit({ ...p, theme: v })}
                >
                  {t(v)}
                </button>
              ))}
            </div>
            <div className="actions">
              <button disabled={busy||(welcome&&!valid)}>{t("save")}</button>
              {welcome&&!valid&&<small>{localLabel("Universitet, fakultet va kamida bitta fanni belgilang.","Выберите вуз, факультет и хотя бы один предмет.","Select an institution, faculty and at least one subject.")}</small>}

            </div>
          </form>
          {!welcome && user.role === "student" && (
            <details className="danger">
              <summary>{t("removeAccount")}</summary>
              <label>
                {t("removeHint")}
                <input
                  autoComplete="off"
                  value={confirm}
                  onChange={(e) => ask(e.target.value)}
                />
              </label>
              <button onClick={remove} disabled={busy || confirm !== "DELETE"}>
                <Trash2 />
                {t("removeAccount")}
              </button>
            </details>
          )}
          {error && <p role="alert">{t(error)}</p>}
        </section>
      </div>
      {!embedded && <Footer />}
    </>
  );
}

