import { useCallback, useEffect, useRef, useState } from "react"
import {
  dealState, enablePush, isIOS, listTraders, loadMessages, markRead, myConversations, ownerStartConversation, pushState, sendMessage, startConversation, subscribeMessages,
  type Conv, type DealState, type Msg, type PushState, type TraderRow,
} from "./api"
import { DealBanner, DealDock, dealText, isSys, sysLine } from "./deal"
import { workFieldLabel } from "./onboarding"

type Lang = "en" | "fa" | "ar"
const T = {
  en: { chats: "Chats", none: "No conversations yet.", noneTrader: "Open a vessel and tap “Chat with captain”.", write: "Write a message…", send: "Send", back: "Back", field: "Field of work", company: "Company", country: "Country", vessel: "Vessel", captain: "Captain", trader: "Trader", position: "Position", you: "You", empty: "Say hello and describe your cargo.", fail: "Could not send. Check your connection and try again.", startFail: "Could not open the chat. Try again.", loading: "Loading…", inactive: "This vessel is inactive — messaging is paused until it is active again.", newMsg: "Message a trader", pick: "Choose a trader", noTraders: "No traders yet.", needActive: "Activate your vessel to message traders." },
  fa: { chats: "گفتگوها", none: "هنوز گفتگویی ندارید.", noneTrader: "یک شناور را باز کنید و «گفتگو با ناخدا» را بزنید.", write: "پیام بنویسید…", send: "ارسال", back: "بازگشت", field: "حوزهٔ کاری", company: "شرکت", country: "کشور", vessel: "شناور", captain: "ناخدا", trader: "تاجر", position: "موقعیت", you: "شما", empty: "سلام کنید و بارتان را توضیح دهید.", fail: "ارسال نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.", startFail: "گفتگو باز نشد. دوباره امتحان کنید.", loading: "در حال بارگذاری…", inactive: "این لنج غیرفعال است — تا زمان فعال شدن، ارسال پیام ممکن نیست.", newMsg: "پیام به تاجران", pick: "یک تاجر انتخاب کنید", noTraders: "هنوز تاجری ثبت‌نام نکرده است.", needActive: "برای پیام دادن به تاجران، اول شناور خود را فعال کنید." },
  ar: { chats: "المحادثات", none: "لا توجد محادثات بعد.", noneTrader: "افتح سفينة واضغط «محادثة مع القبطان».", write: "اكتب رسالة…", send: "إرسال", back: "رجوع", field: "مجال العمل", company: "الشركة", country: "الدولة", vessel: "السفينة", captain: "القبطان", trader: "تاجر", position: "الموقع", you: "أنت", empty: "ألقِ التحية واشرح شحنتك.", fail: "تعذّر الإرسال. تحقق من الاتصال وحاول مجدداً.", startFail: "تعذّر فتح المحادثة. حاول مجدداً.", loading: "جارٍ التحميل…", inactive: "هذه السفينة غير نشطة — المراسلة متوقفة حتى تنشيطها.", newMsg: "راسل تاجراً", pick: "اختر تاجراً", noTraders: "لا يوجد تجار بعد.", needActive: "فعّل سفينتك لتتمكن من مراسلة التجار." },
}

/** Total unread messages, kept live. */
export function useUnread(enabled: boolean): [number, () => void] {
  const [n, setN] = useState(0)
  const refresh = useCallback(() => {
    if (!enabled) return
    myConversations().then((c) => setN(c.reduce((a, x) => a + Number(x.unread), 0))).catch(() => {})
  }, [enabled])
  useEffect(() => {
    if (!enabled) return
    refresh()
    const off = subscribeMessages(refresh)
    const vis = () => document.visibilityState === "visible" && refresh()
    document.addEventListener("visibilitychange", vis)
    return () => {
      off()
      document.removeEventListener("visibilitychange", vis)
    }
  }, [enabled, refresh])
  return [n, refresh]
}

const time = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleTimeString(lang === "fa" ? "fa-IR" : lang === "ar" ? "ar" : "en-GB", { hour: "2-digit", minute: "2-digit" })

