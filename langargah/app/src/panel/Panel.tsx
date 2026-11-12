// Langargah warehouse panel (desktop): delivery desk, manifests, trip accounts, customers, cash. Amounts in toman.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import {
  addExpense, addPayment, cargoDeliver, cargoList, cargoReceive, cargoSearch, cashSummary, customerStatement, customersList,
  deleteExpense, deletePayment, deskToday, itemDetail, normQuery, panelWhoami, parseAmount, setAmount, adminResetPassword, requestReset, signIn, signOut, signUp, updatePassword, staffInvite, staffInviteCancel, staffJoin, staffList, staffRemove, staffUpdate, supabase,
  tripAccounts, tripsList, type CargoItem, type CashSummary, type Customer, type ItemDetail, type LedgerTrip, type Manifest,
  type PanelMe, type PayMethod, type Staff, type StaffInvite, type StatementRow, type TripAccounts,
} from "../api"
import { METHOD, dateFa, fa, printLabels, printManifest, printReceipt, printStatement } from "./print"

const Scanner = lazy(() => import("./Scanner"))
/** phone-sized screen (staff delivering with their own phone, or the panel opened inside the app) */
const PHONE = typeof matchMedia !== "undefined" && matchMedia("(max-width: 760px)").matches
const IN_APP = (() => {
  try {
    const p = new URLSearchParams(location.search)
    if (p.get("app") === "1") sessionStorage.setItem("pn-app", "1")
    return sessionStorage.getItem("pn-app") === "1" || !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  } catch { return false }
})()
const SHORT: Record<string, string> = { desk: "تحویل", trips: "مانیفست", acc: "حساب سفر", cust: "مشتری‌ها", cash: "صندوق", staff: "انباردار" }
const toApp = () => { location.href = "/" }
type Tab = "desk" | "trips" | "acc" | "cust" | "cash" | "staff"
const CATS: [string, string][] = [["fuel", "⛽ گازوئیل"], ["crew", "👷 دستمزد خدمه"], ["port", "⚓ عوارض بندر"], ["customs", "📄 گمرک و ترخیص"], ["food", "🍞 خوراک"], ["repair", "🔧 تعمیر"], ["other", "• سایر"]]
const catLabel = (c: string) => CATS.find((x) => x[0] === c)?.[1] ?? c
const errText = (e: unknown) => {
  const m = String((e as { message?: string })?.message ?? "")
  if (m.includes("bad_pieces")) return "تعداد بسته درست نیست."
  if (m.includes("bad_amount")) return "مبلغ درست نیست."
  if (m.includes("not_received")) return "این بار هنوز تحویل لنج نشده است."
  if (m.includes("already_delivered")) return "این بار قبلاً کامل تحویل شده است."
  if (m.includes("no_permission") || m.includes("owner_only")) return "این کار فقط با اجازهٔ لنج‌دار ممکن است."
  if (m.includes("bad_name")) return "نام را بنویسید."
  if (m.includes("too_many")) return "حداکثر ۲۰ انباردار."
  return "انجام نشد. اینترنت را بررسی کنید و دوباره امتحان کنید."
}
const Code = ({ c }: { c: string }) => <bdi dir="ltr" className="pn-code">{c}</bdi>
const T = ({ n, unit = true }: { n: number | null | undefined; unit?: boolean }) => <span className="pn-num">{fa(n)}{unit && n != null ? " تومان" : ""}</span>
function MoneyInput({ value, onChange, placeholder, autoFocus }: { value: number | null; onChange: (n: number | null) => void; placeholder?: string; autoFocus?: boolean }) {
  return <input className="pn-inp" inputMode="numeric" autoFocus={autoFocus} placeholder={placeholder ?? "مبلغ به تومان"} value={value == null ? "" : fa(value)} onChange={(e) => onChange(parseAmount(e.target.value))} />
}
function Stepper({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  const set = (n: number) => onChange(Math.max(1, Math.min(max, n)))
  return (
    <div className="pn-step">
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max}>＋</button>
      <b><input inputMode="numeric" value={fa(value)} onChange={(e) => set(parseAmount(e.target.value) ?? 1)} /> <small>از {fa(max)}</small></b>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= 1}>−</button>
    </div>
  )
}
const statusChip = (i: CargoItem) =>
  i.status === "delivered" ? <span className="pn-chip m">✓ تحویل شد</span>
    : i.delivered_pieces > 0 ? <span className="pn-chip g">{fa((i.pieces ?? 0) - i.delivered_pieces)} مانده</span>
    : i.status === "reserved" ? <span className="pn-chip">منتظر بار</span>
    : <span className="pn-chip g">{i.trip_status === "open" ? "در انبار مبدأ" : "آمادهٔ تحویل"}</span>

/* ================= shell ================= */
const JOIN_KEY = "pn-join"
type Pending = { code: string; name: string }
const readPending = (): Pending | null => { try { return JSON.parse(localStorage.getItem(JOIN_KEY) || "null") } catch { return null } }
const savePending = (p: Pending | null) => { try { if (p) localStorage.setItem(JOIN_KEY, JSON.stringify(p)); else localStorage.removeItem(JOIN_KEY) } catch { /* private mode */ } }
const joinErr = (e: unknown) => {
  const m = String((e as { message?: string })?.message ?? "")
  if (m.includes("bad_code")) return "کد دعوت درست نیست یا تاریخش گذشته. از لنج‌دار کد تازه بگیرید."
  if (m.includes("is_owner")) return "این حساب لنج‌دار است و نمی‌تواند انباردار شود. با ایمیل دیگری ثبت‌نام کنید."
  if (m.includes("already_staff")) return "این حساب قبلاً انباردار یک لنج است."
  return errText(e)
}

