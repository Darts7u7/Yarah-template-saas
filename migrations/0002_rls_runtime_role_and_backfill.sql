-- ============================================================
-- Multi-tenancy hardening (se ejecuta como el rol owner/postgres)
-- 1) Rol de runtime de minimo privilegio: la app conecta como app_user,
--    que ni es owner de las tablas ni tiene BYPASSRLS -> las policies RLS
--    aplican de verdad. El owner queda solo para migraciones.
--    (Password de DESARROLLO; en produccion crea el rol a mano con secreto.)
-- 2) FORCE ROW LEVEL SECURITY: drizzle-kit no lo genera; sin esto el owner
--    de la tabla ignora RLS silenciosamente.
-- 3) Backfill: workspace personal para usuarios pre-existentes (ids
--    deterministas derivados del user id para poder enlazar sin CTEs).
-- ============================================================
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
        CREATE ROLE app_user LOGIN PASSWORD 'app_user';
    END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO app_user;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_user;
--> statement-breakpoint
ALTER TABLE "projects" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
INSERT INTO "organizations" ("id", "name", "slug", "created_at")
SELECT
    'org_' || u."id",
    COALESCE(NULLIF(split_part(u."email", '@', 1), ''), u."name", 'Personal') || '''s Workspace',
    'ws-' || lower(u."id"),
    now()
FROM "users" u
WHERE NOT EXISTS (SELECT 1 FROM "members" m WHERE m."user_id" = u."id")
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "members" ("id", "organization_id", "user_id", "role", "created_at")
SELECT 'mem_' || u."id", 'org_' || u."id", u."id", 'owner', now()
FROM "users" u
WHERE NOT EXISTS (SELECT 1 FROM "members" m WHERE m."user_id" = u."id")
    AND EXISTS (SELECT 1 FROM "organizations" o WHERE o."id" = 'org_' || u."id");
--> statement-breakpoint
UPDATE "sessions" s
SET "active_organization_id" = m."organization_id"
FROM "members" m
WHERE m."user_id" = s."user_id" AND s."active_organization_id" IS NULL;
