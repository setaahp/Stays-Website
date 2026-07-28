# Stays Assessment — Flow catalog (Workflow Studio)

Flow specs live in **flow_orchestrator** (visualization in Workflow Studio).  
Runtime booking still uses **stays-service** assessment API (`:4013`) — not flow-runtime execution.

**View:** http://localhost:3020/workflow/specs/flows → filter domain `stays`  
**Tasks:** http://localhost:3020/workflow/specs/tasks (filter domain `stays`)  
**Rules:** http://localhost:3020/workflow/specs/rules (filter domain `stays`)  
**Seed:** `03`–`09` under `databases/sandbox-fresh/` (`npm run sandbox:seed`)  
**MF app:** Shell `/stays` → http://localhost:3024/stays/

## Single-role flows (تک‌نقشی)

| Flow key | Actor | Purpose |
|----------|-------|---------|
| `stays.host.become.v1` | Host | فلو واحد میزبان → شاخه home / experience / service |
| `stays.listing.publish.v1` v2 | Host | جزئیات → مکان → امکانات → عکس → قیمت → انتشار/پیش‌نویس |
| `stays.listing.experience.publish.v1` | Host | دسته → فعالیت → مکان → یادداشت → عکس → قیمت |
| `stays.listing.service.publish.v1` | Host | دسته → نوع سرویس → مکان → یادداشت → عکس → قیمت |
| `stays.listing.edit.v1` | Host | بارگذاری آگهی → ویرایش / لغو انتشار / حذف |
| `stays.guest.discovery.v1` | Guest | پیشنهاد مقصد → جستجو → نتایج → جزئیات → گالری عکس |
| `stays.profile.security.v1` | Guest + Host | تأیید ایمیل/موبایل → ویرایش پروفایل |
| `stays.wishlist.lifecycle.v1` | Guest | انتخاب/ساخت لیست → ذخیره آگهی |
| `stays.account.languages.v1` | Guest + Host | انتخاب fa/en |
| `stays.account.settings.v1` | Guest + Host | ترجیحات اعلان |
| `stays.notifications.inbox.v1` | Guest + Host | بارگذاری inbox → مشاهده / علامت خوانده |
| `stays.host.earnings.v1` | Host | گزارش درآمد دمو (کارمزد ۱۲٪، تومان) |
| `stays.host.experience.sessions.v1` | Host | مدیریت سشن تجربه |
| `stays.host.dashboard.v1` | Host | داشبورد / هاب میزبانی |
| `stays.host.calendar.manage.v1` | Host | مسدودسازی روز + قیمت سفارشی |
| `stays.host.trust.v1` | Host | چک‌لیست اعتماد میزبان |
| `stays.host.cohost.v1` | Host | دعوت هم‌میزبان |
| `stays.host.refer.v1` | Host | معرفی میزبان |
| `stays.listing.instant-book.v1` | Host | سوییچ رزرو آنی آگهی |
| `stays.platform.instant-book.v1` | Admin | سوییچ سراسری رزرو آنی |
| `stays.wishlist.share.v1` | Guest | لینک عمومی فقط‌خواندنی علاقه‌مندی |
| `stays.help.center.v1` | Guest + Host | مرکز راهنما |
| `stays.gift.cards.v1` | Guest | کارت هدیه دمو (تومان) |
| `stays.guest.trips.v1` | Guest | تب‌های سفر + جزئیات |

## Multi-role flows (چندنقشی)

| Flow key | Actors | Purpose |
|----------|--------|---------|
| `stays.booking.lifecycle.v1` v3 | Guest, Host, System | درخواست → Pending + قفل → تأیید/رد → race → **فرم پرداخت** → pay → **check-in** → in_stay → **complete** → completed |
| `stays.booking.detail.v1` | Guest, Host | جزئیات رزرو + پیام به طرف مقابل |
| `stays.booking.experience.lifecycle.v1` | Guest, Host, System | رزرو سشن تجربه |
| `stays.booking.service.lifecycle.v1` | Guest, Host, System | درخواست سرویس + اعتبار منطقه |
| `stays.booking.cancellation.v1` | Guest, Host, System | کنسلی → سیاست → refund + unlock |
| `stays.messaging.inquiry.v1` | Guest, Host, System | پیام پیش از رزرو → پاسخ میزبان |
| `stays.review.lifecycle.v1` | Guest, Host | فقط `completed` → امتیاز → پاسخ میزبان |

## Checkpoints (در config دامنه `stays`)

- **State machine:** `pending`, `confirmed`, `paid`, `in_stay`, `completed`, `cancelled`, `rejected`, `refunded`
- **Race condition:** node `race_check` قبل از قطعی رزرو
- **Date lock/unlock:** در pending قفل؛ در reject/cancel/refund آزاد
- **Dashboards:** guest `/trips`, host `/host/reservations`

## Coverage gaps seed (`06`)

Adds studio definitions for wishlist, languages, notifications, listing edit, earnings, settings, plus payment/check-in/complete forms on the home booking lifecycle and destination/photo-tour on discovery.

## Feature-complete seed (`09`)

Adds dashboard, host calendar (day price/block), booking detail, listing+platform instant book, host trust, wishlist share, help/gift/cohost/refer flows, guest trips, plus rules for IRR-only, 12% host fee, party-only booking access, and enrichment of settings/earnings/messaging/booking lifecycle.

## Future platform integration (not implemented)

| Stays flow | Platform feature |
|------------|------------------|
| Login / roles | SSO + IAM + UPRO |
| API routes | Gateway `/api/v1/stays/*` |
| Flow execution | flow-runtime + flow-monitor |
| Sections | `frontend_access_sections` |
