// Requests (deals) between trader and owner, the trip after the vessel sails, and delivery.
import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import {
  compressImage, dealAgree, dealCancel, dealDecline, dealUnagree, myCargo, tripDeliver, tripSail, uploadPhoto,
  type Cargo, type DealState, type Msg, type TripTrader,
} from "./api"

const VesselMapModal = lazy(() => import("./VesselMap").then((m) => ({ default: m.VesselMapModal })))
const MiniMap = lazy(() => import("./VesselMap").then((m) => ({ default: m.MiniMap })))

export type Lang = "en" | "fa" | "ar"

const D = {
  fa: {
    hint: "به توافق رسیدید؟ وقتی هر دو طرف تأیید کنند، درخواست ثبت می‌شود.",
    agree: "✓ توافق کردیم", decline: "✕ توافق نشد", undo: "لغو تأیید",
    waitCaptain: "تو تأیید کردی · منتظر تأیید ناخدا…", waitTrader: "تو تأیید کردی · منتظر تأیید تاجر…",
    otherOkCaptain: "ناخدا توافق را تأیید کرده. اگر موافقی، تو هم تأیید کن.", otherOkTrader: "تاجر توافق را تأیید کرده. اگر موافقی، تو هم تأیید کن.",
    registered: "درخواست ثبت شد", regTrader: "موقعیت زندهٔ لنج تا تحویل بار برایت نمایش داده می‌شود", regOwner: "این تاجر تا تحویل بار، موقعیت لنج را می‌بیند",
    sailing: "لنج در راه است ⚓", liveLoc: "📍 موقعیت زندهٔ لنج", noLoc: "موقعیت لنج هنوز ثبت نشده است",
    cancelReq: "لغو درخواست", cancelAsk: "درخواست لغو شود؟ طرف مقابل خبردار می‌شود.",
    support: "در این سفر برای پشتیبانی و ارتباط با ناخدا می‌توانید با این شماره در ارتباط باشید:",
    delivered: "📦 بار آمادهٔ تحویل است", deliveredLine: "برای تحویل با این شماره تماس بگیرید:", call: "📞 تماس",
    closed: "🔒 پروندهٔ این سفر بسته شد", closedChat: "پروندهٔ این سفر بسته شد — ارسال پیام ممکن نیست.",
    failed: "انجام نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.", sailingErr: "لنج در سفر است. بعد از تحویل بار، درخواست جدید ثبت کنید.",
    youAgreed: "✓ تو توافق را تأیید کردی", otherAgreed: "✓ {n} توافق را تأیید کرد", youUndo: "تو تأییدت را لغو کردی", otherUndo: "{n} تأییدش را لغو کرد",
    sysDecline: "✕ توافق نشد", sysConfirmed: "🤝 درخواست ثبت شد", sysCancel: "✕ درخواست لغو شد", sysSail: "⚓ لنج تکمیل شد و آمادهٔ حرکت است",
    sysDeliver: "📦 بار شما آمادهٔ تحویل است. برای تحویل با این شماره تماس بگیرید: {p}",
    captain: "ناخدا", trader: "تاجر", close: "بستن",
    myCargo: "بارهای من", stReq: "درخواست ثبت شد", stSail: "لنج تکمیل شد · آمادهٔ حرکت", stWay: "در راه", stDeliver: "بار آمادهٔ تحویل",
    chipOpen: "درخواست ثبت شد", chipSail: "در راه", chipDone: "آمادهٔ تحویل", live: "زنده", chat: "💬 گفتگو با ناخدا", photo: "عکس بارگیری",
    sailTitle: "لنج تکمیل شد و آمادهٔ حرکت است؟", sailInfo: "به این تاجرها خبر می‌دهیم", sailSub: "لنج از لیست بقیهٔ تاجرها برداشته می‌شود. این‌ها تا تحویل بار، موقعیت زندهٔ لنج را می‌بینند.",
    sailNone: "هیچ درخواست ثبت‌شده‌ای ندارید. لنج خاموش می‌شود و به کسی خبر داده نمی‌شود.",
    addPhoto: "📷 عکس بارگیری را هم بفرست (اختیاری)", changePhoto: "📷 عوض کردن عکس", sailBtn: "⚓ خاموش کن و خبر بده", offBtn: "خاموش کن", cancel: "انصراف",
    tripTitle: "سفر در جریان", tripTraders: "تاجرهای این سفر", deliverBtn: "📦 بار آمادهٔ تحویل است",
    deliverTitle: "📦 بار آمادهٔ تحویل است", deliverSub: "این پیام برای همهٔ تاجرهای این سفر فرستاده می‌شود", phone: "شمارهٔ تماس برای تحویل", phonePh: "مثلاً 0917 123 4567",
    preview: "پیش‌نمایش پیام", previewText: "بار شما آمادهٔ تحویل است. برای تحویل با این شماره تماس بگیرید:", deliverNote: "ارسال موقعیت قطع می‌شود. پروندهٔ هر تاجر وقتی بسته می‌شود که در «دفتر بار» بارش را تحویل بدهید.",
    sendTo: "ارسال به {n} تاجر", badPhone: "شمارهٔ تماس را درست وارد کنید.", openReqs: "درخواست‌های ثبت‌شده", sentOk: "به {n} تاجر خبر داده شد.",
    codeYours: "کد بار شما — روی بسته‌ها بنویسید", codeOwner: "کد بار این تاجر", regPieces: "بسته ثبت‌شده", gotPieces: "بسته تحویل‌شده",
    stRecv: "بار تحویل لنج شد", stHanded: "بار تحویل صاحبش شد", chipHanded: "✓ تحویل شد", chipPartial: "تحویل بخشی از بار", byLine: "تحویل‌گیرنده: {n}",
    sysConfirmedCode: "🤝 درخواست ثبت شد (کد بار: {c})", sysReceived: "📦 بار {c} تحویل لنج شد ({n} بسته)",
    sysHandedAll: "✓ بار {c} کامل تحویل داده شد ({a} از {b} بسته)", sysHandedPart: "📦 بخشی از بار {c} تحویل داده شد ({a} از {b} بسته)",
    tripItems: "{n} محموله در دفتر بار",
    ago: { now: "همین حالا", m: "{n} دقیقه پیش", h: "{n} ساعت پیش", d: "{n} روز پیش" },
  },
  en: {
    hint: "Did you agree? When both sides confirm, the request is registered.",
    agree: "✓ We agreed", decline: "✕ No deal", undo: "Undo",
    waitCaptain: "You confirmed · waiting for the captain…", waitTrader: "You confirmed · waiting for the trader…",
    otherOkCaptain: "The captain confirmed. If you agree, confirm too.", otherOkTrader: "The trader confirmed. If you agree, confirm too.",
    registered: "Request registered", regTrader: "You can see the vessel's live position until delivery", regOwner: "This trader sees the vessel's position until delivery",
    sailing: "The vessel is on its way ⚓", liveLoc: "📍 Live vessel position", noLoc: "No position recorded yet",
    cancelReq: "Cancel request", cancelAsk: "Cancel the request? The other side will be told.",
    support: "For support and contact with the captain on this trip, you can use this number:",
    delivered: "📦 Cargo ready for delivery", deliveredLine: "For delivery, call:", call: "📞 Call",
    closed: "🔒 This trip is closed", closedChat: "This trip is closed — messaging is not possible.",
    failed: "That did not work. Check your connection and try again.", sailingErr: "The vessel is on a trip. Register a new request after delivery.",
    youAgreed: "✓ You confirmed the deal", otherAgreed: "✓ {n} confirmed the deal", youUndo: "You withdrew your confirmation", otherUndo: "{n} withdrew their confirmation",
    sysDecline: "✕ No deal", sysConfirmed: "🤝 Request registered", sysCancel: "✕ Request cancelled", sysSail: "⚓ The vessel is full and ready to sail",
    sysDeliver: "📦 Your cargo is ready for delivery. Call: {p}",
    captain: "Captain", trader: "Trader", close: "Close",
    myCargo: "My cargo", stReq: "Request registered", stSail: "Vessel full · ready to sail", stWay: "On the way", stDeliver: "Ready for delivery",
    chipOpen: "Registered", chipSail: "On the way", chipDone: "Ready for delivery", live: "Live", chat: "💬 Chat with captain", photo: "Loading photo",
    sailTitle: "Is the vessel full and ready to sail?", sailInfo: "We will tell these traders", sailSub: "The vessel leaves the list for other traders. These traders see its live position until delivery.",
    sailNone: "You have no registered requests. The vessel turns off and nobody is told.",
    addPhoto: "📷 Add a loading photo (optional)", changePhoto: "📷 Change photo", sailBtn: "⚓ Turn off and tell them", offBtn: "Turn off", cancel: "Cancel",
    tripTitle: "Trip in progress", tripTraders: "Traders on this trip", deliverBtn: "📦 Cargo ready for delivery",
    deliverTitle: "📦 Cargo ready for delivery", deliverSub: "This message goes to every trader on this trip", phone: "Phone number for delivery", phonePh: "e.g. +971 50 123 4567",
    preview: "Message preview", previewText: "Your cargo is ready for delivery. For delivery, call:", deliverNote: "Position sharing stops. Each trader's file closes when you hand over their cargo in the ledger.",
    sendTo: "Send to {n} traders", badPhone: "Enter a valid phone number.", openReqs: "Registered requests", sentOk: "{n} traders were told.",
    codeYours: "Your cargo code — write it on the pieces", codeOwner: "This trader's cargo code", regPieces: "pieces recorded", gotPieces: "pieces handed over",
    stRecv: "Cargo handed to the vessel", stHanded: "Cargo handed to you", chipHanded: "✓ Handed over", chipPartial: "Partly handed over", byLine: "Received by: {n}",
    sysConfirmedCode: "🤝 Request registered (cargo code: {c})", sysReceived: "📦 Cargo {c} is on the vessel ({n} pieces)",
    sysHandedAll: "✓ Cargo {c} fully handed over ({a} of {b} pieces)", sysHandedPart: "📦 Part of cargo {c} handed over ({a} of {b} pieces)",
    tripItems: "{n} consignments in the ledger",
    ago: { now: "just now", m: "{n} min ago", h: "{n} h ago", d: "{n} d ago" },
  },
  ar: {
    hint: "هل اتفقتما؟ عندما يؤكد الطرفان، يُسجَّل الطلب.",
    agree: "✓ اتفقنا", decline: "✕ لم نتفق", undo: "إلغاء التأكيد",
    waitCaptain: "أكّدتَ · بانتظار تأكيد القبطان…", waitTrader: "أكّدتَ · بانتظار تأكيد التاجر…",
    otherOkCaptain: "أكّد القبطان الاتفاق. إذا وافقت فأكّد أيضاً.", otherOkTrader: "أكّد التاجر الاتفاق. إذا وافقت فأكّد أيضاً.",
    registered: "تم تسجيل الطلب", regTrader: "ترى موقع السفينة المباشر حتى التسليم", regOwner: "يرى هذا التاجر موقع السفينة حتى التسليم",
    sailing: "السفينة في الطريق ⚓", liveLoc: "📍 موقع السفينة المباشر", noLoc: "لم يُسجَّل موقع بعد",
    cancelReq: "إلغاء الطلب", cancelAsk: "إلغاء الطلب؟ سيُبلَّغ الطرف الآخر.",
    support: "للدعم والتواصل مع القبطان في هذه الرحلة يمكنك الاتصال بهذا الرقم:",
    delivered: "📦 الشحنة جاهزة للتسليم", deliveredLine: "للتسليم اتصل بالرقم:", call: "📞 اتصال",
    closed: "🔒 أُغلق ملف هذه الرحلة", closedChat: "أُغلق ملف هذه الرحلة — لا يمكن المراسلة.",
    failed: "لم يتم ذلك. تحقق من الاتصال وحاول مجدداً.", sailingErr: "السفينة في رحلة. سجّل طلباً جديداً بعد التسليم.",
    youAgreed: "✓ أكّدتَ الاتفاق", otherAgreed: "✓ {n} أكّد الاتفاق", youUndo: "ألغيتَ تأكيدك", otherUndo: "{n} ألغى تأكيده",
    sysDecline: "✕ لم نتفق", sysConfirmed: "🤝 تم تسجيل الطلب", sysCancel: "✕ أُلغي الطلب", sysSail: "⚓ اكتملت السفينة وجاهزة للإبحار",
    sysDeliver: "📦 شحنتك جاهزة للتسليم. اتصل: {p}",
    captain: "القبطان", trader: "التاجر", close: "إغلاق",
    myCargo: "شحناتي", stReq: "تم تسجيل الطلب", stSail: "اكتملت السفينة · جاهزة للإبحار", stWay: "في الطريق", stDeliver: "جاهزة للتسليم",
    chipOpen: "مسجّل", chipSail: "في الطريق", chipDone: "جاهزة للتسليم", live: "مباشر", chat: "💬 محادثة القبطان", photo: "صورة التحميل",
    sailTitle: "هل اكتملت السفينة وجاهزة للإبحار؟", sailInfo: "سنبلغ هؤلاء التجار", sailSub: "تُزال السفينة من قائمة باقي التجار. يرى هؤلاء موقعها المباشر حتى التسليم.",
    sailNone: "ليس لديك طلبات مسجّلة. ستتوقف السفينة ولن يُبلَّغ أحد.",
    addPhoto: "📷 أضف صورة التحميل (اختياري)", changePhoto: "📷 تغيير الصورة", sailBtn: "⚓ أوقف وأبلغهم", offBtn: "إيقاف", cancel: "إلغاء",
    tripTitle: "رحلة جارية", tripTraders: "تجار هذه الرحلة", deliverBtn: "📦 الشحنة جاهزة للتسليم",
    deliverTitle: "📦 الشحنة جاهزة للتسليم", deliverSub: "تُرسل هذه الرسالة لكل تجار هذه الرحلة", phone: "رقم الاتصال للتسليم", phonePh: "مثلاً ‎+971 50 123 4567",
    preview: "معاينة الرسالة", previewText: "شحنتك جاهزة للتسليم. للتسليم اتصل بالرقم:", deliverNote: "يتوقف إرسال الموقع. يُغلق ملف كل تاجر عند تسليم شحنته في الدفتر.",
    sendTo: "إرسال إلى {n} تاجر", badPhone: "أدخل رقم هاتف صحيحاً.", openReqs: "الطلبات المسجّلة", sentOk: "تم إبلاغ {n} تاجر.",
    codeYours: "رمز شحنتك — اكتبه على الطرود", codeOwner: "رمز شحنة هذا التاجر", regPieces: "طرد مسجّل", gotPieces: "طرد مسلّم",
    stRecv: "سُلّمت الشحنة للسفينة", stHanded: "سُلّمت الشحنة لك", chipHanded: "✓ سُلّمت", chipPartial: "سُلّم جزء منها", byLine: "المستلم: {n}",
    sysConfirmedCode: "🤝 تم تسجيل الطلب (رمز الشحنة: {c})", sysReceived: "📦 الشحنة {c} على السفينة ({n} طرد)",
    sysHandedAll: "✓ سُلّمت الشحنة {c} كاملة ({a} من {b} طرد)", sysHandedPart: "📦 سُلّم جزء من الشحنة {c} ({a} من {b} طرد)",
    tripItems: "{n} شحنة في الدفتر",
    ago: { now: "الآن", m: "قبل {n} د", h: "قبل {n} س", d: "قبل {n} ي" },
  },
}
export const dealText = (lang: Lang) => D[lang]

