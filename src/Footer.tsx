import {useState} from "react";
import { ArrowLeft, Camera, ArrowUpRight, Mail } from "lucide-react";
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
const email = "examatmos@gmail.com";
const emailLink = "mailto:" + email;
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
          <a className="footer-social" href={emailLink}>
            <Mail size={15} /> {email}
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
  const { t, lang } = useLanguage();
  const [optedOut,setOptedOut]=useState(()=>{try{return localStorage.getItem("ea23-analytics-optout")==="1";}catch{return true;}});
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
          {code === "privacyTitle" && <>
            <p>{t("adminPrivacy")}</p>
            <p>{lang==="uz" ? "Trafik tahlili uchun biz brauzer sahifasi seansining tasodifiy identifikatori, manba toifasi, kampaniya kodi va faollik vaqtini yig‘amiz. Xom havola, IP manzil yoki akkaunt identifikatorini tahlil jadvalida saqlamaymiz. 90 kundan ortiq faol bo‘lmagan seanslar yangi trafik kelganda tozalanadi. Quyida keyingi kuzatuvni o‘chirishingiz mumkin." : lang==="ru" ? "Для статистики трафика мы собираем случайный идентификатор сеанса вкладки, категорию источника, код кампании и время активности. В таблице аналитики не сохраняются исходный URL, IP-адрес или идентификатор аккаунта. Сеансы без активности более 90 дней удаляются при новом трафике. Можно отключить будущий сбор." : "Traffic analytics records a random tab-session identifier, source category, campaign code and activity time. The analytics table does not store raw URLs, IP addresses or account IDs. Sessions inactive for over 90 days are removed on new traffic. You can disable future collection here."}</p>
            <label><input type="checkbox" checked={optedOut} onChange={e=>{
              try { localStorage.setItem("ea23-analytics-optout",e.target.checked?"1":"0"); if(e.target.checked) sessionStorage.removeItem("ea23-visit"); setOptedOut(e.target.checked); } catch {}
            }}/> {lang==="uz"?"Trafik analitikasidan chiqish":lang==="ru"?"Отключить аналитику трафика":"Opt out of traffic analytics"}</label>
          </>}
          {code === "contact" && (
            <>
              <div className="contact-channels">
                <a className="contact-channel" href={emailLink}>
                  <span className="tile">
                    <Mail />
                  </span>
                  <div>
                    <b>{t("contactEmail")}</b>
                    <small>{email}</small>
                  </div>
                  <ArrowUpRight />
                </a>
                <a
                  className="contact-channel"
                  href={instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span className="tile">
                    <Camera />
                  </span>
                  <div>
                    <b>{t("contactInstagram")}</b>
                    <small>@data.teem</small>
                  </div>
                  <ArrowUpRight />
                </a>
              </div>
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
