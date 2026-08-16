# Become a Host — فلو، فرم، قوانین، فرایند

منبع حقیقت runtime: میکروفرانت `04-mf-stays` (`/host/become/*`).  
منبع حقیقت Studio: `flow_orchestrator` (seedهای `03` + `04` + `23`).  
**بدون تغییر** در `frontends/general`.

Studio: http://localhost:3020/workflow/specs/flows → domain `stays`  
UI: http://localhost:3024/stays/host/become

---

## ۱) فرایند کلی (Process)

```
Guest/Host → /host/become (chooser)
    ├─ stay        → BecomeStayHost      → publishBecomeListing(home)
    ├─ experience  → BecomeExperienceHost → publishBecomeListing(experience)
    └─ service     → BecomeServiceHost    → publishBecomeListing(service)
         → POST /listings/draft → POST /listings/:id/publish → /host/listings
```

| مرحله | توضیح |
|--------|--------|
| Gate | بدون لاگین → `/signup?intent=host` |
| Chooser | سه کارت؛ معادل فرم `stays.listing.offering.form.v1` |
| Wizard | state محلی UI؛ آپلود واقعی `signMediaUpload` + `uploadSignedMedia` |
| Publish | `publishBecomeListing` در `becomeHost/publish.ts` |
| Legacy | `/host/new-listing?draftId|demo|step` فقط برای ادامه پیش‌نویس HostListingWizard |

Redirectها: `/become-a-host` → `/host/become` (+ experience/service).

---

## ۲) فلوهای Orchestrator

| Flow key | نقش | شاخه UI | Child / خود |
|----------|-----|---------|-------------|
| `stays.host.become.v1` | HOST | `/host/become` | Master — router به سه شاخه |
| `stays.listing.publish.v1` | HOST | `/host/become/stay` | اقامتگاه |
| `stays.listing.experience.publish.v1` | HOST | `/host/become/experience` | تجربه |
| `stays.listing.service.publish.v1` | HOST | `/host/become/service` | سرویس |

Domain config (`hostBecomeFlow.mfEntry`): `/stays/host/become`  
Seed هم‌ترازی UI: `databases/sandbox-fresh/23-flow-stays-become-host-ui.sql`

### نودهای منطقی Master (`stays.host.become.v1`)

1. `start` → `pick_offering` (فرم offering)
2. `route_offering` (router: home / experience / service)
3. شاخه home: details → location → amenities → photos → rules → pricing → publish
4. شاخه experience: category → activity → location → notes → photos → pricing → publish
5. شاخه service: category → activity → location → notes → photos → pricing → publish
6. `save_draft` / `end_draft` یا `end_published`

API endpoints در نودهای send:

- Draft: `POST /api/v1/stays/listings/draft`
- Publish: `POST /api/v1/stays/listings/:id/publish`

---

## ۳) گام‌های UI (هم‌تراز با Studio diagram)

### اقامتگاه — `/host/become/stay`

فاز ۱: `intro1` → `property-type` → `space-type` → `pin` → `precise-location` → `basics`  
فاز ۲: `intro2` → `amenities` → `photos` (≥۵) → `title` → `highlights` → `description`  
فاز ۳: `intro3` → `booking-settings` → `pricing` → `discounts` → `safety` → publish

### تجربه — `/host/become/experience`

پیش‌ویزارد: `category` → `subcategory`  
ویزارد: `about` → `location-search` → `location-pin` → `photos` → `itinerary` →  
`guest-count` → `price-per-guest` → `private-group-min` → `review-pricing` →  
`whats-included` → `discounts` → `legal` → publish

### سرویس — `/host/become/service`

پیش‌ویزارد: `category` → `city`  
ویزارد: `about-years` → `about-qualifications` → `about-address` → `location-choice` →  
`photos` → `offerings-intro` → `offerings-list` → `business-hours` →  
`discounts` → `legal` → `service-title` → publish

---

## ۴) فرم‌های Studio ↔ صفحه MF

کاتالوگ فرانت: `frontends/assessment/04-mf-stays/src/forms/formCatalog.ts`

