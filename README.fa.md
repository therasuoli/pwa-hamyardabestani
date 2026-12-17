<div dir="rtl" lang="fa">

# همیار دبستانی

[![CI](https://github.com/therasuoli/pwa-hamyardabestani/actions/workflows/ci.yml/badge.svg)](https://github.com/therasuoli/pwa-hamyardabestani/actions/workflows/ci.yml)
[![Deploy](https://github.com/therasuoli/pwa-hamyardabestani/actions/workflows/deploy.yml/badge.svg)](https://github.com/therasuoli/pwa-hamyardabestani/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**اپلیکیشن وب آموزشی، رایگان، متن‌باز و کاملاً آفلاین برای دانش‌آموزان پایه‌های اول تا سوم ابتدایی.**
این پروژه بازنویسی وبِ اپ اندرویدی «همیار دبستانی» است و به یاد مرحوم **عبدالعزیز رسولی** تقدیم می‌شود.

## چرا همیار دبستانی؟

- **رایگان و بدون تبلیغ** — بدون خرید درون‌برنامه‌ای، برای همیشه
- **کاملاً آفلاین** — یک بار باز کن، بعد حتی بدون اینترنت کار می‌کند (PWA)
- **بدون سرور و بدون حساب** — همه‌ی داده‌ها فقط روی دستگاه خودت ذخیره می‌شود
- **فارسی و راست‌به‌چپ** — فونت وزیرمتن، اعداد فارسی، طراحی کودک‌پسند
- **نصب روی گوشی** — از منوی مرورگر: «افزودن به صفحه اصلی»

## امکانات

| بخش | توضیح |
|---|---|
| الفبای فارسی | هر ۳۲ حرف، چهار شکل (اول/وسط/آخر/جدا)، کلمه نمونه، آزمون ۱۰ سؤالی با ۵ نوع سؤال |
| صدا و گفتار | گفتار عصبی فارسیِ آفلاین: نام حرف‌ها، کلمه‌ها، اعداد، صورت سؤال‌ها و جمله‌های تشویق (۲۷۸ فایل MP3 داخل برنامه) |
| ریاضی | شمارش، جمع، تفریق، ضرب و مقایسه — تولید سؤال بر پایه‌ی پایه‌ی دانش‌آموز + کاوشگر «اعداد را بشناس» |
| خط‌نویسی | ردگیری حرف‌ها با نقطه شروع سبز، فلش جهت و نمره‌ی نزدیکی (۱۲ حرف در نسخه اول) |
| خواندن | پیدا کردن حرف گم‌شده کلمه‌ها با راهنمای معنی + لیست کلمات صدا‌دار |
| بازی‌ها | «گوش کن و پیدا کن» + بازی حافظه حروف + شمارش سریع زمان‌دار |
| موتور یادگیری | تسلط ۰–۱۰۰٪ برای هر مهارت + زمان‌بندی مرور فاصله‌دار |
| پروفایل‌ها | چند دانش‌آموز روی یک دستگاه، هرکدام با پیشرفت جداگانه |
| پنل والدین | رمز اختیاری ۴ رقمی، آمار دقت هر بخش، پشتیبان‌گیری JSON |

## اجرا روی سیستم

```bash
git clone https://github.com/therasuoli/pwa-hamyardabestani.git
cd pwa-hamyardabestani
npm install
npm run dev      # حالت توسعه
npm test         # اجرای تست‌ها
npm run build    # ساخت نسخه نهایی در پوشه dist
```

## نصب و استفاده

نسخه‌ی منتشرشده: **https://therasuoli.github.io/pwa-hamyardabestani/**

1. لینک را با مرورگر گوشی باز کن
2. پروفایل بساز (نام و پایه)
3. تمرین کن و ستاره جمع کن
4. برای نصب: منوی مرورگر ← «افزودن به صفحه اصلی»

## معماری و مستندات

- [سند نیازمندی محصول (PRD)](docs/PRD.md)
- [معماری فنی](docs/ARCHITECTURE.md)
- [تحقیق مخازن مرجع](docs/REPOSITORY_RESEARCH.md)
- [تحلیل اپ اندرویدی موجود](docs/EXISTING_APP_ANALYSIS.md)
- [سازگاری مجوزها](docs/LICENSE_COMPATIBILITY.md)
- [راهبرد آزمون](docs/TEST_STRATEGY.md)
- [نقشه راه](docs/ROADMAP.md)

## مشارکت

مشارکت‌ها خوش‌آمد است! راهنما: [CONTRIBUTING.md](CONTRIBUTING.md) · رفتار مورد انتظار: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
برای گزارش مشکل امنیتی: [SECURITY.md](SECURITY.md)

## مجوز

[MIT](LICENSE) — کد آزاد است. فهرست نرم‌افزارهای شخص ثالث: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)

</div>
