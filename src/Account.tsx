import { useEffect, useState } from "react";
import { ArrowLeft, Settings2, Trash2 } from "lucide-react";
import { LanguagePicker, useLanguage, type Key } from "./i18n";
import { request, go, failureKey, type Row } from "./client";
import { Logo } from "./Landing";
import { Footer } from "./Footer";
import Avatar from "./Avatar";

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
}: {
  user: Row;
  welcome: boolean;
  save: (v: Row) => void;
}) {
  const { t, lang } = useLanguage();
  const initial = {
    displayName: user.name.slice(0, 200) || "Student",
    university: "",
    faculty: "",
    year: 0,
    theme: "system",
    photo: null,
    ...user.preferences,
  };
  const [p, edit] = useState(initial),
    [busy, wait] = useState(false),
    [error, fail] = useState<Key>(),
    [confirm, ask] = useState("");
  const [schools, list] = useState<Row>({ universities: [], faculties: [] });
  useEffect(() => {
    request("catalog")
      .then((c) => list(c))
      .catch(() => {});
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = p.theme;
  }, [p.theme, user]);
  async function submit(skip = false) {
    wait(true);
    fail(undefined);
    try {
      const preferences = await request(
        "profile",
        { ...(skip ? initial : p), language: lang },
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
      <header>
        <div className="wrap row">
          <Logo />
          <LanguagePicker />
        </div>
      </header>
      <main className="inner wrap accountPage">
        {!welcome && (
          <a href="#profile" className="actions">
            <ArrowLeft size={18} />
            {t("profile")}
          </a>
        )}
        <section className="card">
          <div className="row">
            <h1>{t(welcome ? "welcome" : "setupProfile")}</h1>
            <Settings2 />
          </div>
          <p>{t("optionalEdu")}</p>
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
              {(["university", "faculty"] as const).map((k) => (
                <label key={k}>
                  {t(k === "university" ? "uni" : "program")}
                  <input
                    maxLength={200}
                    value={p[k]}
                    list={k}
                    onChange={(e) => edit({ ...p, [k]: e.target.value })}
                  />
                  <datalist id={k}>
                    {[
                      ...new Set<string>(
                        (k === "university"
                          ? schools.universities
                          : schools.faculties.filter(
                              (f: Row) =>
                                !p.university || f.university === p.university,
                            )
                        ).map((s: Row) => s.name),
                      ),
                    ].map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </label>
              ))}
            </div>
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
              <button disabled={busy}>{t("save")}</button>
              {welcome && (
                <button
                  type="button"
                  className="ghost"
                  disabled={busy}
                  onClick={() => submit(true)}
                >
                  {t("skip")}
                </button>
              )}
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
      </main>
      <Footer />
    </>
  );
}
