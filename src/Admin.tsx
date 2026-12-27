import { useEffect, useState } from "react";
import { request, type Row } from "./client";
import { MathText } from "./Exam";
const names: Record<string, string> = {
  exam_types: "Imtihon turlari",
  universities: "Universitetlar",
  faculties: "Fakultetlar",
  subjects: "Fanlar",
  sources: "Manbalar",
  questions: "Savollar",
  batch: "Import",
};
const refs: Record<string, string> = {
  university: "universities",
  kind: "exam_types",
  faculty: "faculties",
  subject: "subjects",
  source: "sources",
};
const labels: Record<string, string> = {
  name: "Nomi",
  category: "Manba turi",
  citation: "Bibliografiya yoki URL",
  topic: "Mavzu",
  body: "Savol",
  explanation: "Izoh",
  locator: "Sahifa yoki bo‘lim",
  difficulty: "Qiyinlik",
  options: "Variantlar (har qatorda bitta)",
  correct: "To‘g‘ri variant raqami (1 dan)",
};
const fields: Record<string, string[]> = {
  exam_types: ["name"],
  universities: ["name"],
  faculties: ["name", "university"],
  subjects: ["name", "faculty", "kind"],
  sources: ["name", "category", "citation"],
  questions: [
    "subject",
    "source",
    "topic",
    "body",
    "options",
    "correct",
    "explanation",
    "locator",
    "difficulty",
  ],
};
export default function Admin() {
  const [data, set] = useState<Row>(),
    [tab, open] = useState("questions"),
    [edit, select] = useState<Row>({}),
    [error, fail] = useState(""),
    [preview, show] = useState<Row>(),
    [busy, lock] = useState(false);
  async function run(fn: () => Promise<void>) {
    lock(true);
    fail("");
    try {
      await fn();
    } catch (e: any) {
      fail(e.message);
    } finally {
      lock(false);
    }
  }
  async function load() {
    set(await request("admin/data"));
    select({});
    show(undefined);
  }
  useEffect(() => {
    void run(load);
  }, []);
  if (!data) return <p>{error || "Yuklanmoqda…"}</p>;
  const q = tab === "questions";
  function save(form: HTMLFormElement, commit: boolean) {
    const v: Row = Object.fromEntries(new FormData(form));
    void run(async () => {
      if (tab === "batch") {
        const result = await request("admin/import", { ...v, commit });
        if (!commit || result.errors.length) {
          show(result);
          return;
        }
        open("questions");
      } else {
        if (edit.id) v.id = edit.id;
        if (q) {
          v.options = v.options.split(/\r?\n/);
          v.correct = Number(v.correct);
          v.shuffle = !!v.shuffle;
          v.revision = edit.revision;
        } else v.active = !!v.active;
        await request("admin/" + (q ? "question" : "catalog/" + tab), v);
        form.reset();
      }
      await load();
    });
  }
  return (
    <>
      <h2>Boshqaruv</h2>
      <p>
        {data.metrics.students} foydalanuvchi · {data.metrics.total} urinish ·{" "}
        {data.metrics.done} yakunlangan
      </p>
      {Object.entries(names).map(([k, title]) => (
        <button
          key={k}
          className="ghost"
          aria-pressed={tab === k}
          disabled={busy}
          onClick={() => {
            open(k);
            select({});
            show(undefined);
            fail("");
          }}
        >
          {title}
        </button>
      ))}
      <p role="alert">{error}</p>
      <form
        className="card"
        key={tab + edit.id}
        onChange={() => show(undefined)}
        onSubmit={(e) => {
          e.preventDefault();
          save(e.currentTarget, !!preview && !preview.errors.length);
        }}
      >
        <h3>
          {names[tab]} · {edit.id ? "Tahrirlash" : "Yangi"}
        </h3>
        {tab === "batch" ? (
          <>
            <label>
              Format
              <select name="format">
                <option>json</option>
                <option>csv</option>
              </select>
            </label>
            <label>
              JSON yoki CSV matni (100 qatorgacha)
              <textarea name="text" required rows={8} />
            </label>
            <small>
              subject,source,topic,body,options,correct,explanation,locator,difficulty,shuffle
            </small>
            {preview && (
              <>
                <p>{preview.errors.join(" · ")}</p>
                <pre>{JSON.stringify(preview.valid, null, 2)}</pre>
              </>
            )}
          </>
        ) : (
          <>
            {fields[tab].map((k) => (
              <label key={k}>
                {labels[k] || names[refs[k]]}
                {refs[k] ? (
                  <select name={k} required defaultValue={edit[k]}>
                    {data[refs[k]]
                      .filter(
                        (r: Row) =>
                          !(k === "subject" && edit.id) ||
                          r.id === edit.subject,
                      )
                      .map((r: Row) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                ) : (
                  <textarea
                    name={k}
                    rows={k === "options" ? 5 : 2}
                    required={!["locator", "difficulty"].includes(k)}
                    defaultValue={
                      k === "options" ? edit.options?.join("\n") : edit[k]
                    }
                  />
                )}
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                name={q ? "shuffle" : "active"}
                defaultChecked={q ? edit.shuffle : (edit.active ?? true)}
              />
              {q ? "Variantlar tartibini aralashtirish xavfsiz" : "Faol"}
            </label>
          </>
        )}
        <button disabled={busy}>
          {tab === "batch"
            ? preview && !preview.errors.length
              ? "Qoralamaga import qilish"
              : "Tekshirish"
            : q
              ? "Qoralamani saqlash"
              : "Saqlash"}
        </button>
        {edit.id && (
          <button type="button" className="ghost" onClick={() => select({})}>
            Bekor qilish
          </button>
        )}
      </form>
      {data[tab]?.map((v: Row) => (
        <section key={v.id} className="card">
          {q ? (
            <>
              <small>
                {data.subjects.find((s: Row) => s.id === v.subject)?.name} ·{" "}
                {v.topic} · v{v.revision} · {v.status}
              </small>
              <h3>
                <MathText text={v.body} />
              </h3>
              {v.options.map((o: string, i: number) => (
                <p key={i}>
                  {i + 1}. <MathText text={o} />
                  {i + 1 === v.correct ? " ✓" : ""}
                </p>
              ))}
              <MathText text={v.explanation} />
              <small>
                {data.sources.find((s: Row) => s.id === v.source)?.name} ·{" "}
                {v.locator}
              </small>
              {["approved", "draft", "archived"].map(
                (status, i) =>
                  status !== v.status && (
                    <button
                      key={status}
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await request("admin/review", {
                            id: v.id,
                            revision: v.revision,
                            status,
                          });
                          await load();
                        })
                      }
                    >
                      {["Tasdiqlash", "Qoralama", "Arxivlash"][i]}
                    </button>
                  ),
              )}
            </>
          ) : (
            <>
              <b>
                {v.name} {v.active ? "" : "(nofaol)"}
              </b>
              <small>
                {v.citation} · {v.id}
              </small>
            </>
          )}
          <button
            className="ghost"
            onClick={() => {
              select(v);
              window.scrollTo(0, 0);
            }}
          >
            Tahrirlash
          </button>
        </section>
      ))}
    </>
  );
}
