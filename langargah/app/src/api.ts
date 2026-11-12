import { createClient } from "@supabase/supabase-js"
import { isNative, NATIVE_AUTH_REDIRECT, nativeSetup, openExternal, nativePush } from "./native"

export type Listing = {
  id?: string
  name: string
  type: string
  country: string
  position: string
  destination: string
  capacity: string
  cargo: string
  price: string
  contactName: string
  messenger: string
  phone: string
  photo: string
  eta?: string
  urgent?: boolean
  shareLocation?: boolean
  lat?: number | null
  lon?: number | null
  locAt?: string | null
  supportName?: string
  supportPhone?: string
}
export type ContactInfo = { phone: string; contactName: string; messenger: string }
export type Role = "owner" | "trader"
export type Details = {
  fullName: string; phone: string; country: string; company?: string; workField?: string
  vesselName?: string; vesselType?: string; vesselReg?: string
}
export type Profile = { role: Role | null; onboarded: boolean; fullName: string; phone: string; country: string; vesselName: string; vesselType: string }

/** Password-reset email links land on "/?reset=1#access_token=…&type=recovery" (or "#error_code=otp_expired"). Read before the client strips the hash. */
const _hash = typeof location !== "undefined" ? location.hash : ""
export const recoveryLink: null | "ok" | "expired" = /type=recovery/.test(_hash) ? "ok" : /error_code=otp_expired|error=access_denied/.test(_hash) && /reset=1/.test(typeof location !== "undefined" ? location.search : "") ? "expired" : null
/** Public web address: reset links from the Android app must open on the web. */
export const WEB_URL = "https://v5-nu-five.vercel.app"
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase = url && key
  ? createClient(url, key, isNative ? { auth: { flowType: "pkce", detectSessionInUrl: false, persistSession: true, autoRefreshToken: true } } : undefined)
  : null
// in the Android/iOS app, Google sign-in returns through a deep link with a one-time code
if (supabase) nativeSetup(async (code) => { await supabase.auth.exchangeCodeForSession(code) }).catch(() => {})
export const backendOn = !!supabase
const db = () => supabase!

export async function signIn(email: string, password: string): Promise<string | null> {
  const r = await db().auth.signInWithPassword({ email, password })
  return r.error ? (/invalid login/i.test(r.error.message) ? "BAD_LOGIN" : r.error.message) : null
}
export async function signUp(email: string, password: string, thenSignIn = true): Promise<string | null> {
  // create the account through our Edge Function: no confirmation email is sent, so there is no
  // "email rate limit" and the user can sign in right away. The email is marked confirmed server-side.
  const { data, error } = await db().functions.invoke("signup", { body: { email, password } })
  if (error) return error.message
  if (!data?.ok) {
    if (data?.code === "already") return "ALREADY"
    if (data?.code === "weak_password") return "WEAK"
    if (data?.code === "invalid_email") return "BAD_EMAIL"
    return data?.message || "signup failed"
  }
  // account created — sign in to get a session (unless the screen asks the user to sign in)
  return thenSignIn ? await signIn(email, password) : null
}
export async function signInOrUp(email: string, password: string): Promise<string | null> {
  const e = await signIn(email, password)
  if (e !== "BAD_LOGIN") return e
  const u = await signUp(email, password)
  return u && /already registered/i.test(u) ? "BAD_LOGIN" : u
}
/** Returns null on redirect start, "OFF" if the provider is not enabled in Supabase, or an error message. */
export async function oauth(provider: "google" | "apple"): Promise<string | null> {
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key! } })
    const st = await res.json()
    if (!st.external?.[provider]) return "OFF"
  } catch {
    /* fall through and let Supabase decide */
  }
  if (isNative) {
    // Google blocks sign-in inside app web views: open the system browser and come back via deep link
    const { data, error } = await db().auth.signInWithOAuth({ provider, options: { redirectTo: NATIVE_AUTH_REDIRECT, skipBrowserRedirect: true } })
    if (error || !data?.url) return error?.message ?? "OAUTH_FAILED"
    await openExternal(data.url)
    return null
  }
  const { error } = await db().auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } })
  return error?.message ?? null
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** Signed-in user id. On iPhone a home-screen web app often resumes before the network is ready, so refreshing the
 *  token fails for a moment. That must not look like "signed out": retry, then fall back to the stored session. */
