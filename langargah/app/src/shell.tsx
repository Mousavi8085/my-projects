// 2.7 app shell: floating glass nav, owner/trader home dashboards, owner requests, trader archive, profile.
import { ChangePasswordSheet, pwText } from "./password"
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import {
  dealAgree, dealDecline, myAccounts, myCargo, myCargoArchive, ownerOverview, ownerRequests, supabase, traderOverview,
  type ArchiveRow, type Cargo, type MyAccount, type Msg, type OwnerOverview, type OwnerRequest, type Profile, type TraderOverview,
} from "./api"
import { sysLine } from "./deal"

const MiniMap = lazy(() => import("./VesselMap").then((m) => ({ default: m.MiniMap })))
export type Lang = "en" | "fa" | "ar"

const T = {
  fa: {
    acc: "حساب من", accSub: "کرایه‌ها و پرداخت‌های شما به تومان (به‌روز با دفتر لنج‌دار)", accTotal: "جمع کرایه", accPaid: "پرداخت‌شده", accDue: "بدهی", accClear: "تسویه ✓", accEmpty: "هنوز حسابی با لنجی ندارید.", accCharge: "کرایهٔ بار {c}", accPay: "پرداخت · {m}", toman: "تومان", meth: { cash: "نقد", card: "کارت‌به‌کارت", transfer: "حواله", other: "سایر" },
    panelRow: "پنل تحویل و حساب‌ها",
    home: "خانه", ledger: "دفتر بار", ready: "آمادگی بارگیری", requests: "درخواست‌ها", profile: "پروفایل",
    cargo: "بارهای من", find: "پیدا کردن لنج", messages: "پیام‌ها",
    hello: "سلام، {n}", captain: "ناخدا", on: "روشن · آمادهٔ بارگیری", off: "خاموش", sailing: "در راه ⚓", arrived: "رسیده · در حال تحویل",
    turnOn: "برای روشن کردن، دکمهٔ وسط را بزن", noVessel: "هنوز لنج ثبت نکرده‌ای", noVesselHint: "دکمهٔ طلایی وسط را بزن و اطلاعات لنج را وارد کن.",
    lastPos: "آخرین موقعیت", share: "موقعیت زنده", shareOn: "روشن", shareOff: "خاموش", trip: "سفر {n}",
    views: "👁 لنج را دیدند (امروز)", viewsUp: "▲ {n} بیشتر از دیروز", viewsDown: "▼ {n} کمتر از دیروز", viewsSame: "مثل دیروز",
    unread: "💬 پیام خوانده‌نشده", unreadFrom: "از {n} گفتگو", noUnread: "همه خوانده شده",
    reqs: "🤝 درخواست‌ها", reqsSub: "ثبت‌شده در این سفر", waiting: "{n} منتظر تأیید شما",
    unpaid: "💰 کرایهٔ مانده", unpaidNone: "همه تسویه شده", items: "محموله", pieces: "بسته",
    stReq: "درخواست‌ها", stLoad: "بارگیری", stWay: "در راه", stHand: "تحویل",
    lgStore: "در انبار", lgWait: "منتظر بار", lgDone: "تحویل‌شده", lgDue: "کرایهٔ مانده",
    history: "بسته‌های هر سفر", historySub: "{n} سفر اخیر", events: "رویدادهای اخیر", noEvents: "هنوز رویدادی نیست.",
    openMsgs: "پیام‌ها", nav: "🧭 ناوبری", all: "همه", mine: "منتظر من", conf: "ثبت‌شده", talk: "در حال گفتگو", no: "توافق نشد",
    waitYou: "منتظر شما", waitOther: "منتظر تاجر", registered: "ثبت شد", declined: "توافق نشد", cancelled: "لغو شد", talking: "گفتگو",
    agree: "✓ توافق کردیم", decline: "✕ توافق نشد", emptyReq: "هنوز تاجری پیام نداده است.", code: "کد", due: "کرایه مانده", store: "در انبار",
    lang: "زبان", notif: "اعلان‌ها", notifOn: "روشن", privacy: "حریم خصوصی", support: "پشتیبانی لنگرگاه", vesselInfo: "اطلاعات لنج",
    navRow: "ناوبری و نقشهٔ آفلاین", archive: "بایگانی سفرها", logout: "خروج از حساب", logoutOwner: "با خروج، لنج شما خاموش می‌شود.",
    owner: "لنج‌دار", trader: "تاجر", live: "در جریان", liveCargo: "📦 بار در جریان", vessels: "⛵ لنج آمادهٔ بارگیری", vesselsToday: "{n} لنج امروز به‌روز شد",
    archived: "🗄 سفرهای تحویل‌شده", inArchive: "در بایگانی", noLive: "بار در جریانی نداری", noLiveHint: "لنج پیدا کن، در گفتگو توافق کن، و بارت اینجا دنبال می‌شود.",
    findBtn: "🔍 پیدا کردن لنج", yourCargo: "بار شما با {n}", codeL: "کد بار", piecesL: "بسته", stateL: "وضعیت",
    chOpen: "ثبت شد", chSail: "در راه", chArr: "آمادهٔ تحویل", chPart: "تحویل بخشی", emptyArch: "هنوز پرونده‌ای بسته نشده.",
    of: "{a} از {b} بسته", by: "تحویل‌گیرنده: {n}", ago: { now: "همین حالا", m: "{n} دقیقه پیش", h: "{n} ساعت پیش", d: "{n} روز پیش" },
    failed: "انجام نشد. اینترنت را بررسی کنید.",
  },
  en: {
    acc: "My account", accSub: "Your freight and payments in toman (kept in sync with the vessel's ledger)", accTotal: "Total freight", accPaid: "Paid", accDue: "Due", accClear: "Settled ✓", accEmpty: "No account with any vessel yet.", accCharge: "Freight for {c}", accPay: "Payment · {m}", toman: "toman", meth: { cash: "Cash", card: "Card transfer", transfer: "Bank transfer", other: "Other" },
    panelRow: "Delivery & accounts panel",
    home: "Home", ledger: "Ledger", ready: "Ready to load", requests: "Requests", profile: "Profile",
    cargo: "My cargo", find: "Find a vessel", messages: "Messages",
    hello: "Hello, {n}", captain: "Captain", on: "On · ready to load", off: "Off", sailing: "On the way ⚓", arrived: "Arrived · handing over",
    turnOn: "Tap the middle button to turn on", noVessel: "No vessel yet", noVesselHint: "Tap the gold middle button and enter your vessel.",
    lastPos: "Last position", share: "Live position", shareOn: "On", shareOff: "Off", trip: "Trip {n}",
    views: "👁 Saw your vessel (today)", viewsUp: "▲ {n} more than yesterday", viewsDown: "▼ {n} fewer than yesterday", viewsSame: "Same as yesterday",
    unread: "💬 Unread messages", unreadFrom: "from {n} chats", noUnread: "All read",
    reqs: "🤝 Requests", reqsSub: "registered this trip", waiting: "{n} waiting for you",
    unpaid: "💰 Freight due", unpaidNone: "All paid", items: "consignments", pieces: "pieces",
    stReq: "Requests", stLoad: "Loading", stWay: "On the way", stHand: "Delivery",
    lgStore: "In store", lgWait: "Expected", lgDone: "Delivered", lgDue: "Freight due",
    history: "Pieces per trip", historySub: "last {n} trips", events: "Recent events", noEvents: "No events yet.",
    openMsgs: "Messages", nav: "🧭 Navigation", all: "All", mine: "Waiting for me", conf: "Registered", talk: "Talking", no: "No deal",
    waitYou: "Waiting for you", waitOther: "Waiting for trader", registered: "Registered", declined: "No deal", cancelled: "Cancelled", talking: "Chat",
    agree: "✓ We agreed", decline: "✕ No deal", emptyReq: "No trader has messaged yet.", code: "Code", due: "freight due", store: "in store",
    lang: "Language", notif: "Notifications", notifOn: "On", privacy: "Privacy", support: "Langargah support", vesselInfo: "Vessel details",
    navRow: "Navigation and offline maps", archive: "Trip archive", logout: "Log out", logoutOwner: "Logging out turns your vessel off.",
    owner: "Vessel owner", trader: "Trader", live: "Live", liveCargo: "📦 Cargo in progress", vessels: "⛵ Vessels ready to load", vesselsToday: "{n} updated today",
    archived: "🗄 Delivered trips", inArchive: "in the archive", noLive: "No cargo in progress", noLiveHint: "Find a vessel, agree in chat, and follow your cargo here.",
    findBtn: "🔍 Find a vessel", yourCargo: "Your cargo with {n}", codeL: "Cargo code", piecesL: "pieces", stateL: "Status",
    chOpen: "Registered", chSail: "On the way", chArr: "Ready for pickup", chPart: "Partly handed", emptyArch: "No closed files yet.",
    of: "{a} of {b} pieces", by: "Received by: {n}", ago: { now: "just now", m: "{n} min ago", h: "{n} h ago", d: "{n} d ago" },
    failed: "That did not work. Check your connection.",
  },
  ar: {
    acc: "حسابي", accSub: "أجورك ومدفوعاتك بالتومان (متزامنة مع دفتر السفينة)", accTotal: "مجموع الأجور", accPaid: "المدفوع", accDue: "المتبقي", accClear: "مسدّد ✓", accEmpty: "لا يوجد حساب مع أي سفينة بعد.", accCharge: "أجرة الشحنة {c}", accPay: "دفعة · {m}", toman: "تومان", meth: { cash: "نقداً", card: "تحويل بطاقة", transfer: "حوالة", other: "أخرى" },
    panelRow: "لوحة التسليم والحسابات",
    home: "الرئيسية", ledger: "الدفتر", ready: "جاهز للتحميل", requests: "الطلبات", profile: "الملف",
    cargo: "شحناتي", find: "ابحث عن سفينة", messages: "الرسائل",
    hello: "مرحباً، {n}", captain: "القبطان", on: "تعمل · جاهزة للتحميل", off: "متوقفة", sailing: "في الطريق ⚓", arrived: "وصلت · قيد التسليم",
    turnOn: "اضغط الزر الأوسط للتشغيل", noVessel: "لم تسجّل سفينة بعد", noVesselHint: "اضغط الزر الذهبي في الوسط وأدخل بيانات السفينة.",
    lastPos: "آخر موقع", share: "الموقع المباشر", shareOn: "يعمل", shareOff: "متوقف", trip: "الرحلة {n}",
    views: "👁 شاهدوا سفينتك (اليوم)", viewsUp: "▲ {n} أكثر من أمس", viewsDown: "▼ {n} أقل من أمس", viewsSame: "مثل أمس",
    unread: "💬 رسائل غير مقروءة", unreadFrom: "من {n} محادثات", noUnread: "كلها مقروءة",
    reqs: "🤝 الطلبات", reqsSub: "مسجّلة في هذه الرحلة", waiting: "{n} بانتظار تأكيدك",
    unpaid: "💰 أجرة متبقية", unpaidNone: "كلها مدفوعة", items: "شحنة", pieces: "طرد",
    stReq: "الطلبات", stLoad: "التحميل", stWay: "في الطريق", stHand: "التسليم",
    lgStore: "في المخزن", lgWait: "منتظرة", lgDone: "مسلّمة", lgDue: "أجرة متبقية",
    history: "الطرود في كل رحلة", historySub: "آخر {n} رحلات", events: "أحداث أخيرة", noEvents: "لا أحداث بعد.",
    openMsgs: "الرسائل", nav: "🧭 الملاحة", all: "الكل", mine: "بانتظاري", conf: "مسجّلة", talk: "محادثة", no: "لم نتفق",
    waitYou: "بانتظارك", waitOther: "بانتظار التاجر", registered: "مسجّل", declined: "لم نتفق", cancelled: "أُلغي", talking: "محادثة",
    agree: "✓ اتفقنا", decline: "✕ لم نتفق", emptyReq: "لم يراسلك أي تاجر بعد.", code: "رمز", due: "أجرة متبقية", store: "في المخزن",
    lang: "اللغة", notif: "الإشعارات", notifOn: "تعمل", privacy: "الخصوصية", support: "دعم لنگرگاه", vesselInfo: "بيانات السفينة",
    navRow: "الملاحة والخرائط دون اتصال", archive: "أرشيف الرحلات", logout: "تسجيل الخروج", logoutOwner: "عند الخروج تتوقف سفينتك.",
    owner: "مالك سفينة", trader: "تاجر", live: "جارية", liveCargo: "📦 شحنات جارية", vessels: "⛵ سفن جاهزة للتحميل", vesselsToday: "{n} حُدّثت اليوم",
    archived: "🗄 رحلات مسلّمة", inArchive: "في الأرشيف", noLive: "لا شحنات جارية", noLiveHint: "ابحث عن سفينة واتفق في المحادثة وتابع شحنتك هنا.",
    findBtn: "🔍 ابحث عن سفينة", yourCargo: "شحنتك مع {n}", codeL: "رمز الشحنة", piecesL: "طرد", stateL: "الحالة",
    chOpen: "مسجّلة", chSail: "في الطريق", chArr: "جاهزة للاستلام", chPart: "سُلّم جزء", emptyArch: "لا ملفات مغلقة بعد.",
    of: "{a} من {b} طرد", by: "المستلم: {n}", ago: { now: "الآن", m: "قبل {n} د", h: "قبل {n} س", d: "قبل {n} ي" },
    failed: "لم يتم ذلك. تحقق من الاتصال.",
  },
}
export const shellText = (l: Lang) => T[l]
const f = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w)\}/g, (_, k) => String(v[k] ?? ""))
const num = (n: number | null | undefined, l: Lang) => (n == null ? "—" : l === "en" ? String(n) : n.toLocaleString(l === "fa" ? "fa-IR" : "ar"))
function ago(iso: string | null | undefined, l: Lang) {
  if (!iso) return ""
  const t = T[l].ago
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 1) return t.now
  if (m < 60) return f(t.m, { n: num(m, l) })
  const h = Math.round(m / 60)
  return h < 48 ? f(t.h, { n: num(h, l) }) : f(t.d, { n: num(Math.round(h / 24), l) })
}
const today = (l: Lang) => new Date().toLocaleDateString(l === "fa" ? "fa-IR" : l === "ar" ? "ar" : "en-GB", { weekday: "long", day: "numeric", month: "long" })
const initial = (s?: string | null) => (s ?? "").trim().replace(/^(ناخدا|حاج)\s+/, "").charAt(0) || "؟"
const Code = ({ c }: { c: string }) => <bdi dir="ltr" className="sh-code">{c}</bdi>