export default function Panel() {
  const [state, setState] = useState<"loading" | "out" | "in" | "notOwner" | "disabled">("loading")
  const [me, setMe] = useState<PanelMe | null>(null)
  const [tab, setTab] = useState<Tab>("desk")
  const [deskItem, setDeskItem] = useState<string | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const [joinErrMsg, setJoinErrMsg] = useState("")
  const [pwOpen, setPwOpen] = useState(false)
  const boot = useCallback(async () => {
    if (!supabase) return setState("out")
    const { data } = await supabase.auth.getSession()
    if (!data.session) return setState("out")
    try {
      let w = await panelWhoami()
      const pend = readPending()
      if (pend && w && w.role !== "owner" && w.role !== "staff") {
        try { w = await staffJoin(pend.code, pend.name) } catch (e) { setJoinErrMsg(joinErr(e)) }
        savePending(null)
      }
      setMe(w)
      setState(w?.role === "owner" || w?.role === "staff" ? "in" : w?.role === "disabled" ? "disabled" : "notOwner")
    } catch { setState("out") }
  }, [])
  useEffect(() => { boot() }, [boot])
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false)
    window.addEventListener("online", on); window.addEventListener("offline", off)
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off) }
  }, [])
  const out = async () => { await signOut(); location.reload() }
  if (state === "loading") return <div className="pn-center"><span className="pn-spin" /></div>
  if (state === "out") return <Login onDone={boot} />
  if (state === "disabled") return (
    <div className="pn-center"><div className="pn-card pn-login"><h1>دسترسی شما بسته شده</h1><p>لنج‌دار حساب انبارداری {me?.name ?? ""} را غیرفعال کرده است.</p>
      <button className="pn-btn gh" onClick={out}>خروج</button></div></div>
  )
  if (state === "notOwner") return <JoinWithCode err={joinErrMsg} onDone={boot} onOut={out} />
  const staff = me?.role === "staff"
  const money = !!me?.can_collect
  const vessel = me?.vessel ?? "", captain = me?.captain ?? ""
  const by = staff ? me?.name ?? "" : captain
  const open = (id: string) => { setDeskItem(id); setTab("desk") }
  const nav: [Tab, string, string][] = staff
    ? [["desk", "📦", "میز تحویل"], ["trips", "📒", "سفرها و مانیفست"]]
    : [["desk", "📦", "میز تحویل"], ["trips", "📒", "سفرها و مانیفست"], ["acc", "💰", "حساب سفر"], ["cust", "👥", "مشتری‌ها"], ["cash", "🏦", "صندوق"], ["staff", "👷", "انباردارها"]]
  return (
    <div className="pn">
      <header className="pn-mtop">
        {IN_APP && !staff ? <button type="button" className="pn-btn gh sm" onClick={toApp}>‹ اپ</button> : <i className="pn-logo" />}
        <div><b>{nav.find((x) => x[0] === tab)?.[2]}</b><small>{vessel || "لنگرگاه"} · {staff ? `👷 ${me?.name ?? ""}` : captain}</small></div>
        <span className={`pn-dot ${online ? "ok" : "bad"}`} title={online ? "آنلاین" : "بدون اینترنت"} />
        <button type="button" className="pn-btn gh sm" onClick={() => setPwOpen(true)} title="تغییر رمز">🔑</button>
        <button type="button" className="pn-btn gh sm" onClick={out}>خروج</button>
      </header>
      <aside className="pn-side pn-card">
        <div className="pn-brand"><i /><div><b>پنل لنگرگاه</b><small>{vessel || "—"} · {staff ? `انباردار: ${me?.name ?? ""}` : captain}</small></div></div>
        {nav.map(([k, ic, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}><span>{ic}</span><em>{l}</em><i>{SHORT[k]}</i></button>)}
        <span className="pn-sp" />
        {IN_APP && !staff && <button className="pn-dk" onClick={toApp}><span>‹</span>بازگشت به اپ</button>}
        {staff && <div className="pn-me pn-dk">👷 حساب انباردار{money ? " · دریافت کرایه" : ""}</div>}
        <div className="pn-me pn-dk"><span className={online ? "ok" : "bad"}>●</span> {online ? "آنلاین" : "بدون اینترنت"}</div>
        <button className="pn-dk" onClick={() => setPwOpen(true)}><span>🔑</span>تغییر رمز</button>
        <button className="pn-dk" onClick={out}><span>⎋</span>خروج</button>
      </aside>
      <main className="pn-main">
        {tab === "desk" && <Desk vessel={vessel} captain={captain} by={by} money={money} owner={!staff} openId={deskItem} onOpened={() => setDeskItem(null)} />}
        {tab === "trips" && <Trips vessel={vessel} money={money} onOpen={open} />}
        {!staff && tab === "acc" && <Accounts />}
        {!staff && tab === "cust" && <Customers vessel={vessel} onOpen={open} />}
        {!staff && tab === "cash" && <Cash />}
        {!staff && tab === "staff" && <StaffPage />}
      </main>
      {pwOpen && <ChangePw onClose={() => setPwOpen(false)} />}
    </div>
  )
}

function Login({ onDone }: { onDone: () => void }) {
  const joinCode = (() => { try { return new URLSearchParams(location.search).get("join") ?? "" } catch { return "" } })()
  const staffParam = (() => { try { return new URLSearchParams(location.search).get("staff") === "1" } catch { return false } })()
  const [mode, setMode] = useState<"in" | "join">(joinCode || staffParam ? "join" : "in")
  const [email, setEmail] = useState(""), [pw, setPw] = useState(""), [name, setName] = useState(""), [code, setCode] = useState(joinCode)
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)
  if (forgot) return <Forgot email={email} onBack={() => setForgot(false)} />
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("")
    try {
      if (mode === "in") {
        const r = await signIn(email, pw)
        if (r) return setErr("ایمیل یا رمز درست نیست.")
        return onDone()
      }
      if (name.trim().length < 2) return setErr("نام خود را بنویسید.")
      if (code.replace(/\D/g, "").length < 6 && !/[۰-۹]{6}/.test(code)) return setErr("کد دعوت ۶ رقمی را وارد کنید.")
      if (pw.length < 6) return setErr("رمز باید دست‌کم ۶ حرف باشد.")
      let r = await signUp(email, pw, true)
      if (r === "ALREADY") r = (await signIn(email, pw)) ? "ایمیل قبلاً ثبت شده و رمز با آن نمی‌خواند." : null
      else if (r === "WEAK") r = "رمز ضعیف است؛ رمز بلندتری بگذارید."
      else if (r === "BAD_EMAIL") r = "ایمیل درست نیست."
      if (r) return setErr(r)
      savePending({ code, name: name.trim() })
      try { history.replaceState(null, "", location.pathname) } catch { /* */ }
      onDone()
    } finally { setBusy(false) }
  }
  return (
    <div className="pn-center">
      <form className="pn-card pn-login" onSubmit={submit}>
        <i className="pn-logo" />
        <h1>پنل لنگرگاه</h1>
        <div className="pn-tabs pn-seg"><button type="button" className={mode === "in" ? "on" : ""} onClick={() => setMode("in")}>ورود</button>
          <button type="button" className={mode === "join" ? "on" : ""} onClick={() => setMode("join")}>👷 ثبت‌نام انباردار</button></div>
        <p>{mode === "in" ? "لنج‌دار یا انباردار: با ایمیل و رمز خودتان وارد شوید" : "کد دعوت ۶ رقمی را از لنج‌دار بگیرید"}</p>
        {mode === "join" && <>
          <label>کد دعوت<input className="pn-inp pn-codeinp" dir="ltr" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="______" /></label>
          <label>نام شما<input className="pn-inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً حسن کریمی" /></label>
        </>}
        <label>ایمیل<input className="pn-inp" dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus={mode === "in"} /></label>
        <label>رمز عبور<input className="pn-inp" type="password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        {mode === "in" && <button type="button" className="pn-link" onClick={() => setForgot(true)}>رمز را فراموش کرده‌اید؟</button>}
        {err && <p className="pn-err">{err}</p>}
        <button className="pn-btn ok" disabled={busy}>{busy ? <span className="pn-spin" /> : mode === "in" ? "ورود" : "ساخت حساب انباردار"}</button>
        {IN_APP && <button type="button" className="pn-link" onClick={toApp}>‹ بازگشت به اپ لنگرگاه</button>}
      </form>
    </div>
  )
}

