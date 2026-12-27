import { ArrowLeft } from "lucide-react";
import { LanguagePicker, useLanguage, type Key } from "./i18n";
import { Logo } from "./Landing";

const sections = {
  privacyTitle: "privacyText",
  terms: "termsText",
  rights: "rightsText",
  security: "securityText",
} as const;
export const information = Object.keys(sections);
export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="links">
      <div className="wrap">
        <b>© Exam Atmos</b>
        <nav>
          {information.map((k) => (
            <a key={k} href={"#" + k}>
              {t(k as Key)}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}
export function Info({ page }: { page: string }) {
  const { t } = useLanguage();
  const code = page as keyof typeof sections;
  return (
    <>
      <header>
        <div className="wrap row">
          <Logo />
          <LanguagePicker />
        </div>
      </header>
      <main className="inner wrap accountPage">
        <a className="actions" href="#">
          <ArrowLeft size={18} />
          {t("home")}
        </a>
        <section className="card">
          <h1>{t(code)}</h1>
          {code === "terms" && <p>{t("policy")}</p>}
          <p>{t(sections[code])}</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
