import { FormEvent, Suspense, createContext, lazy, useContext, useEffect, useRef, useState } from "react"
// heavy parts (map library, admin panel) load only when opened
const NavigationPanel = lazy(() => import("./Navigation"))
const Admin = lazy(() => import("./Admin"))
const VesselMapModal = lazy(() => import("./VesselMap").then((m) => ({ default: m.VesselMapModal })))
import { ForgotPage, NewPasswordPage } from "./password"
import Onboarding from "./onboarding"
import Intro from "./Intro"
import { Lighthouse } from "./lighthouse"
import Chat, { NotifyGate, useUnread } from "./Chat"
import { CargoSection, DeliverSheet, SailSheet, TripPanel, dealText, type Lang as DLang } from "./deal"
const Ledger = lazy(() => import("./ledger").then((m) => ({ default: m.Ledger })))
import { ArchiveList, MyAccounts, OwnerHome, PillNav, ProfileTab, RequestsTab, TraderHome, navIcons, shellText, type Lang as SLang } from "./shell"
/** What every signed-in screen needs from the app frame. */
type Shell = { unread: number; waiting: number; openChats: () => void; setLang: (l: SLang) => void; logout: () => void }
import { validityRef } from "./validity"
import {
  recoveryLink,
  openPanel, panelWhoami,
  peekScanCode, takeScanCode,
  backendOn, checkout, currentUserId, fetchListings, trackViews, ownerOverview, getMyListing, getRole, publishListing,
  revealContact, saveRole, compressImage, uploadPhoto, getProfile, saveProfile, getContactLimit, signIn, signUp, isAdmin, updateLocation, supabase, traderStatus, unpublishListing, signOut, myTrip, type MyTrip,
  pushState, type PushState, type ContactInfo, type Listing, type Profile,
} from "./api"
import compassImage from "./assets/anchorage-compass.jpg"
import traderImage from "./assets/trader-port.jpg"
import vesselOwnerImage from "./assets/vessel-owner-bridge.jpg"


type Language = "en" | "fa" | "ar"
type Page = "login" | "roles" | "onboarding" | "owner" | "trader" | "admin"

