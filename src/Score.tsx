import { Download, RotateCcw, Share2 } from "lucide-react";
import { useLanguage, type Key } from "./i18n";
import type { Row } from "./client";

export default function Score({ a, time }: { a: Row; time: string }) {
  const { t, name, lang } = useLanguage();
  const r = a.result;
  const right = a.score / a.points;
  const blank = a.items.filter((v: Row) => v.selected == null).length;
  const precision = Math.round((10000 * right) / a.total) / 100;
  const number = (v: number) =>
    v.toLocaleString(lang, { maximumFractionDigits: 2 });
  const value = r ? r.sum : precision;
  const color = r
    ? ["", "", "#ce3b53", "#c98a00", "#079462", "#04734e"][r.grade]
    : "var(--blue)";
  const label = r ? t(("grade" + r.grade) as Key) : t("accuracy");
  const target = r?.goals[a.rules?.target - 3];
  const topics = new Map<string, number[]>();
  for (const item of a.items) {
    const counts = topics.get(item.topic) ?? [0, 0];
    if (item.selected === item.correct) counts[0]++;
    counts[1]++;
    topics.set(item.topic, counts);
  }
  async function share() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1080, 1080);
    const logo = new Image();
    logo.src = "/exam-atmos-round-v23.webp";
    await logo.decode();
    ctx.drawImage(logo, 440, 18, 200, 200);
    ctx.textAlign = "center";
    ctx.fillStyle = "#12274a";
    ctx.font = "bold 46px sans-serif";
    ctx.fillText("Exam Atmos", 540, 266, 980);
    ctx.fillText(name(a.name), 540, 327, 980);
    for (const [c, percent] of [
      ["#e5eeff", 100],
      [r ? color : "#1853e2", value],
    ] as const) {
      ctx.beginPath();
      ctx.strokeStyle = c;
      ctx.lineWidth = 34;
      ctx.lineCap = "round";
      ctx.arc(
        540,
        605,
        216,
        -Math.PI / 2,
        -Math.PI / 2 + (Math.PI * percent) / 50,
      );
      ctx.stroke();
    }
    ctx.font = "bold 104px sans-serif";
    ctx.fillText(number(value) + (r ? "" : "%"), 540, 619, 365);
    ctx.font = "36px sans-serif";
    ctx.fillText(r ? t("outOf") : t("accuracy"), 540, 690, 360);
    ctx.font = "bold 48px sans-serif";
    ctx.fillText(r ? r.grade + " · " + label : t("practised"), 540, 938, 980);
    ctx.font = "34px sans-serif";
    ctx.fillText(t("right") + " " + right + " / " + a.total, 540, 1010, 950);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve),
    );
    if (!blob) return;
    const file = new File([blob], "Exam-Atmos.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  }
  return (
    <section className="card report">
      <div className="center">
        <small>
          {name(a.name)} · {t(a.mode === "practice" ? "practice" : "exam")}
        </small>
        <h1>{t(a.mode === "practice" ? "practised" : "finished")}</h1>
        <div className="gauge">
          <svg viewBox="0 0 200 200" aria-hidden="true">
            <circle
              cx="100"
              cy="100"
              r="87"
              fill="none"
              stroke="var(--light)"
              strokeWidth="12"
            />
            <circle
              cx="100"
              cy="100"
              r="87"
              pathLength="100"
              stroke={color}
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
              strokeDasharray="100"
              strokeDashoffset={100 - value}
              transform="rotate(-90 100 100)"
            />
          </svg>
          <div>
            <strong>
              {number(value)}
              {!r && "%"}
            </strong>
            <small>{r ? t("outOf") : t("accuracy")}</small>
          </div>
        </div>
        {r ? (
          <>
            <h2>
              {r.grade} · {label}
            </h2>
            <b className={r.pass ? "passed" : "wrong"}>
              {t(
                r.pass
                  ? "pass"
                  : r.final < a.rules.minimum
                    ? "minFailed"
                    : "fail",
              )}
            </b>
            <div className="scores">
              {[
                [t("current"), a.rules.current, a.rules.currentMax],
                [t("final"), r.final, r.finalMax],
              ].map(([key, n, max]) => (
                <div key={key}>
                  <small>{key}</small>
                  <strong>
                    {number(n)} / {number(max)}
                  </strong>
                  <progress value={n} max={max} />
                </div>
              ))}
            </div>
          </>
        ) : (
          <h2>
            {a.score} / {a.total * a.points} {t("points")}
          </h2>
        )}
      </div>
      <div className="resultsStats">
        <b className="passed">
          {t("right")} {right}
        </b>
        <b className="wrong">
          {t("wrong")} {a.total - right - blank}
        </b>
        <b>
          {t("blank")} {blank}
        </b>
        <b>
          {t("time")} {time}
        </b>
      </div>
      {r && (
        <p className="forecast">
          {t("target")} · {a.rules.target} —{" "}
          {target === null
            ? t("unreachable")
            : t("need") + " " + target + " / " + a.total}{" "}
          · {t("maximum")} {number(a.rules.current + r.finalMax)}
        </p>
      )}
      <div className="actions">
        <a className="btn" href={"#retry/" + a.subject}>
          <RotateCcw />
          {t("again")}
        </a>
        <button className="ghost" onClick={share}>
          {typeof navigator.share === "function" ? <Share2 /> : <Download />}
          {t(typeof navigator.share === "function" ? "share" : "download")}
        </button>
        <a href="#">{t("home")}</a>
      </div>
      <details>
        <summary>
          {t("topicReview")} · {number(precision)}%
        </summary>
        {[...topics].map(([key, [n, total]]) => (
          <div key={key}>
            <b>
              {key} · {n}/{total}
            </b>
            <progress max={total} value={n} />
          </div>
        ))}
      </details>
    </section>
  );
}
