// Password recovery (2.8.3): "forgot password" (email link), the "new password" page the link opens, and "change password" in Profile.
import { useState } from "react"
import { createPortal } from "react-dom"
import { requestReset, updatePassword } from "./api"

type Lang = "fa" | "ar" | "en"
const T = {
  fa: {
    forgotTitle: "بازیابی رمز", forgotSub: "ایمیلی را که با آن ثبت‌نام کرده‌اید وارد کنید. یک لینک برای گذاشتن رمز جدید برایتان می‌فرستیم.",
    email: "ایمیل", send: "ارسال لینک بازیابی", back: "بازگشت به ورود",
    sentTitle: "ایمیل فرستاده شد", sentSub: "اگر این ایمیل در لنگرگاه ثبت شده باشد، تا چند دقیقهٔ دیگر لینک بازیابی می‌رسد. پوشهٔ «Spam» یا «هرزنامه» را هم نگاه کنید. لینک را روی همین گوشی باز کنید.",
    noMail: "ایمیل نرسید یا به ایمیلتان دسترسی ندارید؟ به پشتیبانی لنگرگاه پیام بدهید تا یک رمز موقت برایتان بگذاریم.",
    rate: "چند بار پشت‌سرهم درخواست داده‌اید. چند دقیقه صبر کنید و دوباره امتحان کنید.", badEmail: "ایمیل درست نیست.",
    newTitle: "رمز جدید", newSub: "رمز جدیدتان را دو بار وارد کنید.", pw: "رمز جدید", pw2: "تکرار رمز جدید", save: "ذخیرهٔ رمز جدید",
    mismatch: "دو رمز یکی نیستند.", short: "رمز باید دست‌کم ۶ حرف باشد.", same: "رمز جدید باید با رمز قبلی فرق داشته باشد.", weak: "رمز ضعیف است؛ رمز بلندتری بگذارید.",
    noSession: "این لینک دیگر معتبر نیست. دوباره «رمز را فراموش کرده‌اید؟» را بزنید.",
    expiredTitle: "لینک منقضی شده", expiredSub: "لینک بازیابی فقط یک بار و برای مدت کوتاهی کار می‌کند. یک لینک تازه بگیرید.", again: "گرفتن لینک تازه",
    doneTitle: "رمز عوض شد", doneSub: "از این به بعد با رمز جدید وارد شوید.", go: "ادامه",
    change: "تغییر رمز", changeSub: "رمز جدید را دو بار وارد کنید.", cancel: "انصراف", err: "انجام نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.",
  },
  en: {
    forgotTitle: "Reset password", forgotSub: "Enter the email you signed up with. We'll send you a link to set a new password.",
    email: "Email", send: "Send reset link", back: "Back to sign in",
    sentTitle: "Email sent", sentSub: "If this email is registered with Langargah, a reset link will arrive in a few minutes. Check your Spam folder too. Open the link on this phone.",
    noMail: "No email, or can't access your inbox? Message Langargah support and we'll set a temporary password for you.",
    rate: "Too many requests. Wait a few minutes and try again.", badEmail: "Invalid email.",
    newTitle: "New password", newSub: "Enter your new password twice.", pw: "New password", pw2: "Repeat new password", save: "Save new password",
    mismatch: "Passwords don't match.", short: "Password must be at least 6 characters.", same: "The new password must be different from the old one.", weak: "Password too weak; use a longer one.",
    noSession: "This link is no longer valid. Tap \"Forgot password?\" again.",
    expiredTitle: "Link expired", expiredSub: "A reset link works once and only for a short time. Get a new one.", again: "Get a new link",
    doneTitle: "Password changed", doneSub: "Sign in with your new password from now on.", go: "Continue",
    change: "Change password", changeSub: "Enter the new password twice.", cancel: "Cancel", err: "Failed. Check your connection and try again.",
  },
  ar: {
    forgotTitle: "استعادة كلمة المرور", forgotSub: "أدخل البريد الذي سجّلت به. سنرسل لك رابطًا لتعيين كلمة مرور جديدة.",
    email: "البريد الإلكتروني", send: "إرسال رابط الاستعادة", back: "العودة لتسجيل الدخول",
    sentTitle: "تم إرسال البريد", sentSub: "إذا كان هذا البريد مسجلًا في لنگرگاه فسيصلك رابط الاستعادة خلال دقائق. راجع مجلد البريد المزعج أيضًا. افتح الرابط على هذا الهاتف.",
    noMail: "لم يصل البريد أو لا تستطيع الوصول إليه؟ راسل دعم لنگرگاه لنضع لك كلمة مرور مؤقتة.",
    rate: "طلبات كثيرة متتالية. انتظر بضع دقائق وحاول مجددًا.", badEmail: "البريد غير صحيح.",
    newTitle: "كلمة مرور جديدة", newSub: "أدخل كلمة المرور الجديدة مرتين.", pw: "كلمة المرور الجديدة", pw2: "تكرار كلمة المرور", save: "حفظ كلمة المرور",
    mismatch: "كلمتا المرور غير متطابقتين.", short: "يجب ألا تقل كلمة المرور عن ٦ أحرف.", same: "يجب أن تختلف كلمة المرور الجديدة عن القديمة.", weak: "كلمة المرور ضعيفة؛ اختر أطول.",
    noSession: "هذا الرابط لم يعد صالحًا. اضغط «نسيت كلمة المرور؟» مجددًا.",
    expiredTitle: "انتهت صلاحية الرابط", expiredSub: "رابط الاستعادة يعمل مرة واحدة ولفترة قصيرة. اطلب رابطًا جديدًا.", again: "طلب رابط جديد",
    doneTitle: "تم تغيير كلمة المرور", doneSub: "سجّل الدخول بكلمة المرور الجديدة من الآن.", go: "متابعة",
    change: "تغيير كلمة المرور", changeSub: "أدخل كلمة المرور الجديدة مرتين.", cancel: "إلغاء", err: "تعذّر التنفيذ. تحقق من الاتصال وحاول مجددًا.",
  },
}
const msg = (t: (typeof T)["fa"], code: string | null) =>
  code === "RATE" ? t.rate : code === "BAD_EMAIL" ? t.badEmail : code === "SAME" ? t.same : code === "WEAK" ? t.weak : code === "NO_SESSION" ? t.noSession : code ? t.err : ""