const copy = {
  en: {
    welcome: "WELCOME TO ANCHORAGE",
    headline: "Navigate what’s next.",
    intro:
      "Intelligent voyages, connected cargo, and complete visibility at sea.",
    access: "CAPTAIN’S ACCESS",
    signIn: "Sign in",
    secure: "SECURE",
    orContinue: "OR CONTINUE WITH",
    googleSignUp: "Sign up with Gmail",
    appleSignUp: "Sign up with Apple ID",
    email: "Email address",
    emailPlaceholder: "name@company.com",
    password: "Password",
    passwordPlaceholder: "Enter your password",
    remember: "Keep me signed in",
    forgot: "Forgot password?",
    enter: "Sign in",
    roleEyebrow: "PERSONALIZED ACCESS",
    roleTitle: "Choose your voyage.",
    roleIntro: "Select how you operate across the maritime network.",
    owner: "Vessel owner",
    ownerDescription: "Manage your fleet, voyages, and operations.",
    trader: "Trader",
    traderDescription: "Move cargo and discover smarter opportunities.",
    continue: "Continue",
    back: "Back",
    selected: "Access selected",
    chooseRole: "Select an access type",
    ownerConsole: "Vessel command",
    navigation: "Navigation",
    availability: "Cargo availability",
    livePosition: "Live position",
    gpsIdle: "GPS is ready to locate your vessel",
    gpsLoading: "Acquiring satellite position…",
    useGps: "Locate with GPS",
    routePlanner: "Voyage planner",
    chartStandard: "ENC chart layers",
    originPort: "Origin port",
    destinationPort: "Destination port",
    calculate: "Plot route",
    distance: "Estimated distance",
    eta: "Estimated voyage",
    publishTitle: "Announce cargo readiness",
    country: "Current country",
    berth: "Current port / berth",
    destinationEntry: "Destination",
    contactName: "Captain’s name",
    messenger: "Messaging app",
    contact: "Captain’s contact number (WhatsApp / Telegram)",
    waHint: "Only Langargah admins see this number (for announcements). Traders do not see it.",
    supportTitle: "Trip support contact",
    supportHint: "After a request is registered, the trader sees this name and number.",
    supportName: "Name (e.g. Captain Ahmad)",
    supportPhone: "Support phone number",
    proContact: "Contact visibility ready for Pro",
    proContactHint:
      "The number can be protected behind a Pro subscription later.",
    publish: "Publish to traders",
    published: "Your vessel is now visible to traders.",
    traderConsole: "Trade desk",
    findVessel: "Find an active vessel",
    searchHint: "Choose a country to see vessels ready for cargo.",
    searchCountry: "Search country",
    search: "Search vessels",
    hideVessels: "Vessel full · turn off",
    photoPick: "Choose a photo", photoChange: "Change photo",
    ledger: "Cargo ledger", ledgerSub: "Codes, pieces and delivery of every consignment", ledgerTrip: "Trip {n}", ledgerItems: "consignments",
    vesselPhoto: "Vessel photo",
    toLabel: "TO",
    chatWithCaptain: "Chat with captain",
    chatsLabel: "Chats",
    phBerth: "Sharjah Port",
    phDest: "Iran",
    phPhone: "+971 50 000 0000",
    shareLocLabel: "Live location sharing with traders",
    shareLocHint: "When you turn on your vessel, your live location (about 1 km) is shared so traders can see it.",
    gpsNeeded: "Allow location access (GPS) to activate your vessel — traders must see your real position.",
    liveLoc: "Live location",
    liveLocOn: "Location sharing is on",
    viewMap: "View on map",
    mapClose: "Close",
    locMatch: "✓ Matches the declared country",
    locMismatch: "Differs from the declared country",
    chatWa: "Chat on WhatsApp",
    chatTg: "Chat on Telegram",
    etaLabel: "ETA",
    skip: "Skip",
    connError: "Could not reach the server. Check your connection and try again.",
    loadError: "Couldn’t load the number. Tap to try again.",
    saveError: "Couldn’t save. Please check your connection and try again.",
    urgentLabel: "Accept small & urgent cargo",
    urgentHint: "Traders will see a badge on your card.",
    urgentBadge: "Small & urgent cargo",
    tagline: "Cargo and vessels, connected at sea.",
    welcomeBack: "Welcome back",
    createAccount: "Create your account",
    repeatPw: "Repeat password", pwMismatch: "The two passwords are not the same.", signupOk: "Sign-up successful", signupOkSub: "Now sign in with the same email and password.", goLogin: "Go to sign in", autoLogin: "Automatically in 3 seconds…", accountMade: "✓ Account created. Enter your password.", haveAccount2: "Have an account? Sign in", signupSub: "Just an email and a password",
    loginBtn: "Log in",
    signupBtn: "Sign up", staffLink: "Warehouse staff? Open the delivery panel",
    noAccount: "Don’t have an account?",
    haveAccount: "Already have an account?",
    signUpLink: "Sign up",
    loginLink: "Log in",
    badLogin: "Wrong email or password.",
    needInfo: "Enter your email and a password of at least 6 characters.",
    checkEmail: "Account created. Check your email to confirm it, then sign in.",
    emailTaken: "This email is already registered. Sign in instead.",
    providerOff: "{p} sign-in is not enabled yet.",
    googleBtn: "Gmail",
    appleBtn: "Apple ID",
    langCode: "en",
    tabNav: "Navigation",
    tabCargo: "Cargo",
    navStart: "Start GPS",
    navStop: "Stop GPS",
    navFollow: "Follow me",
    navSpeed: "Speed",
    navHeading: "Heading",
    navAccuracy: "Accuracy",
    navDownload: "Download Gulf maps (offline)",
    navDownloaded: "Maps saved offline",
    navOffline: "Offline",
    navOnline: "Online",
    navDenied: "Location access denied",
    navWaiting: "Waiting for GPS…",
    vesselName: "Vessel name",
    cargoType: "Cargo type",
    approxPrice: "Approx. price",
    capacityField: "Capacity",
    positionLabel: "Position",
    viewNumber: "Chat with captain",
    freeLeft: "{n} free views left this month",
    paywallTitle: "Free views used this month",
    buyOne: "Buy this number · $2",
    subscribe: "Subscribe · $19 / month",
    subscribedNote: "Subscribed · unlimited numbers",
    demoNote: "Demo only — no real payment.",
    previewLabel: "Exactly as traders see it",
    activeVessels: "Active vessels",
    available: "AVAILABLE",
    capacity: "Available capacity",
    contactCaptain: "Contact",
    noVessels: "No active vessel is listed in this country yet.",
  },
  fa: {
    welcome: "به لنگرگاه خوش آمدید",
    headline: "مسیر آینده را پیدا کنید.",
    intro: "سفرهای هوشمند، محموله‌های متصل و دید کامل در دریا.",
    access: "دسترسی فرمانده",
    signIn: "ورود",
    secure: "امن",
    orContinue: "یا ثبت‌نام با",
    googleSignUp: "ثبت‌نام با جیمیل",
    appleSignUp: "ثبت‌نام با اپل آیدی",
    email: "ایمیل",
    emailPlaceholder: "name@company.com",
    password: "رمز عبور",
    passwordPlaceholder: "رمز عبور را وارد کنید",
    remember: "مرا به خاطر بسپار",
    forgot: "رمز را فراموش کرده‌اید؟",
    enter: "ورود",
    roleEyebrow: "دسترسی اختصاصی",
    roleTitle: "مسیر خود را انتخاب کنید.",
    roleIntro: "نقش خود را در شبکه دریایی انتخاب کنید.",
    owner: "صاحب شناور",
    ownerDescription: "ناوگان، سفرها و عملیات خود را مدیریت کنید.",
    trader: "تاجر",
    traderDescription: "محموله‌ها را جابه‌جا کنید و فرصت‌های بهتر بیابید.",
    continue: "ادامه",
    back: "بازگشت",
    selected: "دسترسی انتخاب شد",
    chooseRole: "نوع دسترسی را انتخاب کنید",
    ownerConsole: "مرکز فرماندهی شناور",
    navigation: "ناوبری",
    availability: "اعلام آمادگی بارگیری",
    livePosition: "موقعیت زنده",
    gpsIdle: "GPS برای یافتن موقعیت شناور آماده است",
    gpsLoading: "در حال دریافت موقعیت ماهواره‌ای…",
    useGps: "مکان‌یابی با GPS",
    routePlanner: "برنامه‌ریزی سفر",
    chartStandard: "لایه‌های چارت ENC",
    originPort: "بندر مبدأ",
    destinationPort: "بندر مقصد",
    calculate: "تعیین مسیر",
    distance: "مسافت تقریبی",
    eta: "زمان تقریبی سفر",
    publishTitle: "اعلام آمادگی برای بارگیری",
    country: "کشور فعلی",
    berth: "اسکله یا بندر فعلی",
    destinationEntry: "مقصد",
    contactName: "نام ناخدا",
    messenger: "پیام‌رسان",
    contact: "شماره تماس ناخدا (واتساپ یا تلگرام)",
    waHint: "فقط مدیر لنگرگاه این شماره را می‌بیند (برای پیام‌های همگانی). به تاجرها نشان داده نمی‌شود.",
    supportTitle: "تماس پشتیبانی سفر",
    supportHint: "بعد از ثبت درخواست، این اسم و شماره به تاجر نشان داده می‌شود.",
    supportName: "نام (مثلاً ناخدا احمد)",
    supportPhone: "شمارهٔ تماس پشتیبانی",
    proContact: "آماده نمایش ویژه نسخه Pro",
    proContactHint:
      "بعداً می‌توانید نمایش شماره را فقط برای کاربران Pro فعال کنید.",
    publish: "نمایش برای تاجران",
    published: "شناور شما اکنون برای تاجران نمایش داده می‌شود.",
    traderConsole: "میز تجارت",
    findVessel: "پیدا کردن شناور فعال",
    searchHint:
      "کشور را انتخاب کنید تا شناورهای آماده بارگیری نمایش داده شوند.",
    searchCountry: "جست‌وجوی کشور",
    search: "جست‌وجوی شناور",
    hideVessels: "لنج تکمیل شد · خاموش کن",
    photoPick: "انتخاب عکس", photoChange: "عوض کردن عکس",
    ledger: "دفتر بار", ledgerSub: "کد، تعداد بسته و تحویل همهٔ بارها", ledgerTrip: "سفر {n}", ledgerItems: "محموله",
    vesselPhoto: "عکس شناور",
    toLabel: "مقصد",
    chatWithCaptain: "گفتگو با ناخدا",
    chatsLabel: "گفتگوها",
    phBerth: "اسکله شارجه",
    phDest: "ایران",
    phPhone: "+971 50 000 0000",
    shareLocLabel: "اشتراک موقعیت زنده با تاجران",
    shareLocHint: "با روشن کردن شناور، موقعیت زندهٔ شما (حدود ۱ کیلومتر) برای نمایش به تاجرها اشتراک گذاشته می‌شود.",
    gpsNeeded: "برای فعال کردن شناور، دسترسی موقعیت (GPS) را مجاز کنید — تاجر باید موقعیت واقعی شما را ببیند.",
    liveLoc: "موقعیت زنده",
    liveLocOn: "اشتراک موقعیت روشن است",
    viewMap: "دیدن روی نقشه",
    mapClose: "بستن",
    locMatch: "✓ با کشور اعلام‌شده همخوانی دارد",
    locMismatch: "با کشور اعلام‌شده همخوانی ندارد",
    chatWa: "گفتگو در واتساپ",
    chatTg: "گفتگو در تلگرام",
    etaLabel: "زمان رسیدن",
    skip: "رد کردن",
    connError: "اتصال به سرور برقرار نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.",
    loadError: "شماره بارگذاری نشد. دوباره بزنید.",
    saveError: "ذخیره نشد. اینترنت را بررسی کنید و دوباره امتحان کنید.",
    urgentLabel: "دریافت بار کوچک و فوری",
    urgentHint: "روی کارت شما برای تاجر نشان ویژه نمایش داده می‌شود.",
    urgentBadge: "بار کوچک و فوری",
    tagline: "بار و شناور، متصل در دریا.",
    welcomeBack: "خوش آمدید",
    createAccount: "ساخت حساب",
    repeatPw: "تکرار رمز عبور", pwMismatch: "دو رمز یکی نیست.", signupOk: "ثبت‌نام با موفقیت انجام شد", signupOkSub: "حالا با همین ایمیل و رمز وارد شوید.", goLogin: "رفتن به صفحهٔ ورود", autoLogin: "خودکار در ۳ ثانیه…", accountMade: "✓ حساب ساخته شد. رمز را وارد کنید.", haveAccount2: "حساب دارید؟ ورود", signupSub: "فقط ایمیل و یک رمز",
    loginBtn: "ورود",
    signupBtn: "ثبت‌نام", staffLink: "انباردار هستم · ورود به پنل تحویل",
    noAccount: "حساب ندارید؟",
    haveAccount: "حساب دارید؟",
    signUpLink: "ثبت‌نام",
    loginLink: "ورود",
    badLogin: "ایمیل یا رمز عبور اشتباه است.",
    needInfo: "ایمیل و یک رمز حداقل ۶ حرفی وارد کن.",
    checkEmail: "حساب ساخته شد. برای تأیید، ایمیلت را باز کن و لینک را بزن، بعد وارد شو.",
    emailTaken: "این ایمیل قبلاً ثبت شده. وارد شو.",
    providerOff: "ورود با {p} هنوز فعال نشده است.",
    googleBtn: "جیمیل",
    appleBtn: "اپل آیدی",
    langCode: "fa",
    tabNav: "ناوبری",
    tabCargo: "بار",
    navStart: "شروع GPS",
    navStop: "توقف GPS",
    navFollow: "دنبال کردن من",
    navSpeed: "سرعت",
    navHeading: "جهت",
    navAccuracy: "دقت",
    navDownload: "دانلود نقشهٔ خلیج فارس (آفلاین)",
    navDownloaded: "نقشه آفلاین ذخیره شد",
    navOffline: "آفلاین",
    navOnline: "آنلاین",
    navDenied: "دسترسی به موقعیت داده نشد",
    navWaiting: "در انتظار GPS…",
    vesselName: "نام شناور",
    cargoType: "نوع بار",
    approxPrice: "قیمت تقریبی",
    capacityField: "ظرفیت",
    positionLabel: "موقعیت",
    viewNumber: "گفتگو با ناخدا",
    freeLeft: "{n} بار رایگان در این ماه باقی مانده",
    paywallTitle: "سهمیهٔ رایگان این ماه تمام شد",
    buyOne: "خرید همین شماره · ۲ دلار",
    subscribe: "اشتراک · ۱۹ دلار در ماه",
    subscribedNote: "اشتراک فعال · شماره نامحدود",
    demoNote: "نسخهٔ نمایشی — پرداخت واقعی انجام نمی‌شود.",
    previewLabel: "دقیقاً همان‌طور که تاجر می‌بیند",
    activeVessels: "شناورهای فعال",
    available: "آماده بارگیری",
    capacity: "ظرفیت آزاد",
    contactCaptain: "ارتباط",
    noVessels: "هنوز شناور فعالی در این کشور ثبت نشده است.",
  },
  ar: {
    welcome: "مرحباً بكم في مرسى",
    headline: "أبحر نحو المستقبل.",
    intro: "رحلات ذكية وشحنات متصلة ورؤية متكاملة في البحر.",
    access: "دخول القبطان",
    signIn: "تسجيل الدخول",
    secure: "آمن",
    orContinue: "أو التسجيل عبر",
    googleSignUp: "التسجيل عبر Gmail",
    appleSignUp: "التسجيل عبر Apple ID",
    email: "البريد الإلكتروني",
    emailPlaceholder: "name@company.com",
    password: "كلمة المرور",
    passwordPlaceholder: "أدخل كلمة المرور",
    remember: "تذكرني",
    forgot: "نسيت كلمة المرور؟",
    enter: "تسجيل الدخول",
    roleEyebrow: "دخول مخصص",
    roleTitle: "اختر رحلتك.",
    roleIntro: "اختر دورك في شبكة النقل البحري.",
    owner: "مالك السفينة",
    ownerDescription: "أدر أسطولك ورحلاتك وعملياتك.",
    trader: "تاجر",
    traderDescription: "انقل البضائع واكتشف فرصاً أكثر ذكاءً.",
    continue: "متابعة",
    back: "رجوع",
    selected: "تم اختيار الدخول",
    chooseRole: "اختر نوع الدخول",
    ownerConsole: "قيادة السفينة",
    navigation: "الملاحة",
    availability: "جاهزية الشحن",
    livePosition: "الموقع المباشر",
    gpsIdle: "نظام GPS جاهز لتحديد موقع السفينة",
    gpsLoading: "جارٍ تحديد الموقع عبر الأقمار الصناعية…",
    useGps: "تحديد الموقع",
    routePlanner: "مخطط الرحلة",
    chartStandard: "طبقات خرائط ENC",
    originPort: "ميناء الانطلاق",
    destinationPort: "ميناء الوجهة",
    calculate: "رسم المسار",
    distance: "المسافة التقديرية",
    eta: "مدة الرحلة",
    publishTitle: "إعلان الجاهزية للشحن",
    country: "الدولة الحالية",
    berth: "الميناء أو الرصيف الحالي",
    destinationEntry: "الوجهة",
    contactName: "اسم القبطان",
    messenger: "تطبيق المراسلة",
    contact: "رقم تواصل القبطان (واتساب أو تيليجرام)",
    waHint: "يرى هذا الرقم مسؤولو «مرسى» فقط (للإعلانات). لا يراه التجار.",
    supportTitle: "رقم دعم الرحلة",
    supportHint: "بعد تسجيل الطلب يرى التاجر هذا الاسم والرقم.",
    supportName: "الاسم (مثلاً القبطان أحمد)",
    supportPhone: "رقم هاتف الدعم",
    proContact: "جاهز للعرض في نسخة Pro",
    proContactHint: "يمكن حماية الرقم باشتراك Pro لاحقاً.",
    publish: "النشر للتجار",
    published: "سفينتك ظاهرة الآن للتجار.",
    traderConsole: "مكتب التجارة",
    findVessel: "العثور على سفينة نشطة",
    searchHint: "اختر الدولة لعرض السفن الجاهزة للشحن.",
    searchCountry: "البحث حسب الدولة",
    search: "البحث عن سفن",
    hideVessels: "اكتملت السفينة · إيقاف",
    photoPick: "اختر صورة", photoChange: "تغيير الصورة",
    ledger: "دفتر الشحن", ledgerSub: "رموز وعدد الطرود وتسليم كل شحنة", ledgerTrip: "الرحلة {n}", ledgerItems: "شحنة",
    vesselPhoto: "صورة السفينة",
    toLabel: "الوجهة",
    chatWithCaptain: "محادثة مع القبطان",
    chatsLabel: "المحادثات",
    phBerth: "ميناء الشارقة",
    phDest: "إيران",
    phPhone: "+971 50 000 0000",
    shareLocLabel: "مشاركة الموقع المباشر مع التجار",
    shareLocHint: "عند تشغيل سفينتك تتم مشاركة موقعك المباشر (حوالي 1 كم) ليراه التجار.",
    gpsNeeded: "اسمح بالوصول إلى الموقع (GPS) لتفعيل سفينتك — يجب أن يرى التاجر موقعك الحقيقي.",
    liveLoc: "الموقع المباشر",
    liveLocOn: "مشاركة الموقع مفعّلة",
    viewMap: "عرض على الخريطة",
    mapClose: "إغلاق",
    locMatch: "✓ يطابق الدولة المعلنة",
    locMismatch: "لا يطابق الدولة المعلنة",
    chatWa: "محادثة على واتساب",
    chatTg: "محادثة على تيليجرام",
    etaLabel: "الوصول المتوقع",
    skip: "تخطي",
    connError: "تعذّر الاتصال بالخادم. تحقق من الاتصال وحاول مجدداً.",
    loadError: "تعذّر تحميل الرقم. اضغط للمحاولة مجدداً.",
    saveError: "تعذّر الحفظ. تحقق من الاتصال وحاول مرة أخرى.",
    urgentLabel: "استقبال الشحنات الصغيرة والعاجلة",
    urgentHint: "سيرى التجار شارة على بطاقتك.",
    urgentBadge: "شحنات صغيرة وعاجلة",
    tagline: "الشحن والسفن، متصلان في البحر.",
    welcomeBack: "أهلاً بعودتك",
    createAccount: "أنشئ حسابك",
    repeatPw: "تكرار كلمة المرور", pwMismatch: "كلمتا المرور غير متطابقتين.", signupOk: "تم التسجيل بنجاح", signupOkSub: "سجّل الدخول الآن بنفس البريد وكلمة المرور.", goLogin: "الذهاب لتسجيل الدخول", autoLogin: "تلقائياً خلال ٣ ثوانٍ…", accountMade: "✓ تم إنشاء الحساب. أدخل كلمة المرور.", haveAccount2: "لديك حساب؟ تسجيل الدخول", signupSub: "بريد إلكتروني وكلمة مرور فقط",
    loginBtn: "تسجيل الدخول",
    signupBtn: "إنشاء حساب", staffLink: "أمين مستودع؟ افتح لوحة التسليم",
    noAccount: "ليس لديك حساب؟",
    haveAccount: "لديك حساب بالفعل؟",
    signUpLink: "إنشاء حساب",
    loginLink: "تسجيل الدخول",
    badLogin: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    needInfo: "أدخل بريدك الإلكتروني وكلمة مرور من ٦ أحرف على الأقل.",
    checkEmail: "تم إنشاء الحساب. افتح بريدك وأكّد الحساب ثم سجّل الدخول.",
    emailTaken: "هذا البريد مسجّل بالفعل. سجّل الدخول.",
    providerOff: "تسجيل الدخول عبر {p} غير مفعّل بعد.",
    googleBtn: "جيميل",
    appleBtn: "Apple ID",
    langCode: "ar",
    tabNav: "الملاحة",
    tabCargo: "الشحن",
    navStart: "بدء GPS",
    navStop: "إيقاف GPS",
    navFollow: "تتبعني",
    navSpeed: "السرعة",
    navHeading: "الاتجاه",
    navAccuracy: "الدقة",
    navDownload: "تنزيل خرائط الخليج (دون اتصال)",
    navDownloaded: "الخرائط محفوظة دون اتصال",
    navOffline: "دون اتصال",
    navOnline: "متصل",
    navDenied: "تم رفض الوصول إلى الموقع",
    navWaiting: "بانتظار GPS…",
    vesselName: "اسم السفينة",
    cargoType: "نوع الحمولة",
    approxPrice: "السعر التقريبي",
    capacityField: "السعة",
    positionLabel: "الموقع",
    viewNumber: "محادثة مع القبطان",
    freeLeft: "{n} مشاهدات مجانية متبقية هذا الشهر",
    paywallTitle: "انتهت المشاهدات المجانية هذا الشهر",
    buyOne: "شراء هذا الرقم · 2$",
    subscribe: "اشتراك · 19$ شهريًا",
    subscribedNote: "اشتراك نشط · أرقام غير محدودة",
    demoNote: "عرض تجريبي فقط — لا يوجد دفع حقيقي.",
    previewLabel: "تمامًا كما يراه التجار",
    activeVessels: "السفن النشطة",
    available: "متاحة",
    capacity: "السعة المتاحة",
    contactCaptain: "تواصل",
    noVessels: "لا توجد سفينة نشطة مسجلة في هذه الدولة بعد.",
  },
}

