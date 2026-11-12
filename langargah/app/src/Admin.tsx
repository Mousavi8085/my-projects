// Admin 2.7: glass dashboard (live numbers, charts, fleet map, events) + users and vessels management.
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react"
import { adminDeleteListing, adminDeleteUser, adminListings, adminOverview, adminResetPassword, adminSetActive, adminUsers, signOut } from "./api"

const FleetMap = lazy(() => import("./VesselMap").then((m) => ({ default: m.FleetMap })))

type Lang = "en" | "fa" | "ar"
const T = {
  fa: {
    title: "پنل مدیریت", hi: "سلام، مدیر لنگرگاه 👋", sub: "همه‌چیز به‌صورت زنده · هر ۳۰ ثانیه به‌روز می‌شود",
    overview: "داشبورد", users: "کاربران", listings: "لنج‌ها", refresh: "به‌روزرسانی", signOut: "خروج", viewAs: "داشبورد خودم",
    kUsers: "👥 کل کاربران", kVessels: "⛵ لنج‌های روشن", kDeals: "🤝 درخواست ثبت‌شده", kPieces: "📦 بسته در جریان", kMsgs: "💬 پیام امروز",
    today: "{n} امروز", week: "{p}٪ این هفته", live: "{n} موقعیت زنده", urgent: "{n} فوری", trips: "در {n} سفر فعال", vsY: "{p}٪ نسبت به دیروز",
    growth: "روند ۱۴ روز", sSign: "ثبت‌نام", sDeal: "درخواست", sMsg: "پیام", fleet: "نقشهٔ زندهٔ لنج‌ها", noFleet: "هیچ لنجی موقعیت نفرستاده.",
    events: "رویدادهای زنده", recent: "کاربران تازه", roles: "کاربران", owners: "لنج‌دار", traders: "تاجر", countries: "کشورها",
    todayBox: "امروز در یک نگاه", activeToday: "ورود امروز", viewsToday: "دیدن لنج‌ها", incomplete: "پروفایل ناقص", liveNow: "موقعیت زنده",
    evSignup: "ثبت‌نام: {w}", evDeal: "درخواست ثبت شد · {w} با {x}", evSail: "{w} حرکت کرد به {x}", evHanded: "بار {c} تحویل داده شد · {w}",
    owner: "لنج‌دار", trader: "تاجر", admin: "مدیر", active: "روشن", off: "خاموش", noListing: "بدون لنج", incompleteB: "ناقص",
    newPw: "رمز جدید", newPwTitle: "رمز موقت برای کاربر", makePw: "ساختن رمز موقت", close: "بستن", copyMsg: "کپی پیام برای واتس‌اپ", copied: "کپی شد",
    pwWarn: "رمز فعلی این کاربر عوض می‌شود و یک رمز موقت ۸ حرفی ساخته می‌شود. فقط وقتی این کار را بکنید که مطمئن هستید درخواست از خود صاحب حساب است.",
    pwDone: "رمز موقت ساخته شد. آن را فقط برای خود کاربر بفرستید:", pwFail: "انجام نشد. اینترنت را بررسی کنید یا بعداً امتحان کنید.",
    pwMsg: "رمز موقت حساب لنگرگاه شما:\nایمیل: {e}\nرمز: {p}\nبعد از ورود، از «پروفایل ← 🔑 تغییر رمز» رمز خودتان را بگذارید.",
    search: "جستجو: ایمیل، نام، شماره…", delete: "حذف", hide: "خاموش کن", show: "روشن کن",
    confirmUser: "این کاربر و همهٔ اطلاعاتش برای همیشه حذف شود؟", confirmListing: "این لنج برای همیشه حذف شود؟",
    joined: "عضویت", lastIn: "آخرین ورود", views: "بازدید", loading: "در حال بارگذاری…", err: "اطلاعات بارگذاری نشد. اینترنت را بررسی کنید.",
    empty: "هنوز چیزی ثبت نشده.", none: "—", ago: { now: "همین حالا", m: "{n} دقیقه پیش", h: "{n} ساعت پیش", d: "{n} روز پیش" },
  },
  en: {
    title: "Admin", hi: "Hello, admin 👋", sub: "Live · refreshes every 30 seconds",
    overview: "Dashboard", users: "Users", listings: "Vessels", refresh: "Refresh", signOut: "Sign out", viewAs: "My dashboard",
    kUsers: "👥 Users", kVessels: "⛵ Vessels on", kDeals: "🤝 Requests", kPieces: "📦 Pieces moving", kMsgs: "💬 Messages today",
    today: "{n} today", week: "{p}% this week", live: "{n} live", urgent: "{n} urgent", trips: "in {n} active trips", vsY: "{p}% vs yesterday",
    growth: "14-day trend", sSign: "Sign-ups", sDeal: "Requests", sMsg: "Messages", fleet: "Live fleet map", noFleet: "No vessel has sent a position.",
    events: "Live events", recent: "New users", roles: "Users", owners: "Owners", traders: "Traders", countries: "Countries",
    todayBox: "Today at a glance", activeToday: "Signed in today", viewsToday: "Vessel views", incomplete: "Incomplete profiles", liveNow: "Live positions",
    evSignup: "Sign-up: {w}", evDeal: "Request: {w} with {x}", evSail: "{w} sailed to {x}", evHanded: "Cargo {c} handed over · {w}",
    owner: "Owner", trader: "Trader", admin: "Admin", active: "On", off: "Off", noListing: "No vessel", incompleteB: "Incomplete",
    newPw: "New password", newPwTitle: "Temporary password", makePw: "Create temporary password", close: "Close", copyMsg: "Copy message for WhatsApp", copied: "Copied",
    pwWarn: "This user's current password will be replaced with an 8-character temporary password. Only do this when you're sure the request comes from the account owner.",
    pwDone: "Temporary password created. Send it only to the user:", pwFail: "Failed. Check your connection or try later.",
    pwMsg: "Your temporary Langargah password:\nEmail: {e}\nPassword: {p}\nAfter signing in, set your own password in Profile → 🔑 Change password.",
    search: "Search email, name, phone…", delete: "Delete", hide: "Turn off", show: "Turn on",
    confirmUser: "Delete this user and all of their data permanently?", confirmListing: "Delete this vessel permanently?",
    joined: "Joined", lastIn: "Last sign-in", views: "views", loading: "Loading…", err: "Could not load data. Check your connection.",
    empty: "Nothing here yet.", none: "—", ago: { now: "just now", m: "{n} min ago", h: "{n} h ago", d: "{n} d ago" },
  },
  ar: {
    title: "لوحة الإدارة", hi: "مرحباً أيها المدير 👋", sub: "مباشر · يتحدث كل ٣٠ ثانية",
    overview: "اللوحة", users: "المستخدمون", listings: "السفن", refresh: "تحديث", signOut: "خروج", viewAs: "لوحتي",
    kUsers: "👥 المستخدمون", kVessels: "⛵ سفن تعمل", kDeals: "🤝 طلبات مسجّلة", kPieces: "📦 طرود جارية", kMsgs: "💬 رسائل اليوم",
    today: "{n} اليوم", week: "{p}٪ هذا الأسبوع", live: "{n} مباشر", urgent: "{n} عاجل", trips: "في {n} رحلة", vsY: "{p}٪ مقارنة بأمس",
    growth: "اتجاه ١٤ يوماً", sSign: "تسجيل", sDeal: "طلبات", sMsg: "رسائل", fleet: "خريطة السفن المباشرة", noFleet: "لم ترسل أي سفينة موقعها.",
    events: "أحداث مباشرة", recent: "مستخدمون جدد", roles: "المستخدمون", owners: "ملاك", traders: "تجار", countries: "الدول",
    todayBox: "اليوم باختصار", activeToday: "دخول اليوم", viewsToday: "مشاهدات السفن", incomplete: "ملفات ناقصة", liveNow: "مواقع مباشرة",
    evSignup: "تسجيل: {w}", evDeal: "طلب: {w} مع {x}", evSail: "{w} أبحرت إلى {x}", evHanded: "سُلّمت الشحنة {c} · {w}",
    owner: "مالك", trader: "تاجر", admin: "مدير", active: "تعمل", off: "متوقفة", noListing: "بلا سفينة", incompleteB: "ناقص",
    newPw: "كلمة مرور جديدة", newPwTitle: "كلمة مرور مؤقتة", makePw: "إنشاء كلمة مرور مؤقتة", close: "إغلاق", copyMsg: "نسخ الرسالة لواتساب", copied: "تم النسخ",
    pwWarn: "ستُستبدل كلمة مرور هذا المستخدم بكلمة مؤقتة من ٨ أحرف. افعل ذلك فقط إذا كنت متأكدًا أن الطلب من صاحب الحساب.",
    pwDone: "تم إنشاء كلمة المرور المؤقتة. أرسلها للمستخدم فقط:", pwFail: "تعذّر التنفيذ. تحقق من الاتصال أو حاول لاحقًا.",
    pwMsg: "كلمة المرور المؤقتة لحسابك في لنگرگاه:\nالبريد: {e}\nكلمة المرور: {p}\nبعد الدخول غيّرها من «الملف الشخصي ← 🔑 تغيير كلمة المرور».",
    search: "ابحث بالبريد أو الاسم أو الرقم…", delete: "حذف", hide: "إيقاف", show: "تشغيل",
    confirmUser: "حذف هذا المستخدم وجميع بياناته نهائياً؟", confirmListing: "حذف هذه السفينة نهائياً؟",
    joined: "الانضمام", lastIn: "آخر دخول", views: "مشاهدة", loading: "جارٍ التحميل…", err: "تعذّر تحميل البيانات. تحقق من الاتصال.",
    empty: "لا يوجد شيء بعد.", none: "—", ago: { now: "الآن", m: "قبل {n} د", h: "قبل {n} س", d: "قبل {n} ي" },
  },
}
const f = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w)\}/g, (_, k) => String(v[k] ?? ""))
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : a ? 100 : 0)

