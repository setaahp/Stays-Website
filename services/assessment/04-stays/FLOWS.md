# Stays Assessment — Flow catalog (Workflow Studio)

Flow specs live in **flow_orchestrator** (visualization in Workflow Studio).  
Runtime booking still uses **stays-service** assessment API (`:4013`) — not flow-runtime execution.

**View:** http://localhost:3020/workflow/specs/flows → filter domain `stays`
**Tasks:** http://localhost:3020/workflow/specs/tasks (filter domain `stays`)
**Rules:** http://localhost:3020/workflow/specs/rules (filter domain `stays`)
**Seed:** `03-flow-stays-workflow.sql` + `04-flow-stays-tasks-rules.sql` (`npm run sandbox:seed`)  
**MF app:** Shell `/stays` → http://localhost:3024/stays/

## Single-role flows (تک‌نقشی)

| Flow key | Actor | Purpose |
|----------|-------|---------|
| `stays.listing.publish.v1` v2 | Host | پنل → نوع ملک → عکس → ظرفیت/قیمت → تقویم → انتشار یا **پیش‌نویس** |
| `stays.guest.discovery.v1` | Guest | مقصد/تاریخ/نفرات → فیلتر → لیست → جزئیات |
| `stays.profile.security.v1` | Guest + Host | تأیید ایمیل/موبایل → ویرایش پروفایل → تاریخچه فعالیت |

## Multi-role flows (چندنقشی)

| Flow key | Actors | Purpose |
|----------|--------|---------|
| `stays.booking.lifecycle.v1` v2 | Guest, Host, System | درخواست → **Pending** + قفل تاریخ → اعلان → تأیید/رد → **race check** → پرداخت → in_stay → **completed** |
| `stays.booking.cancellation.v1` | Guest, Host, System | کنسلی → محاسبه سیاست → تأیید طرف مقابل → **refund** + unlock |
| `stays.messaging.inquiry.v1` | Guest, Host, System | پیام پیش از رزرو → moderation تماس/آدرس → پاسخ میزبان |
| `stays.review.lifecycle.v1` | Guest, Host | فقط `completed` → امتیاز → پاسخ عمومی میزبان |

## Checkpoints (در config دامنه `stays`)

- **State machine:** `pending`, `confirmed`, `paid`, `in_stay`, `completed`, `cancelled`, `rejected`, `refunded`
- **Race condition:** node `race_check` قبل از قطعی رزرو
- **Date lock/unlock:** در pending قفل؛ در reject/cancel/refund آزاد
- **Dashboards:** guest `/trips`, host `/host/reservations` — همان جدول `bookings`

## Form specs (۱۳ فرم)

`stays.listing.basics|photos|pricing|calendar`, `stays.search.criteria`, `stays.profile.security`,  
`stays.booking.request`, `stays.host.confirm`, `stays.cancellation.request|ack`,  
`stays.messaging.inquiry|reply`, `stays.guest.review`, `stays.host.review.reply`

## Future platform integration (not implemented)

| Stays flow | Platform feature |
|------------|------------------|
| Login / roles | SSO + IAM + UPRO |
| API routes | Gateway `/api/v1/stays/*` |
| Flow execution | flow-runtime + flow-monitor |
| Sections | `frontend_access_sections` |
