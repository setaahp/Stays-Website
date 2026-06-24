# Sandbox Fresh — seed حداقلی راه‌اندازی

فایل‌های این پوشه **فقط دادهٔ ساختگی** دارند (شناسه‌های `demo:…`، موبایل `0912000000x`، کد ملی `100000000x`).

| فایل | دیتابیس | محتوا |
|------|---------|--------|
| `01-flow-workspace.sql` | flow_orchestrator | workspace `ministry-of-education` |
| `02-flow-internship-workflow.sql` | flow_orchestrator | دامنه + فرم‌ها + فلو `internship.request.approval.v1` |
| `03-flow-stays-workflow.sql` | flow_orchestrator | دامنه `stays` + فرم‌ها + ۷ فلو |
| `04-flow-stays-tasks-rules.sql` | flow_orchestrator | `task_specs` + `rule_specs` stays + اتصال taskKey به فلوها |
| `03`–`06` | sso_runtime | IAM کارورزی، بخش‌های فرانت، قوانین Gateway |
| `07`–`09` | base_entity_runtime | سازمان/شخص/UPRO دمو |

کاربر SSO با `scripts/sandbox/seed-minimal.mjs` (bcrypt) ساخته می‌شود.

راهنمای کامل: [docs/12-sandbox-fresh-setup.md](../docs/12-sandbox-fresh-setup.md)