function Spark({ data, color }: { data: number[]; color: string }) {
  const max = Math.max(1, ...data)
  const pts = data.map((d, i) => `${(i / Math.max(1, data.length - 1)) * 70},${24 - (d / max) * 20}`).join(" ")
  return <svg className="ad-spark" width="70" height="26" aria-hidden><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" /></svg>
}

type Series = { day: string; signups: number; deals: number; messages: number }
function Trend({ data, k, lang }: { data: Series[]; k: "signups" | "deals" | "messages"; lang: Lang }) {
  const W = 560, H = 200, n = data.length
  const vals = data.map((d) => d[k])
  const max = Math.max(1, ...vals)
  const x = (i: number) => 20 + (i / Math.max(1, n - 1)) * (W - 40)
  const y = (v: number) => H - 24 - (v / max) * (H - 60)
  const line = vals.map((v, i) => `${x(i)},${y(v)}`).join(" ")
  const fmt = (d: string) => new Date(d).toLocaleDateString(lang === "fa" ? "fa-IR" : lang === "ar" ? "ar" : "en-GB", { day: "numeric", month: "short" })
  const last = vals[n - 1] ?? 0
  return (
    <svg className="ad-trend" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ direction: "ltr" }}>
      <defs>
        <linearGradient id="adA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#43dcb2" stopOpacity=".45" /><stop offset="1" stopColor="#43dcb2" stopOpacity="0" /></linearGradient>
        <linearGradient id="adG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f0d896" /><stop offset="1" stopColor="#c9a24f" /></linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={W} y1={H - 24 - g * (H - 60)} y2={H - 24 - g * (H - 60)} stroke="rgba(255,255,255,.07)" />)}
      {vals.map((v, i) => (
        <rect key={i} x={x(i) - 11} y={y(v)} width="22" height={Math.max(2, H - 24 - y(v))} rx="6" fill={i === n - 1 ? "url(#adG)" : "rgba(255,255,255,.14)"} />
      ))}
      <path d={`M${x(0)},${H - 24} L${line.split(" ").join(" L")} L${x(n - 1)},${H - 24}Z`} fill="url(#adA)" />
      <polyline points={line} fill="none" stroke="#43dcb2" strokeWidth="3" strokeLinejoin="round" />
      <circle cx={x(n - 1)} cy={y(last)} r="6" fill="#43dcb2" stroke="#06191d" strokeWidth="3" />
      <g fontSize="10" fill="rgba(255,255,255,.5)" textAnchor="middle">
        {[0, Math.floor(n / 3), Math.floor((2 * n) / 3), n - 1].map((i) => data[i] && <text key={i} x={x(i)} y={H - 6}>{fmt(data[i].day)}</text>)}
        <text x={x(n - 1)} y={Math.max(12, y(last) - 12)} fill="#ffe2a0" fontWeight="900">{last}</text>
      </g>
    </svg>
  )
}

