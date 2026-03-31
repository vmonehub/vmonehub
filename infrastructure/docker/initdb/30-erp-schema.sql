\connect erp_db

CREATE EXTENSION IF NOT EXISTS pgcrypto;
-- ERP schema is managed by Prisma migrations from backend/prisma/migrations.
-- Keep initdb minimal for fresh environments to avoid baseline conflicts (P3005).