export default function Chat({
  lang, userId, role, canMessage, startListing, openConv, onClose, countryLabel,
}: {
  openConv?: string
  role: "owner" | "trader"
  canMessage?: boolean
  lang: Lang
  userId: string
  startListing?: string
  onClose: () => void
  countryLabel: (c: string) => string
}) {
  const t = T[lang]
  const [convs, setConvs] = useState<Conv[] | null>(null)
  const [active, setActive] = useState<Conv | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [draft, setDraft] = useState("")
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState<TraderRow[] | null>(null)
  const [deal, setDeal] = useState<DealState | null>(null)
  const loadDeal = useCallback((id: string) => {
    dealState(id).then((d) => activeId.current === id && setDeal(d)).catch(() => {})
  }, [])
  const activeId = useRef<string | null>(null)
  const end = useRef<HTMLDivElement>(null)

  const reload = useCallback(async () => {
    try {
      const c = await myConversations()
      setConvs(c)
      return c
    } catch (e) {
      console.error(e)
      setConvs([])
      return []
    }
  }, [])

  async function open(c: Conv) {
    setActive(c)
    activeId.current = c.id
    setMsgs([])
    setErr("")
    setDeal(null)
    loadDeal(c.id)
    try {
      setMsgs(await loadMessages(c.id))
      await markRead(c.id)
      reload()
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    ;(async () => {
      const list = await reload()
      if (openConv) {
        const c = list.find((x) => x.id === openConv)
        if (c) open(c)
      }
      if (startListing) {
        try {
          const id = await startConversation(startListing)
          const fresh = await reload()
          const c = fresh.find((x) => x.id === id) ?? list.find((x) => x.id === id)
          if (c) open(c)
        } catch (e) {
          console.error(e)
          setErr(t.startFail)
        }
      }
    })()
    const off = subscribeMessages((m) => {
      if (m.conversation_id === activeId.current) {
        setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]))
        if (isSys(m)) loadDeal(m.conversation_id)
        if (m.sender_id !== userId) markRead(m.conversation_id).catch(() => {})
      }
      reload()
    })
    return off
  }, [])

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" })
  }, [msgs.length, active?.id])
  // keep the request state (and the vessel's live position) fresh while a chat is open
  useEffect(() => {
    if (!active) return
    const i = setInterval(() => document.visibilityState === "visible" && loadDeal(active.id), 60000)
    return () => clearInterval(i)
  }, [active?.id])
  const onDeal = async (d: DealState) => {
    setDeal(d)
    if (active) setMsgs(await loadMessages(active.id).catch(() => msgs))
    reload()
  }

  async function openPicker() {
    setErr("")
    try {
      const rows = await listTraders()
      if (!rows.length) setErr(t.noTraders)
      setPicker(rows)
    } catch (e) {
      console.error(e)
      setErr(t.needActive)
    }
  }
  async function writeTo(tr: TraderRow) {
    try {
      const id = await ownerStartConversation(tr.id)
      const fresh = await reload()
      const c = fresh.find((x) => x.id === id)
      setPicker(null)
      if (c) open(c)
      else {
        // empty conversations are hidden from the owner's list until the first message: open it directly
        open({ id, listing_id: "", vessel_name: "", listing_active: true, last_at: null, last_body: null, unread: 0, me: "owner",
          other: { name: tr.name, company: tr.company, work_field: tr.work_field, country: tr.country, vessel_name: null, role: "trader" } })
      }
    } catch (e) {
      console.error(e)
      setErr(t.needActive)
    }
  }

  async function send() {
    const body = draft.trim()
    if (!body || !active || busy) return
    setBusy(true)
    setErr("")
    try {
      const id = await sendMessage(active.id, body)
      setDraft("")
      setMsgs((x) => (x.some((y) => y.id === id) ? x : [...x, { id, conversation_id: active.id, sender_id: userId, body, created_at: new Date().toISOString(), read_at: null }]))
      reload()
    } catch (e) {
      console.error(e)
      setErr(String((e as { message?: string })?.message ?? "").includes("listing_inactive") ? t.inactive : t.fail)
    } finally {
      setBusy(false)
    }
  }

  const blocked = !!active && (deal ? !deal.can_chat : active.listing_active === false)
  const who = (c: Conv) => (c.me === "owner" ? c.other.name : c.other.vessel_name || c.other.name) || "—"
  const info = (c: Conv) =>
    c.me === "owner"
      ? [
          [t.field, workFieldLabel(lang, c.other.work_field)],
          [t.company, c.other.company],
          [t.country, c.other.country ? countryLabel(c.other.country) : ""],
        ]
      : [
          [t.vessel, c.other.vessel_name],
          [t.captain, c.other.name],
          [t.position, [c.listing_position, c.listing_country ? countryLabel(c.listing_country) : ""].filter(Boolean).join("، ")],
        ]

  return (
    <div className="chat-screen">
      <div className="chat-head">
        <button type="button" onClick={() => (active ? (setActive(null), (activeId.current = null), reload()) : onClose())} aria-label={t.back}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="chat-back"><path d="m9 5 7 7-7 7" /></svg>
        </button>
        <h2>{active ? who(active) : t.chats}</h2>
        {active && <button type="button" className="chat-close" onClick={onClose}>✕</button>}
      </div>

      {!active && role === "owner" && (
        <div className="chat-newbar">
          {canMessage ? (
            <button type="button" className="dashboard-primary" onClick={openPicker}>{t.newMsg}</button>
          ) : (
            <p className="chat-err">{t.inactive}</p>
          )}
        </div>
      )}
      {!active && picker && (
        <div className="chat-list chat-picker">
          <p className="chat-note">{t.pick}</p>
          {picker.map((tr) => (
            <button type="button" key={tr.id} className="chat-item" onClick={() => writeTo(tr)}>
              <span className="chat-avatar">{((tr.name ?? "?")[0] ?? "?").toUpperCase()}</span>
              <span className="chat-item-main">
                <strong>{tr.name || "—"}</strong>
                <small>{[workFieldLabel(lang, tr.work_field), tr.company].filter(Boolean).join(" · ")}</small>
              </span>
            </button>
          ))}
          <button type="button" className="chat-item" onClick={() => setPicker(null)}>{t.back}</button>
        </div>
      )}
      {!active && !picker && (
        <div className="chat-list">
          {convs === null && <p className="chat-note">{t.loading}</p>}
          {convs && convs.length === 0 && <p className="chat-note">{err || t.none}</p>}
          {convs?.map((c) => (
            <button type="button" key={c.id} className="chat-item" onClick={() => open(c)}>
              <span className="chat-avatar">{(who(c)[0] ?? "?").toUpperCase()}</span>
              <span className="chat-item-main">
                <strong>{who(c)}</strong>
                <small>
                  {c.me === "owner"
                    ? [workFieldLabel(lang, c.other.work_field), c.other.company].filter(Boolean).join(" · ")
                    : c.vessel_name}
                </small>
                <em>{c.last_body ?? ""}</em>
              </span>
              {Number(c.unread) > 0 && <b className="chat-badge">{c.unread}</b>}
            </button>
          ))}
        </div>
      )}

      {active && (
        <>
          <div className="chat-info">
            {info(active).filter(([, v]) => v).map(([k, v]) => (
              <span key={k as string}><small>{k}</small> {v}</span>
            ))}
          </div>
          <DealBanner lang={lang} state={deal} />
          <div className="chat-thread">
            {msgs.length === 0 && <p className="chat-note">{t.empty}</p>}
            {msgs.map((m) =>
              isSys(m) ? (
                <div key={m.id} className={`msg-sys ${m.kind}`}>
                  <span>{sysLine(lang, m, m.sender_id === userId, who(active))}</span>
                  <small>{time(m.created_at, lang)}</small>
                </div>
              ) : (
                <div key={m.id} className={`msg ${m.sender_id === userId ? "mine" : ""}`}>
                  <span dir="auto">{m.body}</span>
                  <small>{time(m.created_at, lang)}</small>
                </div>
              ),
            )}
            <div ref={end} />
          </div>
          {err && <p className="chat-err">{err}</p>}
          {blocked && !(deal?.status === "confirmed" && deal.trip_status === "delivered") && <p className="chat-err">{t.inactive}</p>}
          {blocked && deal?.status === "confirmed" && deal.trip_status === "delivered" && <p className="chat-err">{dealText(lang).closedChat}</p>}
          <DealDock lang={lang} conv={active.id} state={deal} onState={onDeal} />
          <form className="chat-compose" onSubmit={(e) => { e.preventDefault(); send() }}>
            <textarea
              value={draft}
              rows={1}
              maxLength={2000}
              placeholder={t.write}
              disabled={blocked}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
            />
            <button type="submit" disabled={!draft.trim() || busy || blocked}>{t.send}</button>
          </form>
        </>
      )}
    </div>
  )
}

