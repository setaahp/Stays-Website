# سامانه کارورزی و کارآموزی
## Vocational Internship Management System

---

## معرفی / Overview

A browser-based management platform for vocational school internships (کارورزی/کارآموزی).

Authentication and data come from the integrated platform (SSO, flow-runtime, internship service) — this prototype bundle does not ship sample users or seed records.

---

## نقش‌های سیستم / User Roles

| نقش | توضیح |
|-----|-------|
| هنرجو | دانش‌آموز پایه ۱۱/۱۲ |
| مدیر هنرستان | مدیریت کلاس‌ها و گواهی‌ها |
| مربی ناظر | تأیید گزارشات و ثبت نمرات |
| کارشناس منطقه | تأیید دوره‌ها و گواهی‌ها |
| کارشناس استان | نظارت استانی |
| کارشناس ستاد | مدیریت کل |

---

## امکانات / Features

### هنرجو
- ثبت محل کارآموزی با جزئیات کامل
- دفتر الکترونیکی گزارشات روزانه
- ثبت تجربیات دوره
- نظرسنجی کیفیت دوره
- مشاهده و دانلود گواهی پایان دوره
- جستجو در بانک مراکز کارآموزی

### مدیر هنرستان
- بررسی و تأیید/رد محل‌های کارآموزی
- کلاس‌بندی هنرجویان
- مدیریت نیروی انسانی (مربیان ناظر)
- تأیید گزارشات روزانه
- ثبت نمرات ارزیابی شایستگی‌محور
- صدور گواهی پایان دوره

### مربی ناظر
- مشاهده کلاس‌های تخصیص‌یافته
- تأیید گزارشات روزانه هنرجویان
- ثبت نمرات
- مشاهده نتایج نظرسنجی

### کارشناس منطقه/استان/ستاد
- تأیید دوره‌های کارآموزی
- تأیید نهایی گواهی‌ها
- گزارشات تحلیلی

---

## فناوری / Tech Stack

- React (legacy prototype bundle)
- Material UI in the integrated micro-frontend shell
- RTL Persian (Vazirmatn)