type AppCopy = typeof copy[Language]

const ports = [
  {
    id: "bandar-abbas",
    name: "Bandar Abbas",
    country: "Iran",
    lat: 27.18,
    lon: 56.27,
  },
  {
    id: "jebel-ali",
    name: "Jebel Ali",
    country: "UAE",
    lat: 25.01,
    lon: 55.06,
  },
  { id: "mumbai", name: "Mumbai", country: "India", lat: 18.95, lon: 72.95 },
  {
    id: "singapore",
    name: "Singapore",
    country: "Singapore",
    lat: 1.26,
    lon: 103.84,
  },
  { id: "mombasa", name: "Mombasa", country: "Kenya", lat: -4.04, lon: 39.66 },
  {
    id: "istanbul",
    name: "Istanbul",
    country: "Türkiye",
    lat: 41.02,
    lon: 28.98,
  },
  {
    id: "rotterdam",
    name: "Rotterdam",
    country: "Netherlands",
    lat: 51.95,
    lon: 4.14,
  },
  {
    id: "shanghai",
    name: "Shanghai",
    country: "China",
    lat: 31.23,
    lon: 121.47,
  },
]

const vessels = [
  {
    name: "Ocean Aria",
    type: "Container vessel",
    country: "Iran",
    from: "bandar-abbas",
    to: "jebel-ali",
    capacity: "1,240 TEU",
    eta: "18 h",
  },
  {
    name: "Noura 7",
    type: "Cargo dhow",
    country: "Iran",
    from: "bandar-abbas",
    to: "jebel-ali",
    capacity: "420 t",
    eta: "22 h",
  },
  {
    name: "Meridian Star",
    type: "Container vessel",
    country: "India",
    from: "mumbai",
    to: "singapore",
    capacity: "2,800 TEU",
    eta: "6 d",
  },
  {
    name: "Caspian Pearl",
    type: "Bulk carrier",
    country: "UAE",
    from: "jebel-ali",
    to: "mombasa",
    capacity: "8,500 t",
    eta: "5 d",
  },
]

const countries = [
  "Iran", "UAE", "Oman", "Saudi Arabia", "Kuwait", "Qatar", "Bahrain", "Iraq",
  "Pakistan", "India", "Yemen", "Somalia", "Djibouti",
]
const countryNames: Record<string, { fa: string; ar: string }> = {
  Iran: { fa: "ایران", ar: "إيران" },
  UAE: { fa: "امارات (دبی)", ar: "الإمارات (دبي)" },
  Oman: { fa: "عمان", ar: "عُمان" },
  "Saudi Arabia": { fa: "عربستان سعودی", ar: "السعودية" },
  Kuwait: { fa: "کویت", ar: "الكويت" },
  Qatar: { fa: "قطر", ar: "قطر" },
  Bahrain: { fa: "بحرین", ar: "البحرين" },
  Iraq: { fa: "عراق", ar: "العراق" },
  Pakistan: { fa: "پاکستان", ar: "باكستان" },
  India: { fa: "هند", ar: "الهند" },
  Yemen: { fa: "یمن", ar: "اليمن" },
  Somalia: { fa: "سومالی", ar: "الصومال" },
  Djibouti: { fa: "جیبوتی", ar: "جيبوتي" },
}

function getRouteStats(originId: string, destinationId: string) {
  const origin = ports.find((port) => port.id === originId) ?? ports[0]
  const destination =
    ports.find((port) => port.id === destinationId) ?? ports[1]
  const toRadians = (value: number) => (value * Math.PI) / 180
  const latitudeDelta = toRadians(destination.lat - origin.lat)
  const longitudeDelta = toRadians(destination.lon - origin.lon)
  const startLatitude = toRadians(origin.lat)
  const endLatitude = toRadians(destination.lat)
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(startLatitude) *
      Math.cos(endLatitude) *
      Math.sin(longitudeDelta / 2) ** 2
  const kilometers =
    6371 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  const nauticalMiles = Math.max(0, Math.round(kilometers / 1.852))
  const voyageHours = Math.round(nauticalMiles / 14)
  const days = Math.floor(voyageHours / 24)
  const hours = voyageHours % 24

  return {
    nauticalMiles,
    duration: days > 0 ? `${days} d ${hours} h` : `${hours} h`,
  }
}

function BrandMark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 44 44" fill="none">
        <path d="M10 28.5c4.1-1.4 7.3-1.4 11.4 0s7.3 1.4 11.4 0" />
        <path d="M12.5 33c3.4-1.1 6.1-1.1 9.5 0s6.1 1.1 9.5 0" />
        <path d="M22 8v16.5M16.8 14.5 22 8l5.2 6.5" />
      </svg>
    </div>
  )
}

function DhowArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 240 170" aria-hidden="true">
      <path d="M118 8v100" stroke="#7a4a2a" strokeWidth="3" />
      <path d="M118 12 28 98h90z" fill="#f7ecd2" />
      <path d="M124 26 214 98h-90z" fill="#efdcb0" />
      <path d="M118 12 28 98M124 26 214 98" stroke="#d9b86c" strokeWidth="1.4" fill="none" />
      <path d="M118 8l20 6-20 6z" fill="#c4553b" />
      <rect x="86" y="92" width="22" height="16" rx="2" fill="#4f9aa6" />
      <rect x="110" y="94" width="20" height="14" rx="2" fill="#d9b86c" />
      <rect x="132" y="90" width="22" height="18" rx="2" fill="#c4553b" />
      <path d="M8 104c34 4 70 6 112 6s76-4 112-14l-16 30c-10 10-26 14-46 14H62c-24 0-42-12-54-36z" fill="#8a4b2a" stroke="#d9b86c" strokeWidth="2" />
      <path d="M16 112c40 4 78 6 112 6s70-4 100-12" stroke="#f0d896" strokeWidth="2.2" fill="none" />
      <circle cx="58" cy="126" r="3" fill="#f0d896" /><circle cx="84" cy="130" r="3" fill="#f0d896" /><circle cx="110" cy="132" r="3" fill="#f0d896" />
    </svg>
  )
}

function WaveStrip() {
  return (
    <svg className="wave-strip" viewBox="0 0 1200 40" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 20q50-20 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0v20H0z" />
    </svg>
  )
}

function Compass() {
  return (
    <div className="compass" aria-hidden="true">
      <img src={compassImage} alt="" />
    </div>
  )
}

function Header({
  language,
  onLanguageChange,
}: {
  language: Language
  onLanguageChange: (language: Language) => void
}) {
  return (
    <header className="app-header">
      <div className="brand">
        <BrandMark />
        <div>
          <p
            className={`brand-name ${
              language !== "en" ? "localized-brand" : ""
            }`}
          >
            {language === "en"
              ? "ANCHORAGE"
              : language === "fa"
                ? "لنگرگاه"
                : "مرسى"}
          </p>
          <p className="brand-subtitle">AI MARITIME</p>
        </div>
      </div>

      <div className="header-tools">
        <label className="language-control">
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M3.8 12h16.4M12 3.5c2.1 2.3 3.2 5.1 3.2 8.5S14.1 18.2 12 20.5M12 3.5C9.9 5.8 8.8 8.6 8.8 12s1.1 6.2 3.2 8.5" />
          </svg>
          <select
            aria-label="Language"
            value={language}
            onChange={(event) =>
              onLanguageChange(event.target.value as Language)
            }
          >
            <option value="en">EN</option>
            <option value="fa">FA</option>
            <option value="ar">AR</option>
          </select>
          <svg className="chevron" viewBox="0 0 12 12" fill="none">
            <path d="m3 4.5 3 3 3-3" />
          </svg>
        </label>
        <Compass />
      </div>
    </header>
  )
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 6.5h16v11H4z" />
      <path d="m5 7.5 7 5 7-5" />
    </svg>
  )
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10M12 14v2" />
    </svg>
  )
}

