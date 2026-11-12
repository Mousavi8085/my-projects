// «دفتر بار» — the owner's cargo ledger: every consignment of every trip with a code like 27-04.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import {
  cargoDelete, cargoDeliver, parseAmount, cargoList, cargoReceive, cargoSave, cargoSearch, compressImage, normQuery, openPanel, takeScanCode, tripsList, uploadPhoto,
  type CargoItem, type LedgerTrip, type Manifest, type TripStatus,
} from "./api"

type Lang = "en" | "fa" | "ar"

const T = {
  fa: {
    panel: "پنل تحویل و حساب‌ها", panelSub: "امضا و رسید، حساب سفر، مشتری‌ها، صندوق، انباردارها",
    title: "دفتر بار", sub: "همهٔ بارهای هر سفر، یک‌جا", search: "استعلام بار: کد، نام یا شماره", searchTrip: "جستجو: کد، نام، شماره",
    trip: "سفر {n}", items: "محموله", pieces: "بسته", unpaid: "کرایه مانده", delivered: "تحویل‌شده", of: "{a} از {b}",
    open: "📒 باز کردن دفتر بار", past: "سفرهای قبلی", full: "✓ کامل", left: "{n} مانده",
    stOpen: "در حال بارگیری", stSail: "در راه", stArrived: "تحویل در مقصد",
    empty: "هنوز باری ثبت نشده. وقتی در گفتگو درخواستی ثبت شود یا خودتان محموله اضافه کنید، اینجا می‌آید.",
    noRes: "باری پیدا نشد.", add: "＋ محمولهٔ جدید", all: "همه", inStore: "در انبار", waiting: "منتظر بار", doneTab: "تحویل‌شده",
    chReserved: "منتظر بار", chStore: "در انبار", chReady: "آمادهٔ تحویل", chDone: "✓ تحویل", freight: "کرایه", app: "اپ",
    stage: "تحویل به صاحبان بار", newTitle: "محمولهٔ جدید", owner: "نام صاحب بار *", phone: "شمارهٔ تماس", count: "تعداد بسته *",
    desc: "توضیح (اختیاری)", descPh: "مثلاً قطعات یدکی، ۱ پالت", fr: "کرایه به تومان (اختیاری)", frPh: "مثلاً ۴٬۸۰۰٬۰۰۰", paid: "کرایه دریافت شد",
    save: "ذخیره", cancel: "انصراف", close: "بستن", codeIs: "کد این بار — همین را روی بسته‌ها بنویس", ok: "باشه",
    receiveTitle: "تحویل بار کنار لنج", receiveHint: "بسته‌ها را بشمار و تعداد را ثبت کن. صاحب بار خبردار می‌شود.", receiveBtn: "✓ ثبت تحویل لنج",
    deliverBtn: "📦 تحویل به صاحب بار", deliverCount: "تعداد بستهٔ تحویلی", recipient: "تحویل‌گیرنده (اختیاری)", recipientPh: "اسم کسی که بار را برد",
    photo: "📷 عکس تحویل (اختیاری)", photoChange: "📷 عوض کردن عکس", deliverNote: "به صاحب بار پیام «بارت تحویل داده شد» می‌رود.", deliverOk: "✓ تحویل دادم",
    edit: "✎ ویرایش", del: "حذف", delAsk: "این محموله حذف شود؟", chat: "💬 گفتگو",
    reg: "ثبت‌شده", got: "تحویل‌شده", recv: "تحویل لنج", handed: "تحویل", by: "تحویل‌گیرنده: {n}",
    noListing: "اول لنج را روشن کنید (فرم «بار») تا سفر جدید ساخته شود.", failed: "انجام نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.",
    badName: "نام صاحب بار را بنویسید.", badPieces: "تعداد بسته درست نیست.", fromApp: "این محموله از گفتگو آمده است.",
    toDeliver: "{n} محموله منتظر تحویل", appNote: "صاحب این بار از اپلیکیشن استفاده می‌کند و هر تغییر را می‌بیند.",
  },
  en: {
    panel: "Delivery & accounts panel", panelSub: "Signatures and receipts, trip accounts, customers, cash, staff",
    title: "Cargo ledger", sub: "Every consignment of every trip, in one place", search: "Look up cargo: code, name or phone", searchTrip: "Search: code, name, phone",
    trip: "Trip {n}", items: "consignments", pieces: "pieces", unpaid: "freight due", delivered: "Delivered", of: "{a} of {b}",
    open: "📒 Open ledger", past: "Earlier trips", full: "✓ Complete", left: "{n} left",
    stOpen: "Loading", stSail: "On the way", stArrived: "Delivering",
    empty: "No cargo yet. When a request is registered in chat, or you add a consignment, it appears here.",
    noRes: "No cargo found.", add: "＋ New consignment", all: "All", inStore: "In store", waiting: "Expected", doneTab: "Delivered",
    chReserved: "Expected", chStore: "In store", chReady: "Ready", chDone: "✓ Delivered", freight: "Freight", app: "app",
    stage: "Handing over to owners", newTitle: "New consignment", owner: "Cargo owner *", phone: "Phone", count: "Pieces *",
    desc: "Description (optional)", descPh: "e.g. spare parts, 1 pallet", fr: "Freight in toman (optional)", frPh: "e.g. 4,800,000", paid: "Freight paid",
    save: "Save", cancel: "Cancel", close: "Close", codeIs: "Code for this cargo — write it on the pieces", ok: "OK",
    receiveTitle: "Cargo handed to the vessel", receiveHint: "Count the pieces and record them. The owner is told.", receiveBtn: "✓ Record handover",
    deliverBtn: "📦 Hand over to owner", deliverCount: "Pieces handed over", recipient: "Received by (optional)", recipientPh: "Who took the cargo",
    photo: "📷 Delivery photo (optional)", photoChange: "📷 Change photo", deliverNote: "The owner gets a “your cargo was handed over” message.", deliverOk: "✓ Handed over",
    edit: "✎ Edit", del: "Delete", delAsk: "Delete this consignment?", chat: "💬 Chat",
    reg: "Recorded", got: "Handed over", recv: "On vessel", handed: "Handed over", by: "Received by: {n}",
    noListing: "Turn the vessel on first (Cargo form) to start a new trip.", failed: "That did not work. Check your connection and try again.",
    badName: "Enter the cargo owner's name.", badPieces: "The piece count is not valid.", fromApp: "This consignment came from chat.",
    toDeliver: "{n} consignments to hand over", appNote: "This owner uses the app and sees every change.",
  },
  ar: {
    panel: "لوحة التسليم والحسابات", panelSub: "التوقيع والإيصال، حساب الرحلة، العملاء، الصندوق، أمناء المستودع",
    title: "دفتر الشحن", sub: "كل شحنات كل رحلة في مكان واحد", search: "استعلام: الرمز أو الاسم أو الرقم", searchTrip: "بحث: الرمز، الاسم، الرقم",
    trip: "الرحلة {n}", items: "شحنة", pieces: "طرد", unpaid: "أجرة متبقية", delivered: "سُلّمت", of: "{a} من {b}",
    open: "📒 فتح الدفتر", past: "رحلات سابقة", full: "✓ مكتملة", left: "{n} متبقية",
    stOpen: "قيد التحميل", stSail: "في الطريق", stArrived: "التسليم في الوجهة",
    empty: "لا شحنات بعد. عند تسجيل طلب في المحادثة أو إضافة شحنة تظهر هنا.",
    noRes: "لم يُعثر على شحنة.", add: "＋ شحنة جديدة", all: "الكل", inStore: "في المخزن", waiting: "منتظرة", doneTab: "سُلّمت",
    chReserved: "منتظرة", chStore: "في المخزن", chReady: "جاهزة", chDone: "✓ سُلّمت", freight: "أجرة", app: "تطبيق",
    stage: "التسليم لأصحاب الشحن", newTitle: "شحنة جديدة", owner: "اسم صاحب الشحنة *", phone: "رقم الهاتف", count: "عدد الطرود *",
    desc: "وصف (اختياري)", descPh: "مثلاً قطع غيار، طبلية واحدة", fr: "الأجرة بالتومان (اختياري)", frPh: "مثلاً 4,800,000", paid: "تم استلام الأجرة",
    save: "حفظ", cancel: "إلغاء", close: "إغلاق", codeIs: "رمز هذه الشحنة — اكتبه على الطرود", ok: "حسناً",
    receiveTitle: "تسليم الشحنة إلى السفينة", receiveHint: "عُدّ الطرود وسجّل العدد. يُبلَّغ صاحب الشحنة.", receiveBtn: "✓ تسجيل التسليم",
    deliverBtn: "📦 تسليم لصاحب الشحنة", deliverCount: "عدد الطرود المسلّمة", recipient: "المستلم (اختياري)", recipientPh: "من أخذ الشحنة",
    photo: "📷 صورة التسليم (اختياري)", photoChange: "📷 تغيير الصورة", deliverNote: "يصل لصاحب الشحنة إشعار «تم تسليم شحنتك».", deliverOk: "✓ سلّمت",
    edit: "✎ تعديل", del: "حذف", delAsk: "حذف هذه الشحنة؟", chat: "💬 محادثة",
    reg: "مسجّل", got: "مسلّم", recv: "على السفينة", handed: "التسليم", by: "المستلم: {n}",
    noListing: "شغّل السفينة أولاً (نموذج الشحن) لبدء رحلة جديدة.", failed: "لم يتم ذلك. تحقق من الاتصال وحاول مجدداً.",
    badName: "اكتب اسم صاحب الشحنة.", badPieces: "عدد الطرود غير صحيح.", fromApp: "هذه الشحنة من المحادثة.",
    toDeliver: "{n} شحنة بانتظار التسليم", appNote: "صاحب هذه الشحنة يستخدم التطبيق ويرى كل تغيير.",
  },
}
export const ledgerText = (lang: Lang) => T[lang]