/* ---------- notifications are mandatory ---------- */
const G = {
  en: { title: "Turn on notifications", body: "Notifications are required so you never miss a message from a captain or a trader.", enable: "Enable notifications", denied: "Notifications are blocked. Open your phone settings, allow notifications for this application, then come back and tap the button.", again: "I enabled it — check again", install: "To receive notifications on iPhone, install the application first: tap the Share button in Safari, choose “Add to Home Screen”, then open it from the new icon.", unsupported: "This browser does not support notifications. Please open the application in Safari (installed on the Home Screen) or in Chrome." },
  fa: { title: "نوتیفیکیشن را روشن کنید", body: "برای اینکه پیام ناخداها و تاجران را از دست ندهید، روشن بودن نوتیفیکیشن الزامی است.", enable: "فعال‌سازی نوتیفیکیشن", denied: "نوتیفیکیشن مسدود است. تنظیمات گوشی را باز کنید، نوتیفیکیشن این اپلیکیشن را مجاز کنید و برگردید و دکمه را بزنید.", again: "فعال کردم — دوباره بررسی کن", install: "برای دریافت نوتیفیکیشن در آیفون، اول اپلیکیشن را نصب کنید: در Safari دکمهٔ Share را بزنید، «Add to Home Screen» را انتخاب کنید و از آیکون جدید باز کنید.", unsupported: "این مرورگر نوتیفیکیشن را پشتیبانی نمی‌کند. اپلیکیشن را در Safari (نصب‌شده روی صفحهٔ اصلی) یا Chrome باز کنید." },
  ar: { title: "فعّل الإشعارات", body: "الإشعارات إلزامية حتى لا تفوتك أي رسالة من قبطان أو تاجر.", enable: "تفعيل الإشعارات", denied: "الإشعارات محظورة. افتح إعدادات الهاتف واسمح بإشعارات هذا التطبيق ثم عد واضغط الزر.", again: "فعّلتها — تحقق مجدداً", install: "لتلقي الإشعارات على آيفون، ثبّت التطبيق أولاً: اضغط زر المشاركة في Safari واختر «إضافة إلى الشاشة الرئيسية» ثم افتحه من الأيقونة الجديدة.", unsupported: "هذا المتصفح لا يدعم الإشعارات. افتح التطبيق في Safari (مثبّتاً على الشاشة الرئيسية) أو في Chrome." },
}
export function NotifyGate({ lang, state, onState }: { lang: Lang; state: PushState; onState: (s: PushState) => void }) {
  const g = G[lang]
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => Promise<PushState>) => {
    setBusy(true)
    try {
      onState(await fn())
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="gate">
      <div className="gate-card">
        <div className="gate-bell">🔔</div>
        <h2>{g.title}</h2>
        <p>{g.body}</p>
        {state === "default" && <button type="button" className="dashboard-primary" disabled={busy} onClick={() => run(enablePush)}>{g.enable}</button>}
        {state === "denied" && (
          <>
            <p className="gate-warn">{g.denied}</p>
            <button type="button" className="dashboard-primary" disabled={busy} onClick={() => run(pushState)}>{g.again}</button>
          </>
        )}
        {state === "needs-install" && <p className="gate-warn">{g.install}</p>}
        {state === "unsupported" && (
          <>
            <p className="gate-warn">{isIOS() ? g.install : g.unsupported}</p>
            <button type="button" className="dashboard-primary" disabled={busy} onClick={() => run(pushState)}>{g.again}</button>
          </>
        )}
      </div>
    </div>
  )
}