/** Reload on a timer and when the app comes back to the foreground. */
function usePoll<T>(fn: () => Promise<T>, ms = 60000): [T | null, () => void] {
  const [v, setV] = useState<T | null>(null)
  const load = useCallback(() => { fn().then(setV).catch(() => {}) }, [fn])
  useEffect(() => {
    load()
    const i = setInterval(() => document.visibilityState === "visible" && load(), ms)
    const vis = () => document.visibilityState === "visible" && load()
    document.addEventListener("visibilitychange", vis)
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", vis) }
  }, [load, ms])
  return [v, load]
}

/* ---------------- icons ---------------- */
const I = {
  home: (on: boolean) => on
    ? <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.2 3 10.4V20a1 1 0 0 0 1 1h5.5v-6h5v6H20a1 1 0 0 0 1-1v-9.6z" /></svg>
    : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 3.2 3 10.4V20a1 1 0 0 0 1 1h5.5v-6h5v6H20a1 1 0 0 0 1-1v-9.6z" /></svg>,
  ledger: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6" /></svg>,
  anchor: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5" r="2" /><path d="M12 7v13M8 11h8M5 14a7 7 0 0 0 14 0" /></svg>,
  deal: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12l4-4 5 3 4-3 5 4M7 8v7l5 4 5-4V8" /></svg>,
  box: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" /><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" /></svg>,
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>,
  msg: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5.5h16v10H9l-5 4z" /><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" strokeWidth="2.6" /></svg>,
}