const f = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w)\}/g, (_, k) => String(v[k] ?? ""))
const num = (n: number | null | undefined, lang: Lang) => (n == null ? "—" : lang === "en" ? String(n) : n.toLocaleString(lang === "fa" ? "fa-IR" : "ar"))
const when = (iso: string | null | undefined, lang: Lang, time = false) =>
  iso ? new Date(iso).toLocaleString(lang === "fa" ? "fa-IR" : lang === "ar" ? "ar" : "en-GB",
    time ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" }) : ""
const errText = (e: unknown, t: typeof T.fa) => {
  const m = String((e as { message?: string })?.message ?? "")
  if (m.includes("no_listing")) return t.noListing
  if (m.includes("bad_name")) return t.badName
  if (m.includes("bad_pieces")) return t.badPieces
  if (m.includes("from_app")) return t.fromApp
  return t.failed
}
const Code = ({ c, done, big }: { c: string; done?: boolean; big?: boolean }) => (
  <bdi dir="ltr" className={`lg-code ${done ? "done" : ""} ${big ? "big" : ""}`}>{c}</bdi>
)
export const toman = (n: number, l: Lang) => (l === "en" ? n.toLocaleString("en") : n.toLocaleString(l === "fa" ? "fa-IR" : "ar"))
const left = (i: CargoItem) => (i.pieces ?? 0) - i.delivered_pieces
const isCurrent = (s: TripStatus) => s === "open" || s === "sailing"

/* ---------------- shell ---------------- */
export function Ledger({ lang, onClose, onChat, inline }: { lang: Lang; onClose: () => void; onChat?: (conv: string) => void; inline?: boolean }) {
  const t = T[lang]
  const [tripId, setTripId] = useState<string | null | undefined>(undefined) // undefined = trips list
  useEffect(() => {
    const back = (e: KeyboardEvent) => e.key === "Escape" && (tripId === undefined ? onClose() : setTripId(undefined))
    window.addEventListener("keydown", back)
    return () => window.removeEventListener("keydown", back)
  }, [tripId, onClose])
  const body = tripId === undefined
    ? <TripsHome lang={lang} onClose={inline ? undefined : onClose} onOpen={setTripId} onChat={onChat} />
    : <TripView lang={lang} tripId={tripId} onBack={() => setTripId(undefined)} onChat={onChat} />
  if (inline) return <div className="lg-inline" aria-label={t.title}>{body}</div>
  return createPortal(
    <div className="lg-wrap" dir={lang === "en" ? "ltr" : "rtl"} role="dialog" aria-modal="true" aria-label={t.title}>{body}</div>,
    document.body,
  )
}

function useSearch(q: string, nonce: number) {
  const [res, setRes] = useState<CargoItem[] | null>(null)
  useEffect(() => {
    const s = normQuery(q)
    if (!s) return setRes(null)
    let live = true
    const x = setTimeout(() => cargoSearch(s).then((r) => live && setRes(r)).catch(() => live && setRes([])), 300)
    return () => { live = false; clearTimeout(x) }
  }, [q, nonce])
  return res
}

function TripsHome({ lang, onClose, onOpen, onChat }: { lang: Lang; onClose?: () => void; onOpen: (id: string | null) => void; onChat?: (c: string) => void }) {
  const t = T[lang]
  const [trips, setTrips] = useState<LedgerTrip[] | null>(null)
  const [q, setQ] = useState(() => takeScanCode() ?? "")
  const [sheet, setSheet] = useState<CargoItem | "new" | null>(null)
  const [nonce, setNonce] = useState(0)
  const res = useSearch(q, nonce)
  const load = useCallback(() => tripsList().then(setTrips).catch(() => setTrips([])), [])
  useEffect(() => { load() }, [load])
  const cur = trips?.find((x) => isCurrent(x.status)) ?? trips?.find((x) => x.waiting_items > 0) ?? null
  const rest = (trips ?? []).filter((x) => x !== cur)
  return (
    <div className="lg-scr">
      <header className="lg-top">
        <div className="lg-top-t"><h1>📒 {t.title}</h1><small>{t.sub}</small></div>
        {onClose && <button type="button" className="lg-round" onClick={onClose} aria-label={t.close}>✕</button>}
      </header>
      <button type="button" className="lg-panel" onClick={() => openPanel()}><span>🖥</span><b>{t.panel}<small>{t.panelSub}</small></b><em>›</em></button>
      <SearchBox value={q} onChange={setQ} ph={t.search} />
      {res ? (
        res.length ? res.map((i) => <ItemRow key={i.id} i={i} lang={lang} showTrip onClick={() => setSheet(i)} />) : <p className="lg-empty">{t.noRes}</p>
      ) : trips === null ? (
        <div className="lg-loading"><span className="spin" /></div>
      ) : !trips.length ? (
        <div className="lg-card glass-card">
          <p className="lg-empty">{t.empty}</p>
          <button type="button" className="dl-btn gold" onClick={() => setSheet("new")}>{t.add}</button>
        </div>
      ) : (
        <>
          {cur && <CurrentTrip tr={cur} lang={lang} onOpen={() => onOpen(cur.id)} />}
          {!cur && <button type="button" className="dl-btn gold lg-addwide" onClick={() => setSheet("new")}>{t.add}</button>}
          {rest.length > 0 && <h2 className="lg-h2">{t.past}</h2>}
          {rest.map((x) => (
            <button type="button" key={x.id} className="lg-item" onClick={() => onOpen(x.id)}>
              <span className={`lg-code lg-tripno ${x.waiting_items ? "" : "done"}`}>{num(x.seq, lang)}</span>
              <span className="lg-main">
                <b>{f(t.trip, { n: num(x.seq, lang) })}{x.origin ? ` · ${x.origin} ← ${x.destination ?? ""}` : ""}</b>
                <small>{num(x.items, lang)} {t.items} · {num(x.pieces, lang)} {t.pieces} · {when(x.started_at ?? x.created_at, lang)}</small>
              </span>
              {x.waiting_items ? <span className="lg-chip red">{f(t.left, { n: num(x.waiting_items, lang) })}</span>
                : isCurrent(x.status) ? <span className="lg-chip gold">{x.status === "open" ? t.stOpen : t.stSail}</span>
                : <span className="lg-chip mint">{t.full}</span>}
            </button>
          ))}
        </>
      )}
      {sheet && (
        <ItemSheet lang={lang} item={sheet === "new" ? null : sheet} onChat={onChat} onClose={() => setSheet(null)}
          onChanged={() => { load(); setNonce((x) => x + 1) }} />
      )}
    </div>
  )
}

function CurrentTrip({ tr, lang, onOpen }: { tr: LedgerTrip; lang: Lang; onOpen: () => void }) {
  const t = T[lang]
  const st = tr.status === "open" ? t.stOpen : tr.status === "sailing" ? t.stSail : t.stArrived
  const pct = tr.items ? Math.round((tr.delivered_items / tr.items) * 100) : 0
  return (
    <div className="lg-card lg-cur">
      <div className="lg-row">
        <div className="lg-grow"><h2>{f(t.trip, { n: num(tr.seq, lang) })}</h2><small>{tr.origin} ← {tr.destination}</small></div>
        <span className="lg-chip gold">{st}</span>
      </div>
      <div className="lg-stats">
        <div><b>{num(tr.items, lang)}</b><span>{t.items}</span></div>
        <div><b>{num(tr.pieces, lang)}</b><span>{t.pieces}</span></div>
        <div><b className={tr.unpaid ? "red" : ""}>{num(tr.unpaid, lang)}</b><span>{t.unpaid}</span></div>
      </div>
      <div className="lg-row lg-between"><small>{t.delivered}</small><small>{f(t.of, { a: num(tr.delivered_items, lang), b: num(tr.items, lang) })}</small></div>
      <div className="lg-bar"><i style={{ width: `${Math.max(2, pct)}%` }} /></div>
      <button type="button" className="dl-btn gold" onClick={onOpen}>{t.open}</button>
    </div>
  )
}

/* ---------------- one trip ---------------- */
type Tab = "all" | "waiting" | "store" | "done" | "unpaid"
function TripView({ lang, tripId, onBack, onChat }: { lang: Lang; tripId: string | null; onBack: () => void; onChat?: (c: string) => void }) {
  const t = T[lang]
  const [m, setM] = useState<Manifest | null>(null)
  const [q, setQ] = useState("")
  const [tab, setTab] = useState<Tab>("all")
  const [sheet, setSheet] = useState<CargoItem | "new" | null>(null)
  const load = useCallback(() => cargoList(tripId).then(setM).catch(() => setM({ trip: null, items: [] })), [tripId])
  useEffect(() => { load() }, [load])
  const items = m?.items ?? []
  const tr = m?.trip
  const arrived = tr?.status === "delivered"
  const n = useMemo(() => ({
    all: items.length,
    waiting: items.filter((i) => i.status === "reserved").length,
    store: items.filter((i) => i.status === "received").length,
    done: items.filter((i) => i.status === "delivered").length,
    unpaid: items.filter((i) => i.freight && !i.freight_paid).length,
  }), [items])
  const nq = normQuery(q).toLowerCase()
  const digits = nq.replace(/\D/g, "")
  const shown = items
    .filter((i) => tab === "all" || (tab === "waiting" ? i.status === "reserved" : tab === "store" ? i.status === "received" : tab === "done" ? i.status === "delivered" : !!i.freight && !i.freight_paid))
    .filter((i) => !nq || i.code.startsWith(nq) || i.name.toLowerCase().includes(nq) || (digits.length >= 4 && (i.phone ?? "").replace(/\D/g, "").includes(digits)))
    .sort((a, b) => (arrived ? Number(a.status === "delivered") - Number(b.status === "delivered") : 0) || a.seq - b.seq)
  const pieces = items.reduce((s, i) => s + (i.pieces ?? 0), 0)
  const tabs: [Tab, string][] = [["all", t.all], ["waiting", t.waiting], ["store", t.inStore], ["done", t.doneTab], ["unpaid", t.unpaid]]
  return (
    <div className="lg-scr">
      <header className="lg-top">
        <button type="button" className="lg-round" onClick={onBack} aria-label={t.close}>{lang === "en" ? "‹" : "›"}</button>
        <div className="lg-top-t lg-grow">
          <h2>{tr ? `${f(t.trip, { n: num(tr.seq, lang) })} · ${t.title}` : t.title}</h2>
          {tr && <small>{tr.origin} ← {tr.destination} · {num(items.length, lang)} {t.items} · {num(pieces, lang)} {t.pieces}</small>}
        </div>
      </header>
      {arrived && items.length > 0 && (
        <div className="lg-stage">
          <span>📦</span>
          <div className="lg-grow"><b>{t.stage}</b><div className="lg-bar"><i style={{ width: `${Math.max(2, (n.done / items.length) * 100)}%` }} /></div></div>
          <b>{f(t.of, { a: num(n.done, lang), b: num(items.length, lang) })}</b>
        </div>
      )}
      <SearchBox value={q} onChange={setQ} ph={t.searchTrip} />
      <div className="lg-tabs">
        {tabs.filter(([k]) => k === "all" || n[k] > 0 || tab === k).map(([k, label]) => (
          <button type="button" key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label} {num(n[k], lang)}</button>
        ))}
      </div>
      {m === null ? <div className="lg-loading"><span className="spin" /></div>
        : shown.length ? shown.map((i) => <ItemRow key={i.id} i={i} lang={lang} hl={!!nq && i.code === nq} onClick={() => setSheet(i)} />)
        : <p className="lg-empty">{items.length ? t.noRes : t.empty}</p>}
      {(!tr || isCurrent(tr.status)) && (
        <button type="button" className="dl-btn gold lg-fab" onClick={() => setSheet("new")}>{t.add}</button>
      )}
      {sheet && <ItemSheet lang={lang} item={sheet === "new" ? null : sheet} onChat={onChat} onClose={() => setSheet(null)} onChanged={load} />}
    </div>
  )
}