export async function currentUserId(): Promise<string | null> {
  for (let i = 0; i < 4; i++) {
    const { data, error } = await db().auth.getSession()
    if (data.session) return data.session.user.id
    if (!error) break // really signed out
    await sleep(800 * (i + 1))
  }
  try {
    const raw = localStorage.getItem(`sb-${new URL(url!).hostname.split(".")[0]}-auth-token`)
    return raw ? (JSON.parse(raw)?.user?.id ?? null) : null
  } catch {
    return null
  }
}
export async function getProfile(): Promise<Profile | null> {
  const uid = await currentUserId()
  // filter by id: admins can read every profile (RLS), which would make maybeSingle() fail
  const { data, error } = await db().from("profiles").select("*").eq("id", uid ?? "").maybeSingle()
  if (error) throw error // a network/auth problem must never look like "no role yet"
  if (!data) return null
  return { role: data.role, onboarded: !!data.onboarded, fullName: data.full_name ?? "", phone: data.phone ?? "",
    country: data.country ?? "", vesselName: data.vessel_name ?? "", vesselType: data.vessel_type ?? "" }
}
export async function saveProfile(d: Details) {
  const id = await currentUserId()
  const { error } = await db().from("profiles").update({
    full_name: d.fullName, phone: d.phone, country: d.country, company: d.company || null,
    work_field: d.workField || null, vessel_name: d.vesselName || null, vessel_type: d.vesselType || null,
    vessel_reg: d.vesselReg || null, onboarded: true, terms_accepted_at: new Date().toISOString(),
  }).eq("id", id)
  if (error) throw error
}
/** null = contact numbers are free for everyone. Change the value in the app_settings table to start charging. */
export async function getContactLimit(): Promise<number | null> {
  const { data } = await db().from("app_settings").select("value").eq("key", "contact_view_limit").maybeSingle()
  return typeof data?.value === "number" ? data.value : null
}
export async function getRole(): Promise<Role | null> {
  const { data } = await db().from("profiles").select("role").maybeSingle()
  return (data?.role as Role) ?? null
}
export async function saveRole(role: Role) {
  const id = await currentUserId()
  if (id) await db().from("profiles").insert({ id, role }) // second insert fails: role is locked
}

const fromRow = (r: any): Listing => {
  const c = Array.isArray(r.listing_contacts) ? r.listing_contacts[0] : r.listing_contacts
  return {...baseRow(r), contactName: c?.contact_name ?? "", messenger: c?.messenger ?? "", phone: c?.phone ?? "", supportName: c?.support_name ?? "", supportPhone: c?.support_phone ?? ""}
}
const baseRow = (r: any): Listing => ({
  id: r.id, name: r.vessel_name, type: r.vessel_type, country: r.country,
  position: r.position, destination: r.destination, capacity: r.capacity ?? "",
  cargo: r.cargo ?? "", price: r.price ?? "", urgent: !!r.urgent, shareLocation: !!r.share_location, lat: r.lat ?? null, lon: r.lon ?? null, locAt: r.loc_at ?? null, contactName: "", messenger: "", phone: "", photo: r.photo_url ?? "",
})
export async function getMyListing(): Promise<Listing | null> {
  const { data } = await db().from("listings").select("*, listing_contacts(*)").eq("owner_id", (await currentUserId()) ?? "").eq("active", true).maybeSingle()
  return data ? fromRow(data) : null
}
export async function publishListing(l: Listing) {
  const owner_id = await currentUserId()
  const { data, error } = await db().from("listings").upsert({
    owner_id, vessel_name: l.name, vessel_type: l.type, country: l.country, position: l.position,
    destination: l.destination, capacity: l.capacity, cargo: l.cargo, price: l.price,
    photo_url: l.photo.startsWith("http") ? l.photo : null,
    urgent: !!l.urgent,
    share_location: !!l.shareLocation,
    ...(l.shareLocation ? {} : { lat: null, lon: null, loc_at: null }),
    active: true, updated_at: new Date().toISOString(),
  }, { onConflict: "owner_id" }).select("id").single()
  if (error) throw error
  await db().from("listing_contacts").upsert({
    listing_id: data.id, contact_name: l.contactName, messenger: l.messenger, phone: l.phone,
    support_name: l.supportName ?? null, support_phone: l.supportPhone ?? null })
}
export async function unpublishListing() {
  const { error } = await db().rpc("deactivate_my_listing")
  if (error) throw error
}
const LISTING_COLS = "id,vessel_name,vessel_type,country,position,destination,capacity,cargo,price,urgent,share_location,lat,lon,loc_at,photo_url,updated_at"
/** Active listings, newest first. Filtered by country on the server and capped so it stays fast with many vessels. */
export async function fetchListings(country?: string, limit = 60): Promise<Listing[]> {
  let q = db().from("listings").select(LISTING_COLS).eq("active", true)
  if (country) q = q.eq("country", country)
  const { data, error } = await q.order("updated_at", { ascending: false }).limit(limit)
  if (error) throw error
  return (data ?? []).map(fromRow)
}