/* ---------------- floating glass nav ---------------- */
export type NavItem = { key: string; label: string; icon: ReactNode | ((on: boolean) => ReactNode); badge?: number; center?: boolean; lit?: boolean }
export function PillNav({ items, active, onSelect, lang }: { items: NavItem[]; active: string; onSelect: (k: string) => void; lang: Lang }) {
  return (
    <nav className="sh-nav" aria-label="menu">
      {items.map((it) => {
        const on = active === it.key
        const icon = typeof it.icon === "function" ? it.icon(on) : it.icon
        return (
          <button key={it.key} type="button" className={`${it.center ? "mid" : ""} ${on ? "on" : ""} ${it.center && it.lit ? "lit" : ""}`}
            onClick={() => onSelect(it.key)} aria-label={it.label} aria-current={on ? "page" : undefined}>
            {icon}
            {!!it.badge && <b className="sh-badge">{num(it.badge, lang)}</b>}
            <span className={it.center ? "sh-mlab" : ""}>{it.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
export const navIcons = I

/* ---------------- owner home ---------------- */
export function OwnerHome({ lang, profile, unread, onTab, onChat, onMap }: {
  lang: Lang; profile: Profile | null; unread: number; onTab: (k: string) => void; onChat: (conv?: string) => void; onMap: () => void
}) {
  const t = T[lang]
  const fn = useCallback(() => ownerOverview(), [])
  const [o] = usePoll<OwnerOverview>(fn)
  const l = o?.listing
  const tr = o?.trip
  const name = profile?.fullName || t.captain
  const dv = (o?.views_today ?? 0) - (o?.views_yesterday ?? 0)
  const status = !l ? t.noVessel : tr?.status === "sailing" ? t.sailing : tr?.status === "delivered" && tr.items > tr.delivered ? t.arrived : l.active ? t.on : t.off
  const lit = !!l?.active
  const max = Math.max(1, ...(o?.history ?? []).map((h) => h.pieces))
  const parts = tr ? [
    [tr.received, "#f0d896", t.lgStore], [tr.reserved, "#8fa3a0", t.lgWait], [tr.delivered, "#43dcb2", t.lgDone],
  ] as [number, string, string][] : []
  const total = Math.max(1, tr?.items ?? 0)
  let off = 25
  const step = tr ? (tr.status === "open" ? (tr.items ? 1 : 0) : tr.status === "sailing" ? 2 : 3) : -1
  return (
    <div className="sh-page">
      <header className="sh-hello">
        <span className="sh-av">{initial(name)}</span>
        <div className="sh-grow"><b>{f(t.hello, { n: name })}</b><small>{today(lang)}</small></div>
        <button type="button" className="sh-round" onClick={() => onChat()} aria-label={t.openMsgs}>
          {I.msg}{unread > 0 && <b className="sh-badge">{num(unread, lang)}</b>}
        </button>
      </header>

      <section className={`sh-card sh-hero ${lit ? "lit" : ""}`}>
        <div className="sh-row">
          <span className="sh-thumb" style={l?.photo ? { backgroundImage: `url(${l.photo})` } : undefined} />
          <div className="sh-grow">
            <b className="sh-big">{l?.vessel || t.noVessel}</b>
            <small>{l ? `${l.position} ← ${l.destination}` : t.noVesselHint}</small>
            <span className={`sh-live ${lit ? "" : "off"}`}><i />{status}</span>
          </div>
        </div>
        {l?.lat != null && l?.lon != null && (
          <button type="button" className="sh-map" onClick={onMap} aria-label={t.nav}>
            <Suspense fallback={<span className="vmap-mini" />}><MiniMap lat={l.lat} lon={l.lon} /></Suspense>
            <span className="sh-map-tag">{t.nav}</span>
          </button>
        )}
        {l && (
          <div className="sh-meta">
            <div><b>{l.loc_at ? ago(l.loc_at, lang) : "—"}</b><span>{t.lastPos}</span></div>
            <div><b>{l.share ? t.shareOn : t.shareOff}</b><span>{t.share}</span></div>
            <div><b>{tr ? f(t.trip, { n: num(tr.seq, lang) }) : "—"}</b><span>{tr ? `${num(tr.items, lang)} ${t.items}` : ""}</span></div>
          </div>
        )}
        {!lit && l && <button type="button" className="sh-hint" onClick={() => onTab("ready")}>⚓ {t.turnOn}</button>}
      </section>

      <div className="sh-kpis">
        <button type="button" className="sh-card sh-kpi" onClick={() => onTab("ready")}>
          <small>{t.views}</small><b>{num(o?.views_today ?? 0, lang)}</b>
          <span className={dv > 0 ? "up" : dv < 0 ? "down" : ""}>{dv > 0 ? f(t.viewsUp, { n: num(dv, lang) }) : dv < 0 ? f(t.viewsDown, { n: num(-dv, lang) }) : t.viewsSame}</span>
        </button>
        <button type="button" className="sh-card sh-kpi" onClick={() => onChat()}>
          <small>{t.unread}</small><b className={o?.unread ? "gold" : ""}>{num(o?.unread ?? unread, lang)}</b>
          <span>{o?.unread ? f(t.unreadFrom, { n: num(o.unread_from, lang) }) : t.noUnread}</span>
        </button>
        <button type="button" className="sh-card sh-kpi" onClick={() => onTab("requests")}>
          <small>{t.reqs}</small><b>{num(o?.requests ?? 0, lang)}</b>
          <span className={o?.waiting_me ? "gold" : ""}>{o?.waiting_me ? f(t.waiting, { n: num(o.waiting_me, lang) }) : t.reqsSub}</span>
        </button>
        <button type="button" className="sh-card sh-kpi" onClick={() => onTab("ledger")}>
          <small>{t.unpaid}</small><b className={o?.unpaid ? "red" : ""}>{num(o?.unpaid ?? 0, lang)}</b>
          <span>{o?.unpaid ? (o.unpaid_text ?? `${num(o.unpaid, lang)} ${t.items}`) : t.unpaidNone}</span>
        </button>
      </div>

      {tr && (
        <section className="sh-card sh-panel">
          <div className="sh-ph"><b>{f(t.trip, { n: num(tr.seq, lang) })}</b><span>{ago(tr.started_at ?? tr.created_at, lang)}</span></div>
          <div className="sh-steps">
            {[t.stReq, t.stLoad, t.stWay, t.stHand].map((s, i) => <span key={s} className={i < step ? "ok" : i === step ? "now" : ""}>{i < step ? "✓ " : ""}{s}</span>)}
          </div>
          <button type="button" className="sh-row sh-donut-row" onClick={() => onTab("ledger")}>
            <svg width="104" height="104" viewBox="0 0 42 42" aria-hidden>
              <circle cx="21" cy="21" r="15.9" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="6" />
              {parts.map(([n, c]) => {
                const pct = (n / total) * 100
                const el = n ? <circle key={c} cx="21" cy="21" r="15.9" fill="none" stroke={c} strokeWidth="6" strokeDasharray={`${pct} ${100 - pct}`} strokeDashoffset={off} /> : null
                off -= pct
                return el
              })}
              <text x="21" y="21" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="900">{num(tr.pieces, lang)}</text>
              <text x="21" y="27" textAnchor="middle" fill="#cfe" fontSize="4">{t.pieces}</text>
            </svg>
            <span className="sh-legend">
              {parts.map(([n, c, label]) => <span key={label}><i style={{ background: c }} />{label} · {num(n, lang)}</span>)}
              {tr.unpaid > 0 && <span className="red"><i style={{ background: "#ff8a7e" }} />{t.lgDue} · {num(tr.unpaid, lang)}</span>}
            </span>
          </button>
        </section>
      )}

      {(o?.history?.length ?? 0) > 1 && (
        <section className="sh-card sh-panel">
          <div className="sh-ph"><b>{t.history}</b><span>{f(t.historySub, { n: num(o!.history.length, lang) })}</span></div>
          <div className="sh-bars">
            {o!.history.map((h, i) => (
              <div key={h.seq} className={i === o!.history.length - 1 ? "cur" : ""}>
                <small>{num(h.pieces, lang)}</small>
                <i style={{ height: `${Math.max(6, (h.pieces / max) * 100)}%` }} />
                <span>{num(h.seq, lang)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="sh-card sh-panel">
        <div className="sh-ph"><b>{t.events}</b></div>
        {!o?.events?.length ? <p className="sh-empty">{t.noEvents}</p> : (
          <div className="sh-feed">
            {o.events.map((e, i) => (
              <button type="button" key={i} onClick={() => onChat(e.conv)}>
                <span className="sh-ic">{e.kind === "sys_confirmed" ? "🤝" : e.kind === "sys_handed" ? "✓" : e.kind === "sys_received" ? "📦" : "✕"}</span>
                <span className="sh-grow">
                  {e.who && <b>{e.who}: </b>}{sysLine(lang, { kind: e.kind, body: e.body } as Msg, false, e.who ?? "")}
                  <small>{ago(e.at, lang)}</small>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

/* ---------------- owner requests ---------------- */
type RF = "all" | "mine" | "conf" | "talk" | "no"
export function RequestsTab({ lang, onChat }: { lang: Lang; onChat: (conv: string) => void }) {
  const t = T[lang]
  const fn = useCallback(() => ownerRequests(), [])
  const [rows, reload] = usePoll<OwnerRequest[]>(fn, 30000)
  const [tab, setTab] = useState<RF>("all")
  const [busy, setBusy] = useState("")
  const [err, setErr] = useState("")
  const kind = (r: OwnerRequest): RF =>
    r.status === "pending" && r.trader_ok && !r.owner_ok ? "mine" : r.status === "confirmed" ? "conf" : r.status === "declined" || r.status === "cancelled" ? "no" : "talk"
  const list = rows ?? []
  const n = useMemo(() => {
    const c: Record<RF, number> = { all: list.length, mine: 0, conf: 0, talk: 0, no: 0 }
    list.forEach((r) => c[kind(r)]++)
    return c
  }, [list])
  async function act(conv: string, fnc: (c: string) => Promise<unknown>) {
    setBusy(conv); setErr("")
    try { await fnc(conv); reload() } catch (e) { console.error(e); setErr(t.failed) } finally { setBusy("") }
  }
  const shown = list.filter((r) => tab === "all" || kind(r) === tab)
  return (
    <div className="sh-page">
      <header className="sh-title"><h1>{t.requests}</h1><small>{num(n.conf, lang)} {t.conf} · {num(n.mine, lang)} {t.mine}</small></header>
      <div className="sh-tabs">
        {(["all", "mine", "conf", "talk", "no"] as RF[]).filter((k) => k === "all" || n[k] > 0).map((k) => (
          <button key={k} type="button" className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{t[k]} {num(n[k], lang)}</button>
        ))}
      </div>
      {err && <p className="dl-err">{err}</p>}
      {rows === null ? <div className="lg-loading"><span className="spin" /></div> : !shown.length ? <p className="sh-empty">{t.emptyReq}</p> : shown.map((r) => {
        const k = kind(r)
        const who = r.name || r.company || "—"
        return (
          <div key={r.conversation_id} className={`sh-card sh-req ${k === "mine" ? "hot" : ""} ${k === "no" ? "dim" : ""}`}>
            <button type="button" className="sh-row" onClick={() => onChat(r.conversation_id)}>
              <span className="sh-av">{initial(who)}</span>
              <span className="sh-grow">
                <b>{who}{r.unread > 0 && <em className="sh-badge inline">{num(r.unread, lang)}</em>}</b>
                <small>
                  {r.code ? <>{t.code} <Code c={r.code} />{r.pieces != null ? ` · ${num(r.pieces, lang)} ${t.pieces}` : ""}{r.unpaid ? ` · ${t.due}` : ""}</>
                    : r.last_body ? `«${r.last_body.slice(0, 48)}»` : r.company || r.country || ""}
                </small>
              </span>
              <span className={`lg-chip ${k === "mine" ? "gold" : k === "conf" ? "mint" : k === "no" ? "red" : ""}`}>
                {k === "mine" ? t.waitYou : k === "conf" ? t.registered : k === "no" ? (r.status === "cancelled" ? t.cancelled : t.declined)
                  : r.status === "pending" ? t.waitOther : t.talking}
              </span>
            </button>
            {k === "mine" && (
              <div className="dl-row">
                <button type="button" className="dl-btn ok" disabled={busy === r.conversation_id} onClick={() => act(r.conversation_id, dealAgree)}>{t.agree}</button>
                <button type="button" className="dl-btn no" disabled={busy === r.conversation_id} onClick={() => act(r.conversation_id, dealDecline)}>{t.decline}</button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- trader home ---------------- */
export function TraderHome({ lang, profile, unread, onTab, onChat }: {
  lang: Lang; profile: Profile | null; unread: number; onTab: (k: string) => void; onChat: (conv?: string) => void
}) {
  const t = T[lang]
  const f1 = useCallback(() => traderOverview(), [])
  const f2 = useCallback(() => myCargo(), [])
  const [o] = usePoll<TraderOverview>(f1)
  const [cargo] = usePoll<Cargo[]>(f2)
  const live = (cargo ?? []).filter((c) => (c.code ? c.item_status !== "delivered" : c.trip_status !== "delivered"))
  const c = live[0]
  const name = profile?.fullName || t.trader
  const chip = (x: Cargo) => x.trip_status === "delivered" ? (x.delivered_pieces ? t.chPart : t.chArr) : x.trip_status === "sailing" ? t.chSail : t.chOpen
  return (
    <div className="sh-page">
      <header className="sh-hello">
        <span className="sh-av">{initial(name)}</span>
        <div className="sh-grow"><b>{f(t.hello, { n: name })}</b><small>{today(lang)}</small></div>
        <button type="button" className="sh-round" onClick={() => onChat()} aria-label={t.messages}>
          {I.msg}{unread > 0 && <b className="sh-badge">{num(unread, lang)}</b>}
        </button>
      </header>
      {c ? (
        <section className="sh-card sh-hero lit gold">
          <div className="sh-row">
            <span className="sh-thumb" style={c.photo_url ? { backgroundImage: `url(${c.photo_url})` } : undefined} />
            <div className="sh-grow">
              <b className="sh-big">{f(t.yourCargo, { n: c.vessel_name })}</b>
              <small>{c.position} ← {c.destination}{c.owner_name ? ` · ${c.owner_name}` : ""}</small>
            </div>
            <span className="lg-chip gold">{chip(c)}</span>
          </div>
          {c.lat != null && c.lon != null && (
            <div className="sh-map"><Suspense fallback={<span className="vmap-mini" />}><MiniMap lat={c.lat} lon={c.lon} /></Suspense>
              <span className="sh-map-tag">● {ago(c.loc_at, lang)}</span></div>
          )}
          <div className="sh-meta">
            <div><b>{c.code ? <Code c={c.code} /> : "—"}</b><span>{t.codeL}</span></div>
            <div><b>{c.pieces != null ? num(c.pieces, lang) : "—"}</b><span>{t.piecesL}</span></div>
            <div><b>{num(c.delivered_pieces ?? 0, lang)}</b><span>{t.lgDone}</span></div>
          </div>
          <div className="dl-row">
            <button type="button" className="dl-btn ghost" onClick={() => onTab("cargo")}>{t.cargo}</button>
            <button type="button" className="dl-btn ghost" onClick={() => onChat(c.conversation_id)}>💬 {t.messages}</button>
          </div>
        </section>
      ) : cargo !== null && (
        <section className="sh-card sh-hero">
          <b className="sh-big">{t.noLive}</b><small className="sh-sub">{t.noLiveHint}</small>
          <button type="button" className="dl-btn gold" onClick={() => onTab("find")}>{t.findBtn}</button>
        </section>
      )}
      <div className="sh-kpis">
        <button type="button" className="sh-card sh-kpi" onClick={() => onTab("cargo")}>
          <small>{t.liveCargo}</small><b>{num(live.length, lang)}</b><span>{live.length > 1 ? live.slice(1).map((x) => x.vessel_name).join("، ") : t.live}</span>
        </button>
        <button type="button" className="sh-card sh-kpi" onClick={() => onChat()}>
          <small>{t.unread}</small><b className={unread ? "gold" : ""}>{num(o?.unread ?? unread, lang)}</b><span>{(o?.unread ?? unread) ? "" : t.noUnread}</span>
        </button>
        <button type="button" className="sh-card sh-kpi" onClick={() => onTab("find")}>
          <small>{t.vessels}</small><b>{num(o?.vessels ?? 0, lang)}</b><span className="up">{f(t.vesselsToday, { n: num(o?.vessels_today ?? 0, lang) })}</span>
        </button>
        <button type="button" className="sh-card sh-kpi" onClick={() => onTab("archive")}>
          <small>{t.archived}</small><b>{num(o?.archived ?? 0, lang)}</b><span>{t.inArchive}</span>
        </button>
      </div>
    </div>
  )
}

/* ---------------- trader archive ---------------- */
export function ArchiveList({ lang, onChat }: { lang: Lang; onChat: (conv: string) => void }) {
  const t = T[lang]
  const [rows, setRows] = useState<ArchiveRow[] | null>(null)
  const [q, setQ] = useState("")
  useEffect(() => { myCargoArchive().then(setRows).catch(() => setRows([])) }, [])
  const s = q.trim().toLowerCase()
  const shown = (rows ?? []).filter((r) => !s || (r.code ?? "").startsWith(s) || r.vessel_name.toLowerCase().includes(s))
  if (rows === null) return <div className="lg-loading"><span className="spin" /></div>
  if (!rows.length) return <p className="sh-empty">{t.emptyArch}</p>
  return (
    <>
      <label className="lg-search"><span aria-hidden>🔍</span><input dir="auto" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`${t.codeL} / ${t.vesselInfo}`} /></label>
      {shown.map((r, i) => (
        <button key={i} type="button" className="lg-item dim" onClick={() => onChat(r.conversation_id)}>
          {r.code ? <bdi dir="ltr" className="lg-code done">{r.code}</bdi> : <span className="lg-code done">✓</span>}
          <span className="lg-main">
            <b>{r.vessel_name}</b>
            <small>{r.origin} ← {r.destination}{r.pieces != null ? ` · ${f(t.of, { a: num(r.delivered_pieces, lang), b: num(r.pieces, lang) })}` : ""}{r.done_at ? ` · ${new Date(r.done_at).toLocaleDateString(lang === "fa" ? "fa-IR" : lang === "ar" ? "ar" : "en-GB", { day: "numeric", month: "short" })}` : ""}</small>
          </span>
          <span className="lg-chip mint">✓</span>
        </button>
      ))}
    </>
  )
}

/* ---------------- trader account (2.8) ---------------- */
export function MyAccounts({ lang }: { lang: Lang }) {
  const t = T[lang]
  const [rows, setRows] = useState<MyAccount[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => { myAccounts().then((r) => { setRows(r); if (r.length === 1) setOpen(r[0].owner_id) }).catch(() => setRows([])) }, [])
  if (rows === null) return <div className="lg-loading"><span className="spin" /></div>
  if (!rows.length) return <p className="sh-empty">{t.accEmpty}</p>
  const loc = lang === "fa" ? "fa-IR" : lang === "ar" ? "ar" : "en-GB"
  const due = rows.reduce((a, r) => a + r.balance, 0)
  return (
    <>
      <p className="sh-accsub">{t.accSub}</p>
      <section className={`sh-card sh-acctot ${due > 0 ? "due" : ""}`}><small>{t.accDue}</small><b>{due > 0 ? `${num(due, lang)} ${t.toman}` : t.accClear}</b></section>
      {rows.map((a) => (
        <section key={a.owner_id} className="sh-card sh-acc">
          <button type="button" className="sh-acch" onClick={() => setOpen(open === a.owner_id ? null : a.owner_id)}>
            <span className="sh-av">{initial(a.vessel || a.captain || "⛵")}</span>
            <span className="lg-main"><b>{a.vessel || a.captain}</b><small>{t.accTotal}: {num(a.total, lang)} · {t.accPaid}: {num(a.paid, lang)}</small></span>
            <em className={a.balance > 0 ? "neg" : "pos"}>{a.balance > 0 ? num(a.balance, lang) : "✓"}</em>
          </button>
          {open === a.owner_id && (
            <ul className="sh-accrows">
              {(a.rows ?? []).slice().reverse().map((r, i) => (
                <li key={i} className={r.kind}>
                  <span>{r.kind === "charge" ? f(t.accCharge, { c: "" }) : f(t.accPay, { m: t.meth[r.method ?? "cash"] })}{r.kind === "charge" && <bdi dir="ltr" className="lg-code">{r.code}</bdi>}<small>{new Date(r.at).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" })}</small></span>
                  <b>{r.kind === "charge" ? "" : "−"}{num(r.amount, lang)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  )
}

/* ---------------- profile ---------------- */
export function ProfileTab({ lang, role, profile, onLang, onLogout, rows, countryLabel }: {
  lang: Lang; role: "owner" | "trader"; profile: Profile | null; onLang: (l: Lang) => void; onLogout: () => void
  countryLabel?: (c: string) => string
  rows?: { icon: string; label: string; value?: string; onClick: () => void }[]
}) {
  const t = T[lang]
  const [email, setEmail] = useState("")
  const [pwOpen, setPwOpen] = useState(false)
  useEffect(() => { supabase?.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? "")).catch(() => {}) }, [])
  const notif = typeof Notification !== "undefined" ? Notification.permission === "granted" : true
  const name = profile?.fullName || (role === "owner" ? t.captain : t.trader)
  return (
    <div className="sh-page">
      <section className="sh-card sh-prof">
        <span className="sh-av big">{initial(name)}</span>
        <b>{name}</b>
        <small>{[role === "owner" ? t.owner : t.trader, profile?.vesselName, profile?.country && (countryLabel ? countryLabel(profile.country) : profile.country)].filter(Boolean).join(" · ")}</small>
        {email && <small dir="ltr">{email}</small>}
      </section>
      <section className="sh-card sh-list">
        {(rows ?? []).map((r) => (
          <button key={r.label} type="button" onClick={r.onClick}><span className="sh-ri">{r.icon}</span>{r.label}<em>{r.value ?? ""} ›</em></button>
        ))}
        <div className="sh-langrow"><span className="sh-ri">🌐</span>{t.lang}
          <span className="sh-seg">{(["fa", "ar", "en"] as Lang[]).map((l) => (
            <button key={l} type="button" className={lang === l ? "on" : ""} onClick={() => onLang(l)}>{l === "fa" ? "فارسی" : l === "ar" ? "العربية" : "EN"}</button>
          ))}</span>
        </div>
        <div className="sh-langrow"><span className="sh-ri">🔔</span>{t.notif}<em>{notif ? t.notifOn : "—"}</em></div>
        <button type="button" onClick={() => setPwOpen(true)}><span className="sh-ri">🔑</span>{pwText(lang).change}<em>›</em></button>
        <a href="/privacy.html" target="_blank" rel="noreferrer"><span className="sh-ri">🔒</span>{t.privacy}<em>›</em></a>
      </section>
      {pwOpen && <ChangePasswordSheet lang={lang} onClose={() => setPwOpen(false)} />}
      <button type="button" className="sh-logout" onClick={onLogout}>⎋ {t.logout}</button>
      {role === "owner" && <p className="sh-empty small">{t.logoutOwner}</p>}
    </div>
  )
}
