import { useEffect, useState } from "react";
import { useLanguage, type Key } from "./i18n";
import { request, failureKey, type Row } from "./client";
import { MathText } from "./Exam";
const tabs = [
  "exam_types",
  "universities",
  "faculties",
  "subjects",
  "faculty_links",
  "subject_links",
  "sources",
  "questions",
  "batch",
] as const;
type Tab = (typeof tabs)[number];
const refs: Record<string, Tab> = {
  university: "universities",
  kind: "exam_types",
  faculty: "faculty_links",
  subject: "subjects",
  source: "sources",
};
const fields: Record<string, string[]> = {
  exam_types: ["name"],
  universities: ["name"],
  faculties: ["name"],
  subjects: ["name"],
  faculty_links: ["definition", "university"],
  subject_links: ["definition", "faculty", "kind"],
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
export default function ContentManager() {
  const { t } = useLanguage();
  const [data, set] = useState<Row>(),
    [tab, open] = useState<Tab>("questions"),
    [edit, select] = useState<Row>({}),
    [error, fail] = useState<Key>(),
    [preview, show] = useState<Row>(),
    [busy, lock] = useState(false);
  async function run(fn: () => Promise<void>) {
    lock(true);
    fail(undefined);
    try {
      await fn();
    } catch (e: any) {
      fail(failureKey(e));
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
  if (!data) return <p>{t(error ?? "loading")}</p>;
  const q = tab === "questions";
  const definition = tab === "faculties" || tab === "subjects";
  const link = tab === "faculty_links" || tab === "subject_links";
  const ref = (k: string) =>
    k === "definition"
      ? tab === "faculty_links"
        ? "faculties"
        : "subjects"
      : refs[k];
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
        if (definition) {
          await request(
            "admin/definitions/" + tab,
            edit.id
              ? { id: edit.id, name: v.name, active: v.active }
              : {
                  names: v.names
                    .split(/\r?\n/)
                    .map((x: string) => x.trim())
                    .filter(Boolean),
                },
          );
        } else if (link) {
          await request(
            "admin/link/" + tab,
            edit.id ? { id: edit.id, active: v.active } : v,
          );
        } else {
          await request("admin/" + (q ? "question" : "catalog/" + tab), v);
        }
        form.reset();
      }
      await load();
    });
  }
  return (
    <>
      <h2>{t("contentManager")}</h2>
      {tabs.map((k) => (
        <button
          key={k}
          className="ghost"
          aria-pressed={tab === k}
          disabled={busy}
          onClick={() => {
            open(k);
            select({});
            show(undefined);
            fail(undefined);
          }}
        >
          {t(k)}
        </button>
      ))}
      <p role="alert">{error && t(error)}</p>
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
          {t(tab)} · {edit.id ? t("edit") : t("create")}
        </h3>
        {tab === "batch" ? (
          <>
            <label>
              {t("format")}
              <select name="format">
                <option>json</option>
                <option>csv</option>
              </select>
            </label>
            <label>
              {t("importText")}
              <textarea name="text" required rows={8} />
            </label>
            <small>
              subject,source,topic,body,options,correct,explanation,locator,difficulty,shuffle
            </small>
            {preview && (
              <>
                <p>
                  {preview.errors
                    .map((e: string) =>
                      e.replace(/\b(badOptions|badSource|badRow)\b/g, (key) =>
                        t(key as Key),
                      ),
                    )
                    .join(" · ")}
                </p>
                <pre>{JSON.stringify(preview.valid, null, 2)}</pre>
              </>
            )}
          </>
        ) : (
          <>
            {definition && <p>{t("sharedDefinitions")}</p>}
            {link && edit.id && (
              <p>
                {[
                  edit.university_name,
                  edit.faculty_name,
                  edit.name,
                  edit.kind_name,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {tab === "subjects" && <p>{t("sharedBank")}</p>}
            {definition && !edit.id ? (
              <label>
                {t("definitionNames")}
                <textarea name="names" rows={6} required />
              </label>
            ) : (
              (link && edit.id ? [] : fields[tab]).map((k) => (
                <label key={k}>
                  {t(
                    k === "faculty"
                      ? "faculties"
                      : (ref(k) ??
                          (k === "correct" ? "answerIndex" : (k as Key))),
                  )}
                  {ref(k) ? (
                    <select name={k} required defaultValue={edit[k]}>
                      {data[ref(k)]
                        .filter((r: Row) =>
                          k === "subject" && edit.id
                            ? r.id === edit.subject
                            : r.active || r.id === edit[k],
                        )
                        .map((r: Row) => (
                          <option key={r.id} value={r.id}>
                            {r.university_name ? r.university_name + " — " : ""}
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
              ))
            )}
            {(!definition || edit.id) && (
              <label>
                <input
                  type="checkbox"
                  name={q ? "shuffle" : "active"}
                  defaultChecked={q ? edit.shuffle : (edit.active ?? true)}
                />
                {q ? t("shuffle") : t("active")}
              </label>
            )}
          </>
        )}
        <button disabled={busy}>
          {tab === "batch"
            ? preview && !preview.errors.length
              ? t("importDraft")
              : t("check")
            : q
              ? t("saveDraft")
              : t("save")}
        </button>
        {edit.id && (
          <button type="button" className="ghost" onClick={() => select({})}>
            {t("cancel")}
          </button>
        )}
      </form>
      {data[tab]?.map((v: Row) => (
        <section key={v.id} className="card">
          {q ? (
            <>
              <small>
                {data.subjects.find((s: Row) => s.id === v.subject)?.name} ·{" "}
                {v.topic} · v{v.revision} · {t(v.status)}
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
                      {[t("approve"), t("draft"), t("archive")][i]}
                    </button>
                  ),
              )}
            </>
          ) : (
            <>
              <b>
                {v.name} {v.active ? "" : "(" + t("inactive") + ")"}
              </b>
              <small>
                {[
                  v.university_name,
                  v.faculty_name,
                  v.kind_name,
                  v.citation,
                  v.id,
                ]
                  .filter(Boolean)
                  .join(" · ")}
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
            {t("edit")}
          </button>
        </section>
      ))}
    </>
  );
}