/** Login → forgot password: the email link opens the app's "new password" page, then returns to the panel. */
function Forgot({ email: start, onBack }: { email: string; onBack: () => void }) {
  const [email, setEmail] = useState(start), [sent, setSent] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false)
  return (
    <div className="pn-center">
      <form className="pn-card pn-login" onSubmit={async (e) => {
        e.preventDefault(); setErr(""); setBusy(true)
        const r = await requestReset(email, "panel").catch(() => "ERR"); setBusy(false)
        if (!r) setSent(true); else setErr(r === "RATE" ? "چند بار پشت‌سرهم درخواست داده‌اید. چند دقیقه صبر کنید." : r === "BAD_EMAIL" ? "ایمیل درست نیست." : errText(null))
      }}>
        <i className="pn-logo" /><h1>🔑 بازیابی رمز</h1>
        {sent ? <>
          <p>اگر این ایمیل ثبت شده باشد، تا چند دقیقهٔ دیگر لینک بازیابی می‌رسد. پوشهٔ Spam را هم نگاه کنید. با باز کردن لینک، رمز جدید می‌گذارید و به پنل برمی‌گردید.</p>
          <button type="button" className="pn-btn ok" onClick={onBack}>بازگشت به ورود</button>
        </> : <>
          <p>ایمیلی را که با آن ثبت‌نام کرده‌اید وارد کنید تا لینک گذاشتن رمز جدید برایتان فرستاده شود.</p>
          <label>ایمیل<input className="pn-inp" dir="ltr" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoFocus /></label>
          {err && <p className="pn-err">{err}</p>}
          <button className="pn-btn ok" disabled={busy}>{busy ? <span className="pn-spin" /> : "ارسال لینک بازیابی"}</button>
          <button type="button" className="pn-link" onClick={onBack}>بازگشت به ورود</button>
        </>}
        <p className="pn-small">ایمیل نرسید؟ انباردار به لنج‌دار، و لنج‌دار به پشتیبانی لنگرگاه پیام بدهد تا رمز موقت گذاشته شود.</p>
      </form>
    </div>
  )
}
function ChangePw({ onClose }: { onClose: () => void }) {
  const [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(false)
  return (
    <div className="pn-modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="pn-card pn-login" onSubmit={async (e) => {
        e.preventDefault(); setErr("")
        if (pw.length < 6) return setErr("رمز باید دست‌کم ۶ حرف باشد.")
        if (pw !== pw2) return setErr("دو رمز یکی نیستند.")
        setBusy(true); const r = await updatePassword(pw).catch(() => "ERR"); setBusy(false)
        if (!r) setDone(true); else setErr(r === "SAME" ? "رمز جدید باید با رمز قبلی فرق داشته باشد." : r === "WEAK" ? "رمز ضعیف است؛ رمز بلندتری بگذارید." : errText(null))
      }}>
        <h1>🔑 {done ? "رمز عوض شد" : "تغییر رمز"}</h1>
        {done ? <><p>از این به بعد با رمز جدید وارد شوید.</p><button type="button" className="pn-btn ok" onClick={onClose}>باشه</button></> : <>
          <label>رمز جدید<input className="pn-inp" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="new-password" /></label>
          <label>تکرار رمز جدید<input className="pn-inp" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></label>
          {err && <p className="pn-err">{err}</p>}
          <button className="pn-btn ok" disabled={busy}>{busy ? <span className="pn-spin" /> : "ذخیرهٔ رمز جدید"}</button>
          <button type="button" className="pn-link" onClick={onClose}>انصراف</button>
        </>}
      </form>
    </div>
  )
}

/** Signed in, but neither owner nor staff: offer to join with an invite code. */
function JoinWithCode({ err: first, onDone, onOut }: { err: string; onDone: () => void; onOut: () => void }) {
  const [code, setCode] = useState(""), [name, setName] = useState(""), [err, setErr] = useState(first), [busy, setBusy] = useState(false)
  return (
    <div className="pn-center">
      <form className="pn-card pn-login" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setErr("")
        try { await staffJoin(code, name); onDone() } catch (x) { setErr(joinErr(x)) } finally { setBusy(false) }
      }}>
        <i className="pn-logo" />
        <h1>این پنل مخصوص لنج‌دار و انباردار است</h1>
        <p>اگر انباردار هستید، کد دعوتی را که لنج‌دار داده وارد کنید.</p>
        <label>کد دعوت<input className="pn-inp pn-codeinp" dir="ltr" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="______" /></label>
        <label>نام شما<input className="pn-inp" value={name} onChange={(e) => setName(e.target.value)} /></label>
        {err && <p className="pn-err">{err}</p>}
        <button className="pn-btn ok" disabled={busy || !code}>{busy ? <span className="pn-spin" /> : "پیوستن"}</button>
        <button type="button" className="pn-btn gh" onClick={onOut}>خروج</button>
      </form>
    </div>
  )
}

