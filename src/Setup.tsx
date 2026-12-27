import { useState } from "react";
import { ArrowRight, BookOpen, Timer } from "lucide-react";
import { evaluate } from "../scoring";
import { go, request, failureKey, type Row } from "./client";
import { useLanguage, type Key } from "./i18n";
export default function Setup({
  subject,
  limits,
  review,
  confirm,
  busy,
  wait,
}: {
  subject: Row;
  limits: Row;
  review: boolean;
  confirm: (v: boolean) => void;
  busy: boolean;
  wait: (v: boolean) => void;
}) {
  const { t, lang } = useLanguage();
  const [exam, mode] = useState(true),
    [timed, time] = useState(false),
    [topic, pick] = useState(""),
    [split, preset] = useState("50"),
    [maximum, maximize] = useState("50"),
    [current, setCurrent] = useState(""),
    [minimum, setMin] = useState("0"),
    [target, aim] = useState(4),
    [total, count] = useState(1),
    [minutes, duration] = useState(Math.min(limits.minutes, 40)),
    [error, fail] = useState<Key>(),
    [id, changeId] = useState("");
  const max = Math.min(
    limits.count,
    (!exam && topic
      ? subject.topics.find((s: Row) => s.topic === topic)?.available
      : subject.available) ?? 0,
  );
  const rules = {
    currentMax: +maximum,
    current: +current,
    minimum: +minimum,
    target,
  };
  const finalMax = Math.round((100 - rules.currentMax) * 100) / 100;
  const score = evaluate(rules, total || 1, total || 1);
  const fmt = (v: number) =>
    v.toLocaleString(lang, { maximumFractionDigits: 2 });
  const sufficient =
    !!current &&
    +current >= 0 &&
    +current <= +maximum &&
    +maximum >= 1 &&
    +maximum <= 99 &&
    total > 0 &&
    total <= max &&
    +minimum >= 0 &&
    +minimum <= finalMax;
  async function start() {
    wait(true);
    try {
      await request("attempts", {
        id,
        subject: subject.id,
        total,
        minutes: exam || timed ? minutes : null,
        mode: exam ? "exam" : "practice",
        topic: exam ? null : topic || null,
        rules: exam ? rules : null,
      });
      go("exam/" + id);
    } catch (e) {
      fail(failureKey(e));
      wait(false);
    }
  }
  if (review)
    return (
      <>
        <dl className="summary">
          <div>
            <dt>{t(exam ? "exam" : "practice")}</dt>
            <dd>
              {total} ·{" "}
              {exam || timed ? minutes + " " + t("mins") : t("unlimited")}
            </dd>
          </div>
          {!exam && topic && (
            <div>
              <dt>{t("topic")}</dt>
              <dd>{topic}</dd>
            </div>
          )}
          {exam && (
            <>
              <div>
                <dt>{t("current")}</dt>
                <dd>
                  {current} / {maximum}
                </dd>
              </div>
              <div>
                <dt>{t("final")}</dt>
                <dd>{finalMax}</dd>
              </div>
              <div>
                <dt>{t("minimum")}</dt>
                <dd>{+minimum}</dd>
              </div>
              <div>
                <dt>{t("target")}</dt>
                <dd>{target}</dd>
              </div>
            </>
          )}
          <div>
            <dt>{t("perAnswer")}</dt>
            <dd>
              {fmt(exam ? finalMax / total : limits.points)} {t("points")}
            </dd>
          </div>
        </dl>
        <p>{t(exam ? "realHint" : "practiceHint")}</p>
        <button disabled={busy} onClick={start}>
          {t("start")} <ArrowRight />
        </button>
        {error && <p role="alert">{t(error)}</p>}
      </>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (exam && !sufficient) return;
        changeId(crypto.randomUUID());
        fail(undefined);
        confirm(true);
      }}
    >
      <div className="seg modes">
        <button type="button" aria-pressed={exam} onClick={() => mode(true)}>
          <Timer />
          {t("exam")}
        </button>
        <button type="button" aria-pressed={!exam} onClick={() => mode(false)}>
          <BookOpen />
          {t("practice")}
        </button>
      </div>
      <small className="hint">{t(exam ? "realHint" : "practiceHint")}</small>
      {exam ? (
        <>
          <b>{t("split")}</b>
          <div className="seg">
            {["50", "60", "custom"].map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={split === v}
                onClick={() => {
                  preset(v);
                  if (v !== "custom") {
                    maximize(v);
                    setMin("0");
                  }
                }}
              >
                {v === "custom" ? t("custom") : v + " / " + (100 - Number(v))}
              </button>
            ))}
          </div>
          <div className="inputs">
            {split === "custom" && (
              <>
                <label>
                  {t("currentMax")}
                  <input
                    type="number"
                    required
                    min={1}
                    max={99}
                    step=".01"
                    value={maximum}
                    onChange={(e) => maximize(e.target.value)}
                  />
                </label>
                <label>
                  {t("final")}
                  <input type="number" value={finalMax} readOnly />
                </label>
              </>
            )}
            <label>
              {t("current")} · 0–{maximum}
              <input
                name="coursework"
                required
                type="number"
                placeholder="0"
                step=".01"
                min={0}
                max={maximum}
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </label>
            <label>
              {t("target")}
              <select value={target} onChange={(e) => aim(+e.target.value)}>
                {[3, 4, 5].map((g) => (
                  <option key={g} value={g}>
                    {g} · {t(("grade" + g) as Key)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <details>
            <summary>
              {t("minimum")} · {+minimum} / {finalMax}
            </summary>
            <label>
              {t("optionalMin")}
              <input
                type="number"
                step=".01"
                min={0}
                max={finalMax}
                aria-label={t("minimum")}
                value={minimum}
                onChange={(e) => setMin(e.target.value)}
              />
            </label>
          </details>
        </>
      ) : (
        <>
          <label>
            {t("topic")}
            <select
              value={topic}
              onChange={(e) => {
                pick(e.target.value);
                count(1);
              }}
            >
              <option value="">{t("allTopics")}</option>
              {subject.topics.map((v: Row) => (
                <option key={v.topic} value={v.topic}>
                  {v.topic} ({v.available})
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={timed}
              onChange={(e) => time(e.target.checked)}
            />{" "}
            {t("timed")}
          </label>
        </>
      )}
      <div className="inputs">
        <label>
          {t("count")} · 1–{max}
          <input
            required
            type="number"
            min={1}
            max={max}
            value={total || ""}
            onChange={(e) => count(+e.target.value)}
          />
        </label>
        {(exam || timed) && (
          <label>
            {t("time")} · {t("mins")}
            <input
              type="number"
              required
              min={1}
              max={limits.minutes}
              value={minutes || ""}
              onChange={(e) => duration(+e.target.value)}
            />
          </label>
        )}
      </div>
      {exam && sufficient && (
        <div className="forecast" aria-live="polite">
          <b>{t("need")}</b>
          <dl className="summary">
            {score.goals.map((n, i) => (
              <div key={i} className={target === i + 3 ? "goal" : ""}>
                <dt>
                  {t("grade")} {i + 3} · {[60, 70, 90][i]}+
                </dt>
                <dd>{n === null ? t("unreachable") : n + " / " + total}</dd>
              </div>
            ))}
          </dl>
          <small>
            {t("maximum")} · {fmt(score.sum)} / 100
          </small>
        </div>
      )}
      <button>
        {t("check")} <ArrowRight />
      </button>
    </form>
  );
}
