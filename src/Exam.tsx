import { useEffect, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { Flag, Timer } from "lucide-react";
import { request, Failure, type Row } from "./client";
export function MathText({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/\$([^$]+)\$/g)
        .map((part, i) =>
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
  const path = "attempts/" + id;
  const [a, set] = useState<Row>(),
    [index, jump] = useState(0),
    [remaining, tick] = useState(0),
    [status, show] = useState(""),
    [busy, wait] = useState(false);
  const pending = useRef(new Map<string, Row>()),
    alive = useRef(true),
    deadline = useRef(0);
  const saved = "Saqlandi";
  function error(e: Failure) {
    show(e.message + " Sahifani yangilang.");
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
        show("Vaqt tugadi. Natija tekshirilmoqda…");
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
        deadline.current =
          performance.now() +
          Date.parse(data.expires) -
          Date.parse(data.server_time);
        show(saved);
        update();
      } catch (e) {
        if (!alive.current) return;
        if (e instanceof Failure && (e.status >= 500 || e.status === 429)) {
          show("Aloqa yo‘q. Qayta urinilmoqda…");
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
  if (!a) return <p>{status || "Yuklanmoqda…"}</p>;
  const items: Row[] = a.items,
    item = items[index],
    blank = items.filter((i) => !i.selected).length;
  if (a.finished) {
    const right = a.score / a.points;
    return (
      <>
        <h2>{a.name} · Natija</h2>
        <section className="card">
          <h1>
            {a.score} / {a.total * a.points} ·{" "}
            {Math.round((100 * right) / a.total)}%
          </h1>
          <p>
            To‘g‘ri {right} · Xato {a.total - blank - right} · Javobsiz {blank}{" "}
            · Vaqt{" "}
            {clock(
              Math.floor(
                (Date.parse(a.finished) - Date.parse(a.started)) / 1000,
              ),
            )}
          </p>
          <a className="btn" href={"#retry/" + a.subject}>
            Qayta urinish
          </a>{" "}
          <a href="#">Bosh sahifa</a>
        </section>
        {items.map((v, i) => (
          <section key={v.id} className="card">
            <h3>
              {i + 1}. <MathText text={v.body} />
            </h3>
            <p>
              Sizning javobingiz —{" "}
              <MathText text={v.options[v.selected - 1] || "Javobsiz"} />
            </p>
            <b>
              To‘g‘ri javob — <MathText text={v.options[v.correct - 1]} />
            </b>
            <p>
              <MathText text={v.explanation} />
            </p>
            <small>
              {v.source} · {v.citation} {v.locator}
            </small>
          </section>
        ))}
      </>
    );
  }
  async function save(v: Row, delay = 600) {
    if (!alive.current || pending.current.get(v.id) !== v) return;
    try {
      await request(
        path + "/answers/" + v.id,
        { selected: v.selected, seq: v.seq, flag: v.flag },
        "PUT",
      );
      if (pending.current.get(v.id) === v) pending.current.delete(v.id);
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
      show("Saqlanmadi. Qayta urinilmoqda…");
      setTimeout(() => save(v, Math.min(delay * 2, 5000)), delay);
    }
  }
  function change(change: Row) {
    const v: Row = { ...item, ...change, seq: item.seq + 1 };
    set({ ...a, items: items.map((x) => (x === item ? v : x)) });
    pending.current.set(v.id, v);
    show("Saqlanmoqda…");
    void save(v);
  }
  async function submit() {
    if (
      pending.current.size ||
      !confirm("Javobsiz savollar: " + blank + ". Yakunlaysizmi?")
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
  return (
    <>
      <div className="row">
        <h2>{a.name}</h2>
        <b className="timer">
          <Timer />
          {clock(remaining)}
        </b>
      </div>
      <progress value={items.length - blank} max={items.length} />
      <div className="row">
        <small>
          {items.length - blank} / {items.length} javob berildi
        </small>
        <span role="status">{status}</span>
      </div>
      <section className="card">
        <div className="row">
          <b>{index + 1}-savol</b>
          <button
            disabled={!remaining || busy}
            className="ghost"
            aria-pressed={item.flag}
            onClick={() => change({ flag: !item.flag })}
          >
            <Flag /> Belgilash
          </button>
        </div>
        <h2>
          <MathText text={item.body} />
        </h2>
        {item.options.map((v: string, i: number) => (
          <button
            key={i}
            disabled={!remaining || busy}
            aria-pressed={item.selected === i + 1}
            className="line"
            onClick={() => change({ selected: i + 1 })}
          >
            {String.fromCharCode(65 + i)}. <MathText text={v} />
          </button>
        ))}
        <div className="row">
          <button disabled={!index} onClick={() => jump(index - 1)}>
            Oldingi
          </button>
          <button
            disabled={index === items.length - 1}
            onClick={() => jump(index + 1)}
          >
            Keyingi
          </button>
        </div>
      </section>
      {items.map((v, i) => (
        <button
          className={"number " + (v.selected ? "answered" : "")}
          aria-current={i === index}
          key={v.id}
          onClick={() => jump(i)}
        >
          {i + 1}
          {v.flag ? " ⚑" : ""}
        </button>
      ))}
      <p>
        <button
          disabled={!remaining || busy || pending.current.size > 0}
          onClick={submit}
        >
          Yakunlash
        </button>
      </p>
    </>
  );
}