| Form key | صفحه |
|----------|------|
| `stays.host.become.chooser.form.v1` | `/host/become` |
| `stays.listing.offering.form.v1` | `/host/become` |
| `stays.listing.details.form.v1` | `/host/become/stay` |
| `stays.listing.location.form.v1` | `/host/become/stay` |
| `stays.listing.amenities.form.v1` | `/host/become/stay` |
| `stays.listing.photos.form.v1` | `/host/become/*` |
| `stays.listing.pricing.form.v1` | `/host/become/stay` |
| `stays.listing.stay.safety.form.v1` | `/host/become/stay` |
| `stays.listing.experience.category.form.v1` | `/host/become/experience` |
| `stays.listing.experience.activity.form.v1` | `/host/become/experience` |
| `stays.listing.experience.notes.form.v1` | `/host/become/experience` |
| `stays.listing.experience.pricing.form.v1` | `/host/become/experience` |
| `stays.listing.service.category.form.v1` | `/host/become/service` |
| `stays.listing.service.activity.form.v1` | `/host/become/service` |
| `stays.listing.service.notes.form.v1` | `/host/become/service` |
| `stays.listing.service.pricing.form.v1` | `/host/become/service` |

جزئیات فیلدها: [FORMS.md](./FORMS.md)

---

## ۵) قوانین (Rules)

| Rule key | کاربرد |
|----------|--------|
| `stays.rule.listing.publish-fields.v1` | title، city، price > 0 |
| `stays.rule.listing.min-photos.v1` | حداقل ۱ عکس (عمومی) |
| `stays.rule.listing.stay.min-photos-5.v1` | اقامتگاه ≥ ۵ عکس |
| `stays.rule.listing.stay.title.v1` | عنوان ≥ ۳ |
| `stays.rule.listing.stay.description.v1` | توضیح ≥ ۱۰ |
| `stays.rule.listing.address-required.v1` | آدرس |
| `stays.rule.listing.experience.category.v1` | دسته تجربه |
| `stays.rule.listing.experience.activity.v1` | فعالیت (legacy) |
| `stays.rule.listing.experience.subcategory.v1` | زیر‌دسته UI جدید |
| `stays.rule.listing.experience.legal.v1` | پذیرش قوانین تجربه |
| `stays.rule.listing.service.category.v1` | دسته سرویس |
| `stays.rule.listing.service.activity.v1` | نوع سرویس (legacy) |
| `stays.rule.listing.service.offerings.v1` | حداقل یک پکیج |
| `stays.rule.listing.service.legal.v1` | پذیرش قوانین سرویس |

فهرست کامل قوانین دامنه: [RULES.md](./RULES.md)

---

## ۶) تسک‌های مرتبط (Tasks)

نمونه‌ها از `04-flow-stays-tasks-rules.sql`:

| Task key | نوع | Form / endpoint |
|----------|-----|-----------------|
| `stays.task.listing.offering.v1` | form | offering |
| `stays.task.host.become.route-offering.v1` | router | home/exp/service |
| `stays.task.listing.details.v1` | form | details |
| `stays.task.listing.location.v1` | form | location |
| `stays.task.listing.amenities.v1` | form | amenities |
| `stays.task.listing.photos.v1` | form | photos |
| `stays.task.listing.pricing.v1` | form | pricing |
| `stays.task.listing.validate-publish.v1` | rules | publish-fields + min-photos |
| `stays.task.listing.save-draft.v1` | send | draft |
| `stays.task.listing.publish.v1` | send | publish home |
| `stays.task.listing.experience.*.v1` | form/rules/send | شاخه تجربه |
| `stays.task.listing.service.*.v1` | form/rules/send | شاخه سرویس |

---

## ۷) اعمال seed

```bash
npm run sandbox:seed
# یا فقط فایل جدید روی flow_orchestrator:
# psql … -f databases/sandbox-fresh/23-flow-stays-become-host-ui.sql
```

پس از seed، در Workflow Studio مسیرهای `mfPages` و فیلدهای فرم‌های become-host به‌روز می‌شوند.
