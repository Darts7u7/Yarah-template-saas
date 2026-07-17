# AGENTS.md — YarahProyect

> SaaS starter **multitenant**: Next.js 16 (App Router) + better-auth +
> Drizzle/PostgreSQL con Row-Level Security + Stripe. El comportamiento del
> producto se **configura** desde `src/config/`, no se hardcodea.

Este archivo es el resumen que los agentes leen al empezar. La documentación
**detallada por tema** está en **[`agents/`](./agents/README.md)** — consúltala
antes de trabajar en algo que no sea trivial.

## Setup y comandos

El desarrollo va sobre **Docker Compose** (Postgres + app + migraciones automáticas):

```bash
docker compose up -d           # levanta todo (migra + next dev en :3000)
docker compose up -d --build   # tras cambiar package.json (deps)
docker compose logs -f app     # logs (migraciones, errores, dev server)
docker compose restart app     # reinicia tras cambiar config / server components
```

**Verificación — córrela SIEMPRE antes de dar algo por terminado:**

```bash
pnpm check-types   # tsc --noEmit  (TS pineado a 6.x por Next 16.2)
pnpm lint          # biome check
```

Build de producción y tests de aislamiento multitenant: ver `agents/08` y `agents/05`.

## Reglas críticas (no las rompas)

1. **Configura, no hardcodees.** Antes de meter un `if`, mira si corresponde una
   palanca en `src/config/features.ts` (surfaces, tenancy, payments). Ver `agents/02`.
2. **Todo dato de negocio va scopeado a una organización.** Accede vía
   `withOrg(orgId, tx => ...)` **y** filtra explícito por `organizationId`. RLS es la
   red de seguridad, no la única defensa. Ver `agents/05`.
3. **Dos roles de base de datos:** runtime = `app_user` (sin BYPASSRLS, RLS aplica);
   migraciones = `postgres` (owner). Nunca corras la app como `postgres`.
4. **Estilo de código:** Biome — 4 espacios, **sin punto y coma**, imports sin usar
   = error.
5. **Next 16:** el "middleware" es `src/proxy.ts` (no `middleware.ts`), runtime Node.
6. **Al añadir tablas con RLS:** drizzle-kit **no** genera `FORCE ROW LEVEL SECURITY`
   ni los `GRANT` de `app_user` — añádelos a mano copiando `migrations/0002_*.sql`.

## Estructura (resumen)

```
src/
  app/            App Router: (marketing)/ landing · dashboard/ app · auth/ · api/
  config/         site.ts (branding) · features.ts (palancas de comportamiento)
  database/       schema.ts (tablas + RLS policies) · db.ts
  lib/            auth.ts · tenant.ts (withOrg) · payments/ · projects/
  proxy.ts        routing + surfaces + protección de sesión (Next 16 middleware)
migrations/       SQL de drizzle-kit (0002 crea app_user + FORCE RLS)
```

## Documentación detallada (`agents/`)

| Doc | Tema |
|-----|------|
| [01-overview](./agents/01-overview.md) | Stack, estructura, flujo de una request |
| [02-configuration](./agents/02-configuration.md) | Palancas de `features.ts`, cómo añadir una |
| [03-rebranding](./agents/03-rebranding.md) | Playbook de rename / cambio de marca |
| [04-authentication](./agents/04-authentication.md) | better-auth, hooks, sesiones |
| [05-multitenancy](./agents/05-multitenancy.md) | RLS, roles, `withOrg`, aislamiento |
| [06-payments](./agents/06-payments.md) | Stripe, billing user/org |
| [07-environment](./agents/07-environment.md) | Variables de entorno |
| [08-docker-and-dev](./agents/08-docker-and-dev.md) | Docker, migraciones, build de prod |

---

Este es el archivo canónico (lo leen Claude Code, Codex, Cursor, Copilot, etc.).
Para Claude Code existe un `CLAUDE.md` que apunta aquí. **No dupliques reglas** en
otros archivos: cambia esto y `agents/`, y que el resto apunte aquí.