/* ================= staff (owner) ================= */
function StaffPage() {
  const [d, setD] = useState<{ staff: Staff[]; invites: StaffInvite[] } | null>(null)
  const [name, setName] = useState(""), [collect, setCollect] = useState(false), [err, setErr] = useState("")
  const [fresh, setFresh] = useState<{ code: string; name: string } | null>(null)
  const load = useCallback(() => staffList().then(setD).catch((e) => setErr(errText(e))), [])
  useEffect(() => { load() }, [load])
  const link = (c: string) => `${location.origin}/panel/?join=${c}`
  const [pwFor, setPwFor] = useState<Staff | null>(null), [pwRes, setPwRes] = useState<string | null>(null), [pwBusy, setPwBusy] = useState(false), [pwErr, setPwErr] = useState("")
  const closePw = () => { setPwFor(null); setPwRes(null); setPwErr("") }
  const pwMsg = (p: string) => `رمز موقت پنل لنگرگاه:\nایمیل: ${pwFor?.email ?? ""}\nرمز: ${p}\nبعد از ورود، از «🔑 تغییر رمز» رمز خودتان را بگذارید.`
  const run = async (f: () => Promise<unknown>) => { setErr(""); try { await f(); load() } catch (e) { setErr(errText(e)) } }
  const ago = (t: string | null) => t ? dateFa(t, true) : "هنوز وارد نشده"
  return (
    <div className="pn-page">
      {pwFor && (
        <div className="pn-modal" onClick={(e) => e.target === e.currentTarget && closePw()}>
          <div className="pn-card pn-login">
            <h1>🔑 رمز موقت برای {pwFor.name}</h1>
            {pwRes ? <>
              <p>رمز موقت ساخته شد. فقط برای خود {pwFor.name} بفرستید:</p>
              <b className="pn-tmppw" dir="ltr">{pwRes}</b>
              <button className="pn-btn gold" onClick={() => { navigator.clipboard?.writeText(pwMsg(pwRes)).catch(() => {}) }}>📋 کپی پیام برای واتس‌اپ</button>
              <button className="pn-btn gh" onClick={closePw}>بستن</button>
            </> : <>
              <p>رمز فعلی {pwFor.name} (<bdi dir="ltr">{pwFor.email ?? ""}</bdi>) عوض می‌شود و یک رمز موقت ۸ حرفی ساخته می‌شود. بعد از ورود، خودش رمز را عوض می‌کند.</p>
              {pwErr && <p className="pn-err">{pwErr}</p>}
              <button className="pn-btn gold" disabled={pwBusy} onClick={async () => {
                setPwBusy(true); setPwErr("")
                try { setPwRes((await adminResetPassword("", pwFor.id)).password) } catch { setPwErr("انجام نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.") }
                setPwBusy(false)
              }}>{pwBusy ? <span className="pn-spin" /> : "ساختن رمز موقت"}</button>
              <button className="pn-btn gh" onClick={closePw}>انصراف</button>
            </>}
          </div>
        </div>
      )}
      <header className="pn-top"><div><h1>انباردارها</h1><small>انباردار فقط میز تحویل و مانیفست را می‌بیند؛ به حساب‌ها، مشتری‌ها و صندوق دسترسی ندارد.</small></div></header>
      <div className="pn-cols">
        <section className="pn-card">
          <div className="pn-ch"><b>دعوت انباردار تازه</b></div>
          <label className="pn-lab">نام انباردار</label><input className="pn-inp" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً حسن کریمی" />
          <label className="pn-check pn-opt"><input type="checkbox" checked={collect} onChange={(e) => setCollect(e.target.checked)} />
            <span><b>اجازهٔ دریافت کرایه هنگام تحویل</b><small>اگر روشن باشد، مانده کرایهٔ هر بار را می‌بیند و می‌تواند پول را ثبت کند. باز هم به حساب سفر و صندوق دسترسی ندارد.</small></span></label>
          {err && <p className="pn-err">{err}</p>}
          <button className="pn-btn gold big" disabled={name.trim().length < 2} onClick={() => run(async () => { const r = await staffInvite(name.trim(), collect); setFresh({ code: r.code, name: name.trim() }); setName(""); setCollect(false) })}>＋ ساخت کد دعوت</button>
          {fresh && (
            <div className="pn-invite">
              <small>کد دعوت {fresh.name} (۷ روز اعتبار دارد)</small>
              <b dir="ltr">{fresh.code}</b>
              <p>به انباردار بگویید این آدرس را باز کند، «ثبت‌نام انباردار» را بزند و این کد را وارد کند:</p>
              <code dir="ltr">{link(fresh.code)}</code>
              <button className="pn-btn gh sm" onClick={() => { navigator.clipboard?.writeText(`کد دعوت انبار لنگرگاه: ${fresh.code}\n${link(fresh.code)}`).catch(() => {}) }}>📋 کپی برای واتس‌اپ</button>
            </div>
          )}
          {!!d?.invites.length && <>
            <div className="pn-ch" style={{ marginTop: 16 }}><b>کدهای استفاده‌نشده</b></div>
            <table className="pn-t"><tbody>{d.invites.map((i) => <tr key={i.code}><td><bdi dir="ltr" className="pn-code">{i.code}</bdi></td><td>{i.name}</td><td>{i.can_collect ? "💳 دریافت کرایه" : "فقط تحویل"}</td><td>تا {dateFa(i.expires_at)}</td>
              <td><button className="pn-x" title="باطل کردن" onClick={() => run(() => staffInviteCancel(i.code))}>✕</button></td></tr>)}</tbody></table>
          </>}
        </section>
        <section className="pn-card">
          <div className="pn-ch"><b>انباردارهای شما</b><small>{fa(d?.staff.length ?? 0)} نفر</small></div>
          {d && !d.staff.length && <p className="pn-empty">هنوز انبارداری ندارید.</p>}
          {d?.staff.map((s) => (
            <div key={s.id} className={`pn-staff ${s.active ? "" : "off"}`}>
              <span className="pn-av">{s.name.charAt(0)}</span>
              <div className="pn-grow"><b>{s.name}</b><small><bdi dir="ltr">{s.email ?? ""}</bdi> · آخرین ورود: {ago(s.last_seen_at)}</small>
                <small>امروز {fa(s.today)} تحویل · کل {fa(s.total)}</small></div>
              <label className="pn-check sm"><input type="checkbox" checked={s.can_collect} onChange={(e) => run(() => staffUpdate(s.id, null, e.target.checked))} /> دریافت کرایه</label>
              <label className="pn-check sm"><input type="checkbox" checked={s.active} onChange={(e) => run(() => staffUpdate(s.id, e.target.checked, null))} /> فعال</label>
              <button className="pn-btn gh sm" title="رمز موقت" onClick={() => setPwFor(s)}>🔑</button>
              <button className="pn-x" title="حذف" onClick={() => { if (confirm(`${s.name} از انباردارها حذف شود؟ تحویل‌هایی که ثبت کرده می‌مانند.`)) run(() => staffRemove(s.id)) }}>✕</button>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}

/* ================= desk ================= */
function Signature({ onChange }: { onChange: (d: string | null) => void }) {
  const c = useRef<HTMLCanvasElement>(null), drawing = useRef(false), any = useRef(false)
  const pos = (e: React.PointerEvent) => { const r = c.current!.getBoundingClientRect(); return [(e.clientX - r.left) * (c.current!.width / r.width), (e.clientY - r.top) * (c.current!.height / r.height)] }
  const clear = () => { const x = c.current!.getContext("2d")!; x.clearRect(0, 0, 600, 200); any.current = false; onChange(null) }
  return (
    <div className="pn-sig">
      <canvas ref={c} width={600} height={200}
        onPointerDown={(e) => { drawing.current = true; c.current!.setPointerCapture(e.pointerId); const x = c.current!.getContext("2d")!; const [a, b] = pos(e); x.beginPath(); x.moveTo(a, b) }}
        onPointerMove={(e) => { if (!drawing.current) return; const x = c.current!.getContext("2d")!; x.lineWidth = 3.5; x.lineCap = "round"; x.strokeStyle = "#111"; const [a, b] = pos(e); x.lineTo(a, b); x.stroke(); any.current = true }}
        onPointerUp={() => { drawing.current = false; if (any.current) onChange(c.current!.toDataURL("image/png")) }} />
      <button type="button" onClick={clear}>پاک کردن</button>
      <small>امضای تحویل‌گیرنده (با ماوس یا قلم)</small>
    </div>
  )
}

function Desk({ vessel, captain, by, money, owner, openId, onOpened }: { vessel: string; captain: string; by: string; money: boolean; owner: boolean; openId: string | null; onOpened: () => void }) {
  const [q, setQ] = useState("")
  const [results, setResults] = useState<CargoItem[] | null>(null)
  const [d, setD] = useState<ItemDetail | null>(null)
  const [today, setToday] = useState<Awaited<ReturnType<typeof deskToday>> | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const inp = useRef<HTMLInputElement>(null)
  const loadToday = useCallback(() => deskToday().then(setToday).catch(() => {}), [])
  useEffect(() => { loadToday() }, [loadToday])
  const open = useCallback(async (id: string) => { setResults(null); setMsg(null); try { setD(await itemDetail(id)) } catch (e) { setMsg({ ok: false, text: errText(e) }) } }, [])
  useEffect(() => { if (openId) { open(openId); onOpened() } }, [openId, open, onOpened])
  async function search(e?: React.FormEvent, text?: string) {
    e?.preventDefault()
    // scanners send the code (or the QR link "…?code=27-04") followed by Enter
    const raw = (text ?? q).trim().replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
    const m = raw.match(/code=(\d+)-(\d+)/) ?? raw.match(/^(\d{1,4})\s*[-–_/ ]\s*(\d{1,3})$/)
    const s = m ? `${Number(m[1])}-${m[2].padStart(2, "0")}` : normQuery(raw)
    if (!s) return
    setScan(false)
    try {
      const r = await cargoSearch(s)
      const exact = r.filter((x) => x.code === s)
      if (exact.length === 1) { open(exact[0].id); setQ("") } else if (r.length === 1) { open(r[0].id); setQ("") } else setResults(r)
    } catch (err) { setMsg({ ok: false, text: errText(err) }) }
  }
  const refresh = async () => { if (d) setD(await itemDetail(d.item.id)); loadToday() }
  const [scan, setScan] = useState(false)
  const onScan = useCallback((t: string) => { setScan(false); setQ(""); search(undefined, t) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="pn-page">
      <header className="pn-top"><div><h1>میز تحویل بار</h1><small>{dateFa(new Date().toISOString())}</small></div>
        <span className="pn-chip m">● {fa(today?.delivered ?? 0)} تحویل امروز</span><span className="pn-chip g">{fa(today?.waiting ?? 0)} آمادهٔ تحویل</span></header>
      <form className="pn-search pn-card" onSubmit={search}>
        <span>🔍</span>
        <input ref={inp} autoFocus={!PHONE} value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search"
          placeholder={PHONE ? "کد، نام یا شماره" : "کد بار را اسکن یا تایپ کنید (27-04)، یا نام / شمارهٔ تلفن — بعد Enter"} />
        <button type="button" className="pn-btn gh pn-cam" onClick={() => setScan(true)} title="اسکن با دوربین">📷<span> دوربین</span></button>
        <button className="pn-btn gold">جستجو</button>
      </form>
      {scan && <Suspense fallback={null}><Scanner onCode={onScan} onClose={() => setScan(false)} /></Suspense>}
      {msg && <p className={msg.ok ? "pn-okmsg" : "pn-err"}>{msg.text}</p>}
      {results && (
        <div className="pn-card pn-list">
          {!results.length ? <p className="pn-empty">باری پیدا نشد.</p> : results.map((i) => (
            <button key={i.id} className="pn-row" onClick={() => { open(i.id); setQ("") }}>
              <Code c={i.code} /><span className="pn-grow"><b>{i.name}</b><small>سفر {fa(i.trip_seq)} · {fa(i.pieces)} بسته · {i.phone ?? ""}</small></span>{statusChip(i)}
            </button>
          ))}
        </div>
      )}
      {d ? <DeskItem d={d} vessel={vessel} captain={captain} by={by} money={money} owner={owner} onChanged={refresh} onDone={(t) => { setMsg({ ok: true, text: t }); refresh(); inp.current?.focus() }} /> : !results && (
        <div className="pn-card pn-hint"><b>آمادهٔ اسکن</b><p>بارکدخوان را به کامپیوتر وصل کنید و کد روی رسید یا برچسب را اسکن کنید. کد را دستی هم می‌شود تایپ کرد.</p></div>
      )}
      {!!today?.recent.length && (
        <div className="pn-card pn-recent"><b>آخرین تحویل‌ها:</b>
          {today.recent.map((r, k) => <span key={k}><Code c={r.code} /> {r.name} {fa(r.delivered_pieces)}/{fa(r.total)}{r.by ? ` · 👷 ${r.by}` : ""} · {new Date(r.at).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}</span>)}
        </div>
      )}
    </div>
  )
}

function DeskItem({ d, vessel, captain, by, money, owner, onChanged, onDone }: { d: ItemDetail; vessel: string; captain: string; by: string; money: boolean; owner: boolean; onChanged: () => void; onDone: (t: string) => void }) {
  const it = d.item
  const left = (it.pieces ?? 0) - it.delivered_pieces
  const [give, setGive] = useState(Math.max(1, left))
  const [recipient, setRecipient] = useState("")
  const [pay, setPay] = useState<number | null>(it.balance || null)
  const [method, setMethod] = useState<PayMethod>("cash")
  const [sig, setSig] = useState<string | null>(null)
  const [size, setSize] = useState<"80mm" | "A5">(() => (localStorage.getItem("pn-receipt") as "80mm" | "A5") || "80mm")
  const [print, setPrint] = useState(!PHONE)
  const [amount, setAmountV] = useState<number | null>(it.amount ?? null)
  const [count, setCount] = useState(it.pieces ?? 1)
  const [busy, setBusy] = useState(false), [err, setErr] = useState("")
  const [payOnly, setPayOnly] = useState<number | null>(null)
  useEffect(() => { setGive(Math.max(1, left)); setPay(it.balance || null); setAmountV(it.amount ?? null); setSig(null); setRecipient(""); setErr("") }, [it.id, left, it.balance, it.amount])
  useEffect(() => { try { localStorage.setItem("pn-receipt", size) } catch { /* private mode */ } }, [size])
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(""); try { await fn() } catch (e) { console.error(e); setErr(errText(e)) } finally { setBusy(false) } }
  const deliver = () => run(async () => {
    const r = await cargoDeliver(it.id, give, recipient, null, null, { signature: sig, payAmount: pay, payMethod: method })
    if (print) printReceipt({ item: r.item, pieces: give, recipient, at: r.at, signature: sig, paidNow: money ? pay : null, method, vessel, captain, by }, size)
    onDone(`✓ بار ${it.code}: ${fa(give)} بسته تحویل شد${r.item.status === "delivered" ? " (کامل)" : ""}.`)
  })
  const canDeliver = it.status === "received" && it.trip_status !== "open"
  return (
    <div className="pn-cols">
      <section className="pn-card">
        <div className="pn-ch"><b>بار <Code c={it.code} /></b>{statusChip(it)}</div>
        <div className="pn-who"><span className="pn-av">{it.name.charAt(0)}</span><div><b>{it.name}</b><small><bdi dir="ltr">{it.phone ?? ""}</bdi> · {it.from_app ? "از اپلیکیشن" : "ثبت دستی"} · سفر {fa(it.trip_seq)}{it.description ? " · " + it.description : ""}</small></div></div>
        <div className="pn-kp three"><div><small>ثبت‌شده</small><b>{fa(it.pieces)}</b></div><div><small>تحویل‌شده</small><b className="pos">{fa(it.delivered_pieces)}</b></div><div><small>مانده</small><b>{fa(left)}</b></div></div>
        {money && <>
        <div className="pn-ch"><b>حساب این بار</b><small>تومان</small></div>
        {it.amount == null ? (!owner ? <p className="pn-empty">مبلغ کرایهٔ این بار هنوز ثبت نشده (لنج‌دار ثبت می‌کند).</p> :
          <div className="pn-inline">{it.freight && <small>کرایهٔ ثبت‌شده: «{it.freight}»</small>}<MoneyInput value={amount} onChange={setAmountV} placeholder="مبلغ کرایه را وارد کنید" />
            <button className="pn-btn gold sm" disabled={!amount || busy} onClick={() => run(async () => { await setAmount(it.id, amount); onChanged() })}>ثبت کرایه</button></div>
        ) : (
          <table className="pn-t"><tbody>
            <tr><td>کرایه</td><td><T n={it.amount} /></td></tr>
            <tr><td>پرداخت‌شده ({fa(d.payments.length)} قسط)</td><td className="pos"><T n={it.paid} /></td></tr>
            <tr className="hl"><td><b>مانده</b></td><td className={it.balance ? "neg" : "pos"}><b>{it.balance ? <T n={it.balance} /> : "تسویه ✓"}</b></td></tr>
          </tbody></table>
        )}
        {!!d.payments.length && <ul className="pn-mini">{d.payments.map((p) => <li key={p.id}>{dateFa(p.on)} · {METHOD[p.method]} · <T n={p.amount} />{p.note ? ` · ${p.note}` : ""}</li>)}</ul>}
        {!!it.balance && (
          <div className="pn-inline"><MoneyInput value={payOnly} onChange={setPayOnly} placeholder="دریافت بدون تحویل" />
            <select className="pn-inp sm" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <button className="pn-btn gh sm" disabled={!payOnly || busy} onClick={() => run(async () => { await addPayment(it.id, payOnly!, method); setPayOnly(null); onChanged() })}>ثبت دریافت</button></div>
        )}
        </>}
        {!!d.deliveries.length && <><div className="pn-ch"><b>تحویل‌های قبلی</b></div><ul className="pn-mini">{d.deliveries.map((x) => <li key={x.id}>{dateFa(x.at, true)} · {fa(x.pieces)} بسته · {x.recipient ?? "—"} {x.signed ? "✍" : ""}{x.by ? ` · 👷 ${x.by}` : ""}</li>)}</ul></>}
      </section>
      <section className="pn-card">
        {it.status === "reserved" ? (
          <>
            <div className="pn-ch"><b>تحویل بار کنار لنج</b><small>بسته‌ها را بشمارید</small></div>
            <Stepper value={count} max={100000} onChange={setCount} />
            {err && <p className="pn-err">{err}</p>}
            <button className="pn-btn gold" disabled={busy} onClick={() => run(async () => { await cargoReceive(it.id, count); onChanged() })}>✓ ثبت تحویل لنج</button>
          </>
        ) : it.status === "delivered" ? (
          <div className="pn-donebox"><span>✓</span><b>این بار کامل تحویل داده شده</b><small>{dateFa(it.delivered_at, true)} · {it.recipient ?? ""}</small>
            <button className="pn-btn gh" onClick={() => printReceipt({ item: it, pieces: d.deliveries.at(-1)?.pieces ?? it.delivered_pieces, recipient: it.recipient ?? "", at: it.delivered_at ?? new Date().toISOString(), vessel, captain, by: d.deliveries.at(-1)?.by ?? captain }, size)}>🖨 چاپ دوبارهٔ رسید</button></div>
        ) : !canDeliver ? (
          <div className="pn-donebox"><span>⚓</span><b>لنج هنوز حرکت نکرده</b><small>تحویل به صاحب بار بعد از رسیدن لنج ثبت می‌شود.</small></div>
        ) : (
          <>
            <div className="pn-ch"><b>ثبت تحویل</b><small>کامل یا بخشی</small></div>
            <label className="pn-lab">تعداد بستهٔ تحویلی</label><Stepper value={give} max={left} onChange={setGive} />
            <label className="pn-lab">تحویل‌گیرنده</label><input className="pn-inp" value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder={`مثلاً ${it.name}`} />
            {!!it.balance && <>
              <label className="pn-lab">دریافت کرایه هنگام تحویل (مانده: {fa(it.balance)})</label>
              <div className="pn-inline"><MoneyInput value={pay} onChange={setPay} />
                <select className="pn-inp sm" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            </>}
            <label className="pn-lab">امضا</label><Signature onChange={setSig} />
            <div className="pn-inline"><label className="pn-check"><input type="checkbox" checked={print} onChange={(e) => setPrint(e.target.checked)} /> چاپ رسید</label>
              <select className="pn-inp sm" value={size} onChange={(e) => setSize(e.target.value as "80mm" | "A5")}><option value="80mm">چاپگر ۸ سانتی</option><option value="A5">کاغذ A5</option></select></div>
            {err && <p className="pn-err">{err}</p>}
            <button className="pn-btn ok big" disabled={busy || give < 1} onClick={deliver}>{busy ? <span className="pn-spin" /> : `✓ ثبت تحویل ${fa(give)} بسته${print ? " و چاپ رسید" : ""}`}</button>
          </>
        )}
      </section>
    </div>
  )
}

/* ================= trips / manifest ================= */
function TripPick({ trips, value, onChange }: { trips: { id: string; seq: number }[]; value: string | null; onChange: (id: string) => void }) {
  return <select className="pn-inp sm" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>{trips.map((t) => <option key={t.id} value={t.id}>سفر {fa(t.seq)}</option>)}</select>
}
function Trips({ vessel, money, onOpen }: { vessel: string; money: boolean; onOpen: (id: string) => void }) {
  const [trips, setTrips] = useState<LedgerTrip[]>([])
  const [trip, setTrip] = useState<string | null>(null)
  const [m, setM] = useState<Manifest | null>(null)
  const [sel, setSel] = useState<Set<string>>(new Set())
  const [f, setF] = useState<"all" | "store" | "done" | "due">("all")
  const [busy, setBusy] = useState(false), [err, setErr] = useState("")
  useEffect(() => { tripsList().then((t) => { setTrips(t); if (t.length && !trip) setTrip(t[0].id) }).catch(() => {}) }, [])
  const load = useCallback(() => { if (trip) cargoList(trip).then((x) => { setM(x); setSel(new Set()) }).catch(() => {}) }, [trip])
  useEffect(() => { load() }, [load])
  const items = (m?.items ?? []).filter((i) => f === "all" || (f === "store" ? i.status !== "delivered" : f === "done" ? i.status === "delivered" : (i.balance ?? 0) > 0))
  const all = m?.items ?? []
  const sum = (k: (i: CargoItem) => number) => all.reduce((a, i) => a + k(i), 0)
  const tr = m?.trip
  const title = tr ? `مانیفست سفر ${fa(tr.seq)}` : "مانیفست"
  const sub = tr ? `${tr.origin ?? ""} ← ${tr.destination ?? ""} · ${vessel}` : ""
  const bulk = async () => {
    const list = all.filter((i) => sel.has(i.id) && i.status === "received")
    if (!list.length || !confirm(`${fa(list.length)} محموله کامل تحویل داده شود؟ (بدون امضا)`)) return
    setBusy(true); setErr("")
    try { for (const i of list) await cargoDeliver(i.id, (i.pieces ?? 0) - i.delivered_pieces) } catch (e) { setErr(errText(e)) }
    setBusy(false); load()
  }
  const csv = () => {
    const rows = money
      ? [["کد", "صاحب بار", "تلفن", "شرح", "بسته", "تحویل‌شده", "کرایه", "پرداخت", "مانده", "وضعیت"],
        ...all.map((i) => [i.code, i.name, i.phone ?? "", i.description ?? "", i.pieces ?? "", i.delivered_pieces, i.amount ?? i.freight ?? "", i.paid ?? 0, i.balance ?? 0, i.status])]
      : [["کد", "صاحب بار", "تلفن", "شرح", "بسته", "تحویل‌شده", "وضعیت"],
        ...all.map((i) => [i.code, i.name, i.phone ?? "", i.description ?? "", i.pieces ?? "", i.delivered_pieces, i.status])]
    const blob = new Blob(["﻿" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `manifest-${tr?.seq ?? ""}.csv`; a.click()
  }
  const picked = all.filter((i) => sel.has(i.id))
  return (
    <div className="pn-page">
      <header className="pn-top"><div><h1>{title}</h1><small>{sub}</small></div>
        <TripPick trips={trips} value={trip} onChange={setTrip} />
        <button className="pn-btn gh sm" onClick={csv}>⬇ اکسل</button>
        <button className="pn-btn gh sm" onClick={() => printManifest(title, sub, all, money)}>🖨 مانیفست</button>
        <button className="pn-btn gh sm" onClick={() => printLabels(picked.length ? picked : all, vessel)}>🏷 برچسب{picked.length ? ` (${fa(picked.length)})` : ""}</button>
      </header>
      <div className="pn-kp four">
        <div className="pn-card"><small>محموله</small><b>{fa(all.length)}</b><span>{fa(all.filter((i) => i.from_app).length)} از اپ · {fa(all.filter((i) => !i.from_app).length)} دستی</span></div>
        <div className="pn-card"><small>بسته</small><b>{fa(sum((i) => i.pieces ?? 0))}</b><span>{fa(sum((i) => i.delivered_pieces))} تحویل‌شده</span></div>
        {money ? <>
        <div className="pn-card"><small>کرایهٔ کل</small><b>{fa(sum((i) => i.amount ?? 0))}</b><span>تومان</span></div>
        <div className="pn-card"><small>کرایهٔ مانده</small><b className="neg">{fa(sum((i) => i.balance ?? 0))}</b><span>{fa(all.filter((i) => (i.balance ?? 0) > 0).length)} مشتری</span></div>
        </> : <>
        <div className="pn-card"><small>آمادهٔ تحویل</small><b>{fa(all.filter((i) => i.status === "received").length)}</b><span>محموله</span></div>
        <div className="pn-card hi"><small>تحویل کامل</small><b className="mint">{fa(all.filter((i) => i.status === "delivered").length)}</b><span>محموله</span></div>
        </>}
      </div>
      <div className="pn-card pn-tablecard">
        <div className="pn-ch">
          <div className="pn-tabs">{([["all", "همه"], ["store", "در انبار"], ["done", "تحویل‌شده"], ["due", "کرایه مانده"]] as const).filter(([k]) => money || k !== "due").map(([k, l]) => <button key={k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{l}</button>)}</div>
          {sel.size > 0 && <button className="pn-btn ok sm" disabled={busy} onClick={bulk}>✓ تحویل گروهی ({fa(sel.size)})</button>}
        </div>
        {err && <p className="pn-err">{err}</p>}
        <table className="pn-t big"><thead><tr><th><input type="checkbox" checked={!!items.length && items.every((i) => sel.has(i.id))} onChange={(e) => setSel(e.target.checked ? new Set(items.map((i) => i.id)) : new Set())} /></th>
          <th>کد</th><th>صاحب بار</th><th>بسته</th><th>تحویل</th>{money && <><th>کرایه</th><th>پرداخت‌شده</th><th>مانده</th></>}<th>وضعیت</th></tr></thead>
          <tbody>{items.map((i) => (
            <tr key={i.id} onClick={() => onOpen(i.id)}>
              <td onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(i.id)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(i.id); else s.delete(i.id); setSel(s) }} /></td>
              <td><Code c={i.code} /></td><td><b>{i.name}</b> <small>{i.from_app ? "اپ" : "دستی"}</small></td><td>{fa(i.pieces)}</td><td>{fa(i.delivered_pieces)}</td>
              {money && <><td>{i.amount != null ? fa(i.amount) : <small className="neg">{i.freight ?? "ثبت نشده"}</small>}</td><td className="pos">{fa(i.paid ?? 0)}</td><td className={(i.balance ?? 0) > 0 ? "neg" : ""}>{fa(i.balance ?? 0)}</td></>}<td>{statusChip(i)}</td>
            </tr>))}</tbody></table>
        {!items.length && <p className="pn-empty">محموله‌ای نیست.</p>}
      </div>
    </div>
  )
}

/* ================= trip accounts ================= */
function Accounts() {
  const [trip, setTrip] = useState<string | null>(null)
  const [a, setA] = useState<TripAccounts | null>(null)
  const [cat, setCat] = useState("fuel"), [amt, setAmt] = useState<number | null>(null), [method, setMethod] = useState<PayMethod>("cash"), [note, setNote] = useState(""), [on, setOn] = useState(new Date().toISOString().slice(0, 10))
  const [err, setErr] = useState("")
  const load = useCallback(() => tripAccounts(trip).then((x) => { setA(x); if (!trip && x.trip) setTrip(x.trip.id) }).catch(() => {}), [trip])
  useEffect(() => { load() }, [load])
  if (!a) return <div className="pn-center"><span className="pn-spin" /></div>
  if (!a.trip) return <div className="pn-page"><p className="pn-empty">هنوز سفری ثبت نشده.</p></div>
  const max = Math.max(1, ...a.by_category.map((c) => c.amount))
  const add = async () => { setErr(""); try { await addExpense(a.trip!.id, cat, amt!, method, note, on); setAmt(null); setNote(""); load() } catch (e) { setErr(errText(e)) } }
  return (
    <div className="pn-page">
      <header className="pn-top"><div><h1>حساب سفر {fa(a.trip.seq)}</h1><small>{a.trip.origin} ← {a.trip.destination} · همهٔ مبالغ به تومان</small></div><TripPick trips={a.trips ?? []} value={a.trip.id} onChange={setTrip} /></header>
      <div className="pn-kp four">
        <div className="pn-card"><small>درآمد (کرایه‌ها)</small><b className="pos">{fa(a.income)}</b><span>{fa(a.items)} محموله{a.no_amount ? ` · ${fa(a.no_amount)} بدون مبلغ` : ""}</span></div>
        <div className="pn-card"><small>هزینه‌ها</small><b className="neg">{fa(a.expenses)}</b><span>{fa(a.expense_list.length)} مورد</span></div>
        <div className="pn-card hi"><small>سود سفر</small><b className={a.profit >= 0 ? "mint" : "neg"}>{fa(a.profit)}</b><span>{a.income ? `${fa(Math.round((a.profit / a.income) * 100))}٪ از درآمد` : ""}</span></div>
        <div className="pn-card"><small>طلب از مشتری‌ها</small><b className="neg">{fa(a.receivable)}</b><span>{fa(a.debtors)} نفر</span></div>
      </div>
      <div className="pn-cols">
        <section className="pn-card">
          <div className="pn-ch"><b>هزینه‌ها</b><small>بر اساس دسته</small></div>
          {a.by_category.map((c) => <div key={c.category} className="pn-bar"><span>{catLabel(c.category)}</span><i><em style={{ width: `${(c.amount / max) * 100}%` }} /></i><b>{fa(c.amount)}</b></div>)}
          <div className="pn-ch" style={{ marginTop: 14 }}><b>ثبت هزینه</b></div>
          <div className="pn-form">
            <select className="pn-inp" value={cat} onChange={(e) => setCat(e.target.value)}>{CATS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <MoneyInput value={amt} onChange={setAmt} />
            <select className="pn-inp" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input className="pn-inp" type="date" value={on} onChange={(e) => setOn(e.target.value)} />
            <input className="pn-inp wide" value={note} onChange={(e) => setNote(e.target.value)} placeholder="توضیح (اختیاری)" />
            <button className="pn-btn gold" disabled={!amt} onClick={add}>＋ ثبت هزینه</button>
          </div>
          {err && <p className="pn-err">{err}</p>}
          <table className="pn-t"><tbody>{a.expense_list.map((e) => <tr key={e.id}><td>{dateFa(e.on)}</td><td>{catLabel(e.category)}{e.note ? ` · ${e.note}` : ""}</td><td className="neg">{fa(e.amount)}</td><td>{METHOD[e.method]}</td>
            <td><button className="pn-x" onClick={async () => { if (confirm("این هزینه حذف شود؟")) { await deleteExpense(e.id); load() } }}>✕</button></td></tr>)}</tbody></table>
        </section>
        <section className="pn-card">
          <div className="pn-ch"><b>دریافتی‌ها</b><small>{fa(a.paid)} از {fa(a.income)}</small></div>
          <div className="pn-progress"><i style={{ width: `${a.income ? Math.min(100, (a.paid / a.income) * 100) : 0}%` }} /></div>
          <table className="pn-t"><thead><tr><th>تاریخ</th><th>مشتری</th><th>بار</th><th>مبلغ</th><th>روش</th><th /></tr></thead>
            <tbody>{a.payment_list.map((p) => <tr key={p.id}><td>{dateFa(p.on)}</td><td>{p.name}</td><td><Code c={p.code!} /></td><td className="pos">{fa(p.amount)}</td><td>{METHOD[p.method]}</td>
              <td><button className="pn-x" onClick={async () => { if (confirm("این دریافتی حذف شود؟")) { await deletePayment(p.id); load() } }}>✕</button></td></tr>)}</tbody></table>
          {!a.payment_list.length && <p className="pn-empty">هنوز دریافتی ثبت نشده. دریافت‌ها از «میز تحویل» یا «مشتری‌ها» ثبت می‌شوند.</p>}
        </section>
      </div>
    </div>
  )
}

/* ================= customers ================= */
function Customers({ vessel, onOpen }: { vessel: string; onOpen: (id: string) => void }) {
  const [list, setList] = useState<Customer[] | null>(null)
  const [q, setQ] = useState("")
  const [cur, setCur] = useState<Customer | null>(null)
  const load = useCallback(() => customersList().then(setList).catch(() => setList([])), [])
  useEffect(() => { load() }, [load])
  if (cur) return <Statement c={cur} vessel={vessel} onBack={() => { setCur(null); load() }} onOpen={onOpen} />
  const s = q.trim()
  const shown = (list ?? []).filter((c) => !s || c.name.includes(s) || (c.phone ?? "").replace(/\D/g, "").includes(s.replace(/\D/g, "") || "~"))
  const owed = (list ?? []).reduce((a, c) => a + c.balance, 0)
  return (
    <div className="pn-page">
      <header className="pn-top"><div><h1>مشتری‌ها</h1><small>{fa(list?.length ?? 0)} مشتری · طلب کل: {fa(owed)} تومان</small></div>
        <input className="pn-inp" style={{ maxWidth: 320 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو: نام یا شماره" /></header>
      <div className="pn-card pn-tablecard">
        <table className="pn-t big"><thead><tr><th>مشتری</th><th>تلفن</th><th>بار</th><th>سفر</th><th>جمع کرایه</th><th>پرداخت‌شده</th><th>مانده</th><th>آخرین</th></tr></thead>
          <tbody>{shown.map((c) => (
            <tr key={c.key} onClick={() => setCur(c)}><td><b>{c.name}</b> {c.from_app && <small className="pn-chip m">اپ</small>}</td><td><bdi dir="ltr">{c.phone ?? ""}</bdi></td><td>{fa(c.items)}</td><td>{fa(c.trips)}</td>
              <td>{fa(c.total)}</td><td className="pos">{fa(c.paid)}</td><td className={c.balance ? "neg" : ""}><b>{c.balance ? fa(c.balance) : "تسویه ✓"}</b></td><td>{dateFa(c.last_at)}</td></tr>))}</tbody></table>
        {list && !shown.length && <p className="pn-empty">مشتری‌ای پیدا نشد.</p>}
      </div>
    </div>
  )
}

function Statement({ c, vessel, onBack, onOpen }: { c: Customer; vessel: string; onBack: () => void; onOpen: (id: string) => void }) {
  const [st, setSt] = useState<{ items: CargoItem[]; rows: StatementRow[] } | null>(null)
  const [item, setItem] = useState(""), [amt, setAmt] = useState<number | null>(null), [method, setMethod] = useState<PayMethod>("cash"), [err, setErr] = useState("")
  const load = useCallback(() => customerStatement(c.key).then((s) => { setSt(s); const due = s.items.find((i) => (i.balance ?? 0) > 0); setItem(due?.id ?? ""); setAmt(due?.balance ?? null) }).catch(() => {}), [c.key])
  useEffect(() => { load() }, [load])
  const rows = useMemo(() => {
    let b = 0
    return (st?.rows ?? []).map((r) => {
      const debit = r.kind === "charge" ? r.amount : 0, credit = r.kind === "payment" ? r.amount : 0
      b += debit - credit
      return { at: r.at, text: r.kind === "charge" ? `کرایهٔ ${r.pieces ? fa(r.pieces) + " بسته" : "بار"} (\u2066${r.code}\u2069)${r.note ? " · " + r.note : ""}` : `پرداخت · ${METHOD[r.method ?? "cash"]} (\u2066${r.code}\u2069)${r.note ? " · " + r.note : ""}`, debit, credit, balance: b }
    })
  }, [st])
  const total = rows.reduce((a, r) => a + r.debit, 0), paid = rows.reduce((a, r) => a + r.credit, 0)
  const dues = (st?.items ?? []).filter((i) => (i.balance ?? 0) > 0)
  return (
    <div className="pn-page">
      <header className="pn-top"><button className="pn-btn gh sm" onClick={onBack}>›  بازگشت</button><span className="pn-av big">{c.name.charAt(0)}</span>
        <div><h1>{c.name}</h1><small><bdi dir="ltr">{c.phone ?? ""}</bdi> · {c.from_app ? "مشتری از اپلیکیشن (همین صورت‌حساب را در اپ می‌بیند)" : "مشتری دستی"} · {fa(c.trips)} سفر</small></div>
        <button className="pn-btn gh sm" onClick={() => printStatement(c.name, c.phone, rows, vessel)}>🖨 صورت‌حساب</button></header>
      <div className="pn-kp four">
        <div className="pn-card"><small>جمع کرایه‌ها</small><b>{fa(total)}</b><span>{fa(st?.items.length ?? 0)} بار</span></div>
        <div className="pn-card"><small>پرداخت‌شده</small><b className="pos">{fa(paid)}</b></div>
        <div className="pn-card hi"><small>بدهی فعلی</small><b className={total - paid > 0 ? "neg" : "mint"}>{total - paid > 0 ? fa(total - paid) : "تسویه ✓"}</b></div>
        <div className="pn-card"><small>بارها</small><b>{fa(st?.items.reduce((a, i) => a + (i.pieces ?? 0), 0) ?? 0)}</b><span>بسته</span></div>
      </div>
      {!!dues.length && (
        <div className="pn-card pn-form">
          <b>ثبت دریافتی</b>
          <select className="pn-inp" value={item} onChange={(e) => { setItem(e.target.value); setAmt(dues.find((i) => i.id === e.target.value)?.balance ?? null) }}>
            {dues.map((i) => <option key={i.id} value={i.id}>{"\u2066" + i.code + "\u2069"} · مانده {fa(i.balance)}</option>)}</select>
          <MoneyInput value={amt} onChange={setAmt} />
          <select className="pn-inp" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>{Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <button className="pn-btn ok" disabled={!amt || !item} onClick={async () => { setErr(""); try { await addPayment(item, amt!, method); load() } catch (e) { setErr(errText(e)) } }}>＋ ثبت دریافتی</button>
          {err && <p className="pn-err">{err}</p>}
        </div>
      )}
      <div className="pn-card pn-tablecard">
        <div className="pn-ch"><b>صورت‌حساب</b><small>تومان</small></div>
        <table className="pn-t big"><thead><tr><th>تاریخ</th><th>شرح</th><th>بدهکار</th><th>بستانکار</th><th>مانده</th></tr></thead>
          <tbody>{[...rows].reverse().map((r, k) => <tr key={k}><td>{dateFa(r.at)}</td><td>{r.text}</td><td className="neg">{r.debit ? fa(r.debit) : ""}</td><td className="pos">{r.credit ? fa(r.credit) : ""}</td><td><b>{r.balance > 0 ? fa(r.balance) : "۰ ✓"}</b></td></tr>)}</tbody></table>
        <div className="pn-inline" style={{ marginTop: 10 }}>{(st?.items ?? []).map((i) => <button key={i.id} className="pn-btn gh sm" onClick={() => onOpen(i.id)}><Code c={i.code} /> باز کردن</button>)}</div>
      </div>
    </div>
  )
}

/* ================= cash ================= */
function Cash() {
  const [c, setC] = useState<CashSummary | null>(null)
  useEffect(() => { cashSummary().then(setC).catch(() => {}) }, [])
  if (!c) return <div className="pn-center"><span className="pn-spin" /></div>
  const cash = c.in_cash - c.out_cash, bank = c.in_bank - c.out_bank
  const Box = ({ label, n, sub }: { label: string; n: number; sub?: ReactNode }) => <div className="pn-card"><small>{label}</small><b className={n < 0 ? "neg" : ""}>{fa(n)}</b><span>{sub}</span></div>
  return (
    <div className="pn-page">
      <header className="pn-top"><div><h1>صندوق</h1><small>موجودی = دریافتی‌ها منهای هزینه‌ها · تومان</small></div></header>
      <div className="pn-kp four">
        <Box label="نقد" n={cash} sub={`دریافت ${fa(c.in_cash)} · هزینه ${fa(c.out_cash)}`} />
        <Box label="حساب بانکی (کارت و حواله)" n={bank} sub={`دریافت ${fa(c.in_bank)} · هزینه ${fa(c.out_bank)}`} />
        <Box label="جمع موجودی" n={cash + bank} />
        <Box label="این ماه" n={c.month_in - c.month_out} sub={`ورودی ${fa(c.month_in)} · خروجی ${fa(c.month_out)}`} />
      </div>
      <div className="pn-card pn-tablecard">
        <div className="pn-ch"><b>گردش</b><small>آخرین ورودی‌ها و خروجی‌ها</small></div>
        <table className="pn-t big"><thead><tr><th>تاریخ</th><th>شرح</th><th>روش</th><th>ورودی</th><th>خروجی</th></tr></thead>
          <tbody>{c.moves.map((m, k) => <tr key={k}><td>{dateFa(m.on)}</td>
            <td>{m.dir === "in" ? <>دریافت از {m.who} <Code c={m.code ?? ""} /></> : <>{catLabel(m.who ?? "")}{m.code ? ` · سفر ${fa(Number(m.code))}` : ""}</>}{m.note ? ` · ${m.note}` : ""}</td>
            <td>{METHOD[m.method]}</td><td className="pos">{m.dir === "in" ? fa(m.amount) : ""}</td><td className="neg">{m.dir === "out" ? fa(m.amount) : ""}</td></tr>)}</tbody></table>
        {!c.moves.length && <p className="pn-empty">هنوز گردشی نیست.</p>}
      </div>
    </div>
  )
}
