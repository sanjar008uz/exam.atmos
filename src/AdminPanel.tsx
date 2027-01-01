import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  LayoutDashboard,
  RefreshCw,
  Search,
  TrendingUp,
  UserRound,
  Users,
  Bell,
} from "lucide-react";
import { useLanguage, type Key } from "./i18n";
import { request, failureKey, type Row } from "./client";
import ContentManager from "./Admin";
import Notifications from "./Notifications";
import "./admin.css";

type Section = "overview" | "users" | "attempts" | "content" | "notifications";
const nav = [
  ["overview", "adminOverview", LayoutDashboard],
  ["users", "users", Users],
  ["attempts", "adminExams", ClipboardList],
  ["content", "contentManager", BookOpen],
  ["notifications", "adminPanel", Bell],
] as const;
export default function AdminPanel() {
  const { t,lang } = useLanguage();
  const messages = lang === "uz" ? "Xabarlar" : lang === "ru" ? "Уведомления" : "Notifications";
  const [section, open] = useState<Section>("overview");
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar card">
        <div className="admin-brand">
          <img
            className="admin-brand-logo"
            src="/exam-atmos-round-v23.webp"
            alt=""
            width="44"
            height="44"
          />
          <div>
            <b>Exam Atmos</b>
            <small>{t("adminPanel")}</small>
          </div>
        </div>
        <nav aria-label={t("adminPanel")}>
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={section === id}
              onClick={() => open(id)}
            >
              <Icon />
              {id === "notifications" ? messages : t(label)}
            </button>
          ))}
        </nav>
      </aside>
      <div className="admin-main">
        <div className="admin-title">
          <div>
            <small>{t("adminPanel")}</small>
            <h1>{section === "notifications" ? messages : t(nav.find((n) => n[0] === section)![1])}</h1>
          </div>
        </div>
        {section === "overview" ? (
          <><Analytics /><Traffic /></>
        ) : section === "notifications" ? (
          <Notifications admin />
        ) : section === "content" ? (
          <ContentManager />
        ) : (
          <Records key={section} type={section} />
        )}
      </div>
    </div>
  );
}
function useAdminData(path: string) {
  const [data, set] = useState<Row>(),
    [error, fail] = useState<Key>(),
    [version, refresh] = useState(0),
    [loading, wait] = useState(true);
  useEffect(() => {
    let current = true;
    wait(true);
    fail(undefined);
    set(undefined);
    request(path)
      .then((d) => {
        if (current) set(d);
      })
      .catch((e) => {
        if (current) fail(failureKey(e));
      })
      .finally(() => {
        if (current) wait(false);
      });
    return () => {
      current = false;
    };
  }, [path, version]);
  return { data, error, loading, reload: () => refresh((v) => v + 1) };
}
function Loading({
  error,
  loading,
  reload,
}: {
  error?: Key;
  loading: boolean;
  reload: () => void;
}) {
  const { t } = useLanguage();
  return (
    <section className="card admin-loading" aria-live="polite">
      {loading ? t("loading") : t(error ?? "unavailable")}
      {!loading && (
        <button className="ghost" onClick={reload}>
          <RefreshCw />
          {t("adminRefresh")}
        </button>
      )}
    </section>
  );
}
function Analytics() {
  const { t, lang, name } = useLanguage();
  const { data, error, loading, reload } = useAdminData("admin/analytics");
  if (!data) return <Loading {...{ error, loading, reload }} />;
  const m = data.metrics,
    fmt = (n: number) =>
      Number(n).toLocaleString(lang, { maximumFractionDigits: 1 });
  const metrics = [
    ["users", m.users, Users, "adminRegistered"],
    ["adminNewUsers", m.new_users, TrendingUp, "admin7Days"],
    ["adminActiveUsers", m.active_users, Activity, "adminActiveHint"],
    ["attempts", m.attempts, ClipboardList, "adminAllTime"],
    ["completed", m.completed, CheckCircle2, "adminAllTime"],
    ["adminOngoing", m.ongoing, Clock, "adminCurrent"],
    ["adminQuestions", m.available, BookOpen, "adminApprovedHint"],
    [
      "accuracy",
      m.accuracy === null ? "—" : fmt(m.accuracy) + "%",
      BarChart3,
      "adminAccuracyHint",
    ],
  ] as const;
  const max = Math.max(
    1,
    ...data.activity.flatMap((d: Row) => [d.users, d.attempts]),
  );
  const date = (s: string) =>
    new Date(s + "T00:00:00Z").toLocaleDateString(lang, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  return (
    <>
      <div className="admin-toolbar">
        <span>
          <CalendarDays />
          {t("adminAllTime")} · {t("adminTashkent")}
        </span>
        <button className="ghost" onClick={reload}>
          <RefreshCw />
          {t("adminRefresh")}
        </button>
      </div>
      <div className="metrics">{[
        [lang==="uz"?"24 soatda imtihon boshlaganlar":lang==="ru"?"Начали экзамен за 24 ч":"Exam starters · 24h",m.exam_dau],
        [lang==="uz"?"30 kunda imtihon boshlaganlar":lang==="ru"?"Начали экзамен за 30 дней":"Exam starters · 30d",m.exam_mau],
        [lang==="uz"?"Takroriy imtihon topshirganlar":lang==="ru"?"Повторные участники":"Repeat exam students",m.repeat_students],
      ].map(([label,value])=><div key={label}><small>{label}</small><strong>{fmt(value)}</strong></div>)}</div>
      <div className="admin-kpis">
        {metrics.map(([label, val, Icon, hint]) => (
          <section className="card admin-kpi" key={label}>
            <div className="admin-kpi-top">
              <span>{t(label)}</span>
              <span className="tile">
                <Icon />
              </span>
            </div>
            <strong>{typeof val === "number" ? fmt(val) : val}</strong>
            <small>{t(hint)}</small>
          </section>
        ))}
      </div>
      <div className="admin-charts">
        <section className="card admin-chart">
          <h2>{t("adminActivity")}</h2>
          <small>{t("admin14Days")}</small>
          <div className="admin-legend">
            <span>
              <i className="series-users" />
              {t("adminNewUsers")}
            </span>
            <span>
              <i className="series-attempts" />
              {t("attempts")}
            </span>
          </div>
          <div
            className="admin-bars"
            role="list"
            aria-label={t("adminActivity")}
          >
            {data.activity.map((d: Row, i: number) => (
              <div
                key={d.day}
                className="admin-bar-day"
                role="listitem"
                aria-label={
                  date(d.day) +
                  ": " +
                  t("users") +
                  " " +
                  d.users +
                  ", " +
                  t("attempts") +
                  " " +
                  d.attempts
                }
                title={
                  date(d.day) +
                  ": " +
                  t("users") +
                  " " +
                  d.users +
                  ", " +
                  t("attempts") +
                  " " +
                  d.attempts
                }
              >
                <div className="admin-bar-pair">
                  <i
                    className="series-users"
                    style={{ height: (100 * d.users) / max + "%" }}
                  />
                  <i
                    className="series-attempts"
                    style={{ height: (100 * d.attempts) / max + "%" }}
                  />
                </div>
                <small>{i % 3 === 0 || i === 13 ? date(d.day) : " "}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="card admin-chart">
          <h2>{t("adminModes")}</h2>
          <small>{t("adminAllTime")}</small>
          <div className="admin-mode-list">
            {["exam", "practice", "legacy"].map((mode) => {
              const count =
                data.modes.find((x: Row) => x.mode === mode)?.attempts ?? 0;
              return (
                <div key={mode}>
                  <div className="row">
                    <span>
                      {t(mode === "legacy" ? "adminLegacy" : (mode as Key))}
                    </span>
                    <b>{fmt(count)}</b>
                  </div>
                  <div className="admin-track">
                    <i
                      style={{
                        width:
                          (m.attempts ? (100 * count) / m.attempts : 0) + "%",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="admin-muted-row">
            <span>{t("adminExpired")}</span>
            <b>{fmt(m.expired)}</b>
          </div>
          <div className="admin-muted-row">
            <span>{t("draft")}</span>
            <b>{fmt(m.drafts)}</b>
          </div>
        </section>
      </div>
      <section className="card admin-chart">
        <h2>{t("adminPopular")}</h2>
        {!data.subjects.length ? (
          <p>{t("adminNoRecords")}</p>
        ) : (
          <div className="admin-subjects">
            {data.subjects.map((s: Row) => (
              <div key={s.id} className="admin-subject">
                <div>
                  <b>{name(s.name)}</b>
                  <small>
                    {t("completed")} {fmt(s.completed)} · {t("accuracy")}{" "}
                    {s.accuracy === null ? "—" : fmt(s.accuracy) + "%"}
                  </small>
                </div>
                <div className="admin-track">
                  <i
                    style={{
                      width:
                        (100 * s.attempts) / data.subjects[0].attempts + "%",
                    }}
                  />
                </div>
                <b>{fmt(s.attempts)}</b>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
function Records({ type }: { type: "users" | "attempts" }) {
  const { t, lang, name } = useLanguage();
  const [input, setInput] = useState(""),
    [search, find] = useState(""),
    [page, setPage] = useState(0),
    [status, setStatus] = useState("all");
  const query = new URLSearchParams({
    search,
    page: String(page),
    ...(type === "attempts" ? { status } : {}),
  });
  const { data, error, loading, reload } = useAdminData(
    "admin/" + type + "?" + query,
  );
  const date = (x: any) =>
    x
      ? new Date(x).toLocaleString(lang, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Asia/Tashkent",
        })
      : "—";
  const statusKey = (s: string): Key =>
    s === "completed"
      ? "completed"
      : s === "expired"
        ? "adminExpired"
        : "adminOngoing";
  return (
    <section className="card admin-records">
      <div className="admin-record-header">
        <div>
          <h2>{t(type === "users" ? "adminAllUsers" : "adminAllExams")}</h2>
          <small>
            {t(type === "users" ? "adminUserHint" : "adminExamHint")}
          </small>
        </div>
        <button className="ghost" onClick={reload}>
          <RefreshCw />
          {t("adminRefresh")}
        </button>
      </div>
      <form
        className="admin-search"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(0);
          find(input.trim());
        }}
      >
        <label>
          <Search />
          <input
            aria-label={t("adminSearch")}
            placeholder={t(
              type === "users" ? "adminSearchUsers" : "adminSearchExams",
            )}
            value={input}
            maxLength={200}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <button>{t("adminSearch")}</button>
        {type === "attempts" && (
          <select
            aria-label={t("adminStatus")}
            value={status}
            onChange={(e) => {
              setPage(0);
              setStatus(e.target.value);
            }}
          >
            <option value="all">{t("adminAllStatuses")}</option>
            {["completed", "ongoing", "expired"].map((s) => (
              <option key={s} value={s}>
                {t(statusKey(s))}
              </option>
            ))}
          </select>
        )}
      </form>
      {!data ? (
        <Loading {...{ error, loading, reload }} />
      ) : (
        <>
          <small className="admin-count">
            {t("adminFound")}: {data.total.toLocaleString(lang)}
          </small>
          {!data.rows.length ? (
            <p>{t("adminNoRecords")}</p>
          ) : (
            <div className="admin-table-scroll" tabIndex={0}>
              <table className="admin-table">
                <thead>
                  <tr>
                    {(type === "users"
                      ? [
                          "adminUser",
                          "adminRole",
                          "adminRegistered",
                          "attempts",
                          "completed",
                          "adminLastExam",
                        ]
                      : [
                          "adminUser",
                          "subject",
                          "type",
                          "adminStatus",
                          "adminStarted",
                          "adminResult",
                        ]
                    ).map((k) => (
                      <th key={k} scope="col">
                        {t(k as Key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r: Row) => (
                    <tr key={r.id}>
                      {type === "users" ? (
                        <>
                          <td>
                            <div className="admin-person">
                              <span className="tile">
                                <UserRound />
                              </span>
                              <div>
                                <b>{r.name}</b>
                                <small>{r.email ?? r.login ?? "—"}</small>
                                {r.university && <small>{r.university}</small>}
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="admin-pill" data-kind={r.role}>
                              {t(r.role === "admin" ? "admin" : "adminStudent")}
                            </span>
                          </td>
                          <td>{date(r.created_at)}</td>
                          <td>{r.attempts}</td>
                          <td>{r.completed}</td>
                          <td>{date(r.last_exam)}</td>
                        </>
                      ) : (
                        <>
                          <td>
                            <b>{r.student}</b>
                          </td>
                          <td>{name(r.subject)}</td>
                          <td>
                            {t(
                              r.mode === "legacy"
                                ? "adminLegacy"
                                : r.mode === "exam"
                                  ? "exam"
                                  : "practice",
                            )}
                          </td>
                          <td>
                            <span className="admin-pill" data-kind={r.status}>
                              {t(statusKey(r.status))}
                            </span>
                          </td>
                          <td>{date(r.started)}</td>
                          <td>
                            {r.finished && r.score !== null
                              ? r.score + " / " + r.total * r.points
                              : "—"}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="admin-pager">
            <small>
              {data.total ? Math.min(data.total, page * data.size + 1) : 0}–
              {Math.min(data.total, (page + 1) * data.size)} / {data.total}
            </small>
            <div>
              <button
                className="ghost"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft />
                {t("prev")}
              </button>
              <button
                className="ghost"
                disabled={(page + 1) * data.size >= data.total}
                onClick={() => setPage((p) => p + 1)}
              >
                {t("next")}
                <ChevronRight />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function Traffic() {
 const {lang,t}=useLanguage();
 const {data,error,loading,reload}=useAdminData("admin/traffic");
 const label=lang==="uz"?["Trafik · 30 kun","Tashrif seanslari","Akkauntsiz seanslar","Kirilgan seanslar","Oxirgi 5 daqiqa","Trafik manbalari","Faollik soatlari (Toshkent)","Kampaniyalar","Tab seanslari, noyob insonlar emas. Manba — birinchi tashrif."]:lang==="ru"?["Трафик · 30 дней","Сеансы","Анонимные сеансы","Сеансы с входом","Последние 5 минут","Источники","Активность по часам (Ташкент)","Кампании","Сеансы вкладок, не уникальные люди. Первый источник."]:["Traffic · 30 days","Visit sessions","Anonymous sessions","Signed-in sessions","Last 5 minutes","Traffic sources","Activity by hour (Tashkent)","Campaigns","Tab sessions, not unique people. First-touch attribution."];
 if(!data)return <Loading {...{error,loading,reload}}/>;
 const fmt=(n:number)=>Number(n).toLocaleString(lang);
 const m=data.metrics;
 const hours=Array.from({length:24},(_,hour)=>({hour,sessions:data.hours.find((r:Row)=>r.hour===hour)?.sessions??0}));
 const max=Math.max(1,...hours.map(r=>r.sessions));
 const daily:Row[]=data.daily??[];const dayMax=Math.max(1,...daily.map(r=>r.sessions));
 return <section className="card admin-chart"><div className="row"><h2>{label[0]}</h2><button className="ghost" onClick={reload}>{t("adminRefresh")}</button></div><small>{label[8]}</small>
 <div className="metrics">{[m.sessions,m.anonymous,m.authenticated,m.active].map((v,i)=><div key={i}><small>{label[i+1]}</small><strong>{fmt(v)}</strong></div>)}</div>
 <p><small>{lang==="uz"?"O‘rtacha kuzatilgan seans (daqiqa)":lang==="ru"?"Средний наблюдаемый сеанс (мин)":"Average observed session (min)"}: <b>{fmt(m.average_observed_minutes)}</b></small></p><h3>{label[5]}</h3>{data.sources.map((r:Row)=><div key={r.source}><div className="row"><b>{r.source}</b><span>{fmt(r.sessions)} · {fmt(r.authenticated)}</span></div><div className="admin-track"><i style={{width:(m.sessions?100*r.sessions/m.sessions:0)+"%"}}/></div></div>)}
 <h3>{label[6]}</h3><div className="traffic-hours">{hours.map(r=><div key={r.hour} title={r.hour+":00 · "+r.sessions}><i style={{height:(100*r.sessions/max)+"%"}}/><small>{r.hour%3===0?String(r.hour).padStart(2,"0"):""}</small></div>)}</div>
 <h3>{lang==="uz"?"Kunlik tashrif dinamikasi":lang==="ru"?"Динамика посещений":"Daily visit trend"}</h3>
 <div className="traffic-daily">{daily.map(r=><div key={r.day} title={r.day+" · "+r.sessions}><span>{r.day.slice(5)}</span><div className="traffic-track"><i style={{width:100*r.sessions/dayMax+"%"}}/><b style={{width:100*r.authenticated/dayMax+"%"}}/></div><strong>{fmt(r.sessions)}</strong></div>)}</div>
 <p><small>{lang==="uz"?"Akkauntga kirilgan seanslar ulushi":lang==="ru"?"Доля сеансов со входом":"Signed-in session share"}: <b>{m.sessions?Math.round(100*m.authenticated/m.sessions):0}%</b></small></p>
 <h3>{label[7]}</h3>{data.campaigns.map((r:Row)=><div className="row" key={r.source+":"+r.campaign}><span>{r.source} · {r.campaign}</span><b>{fmt(r.sessions)}</b></div>)}
 {!data.sources.length&&<p>{t("adminNoRecords")}</p>}</section>;
}