export type TraderStatus = { used: number; subscribed: boolean; info: Record<string, ContactInfo> }
export async function traderStatus(): Promise<TraderStatus> {
  const { data } = await db().rpc("trader_status")
  const info: Record<string, ContactInfo> = {}
  for (const r of data?.revealed ?? [])
    info[r.listing_id] = { phone: r.phone, contactName: r.contact_name, messenger: r.messenger }
  return { used: data?.free_used ?? 0, subscribed: !!data?.subscribed, info }
}
export async function revealContact(id: string): Promise<ContactInfo | "quota"> {
  const { data, error } = await db().rpc("reveal_contact", { p_listing: id })
  if (error) {
    if (error.message.includes("quota_exceeded")) return "quota"
    throw error
  }
  return { phone: data.phone, contactName: data.contact_name, messenger: data.messenger }
}
export async function checkout(kind: "single" | "subscription", listingId?: string) {
  const { data, error } = await db().functions.invoke((import.meta.env.VITE_PAYMENT_FUNCTION as string) || "create-checkout", {
    body: { kind, listingId, returnUrl: window.location.origin + window.location.pathname },
  })
  if (error) throw error
  window.location.href = data.url
}

/** Resize to max 1200px JPEG so uploads stay small. */
export async function compressImage(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height))
  const c = document.createElement("canvas")
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("image"))), "image/jpeg", 0.82))
}
export async function uploadPhoto(blob: Blob): Promise<string> {
  const uid = await currentUserId()
  const path = `${uid}/${Date.now()}.jpg`
  const { error } = await db().storage.from("vessel-photos").upload(path, blob, { contentType: "image/jpeg" })
  if (error) throw error
  return db().storage.from("vessel-photos").getPublicUrl(path).data.publicUrl
}

export async function updateLocation(lat: number, lon: number) {
  const id = await currentUserId()
  await db().from("listings").update({ lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, loc_at: new Date().toISOString() })
    .eq("owner_id", id).eq("share_location", true)
}

// ---- admin
export async function isAdmin(): Promise<boolean> {
  try {
    const { data, error } = await db().rpc("is_admin")
    return !error && data === true
  } catch {
    return false
  }
}
const rpc = async (fn: string, args?: Record<string, unknown>) => {
  const { data, error } = await db().rpc(fn, args)
  if (error) throw error
  return data
}
export const adminStats = () => rpc("admin_stats")
export const adminUsers = () => rpc("admin_users")
export const adminListings = () => rpc("admin_listings")
export const adminDeleteUser = (id: string) => rpc("admin_delete_user", { p_user: id })
export const adminDeleteListing = (id: string) => rpc("admin_delete_listing", { p_listing: id })
export const adminSetActive = (id: string, active: boolean) => rpc("admin_set_listing_active", { p_listing: id, p_active: active })
export async function signOut() {
  // an owner who leaves is no longer available: take the listing offline first
  try {
    await db().rpc("deactivate_my_listing")
  } catch {
    /* ignore */
  }
  try {
    for (const k of Object.keys(localStorage)) if (k !== "anchorage-lang" && k !== "anchorage-intro-seen" && k !== "anchorage-offline-pack") localStorage.removeItem(k)
  } catch {
    /* ignore */
  }
  await db().auth.signOut()
}