function SearchBox({ value, onChange, ph }: { value: string; onChange: (s: string) => void; ph: string }) {
  return (
    <label className={`lg-search ${value ? "on" : ""}`}>
      <span aria-hidden>🔍</span>
      <input type="search" dir="auto" value={value} placeholder={ph} onChange={(e) => onChange(e.target.value)} enterKeyHint="search" />
      {value && <button type="button" onClick={() => onChange("")} aria-label="clear">✕</button>}
    </label>
  )
}

function ItemRow({ i, lang, onClick, showTrip, hl }: { i: CargoItem; lang: Lang; onClick: () => void; showTrip?: boolean; hl?: boolean }) {
  const t = T[lang]
  const done = i.status === "delivered"
  const partial = !done && i.delivered_pieces > 0
  const chip = done ? <span className="lg-chip mint">{t.chDone}</span>
    : partial ? <span className="lg-chip gold">{f(t.left, { n: num(left(i), lang) })}</span>
    : i.status === "reserved" ? <span className="lg-chip">{t.chReserved}</span>
    : <span className="lg-chip gold">{i.trip_status === "delivered" ? t.chReady : t.chStore}</span>
  const line = done || partial
    ? `${f(t.of, { a: num(i.delivered_pieces, lang), b: num(i.pieces, lang) })} ${t.pieces}${i.delivered_at ? ` · ${when(i.delivered_at, lang, true)}` : ""}`
    : `${i.pieces != null ? `${num(i.pieces, lang)} ${t.pieces}` : "—"}${i.description ? ` · ${i.description}` : ""}`
  return (
    <button type="button" className={`lg-item ${hl ? "hl" : ""} ${done ? "dim" : ""}`} onClick={onClick}>
      <Code c={i.code} done={done} />
      <span className="lg-main">
        <b>{i.name}{i.from_app && <em className="lg-app">{t.app}</em>}</b>
        <small>{showTrip ? `${f(t.trip, { n: num(i.trip_seq, lang) })} · ` : ""}{line}</small>
      </span>
      <span className="lg-end">
        {chip}
        {i.freight && !i.freight_paid && <small className="lg-due"><i />{t.freight}</small>}
      </span>
    </button>
  )
}

