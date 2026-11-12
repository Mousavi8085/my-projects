# راه‌اندازی بک‌اند (Supabase + Stripe)

## ۱. Supabase
1. در supabase.com یک پروژهٔ جدید بسازید.
2. SQL Editor → اول `supabase/migrations/001_init.sql` و بعد `002_photos.sql` (آپلود عکس) را اجرا کنید.
3. Authentication → Providers: Email را فعال کنید (برای شروع «Confirm email» را خاموش کنید). برای Google/Apple کلیدهای OAuth را اضافه کنید.
4. Authentication → URL Configuration: آدرس سایت نهایی را در Site URL و Redirect URLs بگذارید.
5. Project Settings → API: مقدار `URL` و `anon key` را بردارید.

## ۲. متغیرهای اپ
فایل `env-example.txt` (یا `.env.example` که مخفی است) را کپی کنید و اسم کپی را `.env` بگذارید و دو مقدار را پر کنید. روی Vercel/Netlify همین دو را در Environment Variables بگذارید. اگر خالی باشند اپ در حالت دمو (بدون بک‌اند) اجرا می‌شود.

## ۳. پرداخت (Stripe)
1. در Stripe یک Product ماهانه (۱۹ دلار) بسازید و Price ID را بردارید.
2. با Supabase CLI:
   ```
   supabase link --project-ref YOUR_REF
   supabase secrets set STRIPE_SECRET_KEY=sk_live_... STRIPE_PRICE_SUB=price_... STRIPE_WEBHOOK_SECRET=whsec_...
   supabase functions deploy create-checkout
   supabase functions deploy stripe-webhook --no-verify-jwt
   ```
3. در Stripe → Webhooks آدرس `https://YOUR_REF.supabase.co/functions/v1/stripe-webhook` را اضافه کنید با رویدادهای `checkout.session.completed` و `customer.subscription.*`، و secret آن را در مرحلهٔ قبل بگذارید.

## ۴. انتشار
`npm run build` و پوشهٔ `dist` را روی Vercel/Netlify بگذارید (یا مخزن را وصل کنید).

## قوانین اعمال‌شده در دیتابیس
- نقش فقط یک بار ثبت می‌شود و policy برای تغییرش وجود ندارد.
- شمارهٔ تماس در جدول جدا است و تاجر فقط از تابع `reveal_contact` می‌تواند ببیند. سهمیهٔ ۳ بار رایگان در ماه (عدد در SQL و `FREE_LIMIT`)، سپس خرید تکی یا اشتراک.

## درگاه پرداخت ایرانی
فقط تابع `checkout()` در `src/api.ts` و دو تابع داخل `supabase/functions` به Stripe وابسته‌اند. بعد از گرفتن درگاه، به‌جای آن‌ها یک تابع بسازید که کاربر را به صفحهٔ پرداخت درگاه ببرد و در callback، همان کاری را بکند که webhook فعلی می‌کند: برای خرید تکی یک ردیف در `contact_views` با `source='purchase'` و برای اشتراک یک ردیف در `subscriptions`.
