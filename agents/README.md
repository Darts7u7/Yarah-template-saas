# Documentación para agentes — YarahProyect

Esta carpeta documenta el proyecto **para agentes de IA** (y para humanos nuevos).
El objetivo: que puedas entender la arquitectura, las convenciones y los flujos
críticos **sin tener que leer todo el código** primero.

> Es un SaaS starter **multitenant** construido con Next.js 16 (App Router),
> better-auth, Drizzle + PostgreSQL con Row-Level Security, y Stripe. Todo el
> comportamiento del producto se controla desde un config central
> (`src/config/`), sin tocar código.

## Por dónde empezar

Lee en este orden según lo que necesites:

| # | Documento | Cuándo leerlo |
|---|-----------|---------------|
| 01 | [Visión general y arquitectura](./01-overview.md) | Siempre primero: stack, estructura de carpetas, flujo de una request |
| 02 | [Sistema de configuración](./02-configuration.md) | Para activar/desactivar features (pagos, tenancy, landing/app) |
| 03 | [Rebranding / rename](./03-rebranding.md) | Para cambiar el nombre de la app o la marca |
| 04 | [Autenticación](./04-authentication.md) | Login, registro, sesiones, better-auth, hooks |
| 05 | [Multitenancy y aislamiento (RLS)](./05-multitenancy.md) | Organizaciones, aislamiento de datos, cómo añadir tablas por-tenant |
| 06 | [Pagos y facturación](./06-payments.md) | Stripe, suscripciones, billing por usuario u organización |
| 07 | [Variables de entorno](./07-environment.md) | Qué env vars hay, cuáles son obligatorias |
| 08 | [Docker y desarrollo](./08-docker-and-dev.md) | Levantar el proyecto, migraciones, build de producción |

## Reglas rápidas (léelas antes de tocar nada)

1. **El comportamiento se configura, no se hardcodea.** Antes de añadir un `if`,
   mira si ya existe (o debería existir) una palanca en `src/config/features.ts`.
2. **Todo dato de negocio va scopeado a una organización.** Nunca consultes
   tablas de tenant sin pasar por el contexto de org (ver doc 05). El aislamiento
   final lo garantiza PostgreSQL con RLS, pero la app **también** debe filtrar.
3. **Dos roles de base de datos.** El runtime usa `app_user` (sin privilegios,
   RLS aplica). Las migraciones usan el owner (`postgres`). No los mezcles.
4. **Estilo de código:** Biome, 4 espacios, **sin punto y coma**, imports sin usar
   = error. Corre `pnpm lint` y `pnpm check-types` antes de dar algo por hecho.
5. **Next 16:** el middleware se llama `src/proxy.ts` (no `middleware.ts`) y corre
   en runtime Node.

## Convenciones de esta documentación

- Los bloques con ⚠️ marcan **gotchas** (cosas que sorprenden y rompen).
- Las rutas de archivo son relativas a la raíz del repo y clicables.
- Los ejemplos de código reflejan el código real; si divergen, **el código manda**
  — avísalo y corrige esta doc.
