# دیتابیس‌های پلتفرم

مستند کامل: **[docs/06-databases.md](../docs/06-databases.md)**

## فایل‌ها

| فایل | توضیح |
|------|--------|
| `00-create-databases.sql` | ایجاد `sso_runtime`, `base_entity_runtime`, `flow_orchestrator`, `internship` |
| `sso_runtime-schema.sql` | اسکیمای SSO + IAM |
| `base_entity_runtime-schema.sql` | اسکیمای Base Entity |
| `flow_orchestrator-schema.sql` | اسکیمای Flow |
| `internship-schema.sql` | اسکیمای سرویس کارورزی |

## راه‌اندازی سریع

```bash
psql -h 127.0.0.1 -p 5432 -U postgres -f databases/00-create-databases.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d sso_runtime -f databases/sso_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d base_entity_runtime -f databases/base_entity_runtime-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d flow_orchestrator -f databases/flow_orchestrator-schema.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d internship -f databases/internship-schema.sql
```

**توجه:** این پوشه فقط اسکیما دارد — بدون دادهٔ کاربر.
