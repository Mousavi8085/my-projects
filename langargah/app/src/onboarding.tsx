import { FormEvent, useState } from "react"
import type { Details, Role } from "./api"
import { validityRef } from "./validity"

type Lang = "en" | "fa" | "ar"
const FIELDS = ["food", "building", "consumer", "machinery", "chemicals", "textiles", "other"]
const VESSELS = ["dhow", "cargo", "other"]

const T = {
  en: {
    step: "STEP 2 OF 2", ownerTitle: "Owner profile", traderTitle: "Trader profile",
    ownerSub: "All fields are required. Enter your details and your vessel’s details.",
    traderSub: "All fields are required. Enter your details and your business details.",
    fullName: "Full name", phone: "Mobile number (WhatsApp / Telegram)", country: "Home country",
    vesselName: "Vessel name", vesselType: "Vessel type", vesselReg: "Registration / IMO number",
    company: "Company name", workField: "Field of work", workOther: "Your field of work",
    vessels: { dhow: "Dhow (Lenj)", cargo: "Cargo ship", other: "Other" },
    fields: { food: "Food & agriculture", building: "Building materials", consumer: "Consumer goods & appliances", machinery: "Machinery & spare parts", chemicals: "Chemicals", textiles: "Textiles & clothing", other: "Other" },
    choose: "Select…", rulesTitle: "Application rules (read carefully)",
    common: ["The information I enter is true, complete and belongs to me. I will keep it up to date.", "I hold one account only and will not create accounts under another person’s identity.", "I will not transport, offer or request illegal, smuggled, sanctioned or prohibited cargo, and I will obey the customs, maritime and trade laws of every country involved.", "Fraud, fake offers, advance-fee schemes, harassment, threats and abusive language are strictly forbidden.", "The application only introduces the parties. Agreements, payments, cargo and delays are the sole responsibility of the parties. The application accepts no liability for any loss.", "Breaking any rule leads to immediate suspension or permanent deletion of the account without refund, and the case may be reported to the competent authorities.", "The rules may be updated at any time. Continued use means acceptance of the updated rules."],
    trader: ["I will use captains’ contact numbers only for genuine cargo business. Copying, collecting, reselling, sharing or spamming numbers is forbidden.", "I will verify the vessel, the captain and the cargo terms myself before sending any payment or cargo."],
    owner: ["My vessel is real and legally registered, and the contact number belongs to the captain or an authorised agent.", "My listing, position and availability are accurate. I will switch the listing off when I am no longer available. Fake listings and faked locations are forbidden."],
    agree: "I confirm that all information is accurate and I commit to follow the application rules.", next: "Continue",
  },
  fa: {
    step: "مرحلهٔ ۲ از ۲", ownerTitle: "مشخصات صاحب شناور", traderTitle: "مشخصات تاجر",
    ownerSub: "پر کردن همهٔ فیلدها الزامی است. مشخصات خودتان و شناورتان را وارد کنید.",
    traderSub: "پر کردن همهٔ فیلدها الزامی است. مشخصات خودتان و کسب‌وکارتان را وارد کنید.",
    fullName: "نام و نام خانوادگی", phone: "شمارهٔ موبایل (واتساپ / تلگرام)", country: "اهل کدام کشور هستید؟",
    vesselName: "نام شناور", vesselType: "نوع شناور", vesselReg: "شمارهٔ ثبت / IMO",
    company: "نام شرکت", workField: "حوزهٔ کاری", workOther: "حوزهٔ کاری شما",
    vessels: { dhow: "لنج", cargo: "کشتی باری", other: "سایر" },
    fields: { food: "مواد غذایی و کشاورزی", building: "مصالح ساختمانی", consumer: "کالای مصرفی و لوازم خانگی", machinery: "ماشین‌آلات و قطعات یدکی", chemicals: "مواد شیمیایی", textiles: "پارچه و پوشاک", other: "سایر" },
    choose: "انتخاب کنید…", rulesTitle: "قوانین اپلیکیشن (با دقت بخوانید)",
    common: ["اطلاعاتی که وارد می‌کنم صحیح، کامل و متعلق به خودم است و در صورت تغییر آن را به‌روز می‌کنم.", "فقط یک حساب کاربری دارم و به نام هویت دیگران حساب نمی‌سازم.", "بار غیرقانونی، قاچاق، تحریمی یا ممنوعه را حمل، عرضه یا درخواست نمی‌کنم و قوانین گمرکی، دریایی و تجاری همهٔ کشورهای مرتبط را رعایت می‌کنم.", "کلاهبرداری، پیشنهاد جعلی، دریافت پیش‌پرداخت فریبکارانه، آزار، تهدید و بی‌احترامی اکیداً ممنوع است.", "اپلیکیشن فقط طرفین را به هم معرفی می‌کند. توافق، پرداخت، بار و تأخیرها صرفاً بر عهدهٔ طرفین است و اپلیکیشن هیچ مسئولیتی در قبال خسارت ندارد.", "تخلف از هر قانون، بدون اخطار قبلی به تعلیق یا حذف دائمی حساب و بدون بازپرداخت منجر می‌شود و ممکن است به مراجع ذی‌صلاح گزارش شود.", "قوانین ممکن است هر زمان تغییر کند و ادامهٔ استفاده به معنی پذیرش قوانین جدید است."],
    trader: ["شمارهٔ ناخدایان را فقط برای کار واقعی حمل بار استفاده می‌کنم. کپی، جمع‌آوری، فروش، اشتراک‌گذاری یا ارسال تبلیغ و پیام انبوه ممنوع است.", "پیش از ارسال هر پرداخت یا بار، خودم شناور، ناخدا و شرایط حمل را راستی‌آزمایی می‌کنم."],
    owner: ["شناور من واقعی و قانونی ثبت‌شده است و شمارهٔ تماس متعلق به ناخدا یا نمایندهٔ مجاز اوست.", "آگهی، موقعیت و آمادگی من دقیق است و وقتی آماده نیستم نمایش را خاموش می‌کنم. آگهی جعلی و جعل موقعیت مکانی ممنوع است."],
    agree: "صحت همهٔ اطلاعات را تأیید می‌کنم و متعهد می‌شوم قوانین اپلیکیشن را رعایت کنم.", next: "ادامه",
  },
  ar: {
    step: "الخطوة 2 من 2", ownerTitle: "ملف مالك السفينة", traderTitle: "ملف التاجر",
    ownerSub: "جميع الحقول مطلوبة. أدخل بياناتك وبيانات سفينتك.",
    traderSub: "جميع الحقول مطلوبة. أدخل بياناتك وبيانات نشاطك التجاري.",
    fullName: "الاسم الكامل", phone: "رقم الجوال (واتساب / تيليجرام)", country: "بلدك",
    vesselName: "اسم السفينة", vesselType: "نوع السفينة", vesselReg: "رقم التسجيل / IMO",
    company: "اسم الشركة", workField: "مجال العمل", workOther: "مجال عملك",
    vessels: { dhow: "لنج (داو)", cargo: "سفينة شحن", other: "أخرى" },
    fields: { food: "الأغذية والزراعة", building: "مواد البناء", consumer: "السلع الاستهلاكية والأجهزة", machinery: "الآلات وقطع الغيار", chemicals: "المواد الكيميائية", textiles: "المنسوجات والملابس", other: "أخرى" },
    choose: "اختر…", rulesTitle: "قواعد التطبيق (اقرأها بعناية)",
    common: ["المعلومات التي أدخلها صحيحة وكاملة وتخصني، وسأحدّثها عند تغيّرها.", "أملك حساباً واحداً فقط ولن أنشئ حسابات بهوية شخص آخر.", "لن أنقل أو أعرض أو أطلب شحنات غير قانونية أو مهرّبة أو خاضعة للعقوبات أو محظورة، وألتزم بقوانين الجمارك والملاحة والتجارة في جميع الدول المعنية.", "يُمنع منعاً باتاً الاحتيال والعروض الوهمية والدفعات المقدمة الاحتيالية والمضايقة والتهديد والإساءة.", "التطبيق يعرّف الأطراف ببعضهم فقط. الاتفاقات والمدفوعات والبضائع والتأخير مسؤولية الأطراف وحدهم، ولا يتحمل التطبيق أي خسارة.", "مخالفة أي قاعدة تؤدي إلى تعليق الحساب أو حذفه نهائياً دون إنذار أو استرداد، وقد يُبلَّغ عنها للجهات المختصة.", "قد تتغير القواعد في أي وقت، واستمرار الاستخدام يعني قبولها."],
    trader: ["سأستخدم أرقام القباطنة لأعمال الشحن الحقيقية فقط. يُمنع نسخ الأرقام أو جمعها أو بيعها أو مشاركتها أو إرسال رسائل جماعية.", "سأتحقق بنفسي من السفينة والقبطان وشروط النقل قبل إرسال أي دفعة أو شحنة."],
    owner: ["سفينتي حقيقية ومسجلة قانونياً، ورقم التواصل يخص القبطان أو وكيلاً مفوّضاً.", "إعلاني وموقعي وجاهزيتي دقيقة، وسأوقف الإعلان عند عدم توفري. تُمنع الإعلانات الوهمية وتزوير الموقع."],
    agree: "أؤكد صحة جميع المعلومات وألتزم بقواعد التطبيق.", next: "متابعة",
  },
}