function EyeIcon({ hidden }: { hidden: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 12s3.1-5 8.5-5 8.5 5 8.5 5-3.1 5-8.5 5-8.5-5-8.5-5Z" />
      <circle cx="12" cy="12" r="2.2" />
      {hidden && <path d="m5 5 14 14" />}
    </svg>
  )
}

function PortSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="dashboard-field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {ports.map((port) => (
          <option value={port.id} key={port.id}>
            {port.name} · {port.country}
          </option>
        ))}
      </select>
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="m3 4.5 3 3 3-3" />
      </svg>
    </label>
  )
}

function CountrySelect({
  label,
  value,
  onChange,
  lang,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  lang: string
  disabled?: boolean
}) {
  return (
    <label className="dashboard-field">
      <span>{label}</span>
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {countries.map((country) => (
          <option value={country} key={country}>
            {lang === "en" ? country : (countryNames[country]?.[lang as "fa" | "ar"] ?? country)}
          </option>
        ))}
      </select>
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="m3 4.5 3 3 3-3" />
      </svg>
    </label>
  )
}

function OfflineMap({
  origin,
  destination,
  position,
}: {
  origin: string
  destination: string
  position: { latitude: number; longitude: number } | null
}) {
  const start = ports.find((port) => port.id === origin) ?? ports[0]
  const end = ports.find((port) => port.id === destination) ?? ports[1]
  const project = (lat: number, lon: number) => ({
    x: ((lon + 180) / 360) * 360,
    y: ((90 - lat) / 180) * 210,
  })
  const a = project(start.lat, start.lon)
  const b = project(end.lat, end.lon)
  const gps = position ? project(position.latitude, position.longitude) : null
  const curve = `M ${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - 34} ${b.x} ${b.y}`

  return (
    <div className="offline-map">
      <div className="map-grid" />
      <div className="chart-layer-strip">
        <span>S-100</span>
        <span className="active">S-101</span>
        <span>S-102</span>
        <span>S-104</span>
      </div>
      <svg
        viewBox="0 0 360 210"
        role="img"
        aria-label="Offline maritime route map"
      >
        <path
          className="land"
          d="M0 26 26 18l18 12 21-5 22 14-4 20-21 5-7 19-30 4L0 77ZM102 12l43-8 40 12 26-3 18 18-12 20-27 4-16 18-25-8-17-20-29-8ZM206 79l32-19 43 5 20 20-7 26-34 5-17 20-31-11-19-23ZM280 151l29-13 38 8 13 24-18 24-38 3-24-18ZM76 127l22-9 18 13-4 21-26 8-19-14Z"
        />
        <path
          className="coastline"
          d="M0 26 26 18l18 12 21-5 22 14M102 12l43-8 40 12 26-3M206 79l32-19 43 5 20 20M280 151l29-13 38 8"
        />
        <path className="route-halo" d={curve} />
        <path className="route-line" d={curve} />
        <circle className="port-point" cx={a.x} cy={a.y} r="4" />
        <circle className="port-point destination" cx={b.x} cy={b.y} r="4" />
        {gps && (
          <g className="gps-point">
            <circle cx={gps.x} cy={gps.y} r="10" />
            <circle cx={gps.x} cy={gps.y} r="3.5" />
          </g>
        )}
      </svg>
      <span className="offline-badge">
        <span />
        OFFLINE CHART
      </span>
      <div className="map-tools" aria-hidden="true">
        <span>+</span>
        <span>−</span>
        <span>⌖</span>
      </div>
      <div className="map-route-labels">
        <span>{start.name}</span>
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M5 12h13M14 8l4 4-4 4" />
        </svg>
        <span>{end.name}</span>
      </div>
    </div>
  )
}

function DashboardBack({
  label,
  onBack,
}: {
  label: string
  onBack: () => void
}) {
  return (
    <button
      className="back-button dashboard-back"
      type="button"
      onClick={onBack}
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M19 12H6M10 8l-4 4 4 4" />
      </svg>
      {label}
    </button>
  )
}

function ShipIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 56" aria-hidden="true">
      <rect x="22" y="14" width="14" height="10" fill="#d9b86c" />
      <rect x="38" y="14" width="14" height="10" fill="#c4553b" />
      <rect x="54" y="14" width="14" height="10" fill="#4f9aa6" />
      <rect x="30" y="25" width="14" height="10" fill="#4f9aa6" />
      <rect x="46" y="25" width="14" height="10" fill="#d9b86c" />
      <rect x="78" y="10" width="18" height="25" fill="#e8eef0" />
      <rect x="82" y="14" width="10" height="4" fill="#0b3a44" />
      <rect x="85" y="3" width="4" height="8" fill="#c4553b" />
      <path d="M8 35h100l-10 15H20z" fill="#0b2f38" stroke="#d9b86c" strokeWidth="1.5" />
    </svg>
  )
}

function DhowIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 64" aria-hidden="true">
      <path d="M58 4v40" stroke="#d9b86c" strokeWidth="2" />
      <path d="M58 6 14 40h44z" fill="#f2e6c4" />
      <path d="M62 14 100 40H62z" fill="#e8d39a" />
      <path d="M4 44c18 2 34 3 56 3s40-3 56-8l-8 14c-6 5-14 7-24 7H34C22 60 12 54 4 44z" fill="#6b3f24" stroke="#d9b86c" strokeWidth="1.5" />
      <path d="M10 46h100" stroke="#d9b86c" strokeWidth="1.5" />
    </svg>
  )
}

type Contacts = {
  used: number
  revealed: string[]
  subscribed: boolean
  info: Record<string, ContactInfo>
  limit: number | null // null = free for everyone (set in the app_settings table)
}

const demoVessels: Listing[] = vessels.map((v, i) => ({
  name: v.name,
  type: v.type,
  country: v.country,
  position: ports.find((p) => p.id === v.from)?.name ?? "",
  destination: ports.find((p) => p.id === v.to)?.name ?? "",
  capacity: v.capacity,
  eta: v.eta,
  cargo: ["Containers", "General cargo", "Containers", "Bulk grain"][i],
  price: ["$18,000", "$6,500", "$24,000", "$31,000"][i],
  contactName: ["Capt. Rahimi", "Capt. Nouri", "Capt. Mehta", "Capt. Saleh"][i],
  messenger: i % 2 ? "telegram" : "whatsapp",
  phone: `+98 912 000 0${i}${i}${i}`,
  photo: [traderImage, compassImage, vesselOwnerImage, traderImage][i],
}))

type L3 = "en" | "fa" | "ar"
const COUNTRY_BOX: Record<string, [number, number, number, number]> = {
  Iran: [24.5, 39.8, 44, 63.4], UAE: [22.4, 26.3, 51, 56.7], Oman: [16.5, 26.6, 52, 60], "Saudi Arabia": [16, 32.2, 34.5, 55.7],
  Kuwait: [28.5, 30.2, 46.5, 48.8], Qatar: [24.4, 26.3, 50.6, 51.8], Bahrain: [25.5, 26.4, 50.3, 50.9], Iraq: [29, 37.5, 38.7, 48.8],
  Pakistan: [23.4, 37, 60.8, 77.9], India: [6, 35.7, 68, 97.5], Yemen: [12, 19, 42.5, 54.5], Somalia: [-1.7, 12, 41, 51.5], Djibouti: [10.9, 12.8, 41.7, 43.6],
}
const typeNames: Record<string, Record<L3, string>> = {
  dhow: { en: "Dhow (Lenj)", fa: "لنج", ar: "لنج (داو)" },
  cargo: { en: "Cargo ship", fa: "کشتی باری", ar: "سفينة شحن" },
  other: { en: "Vessel", fa: "شناور", ar: "سفينة" },
}
function typeLabel(type: string, lang: string) {
  const s = type.toLowerCase()
  const k = s.includes("dhow") || s.includes("lenj") ? "dhow" : s === "other" ? "other" : s.includes("cargo") || s.includes("vessel") || s.includes("ship") ? "cargo" : null
  return k ? typeNames[k][lang as L3] : type
}
function placeLabel(v: Listing, lang: string) {
  const suffix = `, ${v.country}`
  const berth = v.position.endsWith(suffix) ? v.position.slice(0, -suffix.length) : v.position
  const c = lang === "en" ? v.country : (countryNames[v.country]?.[lang as "fa" | "ar"] ?? v.country)
  return (
    <>
      {berth && <bdi>{berth}</bdi>}
      {berth ? (lang === "en" ? ", " : "، ") : ""}
      <bdi>{c}</bdi>
    </>
  )
}
function agoLabel(iso: string, lang: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  const f = new Intl.RelativeTimeFormat(lang, { numeric: "auto" })
  return mins < 60 ? f.format(-mins, "minute") : mins < 1440 ? f.format(-Math.round(mins / 60), "hour") : f.format(-Math.round(mins / 1440), "day")
}
function insideCountry(v: Listing) {
  const b = COUNTRY_BOX[v.country]
  if (!b || v.lat == null || v.lon == null) return null
  return v.lat >= b[0] && v.lat <= b[1] && v.lon >= b[2] && v.lon <= b[3]
}
function chatHref(phone: string, messenger: string) {
  const d = phone.replace(/\D/g, "").replace(/^00/, "")
  return messenger === "telegram" ? `https://t.me/+${d}` : `https://wa.me/${d}`
}

const ChatCtx = createContext<(listingId: string) => void>(() => {})

function ContactAction({ v, text, contacts, setContacts, preview }: {
  v: Listing
  text: AppCopy
  contacts: Contacts
  setContacts: (c: Contacts) => void
  preview?: boolean
}) {
  const [pay, setPay] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const startChat = useContext(ChatCtx)
  const k = v.id ?? v.name
  const info = contacts.info[k]
  const open = !!info || (!backendOn && (contacts.subscribed || contacts.revealed.includes(k)))
  const limited = contacts.limit != null
  const left = limited ? Math.max(0, contacts.limit! - contacts.used) : Infinity
  if (backendOn) {
    // chat replaces showing the phone number
    return (
      <div className="contact-box">
        <button type="button" className="view-number" disabled={preview || !v.id} onClick={() => v.id && startChat(v.id)}>
          {text.chatWithCaptain}
        </button>
      </div>
    )
  }
  if (open) {
    const c = info ?? { phone: v.phone, contactName: v.contactName, messenger: v.messenger }
    return (
      <div className="contact-box open">
        <small>
          {c.contactName} · {c.messenger === "telegram" ? "Telegram" : "WhatsApp"}
        </small>
        <a className="contact-link" href={chatHref(c.phone, c.messenger)} target="_blank" rel="noopener noreferrer">
          <strong dir="ltr">{c.phone}</strong>
          <span>{c.messenger === "telegram" ? text.chatTg : text.chatWa}</span>
        </a>
      </div>
    )
  }
  async function view() {
    if (preview || busy) return
    if (backendOn && v.id) {
      setBusy(true)
      setFailed(false)
      try {
        const r = await revealContact(v.id)
        if (r === "quota") setPay(true)
        else
          setContacts({
            ...contacts,
            used: contacts.subscribed ? contacts.used : contacts.used + 1,
            info: { ...contacts.info, [k]: r },
          })
      } catch (e) {
        console.error(e)
        setFailed(true)
      } finally {
        setBusy(false)
      }
      return
    }
    if (!limited || left > 0) {
      setContacts({ ...contacts, used: contacts.used + 1, revealed: [...contacts.revealed, k] })
    } else setPay(true)
  }
  function buy(kind: "single" | "subscription") {
    if (backendOn) return checkout(kind, v.id).catch(console.error)
    if (kind === "single") setContacts({ ...contacts, revealed: [...contacts.revealed, k] })
    else setContacts({ ...contacts, subscribed: true })
  }
  return (
    <div className="contact-box">
      <button type="button" className="view-number" onClick={view} disabled={preview || busy} aria-busy={busy}>
        {busy ? <span className="spin" aria-hidden="true" /> : text.viewNumber}
      </button>
      {failed && <small className="inline-error">{text.loadError}</small>}
      {limited && <small>{text.freeLeft.replace("{n}", String(left))}</small>}
      {pay && limited && (
        <div className="paywall">
          <strong>{text.paywallTitle}</strong>
          <button type="button" onClick={() => buy("single")}>
            {text.buyOne}
          </button>
          <button type="button" onClick={() => buy("subscription")}>
            {text.subscribe}
          </button>
          {!backendOn && <small>{text.demoNote}</small>}
        </div>
      )}
    </div>
  )
}