/* ---------------- sheets ---------------- */
function Stepper({ value, onChange, min = 1, max = 99999, suffix, lang }: { value: number; onChange: (n: number) => void; min?: number; max?: number; suffix?: ReactNode; lang: Lang }) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Number.isFinite(n) ? n : min)))
  return (
    <div className="lg-step">
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label="+">＋</button>
      <span>
        <input inputMode="numeric" dir="ltr" value={num(value, lang)} onChange={(e) => set(Number(normQuery(e.target.value).replace(/\D/g, "") || min))} />
        {suffix}
      </span>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= min} aria-label="−">−</button>
    </div>
  )
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (b: boolean) => void; label: string }) {
  return (
    <button type="button" className="lg-toggle" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span>{label}</span><i className={on ? "on" : ""} />
    </button>
  )
}

type Mode = "view" | "edit" | "deliver" | "saved"
function ItemSheet({ lang, item, onClose, onChanged, onChat }: {
  lang: Lang; item: CargoItem | null; onClose: () => void; onChanged: () => void; onChat?: (c: string) => void
}) {
  const t = T[lang]
  const [it, setIt] = useState<CargoItem | null>(item)
  const [mode, setMode] = useState<Mode>(item ? "view" : "edit")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  // form
  const [name, setName] = useState(item?.name ?? "")
  const [phone, setPhone] = useState(item?.phone ?? "")
  const [pieces, setPieces] = useState(item?.pieces ?? 1)
  const [desc, setDesc] = useState(item?.description ?? "")
  const [freight, setFreight] = useState(item?.amount != null ? toman(item.amount, lang) : item?.freight ?? "")
  const [paid, setPaid] = useState(item?.freight_paid ?? false)
  // delivery
  const [give, setGive] = useState(item ? Math.max(1, left(item)) : 1)
  const [recipient, setRecipient] = useState("")
  const [blob, setBlob] = useState<Blob | null>(null)
  const [preview, setPreview] = useState("")

  async function run(fn: () => Promise<CargoItem | void>, next?: Mode) {
    setBusy(true)
    setErr("")
    try {
      const r = await fn()
      if (r) { setIt(r); setGive(Math.max(1, left(r))) }
      onChanged()
      if (next) setMode(next)
      return r
    } catch (e) {
      console.error(e)
      setErr(errText(e, t))
    } finally {
      setBusy(false)
    }
  }
  const save = () => {
    if (!it && !name.trim()) return setErr(t.badName)
    const p = !it ? pieces : it.status === "received" && pieces !== it.pieces ? pieces : null
    const amount = parseAmount(freight)
    run(() => cargoSave({ id: it?.id, name, phone, pieces: p, description: desc, freight: amount == null ? freight : undefined, amount, paid }), it ? "view" : "saved")
  }
  const receive = () => it && run(() => cargoReceive(it.id, pieces))
  const deliver = () => it && run(async () => {
    const url = blob ? await uploadPhoto(blob) : null
    return (await cargoDeliver(it.id, give, recipient, paid, url)).item
  }, "view")
  const del = () => it && window.confirm(t.delAsk) && run(() => cargoDelete(it.id)).then(onClose)

  let body: ReactNode
  if (mode === "saved" && it) {
    body = (
      <>
        <div className="lg-bigcode"><span>{t.codeIs}</span><Code c={it.code} big /></div>
        <button type="button" className="dl-btn gold" onClick={onClose}>{t.ok}</button>
      </>
    )
  } else if (mode === "edit") {
    const appItem = !!it?.from_app
    body = (
      <>
        <h3>{it ? <><Code c={it.code} /> {t.edit.replace("✎ ", "")}</> : t.newTitle}</h3>
        <label className="dl-field"><span>{t.owner}</span><input value={name} disabled={appItem} onChange={(e) => setName(e.target.value)} /></label>
        <label className="dl-field"><span>{t.phone}</span><input type="tel" dir="ltr" inputMode="tel" disabled={appItem} value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        {(!it || it.status === "received") && (
          <div className="dl-field"><span>{t.count}</span><Stepper lang={lang} value={pieces} onChange={setPieces} min={Math.max(1, it?.delivered_pieces ?? 1)} /></div>
        )}
        <label className="dl-field"><span>{t.desc}</span><input value={desc} placeholder={t.descPh} onChange={(e) => setDesc(e.target.value)} /></label>
        <label className="dl-field"><span>{t.fr}</span><input value={freight} inputMode="numeric" placeholder={t.frPh} onChange={(e) => { const n = parseAmount(e.target.value); setFreight(n == null ? e.target.value : toman(n, lang)) }} /></label>
        {freight.trim() && <Toggle on={paid} onChange={setPaid} label={t.paid} />}
        {err && <p className="dl-err">{err}</p>}
        <div className="dl-row">
          <button type="button" className="dl-btn gold" disabled={busy} onClick={save}>{busy ? <span className="spin" /> : t.save}</button>
          <button type="button" className="dl-btn ghost narrow" disabled={busy} onClick={() => (it ? setMode("view") : onClose())}>{t.cancel}</button>
        </div>
      </>
    )
  } else if (mode === "deliver" && it) {
    body = (
      <>
        <ItemHead it={it} lang={lang} />
        <div className="dl-field"><span>{t.deliverCount}</span>
          <Stepper lang={lang} value={give} onChange={setGive} max={left(it)} suffix={<small>{f(t.of, { a: "", b: num(left(it), lang) }).trim()}</small>} />
        </div>
        <label className="dl-field"><span>{t.recipient}</span><input value={recipient} placeholder={t.recipientPh} onChange={(e) => setRecipient(e.target.value)} /></label>
        {it.freight && <Toggle on={paid} onChange={setPaid} label={`${t.paid} (${it.freight})`} />}
        <label className="dl-photo-pick">
          <input type="file" accept="image/*" onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const b = await compressImage(file)
            setBlob(b)
            setPreview(URL.createObjectURL(b))
          }} />
          {preview ? <><img src={preview} alt="" /> {t.photoChange}</> : t.photo}
        </label>
        {it.from_app && <small className="dl-note lg-center">{t.deliverNote}</small>}
        {err && <p className="dl-err">{err}</p>}
        <button type="button" className="dl-btn ok lg-tall" disabled={busy} onClick={deliver}>{busy ? <span className="spin" /> : t.deliverOk}</button>
        <button type="button" className="dl-btn ghost" disabled={busy} onClick={() => setMode("view")}>{t.cancel}</button>
      </>
    )
  } else if (it) {
    const canDeliver = it.status === "received" && it.trip_status !== "open"
    body = (
      <>
        <ItemHead it={it} lang={lang} />
        {it.pieces != null && <div className="lg-stats two">
          <div><b>{num(it.pieces, lang)}</b><span>{t.reg}</span></div>
          <div><b className="mint">{num(it.delivered_pieces, lang)}</b><span>{t.got}</span></div>
        </div>}
        <ul className="lg-facts">
          {it.received_at && <li>⚓ {t.recv}: {when(it.received_at, lang, true)}</li>}
          {it.delivered_at && <li>✓ {t.handed}: {when(it.delivered_at, lang, true)}</li>}
          {it.recipient && <li>{f(t.by, { n: it.recipient })}</li>}
          {it.freight && <li className={it.freight_paid ? "" : "due"}>{t.freight}: {it.amount != null ? `${toman(it.amount, lang)} ${lang === "en" ? "toman" : "تومان"}` : it.freight} {it.freight_paid ? "✓" : it.balance ? `(${lang === "en" ? "due" : "مانده"} ${toman(it.balance, lang)})` : ""}</li>}
          {it.phone && <li>📞 <a href={`tel:${it.phone.replace(/[^\d+]/g, "")}`}><bdi dir="ltr">{it.phone}</bdi></a></li>}
        </ul>
        {it.photo_url && <a href={it.photo_url} target="_blank" rel="noreferrer"><img className="dl-photo" src={it.photo_url} alt="" /></a>}
        {it.from_app && it.status !== "delivered" && <small className="dl-note">{t.appNote}</small>}
        {it.status === "reserved" && (
          <div className="lg-receive">
            <b>{t.receiveTitle}</b>
            <small>{t.receiveHint}</small>
            <Stepper lang={lang} value={pieces} onChange={setPieces} />
            <button type="button" className="dl-btn gold" disabled={busy} onClick={receive}>{busy ? <span className="spin" /> : t.receiveBtn}</button>
          </div>
        )}
        {canDeliver && <button type="button" className="dl-btn ok lg-tall" disabled={busy} onClick={() => setMode("deliver")}>{t.deliverBtn}</button>}
        {err && <p className="dl-err">{err}</p>}
        <div className="dl-row">
          {it.status !== "delivered" && <button type="button" className="dl-btn ghost" onClick={() => setMode("edit")}>{t.edit}</button>}
          {it.conversation_id && onChat && <button type="button" className="dl-btn ghost" onClick={() => onChat(it.conversation_id!)}>{t.chat}</button>}
          {!it.from_app && it.delivered_pieces === 0 && <button type="button" className="dl-btn no narrow" disabled={busy} onClick={del}>{t.del}</button>}
        </div>
        <button type="button" className="dl-link" onClick={onClose}>{t.close}</button>
      </>
    )
  }
  return createPortal(
    <div className="dl-sheet-wrap lg-sheet" role="dialog" aria-modal="true" dir={lang === "en" ? "ltr" : "rtl"}>
      <div className="dl-dim" onClick={busy ? undefined : onClose} />
      <div className="dl-sheet">
        <div className="dl-grab" />
        {body}
      </div>
    </div>,
    document.body,
  )
}

function ItemHead({ it, lang }: { it: CargoItem; lang: Lang }) {
  const t = T[lang]
  return (
    <div className="lg-head">
      <Code c={it.code} done={it.status === "delivered"} />
      <div className="lg-grow">
        <h3>{it.name}{it.from_app && <em className="lg-app">{t.app}</em>}</h3>
        <small>{f(t.trip, { n: num(it.trip_seq, lang) })}{it.pieces != null ? ` · ${num(it.pieces, lang)} ${t.pieces}` : ""}{it.description ? ` · ${it.description}` : ""}</small>
      </div>
    </div>
  )
}
