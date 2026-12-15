<div dir="rtl">

# «Где скачать» و «Ковчег Партнёр»

کاتالوگ اپ‌های iOS برای کاربران روسیه، همراه پنل توسعه‌دهنده که پنل مدیریت هم هست.

- **کاتالوگ «Где скачать»** (`catalog/`): وب‌اپ (PWA) برای کاربران. برای هر اپ لینک App Store و نسخهٔ وب را نشان می‌دهد. ورود با تلگرام، دنبال کردن اپ‌ها و اعلان حذف یا برگشت اپ به App Store را دارد.
- **پنل «Ковчег Партнёр»** (`partner/`): برای توسعه‌دهنده‌ها و ادمین. شامل افزودن اپ، تأیید دامنه، آمار، ویترین صفحهٔ اول (بنر، اپ روز، تاپ، مجموعه‌ها)، اتصال تلگرام و رابط دو زبانهٔ روسی و فارسی (فارسی فقط برای ادمین).
- **بک‌اند** (`supabase/`): Supabase با دیتابیس Postgres و RLS، Edge Functionها، Vault و pg_cron.

## نشانی‌ها

| بخش | نشانی |
|---|---|
| کاتالوگ (روسیه) | https://gde-skachat-mousavi8085.msk1.amvera.tech/ |
| پنل (روسیه) | https://gde-skachat-mousavi8085.msk1.amvera.tech/partner/ |
| کاتالوگ (Vercel) | https://gde-skachat.vercel.app |
| پنل (Vercel) | https://kovcheg-partner.vercel.app |
| Supabase | پروژهٔ `kovcheg`، شناسه `tfakhjzwxsvbcfuiqhrg`، فرانکفورت |
| ربات تلگرام | @Gedyedownload_bot |

## پوشه‌ها

```
gde-skachat/
├── catalog/            کاتالوگ کاربران (همان فایل‌های منتشرشده روی Vercel)
│   ├── index.html      صفحه و استایل
│   ├── catalog.js      منطق اصلی کاتالوگ
│   ├── hero.js         عکس پس‌زمینهٔ «اپ روز»
│   ├── iphone.js       ثبت آیفون (UDID)، فاز ۱
│   └── vercel.json     آیکون‌ها از Supabase Storage خوانده می‌شوند
├── partner/            پنل توسعه‌دهنده و ادمین
│   ├── app.js          منطق اصلی پنل
│   ├── i18n.js         ترجمهٔ فارسی
│   ├── vitrina.js      ویترین (فقط ادمین)
│   ├── devwatch.js     بارگذار افزونه‌ها
│   ├── dw.js           وضعیت App Store، اتصال تلگرام، عکس اپ روز، قفل زبان
│   └── devices.js      حساب‌های اپل و دستگاه‌ها (فقط ادمین)
├── supabase/
│   ├── migrations/     همهٔ تغییرات دیتابیس به ترتیب اجرا
│   └── functions/      توابع سرور
├── amvera/             تنظیمات سرور روسیه (nginx در Docker)
└── icons/              آیکون‌های قرمز کاتالوگ و پنل
```

## توابع سرور (`supabase/functions/`)

| تابع | کار |
|---|---|
| `appstore-monitor` | هر ساعت (و فوراً بعد از تغییر لینک) خود صفحهٔ App Store هر اپ را بررسی می‌کند؛ ۴۰۴ یعنی حذف شده. به توسعه‌دهنده پیام تلگرام می‌دهد. |
| `tg-login` | ورود کاربران کاتالوگ با تلگرام و اتصال تلگرام توسعه‌دهنده |
| `tg-bot` | وب‌هوک ربات تلگرام |
| `tg-notify` | اعلان به دنبال‌کننده‌های یک اپ |
| `signup` | ثبت‌نام توسعه‌دهنده |
| `verify-domain` | تأیید مالکیت دامنه با رکورد TXT |
| `asc` | ارتباط با App Store Connect: حساب‌های اپل و ثبت دستگاه (فاز ۱) |
| `udid` | پروفایل گرفتن UDID آیفون (فاز ۱) |

## راه‌اندازی از صفر

1. یک پروژهٔ Supabase بسازید و فایل‌های `supabase/migrations/` را به ترتیب نام در SQL Editor اجرا کنید. در فایل‌ها نشانی پروژه (`tfakhjzwxsvbcfuiqhrg`)، کلید عمومی و ایمیل ادمین (`manoto53@gmail.com`) آمده؛ برای پروژهٔ تازه عوضشان کنید.
2. توابع را منتشر کنید: `supabase functions deploy <نام>`. همه به‌جز `verify-domain` با `--no-verify-jwt`.
3. در Secrets سوپابیس، `TG_BOT_TOKEN` (توکن ربات تلگرام) را بگذارید.
4. نشانی Supabase و کلید عمومی در `catalog/catalog.js`، `catalog/hero.js`، `catalog/iphone.js` و `partner/app.js` آمده است.
5. **Vercel:** محتوای `catalog/` و `partner/` هر کدام یک پروژهٔ جدا.
6. **Amvera (روسیه):** هر دو در یک اپ. فایل‌های پنل با پیشوند `partner__` کنار فایل‌های کاتالوگ آپلود می‌شوند و `Dockerfile` آن‌ها را به پوشهٔ `/partner/` می‌برد. در نسخهٔ پنل روی Amvera، مسیرهای `/` به `/partner/` تغییر داده شده‌اند (در `index.html`، `app.js`، `manifest.json` و `sw.js`).

## چیزهایی که در این مخزن نیستند

- **توکن ربات تلگرام** فقط در Secrets سوپابیس است.
- **کلیدهای App Store Connect (.p8)** رمزگذاری‌شده در Vault سوپابیس نگه داشته می‌شوند.
- **کلید `service_role`** در کد نیست؛ Supabase خودش به توابع می‌دهد.

</div>
