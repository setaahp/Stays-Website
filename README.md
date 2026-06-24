# Integrated Systems — پلتفرم بوتکمپ

Monorepo پلتفرم **میکروسرویس + میکروفرانت** برای آموزش و توسعهٔ محصولات روی یک بستر مشترک (SSO، IAM، Gateway، Shell، Base Entity، Flow).

## شروع

```bash
npm install
npm run sandbox:setup   # اختیاری — محیط Docker روی پورت 5433
npm run dev:stack
```

Shell: **http://localhost:5173**

## مستندات

**[docs/README.md](docs/README.md)** — فهرست کامل:

1. [معرفی و مفاهیم](docs/01-introduction.md)
2. [ساختار پوشه‌ها](docs/02-project-structure.md)
3. [معماری](docs/03-architecture.md)
4. [سرویس‌ها](docs/04-services.md)
5. [فرانت و Shell](docs/05-frontends.md)
6. [دیتابیس](docs/06-databases.md)
7. [راه‌اندازی از صفر](docs/07-getting-started.md)
8. [راهنمای توسعه](docs/08-development.md)
9. [احراز هویت و IAM](docs/09-authentication-and-iam.md)
10. [پکیج‌های مشترک](docs/10-packages.md)
11. [عیب‌یابی](docs/11-troubleshooting.md)
12. [راه‌اندازی sandbox](docs/12-sandbox-fresh-setup.md)
13. [Stays — (Assessment)](docs/13-stays-assessment.md)

## پورت‌های مهم (Development)

| سرویس | پورت |
|--------|------|
| Shell | **5173** |
| Gateway | 4000 |
| Stays (MF) | **3024** (`/stays`) |
| Stays API | **4013** | http://localhost:4013/api/v1/stays (also via Gateway **4000**) |
| SSO API | 3002 |
| IAM API | 3003 |
| mf-login | 5176 |
| mf-iam | 5177 |

جدول کامل: [docs/05-frontends.md](docs/05-frontends.md)

## ساختار خلاصه

```
apps/              gateway, shell
services/general/  sso, iam, base-entity, flow-*
frontends/general/ mf-sso, mf-iam, mf-base-entity, mf-workflow-studio, mf-flow-monitor
packages/          shared-ui, http-redis-cache, ...
databases/         اسکیمای PostgreSQL
docs/              مستندات
```