function VesselCard({ v, index, text, contacts, setContacts, preview }: {
  v: Listing
  index: number
  text: AppCopy
  contacts: Contacts
  setContacts: (c: Contacts) => void
  preview?: boolean
}) {
  const [showMap, setShowMap] = useState(false)
  return (
    <article className="vessel-result">
      {showMap && v.lat != null && v.lon != null && (
        <Suspense fallback={<div className="vmap-modal" />}>
          <VesselMapModal lat={v.lat} lon={v.lon} title={v.name} sub={`${v.position}`} close={text.mapClose} onClose={() => setShowMap(false)} />
        </Suspense>
      )}
      {v.urgent && <span className="urgent-badge">{text.urgentBadge}</span>}
      <img className="vessel-photo" src={v.photo} alt={v.name} />
      <div className="vessel-result-top">
        <span className="vessel-number">
          {typeLabel(v.type, "en") === typeNames.dhow.en ? <DhowIcon className="type-icon" /> : <ShipIcon className="type-icon" />}
          0{index + 1}
        </span>
        <span className="availability-chip">
          <i /> {text.available}
        </span>
      </div>
      <h3>{v.name}</h3>
      <p>{[typeLabel(v.type, text.langCode), v.cargo].filter(Boolean).join(" · ")}</p>
      <div className="vessel-route">
        <span>
          <small>{text.positionLabel}</small>
          <span dir="auto">{placeLabel(v, text.langCode)}</span>
        </span>
        <svg className="route-arrow" viewBox="0 0 96 20" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="routeGrad" x1="0" x2="1">
              <stop offset="0" stopColor="#3fd6b8" />
              <stop offset="1" stopColor="#f0d896" />
            </linearGradient>
          </defs>
          <circle cx="5" cy="10" r="3.2" fill="#3fd6b8" />
          <circle className="route-ping" cx="5" cy="10" r="3.2" stroke="#3fd6b8" strokeWidth="1.2" />
          <path className="route-line" d="M11 10h68" stroke="url(#routeGrad)" strokeWidth="2" strokeLinecap="round" strokeDasharray="2 6" />
          <path className="route-head" d="M76 4.5 87 10 76 15.5" stroke="#f0d896" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle r="2.4" fill="#fff">
            <animateMotion dur="1.8s" repeatCount="indefinite" path="M11 10h68" />
          </circle>
        </svg>
        <span>
          <small>{text.toLabel}</small>
          {v.destination}
        </span>
      </div>
      {(v.shareLocation || backendOn) && (() => {
        const has = v.lat != null && v.lon != null
        const inside = has ? insideCountry(v) : null
        return (
          <div className="loc-row">
            <span className={`loc-dot ${inside === false ? "warn" : ""}`} />
            <span>{has && v.locAt ? `${text.liveLoc} · ${agoLabel(v.locAt, text.langCode)}` : text.liveLocOn}</span>
            {has && (
              <button type="button" className="loc-map-btn" onClick={() => setShowMap(true)}>{text.viewMap}</button>
            )}
            {inside === true && <em>{text.locMatch}</em>}
            {inside === false && <em className="warn">{text.locMismatch}</em>}
          </div>
        )
      })()}
      {(v.capacity || v.price || v.eta) && (
        <div className="vessel-facts">
          {v.capacity && (
            <span>
              <small>{text.capacity}</small>
              <strong>{v.capacity}</strong>
            </span>
          )}
          {v.price && (
            <span>
              <small>{text.approxPrice}</small>
              <strong>{v.price}</strong>
            </span>
          )}
          {v.eta && (
            <span>
              <small>{text.etaLabel}</small>
              <strong>{v.eta}</strong>
            </span>
          )}
        </div>
      )}
      <ContactAction v={v} text={text} contacts={contacts} setContacts={setContacts} preview={preview} />
    </article>
  )
}

const fmtNum = (n: number, lang: string) => (lang === "en" ? String(n) : n.toLocaleString(lang === "fa" ? "fa-IR" : "ar"))

