# سند معماری فنی — همیار دبستانی

## ۱. نمای کلی

```
┌────────────────────────────────────────────────┐
│  UI (React + Tailwind, RTL, Vazirmatn)         │
│  modules/*  ← صفحات مستقل هر بخش               │
├────────────────────────────────────────────────┤
│  موتورهای مشترک                                │
│  components/QuizRunner · TraceCanvas           │
│  core/learning-engine · srs · scoring          │
│  core/generators/*  (مولد سؤال، deterministic) │
├────────────────────────────────────────────────┤
│  داده‌ی آموزشی (محتوا جدا از موتور)             │
│  content/alphabet · handwriting · reading      │
├────────────────────────────────────────────────┤
│  سرویس داده                                     │
│  services/db.ts (Dexie → IndexedDB)            │
│  store/app-store.ts (zustand + localStorage)   │
└────────────────────────────────────────────────┘
```

اصل بنیادی: **افزودن محتوای جدید بدون تغییر موتور**. مثلاً افزودن حرف ردگیری جدید = فقط اضافه کردن یک عضو به `TRACE_LETTERS`؛ موتور، UI و تست‌ها بی‌تغییر می‌مانند.

## ۲. تصمیم‌های کلیدی (ADR خلاصه)

| # | تصمیم | گزینه‌های ردشده | دلیل |
|---|---|---|---|
| A1 | **HashRouter** | BrowserRouter + فایل 404.html | مسیر SPA زیر sub-path گیت‌هاب Pages بدون هیچ تنظیم سروری درست کار می‌کند؛ بازگشت/رفرش هرگز 404 نمی‌دهد |
| A2 | **Dexie/IndexedDB** | localStorage | حجم، ایندکس‌گذاری، تراکنش، کوئری بر اساس studentId |
| A3 | **zustand فقط برای state ریز** | Redux | تنها state سراسری واقعی «پروفایل فعال» است؛ داده‌ی اصلی با `useLiveQuery` زنده از DB می‌آید |
| A4 | **مولد نهایی با seed** | Math.random مستقیم | آزمون‌پذیری: با seed ثابت خروجی عیناً تکرار می‌شود |
| A5 | **شکل‌های چهارگانه با ZWJ** | جدول گلیف دستی | با هر فونت OpenType فارسی درست رندر می‌شود؛ بدون داده‌ی سنگین |
| A6 | **ردگیری SVG با Pointer Events** | Canvas 2D | مختصات viewBox مستقل از DPI، ارزیابی پوشش با هندسه SVG، سبک‌تر از کتابخانه‌های نقاشی |
| A7 | **vite-plugin-pwa + Workbox** | Service Worker دست‌نویس | precache خودکار هش‌شده، به‌روزرسانی autoUpdate |
| A8 | **فونت باندل‌شده (وزیرمتن)** | CDN گوگل | شرط آفلاین بودن واقعی؛ ~۱۰۰KB woff2 فقط وزن‌های لازم |

## ۳. مدل داده (IndexedDB — نسخه ۱)

| جدول | کلید | ایندکس‌ها | توضیح |
|---|---|---|---|
| students | `++id` | name, createdAt | شامل stars، grade، و pinHash/pinSalt (اختیاری) |
| attempts | `++id` | studentId, module, skill, createdAt | هر پاسخ یک رکورد؛ `correct` فقط اولین تلاش |
| progress | `[studentId+skill]` | studentId, nextDue | mastery 0–۱۰۰ + شمارنده‌ها + زمان‌بندی SRS |
| achievements | `[studentId+achievementId]` | studentId | تاریخ باز شدن |

**جریان ثبت پاسخ:** `recordAttempt()` در یک تراکنش: درج attempt → محاسبه mastery جدید (موتور یادگیری) → put در progress → افزودن ستاره به student. جدول attempts منبع حقیقت آمارهاست؛ progress فقط «وضعیت فشرده» برای نمایش و SRS است.

## ۴. موتور یادگیری

- **کیفیت پاسخ (۰–۵):** درست = ۵ − ۱٫۵×(تلاش‌های اضافه) − ۱×(راهنما) − ۰٫۵×(کندی > ۱۵ثانیه)؛ غلط = ۰.
- **تسلط:** `mastery += (q − 2.5) × 8`، محدود به ۰–۱۰۰؛ مقدار اولیه ۱۰.
- **SRS:** بازه مرور = جدول [۱، ۲، ۴، ۸، ۱۶، ۳۲] روز بر اساس `⌊mastery/20⌋`.
- همه توابع نهایی و بدون اثر جانبی — به همین دلیل با تست واحد پوشش داده شده‌اند.

## ۵. موتور خط‌نویسی

1. داده: مسیرهای SVG (فقط M/L/C/Q) در viewBox ‏۱۰۰×۱۲۰ برای هر حرف + پرچم نقطه (ب/ت/ث...).
2. رندر: مسیرها نقطه‌چین؛ نقطه شروع سبز + خط جهت روی اولین ضربه.
3. ثبت: Pointer Events → آرایه نقاط در مختصات viewBox؛ از `getPointAtLength` نقاط هدف نمونه‌گیری می‌شود.
4. ارزیابی: `coverageOfTargets` — نسبت نقاط هدفِ نزدیک‌تر از ۸ واحد به هر ضربه‌ی رسم‌شده. ≥ ۷۰٪ = موفق.
5. منطق خالص در `utils/trace.ts` (تست واحد دارد)؛ DOM فقط در کامپوننت.

## ۶. استقرار

- build با `base: '/pwa-hamyardabestani/'` → انتشار روی `https://therasuoli.github.io/pwa-hamyardabestani/`
- CI (`.github/workflows/ci.yml`): typecheck + vitest + build روی هر push/PR
- Pages (`.github/workflows/deploy.yml`): build → artifact → deploy-pages (نیازمند فعال‌سازی Pages با منبع «GitHub Actions»)

## ۷. نقشه پوشه‌ها

```
src/
├── app-level: main.tsx, App.tsx (routes)
├── components/        AppShell, QuizRunner, ui/*
├── core/              learning-engine, srs, scoring, generators/*
├── content/           alphabet, handwriting, reading-words, achievements
├── services/          db.ts (Dexie + منطق داده)
├── store/             app-store.ts (zustand)
├── hooks/             useActiveStudent
├── utils/             persian, random, crypto, trace
├── modules/           هر بخش آموزشی یک پوشه
└── test/              setup + integration tests
```