const fill = (s: string, n: string | number) => s.replace("{n}", String(n)).replace("{p}", String(n))
const num = (n: number, lang: Lang) => (lang === "en" ? String(n) : n.toLocaleString(lang === "fa" ? "fa-IR" : "ar"))
export function ago(iso: string | null | undefined, lang: Lang) {
  if (!iso) return ""
  const t = D[lang].ago
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (m < 1) return t.now
  if (m < 60) return fill(t.m, num(m, lang))
  const h = Math.round(m / 60)
  if (h < 48) return fill(t.h, num(h, lang))
  return fill(t.d, num(Math.round(h / 24), lang))
}
const day = (iso: string | null | undefined, lang: Lang) =>
  iso ? new Date(iso).toLocaleString(lang === "fa" ? "fa-IR" : lang === "ar" ? "ar" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""
const tel = (p: string) => "tel:" + p.replace(/[^\d+]/g, "")
const Phone = ({ p }: { p: string }) => <bdi dir="ltr">{p}</bdi>
const CodeTag = ({ c }: { c: string }) => <bdi dir="ltr" className="dl-codetag">{c}</bdi>
/** Fill {x} slots with nodes. */
function tpl(s: string, v: Record<string, ReactNode>): ReactNode {
  return s.split(/(\{\w\})/).map((part, i) => {
    const m = part.match(/^\{(\w)\}$/)
    return m ? <span key={i}>{v[m[1]]}</span> : part
  })
}
const bare = (s: string) => s.replace(/[\u2066-\u2069]/g, "")

/** A system line in the chat (request events). */
export function sysLine(lang: Lang, m: Msg, mine: boolean, other: string): ReactNode {
  const t = D[lang]
  switch (m.kind) {
    case "sys_agree": return mine ? t.youAgreed : fill(t.otherAgreed, other)
    case "sys_unagree": return mine ? t.youUndo : fill(t.otherUndo, other)
    case "sys_decline": return t.sysDecline
    case "sys_confirmed": {
      const c = bare(m.body).match(/(\d+-\d+)/)
      return c ? tpl(t.sysConfirmedCode, { c: <CodeTag c={c[1]} /> }) : t.sysConfirmed
    }
    case "sys_received": {
      const x = bare(m.body).match(/(\d+-\d+)\D+(\d+)/)
      return x ? tpl(t.sysReceived, { c: <CodeTag c={x[1]} />, n: num(Number(x[2]), lang) }) : bare(m.body)
    }
    case "sys_handed": {
      const b = bare(m.body)
      const x = b.match(/(\d+-\d+)\D+(\d+)\/(\d+)/)
      if (!x) return b
      return tpl(x[2] === x[3] ? t.sysHandedAll : t.sysHandedPart, { c: <CodeTag c={x[1]} />, a: num(Number(x[2]), lang), b: num(Number(x[3]), lang) })
    }
    case "sys_cancel": return t.sysCancel
    case "sys_sail": return t.sysSail
    case "sys_deliver": {
      const p = (m.body.split(": ").pop() ?? "").replace(/[\u2066-\u2069]/g, "")
      const [a] = t.sysDeliver.split("{p}")
      return <>{a}<Phone p={p} /></>
    }
    case "sys_paid": {
      const x = bare(m.body).match(/([\d,]+)\D+(\d+-\d+)/)
      if (!x || lang === "fa") return bare(m.body)
      return lang === "ar" ? `💳 تم تسجيل دفعة: ${x[1]} تومان (الشحنة ${x[2]})` : `💳 Payment recorded: ${x[1]} toman (cargo ${x[2]})`
    }
    default: return m.body
  }
}
export const isSys = (m: Msg) => !!m.kind && m.kind !== "text"

/** Banner at the top of a chat once the request is registered (support number, trip state, delivery). */
export function DealBanner({ lang, state }: { lang: Lang; state: DealState | null }) {
  const t = D[lang]
  if (!state || state.status !== "confirmed") return null
  const delivered = state.trip_status === "delivered"
  const sailing = state.trip_status === "sailing"
  const closed = delivered && (!state.cargo || state.cargo.status === "delivered")
  return (
    <div className={`dl-banner ${delivered ? "done" : ""}`}>
      <div className="dl-banner-top">
        <span className="dl-ico">{delivered ? "📦" : sailing ? "⚓" : "🤝"}</span>
        <div>
          <b>{closed && state.cargo ? t.stHanded : delivered ? t.delivered : sailing ? t.sailing : t.registered}</b>
          {!delivered && <small>{state.me === "trader" ? t.regTrader : t.regOwner}</small>}
        </div>
      </div>
      {state.cargo && (
        <div className="dl-code-box">
          <span>{state.me === "trader" ? t.codeYours : t.codeOwner}</span>
          <bdi dir="ltr" className="lg-code">{state.cargo.code}</bdi>
        </div>
      )}
      {state.cargo && state.cargo.pieces != null && (
        <small className="dl-sub">
          {num(state.cargo.pieces, lang)} {t.regPieces}
          {state.cargo.delivered_pieces > 0 && ` · ${num(state.cargo.delivered_pieces, lang)} ${t.gotPieces}`}
        </small>
      )}
      {delivered && !closed && state.delivery && (
        <div className="dl-line">
          <span>{t.deliveredLine} <Phone p={state.delivery.phone} /></span>
          {state.me === "trader" && <a className="dl-call" href={tel(state.delivery.phone)}>{t.call}</a>}
        </div>
      )}
      {!delivered && state.me === "trader" && state.support?.phone && (
        <div className="dl-line">
          <span>{t.support} <b>{state.support.name}</b> <Phone p={state.support.phone} /></span>
          <a className="dl-call" href={tel(state.support.phone)}>{t.call}</a>
        </div>
      )}
      {closed && <small className="dl-closed">{t.closed}</small>}
    </div>
  )
}

/** The two fixed buttons at the bottom of the chat, and the request states after them. */
export function DealDock({ lang, conv, state, onState }: { lang: Lang; conv: string; state: DealState | null; onState: (s: DealState) => void }) {
  const t = D[lang]
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const [map, setMap] = useState(false)
  if (!state) return null
  const run = async (fn: (c: string) => Promise<DealState>) => {
    setBusy(true)
    setErr("")
    try {
      onState(await fn(conv))
    } catch (e) {
      console.error(e)
      setErr(String((e as { message?: string })?.message ?? "").includes("trip_sailing") ? t.sailingErr : t.failed)
    } finally {
      setBusy(false)
    }
  }
  const mineOk = state.me === "trader" ? state.trader_ok : state.owner_ok
  const otherOk = state.me === "trader" ? state.owner_ok : state.trader_ok
  let body: ReactNode = null
  if (state.status === "confirmed") {
    if (state.trip_status === "delivered") return null
    body = (
      <>
        {state.me === "trader" && (
          <div className="dl-row">
            <button type="button" className="dl-btn gold" disabled={!state.location} onClick={() => setMap(true)}>
              {state.location ? `${t.liveLoc} (${ago(state.location.at, lang)})` : t.noLoc}
            </button>
          </div>
        )}
        {state.trip_status === "open" && (
          <button type="button" className="dl-link" disabled={busy} onClick={() => window.confirm(t.cancelAsk) && run(dealCancel)}>{t.cancelReq}</button>
        )}
      </>
    )
  } else if (state.listing_active) {
    body = mineOk ? (
      <>
        <div className="dl-wait"><span className="dl-dot" />{state.me === "trader" ? t.waitCaptain : t.waitTrader}</div>
        <div className="dl-row"><button type="button" className="dl-btn ghost" disabled={busy} onClick={() => run(dealUnagree)}>{t.undo}</button></div>
      </>
    ) : (
      <>
        <div className="dl-hint">{otherOk ? (state.me === "trader" ? t.otherOkCaptain : t.otherOkTrader) : t.hint}</div>
        <div className="dl-row">
          <button type="button" className="dl-btn ok" disabled={busy} onClick={() => run(dealAgree)}>{t.agree}</button>
          <button type="button" className="dl-btn no" disabled={busy} onClick={() => run(dealDecline)}>{t.decline}</button>
        </div>
      </>
    )
  }
  if (!body) return null
  return (
    <div className="dl-dock">
      {map && state.location && (
        <Suspense fallback={<div className="vmap-modal" />}>
          <VesselMapModal lat={state.location.lat} lon={state.location.lon} title={state.vessel} sub={ago(state.location.at, lang)} close={t.close} onClose={() => setMap(false)} />
        </Suspense>
      )}
      {body}
      {err && <p className="dl-err">{err}</p>}
    </div>
  )
}

/* ---------------- trader: «بارهای من» ---------------- */
export function CargoSection({ lang, onChat, live, empty }: { lang: Lang; onChat: (conv: string) => void; live?: boolean; empty?: ReactNode }) {
  const t = D[lang]
  const [rows, setRows] = useState<Cargo[]>([])
  // live: only files still open (closed ones are in the archive)
  const load = useCallback(() => myCargo().then((r) => setRows(live ? r.filter((c) => (c.code ? c.item_status !== "delivered" : c.trip_status !== "delivered")) : r)).catch(() => {}), [live])
  useEffect(() => {
    load()
    const i = setInterval(() => document.visibilityState === "visible" && load(), 60000)
    const vis = () => document.visibilityState === "visible" && load()
    document.addEventListener("visibilitychange", vis)
    return () => {
      clearInterval(i)
      document.removeEventListener("visibilitychange", vis)
    }
  }, [load])
  if (!rows.length) return <>{empty ?? null}</>
  return (
    <div className="dl-cargo">
      {!live && <div className="results-heading"><h2>{t.myCargo}</h2><span>{rows.length}</span></div>}
      {rows.map((c) => <CargoCard key={c.deal_id} c={c} lang={lang} onChat={onChat} />)}
    </div>
  )
}

function CargoCard({ c, lang, onChat }: { c: Cargo; lang: Lang; onChat: (conv: string) => void }) {
  const t = D[lang]
  const arrived = c.trip_status === "delivered"
  const sailing = c.trip_status === "sailing"
  const hasItem = !!c.code
  const handed = hasItem ? c.item_status === "delivered" : arrived
  const partial = hasItem && !handed && (c.delivered_pieces ?? 0) > 0
  const received = hasItem && c.item_status !== "reserved"
  const chip = handed ? (hasItem ? t.chipHanded : t.chipDone) : partial ? t.chipPartial : arrived ? t.chipDone : sailing ? t.chipSail : t.chipOpen
  const steps: [string, boolean, string, boolean?][] = [
    [t.stReq, true, day(c.confirmed_at, lang)],
    ...(hasItem ? [[t.stRecv, received || sailing || arrived, day(c.received_at, lang)] as [string, boolean, string]] : []),
    [t.stSail, sailing || arrived, day(c.started_at, lang)],
    [t.stWay, arrived, "", sailing],
    [t.stDeliver, arrived, day(c.delivered_at, lang), false],
    ...(hasItem ? [[t.stHanded, handed, day(c.item_delivered_at, lang), arrived && !handed] as [string, boolean, string, boolean]] : []),
  ]
  return (
    <article className={`dl-card ${handed ? "done" : ""}`}>
      <div className="dl-card-head">
        <img src={c.photo_url || "/icon-192.png"} alt="" />
        <div>
          <strong>{c.vessel_name}</strong>
          <small>{c.position} ← {c.destination}{c.owner_name ? ` · ${c.owner_name}` : ""}</small>
        </div>
        <span className={`dl-chip ${handed || arrived ? "done" : sailing || partial ? "sail" : ""}`}>{chip}</span>
      </div>
      {hasItem && (
        <div className={`lg-bigcode ${handed ? "mint" : ""}`}>
          <span>{t.codeYours}</span>
          <bdi dir="ltr" className="lg-code big">{c.code}</bdi>
        </div>
      )}
      {hasItem && c.pieces != null && (
        <div className="lg-stats two">
          <div><b>{num(c.pieces, lang)}</b><span>{t.regPieces}</span></div>
          <div><b className="mint">{num(c.delivered_pieces ?? 0, lang)}</b><span>{t.gotPieces}</span></div>
        </div>
      )}
      {!arrived && c.lat != null && c.lon != null && (
        <div className="dl-map">
          <Suspense fallback={<div className="vmap-mini" />}><MiniMap lat={c.lat} lon={c.lon} /></Suspense>
          <span className="dl-live">● {t.live} ({ago(c.loc_at, lang)})</span>
        </div>
      )}
      {arrived && !handed && c.delivery_phone && (
        <div className="dl-deliver">
          <span>{t.delivered}. {t.deliveredLine} <Phone p={c.delivery_phone} /></span>
          <a className="dl-btn ok" href={tel(c.delivery_phone)}>{t.call} <Phone p={c.delivery_phone} /></a>
        </div>
      )}
      <ol className="dl-steps">
        {steps.map(([label, ok, when, now]) => (
          <li key={label} className={ok ? "ok" : now ? "now" : ""}>
            <span>{label}</span>
            {when && ok && <small>{when}</small>}
          </li>
        ))}
      </ol>
      {handed && c.recipient && <small className="dl-sub">{fill(t.byLine, c.recipient)}</small>}
      {c.item_photo && <a href={c.item_photo} target="_blank" rel="noreferrer"><img className="dl-photo" src={c.item_photo} alt="" /></a>}
      {c.trip_photo && <a href={c.trip_photo} target="_blank" rel="noreferrer"><img className="dl-photo" src={c.trip_photo} alt={t.photo} /></a>}
      {!arrived && c.support_phone && (
        <div className="dl-support">
          <span>{t.support} <b>{c.support_name}</b> <Phone p={c.support_phone} /></span>
          <a className="dl-call" href={tel(c.support_phone)}>{t.call}</a>
        </div>
      )}
      {handed ? <p className="dl-closed">{t.closed}</p> : <button type="button" className="dl-btn ghost" onClick={() => onChat(c.conversation_id)}>{t.chat}</button>}
    </article>
  )
}

/* ---------------- owner: turn off (= full, ready to sail) ---------------- */
export function SailSheet({ lang, traders, onCancel, onDone }: { lang: Lang; traders: TripTrader[]; onCancel: () => void; onDone: (told: number) => void }) {
  const t = D[lang]
  const [blob, setBlob] = useState<Blob | null>(null)
  const [preview, setPreview] = useState("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const has = traders.length > 0
  async function go() {
    setBusy(true)
    setErr("")
    try {
      const url = has && blob ? await uploadPhoto(blob) : null
      onDone(await tripSail(url))
    } catch (e) {
      console.error(e)
      setErr(t.failed)
      setBusy(false)
    }
  }
  return createPortal(
    <div className="dl-sheet-wrap" role="dialog" aria-modal="true" dir={lang === "en" ? "ltr" : "rtl"}>
      <div className="dl-dim" onClick={busy ? undefined : onCancel} />
      <div className="dl-sheet">
        <div className="dl-grab" />
        <h3>{t.sailTitle}</h3>
        {has ? (
          <>
            <div className="dl-opt">
              <span className="dl-opt-ico">⚓</span>
              <div>
                <b>{t.sailInfo}</b>
                <small>{t.sailSub}</small>
                <div className="dl-chips">{traders.map((x) => <span key={x.conversation_id}>{x.name || x.company || "—"}</span>)}</div>
              </div>
            </div>
            <label className="dl-photo-pick">
              <input type="file" accept="image/*" onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const b = await compressImage(f)
                setBlob(b)
                setPreview(URL.createObjectURL(b))
              }} />
              {preview ? <><img src={preview} alt="" /> {t.changePhoto}</> : t.addPhoto}
            </label>
          </>
        ) : (
          <p className="dl-note">{t.sailNone}</p>
        )}
        {err && <p className="dl-err">{err}</p>}
        <div className="dl-row">
          <button type="button" className="dl-btn gold" disabled={busy} onClick={go}>{busy ? <span className="spin" /> : has ? t.sailBtn : t.offBtn}</button>
          <button type="button" className="dl-btn ghost narrow" disabled={busy} onClick={onCancel}>{t.cancel}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ---------------- owner: trip panel and delivery ---------------- */
export function TripPanel({ lang, status, traders, items = 0, startedAt, onDeliver }: {
  lang: Lang; status: "open" | "sailing"; traders: TripTrader[]; items?: number; startedAt: string | null; onDeliver: () => void
}) {
  const t = D[lang]
  if (!traders.length && !items) return null
  return (
    <div className={`dl-trip ${status}`}>
      <div className="dl-trip-head">
        <span className="dl-ico">{status === "sailing" ? "⚓" : "🤝"}</span>
        <div>
          <b>{status === "sailing" ? t.tripTitle : t.openReqs}</b>
          {status === "sailing" && startedAt && <small>{ago(startedAt, lang)}</small>}
        </div>
      </div>
      {traders.length > 0 && <small className="dl-sub">{t.tripTraders}</small>}
      <div className="dl-chips">{traders.map((x) => <span key={x.conversation_id}>{x.code && <CodeTag c={x.code} />} {x.name || x.company || "—"}</span>)}</div>
      {items > 0 && <small className="dl-sub">📒 {fill(t.tripItems, num(items, lang))}</small>}
      {status === "sailing" && <button type="button" className="dl-btn gold" onClick={onDeliver}>{t.deliverBtn}</button>}
    </div>
  )
}

export function DeliverSheet({ lang, traders, onCancel, onDone }: { lang: Lang; traders: TripTrader[]; onCancel: () => void; onDone: (told: number) => void }) {
  const t = D[lang]
  const [phone, setPhone] = useState("") // never pre-filled: the owner types the delivery number each time
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState("")
  const ok = phone.replace(/[^\d]/g, "").length >= 5
  async function go() {
    if (!ok) return setErr(t.badPhone)
    setBusy(true)
    setErr("")
    try {
      onDone(await tripDeliver(phone.trim()))
    } catch (e) {
      console.error(e)
      setErr(String((e as { message?: string })?.message ?? "").includes("bad_phone") ? t.badPhone : t.failed)
      setBusy(false)
    }
  }
  return createPortal(
    <div className="dl-sheet-wrap" role="dialog" aria-modal="true" dir={lang === "en" ? "ltr" : "rtl"}>
      <div className="dl-dim" onClick={busy ? undefined : onCancel} />
      <div className="dl-sheet">
        <div className="dl-grab" />
        <h3>{t.deliverTitle}</h3>
        <p className="dl-note">{t.deliverSub}</p>
        <label className="dl-field">
          <span>{t.phone}</span>
          <input type="tel" dir="ltr" inputMode="tel" value={phone} placeholder={t.phonePh} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <span className="dl-sub">{t.preview}</span>
        <div className="dl-preview">{t.previewText} <b><Phone p={phone.trim() || "…"} /></b></div>
        <div className="dl-chips">{traders.map((x) => <span key={x.conversation_id}>{x.name || x.company || "—"}</span>)}</div>
        <small className="dl-note">{t.deliverNote}</small>
        {err && <p className="dl-err">{err}</p>}
        <div className="dl-row">
          <button type="button" className="dl-btn gold" disabled={busy || !ok} onClick={go}>{busy ? <span className="spin" /> : fill(t.sendTo, num(traders.length, lang))}</button>
          <button type="button" className="dl-btn ghost narrow" disabled={busy} onClick={onCancel}>{t.cancel}</button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
