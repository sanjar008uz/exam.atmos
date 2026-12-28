import { ArrowLeft, Camera, ArrowUpRight } from "lucide-react";
import { LanguagePicker, useLanguage, type Key } from "./i18n";
import { Logo } from "./Landing";

const sections = {
  privacyTitle: "privacyText",
  terms: "termsText",
  rights: "rightsText",
  security: "securityText",
  contact: "contactText",
} as const;
const instagram = "https://www.instagram.com/data.teem/";
export const information = Object.keys(sections);
export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="links">
      <div className="wrap">
        <div className="footer-brand">
          <b>© Exam Atmos</b>
          <small>{t("createdBy")}</small>
          <a
            className="footer-social"
            href={instagram}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Camera size={15} /> @data.teem
          </a>
        </div>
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
          {code === "privacyTitle" && <p>{t("adminPrivacy")}</p>}
          {code === "contact" && (
            <>
              <a
                className="btn"
                href={instagram}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Camera />
                {t("contactInstagram")}
                <ArrowUpRight />
              </a>
              <p>
                <small>{t("contactSafety")}</small>
              </p>
            </>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
