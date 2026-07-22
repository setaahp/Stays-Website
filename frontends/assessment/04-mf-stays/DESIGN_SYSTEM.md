# ساباط — Design System

هویت بصری و قوانین UI برای میکروفرانت `mf-stays`.

## برند

آرام · طبیعی · صمیمی · قابل اعتماد · مینیمال لوکس · الهام از معماری ساباط و طبیعت.

شعار: **جای آرامش، مثل خانه**

## رنگ

| نقش | مقدار |
|------|--------|
| سبز جنگلی (اصلی) | `#315F4C` |
| سبز زیتونی | `#8AA89B` |
| شن گرم (تأکید) | `#D9C3A3` |
| کرم پس‌زمینه | `#FAF7F2` |
| کارت | `#FFFFFF` |
| متن اصلی | `#2C2A26` |
| متن فرعی | `#6E6A63` |

توکن‌ها: `src/design-system/tokens.css`

## تایپوگرافی

- تیتر: `Playfair Display` + `Noto Naskh Arabic`
- متن: `Vazirmatn`
- فاصله خطوط بدنه: ~1.75

## دکمه‌ها

- **Primary:** سبز جنگلی، متن سفید، radius ۲۰px، سایه نرم، hover با بالا آمدن و کمی بزرگ‌تر شدن
- **Secondary:** سفید + حاشیه سبز
- **Ghost:** فقط متن؛ hover با خط نرم زیر متن

## کارت‌ها

سفید، بدون بوردر، radius بزرگ، سایه نرم؛ hover: بلند شدن + زوم ۳٪ تصویر

## آیکون‌ها

مجموعه اختصاصی در `src/components/icons/SabatIcons.tsx`  
(برگ، خورشید، کوه، آب، قوس، طبیعت، خانه، جستجو)

## لوگو

`SabatMark` / `SabatLogo` — قوس + خورشید + کوه + برگ  
مرجع برند: `public/brand/sabat-logo.png`

## فاصله و شعاع

مقیاس ۸px (`--space-1` … `--space-10`)  
Radius: ۸ / ۱۲ / ۲۰ / ۲۸ / ۴۰ / pill

## حرکت

آرام (`--dur` 320ms، `--dur-cinema` 900ms)  
کاهش حرکت سیستم: `prefers-reduced-motion`

## RTL

`html[lang=fa][dir=rtl]` — کپی فارسی در `src/i18n/fa.ts`

## فایل‌های کلیدی

- `src/design-system/tokens.css`
- `src/design-system/sabat.css`
- `src/pages/HomePage.tsx` — هیرو سینمایی + جستجوی مرحله‌ای
- `src/components/JourneySearch.tsx`
- `src/components/Header.tsx` — ظاهر شدن پس از اسکرول
