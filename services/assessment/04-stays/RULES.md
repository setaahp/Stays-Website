# Stays — Rule catalog (Workflow Studio)

Rule specs live in **flow_orchestrator** (`rule_specs`, domain `stays`).  
View: http://localhost:3020/workflow/specs/rules → filter `stays`  
Seed: `04`, `05`, `06`, `09`, `15`, `17`, `19`, `21`, **`23`** under `databases/sandbox-fresh/`

Runtime may enforce a subset in stays-service; Studio rules document the process contract.

---

## Become a Host / listing publish

| Rule key | Type | When |
|----------|------|------|
| `stays.rule.listing.publish-fields.v1` | validation | title، city، pricePerNight > 0 |
| `stays.rule.listing.min-photos.v1` | validation | photosCount ≥ 1 |
| `stays.rule.listing.stay.min-photos-5.v1` | validation | اقامتگاه UI — photosCount ≥ 5 |
| `stays.rule.listing.stay.title.v1` | validation | length(title) ≥ 3 |
| `stays.rule.listing.stay.description.v1` | validation | length(description) ≥ 10 |
| `stays.rule.listing.address-required.v1` | validation | آدرس الزامی |
| `stays.rule.listing.experience.category.v1` | validation | category ≠ '' |
| `stays.rule.listing.experience.activity.v1` | validation | preset یا custom ≥ 3 |
| `stays.rule.listing.experience.subcategory.v1` | validation | subcategory UI جدید |
| `stays.rule.listing.experience.legal.v1` | validation | legalAgreed |
| `stays.rule.listing.service.category.v1` | validation | category ≠ '' |
| `stays.rule.listing.service.activity.v1` | validation | preset یا custom |
| `stays.rule.listing.service.offerings.v1` | validation | offeringsCount ≥ 1 |
| `stays.rule.listing.service.legal.v1` | validation | legalAgreed |
| `stays.rule.listing.service.future-session.v1` | validation | DRAFT — حداقل یک سانس آینده (مثل تجربه) |
| `stays.rule.listing.edit-owner-only.v1` | guard | فقط مالک آگهی |
| `stays.rule.listing.public.published-only.v1` | guard | عمومی فقط published |
| `stays.rule.listing.manage.lifecycle.v1` | guard | unpublish / republish / delete |
| `stays.rule.listing.stay-rules.v1` | validation | قوانین خانه روی آگهی |
| `stays.rule.listing.pricing-discounts.v1` | validation | تخفیف‌های قیمت |
| `stays.rule.listing.require-verified-guest.v1` | guard | مهمان تأییدشده |
| `stays.rule.listing.instant-book-owner.v1` | guard | مالک برای سوییچ IB |

جزئیات فرایند میزبان: [BECOME_HOST.md](./BECOME_HOST.md)

---

## Booking / experience / service guest flows

| Rule key | Purpose |
|----------|---------|
| `stays.rule.booking.dates-valid.v1` | تاریخ ورود/خروج |
| `stays.rule.booking.guests-min.v1` | حداقل مهمان |
| `stays.rule.booking.no-self-book.v1` | عدم رزرو خودی |
| `stays.rule.booking.night-occupancy.v1` | شب‌های [checkIn, checkOut) |
| `stays.rule.booking.checkout-free.v1` | روز خروج آزاد |
| `stays.rule.booking.lock-pending.v1` | قفل pending |
| `stays.rule.experience.session-required.v1` | sessionId الزامی |
| `stays.rule.experience.capacity.v1` | ظرفیت سانس |
| `stays.rule.service.fields-required.v1` | نوع/آدرس/زمان سرویس |
| `stays.rule.service.area.v1` | محدوده ServiceArea |
| `stays.rule.platform.instant-book-global.v1` | سوییچ سراسری IB |
| `stays.rule.instant-book.selective-nights.v1` | شب‌های انتخابی IB |

---

## Messaging / review / cancel / platform

| Rule key | Purpose |
|----------|---------|
| `stays.rule.messaging.no-pii-before-booking.v1` | ممنوعیت تماس قبل از رزرو |
| `stays.rule.review.completed-only.v1` | نظر فقط پس از completed |
| `stays.rule.cancellation.*` | سیاست کنسلی / refund (seeds 11+) |
| `stays.rule.calendar.host-only.v1` | تقویم فقط میزبان |
| `stays.rule.calendar.day-price.v1` | قیمت روز |
| `stays.rule.currency.irr-only.v1` | فقط تومان |
| `stays.rule.cohost.email-required.v1` | ایمیل هم‌میزبان |

---

## UI ↔ rule enforcement (become-host)

| UI check (`canNext` / publish) | Rule key |
|--------------------------------|----------|
| Stay photos ≥ 5 | `stays.rule.listing.stay.min-photos-5.v1` |
| Stay title length | `stays.rule.listing.stay.title.v1` |
| Stay description length | `stays.rule.listing.stay.description.v1` |
| Experience category selected | `stays.rule.listing.experience.category.v1` |
| Experience subcategory | `stays.rule.listing.experience.subcategory.v1` |
| Experience legal checkbox | `stays.rule.listing.experience.legal.v1` |
| Service category | `stays.rule.listing.service.category.v1` |
| Service ≥1 offering | `stays.rule.listing.service.offerings.v1` |
| Service legal | `stays.rule.listing.service.legal.v1` |
| Publish payload title/city/price | `stays.rule.listing.publish-fields.v1` |
