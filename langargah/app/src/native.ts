// Native (Capacitor) helpers. Everything here is a no-op in the browser / PWA.
import { Capacitor } from "@capacitor/core"

export const isNative = Capacitor.isNativePlatform()
export const NATIVE_AUTH_REDIRECT = "app.langargah.maritime://auth"

export async function nativeSetup(onAuthCode: (code: string) => Promise<void>) {
  if (!isNative) return
  const [{ App }, { Browser }, { StatusBar, Style }] = await Promise.all([
    import("@capacitor/app"),
    import("@capacitor/browser"),
    import("@capacitor/status-bar"),
  ])
  try {
    await StatusBar.setOverlaysWebView({ overlay: false })
    await StatusBar.setBackgroundColor({ color: "#06191d" })
    await StatusBar.setStyle({ style: Style.Dark })
  } catch {
    /* not available on this device */
  }
  // Google sign-in comes back here through the app's deep link
  App.addListener("appUrlOpen", async ({ url }) => {
    if (!url.startsWith(NATIVE_AUTH_REDIRECT)) return
    const u = new URL(url.replace(/^app\.langargah\.maritime:\/\//, "https://x/"))
    const code = u.searchParams.get("code")
    try {
      await Browser.close()
    } catch {
      /* already closed */
    }
    if (code) await onAuthCode(code)
  })
}

export async function openExternal(url: string) {
  const { Browser } = await import("@capacitor/browser")
  await Browser.open({ url, presentationStyle: "popover" })
}

// ---------------- native push (Firebase Cloud Messaging) ----------------
export type NativePushResult = "ok" | "default" | "denied" | "unsupported"

let tokenP: Promise<string | null> | null = null
let savedToken: string | null = null
/** Registers with FCM once per app session and resolves with the device token (null on error / timeout). */
function fcmToken(): Promise<string | null> {
  if (!tokenP) tokenP = fcmRegister().then((t) => {
    if (!t) tokenP = null // allow a retry later
    return t
  })
  return tokenP
}
async function fcmRegister(): Promise<string | null> {
  const { PushNotifications } = await import("@capacitor/push-notifications")
  return new Promise((resolve) => {
    let done = false
    const finish = (t: string | null) => {
      if (done) return
      done = true
      resolve(t)
    }
    PushNotifications.addListener("registration", (t) => finish(t.value))
    PushNotifications.addListener("registrationError", (e) => {
      console.error("fcm registration error", e)
      finish(null)
    })
    PushNotifications.register().catch(() => finish(null))
    setTimeout(() => finish(null), 10000)
  })
}

/**
 * Native notification status. With ask=true shows the Android permission prompt
 * (must be called from a tap); otherwise never prompts.
 * When permission is granted, the FCM token is passed to save().
 */
export async function nativePush(ask: boolean, save: (token: string) => Promise<void>): Promise<NativePushResult> {
  if (!isNative) return "unsupported"
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications")
    let p = await PushNotifications.checkPermissions()
    if (p.receive !== "granted" && ask) p = await PushNotifications.requestPermissions()
    if (p.receive === "denied") return "denied"
    if (p.receive !== "granted") return "default"
    const token = await fcmToken()
    if (!token) return "unsupported"
    if (token !== savedToken) {
      await save(token)
      savedToken = token
    }
    return "ok"
  } catch (e) {
    console.error(e)
    return "unsupported"
  }
}
