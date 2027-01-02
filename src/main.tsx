import "./theme";
import { useState, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Calculator,
  Globe,
  Languages,
  Lightbulb,
  TrendingUp,
  ClipboardList,
  Landmark,
  GraduationCap,
  History,
  ArrowLeft,
  ArrowRight,
  ChartNoAxesCombined,
  LogOut,
  UserRound,
  ChevronRight,
  BookOpen,
  Search,
  X,
  Bell,
  House,
  Timer,
  LayoutDashboard,
} from "lucide-react";
import { request, Failure, failureKey, type Row } from "./client";
import {
  languageChosen,
  LanguageProvider,
  LanguagePicker,
  useLanguage,
  type Key,
} from "./i18n";
import Setup from "./Setup";
import Notifications from "./Notifications";
import { academicProfile, completeAcademicProfile } from "./academic";
import { trackTraffic } from "./traffic";
import { searchCatalog } from "./catalogSearch";
import Avatar from "./Avatar";
import { Account, Overview } from "./Account";
import { Footer, Info, information } from "./Footer";

import Landing, { Logo } from "./Landing";
import "@fontsource-variable/manrope";
import "./style.css";
import "./phase.css";
import "./redesign.css";
import "./studio.css";
const hasLanguage = languageChosen();
const Exam = lazy(() => import("./Exam"));
const Admin = lazy(() => import("./AdminPanel"));
const icons = new Map([
  ["Amaliy matematika", Calculator],
  ["Dinshunoslik", Globe],
  ["Falsafa", Lightbulb],
  ["Ingliz tili", Languages],
  ["Iqtisodiy ta'limotlar tarixi", TrendingUp],
]);
function SubjectIcon({ name }: { name: string }) {
  const Icon = icons.get(name) ?? BookOpen;
  return <Icon />;
}
function Dashboard({
  user,
  section,
  initialMode,
  retry,
  local,
}: {
  user: Row;
  section: "home" | "exams" | "results" | "profile";
  initialMode?: "exam" | "practice";
  retry: string;
  local: boolean;
}) {
  const { t, lang, name } = useLanguage();
  const profile = section === "profile";
  const results = section === "results";
  const home = section === "home";
  const exams = section === "exams";
  const [data, set] = useState<Row>(),
    [page, pageTo] = useState(0),
    [error, fail] = useState<Key>();
  const [choices, choose] = useState<string[]>([]),
    [search, setSearch] = useState(""),
    [busy, wait] = useState(false);

  useEffect(() => {
    Promise.all([request("catalog"), request("history?page=" + page)])
      .then(([catalog, history]) => {
        set({ ...catalog, history });
        const s = catalog.subjects.find((s: Row) => s.id === retry);
        if (s) {
          choose([s.kind, s.university, s.faculty, s.name]);
          setSearch("");
        }
      })
      .catch((e) => fail(failureKey(e)));
  }, [page, retry]);
  if (!data) return <p>{t(error ?? "loading")}</p>;
  const keys = ["kind", "university", "faculty", "name"],
    titles = [
      t("pickType"),
      t("pickUni"),
      t("pickFaculty"),
      t("pickSubject"),
      t("configure"),
    ];
  const n = choices.length;
  const prefs = user.preferences;
  const academic = academicProfile(prefs, data);
  const savedFaculty = academic.faculty;
  const quick = !!academic.university && !!(savedFaculty || String(prefs?.faculty??"").trim()) && !retry && (!local || completeAcademicProfile(prefs));
  const configured = !!prefs?.universityId && !!(savedFaculty || prefs?.faculty);
  const hasSavedSubjects = !!((prefs?.subjectIds?.length??0)+(prefs?.sharedSubjectIds?.length??0)+(prefs?.curriculumIds?.length??0)+(prefs?.personalSubjects?.length??0));
  const available = hasSavedSubjects ? academic.selected : academic.offerings;
  const candidates = quick ? available : data.subjects;
  const list: Row[] = candidates.filter((s: Row) => choices.every((v, i) => s[keys[i]] === v));
  const l=(uz:string,ru:string,en:string)=>lang==="uz"?uz:lang==="ru"?ru:en;
  const needsProfile = !local && !retry && !configured;
  const noOfferings = !local && !retry && configured && !available.some(s=>s.ready===true);
  const subject = list[0];
  // The public directory is independent of the available question banks.
  const options: string[] =
    n === 0
      ? data.examTypes.filter((r:Row)=>!quick || available.some(s=>s.kind===r.name)).map((r: Row) => r.name)
      : n === 1
        ? data.universities.map((r: Row) => r.name)
        : n === 2
          ? data.faculties
              .filter((r: Row) => r.university === choices[1])
              .map((r: Row) => r.name)
          : n === 3
            ? [...new Set<string>(list.map((s) => s.name))]
            : [];
  const searchable = n >= 1 && n <= 3 && options.length > 0;
  const searchLabel = t(
    n === 1 ? "searchUniversity" : n === 2 ? "searchFaculty" : "searchSubject",
  );
  const visibleOptions = searchable
    ? searchCatalog(options, search, name)
    : options;
  const ready = (v: string) =>
    list.some((s) => s[keys[n]] === v && s.ready === true);
  const Icon = [ClipboardList, Landmark, GraduationCap, BookOpen][n];
  const max = subject?.ready;
  const labels = [
    t("type"),
    t("uni"),
    t("faculty"),
    t("subject"),
    t("settings"),
  ];
  return (
    <>
      {home ? <>
        <section className="studio-greeting">
          <h1>{t("hello")}, {user.preferences?.displayName || user.name}!</h1>
          <p>{l("Bugungi tayyorgarlikni boshlang.","Начните сегодняшнюю подготовку.","Start today's preparation.")}</p>
        </section>
        <section className="exam-launch">
          <div className="exam-launch-copy">
            <span><ClipboardList/> {l("Imtihonlar","Экзамены","Exams")}</span>
            <h2>{l("Imtihonni boshlang","Начните экзамен","Start an exam")}</h2>
            <p>{l("Fan va imtihon turini tanlang. Akademik profilingiz saqlanadi.","Выберите предмет и режим. Ваш учебный профиль сохранён.","Choose a subject and exam mode. Your academic profile stays saved.")}</p>
          </div>
          <div className="exam-launch-options">
            <a href="#exams/practice"><span className="launch-icon"><BookOpen/></span><span><strong>{t("practice")}</strong><small>{l("Erkin vaqt va tushuntirishlar","Свободное время и объяснения","Flexible time and explanations")}</small></span><ChevronRight/></a>
            <a href="#exams/real"><span className="launch-icon"><Timer/></span><span><strong>{t("exam")}</strong><small>{l("Vaqt chegarasi bilan sinov","Испытание с ограничением времени","Timed exam simulation")}</small></span><ChevronRight/></a>
          </div>
        </section>
      </> : <section className="studio-greeting">
        {profile ? <div className="studio-profile-head"><Avatar src={user.preferences?.photo || user.avatar} name={user.preferences?.displayName || user.name}/><div><h1>{t("hello")}, {user.preferences?.displayName || user.name}!</h1><p>{l("Ta’lim ma’lumotlaringiz va profil sozlamalari.","Ваши учебные данные и настройки.","Your education and profile settings.")}</p></div><a className="moreSettings btn" href="#settings">{t("setupProfile")}</a></div>
        : <><h1>{results ? l("Natijalar","Результаты","Results") : l("Imtihonlar","Экзамены","Exams")}</h1><p>{results ? l("Tayyorgarlik natijalari va imtihonlar tarixi.","Результаты подготовки и история экзаменов.","Track your preparation and exam history.") : l("Profilingizga saqlangan fanlar bo‘yicha tayyorlaning.","Готовьтесь по сохранённым предметам.","Prepare using subjects saved in your profile.")}</p></>}
      </section>}
      {!results && <section className="academic-strip">
        <div><span className="academic-icon"><Landmark/></span><div><small>{t("uni")}</small><strong>{academic.university?.name || prefs?.university || t("notSet")}</strong></div></div>
        <div><span className="academic-icon"><GraduationCap/></span><div><small>{t("faculty")}</small><strong>{savedFaculty?.name || prefs?.faculty || t("notSet")}</strong></div></div>
        <div><span className="academic-icon"><BookOpen/></span><div><small>{l("Mening fanlarim","Мои предметы","My subjects")}</small><strong>{academic.selected.length || academic.savedCurriculum.length || academic.personal.length ? l("Saqlangan","Сохранены","Saved") : t("notSet")}</strong></div></div>
        <a href="#settings" className="academic-edit">{l("Tahrirlash","Изменить","Edit")} <ChevronRight size={16}/></a>
      </section>}
      {(profile||exams&&noOfferings) && <section className="card profile-courses"><h2>{l("Mening fanlarim","Мои предметы","My subjects")}</h2><div className="course-tags">{[...new Set([...academic.selected.map(s=>s.name),...academic.savedCurriculum.map(s=>s.name),...academic.personal])].map((n:string)=><span key={n}>{n}</span>)}</div>{!academic.selected.length&&!academic.savedCurriculum.length&&!academic.personal.length&&<p>{l("Profilingizda fanlarni belgilang.","Выберите предметы в профиле.","Choose your subjects in your profile.")}</p>}</section>}
      {(home || results || profile) && <Overview />}
      <div className={exams ? "workspace studio-exam-grid" : "profile"}>
        {exams && (
          <section className="card setup" id="new-practice">
            <div className="row">
              <h2>{t("newTest")}</h2>
              {!needsProfile&&!noOfferings&&<span className="chip">{quick ? (n === 0 ? 1 : n === 3 ? 2 : 3) + " / 3" : (n + 1) + " / 5"}</span>}
            </div>
            {needsProfile ? <div className="setup-empty"><GraduationCap size={36}/><h3>{l("Avval ta’lim profilingizni sozlang","Сначала настройте учебный профиль","Set up your academic profile first")}</h3><p>{l("Universitet, fakultet va fanlarni bir marta saqlang. Keyingi safar faqat imtihon turini va fanini tanlaysiz.","Сохраните вуз, факультет и предметы один раз.","Save your institution, faculty and subjects once.")}</p><a className="btn" href="#settings">{t("setupProfile")} <ArrowRight/></a></div> : noOfferings ? <div className="setup-empty"><BookOpen size={36}/><h3>{l("Fanlaringiz uchun testlar hali tayyor emas","Тесты по вашим предметам пока недоступны","Tests for your subjects are not available yet")}</h3><p>{l("Profilingiz saqlangan. Sozlamalarda mavjud umumiy test fanlarini ham tanlashingiz mumkin.","Ваш профиль сохранён. В настройках можно выбрать общие тестовые предметы.","Your profile is saved. Choose available shared exam subjects in settings.")}</p><a href="#settings">{t("setupProfile")}</a></div> : <><ol className="steps" aria-label={t("steps")}>
              {labels.map((label, i) => quick && (i === 1 || i === 2) ? null : (
                <li
                  key={label}
                  className={n >= i ? "reached" : ""}
                  aria-current={n === i ? "step" : undefined}
                >
                  {label}
                </li>
              ))}
            </ol>
            <div className="row">
              <h3 aria-live="polite">{titles[n]}</h3>
              {n > 0 && (
                <button
                  disabled={busy}
                  className="quiet back"
                  onClick={() => {
                    fail(undefined);
                    choose(quick && n === 3 ? [] : choices.slice(0, -1));
                    setSearch("");
                  }}
                >
                  <ArrowLeft /> {t("back")}
                </button>
              )}
            </div>
            {n > 0 && (
              <small className="trail">
                {choices.map((v) => name(v).split(" — ")[0]).join(" / ")}
              </small>
            )}
            {searchable && (
              <div className="catalog-search">
                <Search aria-hidden="true" />
                <input
                  type="search"
                  aria-label={searchLabel}
                  placeholder={searchLabel}
                  value={search}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(event) => setSearch(event.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="quiet search-clear"
                    aria-label={t("clearCatalogSearch")}
                    onClick={() => setSearch("")}
                  >
                    <X aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
            {n < 4 && !options.length ? (
              <p>{t("noSubjects")}</p>
            ) : n < 4 && !visibleOptions.length ? (
              <p role="status">{t("catalogNoMatches")}</p>
            ) : n < 4 ? (
              visibleOptions.map((v) => (
                <button
                  className={n === 3 ? "line subject" : "line"}
                  key={v}
                  disabled={(n > 0 || quick) && !ready(v)}
                  onClick={() => {
                    choose(quick && n === 0 ? [v, academic.university!.name, savedFaculty?.name ?? prefs.faculty] : [...choices, v]);
                    setSearch("");
                  }}
                >
                  <span className="tile">
                    {n === 3 ? <SubjectIcon name={v} /> : <Icon />}
                  </span>
                  <span>{name(v)}</span>
                  {(n > 0 || quick) && !ready(v) && <small>{t("comingSoon")}</small>}
                  <ChevronRight />
                </button>
              ))
            ) : !max ? (
              <p>{t("noQuestions")}</p>
            ) : (
              <Setup
                {...{
                  subject,
                  limits: data.limits,
                  initialMode,
                  busy,
                  wait,
                }}
              />
            )}
            </>}{error && <p role="alert">{t(error)}</p>}
          </section>
        )}
        <section className="card history">
          <div className="row">
            <h2>{results || profile ? t("history") : t("recent")}</h2>
            <History />
          </div>
          {!data.history.length && (
            <div className="empty">
              <span className="tile">
                <ChartNoAxesCombined />
              </span>
              <b>{t("empty")}</b>
              <small>{t("emptyHint")}</small>
            </div>
          )}
          {data.history.slice(0, results || profile ? 10 : 3).map((a: Row) => (
            <a className="record row" key={a.id} href={"#exam/" + a.id}>
              <div>
                <b>{name(a.name)}</b>
                <small>{t(a.mode === "exam" ? "exam" : "practice")}</small>
                <small>
                  {new Date(a.started).toLocaleString(lang, {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </small>
              </div>
              <span className={a.finished ? "chip" : "resume"}>
                {a.finished
                  ? a.result
                    ? a.result.sum.toLocaleString(lang) + " / 100"
                    : a.score + " / " + a.total * a.points
                  : t("resume")}
              </span>
            </a>
          ))}
          {results || profile ? (
            <div className="actions">
              {page > 0 && (
                <button className="ghost" onClick={() => pageTo(page - 1)}>
                  {t("prev")}
                </button>
              )}
              {data.history.length > 10 && (
                <button onClick={() => pageTo(page + 1)}>{t("next")}</button>
              )}
            </div>
          ) : (
            <a className="more" href="#results">
              {t("all")} <ArrowRight />
            </a>
          )}
        </section>
      </div>
    </>
  );
}
function App() {
  const { t, change, lang } = useLanguage();
  const [route, routeTo] = useState(location.hash.slice(1)),
    [user, set] = useState<Row | null>(),
    [local, mode] = useState(false),
    [error, fail] = useState<Key>();
  useEffect(() => {
    window.onhashchange = () => {
      routeTo(location.hash.slice(1));
      window.scrollTo(0, 0);
    };
    request("mode")
      .then((m) => {
        mode(m.local);
        return request("me");
      })
      .then((u) => {
        set(u);
        if (!hasLanguage && u.preferences?.language)
          change(u.preferences.language);
        if (u.preferences?.theme)
          document.documentElement.dataset.theme = u.preferences.theme;
      })
      .catch((e) =>
        e instanceof Failure && e.status === 401
          ? set(null)
          : fail(failureKey(e)),
      );
  }, []);
  useEffect(() => {
    if (user && route !== "settings")
      document.documentElement.dataset.theme =
        user.preferences?.theme ?? "light";
  }, [user, route]);
  useEffect(() => {
    if (user === undefined || user?.role === "admin") return;
    const visit = () => {
      if (document.visibilityState === "visible") trackTraffic();
    };
    visit();
    const timer = window.setInterval(visit, 180000);
    document.addEventListener("visibilitychange", visit);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange",visit); };
  }, [user]);
  if (user === undefined)
    return <main className="inner wrap">{t(error ?? "loading")}</main>;

  const [page, id] = route.split("/");
  if (information.includes(page)) return <Info page={page} />;
  if (!user) return <Landing local={local} />;
  if (!local && user.role === "student" && !completeAcademicProfile(user.preferences) && !["exam","notifications","profile"].includes(page))
    return (
      <Account
        user={user}
        welcome={!completeAcademicProfile(user.preferences)}
        save={set}
      />
    );

  const label = (uz:string,ru:string,en:string) => lang==="uz"?uz:lang==="ru"?ru:en;
  const active = page === "exam" || page === "retry" ? "exams" : page === "settings" ? "profile" : ["exams","results","notifications","profile","admin"].includes(page) ? page : "home";
  const navItems = [
    { id:"home", href:"#", name:t("home"), Icon:House },
    { id:"exams", href:"#exams", name:label("Imtihonlar","Экзамены","Exams"), Icon:ClipboardList },
    { id:"results", href:"#results", name:label("Natijalar","Результаты","Results"), Icon:ChartNoAxesCombined },
    { id:"notifications", href:"#notifications", name:label("Xabarlar","Уведомления","Notifications"), Icon:Bell },
    { id:"profile", href:"#profile", name:t("profile"), Icon:UserRound },
    ...(user.role === "admin" ? [{id:"admin",href:"#admin",name:t("admin"),Icon:LayoutDashboard}] : []),
  ];
  return (
    <div className="studio-shell">
      <nav className="studio-nav" aria-label={label("Asosiy navigatsiya","Основная навигация","Main navigation")}>
        <div className="studio-nav-brand"><Logo/></div>
        {navItems.map(({id,href,name,Icon}) => <a key={id} href={href} aria-label={name} aria-current={active===id?"page":undefined} title={name}><Icon aria-hidden="true"/><span>{name}</span></a>)}
      </nav>
      <div className="studio-main">
        <header className="studio-topbar">
          <div className="wrap row">
            <div className="studio-brand"><Logo/><strong>Exam Atmos</strong></div>
            <div className="studio-top-actions">
              {page !== "settings" && <LanguagePicker />}
              {local && <small className="demo">DEMO</small>}
              <a className="studio-avatar-link" href="#profile" aria-label={label("Mening profilim","Мой профиль","My profile")}><Avatar src={user.preferences?.photo || user.avatar} name={user.preferences?.displayName || user.name}/></a>
              <button className="quiet studio-logout" title={t("logout")} aria-label={t("logout")} onClick={async () => {
                try { await request("auth/logout", {}); location.replace("/"); location.reload(); }
                catch (e) { alert(t(failureKey(e))); }
              }}><LogOut/></button>
            </div>
          </div>
        </header>
        <main className={"inner wrap studio-content " + (page === "admin" ? "admin" : "")} key={route}>
          <Suspense fallback={t("loading")}>
            {page === "exam" ? <Exam id={id} />
              : page === "settings" ? <Account user={user} welcome={false} save={set} embedded />
              : page === "notifications" ? <Notifications />
              : page === "admin" && user.role === "admin" ? <Admin />
              : <Dashboard section={page==="profile"?"profile":page==="results"?"results":page==="exams"||page==="retry"?"exams":"home"} initialMode={page==="exams"?(id==="practice"?"practice":"exam"):undefined} retry={page==="retry"?id:""} user={user} local={local} />}
          </Suspense>
        </main>
        {page !== "exam" && <Footer />}
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>,
);

