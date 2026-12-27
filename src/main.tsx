import { useState, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Orbit,
  ArrowRight,
  Clock3,
  ChartNoAxesCombined,
  Layers,
  LogOut,
  UserRound,
  ChevronRight,
  BookOpen,
} from "lucide-react";
import { request, go, Failure, type Row } from "./client";
import Exam from "./Exam";
import "./style.css";
const Admin = lazy(() => import("./Admin"));
function Logo() {
  return (
    <a className="logo" href="#">
      <Orbit size={34} color="#235fff" />
      Exam Atmos
    </a>
  );
}
function Landing({ local }: { local: boolean }) {
  async function login(role: string) {
    try {
      await request("local/" + role, {});
      location.reload();
    } catch (e) {
      alert(e);
    }
  }
  return (
    <>
      <header>
        <Logo />
        <small>by DATA TEEM</small>
      </header>
      <main>
        <section className="hero">
          <div className="intro">
            <span className="tag">
              <i /> TATU · Sessiya imtihonlari
            </span>
            <h1>
              Imtihonga
              <br />
              <em>tayyor bo‘ling.</em>
            </h1>
            <p>
              Fan, savollar soni va vaqtni o‘zingiz tanlang. Imtihon sharoitida
              mashq qiling va natijangizni tahlil qiling.
            </p>
            {local ? (
              <>
                <button onClick={() => login("student")}>
                  DEMO sifatida kirish <ArrowRight />
                </button>{" "}
                <button className="ghost" onClick={() => login("admin")}>
                  Demo admin
                </button>
              </>
            ) : (
              <a className="btn" href="/api/auth/google/start">
                <strong>G</strong> Google orqali kirish <ArrowRight />
              </a>
            )}
          </div>
          <img src="/flight.svg" alt="" />
        </section>
        <section className="features">
          {[
            [Layers, "5 ta fan", "TATU sessiyasiga tayyorgarlik"],
            [Clock3, "Vaqt nazorati", "Belgilangan vaqt ichida mashq"],
            [
              ChartNoAxesCombined,
              "Natijalar tahlili",
              "Har bir javob uchun izoh",
            ],
          ].map(([Icon, title, sub]: any) => (
            <article key={title}>
              <Icon />
              <div>
                <b>{title}</b>
                <small>{sub}</small>
              </div>
            </article>
          ))}
        </section>
        <details>
          <summary>Maxfiylik va foydalanish</summary>Bu mustaqil mashq
          platformasi. TATU rasmiy imtihoni emas. Profil va mashq tarixi
          hisobingizda saqlanadi. Ma’lumotlaringizni o‘chirish uchun loyiha
          boshqaruvchisiga murojaat qiling.
        </details>
      </main>
    </>
  );
}
function Dashboard({
  user,
  profile,
  retry,
}: {
  user: Row;
  profile: boolean;
  retry: string;
}) {
  const [data, set] = useState<Row>(),
    [page, pageTo] = useState(0),
    [error, fail] = useState("");
  const [choices, choose] = useState<string[]>([]),
    [total, count] = useState(1),
    [minutes, time] = useState(10),
    [review, confirm] = useState(false),
    [busy, wait] = useState(false);
  const [id, newId] = useState(() => crypto.randomUUID());
  useEffect(() => {
    Promise.all([request("catalog"), request("history?page=" + page)])
      .then(([catalog, history]) => {
        set({ ...catalog, history });
        const s = catalog.subjects.find((s: Row) => s.id === retry);
        if (s) choose([s.kind, s.university, s.faculty, s.name]);
      })
      .catch((e) => fail(e.message));
  }, [page, retry]);
  if (!data) return <p>{error || "Yuklanmoqda…"}</p>;
  const keys = ["kind", "university", "faculty", "name"],
    titles = [
      "Imtihon turini tanlang",
      "Universitetni tanlang",
      "Fakultetni tanlang",
      "Fanni tanlang",
      "Imtihon sozlamalari",
    ];
  const n = choices.length,
    list: Row[] = data.subjects.filter((s: Row) =>
      choices.every((v, i) => s[keys[i]] === v),
    ),
    subject = list[0];
  async function start() {
    wait(true);
    try {
      await request("attempts", { id, subject: subject.id, total, minutes });
      go("exam/" + id);
    } catch (e: any) {
      fail(e.message);
      wait(false);
    }
  }
  return (
    <>
      <h2>{profile ? "Profil" : "Salom, " + user.name + "!"}</h2>
      {profile ? (
        <section className="card row">
          {user.avatar && (
            <img
              width="52"
              alt=""
              src={user.avatar}
              referrerPolicy="no-referrer"
            />
          )}
          <div>
            {user.name}
            <small>{user.email}</small>
          </div>
        </section>
      ) : (
        <section className="card">
          <small>
            {n + 1} / 5 · {choices.join(" / ") || "Yangi mashq"}
          </small>
          <h2>{titles[n]}</h2>
          {!list.length ? (
            <p>Faol fanlar yo‘q.</p>
          ) : n < 4 ? (
            [...new Set<string>(list.map((s) => s[keys[n]]))].map((v) => (
              <button
                className="line"
                key={v}
                onClick={() => choose([...choices, v])}
              >
                <BookOpen />
                {v}{" "}
                {n === 3 && (
                  <small>
                    {list.find((s) => s.name === v)?.available} savol
                  </small>
                )}
                <ChevronRight />
              </button>
            ))
          ) : !subject.available ? (
            <p>Hozircha tasdiqlangan savollar yo‘q.</p>
          ) : review ? (
            <>
              <p>
                {total} savol · {minutes} daqiqa · Har bir to‘g‘ri javob uchun{" "}
                {data.limits.points} ball
              </p>
              <button disabled={busy} onClick={start}>
                Boshlash
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                newId(crypto.randomUUID());
                confirm(true);
              }}
            >
              <label>
                Savollar soni (mavjud {subject.available})
                <input
                  required
                  type="number"
                  min="1"
                  max={Math.min(subject.available, data.limits.count)}
                  value={total || ""}
                  onChange={(e) => count(+e.target.value)}
                />
              </label>
              <label>
                Vaqt (1–{data.limits.minutes} daqiqa)
                <input
                  required
                  type="number"
                  min="1"
                  max={data.limits.minutes}
                  value={minutes || ""}
                  onChange={(e) => time(+e.target.value)}
                />
              </label>
              <button>
                Tekshirish <ArrowRight />
              </button>
            </form>
          )}
          {n > 0 && (
            <button
              disabled={busy}
              className="ghost"
              onClick={() => {
                fail("");
                count(1);
                review ? confirm(false) : choose(choices.slice(0, -1));
              }}
            >
              Orqaga
            </button>
          )}
          <p role="alert">{error}</p>
        </section>
      )}
      <h2>{profile ? "Imtihonlar tarixi" : "Oxirgi mashqlar"}</h2>
      {!data.history.length && <p>Hali mashq boshlamadingiz.</p>}
      {data.history.slice(0, profile ? 10 : 3).map((a: Row) => (
        <a className="line" key={a.id} href={"#exam/" + a.id}>
          {a.name}
          <small>{new Date(a.started).toLocaleString()}</small>
          <b>
            {a.finished ? a.score + " / " + a.total * a.points : "Davom etish"}
          </b>
        </a>
      ))}
      {profile ? (
        <>
          {page > 0 && (
            <button onClick={() => pageTo(page - 1)}>Oldingi</button>
          )}
          {data.history.length > 10 && (
            <button onClick={() => pageTo(page + 1)}>Keyingi</button>
          )}
        </>
      ) : (
        <a href="#profile">Barcha natijalar →</a>
      )}
    </>
  );
}
function App() {
  const [route, routeTo] = useState(location.hash.slice(1)),
    [user, set] = useState<Row | null>(),
    [local, mode] = useState(false),
    [error, fail] = useState("");
  useEffect(() => {
    window.onhashchange = () => routeTo(location.hash.slice(1));
    request("mode")
      .then((m) => {
        mode(m.local);
        return request("me");
      })
      .then(set)
      .catch((e) =>
        e instanceof Failure && e.status === 401 ? set(null) : fail(e.message),
      );
  }, []);
  if (user === undefined) return <main>{error || "Yuklanmoqda…"}</main>;
  if (!user) return <Landing local={local} />;
  const [page, id] = route.split("/");
  return (
    <>
      <header>
        <Logo />
        <nav>
          {local && <small>DEMO</small>}
          {user.role === "admin" && <a href="#admin">Admin</a>}
          <a href="#profile" aria-label="Profil">
            <UserRound />
          </a>
          <button
            className="ghost"
            aria-label="Chiqish"
            onClick={async () => {
              try {
                await request("auth/logout", {});
                location.replace("/");
                location.reload();
              } catch (e) {
                alert(e);
              }
            }}
          >
            <LogOut />
          </button>
        </nav>
      </header>
      <main className="inner" key={route}>
        <Suspense fallback="Yuklanmoqda…">
          {page === "exam" ? (
            <Exam id={id} />
          ) : page === "admin" && user.role === "admin" ? (
            <Admin />
          ) : (
            <Dashboard profile={page === "profile"} retry={id} user={user} />
          )}
        </Suspense>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
