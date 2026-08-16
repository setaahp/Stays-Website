# دیتابیس‌های پلتفرم

مستند کامل: **[docs/06-databases.md](../docs/06-databases.md)**

## فایل‌ها

| فایل | توضیح |
|------|--------|
| `00-create-databases.sql` | ایجاد `sso_runtime`, `base_entity_runtime`, `flow_orchestrator`, `internship`, `stays_assessment` (idempotent با `\gexec`) |
| `sso_runtime-schema.sql` | اسکیمای SSO + IAM |
| `base_entity_runtime-schema.sql` | اسکیمای Base Entity |
| `flow_orchestrator-schema.sql` | اسکیمای Flow |
| `internship-schema.sql` | اسکیمای سرویس کارورزی |
| `../services/assessment/04-stays/database/schema.sql` | اسکیمای Stays (`stays_assessment`) — منبع حقیقت |
| `sandbox-fresh/` | seed فلوها / IAM / سازمان دمو (`npm run sandbox:seed`) |

## راه‌اندازی سریع

```bash
psql -h 127.0.0.1 -p 5432 -U postgres -f databases/00-create-databases.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d sso_runtime -f databases/sso_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d base_entity_runtime -f databases/base_entity_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d flow_orchestrator -f databases/flow_orchestrator-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d internship -f databases/internship-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d stays_assessment -f services/assessment/04-stays/database/schema.sql
```

یا همه با هم روی sandbox:

```bash
npm run sandbox:setup
```

**توجه:** پوشهٔ `databases/` برای پلتفرم فقط اسکیما دارد — بدون دادهٔ کاربر. فلوهای Stays در `sandbox-fresh/03`…`21` با `sandbox:seed` وارد `flow_orchestrator` می‌شوند.