// ---------------- chat ----------------
export type Conv = {
  id: string; listing_id: string; vessel_name: string; listing_active: boolean; listing_position?: string | null; listing_country?: string | null; last_at: string | null; last_body: string | null
  unread: number; me: "owner" | "trader"
  other: { name: string | null; company: string | null; work_field: string | null; country: string | null; vessel_name: string | null; role: string | null }
}
export type Msg = { id: number; conversation_id: string; sender_id: string; body: string; created_at: string; read_at: string | null; kind?: string }
export const startConversation = (listingId: string) => rpc("start_conversation", { p_listing: listingId }) as Promise<string>
export type TraderRow = { id: string; name: string | null; company: string | null; work_field: string | null; country: string | null }
export const listTraders = () => rpc("list_traders") as Promise<TraderRow[]>
export const ownerStartConversation = (trader: string) => rpc("owner_start_conversation", { p_trader: trader }) as Promise<string>
export const myConversations = () => rpc("my_conversations") as Promise<Conv[]>
export const markRead = (conv: string) => rpc("mark_read", { p_conv: conv })
export async function loadMessages(conv: string): Promise<Msg[]> {
  const { data, error } = await db().from("messages").select("*").eq("conversation_id", conv).order("id", { ascending: true }).limit(500)
  if (error) throw error
  return (data ?? []) as Msg[]
}
export async function sendMessage(conv: string, body: string): Promise<number> {
  const id = (await rpc("send_message", { p_conv: conv, p_body: body })) as number
  db().functions.invoke("send-push", { body: { conversation_id: conv } }).catch(() => {}) // push to the other person
  return id
}
// One shared realtime channel per app; filtered to messages addressed to me (or sent by me) when the
// database has the recipient column, so each phone only receives its own events.
let recipientCol: Promise<boolean> | null = null
const hasRecipientCol = () =>
  (recipientCol ??= Promise.resolve(db().from("messages").select("recipient_id").limit(0)).then(({ error }) => !error).catch(() => false))
