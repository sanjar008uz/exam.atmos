import { useEffect, useRef, useState } from "react";
import Score from "./Score";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
  Flag,
  Timer,
  ArrowLeft,
  ArrowRight,
  Check,
  CloudCheck,
  CircleCheck,
  Maximize,
  Minimize,
} from "lucide-react";
import { useLanguage, type Key } from "./i18n";
import { request, Failure, failureKey, type Row } from "./client";
export function MathText({ text }: { text: string }) {
  return (
    <>
      {text.split(/\$([^$]+)\$/g).map((part, i) =>
        i % 2 ? (
          <span
            key={i}
            dangerouslySetInnerHTML={{
              __html: katex.renderToString(part, {
                trust: false,
                throwOnError: false,
                maxExpand: 200,
                maxSize: 10,
                strict: "ignore",
              }),
            }}
          />
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
const clock = (s: number) =>
  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
export default function Exam({ id }: { id: string }) {
  const { t, name, question } = useLanguage();
  const [missed, filter] = useState(false),
    [fullscreen, full] = useState(false),
    [switched, notice] = useState(false);
  useEffect(() => {
    const update = () => full(!!document.fullscreenElement);
    const hidden = () => {
      if (document.hidden) notice(true);
    };
    document.addEventListener("fullscreenchange", update);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("fullscreenchange", update);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
  const path = "attempts/" + id;
  const [a, set] = useState<Row>(),
    [index, jump] = useState(0),
    [remaining, tick] = useState(0),
    [status, show] = useState<Key>("loading"),
    [busy, wait] = useState(false);
  const pending = useRef(new Map<string, Row>()),
    alive = useRef(true),
    deadline = useRef(0);
  const saved = "saved";
  function error(e: Failure) {
    show(failureKey(e));
  }
  useEffect(() => {
    let retry: ReturnType<typeof setTimeout>;
    let timer: ReturnType<typeof setInterval>;
    function update() {
      if (!deadline.current) return;
      const left = Math.max(
        0,
        Math.ceil((deadline.current - performance.now()) / 1000),
      );
      tick(left);
      if (left === 0) {
        deadline.current = 0;
        show("expired");
        void refresh();
      }
    }
    async function refresh() {
      try {
        const data = await request(path);
        if (!alive.current) return;
        set(data);
        if (data.finished) {
          clearInterval(timer);
          pending.current.clear();
          return;
        }
        if (data.expires == null) {
          show(saved);
          return;
        }
        deadline.current =
          performance.now() +
          Date.parse(data.expires) -
          Date.parse(data.server_time);
        show(saved);
        update();
      } catch (e) {
        if (!alive.current) return;
        if (e instanceof Failure && (e.status >= 500 || e.status === 429)) {
          show("offline");
          retry = setTimeout(refresh, 3000);
        } else error(e as Failure);
      }
    }
    timer = setInterval(update, 250);
    void refresh();
    function warn(e: BeforeUnloadEvent) {
      if (pending.current.size) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => {
      alive.current = false;
      clearInterval(timer);
      clearTimeout(retry);
      window.removeEventListener("beforeunload", warn);
    };
  }, [id]);
  if (!a) return <p>{t(status)}</p>;
  const items: Row[] = a.items,
    item = items[index],
    blank = items.filter((i) => !i.selected).length;
  if (a.finished) {
    return (
      <>
        <Score
          a={a}
          time={clock(
            Math.floor((Date.parse(a.finished) - Date.parse(a.started)) / 1000),
          )}
        />
        <div className="row actions">
          <h2>{t("breakdown")}</h2>
          <button
            className="ghost"
            aria-pressed={missed}
            disabled={a.score === a.total * a.points}
            onClick={() => filter(!missed)}
          >
            {t("mistakes")}
          </button>
        </div>
        {items.map((v, i) =>
          missed && v.selected === v.correct ? null : (
            <section key={v.id} className="card analysis">
              <small
                className={
                  !v.selected ? "" : v.selected === v.correct ? "ok" : "wrong"
                }
              >
                {!v.selected
                  ? t("blank")
                  : v.selected === v.correct
                    ? t("right")
                    : t("wrong")}
              </small>
              <h3>
                {i + 1}. <MathText text={v.body} />
              </h3>
              <p>
                {t("mine")} —{" "}
                <MathText text={v.options[v.selected - 1] || t("blank")} />
              </p>
              <b>
                {t("correct")} — <MathText text={v.options[v.correct - 1]} />
              </b>
              <p>
                <MathText text={v.explanation} />
              </p>
              <small>
                {v.source} · {v.citation} {v.locator}
              </small>
            </section>
          ),
        )}
      </>
    );
  }
  async function save(v: Row, delay = 600) {
    if (!alive.current || pending.current.get(v.id) !== v) return;
    try {
      const feedback = await request(
        path + "/answers/" + v.id,
        { selected: v.selected, seq: v.seq, flag: v.flag },
        "PUT",
      );
      if (!alive.current || pending.current.get(v.id) !== v) return;
      pending.current.delete(v.id);
      if (feedback.correct)
        set((old) =>
          !old || old.finished
            ? old
            : {
                ...old,
                items: old.items.map((x: Row) =>
                  x.id === v.id && x.seq === v.seq ? { ...x, ...feedback } : x,
                ),
              },
        );
      if (!pending.current.size) show(saved);
    } catch (e) {
      if (pending.current.get(v.id) !== v) return;
      if (
        e instanceof Failure &&
        [400, 401, 403, 404, 409].includes(e.status)
      ) {
        error(e);
        return;
      }
      show("retrySave");
      setTimeout(() => save(v, Math.min(delay * 2, 5000)), delay);
    }
  }
  function change(change: Row) {
    const v: Row = { ...item, ...change, seq: item.seq + 1 };
    set({ ...a, items: items.map((x) => (x === item ? v : x)) });
    pending.current.set(v.id, v);
    show("saving");
    void save(v);
  }
  async function submit() {
    if (
      pending.current.size ||
      !confirm(t("blank") + ": " + blank + ". " + t("confirm"))
    )
      return;
    wait(true);
    try {
      set(await request(path + "/submit", {}));
      deadline.current = 0;
    } catch (e) {
      error(e as Failure);
    } finally {
      wait(false);
    }
  }
  const practice = a.mode === "practice";
  const locked = busy || (!remaining && a.expires != null);
  const answered = items.length - blank;
  function navigate(i: number) {
    jump(i);
    if (window.matchMedia("(max-width: 800px)").matches) window.scrollTo(0, 0);
  }
  return (
    <>
      <div className="row exam-title">
        <h1>{name(a.name)}</h1>
        <div className="actions">
          {document.fullscreenEnabled && (
            <button
              className="quiet"
              aria-label={t(fullscreen ? "exitScreen" : "fullscreen")}
              onClick={async () => {
                try {
                  if (document.fullscreenElement)
                    await document.exitFullscreen();
                  else await document.documentElement.requestFullscreen();
                } catch {
                  show("unavailable");
                }
              }}
            >
              {fullscreen ? <Minimize /> : <Maximize />}
            </button>
          )}
          {a.expires ? (
            <b
              className={"timer" + (remaining <= 60 ? " urgent" : "")}
              aria-label={t("remaining") + " " + clock(remaining)}
            >
              <Timer />
              {clock(remaining)}
            </b>
          ) : (
            <small>{t("unlimited")}</small>
          )}
        </div>
      </div>
      {switched && !practice && (
        <button className="quiet" onClick={() => notice(false)}>
          {t("switched")} ×
        </button>
      )}
      <div className="workspace practice">
        <section className="card question">
          <div className="row">
            <b className="chip">{question(index + 1)}</b>
            <button
              disabled={locked}
              className="quiet flag"
              aria-pressed={item.flag}
              onClick={() => change({ flag: !item.flag })}
            >
              <Flag /> {item.flag ? t("flagged") : t("flag")}
            </button>
          </div>
          <h2 aria-live="polite">
            <MathText text={item.body} />
          </h2>
          {item.options.map((v: string, i: number) => (
            <button
              key={i}
              disabled={locked || (practice && !!item.selected)}
              aria-pressed={item.selected === i + 1}
              className={
                "line option" + (item.correct === i + 1 ? " solution" : "")
              }
              onClick={() => change({ selected: i + 1 })}
            >
              <span className="letter">{String.fromCharCode(65 + i)}</span>
              <span>
                <MathText text={v} />
              </span>
              {item.selected === i + 1 && <Check />}
            </button>
          ))}
          {practice && item.correct && (
            <div className="feedback" aria-live="polite">
              <b
                className={item.correct === item.selected ? "passed" : "wrong"}
              >
                {t(item.correct === item.selected ? "right" : "wrong")} ·{" "}
                {t("correct")} {String.fromCharCode(64 + item.correct)}
              </b>
              <p>
                <MathText text={item.explanation} />
              </p>
            </div>
          )}
          <div className="row moves">
            <button
              className="ghost"
              disabled={!index}
              onClick={() => navigate(index - 1)}
            >
              <ArrowLeft />
              {t("prev")}
            </button>
            <button
              disabled={index === items.length - 1}
              onClick={() => navigate(index + 1)}
            >
              {t("next")}
              <ArrowRight />
            </button>
          </div>
        </section>
        <aside className="card palette">
          <div className="row">
            <h2>{t("questions")}</h2>
            <span role="status" className={status === saved ? "ok" : "notice"}>
              {status === saved && <CloudCheck />}
              {t(status)}
            </span>
          </div>
          <progress
            aria-label={t("answered")}
            value={answered}
            max={items.length}
          />
          <small>
            {answered} / {items.length} {t("done")}
          </small>
          <div className="numbers">
            {items.map((v, i) => (
              <button
                className={"number " + (v.selected ? "answered" : "")}
                aria-current={i === index}
                aria-label={[
                  question(i + 1),
                  t(v.selected ? "done" : "blank"),
                  v.flag ? t("flagged") : "",
                ]
                  .filter(Boolean)
                  .join(", ")}
                key={v.id}
                onClick={() => navigate(i)}
              >
                {i + 1}
                {v.flag && <Flag />}
              </button>
            ))}
          </div>
          <button
            className="finish"
            disabled={locked || pending.current.size > 0}
            onClick={submit}
          >
            <CircleCheck /> {t("finish")}
          </button>
        </aside>
      </div>
    </>
  );
}