function OwnerDashboard({
  text,
  onBack,
  listing,
  setListing,
  contacts,
  setContacts,
  profile,
  onOpenConv,
  shell,
}: {
  text: AppCopy
  onBack: () => void
  listing: Listing | null
  setListing: (l: Listing | null, blob?: Blob | null) => void | Promise<void>
  contacts: Contacts
  setContacts: (c: Contacts) => void
  profile: Profile | null
  onOpenConv: (conv: string) => void
  shell: Shell
}) {
  const [ownerCountry, setOwnerCountry] = useState(listing?.country ?? profile?.country ?? "UAE")
  const published = !!listing
  const [tab, setTab] = useState<"home" | "ledger" | "ready" | "requests" | "profile" | "nav">(() => (peekScanCode() ? "ledger" : "home"))
  const st = shellText(text.langCode as SLang)
  useEffect(() => { window.scrollTo(0, 0) }, [tab])
  const [gpsErr, setGpsErr] = useState(false)
  const [trip, setTrip] = useState<MyTrip | null>(null)
  const [sheet, setSheet] = useState<"sail" | "deliver" | null>(null)
  const [toast, setToast] = useState("")
  const loadTrip = () => { if (backendOn) myTrip().then(setTrip).catch(() => {}) }
  useEffect(() => {
    loadTrip()
    const i = setInterval(() => document.visibilityState === "visible" && loadTrip(), 60000)
    return () => clearInterval(i)
  }, [!!listing])
  useEffect(() => {
    if (!toast) return
    const x = setTimeout(() => setToast(""), 4500)
    return () => clearTimeout(x)
  }, [toast])
  const tripTraders = trip?.trip?.traders ?? []
  const sailing = trip?.trip?.status === "sailing"
  // the position is shared while the vessel is on, and for traders with a registered request until delivery
  const sharing = !!listing?.shareLocation || tripTraders.length > 0
  useEffect(() => {
    if (!backendOn || !sharing || !navigator.geolocation) return
    let last = 0
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const now = Date.now()
        if (now - last < 60000) return
        last = now
        updateLocation(p.coords.latitude, p.coords.longitude).catch(() => {})
      },
      () => {},
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 30000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [sharing])
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoUrl, setPhotoUrl] = useState(listing?.photo ?? "")

  return (
    <div className="dashboard-content sh-content">
      {tab === "home" && (
        <OwnerHome lang={text.langCode as SLang} profile={profile} unread={shell.unread} onTab={(k) => setTab(k as typeof tab)}
          onChat={(c) => (c ? onOpenConv(c) : shell.openChats())} onMap={() => setTab("nav")} />
      )}
      {tab === "requests" && <RequestsTab lang={text.langCode as SLang} onChat={onOpenConv} />}
      {tab === "ledger" && backendOn && (
        <Suspense fallback={<div className="lg-loading"><span className="spin" /></div>}>
          <Ledger inline lang={text.langCode as DLang} onClose={() => setTab("home")} onChat={onOpenConv} />
        </Suspense>
      )}
      {tab === "profile" && (
        <ProfileTab lang={text.langCode as SLang} role="owner" profile={profile} onLang={shell.setLang} onLogout={shell.logout} countryLabel={(c) => (text.langCode === "en" ? c : (countryNames[c]?.[text.langCode as "fa" | "ar"] ?? c))}
          rows={[
            { icon: "⛵", label: st.vesselInfo, value: listing?.name ?? profile?.vesselName ?? "", onClick: () => setTab("ready") },
            { icon: "🧭", label: st.navRow, onClick: () => setTab("nav") },
            { icon: "📒", label: st.ledger, onClick: () => setTab("ledger") },
            { icon: "🖥", label: st.panelRow, onClick: () => openPanel() },
          ]} />
      )}
      {tab === "nav" && (
        <>
        <button type="button" className="sh-back" onClick={() => setTab("home")}>{text.langCode === "en" ? "‹" : "›"} {st.home}</button>
        <button type="button" className="sh-recenter" onClick={() => window.dispatchEvent(new Event("anchorage-recenter"))} aria-label={text.navFollow}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" fill="currentColor" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>
        </button>
        <Suspense fallback={<div className="nav-full" />}>
        <NavigationPanel
          lang={text.langCode as L3}
          t={{
            start: text.navStart, stop: text.navStop, follow: text.navFollow, speed: text.navSpeed,
            heading: text.navHeading, accuracy: text.navAccuracy, download: text.navDownload,
            downloaded: text.navDownloaded, offline: text.navOffline, online: text.navOnline,
            denied: text.navDenied, waiting: text.navWaiting,
          }}
        />
        </Suspense>
        </>
      )}
      <div style={{ display: tab === "ready" ? undefined : "none" }}>
        <header className="sh-title"><h1>⚓ {st.ready}</h1><small>{published ? st.on : sailing ? st.sailing : st.off}</small></header>
        {trip?.trip && (
          <TripPanel lang={text.langCode as DLang} status={trip.trip.status} traders={tripTraders} items={trip.trip.items ?? 0} startedAt={trip.trip.started_at} onDeliver={() => setSheet("deliver")} />
        )}
        <form
          style={sailing ? { display: "none" } : undefined}
          className="dashboard-panel availability-panel"
          ref={validityRef(text.langCode as L3)}
          onSubmit={async (event) => {
            const form = event.currentTarget
            event.preventDefault()
            if (sailing) return setSheet("deliver")
            if (listing) return backendOn ? setSheet("sail") : setListing(null)
            if (backendOn) {
              setGpsErr(false)
              const ok = await new Promise<boolean>((res) => {
                if (!navigator.geolocation) return res(false)
                navigator.geolocation.getCurrentPosition(() => res(true), () => res(false), { timeout: 15000, maximumAge: 60000 })
              })
              if (!ok) return setGpsErr(true)
            }
            const f = new FormData(form)
            const g = (k: string) => String(f.get(k) ?? "")
            const photo = photoUrl || vesselOwnerImage
            setListing({
              name: g("vesselName"),
              type: profile?.vesselType || "cargo",
              country: ownerCountry,
              position: g("berth"),
              destination: g("destination"),
              capacity: "",
              cargo: "",
              price: "",
              contactName: g("contactName"),
              messenger: g("messenger"),
              phone: g("phone"),
              supportName: g("supportName"),
              supportPhone: g("supportPhone"),
              photo,
              urgent: f.get("urgent") === "on",
              shareLocation: true,
            }, backendOn ? photoBlob : null)
          }}
        >
          <div className="section-heading">
            <span>01</span>
            <div>
              <p className="eyebrow">OPEN FOR CARGO</p>
              <h2>{text.publishTitle}</h2>
            </div>
          </div>
          <div className="dashboard-form-grid">
            <CountrySelect
              label={text.country}
              value={ownerCountry}
              onChange={setOwnerCountry}
              lang={text.langCode}
              disabled={published}
            />
            <label className="dashboard-field">
              <span>{text.berth}</span>
              <input name="berth" disabled={published} defaultValue={listing ? listing.position.replace(/, [^,]*$/, "") : undefined} placeholder={text.phBerth} required />
            </label>
          </div>
          <label className="dashboard-field">
            <span>{text.destinationEntry}</span>
            <input name="destination" disabled={published} defaultValue={listing?.destination} placeholder={text.phDest} required />
          </label>
          <div className="dashboard-form-grid">
            <label className="dashboard-field">
              <span>{text.vesselName}</span>
              <input name="vesselName" disabled={published} defaultValue={listing?.name ?? profile?.vesselName ?? ""} required />
            </label>
          </div>
          <label className="dashboard-field photo-field">
            <span>{text.vesselPhoto}</span>
            <span className={`photo-pick ${published ? "off" : ""}`}>{photoUrl ? "📷 " + text.photoChange : "📷 " + text.photoPick}</span>
            <input
              className="visually-hidden"
              type="file"
              accept="image/*"
              disabled={published}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const blob = await compressImage(file)
                setPhotoBlob(blob)
                setPhotoUrl(URL.createObjectURL(blob))
              }}
            />
            {photoUrl && <img className="photo-thumb" src={photoUrl} alt="" />}
          </label>
          <div className="dashboard-form-grid">
            <label className="dashboard-field">
              <span>{text.contactName}</span>
              <input name="contactName" disabled={published} defaultValue={listing?.contactName ?? profile?.fullName} required />
            </label>
            <label className="dashboard-field">
              <span>{text.messenger}</span>
              <select name="messenger" disabled={published} defaultValue={listing?.messenger || "whatsapp"}>
                <option value="whatsapp">WhatsApp</option>
                <option value="telegram">Telegram</option>
              </select>
              <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="m3 4.5 3 3 3-3" />
              </svg>
            </label>
          </div>
          <label className="dashboard-field">
            <span>{text.contact}</span>
            <input name="phone" type="tel" disabled={published} defaultValue={listing?.phone ?? profile?.phone} placeholder={text.phPhone} required />
            <small className="field-hint">{text.waHint}</small>
          </label>
          <div className="support-box">
            <strong>{text.supportTitle}</strong>
            <small>{text.supportHint}</small>
            <div className="dashboard-form-grid">
              <label className="dashboard-field">
                <span>{text.supportName}</span>
                <input name="supportName" disabled={published} defaultValue={listing?.supportName || profile?.fullName || ""} required />
              </label>
              <label className="dashboard-field">
                <span>{text.supportPhone}</span>
                <input name="supportPhone" type="tel" dir="ltr" disabled={published} defaultValue={listing?.supportPhone || profile?.phone || ""} placeholder={text.phPhone} required />
              </label>
            </div>
          </div>
          {gpsErr && <small className="inline-error">{text.gpsNeeded}</small>}
          <div className="urgent-toggle share-toggle">
            <span className="share-pin" aria-hidden="true">📍</span>
            <span>
              <strong>{text.shareLocLabel}</strong>
              <small>{text.shareLocHint}</small>
            </span>
          </div>
          <label className="urgent-toggle">
            <input type="checkbox" name="urgent" disabled={published} defaultChecked={listing?.urgent} />
            <span>
              <strong>{text.urgentLabel}</strong>
              <small>{text.urgentHint}</small>
            </span>
          </label>
          <button
            className={`dashboard-primary publish-button ${published ? "active" : ""}`}
            type="submit"
            aria-pressed={published}
          >
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M12 3v12M8 7l4-4 4 4M5 13v6h14v-6" />
            </svg>
            {published ? text.hideVessels : text.publish}
          </button>
          {published && <p className="publish-success">{text.published}</p>}
        </form>
        {listing && (
          <div className="owner-preview">
            <p className="eyebrow">{text.previewLabel}</p>
            <VesselCard v={listing} index={0} text={text} contacts={contacts} setContacts={setContacts} preview />
          </div>
        )}
      </div>
      {sheet === "sail" && (
        <SailSheet
          lang={text.langCode as DLang}
          traders={trip?.trip?.status === "open" ? tripTraders : []}
          onCancel={() => setSheet(null)}
          onDone={(n) => {
            setSheet(null)
            setListing(null)
            loadTrip()
            if (n) setToast(dealText(text.langCode as DLang).sentOk.replace("{n}", String(n)))
          }}
        />
      )}
      {sheet === "deliver" && (
        <DeliverSheet
          lang={text.langCode as DLang}
          traders={tripTraders}
          onCancel={() => setSheet(null)}
          onDone={(n) => {
            setSheet(null)
            loadTrip()
            setToast(dealText(text.langCode as DLang).sentOk.replace("{n}", String(n)))
          }}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
      <PillNav lang={text.langCode as SLang} active={tab === "nav" ? "home" : tab} onSelect={(k) => setTab(k as typeof tab)} items={[
        { key: "home", label: st.home, icon: navIcons.home },
        { key: "ledger", label: st.ledger, icon: navIcons.ledger },
        { key: "ready", label: st.ready, icon: navIcons.anchor, center: true, lit: published || sailing },
        { key: "requests", label: st.requests, icon: navIcons.deal, badge: shell.waiting },
        { key: "profile", label: st.profile, icon: <span className="sh-pav">{(profile?.fullName || "؟").replace(/^(ناخدا|حاج)\s+/, "").charAt(0)}</span> },
      ]} />
    </div>
  )
}

function TraderDashboard({
  text,
  listing,
  contacts,
  setContacts,
  onOpenConv,
  profile,
  shell,
}: {
  onOpenConv: (conv: string) => void
  text: AppCopy
  onBack: () => void
  listing: Listing | null
  contacts: Contacts
  setContacts: (c: Contacts) => void
  profile: Profile | null
  shell: Shell
}) {
  const [tab, setTab] = useState<"home" | "cargo" | "find" | "profile">(() => (takeScanCode() ? "cargo" : "home"))
  const [cargoTab, setCargoTab] = useState<"live" | "archive" | "acc">("live")
  const st = shellText(text.langCode as SLang)
  useEffect(() => { window.scrollTo(0, 0) }, [tab, cargoTab])
  const [remote, setRemote] = useState<Listing[]>([])
  const [country, setCountry] = useState("Iran")
  const [searched, setSearched] = useState(false)
  useEffect(() => {
    if (!backendOn) return
    // server-side country filter + refresh every minute (and when the app comes back to the foreground)
    const load = () =>
      fetchListings(searched ? country : undefined, searched ? 60 : 10)
        .then((ls) => setRemote(ls.map((l) => ({ ...l, photo: l.photo || vesselOwnerImage }))))
        .catch(() => {})
    load()
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000)
    const vis = () => document.visibilityState === "visible" && load()
    document.addEventListener("visibilitychange", vis)
    return () => {
      clearInterval(t)
      document.removeEventListener("visibilitychange", vis)
    }
  }, [searched, country])
  const all = backendOn ? remote : listing ? [listing, ...demoVessels] : demoVessels
  const results = searched ? all.filter((vessel) => vessel.country === country) : all
  useEffect(() => { if (tab === "find" && backendOn) trackViews(results.map((r) => r.id)) }, [tab, results])

  return (
    <div className="dashboard-content trader-dashboard sh-content">
      {tab === "home" && (
        <TraderHome lang={text.langCode as SLang} profile={profile} unread={shell.unread}
          onTab={(k) => (k === "archive" ? (setCargoTab("archive"), setTab("cargo")) : setTab(k as typeof tab))}
          onChat={(c) => (c ? onOpenConv(c) : shell.openChats())} />
      )}
      {tab === "cargo" && (
        <div className="sh-page">
          <header className="sh-title"><h1>{st.cargo}</h1></header>
          <div className="sh-tabs">
            <button type="button" className={cargoTab === "live" ? "on" : ""} onClick={() => setCargoTab("live")}>{st.live}</button>
            <button type="button" className={cargoTab === "archive" ? "on" : ""} onClick={() => setCargoTab("archive")}>🗄 {st.archive}</button>
            <button type="button" className={cargoTab === "acc" ? "on" : ""} onClick={() => setCargoTab("acc")}>💰 {st.acc}</button>
          </div>
          {cargoTab === "live"
            ? (backendOn && <CargoSection lang={text.langCode as DLang} onChat={onOpenConv} live empty={<p className="sh-empty">{st.noLive}</p>} />)
            : cargoTab === "acc" ? <MyAccounts lang={text.langCode as SLang} />
            : <ArchiveList lang={text.langCode as SLang} onChat={onOpenConv} />}
        </div>
      )}
      {tab === "profile" && (
        <ProfileTab lang={text.langCode as SLang} role="trader" profile={profile} onLang={shell.setLang} onLogout={shell.logout} countryLabel={(c) => (text.langCode === "en" ? c : (countryNames[c]?.[text.langCode as "fa" | "ar"] ?? c))}
          rows={[{ icon: "💰", label: st.acc, onClick: () => { setCargoTab("acc"); setTab("cargo") } }, { icon: "🗄", label: st.archive, onClick: () => { setCargoTab("archive"); setTab("cargo") } }]} />
      )}
      {tab === "find" && (
      <div className="sh-page">
      <header className="sh-title"><h1>{st.find}</h1><small>{text.searchHint}</small></header>
      <div className="search-vessels-card">
        <CountrySelect
          label={text.searchCountry}
          value={country}
          onChange={(c) => { setCountry(c); setSearched(true) }}
          lang={text.langCode}
        />
      </div>

      <div className="vessel-results">
        <div className="results-heading">
          <h2>{text.activeVessels}</h2>
          <span>{results.length}</span>
        </div>
        {results.length ? (
          results.map((vessel, index) => (
            <VesselCard key={vessel.id ?? vessel.name} v={vessel} index={index} text={text} contacts={contacts} setContacts={setContacts} />
          ))
        ) : (
          <p className="empty-results">{text.noVessels}</p>
        )}
      </div>
      </div>
      )}
      <PillNav lang={text.langCode as SLang} active={tab} onSelect={(k) => (k === "msgs" ? shell.openChats() : setTab(k as typeof tab))} items={[
        { key: "home", label: st.home, icon: navIcons.home },
        { key: "cargo", label: st.cargo, icon: navIcons.box },
        { key: "find", label: st.find, icon: navIcons.search, center: true, lit: true },
        { key: "msgs", label: st.messages, icon: navIcons.msg, badge: shell.unread },
        { key: "profile", label: st.profile, icon: <span className="sh-pav">{(profile?.fullName || "؟").charAt(0)}</span> },
      ]} />
    </div>
  )
}

