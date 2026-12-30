import { useEffect, useRef, useState, type FormEvent } from "react";
import { Copy, Eye, EyeOff, UserRound, X } from "lucide-react";
import { request, Failure, failureKey } from "./client";
import { useLanguage, type Key } from "./i18n";

type Mode = "login" | "register" | "recover";
type Recovery = { login: string; recoveryCode: string };
export function PasswordDialog() {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Key>();
  const [show, setShow] = useState(false);
  const [recovery, setRecovery] = useState<Recovery>();
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [login, setLogin] = useState("");
  const busy = useRef(false);
  function switchMode(next: Mode) {
    setMode(next); setError(undefined); setShow(false);
  }
  function close() {
    if (!busy.current && !recovery) dialog.current?.close();
  }
  function open() {
    setRecovery(undefined); setSaved(false); setCopied(false); setRegistered(false);
    switchMode("login"); dialog.current?.showModal();
  }
  useEffect(() => {
    if (!recovery) return;
    const warn = (e: BeforeUnloadEvent) => {
      if (!saved) { e.preventDefault(); e.returnValue = ""; }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [recovery, saved]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy.current) return;
    setError(undefined);
    const data = new FormData(e.currentTarget);
    const pass = String(data.get("password"));
    if (mode !== "login" && pass !== data.get("confirm")) {
      setError("passwordMismatch"); return;
    }
    busy.current = true; setPending(true);
    try {
      if (mode === "login") {
        await request("auth/login", { login, password: pass });
        location.reload();
      } else {
        const result = await request(mode === "register" ? "auth/register" : "auth/recover",
          mode === "register" ? { login, name: data.get("name"), password: pass }
            : { recoveryCode: data.get("recoveryCode"), password: pass });
        setRegistered(mode === "register");
        setRecovery(result); setSaved(false); setCopied(false);
      }
    } catch (e) {
      setError(e instanceof Failure && e.status === 401
        ? mode === "recover" ? "recoveryInvalid" : "credentialsInvalid"
        : e instanceof Failure && e.status === 409 && mode === "register" ? "loginTaken"
        : e instanceof Failure && e.status === 400 && mode !== "login" ? "registrationInvalid"
        : failureKey(e));
    } finally { busy.current = false; setPending(false); }
  }
  async function copyCode() {
    try { await navigator.clipboard.writeText(recovery!.recoveryCode); setCopied(true); }
    catch { setCopied(false); }
  }
  function finish() {
    if (!saved || !recovery) return;
    if (registered) location.reload();
    else {
      setLogin(recovery.login); setRecovery(undefined);
      switchMode("login");
    }
  }
  return <>
    <button className="ghost personal-signin" onClick={open}>
      <span className="personal-signin-icon"><UserRound /></span>
      <span>{t("personalCabinet")}</span>
      <span aria-hidden="true">→</span>
    </button>
    <dialog className="password-dialog" ref={dialog}
      onCancel={(e) => { if (pending || recovery) e.preventDefault(); }}
      aria-labelledby="password-heading">
      {!recovery && <button type="button" className="quiet password-close" aria-label={t("close")} disabled={pending} onClick={close}><X /></button>}
      <img className="password-logo" src="/exam-atmos-round-v23.webp" alt="Exam Atmos" width="56" height="56" />
      {recovery ? <section>
        <h2 id="password-heading">{t("saveRecovery")}</h2>
        <p>{t("saveRecoveryHint")}</p>
        <label className="password-field">{t("username")}<input readOnly value={recovery.login} /></label>
        <label className="password-field">{t("recoveryCode")}<input readOnly value={recovery.recoveryCode} autoComplete="off" spellCheck={false} /></label>
        <button className="ghost" type="button" onClick={copyCode}><Copy />{t(copied ? "codeCopied" : "copyCode")}</button>
        <label className="password-check"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} />{t("codeSaved")}</label>
        <button className="password-submit" type="button" disabled={!saved} onClick={finish}>{t(registered ? "continueCabinet" : "passwordLogin")}</button>
      </section> : <>
        {mode !== "recover" && <div className="seg password-tabs" aria-label={t("personalCabinet")}>
          <button type="button" aria-pressed={mode === "login"} disabled={pending} onClick={() => switchMode("login")}>{t("passwordLogin")}</button>
          <button type="button" aria-pressed={mode === "register"} disabled={pending} onClick={() => switchMode("register")}>{t("createAccount")}</button>
        </div>}
        <h2 id="password-heading">{t(mode === "login" ? "passwordWelcome" : mode === "register" ? "createAccount" : "resetPassword")}</h2>
        <p>{t(mode === "login" ? "passwordLoginHint" : mode === "register" ? "registerHint" : "recoverHint")}</p>
        <form key={mode} onSubmit={submit}>
          {mode === "register" && <label className="password-field">{t("fullName")}<input name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>}
          {mode !== "recover" ? <label className="password-field">{t("username")}
            <input name="login" autoComplete="username" autoCapitalize="none" spellCheck={false}
              pattern="[A-Za-z0-9_]{3,32}" required value={login} onChange={e => setLogin(e.target.value)} />
            {mode === "register" && <small>{t("usernameHint")}</small>}
          </label> : <label className="password-field">{t("recoveryCode")}<input name="recoveryCode" autoComplete="off" spellCheck={false} required maxLength={43} /></label>}
          <label className="password-field">{t(mode === "recover" ? "newPassword" : "passwordLabel")}
            <span className="password-input">
              <input name="password" type={show ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={6} maxLength={128} />
              <button type="button" className="quiet" aria-label={t(show ? "hidePassword" : "showPassword")} onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</button>
            </span>
            {mode !== "login" && <small>{t("passwordHint")}</small>}
          </label>
          {mode !== "login" && <label className="password-field">{t("confirmPassword")}<input name="confirm" type={show ? "text" : "password"} autoComplete="new-password" required minLength={6} maxLength={128} /></label>}
          {error && <p role="alert">{t(error)}</p>}
          {mode === "login" && <button type="button" className="quiet password-forgot" disabled={pending} onClick={() => switchMode("recover")}>{t("forgotCredentials")}</button>}
          <button className="password-submit" type="submit" disabled={pending}>{t(pending ? "loading" : mode === "login" ? "passwordLogin" : mode === "register" ? "createAccount" : "resetPassword")}</button>
          {mode === "register" && <small className="password-notice">{t("registerTerms")}</small>}
          {mode === "recover" && <button type="button" className="quiet" disabled={pending} onClick={() => switchMode("login")}>{t("passwordLogin")}</button>}
        </form>
      </>}
    </dialog>
  </>;
}
