# Sandbox Fresh — seed حداقلی راه‌اندازی

فایل‌های این پوشه **فقط دادهٔ ساختگی** دارند (شناسه‌های `demo:…`، موبایل `0912000000x`، کد ملی `100000000x`).

ترتیب اجرا در `scripts/sandbox/seed-minimal.mjs` (`npm run sandbox:seed`):

| فایل | دیتابیس | محتوا |
|------|---------|--------|
| `01-flow-workspace.sql` | flow_orchestrator | workspace `ministry-of-education` |
| `02-flow-internship-workflow.sql` | flow_orchestrator | دامنه + فرم‌ها + فلو کارورزی |
| `03`–`23` `*-flow-stays-*.sql` | flow_orchestrator | دامنه `stays`، فرم‌ها، قوانین، FSM رزرو، تقویم، کنسلی، مدیریت آگهی، تخفیف، inquiry، verification، reviews، instant-book dates، Zarinpal، هم‌ترازی Become-a-host UI |
| `22-stays-zarinpal-registry.sql` | stays_assessment | ثبت کاتالوگ `stays.payment.zarinpal.v1` در `flow_process_registry` |
| `04` + `10`–`15` `*-sso-*.sql` | sso_runtime | IAM کارورزی، نقش‌ها، بخش‌های فرانت، قوانین Gateway |
| `07`–`09` `*-base-entity-*.sql` | base_entity_runtime | سازمان/شخص/UPRO دمو |

کاربر SSO با bcrypt در `seed-minimal.mjs` ساخته می‌شود.

اسکیمای `stays_assessment` از `schema.sql` + `reforms_v1.sql` + `reforms_v2_iran.sql` با `sandbox:init-db` (و روی boot سرویس) بارگذاری می‌شود.

راهنمای کامل: [docs/12-sandbox-fresh-setup.md](../docs/12-sandbox-fresh-setup.md)
