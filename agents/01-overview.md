# 01 — Visión general y arquitectura

## Qué es

Un **starter de SaaS multitenant**: una base lista para producción sobre la que
construir un producto SaaS. Incluye autenticación, organizaciones/equipos,
facturación con Stripe, subida de archivos, una landing pública y un dashboard
interno. Todo el "qué está activo" se decide desde un config central.

## Stack tecnológico (versiones reales del repo)

| Capa | Tecnología | Versión | Notas |
|------|-----------|---------|-------|
| Framework | Next.js | **16.2.10** | App Router. El middleware es `src/proxy.ts` (Next 16), runtime Node |
| UI runtime | React | 19.2 | Server Components por defecto |
| Auth | better-auth | 1.6.23 | + `@better-auth/stripe` 1.6.23, `@daveyplate/better-auth-ui` 3.4.0 |
| ORM | Drizzle ORM | 0.45.2 | + `drizzle-kit` 0.31.10 para migraciones |
| Base de datos | PostgreSQL | 17 | Driver `pg` (node-postgres) 8.22. Usa **Row-Level Security** |
| Pagos | Stripe SDK | 22.3.2 | Vía el plugin de better-auth |
| Email | Resend | 6.17 | Emails transaccionales (reset, invitaciones) |
| Uploads | UploadThing | 7.7 | Avatares |
| Estilos | Tailwind CSS | 4.3 | + shadcn/ui (Radix), Remix Icon, Lucide |
| Validación | Zod | 4.4 | |
| Lint/format | Biome | 2.5.4 | 4 espacios, **sin `;`**, imports sin usar = error |
| Lenguaje | TypeScript | 6.0 | |

⚠️ **TypeScript está pineado a 6.x**: la resolución de tipos de Next 16.2 lo exige.
No lo subas sin verificar.

## Estructura de carpetas

```
src/
├── app/                          # App Router (rutas)
│   ├── (marketing)/              # Landing pública (home en "/") — route group
│   ├── api/
│   │   ├── auth/[...all]/         # Handler de better-auth (todas las rutas /api/auth/*)
│   │   └── uploadthing/          # Endpoint de subida de archivos
│   ├── auth/[pathname]/          # UI de auth (sign-in, sign-up, etc.) vía better-auth-ui
│   ├── dashboard/                # App interna (protegida por sesión)
│   │   ├── analytics/            #   páginas del dashboard
│   │   ├── api/
│   │   ├── billing/              #   facturación (Stripe) — ver doc 06
│   │   ├── integrations/
│   │   ├── organization/[view]/  #   settings/members de la org — ver doc 05
│   │   ├── projects/             #   ejemplo de recurso por-tenant (CRUD con RLS)
│   │   └── settings/             #   cuenta, seguridad, workspaces
│   ├── layout.tsx                # Root layout (providers + analytics script)
│   └── manifest.ts               # Manifest PWA (usa site.name)
├── components/
│   ├── icons/
│   ├── layout/                   # navbar, footer, sidebar, secciones de la landing
│   │   └── sections/             #   hero, pricing, features, faq, etc.
│   └── ui/                       # primitivas shadcn/ui
├── config/
│   ├── site.ts                   # Identidad/branding (nombre, logo, links) — ver doc 03
│   └── features.ts               # Palancas de comportamiento — ver doc 02
├── database/
│   ├── schema.ts                 # Esquema Drizzle (tablas + RLS policies)
│   └── db.ts                     # Cliente de base de datos (pool pg)
├── lib/
│   ├── auth.ts                   # Config server de better-auth — ver doc 04
│   ├── auth-client.ts            # Cliente de better-auth (browser)
│   ├── tenant.ts                 # Helpers de contexto de organización — ver doc 05
│   ├── payments/
│   │   ├── actions.ts            #   server actions de suscripción
│   │   └── plans.ts              #   catálogo de planes (priceIds de Stripe)
│   ├── projects/actions.ts       # server actions de projects (patrón por-tenant)
│   ├── uploadthing.ts
│   └── utils.ts
├── styles/
└── proxy.ts                      # "Middleware" de Next 16: routing + surfaces + sesión

migrations/                       # SQL generado por drizzle-kit (fuera de src/)
├── 0000_left_guardsmen.sql       #   esquema base
├── 0001_soft_luckman.sql         #   organizaciones/multitenant
└── 0002_rls_runtime_role_and_backfill.sql  # rol app_user + FORCE RLS + backfill
```

## Flujo de una request (mental model)

```
Request
  │
  ▼
src/proxy.ts  ──►  Aplica las "surfaces" (marketing/app on/off) y una protección
  │                optimista de sesión (redirige a /auth/sign-in si no hay cookie).
  │                Ver doc 02.
  ▼
React Server Component (page.tsx)
  │   • auth.api.getSession({ headers }) → sesión + activeOrganizationId
  │   • Comprueba permisos de verdad aquí (el proxy es solo un atajo)
  ▼
Acceso a datos
  │   • Recursos por-tenant → withOrg(orgId, tx => ...) fija el contexto RLS
  │   • PostgreSQL aplica las policies (fail-closed sin contexto). Ver doc 05.
  ▼
Respuesta (HTML/RSC)
```

Puntos clave del modelo:

- **La sesión lleva la organización activa** (`session.activeOrganizationId`). Se
  asigna en un hook al crear la sesión. Ver doc 04.
- **El proxy no es seguridad**, es UX (redirect rápido). La autorización real vive
  en los Server Components y en las policies de RLS.
- **La UI se adapta al config**: componentes como el sidebar o la navbar leen
  `features.ts` para mostrar/ocultar secciones (billing, organizaciones, etc.).

## Comandos esenciales

```bash
pnpm dev           # desarrollo (normalmente vía Docker, ver doc 08)
pnpm build         # build de producción
pnpm start         # servir el build
pnpm lint          # biome check
pnpm check-types   # tsc --noEmit
```

El flujo de desarrollo real es con Docker Compose (incluye Postgres + migraciones
automáticas). Ver [doc 08](./08-docker-and-dev.md).