export function subscribeMessages(onInsert: (m: Msg) => void) {
  let ch: ReturnType<ReturnType<typeof db>["channel"]> | null = null
  let stopped = false
  ;(async () => {
    const uid = await currentUserId()
    const filtered = !!uid && (await hasRecipientCol())
    if (stopped) return
    const name = "msgs-" + Math.random().toString(36).slice(2)
    const c = db().channel(name)
    if (filtered) {
      c.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${uid}` }, (p) => onInsert(p.new as Msg))
      c.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `sender_id=eq.${uid}` }, (p) => onInsert(p.new as Msg))
    } else {
      c.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => onInsert(p.new as Msg))
    }
    ch = c.subscribe()
  })()
  return () => {
    stopped = true
    if (ch) db().removeChannel(ch)
  }
}

// ---------------- push notifications ----------------
export const VAPID_PUBLIC = "BIwDyNjLHe1Pzi3DUQgQTMLhpbi66PSSI91uLMxPALmp1V5b6AhyGfvXQbZ1cdGhoPjrHT0ftQoEXKNJ2pONbnw"
export type PushState = "ok" | "default" | "denied" | "unsupported" | "needs-install"
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
export const isStandalone = () => (navigator as unknown as { standalone?: boolean }).standalone === true || matchMedia("(display-mode: standalone)").matches
const b64ToBytes = (b: string) => {
  const pad = "=".repeat((4 - (b.length % 4)) % 4)
  const raw = atob((b + pad).replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}
async function subscribeAndSave(): Promise<boolean> {
  const reg = await Promise.race([navigator.serviceWorker.ready, sleep(6000).then(() => null)])
  if (!reg) return false
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC) })
  const j = sub.toJSON()
  await rpc("save_push", { p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth })
  return true
}
const saveFcm = (token: string) => rpc("save_push", { p_endpoint: "fcm:" + token, p_p256dh: "fcm", p_auth: "fcm" }).then(() => undefined)
/** Current notification status. Never shows a permission prompt. */
export async function pushState(): Promise<PushState> {
  if (isNative) {
    // native app: Firebase Cloud Messaging. Never block the app if it isn't available.
    const r = await nativePush(false, saveFcm)
    return r === "unsupported" ? "ok" : r
  }
  const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
  if (!ok) return isIOS() && !isStandalone() ? "needs-install" : "unsupported"
  if (Notification.permission === "denied") return "denied"
  if (Notification.permission === "default") return "default"
  try {
    return (await subscribeAndSave()) ? "ok" : "unsupported"
  } catch (e) {
    console.error(e)
    return "unsupported"
  }
}
/** Must be called from a tap: asks for permission, subscribes and saves the subscription. */
export async function enablePush(): Promise<PushState> {
  if (isNative) {
    const r = await nativePush(true, saveFcm)
    return r === "unsupported" ? "ok" : r
  }
  if (!("Notification" in window)) return pushState()
  const r = await Notification.requestPermission()
  if (r !== "granted") return r === "denied" ? "denied" : "default"
  return pushState()
}

// ---------------- requests (deals) and trips ----------------
export type DealState = {
  me: "owner" | "trader"; listing_active: boolean; vessel: string; position: string
  status: "none" | "pending" | "confirmed" | "declined" | "cancelled"
  trader_ok: boolean; owner_ok: boolean
  trip_status: "open" | "sailing" | "delivered" | null
  can_chat: boolean
  support: { name: string | null; phone: string | null } | null
  location: { lat: number; lon: number; at: string | null } | null
  photo: string | null
  delivery: { phone: string; at: string } | null
  cargo?: { code: string; pieces: number | null; delivered_pieces: number; status: ItemStatus; delivered_at: string | null; recipient: string | null } | null
}
// every request action writes a system line into the chat; send-push delivers the sender's latest line
const pushConv = (conv: string) => { db().functions.invoke("send-push", { body: { conversation_id: conv } }).catch(() => {}) }
export const dealState = (conv: string) => rpc("deal_state", { p_conv: conv }) as Promise<DealState>
export async function dealAgree(conv: string): Promise<DealState> {
  const r = (await rpc("deal_agree", { p_conv: conv })) as { confirmed: boolean; state: DealState }
  pushConv(conv)
  return r.state
}
export async function dealUnagree(conv: string): Promise<DealState> {
  const r = (await rpc("deal_unagree", { p_conv: conv })) as DealState
  pushConv(conv)
  return r
}
export async function dealDecline(conv: string): Promise<DealState> {
  const r = (await rpc("deal_decline", { p_conv: conv })) as DealState
  pushConv(conv)
  return r
}
export async function dealCancel(conv: string): Promise<DealState> {
  const r = (await rpc("deal_cancel", { p_conv: conv })) as DealState
  pushConv(conv)
  return r
}
export type TripTrader = { conversation_id: string; name: string | null; company: string | null; code?: string | null }
export type MyTrip = { listing_active: boolean; trip: null | { id: string; seq?: number; status: "open" | "sailing"; started_at: string | null; items?: number; pieces?: number; traders: TripTrader[] } }
export const myTrip = () => rpc("my_trip") as Promise<MyTrip | null>
/** Vessel is full and ready to sail: turns the vessel off and tells every trader with a confirmed request. */
export async function tripSail(photo?: string | null): Promise<number> {
  const r = (await rpc("trip_sail", { p_photo: photo ?? null })) as { conversations: string[] | null }
  for (const c of r.conversations ?? []) pushConv(c)
  return (r.conversations ?? []).length
}
/** Cargo is ready for delivery: tells the traders the phone number and closes the trip. */
export async function tripDeliver(phone: string): Promise<number> {
  const r = (await rpc("trip_deliver", { p_phone: phone })) as { conversations: string[] | null }
  for (const c of r.conversations ?? []) pushConv(c)
  return (r.conversations ?? []).length
}
export type Cargo = {
  deal_id: string; conversation_id: string; trip_status: "open" | "sailing" | "delivered"; live: boolean
  vessel_name: string; photo_url: string | null; position: string; destination: string; country: string; owner_name: string | null
  confirmed_at: string | null; started_at: string | null; delivered_at: string | null; trip_photo: string | null; delivery_phone: string | null
  support_name: string | null; support_phone: string | null; lat: number | null; lon: number | null; loc_at: string | null
  code?: string | null; pieces?: number | null; delivered_pieces?: number; item_status?: ItemStatus | null
  received_at?: string | null; item_delivered_at?: string | null; recipient?: string | null; item_photo?: string | null
}
export const myCargo = () => rpc("my_cargo") as Promise<Cargo[]>

/* ---------- cargo ledger («دفتر بار») ---------- */
export type ItemStatus = "reserved" | "received" | "delivered"
export type TripStatus = "open" | "sailing" | "delivered"
export type LedgerTrip = {
  id: string; seq: number; status: TripStatus; origin: string | null; destination: string | null
  created_at: string; started_at: string | null; delivered_at: string | null
  items: number; pieces: number; delivered_items: number; waiting_items: number; unpaid: number
}
export type CargoItem = {
  id: string; trip_id: string; code: string; seq: number; name: string; phone: string | null; description: string | null
  pieces: number | null; delivered_pieces: number; freight: string | null; freight_paid: boolean; status: ItemStatus
  recipient: string | null; photo_url: string | null; received_at: string | null; delivered_at: string | null; created_at: string
  from_app: boolean; conversation_id: string | null; trip_seq: number; trip_status: TripStatus
  amount?: number | null; paid?: number; balance?: number; customer?: string
}
export type Manifest = { trip: null | Omit<LedgerTrip, "items" | "pieces" | "delivered_items" | "waiting_items" | "unpaid">; items: CargoItem[] }
type ItemResult = { item: CargoItem; conversation: string | null; done?: boolean }
const itemPush = (r: ItemResult) => { if (r.conversation) pushConv(r.conversation); return r.item }
/** Persian/Arabic digits to Latin; "27 04" or "27/04" to "27-04". */
export function normQuery(q: string) {
  const s = q.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).trim()
  const m = s.match(/^(\d+)\s*[\s/\\._–—-]\s*(\d+)$/)
  return m ? `${Number(m[1])}-${m[2].padStart(2, "0")}` : s
}
export const tripsList = () => rpc("trips_list") as Promise<LedgerTrip[]>
export const cargoList = (trip?: string | null) => rpc("cargo_list", { p_trip: trip ?? null }) as Promise<Manifest>
export const cargoSearch = (q: string) => rpc("cargo_search", { p_q: normQuery(q) }) as Promise<CargoItem[]>
export async function cargoSave(x: { id?: string | null; name: string; phone?: string; pieces?: number | null; description?: string; freight?: string; paid?: boolean; amount?: number | null }) {
  return itemPush((await rpc("cargo_save", {
    p_id: x.id ?? null, p_name: x.name, p_phone: x.phone ?? null, p_pieces: x.pieces ?? null,
    p_description: x.description ?? null, p_freight: x.freight ?? null, p_paid: !!x.paid, p_amount: x.amount ?? null,
  })) as ItemResult)
}
export async function cargoReceive(id: string, pieces: number) {
  return itemPush((await rpc("cargo_receive", { p_id: id, p_pieces: pieces })) as ItemResult)
}
export async function cargoDeliver(id: string, pieces: number, recipient?: string, paid?: boolean | null, photo?: string | null,
  extra?: { signature?: string | null; payAmount?: number | null; payMethod?: PayMethod }) {
  const r = (await rpc("cargo_deliver", {
    p_id: id, p_pieces: pieces, p_recipient: recipient ?? null, p_paid: paid ?? null, p_photo: photo ?? null,
    p_signature: extra?.signature ?? null, p_pay_amount: extra?.payAmount ?? null, p_pay_method: extra?.payMethod ?? "cash",
  })) as ItemResult & { delivery: string; at: string }
  itemPush(r)
  return r
}
export const cargoDelete = (id: string) => rpc("cargo_delete", { p_id: id }) as Promise<void>

/* ---------- dashboards (2.7) ---------- */
export type OwnerOverview = {
  listing: null | { active: boolean; vessel: string; position: string; destination: string; country: string; photo: string | null
    lat: number | null; lon: number | null; loc_at: string | null; share: boolean }
  views_today: number; views_yesterday: number; unread: number; unread_from: number; requests: number; waiting_me: number
  unpaid: number; unpaid_text: string | null
  trip: null | { id: string; seq: number; status: TripStatus; created_at: string; started_at: string | null
    items: number; pieces: number; reserved: number; received: number; delivered: number; unpaid: number }
  history: { seq: number; pieces: number }[]
  events: { kind: string; body: string; at: string; conv: string; who: string | null }[]
}
export type OwnerRequest = {
  conversation_id: string; name: string | null; company: string | null; country: string | null; last_at: string | null
  status: "none" | "pending" | "confirmed" | "declined" | "cancelled"; trader_ok: boolean; owner_ok: boolean
  trip_status: TripStatus | null; trip_seq: number | null; code: string | null; pieces: number | null; delivered_pieces: number | null
  item_status: ItemStatus | null; unpaid: boolean; last_body: string | null; unread: number
}
export type TraderOverview = { unread: number; vessels: number; vessels_today: number; archived: number }
export type ArchiveRow = {
  conversation_id: string; vessel_name: string; photo_url: string | null; origin: string | null; destination: string | null
  owner_name: string | null; code: string | null; pieces: number | null; delivered_pieces: number | null; recipient: string | null; done_at: string | null
}
export const ownerOverview = () => rpc("owner_overview") as Promise<OwnerOverview>
export const ownerRequests = () => rpc("owner_requests") as Promise<OwnerRequest[]>
export const traderOverview = () => rpc("trader_overview") as Promise<TraderOverview>
export const myCargoArchive = () => rpc("my_cargo_archive") as Promise<ArchiveRow[]>
export const adminOverview = () => rpc("admin_overview") as Promise<any>
const seenViews = new Set<string>()
/** Count each vessel once per trader per day ("how many traders saw my vessel"). */
export function trackViews(ids: (string | undefined)[]) {
  const fresh = ids.filter((x): x is string => !!x && !seenViews.has(x))
  if (!fresh.length || !supabase) return
  fresh.forEach((x) => seenViews.add(x))
  rpc("track_views", { p_ids: fresh }).catch(() => {})
}

/* ---------- panel + accounts (2.8, toman) ---------- */
export type PayMethod = "cash" | "card" | "transfer" | "other"
export type Payment = { id: string; amount: number; method: PayMethod; note: string | null; on: string; at?: string; code?: string; name?: string }
export type ItemDetail = { item: CargoItem; payments: Payment[]; deliveries: { id: string; pieces: number; recipient: string | null; at: string; signed: boolean; by?: string | null }[]; vessel: string | null; captain: string | null }
export type TripAccounts = {
  trip: null | { id: string; seq: number; status: TripStatus; origin: string | null; destination: string | null; started_at: string | null; delivered_at: string | null }
  trips?: { id: string; seq: number }[]; income: number; expenses: number; paid: number; profit: number; receivable: number; debtors: number; no_amount: number; items: number
  by_category: { category: string; amount: number }[]
  expense_list: { id: string; category: string; amount: number; method: PayMethod; note: string | null; on: string }[]
  payment_list: Payment[]
}
export type Customer = { key: string; name: string; phone: string | null; from_app: boolean; items: number; trips: number; total: number; paid: number; balance: number; last_at: string }
export type StatementRow = { kind: "charge" | "payment"; at: string; code: string; amount: number; pieces: number | null; note: string | null; method: PayMethod | null }
export type CashSummary = { in_cash: number; in_bank: number; out_cash: number; out_bank: number; month_in: number; month_out: number
  moves: { dir: "in" | "out"; on: string; at: string; amount: number; method: PayMethod; code: string | null; who: string | null; note: string | null }[] }
export type MyAccount = { owner_id: string; vessel: string | null; captain: string | null; total: number; paid: number; balance: number; last_at: string; rows: StatementRow[] | null }
export const itemDetail = (id: string) => rpc("item_detail", { p_id: id }) as Promise<ItemDetail>
export const deskToday = () => rpc("desk_today") as Promise<{ delivered: number; waiting: number; recent: { code: string; name: string; pieces: number; delivered_pieces: number; total: number; at: string; recipient: string | null; by?: string | null }[] }>
export const setAmount = (id: string, amount: number | null) => rpc("cargo_set_amount", { p_id: id, p_amount: amount })
export async function addPayment(item: string, amount: number, method: PayMethod = "cash", note?: string, on?: string) {
  const r = (await rpc("payment_add", { p_item: item, p_amount: amount, p_method: method, p_note: note ?? null, p_on: on ?? null })) as { conversation: string | null }
  if (r.conversation) pushConv(r.conversation)
  return r
}
export const deletePayment = (id: string) => rpc("payment_delete", { p_id: id })
export const addExpense = (trip: string | null, category: string, amount: number, method: PayMethod = "cash", note?: string, on?: string) =>
  rpc("expense_add", { p_trip: trip, p_category: category, p_amount: amount, p_method: method, p_note: note ?? null, p_on: on ?? null })
export const deleteExpense = (id: string) => rpc("expense_delete", { p_id: id })
export const tripAccounts = (trip?: string | null) => rpc("trip_accounts", { p_trip: trip ?? null }) as Promise<TripAccounts>
export const customersList = () => rpc("customers_list") as Promise<Customer[]>
export const customerStatement = (key: string) => rpc("customer_statement", { p_key: key }) as Promise<{ items: CargoItem[]; rows: StatementRow[] }>
export const cashSummary = () => rpc("cash_summary") as Promise<CashSummary>
export const myAccounts = () => rpc("my_accounts") as Promise<MyAccount[]>
/** "۴٬۸۰۰٬۰۰۰" or "4,800,000" typed by the user -> 4800000 */
export const parseAmount = (s: string) => { const d = s.replace(/[۰-۹]/g, (x) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(x))).replace(/[٠-٩]/g, (x) => String("٠١٢٣٤٥٦٧٨٩".indexOf(x))).replace(/\D/g, ""); return d ? Number(d) : null }

/** QR on receipts/labels links to "/?code=27-04": keep the code until a dashboard picks it up. */
try {
  const c = new URLSearchParams(location.search).get("code")
  if (c && /^\d+-\d+$/.test(c)) { sessionStorage.setItem("lg-code", c); history.replaceState(null, "", location.pathname) }
} catch { /* storage blocked */ }
export const peekScanCode = () => { try { return sessionStorage.getItem("lg-code") } catch { return null } }
export const takeScanCode = () => { const c = peekScanCode(); try { sessionStorage.removeItem("lg-code") } catch { /* */ } return c }

/* ---------- warehouse staff (2.8.1) ---------- */
export type PanelMe = { role: "owner" | "staff" | "disabled" | "trader" | "none"; name: string | null; can_collect: boolean; owner_id?: string; vessel: string | null; captain: string | null }
export type Staff = { id: string; name: string; email: string | null; can_collect: boolean; active: boolean; created_at: string; last_seen_at: string | null; today: number; total: number }
export type StaffInvite = { code: string; name: string; can_collect: boolean; expires_at: string }
export const panelWhoami = () => rpc("panel_whoami") as Promise<PanelMe | null>
export const staffList = () => rpc("staff_list") as Promise<{ staff: Staff[]; invites: StaffInvite[] }>
export const staffInvite = (name: string, canCollect: boolean) => rpc("staff_invite", { p_name: name, p_can_collect: canCollect }) as Promise<{ code: string; expires_at: string }>
export const staffInviteCancel = (code: string) => rpc("staff_invite_cancel", { p_code: code })
export const staffUpdate = (id: string, active: boolean | null, canCollect: boolean | null) => rpc("staff_update", { p_id: id, p_active: active, p_can_collect: canCollect })
export const staffRemove = (id: string) => rpc("staff_remove", { p_id: id })
export const staffJoin = (code: string, name: string) => rpc("staff_join", { p_code: code, p_name: name }) as Promise<PanelMe>

/** The full delivery & accounts panel ships inside the app too (same origin, same sign-in). */
export const PANEL_URL = "/panel/index.html"
export function openPanel(extra = "") { location.href = `${PANEL_URL}?app=1${extra}` }

/* ---------- password recovery (2.8.3) ---------- */
/** Sends the reset link. A throwaway implicit-flow client is used so the link works when opened in any browser (the app uses PKCE). */
export async function requestReset(email: string, next = ""): Promise<string | null> {
  if (!url || !key) return "OFF"
  const c = createClient(url, key, { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "lg-reset" } })
  const base = isNative ? WEB_URL : location.origin
  const { error } = await c.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${base}/?reset=1${next ? "&next=" + next : ""}` })
  if (!error) return null
  return /rate limit|security purposes|too many/i.test(error.message) ? "RATE" : /invalid/i.test(error.message) ? "BAD_EMAIL" : error.message
}
export async function updatePassword(password: string): Promise<string | null> {
  const { data } = await db().auth.getSession()
  if (!data.session) return "NO_SESSION"
  const { error } = await db().auth.updateUser({ password })
  if (!error) return null
  return /different|same/i.test(error.message) ? "SAME" : /weak|short|at least/i.test(error.message) ? "WEAK" : error.message
}
/** Admin only: give a user a new temporary password (Edge Function "admin-set-password"). */
export async function adminResetPassword(userId: string, staffId?: string): Promise<{ password: string; email: string | null }> {
  const { data, error } = await db().functions.invoke("admin-set-password", { body: staffId ? { staff_id: staffId } : { user_id: userId } })
  if (error || !data?.ok) throw new Error(data?.error || error?.message || "failed")
  return { password: data.password, email: data.email ?? null }
}