export default function Admin({ lang, role, onViewAs }: { lang: Lang; role: string | null; onViewAs: () => void }) {
  const t = T[lang]
  const [tab, setTab] = useState<"overview" | "users" | "listings">("overview")
  const [o, setO] = useState<any>(null)
  const [users, setUsers] = useState<any[]>([])
  const [listings, setListings] = useState<any[]>([])
  const [q, setQ] = useState("")
  const [series, setSeries] = useState<"signups" | "deals" | "messages">("signups")
  const [state, setState] = useState<"loading" | "ok" | "error">("loading")
  const nf = useCallback((n: number | null | undefined) => (n == null ? "—" : lang === "en" ? n.toLocaleString("en") : n.toLocaleString(lang === "fa" ? "fa-IR" : "ar")), [lang])
  const ago = (iso?: string | null) => {
    if (!iso) return ""
    const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
    return m < 1 ? t.ago.now : m < 60 ? f(t.ago.m, { n: nf(m) }) : m < 2880 ? f(t.ago.h, { n: nf(Math.round(m / 60)) }) : f(t.ago.d, { n: nf(Math.round(m / 1440)) })
  }
  const date = (d?: string | null) => (d ? new Date(d).toLocaleDateString(lang === "fa" ? "fa-IR" : lang === "ar" ? "ar" : "en-GB") : t.none)

  const loadOverview = useCallback(() => adminOverview().then((x) => { setO(x); setState("ok") }).catch((e) => { console.error(e); setState((s) => (s === "ok" ? s : "error")) }), [])
  async function loadLists() {
    try {
      const [u, l] = await Promise.all([adminUsers(), adminListings()])
      setUsers(u ?? []); setListings(l ?? [])
    } catch (e) { console.error(e) }
  }
  useEffect(() => {
    loadOverview(); loadLists()
    const i = setInterval(() => document.visibilityState === "visible" && loadOverview(), 30000)
    return () => clearInterval(i)
  }, [loadOverview])

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? users.filter((u) => [u.email, u.full_name, u.phone, u.vessel_name, u.company].some((x) => String(x ?? "").toLowerCase().includes(s))) : users
  }, [users, q])
  const [pwFor, setPwFor] = useState<any | null>(null)
  const [pwRes, setPwRes] = useState<{ password: string; email: string | null } | null>(null)
  const [pwBusy, setPwBusy] = useState(false), [pwErr, setPwErr] = useState(""), [copied, setCopied] = useState(false)
  const closePw = () => { setPwFor(null); setPwRes(null); setPwErr(""); setCopied(false) }
  const pwMsg = (r: { password: string; email: string | null }) => t.pwMsg.replace("{e}", r.email ?? pwFor?.email ?? "").replace("{p}", r.password)
  async function delUser(id: string) {
    if (!window.confirm(t.confirmUser)) return
    try { await adminDeleteUser(id); setUsers((x) => x.filter((u) => u.id !== id)); loadOverview() } catch (e) { console.error(e); alert(t.err) }
  }
  async function delListing(id: string) {
    if (!window.confirm(t.confirmListing)) return
    try { await adminDeleteListing(id); setListings((x) => x.filter((l) => l.id !== id)) } catch (e) { console.error(e); alert(t.err) }
  }
  async function toggle(l: any) {
    try { await adminSetActive(l.id, !l.active); setListings((x) => x.map((i) => (i.id === l.id ? { ...i, active: !l.active } : i))) } catch (e) { console.error(e); alert(t.err) }
  }

  const s: Series[] = o?.series ?? []
  const col = (k: keyof Series) => s.map((d) => Number(d[k]) || 0)
  const ev = (e: any) => {
    const code = e.code ? `\u2066${String(e.code).replace("-", "\u2011")}\u2069` : ""
    const v = { w: e.who ?? "—", x: e.extra ?? "", c: code }
    return e.kind === "signup" ? [ "👤", f(t.evSignup, v) + (e.extra ? ` (${e.extra === "owner" ? t.owner : t.trader})` : "") ]
      : e.kind === "deal" ? ["🤝", f(t.evDeal, v) + (code ? ` · ${code}` : "")]
      : e.kind === "sail" ? ["⚓", f(t.evSail, v)] : ["📦", f(t.evHanded, v)]
  }
  const ownersPct = o?.users ? Math.round((o.owners / o.users) * 100) : 0
  const vessels = useMemo(() => (o?.vessels ?? []).map((v: any) => ({ name: v.name, lat: v.lat, lon: v.lon, urgent: v.urgent, sub: `${v.position} ← ${v.destination}` })), [o?.vessels])
  const menu: [typeof tab, string, string][] = [["overview", "◫", t.overview], ["users", "👥", t.users], ["listings", "⛵", t.listings]]

  return (
    <div className="ad">
      <aside className="ad-side">
        <span className="ad-logo" />
        {menu.map(([k, ic, label]) => (
          <button key={k} type="button" className={tab === k ? "on" : ""} onClick={() => setTab(k)} title={label}><span>{ic}</span><small>{label}</small></button>
        ))}
        <span className="ad-sp" />
        <button type="button" onClick={() => { loadOverview(); loadLists() }} title={t.refresh}><span>⟳</span><small>{t.refresh}</small></button>
        {role && <button type="button" onClick={onViewAs} title={t.viewAs}><span>🏠</span><small>{t.viewAs}</small></button>}
        <button type="button" onClick={async () => { await signOut(); window.location.reload() }} title={t.signOut}><span>⎋</span><small>{t.signOut}</small></button>
      </aside>

      <main className="ad-main">
        <header className="ad-top">
          <div><h1>{tab === "overview" ? t.hi : tab === "users" ? t.users : t.listings}</h1><small>{tab === "overview" ? t.sub : t.title}</small></div>
          {tab !== "overview" && <input className="ad-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} />}
          {state === "ok" && <span className="ad-live"><i />LIVE</span>}
        </header>
        {state === "loading" && !o && <p className="ad-note">{t.loading}</p>}
        {state === "error" && !o && <p className="ad-note bad">{t.err}</p>}

        {o && tab === "overview" && (
          <>
            <div className="ad-kpis">
              <div className="ad-g ad-k"><small>{t.kUsers}</small><b>{nf(o.users)}</b>
                <span className="up">{f(t.today, { n: nf(o.signups_today) })} · {f(t.week, { p: nf(pct(o.signups_week, o.signups_prev_week)) })}</span><Spark data={col("signups")} color="#43dcb2" /></div>
              <div className="ad-g ad-k"><small>{t.kVessels}</small><b>{nf(o.listings_active)}</b>
                <span>{f(t.live, { n: nf(o.listings_live) })} · {f(t.urgent, { n: nf(o.listings_urgent) })}</span></div>
              <div className="ad-g ad-k"><small>{t.kDeals}</small><b>{nf(o.deals)}</b>
                <span className="up">{f(t.today, { n: nf(o.deals_today) })}</span><Spark data={col("deals")} color="#ffd77a" /></div>
              <div className="ad-g ad-k"><small>{t.kPieces}</small><b>{nf(o.pieces_moving)}</b>
                <span>{f(t.trips, { n: nf(o.trips_active) })}</span></div>
              <div className="ad-g ad-k"><small>{t.kMsgs}</small><b>{nf(o.messages_today)}</b>
                <span className={o.messages_today >= o.messages_yesterday ? "up" : "down"}>{o.messages_today >= o.messages_yesterday ? "▲" : "▼"} {f(t.vsY, { p: nf(Math.abs(pct(o.messages_today, o.messages_yesterday))) })}</span>
                <Spark data={col("messages")} color={o.messages_today >= o.messages_yesterday ? "#43dcb2" : "#ff9d92"} /></div>
            </div>
            <div className="ad-grid">
              <section className="ad-g ad-c ad-wide">
                <div className="ad-ch"><b>{t.growth}</b>
                  <span className="ad-seg">{(["signups", "deals", "messages"] as const).map((k) => (
                    <button key={k} type="button" className={series === k ? "on" : ""} onClick={() => setSeries(k)}>{k === "signups" ? t.sSign : k === "deals" ? t.sDeal : t.sMsg}</button>
                  ))}</span>
                </div>
                {s.length > 0 && <Trend data={s} k={series} lang={lang} />}
              </section>
              <section className="ad-g ad-c ad-map">
                <div className="ad-ch"><b>{t.fleet}</b><span>{nf(vessels.length)}</span></div>
                {vessels.length ? <Suspense fallback={<div className="fleet-map" />}><FleetMap vessels={vessels} /></Suspense> : <p className="ad-note">{t.noFleet}</p>}
              </section>
              <section className="ad-g ad-c">
                <div className="ad-ch"><b>{t.events}</b><span className="up">● LIVE</span></div>
                <div className="ad-feed">
                  {(o.events ?? []).map((e: any, i: number) => {
                    const [ic, txt] = ev(e)
                    return <div key={i}><span className="ad-ic">{ic}</span><span>{txt}<small>{ago(e.at)}</small></span></div>
                  })}
                </div>
              </section>
              <section className="ad-g ad-c">
                <div className="ad-ch"><b>{t.recent}</b><button type="button" className="ad-link" onClick={() => setTab("users")}>{t.users} ›</button></div>
                <div className="ad-table">
                  {(o.recent ?? []).map((u: any) => (
                    <div key={u.id}>
                      <span className="ad-av">{(u.full_name || u.email || "?").charAt(0)}</span>
                      <span className="ad-grow"><b>{u.full_name || u.email}</b><small>{u.role === "owner" ? t.owner : u.role === "trader" ? t.trader : "—"}{u.country ? ` · ${u.country}` : ""}</small></span>
                      <span className={`ad-pill ${!u.onboarded ? "warn" : u.listing_active ? "ok" : u.role === "owner" ? "gold" : "ok"}`}>
                        {!u.onboarded ? t.incompleteB : u.role === "owner" ? (u.listing_active ? t.active : u.listing_active === false ? t.off : t.noListing) : t.active}</span>
                      <small className="ad-when">{ago(u.created_at)}</small>
                    </div>
                  ))}
                </div>
              </section>
              <section className="ad-g ad-c">
                <div className="ad-ch"><b>{t.roles}</b><span>{t.countries}</span></div>
                <div className="ad-roles">
                  <svg width="96" height="96" viewBox="0 0 42 42" aria-hidden>
                    <circle cx="21" cy="21" r="15.9" fill="none" stroke="#43dcb2" strokeWidth="6" strokeDasharray={`${100 - ownersPct} ${ownersPct}`} strokeDashoffset="25" />
                    <circle cx="21" cy="21" r="15.9" fill="none" stroke="#f0d896" strokeWidth="6" strokeDasharray={`${ownersPct} ${100 - ownersPct}`} strokeDashoffset={25 - (100 - ownersPct)} />
                    <text x="21" y="23" textAnchor="middle" fill="#fff" fontSize="7" fontWeight="900">{nf(o.users)}</text>
                  </svg>
                  <div className="ad-bars">
                    {(o.countries ?? []).map((c: any) => (
                      <div key={c.name}><span>{c.name}</span><i style={{ width: `${(c.n / Math.max(1, o.countries[0].n)) * 100}%` }} /><b>{nf(c.n)}</b></div>
                    ))}
                  </div>
                </div>
                <small className="ad-legend"><i style={{ background: "#43dcb2" }} />{t.traders} {nf(o.traders)} &nbsp; <i style={{ background: "#f0d896" }} />{t.owners} {nf(o.owners)}</small>
              </section>
              <section className="ad-g ad-c">
                <div className="ad-ch"><b>{t.todayBox}</b></div>
                <div className="ad-health">
                  <div><span>{t.activeToday}</span><b>{nf(o.active_today)}</b></div>
                  <div><span>{t.viewsToday}</span><b>{nf(o.views_today)}</b></div>
                  <div><span>{t.liveNow}</span><b className="up">{nf(o.listings_live)}</b></div>
                  <div><span>{t.incomplete}</span><b className={o.incomplete ? "down" : ""}>{nf(o.incomplete)}</b></div>
                </div>
              </section>
            </div>
          </>
        )}

        {tab === "users" && (
          <div className="ad-list">
            {filtered.length === 0 && <p className="ad-note">{t.empty}</p>}
            {filtered.map((u) => (
              <div key={u.id} className="ad-g ad-row">
                <span className="ad-av">{(u.full_name || u.email || "?").charAt(0)}</span>
                <div className="ad-grow">
                  <b>{u.full_name || "—"} <span className={`ad-pill ${u.is_admin ? "gold" : "ok"}`}>{u.is_admin ? t.admin : u.role === "owner" ? t.owner : t.trader}</span>
                    {!u.onboarded && <span className="ad-pill warn">{t.incompleteB}</span>}</b>
                  <small dir="ltr">{u.email}</small>
                  <small>{[u.phone, u.country, u.vessel_name, u.company, u.work_field].filter(Boolean).join(" · ")}</small>
                  <small>{t.joined}: {date(u.created_at)} · {t.lastIn}: {date(u.last_sign_in_at)}</small>
                </div>
                {!u.is_admin && <button type="button" className="ad-pw" onClick={() => setPwFor(u)}>🔑 {t.newPw}</button>}
                {!u.is_admin && <button type="button" className="ad-del" onClick={() => delUser(u.id)}>{t.delete}</button>}
              </div>
            ))}
          </div>
        )}

        {pwFor && (
          <div className="ad-modal" onClick={(e) => e.target === e.currentTarget && closePw()}>
            <div className="ad-g ad-modal-card">
              <h3>🔑 {t.newPwTitle}</h3>
              <p><b>{pwFor.full_name || "—"}</b> · <bdi dir="ltr">{pwFor.email}</bdi></p>
              {pwRes ? <>
                <p>{t.pwDone}</p>
                <div className="ad-pwbox" dir="ltr">{pwRes.password}</div>
                <textarea className="ad-pwmsg" readOnly value={pwMsg(pwRes)} rows={4} />
                <div className="ad-modal-row">
                  <button type="button" className="ad-btn gold" onClick={() => { navigator.clipboard?.writeText(pwMsg(pwRes)).then(() => setCopied(true)).catch(() => {}) }}>{copied ? "✓ " + t.copied : "📋 " + t.copyMsg}</button>
                  <button type="button" className="ad-btn" onClick={closePw}>{t.close}</button>
                </div>
              </> : <>
                <p>{t.pwWarn}</p>
                {pwErr && <p className="ad-err">{pwErr}</p>}
                <div className="ad-modal-row">
                  <button type="button" className="ad-btn gold" disabled={pwBusy} onClick={async () => {
                    setPwBusy(true); setPwErr("")
                    try { setPwRes(await adminResetPassword(pwFor.id)) } catch (e) { console.error(e); setPwErr(t.pwFail) }
                    setPwBusy(false)
                  }}>{pwBusy ? "…" : t.makePw}</button>
                  <button type="button" className="ad-btn" onClick={closePw}>{t.close}</button>
                </div>
              </>}
            </div>
          </div>
        )}

        {tab === "listings" && (
          <div className="ad-list">
            {listings.length === 0 && <p className="ad-note">{t.empty}</p>}
            {listings.filter((l) => !q.trim() || [l.vessel_name, l.owner_email, l.owner_name].some((x) => String(x ?? "").toLowerCase().includes(q.trim().toLowerCase()))).map((l) => (
              <div key={l.id} className="ad-g ad-row">
                <span className="ad-av">⛵</span>
                <div className="ad-grow">
                  <b>{l.vessel_name} <span className={`ad-pill ${l.active ? "ok" : "warn"}`}>{l.active ? t.active : t.off}</span>{l.urgent && <span className="ad-pill gold">⚡</span>}{l.share_location && <span className="ad-pill ok">📍 {ago(l.loc_at)}</span>}</b>
                  <small>{l.position} ← {l.destination}</small>
                  <small dir="ltr">{l.owner_email}</small>
                </div>
                <div className="ad-acts">
                  <button type="button" onClick={() => toggle(l)}>{l.active ? t.hide : t.show}</button>
                  <button type="button" className="ad-del" onClick={() => delListing(l.id)}>{t.delete}</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
