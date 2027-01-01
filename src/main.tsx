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
import AcademicVisual from "./AcademicVisual";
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
  profile,
  retry,
  local,
}: {
  user: Row;
  profile: boolean;
  retry: string;
  local: boolean;
}) {
  const { t, lang, name } = useLanguage();
  const [data, set] = useState<Row>(),
    [page, pageTo] = useState(0),
    [error, fail] = useState<Key>();
  const [choices, choose] = useState<string[]>([]),
    [review, confirm] = useState(false),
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
  const quick = !!savedFaculty && !retry && (!local || completeAcademicProfile(prefs));
  const configured = !!prefs?.universityId && !!(savedFaculty || prefs?.faculty);
  const hasSavedSubjects = !!((prefs?.subjectIds?.length??0)+(prefs?.curriculumIds?.length??0)+(prefs?.personalSubjects?.length??0));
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
      <section className={profile ? "welcome personal-heading profile-hero" : "welcome personal-heading study-hero"}>
        <div className="hero-person">
          <div className="hero-greeting"><Avatar src={user.preferences?.photo || user.avatar} name={user.preferences?.displayName || user.name}/><div><small>{l("Shaxsiy kabinet","Личный кабинет","Your workspace")}</small><h1>{t("hello")}, {user.preferences?.displayName || user.name}!</h1></div></div>
          <p>{profile ? l("Ta’lim ma’lumotlaringiz va imtihon natijalaringiz.","Ваши данные и результаты экзаменов.","Your education details and exam results.") : l("Haqiqiy imtihon muhitida o‘zingizni sinab ko‘ring.","Подготовьтесь в условиях настоящего экзамена.","Practice in a realistic exam environment.")}</p>
          <a className={profile?"hero-link moreSettings":"hero-link"} href={profile||needsProfile?"#settings":"#new-practice"} onClick={e=>{if(!profile&&!needsProfile){e.preventDefault();document.getElementById("new-practice")?.scrollIntoView({behavior:"smooth"});}}}>{profile||needsProfile?t("setupProfile"):l("Mashqni boshlash","Начать практику","Start practice")} <ArrowRight size={17}/></a>
        </div>
        {!profile && <div className="hero-image"><img src="/exam-room.webp" alt={l("Imtihon xonasida talabalar","Студенты в экзаменационной аудитории","Students in an exam room")}/><AcademicVisual/></div>}
      </section>
      <section className="academic-strip">
        <div><span className="academic-icon"><Landmark/></span><div><small>{t("uni")}</small><strong>{academic.university?.name || prefs?.university || t("notSet")}</strong></div></div>
        <div><span className="academic-icon"><GraduationCap/></span><div><small>{t("faculty")}</small><strong>{savedFaculty?.name || prefs?.faculty || t("notSet")}</strong></div></div>
        <div><span className="academic-icon"><BookOpen/></span><div><small>{l("Mening fanlarim","Мои предметы","My subjects")}</small><strong>{academic.selected.length || academic.savedCurriculum.length || academic.personal.length ? l("Saqlangan","Сохранены","Saved") : t("notSet")}</strong></div></div>
        <a href="#settings" className="academic-edit">{l("Tahrirlash","Изменить","Edit")} <ChevronRight size={16}/></a>
      </section>
      {(profile||noOfferings) && <section className="card profile-courses"><h2>{l("Mening fanlarim","Мои предметы","My subjects")}</h2><div className="course-tags">{[...new Set([...academic.selected.map(s=>s.name),...academic.savedCurriculum.map(s=>s.name),...academic.personal])].map((n:string)=><span key={n}>{n}</span>)}</div>{!academic.selected.length&&!academic.savedCurriculum.length&&!academic.personal.length&&<p>{l("Profilingizda fanlarni belgilang.","Выберите предметы в профиле.","Choose your subjects in your profile.")}</p>}</section>}
      {profile && <Overview />}
      <div className={profile ? "profile" : "workspace"}>
        {!profile && (
          <section className="card setup" id="new-practice">
            <div className="row">
              <h2>{t("newTest")}</h2>
              {!needsProfile&&!noOfferings&&<span className="chip">{quick ? (n === 0 ? 1 : n === 3 ? 2 : 3) + " / 3" : (n + 1) + " / 5"}</span>}
            </div>
            {needsProfile ? <div className="setup-empty"><GraduationCap size={36}/><h3>{l("Avval ta’lim profilingizni sozlang","Сначала настройте учебный профиль","Set up your academic profile first")}</h3><p>{l("Universitet, fakultet va fanlarni bir marta saqlang. Keyingi safar faqat imtihon turini va fanini tanlaysiz.","Сохраните вуз, факультет и предметы один раз.","Save your institution, faculty and subjects once.")}</p><a className="btn" href="#settings">{t("setupProfile")} <ArrowRight/></a></div> : noOfferings ? <div className="setup-empty"><BookOpen size={36}/><h3>{l("Fanlaringiz uchun testlar hali tayyor emas","Тесты по вашим предметам пока недоступны","Tests for your subjects are not available yet")}</h3><p>{l("Profilingiz saqlangan. Yangi testlar qo‘shilganda bu yerda chiqadi.","Ваш профиль сохранён. Новые тесты появятся здесь.","Your profile is saved. New tests will appear here.")}</p><a href="#settings">{t("setupProfile")}</a></div> : <><ol className="steps" aria-label={t("steps")}>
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
              <h3 aria-live="polite">{review ? t("review") : titles[n]}</h3>
              {n > 0 && (
                <button
                  disabled={busy}
                  className="quiet back"
                  onClick={() => {
                    fail(undefined);
                    if (review) confirm(false);
                    else {
                      choose(quick && n === 3 ? [] : choices.slice(0, -1));
                      setSearch("");
                    }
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
                    choose(quick && n === 0 ? [v, savedFaculty!.university, savedFaculty!.name] : [...choices, v]);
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
                  review,
                  confirm,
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
            <h2>{profile ? t("history") : t("recent")}</h2>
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
          {data.history.slice(0, profile ? 10 : 3).map((a: Row) => (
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
          {profile ? (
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
            <a className="more" href="#profile">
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
  if (page === "settings" || (!local && user.role === "student" && !completeAcademicProfile(user.preferences) && !["exam","notifications","profile"].includes(page)))
    return (
      <Account
        user={user}
        welcome={page !== "settings" && !completeAcademicProfile(user.preferences)}
        save={set}
      />
    );

  return (
    <>
      <header>
        <div className="wrap row">
          <Logo />
          <nav>
            <LanguagePicker />
            <a className="home" href="#">
              {t("home")}
            </a>
            {local && <small className="demo">DEMO</small>}
            {user.role === "admin" && <a href="#admin">{t("admin")}</a>}
            <a className="account" href="#notifications" aria-label={lang === "uz" ? "Xabarlar" : lang === "ru" ? "Уведомления" : "Notifications"}><Bell /></a>
            <a
              className="account"
              href="#profile"
              aria-label={t("profile")}
              title={t("profile")}
            >
              <UserRound />
            </a>
            <button
              className="quiet"
              title={t("logout")}
              aria-label={t("logout")}
              onClick={async () => {
                try {
                  await request("auth/logout", {});
                  location.replace("/");
                  location.reload();
                } catch (e) {
                  alert(t(failureKey(e)));
                }
              }}
            >
              <LogOut />
            </button>
          </nav>
        </div>
      </header>
      <main
        className={"inner wrap " + (page === "admin" ? "admin" : "")}
        key={route}
      >
        <Suspense fallback={t("loading")}>
          {page === "exam" ? (
            <Exam id={id} />
          ) : page === "notifications" ? (
            <Notifications />
          ) : page === "admin" && user.role === "admin" ? (
            <Admin />
          ) : (
            <Dashboard profile={page === "profile"} retry={id} user={user} local={local} />
          )}
        </Suspense>
      </main>
      {page !== "exam" && <Footer />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>,
);

