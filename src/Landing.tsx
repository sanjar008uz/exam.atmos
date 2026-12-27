import { useRef } from "react";
import {
  ArrowRight,
  ChartNoAxesCombined,
  CircleHelp,
  Clock3,
  Layers,
  ShieldCheck,
  X,
} from "lucide-react";
import { request, failureKey } from "./client";
import { LanguagePicker, useLanguage } from "./i18n";

export function Logo() {
  return (
    <a className="logo" aria-label="Exam Atmos" href="#">
      <img src="/exam-atmos.webp" alt="Exam Atmos" width="120" height="120" />
    </a>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="google">
      <path
        fill="#4285f4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.93 3.27-4.77 3.27-8.09Z"
      />
      <path
        fill="#34a853"
        d="M12 23c2.97 0 5.46-.98 7.29-2.66l-3.57-2.76c-.98.66-2.23 1.04-3.72 1.04a6.61 6.61 0 0 1-6.2-4.55H2.11v2.85A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#fbbc05"
        d="M5.8 14.07a6.66 6.66 0 0 1 0-4.14V7.08H2.11a11 11 0 0 0 0 9.84Z"
      />
      <path
        fill="#ea4335"
        d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.89 6.08L5.8 9.93A6.61 6.61 0 0 1 12 5.38Z"
      />
    </svg>
  );
}

const steps = [
  [Layers, "setup", "setupHint"],
  [Clock3, "timing", "timingHint"],
  [ChartNoAxesCombined, "analysis", "analysisHint"],
] as const;

export default function Landing({ local }: { local: boolean }) {
  const { t } = useLanguage();
  const guide = useRef<HTMLDialogElement>(null);
  const privacy = useRef<HTMLDialogElement>(null);
  async function login(role: string) {
    try {
      await request("local/" + role, {});
      location.reload();
    } catch (e) {
      alert(t(failureKey(e)));
    }
  }
  return (
    <div className="landing">
      <header>
        <div className="wrap row">
          <Logo />
          <nav>
            <button
              className="quiet"
              onClick={() => guide.current?.showModal()}
            >
              <CircleHelp /> {t("guide")}
            </button>
            <LanguagePicker />
          </nav>
        </div>
      </header>
      <main>
        <section className="hero wrap">
          <div className="intro">
            <h1>
              {t("heading")} <em>{t("accent")}</em>
            </h1>
            <p>{t("lead")}</p>
            {local ? (
              <div className="actions">
                <button onClick={() => login("student")}>
                  {t("demo")} <ArrowRight />
                </button>
                <button className="ghost" onClick={() => login("admin")}>
                  {t("demoAdmin")}
                </button>
              </div>
            ) : (
              <a className="btn signin" href="/api/auth/google/start">
                <GoogleIcon /> {t("signIn")} <ArrowRight />
              </a>
            )}
          </div>
          {/* Pexels, photo 6683580, https://www.pexels.com/photo/6683580/ */}
          <img
            className="exam-photo"
            src="/exam-room.webp"
            alt={t("photo")}
            width="1280"
            height="853"
            fetchPriority="high"
          />
        </section>
        <section className="features wrap" aria-label={t("features")}>
          {steps.map(([Icon, title, sub]) => (
            <article key={t(title)}>
              <span className="tile">
                <Icon />
              </span>
              <div>
                <h2>{t(title)}</h2>
                <small>{t(sub)}</small>
              </div>
            </article>
          ))}
        </section>
      </main>
      <footer className="wrap row">
        <small>© Exam Atmos</small>
        <button className="quiet" onClick={() => privacy.current?.showModal()}>
          <ShieldCheck /> {t("privacy")}
        </button>
      </footer>
      <dialog ref={guide} aria-labelledby="how">
        <div className="row">
          <h2 id="how">{t("guide")}</h2>
          <button
            className="quiet"
            aria-label={t("close")}
            onClick={() => guide.current?.close()}
          >
            <X />
          </button>
        </div>
        <ol>
          <li>{t(local ? "guideDemo" : "guideLogin")}</li>
          <li>{t("guideChoose")}</li>
          <li>{t("guideStart")}</li>
          <li>{t("guideFlag")}</li>
          <li>{t("guideEnd")}</li>
        </ol>
      </dialog>
      <dialog ref={privacy} aria-labelledby="privacy">
        <div className="row">
          <h2 id="privacy">{t("privacy")}</h2>
          <button
            className="quiet"
            aria-label={t("close")}
            onClick={() => privacy.current?.close()}
          >
            <X />
          </button>
        </div>
        <p>{t("policy")}</p>
        <p>{t("data")}</p>
      </dialog>
    </div>
  );
}