const ROLE_KEY = "anchorage-role"
function loadRole(): "owner" | "trader" | null {
  if (backendOn) return null
  try {
    const r = localStorage.getItem(ROLE_KEY)
    return r === "owner" || r === "trader" ? r : null
  } catch {
    return null
  }
}

export default function App() {
  const [lockedRole, setLockedRole] = useState(loadRole)
  const [profile, setProfile] = useState<Profile | null>(null)
  const demoOnboarded = () => {
    try { return localStorage.getItem("anchorage-onboarded") === "1" } catch { return false }
  }
  const [page, setPage] = useState<Page>(lockedRole ? (demoOnboarded() ? lockedRole : "onboarding") : "login")
  const [listing, setListing] = useState<Listing | null>(null)
  const [contacts, setContacts] = useState<Contacts>({ used: 0, revealed: [], subscribed: false, info: {}, limit: null })
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const l = localStorage.getItem("anchorage-lang")
      return l === "fa" || l === "ar" || l === "en" ? l : "fa" // Persian by default
    } catch {
      return "fa"
    }
  })
  function setLanguage(l: Language) {
    setLanguageState(l)
    try {
      localStorage.setItem("anchorage-lang", l)
    } catch {
      /* storage unavailable */
    }
  }
  useEffect(() => {
    document.documentElement.lang = language
    document.title = language === "fa" ? "لنگرگاه" : language === "ar" ? "مرسى" : "Anchorage"
  }, [language])
  const [showPassword, setShowPassword] = useState(false)
  const [remembered, setRemembered] = useState(true)
  const [selectedRole, setSelectedRole] = useState<"owner" | "trader" | null>(
    null,
  )
  const text = copy[language]
  const isRtl = language !== "en"

  const [authReady, setAuthReady] = useState(!backendOn)
  const [authMode, setAuthMode] = useState<"login" | "signup" | "forgot">("login")
  const [recovering, setRecovering] = useState(recoveryLink)
  const recRef = useRef(recoveryLink)
  const brandName = language === "fa" ? "لنگرگاه" : language === "ar" ? "مرسى" : "Anchorage"
  const [authError, setAuthError] = useState("")
  const [notice, setNotice] = useState("")
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(""), 4500)
    return () => clearTimeout(t)
  }, [notice])
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [password2, setPassword2] = useState("")
  const [signupDone, setSignupDone] = useState(false)
  const [justMade, setJustMade] = useState(false)
  useEffect(() => {
    if (!signupDone) return
    const x = setTimeout(() => { setSignupDone(false); setAuthMode("login"); setJustMade(true) }, 3000)
    return () => clearTimeout(x)
  }, [signupDone])

  const [admin, setAdmin] = useState(false)
  const [intro, setIntro] = useState(() => {
    try {
      // returning from Google sign-in, or already signed in: never replay the intro
      const authReturn = /access_token|[?&]code=|error_description/.test(location.href)
      const hasSession = Object.keys(localStorage).some((k) => k.startsWith("sb-") && k.endsWith("-auth-token"))
      const seen = !!localStorage.getItem("anchorage-intro-seen") || authReturn || hasSession
      localStorage.setItem("anchorage-intro-seen", "1") // mark as seen as soon as it starts
      return !seen
    } catch {
      return true
    }
  })
  const [chat, setChat] = useState<{ open: boolean; listing?: string; conv?: string }>({ open: false })
  const [userId, setUserId] = useState<string | null>(null)
  const [push, setPush] = useState<PushState | null>(null)
  const inApp = backendOn && !admin && (page === "owner" || page === "trader")
  const inShell = page === "owner" || page === "trader"
  const [unread, refreshUnread] = useUnread(inApp)
  const [waiting, setWaiting] = useState(0)
  useEffect(() => {
    if (!inApp || page !== "owner") return
    const load = () => ownerOverview().then((o) => setWaiting(o.waiting_me)).catch(() => {})
    load()
    const i = setInterval(() => document.visibilityState === "visible" && load(), 60000)
    return () => clearInterval(i)
  }, [inApp, page, chat.open])
  async function logout() {
    const msg = page === "owner"
      ? language === "fa" ? "با خروج، شناور شما غیرفعال می‌شود. خارج می‌شوید؟" : language === "ar" ? "عند الخروج سيتم إيقاف سفينتك. هل تريد الخروج؟" : "Logging out takes your vessel offline. Log out?"
      : language === "fa" ? "از حساب خارج می‌شوید؟" : language === "ar" ? "تسجيل الخروج؟" : "Log out?"
    if (!window.confirm(msg)) return
    await signOut()
    window.location.reload()
  }
  const shell: Shell = { unread, waiting, openChats: () => setChat({ open: true }), setLang: setLanguage, logout }
  useEffect(() => {
    if (!inApp) {
      setPush(null)
      return
    }
    let alive = true
    const check = () => pushState().then((st) => alive && setPush(st))
    check()
    const vis = () => document.visibilityState === "visible" && check()
    document.addEventListener("visibilitychange", vis)
    return () => {
      alive = false
      document.removeEventListener("visibilitychange", vis)
    }
  }, [inApp])
  useEffect(() => {
    if (backendOn) currentUserId().then(setUserId)
  }, [page])
  useEffect(() => {
    if (profile) {
      try { localStorage.setItem("anchorage-profile", JSON.stringify(profile)) } catch { /* ignore */ }
    }
  }, [profile])

  async function enterApp() {
    // a network hiccup must never look like "no role yet" (that sent iPhone users back to role selection)
    let pr: Profile | null | undefined
    for (let i = 0; i < 3 && pr === undefined; i++) {
      try {
        pr = await getProfile()
      } catch (e) {
        console.error(e)
        await new Promise((r) => setTimeout(r, 700 * (i + 1)))
      }
    }
    if (pr === undefined) {
      try {
        pr = JSON.parse(localStorage.getItem("anchorage-profile") ?? "null")
      } catch {
        pr = null
      }
      if (!pr) {
        setAuthError(text.connError)
        setPage("login")
        return
      }
    }
    const r = pr?.role ?? null
    // warehouse staff have no app role: they work in the delivery panel
    if (!r) {
      const who = await panelWhoami().catch(() => null)
      if (who?.role === "staff" || who?.role === "disabled") return openPanel()
    }
    setProfile(pr)
    setLockedRole(r)
    // the rest is fetched in parallel (each round trip to the server counts on slow mobile links)
    const [adm, limit, l, st] = await Promise.all([
      isAdmin(),
      getContactLimit().catch(() => null),
      r === "owner" ? getMyListing().catch(() => null) : Promise.resolve(null),
      r === "trader" ? traderStatus().catch(() => ({ used: 0, subscribed: false })) : Promise.resolve(null),
    ])
    setAdmin(adm)
    if (adm) return setPage("admin")
    setListing(l ? { ...l, photo: l.photo || vesselOwnerImage } : null)
    if (st) setContacts((c) => ({ ...c, used: st.used, subscribed: st.subscribed, info: {}, limit }))
    else setContacts((c) => ({ ...c, limit }))
    setPage(!r ? "roles" : pr?.onboarded ? r : "onboarding")
  }
  useEffect(() => {
    if (!backendOn) return
    const cap = setTimeout(() => setAuthReady(true), 12000) // never leave a blank screen if the network is slow
    // returning user: open the dashboard straight from the saved profile, then refresh from the server
    try {
      const cached = JSON.parse(localStorage.getItem("anchorage-profile") ?? "null") as Profile | null
      const ref = new URL(import.meta.env.VITE_SUPABASE_URL as string).hostname.split(".")[0]
      const hasSession = !!localStorage.getItem(`sb-${ref}-auth-token`)
      if (cached?.role && cached.onboarded && hasSession) {
        setProfile(cached)
        setLockedRole(cached.role)
        setPage(cached.role)
        setAuthReady(true)
      }
    } catch {
      /* no cache */
    }
    if (recRef.current) { setPage("login"); setAuthReady(true); clearTimeout(cap); return }
    currentUserId()
      .then((uid) => (uid ? enterApp() : setPage("login")))
      .catch((e) => console.error(e))
      .finally(() => {
        clearTimeout(cap)
        setAuthReady(true)
      })
  }, [])

  const pageRef = useRef(page)
  pageRef.current = page
  const entering = useRef(false)
  useEffect(() => {
    if (!backendOn) return
    const { data } = supabase!.auth.onAuthStateChange((event, session) => {
      if (recRef.current) return
      if (session && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && pageRef.current === "login" && !entering.current) {
        entering.current = true
        enterApp().finally(() => (entering.current = false))
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  async function updateListing(l: Listing | null, blob?: Blob | null) {
    const prev = listing
    setListing(l) // update the screen instantly; save in the background
    if (!backendOn) return
    try {
      if (l) {
        let photo = l.photo
        if (blob) {
          photo = await uploadPhoto(blob)
          setListing((x) => (x ? { ...x, photo } : x))
        }
        await publishListing({ ...l, photo })
        // share the live position right away so traders see it as soon as the vessel is on
        navigator.geolocation?.getCurrentPosition(
          (p) => updateLocation(p.coords.latitude, p.coords.longitude).catch(() => {}),
          () => {},
          { timeout: 15000, maximumAge: 60000 },
        )
      } else await unpublishListing()
    } catch (e) {
      console.error(e)
      setListing(prev)
      setNotice(text.saveError)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!backendOn) return setPage(lockedRole ? (demoOnboarded() ? lockedRole : "onboarding") : "roles")
    setAuthError("")
    const err = await signIn(email, password)
    if (err === "BAD_LOGIN") return setAuthError(text.badLogin)
    if (err) return setAuthError(err)
    await enterApp()
  }

  const [busy, setBusy] = useState(false)
  async function handleSignup(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    setAuthError("")
    if (!email || password.length < 6) return setAuthError(text.needInfo)
    if (password !== password2) return setAuthError(text.pwMismatch)
    if (backendOn) {
      setBusy(true)
      const err = await signUp(email, password, false).finally(() => setBusy(false))
      if (err === "ALREADY") return setAuthError(text.emailTaken)
      if (err === "WEAK" || err === "BAD_EMAIL") return setAuthError(text.needInfo)
      if (err) return setAuthError(err)
    }
    setPassword("")
    setPassword2("")
    setSignupDone(true)
  }
  function openSignup() {
    setAuthError("")
    setPassword("")
    setPassword2("")
    setJustMade(false)
    setAuthMode("signup")
  }
  const introEl = intro ? <Intro skip={text.skip} onDone={() => { try { localStorage.setItem("anchorage-intro-seen", "1") } catch { /* ignore */ } setIntro(false) }} /> : null
  if (!authReady)
    return (
      <>
        {introEl}
        <div className="boot"><span className="spin boot-spin" /></div>
      </>
    )

  if (recovering) {
    const after = () => { recRef.current = null; setRecovering(null); const next = new URLSearchParams(location.search).get("next"); history.replaceState(null, "", "/"); if (next === "panel") location.href = "/panel/"; else enterApp() }
    return <NewPasswordPage lang={language} state={recovering} onDone={after} onRetry={() => { recRef.current = null; setRecovering(null); history.replaceState(null, "", "/"); setPage("login"); setAuthMode("forgot") }} />
  }
  return (
    <ChatCtx.Provider value={(id) => setChat({ open: true, listing: id })}>
    {introEl}
    <main
      className={`login-screen ${inShell ? "in-shell" : ""} ${page === "login" ? "lh-page" : ""} ${page === "admin" ? "adm-page" : ""} ${page === "roles" ? "role-screen" : ""} ${
        page === "owner" || page === "trader" || page === "onboarding" || page === "admin" ? "dashboard-screen" : ""
      }`}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="ocean-overlay" />
      {admin && (page === "owner" || page === "trader") && (
        <button type="button" className="admin-chip" onClick={() => setPage("admin")}>Admin</button>
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
      <div className="horizon-glow" />

      <section className="login-shell" aria-label="Anchorage AI Maritime">
        {!inShell && page !== "login" && page !== "admin" && <Header language={language} onLanguageChange={setLanguage} />}

        {page === "login" ? (
          authMode === "signup" ? (
          <div className="su">
            <div className="su-bg" />
            <button type="button" className="su-back" onClick={() => { setAuthMode("login"); setAuthError("") }} aria-label={text.back}>{isRtl ? "›" : "‹"}</button>
            <div className="su-head"><h1>{text.createAccount}</h1><p>{text.signupSub}</p></div>
            <form className="glass-card su-card" onSubmit={handleSignup} ref={validityRef(language)}>
              <label className="field">
                <span>{text.email}</span>
                <div className="input-wrap"><MailIcon />
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={text.emailPlaceholder} autoComplete="email" />
                </div>
              </label>
              <label className="field">
                <span>{text.password}</span>
                <div className="input-wrap"><LockIcon />
                  <input type={showPassword ? "text" : "password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={text.passwordPlaceholder} autoComplete="new-password" />
                  <button className="icon-button" type="button" aria-label="show" onClick={() => setShowPassword((c) => !c)}><EyeIcon hidden={!showPassword} /></button>
                </div>
              </label>
              <label className="field">
                <span>{text.repeatPw}</span>
                <div className="input-wrap"><LockIcon />
                  <input type={showPassword ? "text" : "password"} required minLength={6} value={password2} onChange={(e) => setPassword2(e.target.value)} placeholder={text.repeatPw} autoComplete="new-password" />
                </div>
              </label>
              {password2.length >= 6 && <p className={`su-match ${password === password2 ? "ok" : "bad"}`}>{password === password2 ? "✓" : text.pwMismatch}</p>}
              {authError && <p className="auth-error">{authError}</p>}
              <button className="primary-button" type="submit" disabled={busy}>{busy ? <span className="spin" /> : <span>{text.signupBtn}</span>}</button>
              <button type="button" className="su-link" onClick={() => { setAuthMode("login"); setAuthError("") }}>{text.haveAccount2}</button>
            </form>
            {signupDone && (
              <div className="su-done" role="status">
                <div className="glass-card su-done-card">
                  <span className="su-check">✓</span>
                  <h2>{text.signupOk}</h2>
                  <p>{text.signupOkSub}</p>
                  <button className="primary-button" type="button" onClick={() => { setSignupDone(false); setAuthMode("login"); setJustMade(true) }}><span>{text.goLogin}</span></button>
                  <small>{text.autoLogin}</small>
                </div>
              </div>
            )}
          </div>
          ) : authMode === "forgot" ? (
            <ForgotPage lang={language} email={email} onBack={() => setAuthMode("login")} />
          ) : (
          <Lighthouse lang={language} brand={brandName} forceLit={!!authError || justMade}
            langSwitch={
              <select className="lh-lang" value={language} onChange={(e) => setLanguage(e.target.value as Language)} aria-label="language">
                <option value="fa">🌐 فارسی</option><option value="ar">🌐 العربية</option><option value="en">🌐 English</option>
              </select>
            }>
            <div className="glass-card">
              <div className="card-shine" />
              {justMade && <p className="su-made">{text.accountMade}</p>}
              <div className="card-heading">
                <div>
                  <p className="card-kicker">{text.access}</p>
                  <h2>{text.signIn}</h2>
                </div>
                <span className="secure-pill">
                  <span />
                  {text.secure}
                </span>
              </div>

              <form onSubmit={handleSubmit} ref={validityRef(language)}>
                <label className="field">
                  <span>{text.email}</span>
                  <div className="input-wrap">
                    <MailIcon />
                    <input
                      type="email"
                      required={backendOn}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={text.emailPlaceholder}
                      autoComplete="email"
                    />
                  </div>
                </label>

                <label className="field">
                  <span>{text.password}</span>
                  <div className="input-wrap">
                    <LockIcon />
                    <input
                      type={showPassword ? "text" : "password"}
                      required={backendOn}
                      minLength={backendOn ? 6 : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={text.passwordPlaceholder}
                      autoComplete="current-password"
                    />
                    <button
                      className="icon-button"
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((current) => !current)}
                    >
                      <EyeIcon hidden={!showPassword} />
                    </button>
                  </div>
                </label>

                {authError && <p className="auth-error">{authError}</p>}
                <div className="form-options">
                  <label className="remember">
                    <input type="checkbox" checked={remembered} onChange={(event) => setRemembered(event.target.checked)} />
                    <span className="checkmark">
                      <svg viewBox="0 0 12 12" fill="none">
                        <path d="m2.5 6.2 2.1 2.1L9.7 3" />
                      </svg>
                    </span>
                    {text.remember}
                  </label>
                  <button className="text-button" type="button" onClick={() => { setAuthError(""); setAuthMode("forgot") }}>
                    {text.forgot}
                  </button>
                </div>

                <button className="primary-button" type="submit">
                  <span>{text.enter}</span>
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M5 12h13M14 8l4 4-4 4" />
                  </svg>
                </button>

                <div className="social-divider">
                  <span />
                  {text.noAccount}
                  <span />
                </div>
                <button className="primary-button" type="button" onClick={openSignup}>
                  <span>{text.signupBtn}</span>
                </button>
                <button className="staff-link" type="button" onClick={() => openPanel("&staff=1")}>👷 {text.staffLink}</button>
              </form>
            </div>
          </Lighthouse>
          )
        ) : page === "roles" ? (
          <div className="role-content">
            <button
              className="back-button"
              type="button"
              onClick={() => setPage("login")}
            >
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M19 12H6M10 8l-4 4 4 4" />
              </svg>
              {text.back}
            </button>

            <div className="role-intro">
              <p className="eyebrow">{text.roleEyebrow}</p>
              <h1>{text.roleTitle}</h1>
              <p>{text.roleIntro}</p>
            </div>

            <div className="role-list">
              <button
                className={`role-card ${
                  selectedRole === "owner" ? "selected" : ""
                }`}
                type="button"
                onClick={() => setSelectedRole("owner")}
                style={{ backgroundImage: `url(${vesselOwnerImage})` }}
              >
                <span className="role-shade" />
                <span className="role-meta">
                  <span className="role-index">01</span>
                  <span>
                    <strong>{text.owner}</strong>
                    <small>{text.ownerDescription}</small>
                  </span>
                </span>
                <span className="role-arrow">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M5 12h13M14 8l4 4-4 4" />
                  </svg>
                </span>
              </button>

              <button
                className={`role-card ${
                  selectedRole === "trader" ? "selected" : ""
                }`}
                type="button"
                onClick={() => setSelectedRole("trader")}
                style={{ backgroundImage: `url(${traderImage})` }}
              >
                <span className="role-shade" />
                <span className="role-meta">
                  <span className="role-index">02</span>
                  <span>
                    <strong>{text.trader}</strong>
                    <small>{text.traderDescription}</small>
                  </span>
                </span>
                <span className="role-arrow">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path d="M5 12h13M14 8l4 4-4 4" />
                  </svg>
                </span>
              </button>
            </div>

            <button
              className="role-continue"
              type="button"
              disabled={!selectedRole}
              onClick={async () => {
                if (!selectedRole) return
                if (backendOn) await saveRole(selectedRole)
                try {
                  localStorage.setItem(ROLE_KEY, selectedRole)
                } catch {
                  /* storage unavailable */
                }
                setLockedRole(selectedRole)
                setProfile({ role: selectedRole, onboarded: false, fullName: "", phone: "", country: "", vesselName: "", vesselType: "" })
                setPage("onboarding")
              }}
            >
              {selectedRole ? text.continue : text.chooseRole}
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 12h13M14 8l4 4-4 4" />
              </svg>
            </button>
          </div>
        ) : page === "admin" ? (
          <Suspense fallback={<div className="boot" />}>
            <Admin
              lang={language}
              role={lockedRole}
              onViewAs={() => setPage(!lockedRole ? "roles" : profile?.onboarded ? lockedRole : "onboarding")}
            />
          </Suspense>
        ) : page === "onboarding" && lockedRole ? (
          <Onboarding
            role={lockedRole}
            lang={language}
            countries={countries.map((c) => ({ value: c, label: language === "en" ? c : (countryNames[c]?.[language] ?? c) }))}
            onDone={async (d) => {
              if (backendOn) await saveProfile(d)
              else {
                try { localStorage.setItem("anchorage-onboarded", "1") } catch { /* ignore */ }
              }
              setProfile((p) => ({ role: lockedRole, onboarded: true, fullName: d.fullName, phone: d.phone, country: d.country, vesselName: d.vesselName ?? "", vesselType: d.vesselType ?? "", ...(p ?? {}) } as Profile))
              setPage(lockedRole)
            }}
          />
        ) : page === "owner" ? (
          <OwnerDashboard profile={profile} text={text} onBack={() => setPage("roles")} listing={listing} setListing={updateListing} contacts={contacts} setContacts={setContacts} onOpenConv={(conv) => setChat({ open: true, conv })} shell={shell} />
        ) : (
          <TraderDashboard text={text} profile={profile} shell={shell} onBack={() => setPage("roles")} listing={listing} contacts={contacts} setContacts={setContacts} onOpenConv={(conv) => setChat({ open: true, conv })} />
        )}

        {!inShell && page !== "login" && page !== "admin" && (
        <footer>
          <span className="status-dot" />
          GLOBAL NETWORK ONLINE
          <span className="footer-divider" />
          AES-256 ENCRYPTED
        </footer>
        )}
      </section>
      {inApp && push && push !== "ok" && <NotifyGate lang={language} state={push} onState={setPush} />}
      {chat.open && userId && (
        <Chat
          lang={language}
          userId={userId}
          role={page === "owner" ? "owner" : "trader"}
          canMessage={!!listing}
          startListing={chat.listing}
          openConv={chat.conv}
          countryLabel={(c) => (language === "en" ? c : (countryNames[c]?.[language] ?? c))}
          onClose={() => {
            setChat({ open: false })
            refreshUnread()
          }}
        />
      )}
    </main>
    </ChatCtx.Provider>
  )
}