export function workFieldLabel(lang: Lang, value: string | null | undefined) {
  if (!value) return ""
  return (T[lang].fields as Record<string, string>)[value] ?? value // free text from "Other"
}

export default function Onboarding({
  role, lang, countries, onDone,
}: {
  role: Role
  lang: Lang
  countries: { value: string; label: string }[]
  onDone: (d: Details) => Promise<void>
}) {
  const t = T[lang]
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [field, setField] = useState("")
  const owner = role === "owner"
  const rules = [...t.common, ...(owner ? t.owner : t.trader)]

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const g = (k: string) => String(f.get(k) ?? "").trim()
    setBusy(true)
    try {
      await onDone({
        fullName: g("fullName"), phone: g("phone"), country: g("country"), company: g("company"),
        workField: g("workField") === "other" ? g("workOther") || "other" : g("workField"),
        vesselName: g("vesselName"), vesselType: g("vesselType"), vesselReg: g("vesselReg"),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dashboard-content">
      <div className="dashboard-title">
        <div>
          <p className="eyebrow">{t.step}</p>
          <h1>{owner ? t.ownerTitle : t.traderTitle}</h1>
          <p className="onboard-sub">{owner ? t.ownerSub : t.traderSub}</p>
        </div>
      </div>
      <form className="dashboard-panel" onSubmit={submit} ref={validityRef(lang)}>
        <label className="dashboard-field">
          <span>{t.fullName}</span>
          <input name="fullName" required autoComplete="name" />
        </label>
        <label className="dashboard-field">
          <span>{t.phone}</span>
          <input name="phone" type="tel" required autoComplete="tel" placeholder="+971 50 000 0000" />
        </label>
        <label className="dashboard-field">
          <span>{t.country}</span>
          <select name="country" required defaultValue="">
            <option value="" disabled>{t.choose}</option>
            {countries.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>

        {owner ? (
          <>
            <label className="dashboard-field">
              <span>{t.vesselName}</span>
              <input name="vesselName" required />
            </label>
            <label className="dashboard-field">
              <span>{t.vesselType}</span>
              <select name="vesselType" required defaultValue="">
                <option value="" disabled>{t.choose}</option>
                {VESSELS.map((v) => <option key={v} value={v}>{t.vessels[v as keyof typeof t.vessels]}</option>)}
              </select>
            </label>
            <label className="dashboard-field">
              <span>{t.vesselReg}</span>
              <input name="vesselReg" required />
            </label>
          </>
        ) : (
          <>
            <label className="dashboard-field">
              <span>{t.company}</span>
              <input name="company" required autoComplete="organization" />
            </label>
            <label className="dashboard-field">
              <span>{t.workField}</span>
              <select name="workField" required defaultValue="" onChange={(e) => setField(e.target.value)}>
                <option value="" disabled>{t.choose}</option>
                {FIELDS.map((v) => <option key={v} value={v}>{t.fields[v as keyof typeof t.fields]}</option>)}
              </select>
            </label>
            {field === "other" && (
              <label className="dashboard-field">
                <span>{t.workOther}</span>
                <input name="workOther" required />
              </label>
            )}
          </>
        )}

        <details className="terms-box" open>
          <summary>{t.rulesTitle}</summary>
          <ol>{rules.map((r) => <li key={r}>{r}</li>)}</ol>
        </details>
        <label className="terms-check">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          <span>{t.agree}</span>
        </label>
        <button className="dashboard-primary" type="submit" disabled={!agreed || busy}>
          {t.next}
        </button>
      </form>
    </div>
  )
}