function PwFields({ t, onSave, busyLabel }: { t: (typeof T)["fa"]; onSave: (pw: string) => Promise<string | null>; busyLabel: string }) {
  const [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [show, setShow] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false)
  return (
    <form onSubmit={async (e) => {
      e.preventDefault(); setErr("")
      if (pw.length < 6) return setErr(t.short)
      if (pw !== pw2) return setErr(t.mismatch)
      setBusy(true); const r = await onSave(pw).catch(() => "ERR"); setBusy(false)
      if (r) setErr(msg(t, r))
    }}>
      <label className="field"><span>{t.pw}</span>
        <div className="input-wrap"><input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" autoFocus minLength={6} required />
          <button className="icon-button pw-eye" type="button" onClick={() => setShow((c) => !c)} aria-label="show">{show ? "🙈" : "👁"}</button></div></label>
      <label className="field"><span>{t.pw2}</span>
        <div className="input-wrap"><input type={show ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" minLength={6} required /></div></label>
      {pw2.length >= 6 && <p className={`su-match ${pw === pw2 ? "ok" : "bad"}`}>{pw === pw2 ? "✓" : t.mismatch}</p>}
      {err && <p className="auth-error">{err}</p>}
      <button className="primary-button" type="submit" disabled={busy}>{busy ? <span className="spin" /> : <span>{busyLabel}</span>}</button>
    </form>
  )
}

/** Login → "Forgot password?" */
export function ForgotPage({ lang, email: start, onBack }: { lang: Lang; email: string; onBack: () => void }) {
  const t = T[lang]
  const [email, setEmail] = useState(start), [sent, setSent] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false)
  return (
    <div className="su">
      <div className="su-bg" />
      <button type="button" className="su-back" onClick={onBack} aria-label={t.back}>{lang === "en" ? "‹" : "›"}</button>
      <div className="su-head"><h1>🔑 {t.forgotTitle}</h1><p>{t.forgotSub}</p></div>
      {sent ? (
        <div className="glass-card su-card pw-sent">
          <span className="su-check">✉</span><h2>{t.sentTitle}</h2><p>{t.sentSub}</p>
          <p className="pw-help">{t.noMail}</p>
          <button className="primary-button" type="button" onClick={onBack}><span>{t.back}</span></button>
        </div>
      ) : (
        <form className="glass-card su-card" onSubmit={async (e) => {
          e.preventDefault(); setErr(""); setBusy(true)
          const r = await requestReset(email).catch(() => "ERR"); setBusy(false)
          if (r) setErr(msg(t, r)); else setSent(true)
        }}>
          <label className="field"><span>{t.email}</span>
            <div className="input-wrap"><input type="email" dir="ltr" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus /></div></label>
          {err && <p className="auth-error">{err}</p>}
          <button className="primary-button" type="submit" disabled={busy}>{busy ? <span className="spin" /> : <span>{t.send}</span>}</button>
          <p className="pw-help">{t.noMail}</p>
          <button type="button" className="su-link" onClick={onBack}>{t.back}</button>
        </form>
      )}
    </div>
  )
}

/** Opened from the email link. */
export function NewPasswordPage({ lang, state, onDone, onRetry }: { lang: Lang; state: "ok" | "expired"; onDone: () => void; onRetry: () => void }) {
  const t = T[lang]
  const [done, setDone] = useState(false)
  return (
    <div className="login-screen lh-page"><section className="login-shell"><div className="su">
      <div className="su-bg" />
      <div className="su-head"><h1>🔑 {state === "expired" ? t.expiredTitle : t.newTitle}</h1><p>{state === "expired" ? t.expiredSub : t.newSub}</p></div>
      {state === "expired" ? (
        <div className="glass-card su-card"><button className="primary-button" type="button" onClick={onRetry}><span>{t.again}</span></button></div>
      ) : done ? (
        <div className="glass-card su-card pw-sent"><span className="su-check">✓</span><h2>{t.doneTitle}</h2><p>{t.doneSub}</p>
          <button className="primary-button" type="button" onClick={onDone}><span>{t.go}</span></button></div>
      ) : (
        <div className="glass-card su-card"><PwFields t={t} busyLabel={t.save} onSave={async (pw) => { const r = await updatePassword(pw); if (!r) setDone(true); return r }} /></div>
      )}
    </div></section></div>
  )
}

/** Profile → "Change password" */
export function ChangePasswordSheet({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const t = T[lang]
  const [done, setDone] = useState(false)
  return createPortal(
    <div className="pw-sheet" role="dialog" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="glass-card pw-card">
        <h2>🔑 {done ? t.doneTitle : t.change}</h2>
        <p>{done ? t.doneSub : t.changeSub}</p>
        {done ? <button className="primary-button" type="button" onClick={onClose}><span>{t.go}</span></button>
          : <PwFields t={t} busyLabel={t.save} onSave={async (pw) => { const r = await updatePassword(pw); if (!r) setDone(true); return r }} />}
        {!done && <button type="button" className="su-link" onClick={onClose}>{t.cancel}</button>}
      </div>
    </div>, document.body)
}
export const pwText = (lang: Lang) => T[lang]
