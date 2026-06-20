-- پلتفرم بوتکمپ — ایجاد دیتابیس‌ها (PostgreSQL 16+)
-- اجرا: psql -h 127.0.0.1 -p 5432 -U postgres -f databases/00-create-databases.sql

CREATE DATABASE sso_runtime;
CREATE DATABASE base_entity_runtime;
CREATE DATABASE flow_orchestrator;
CREATE DATABASE internship;
