# GitHub Copilot — instrucciones del proyecto

La **fuente de verdad** de este repo es **[`AGENTS.md`](../AGENTS.md)** + la carpeta
**[`agents/`](../agents/README.md)** (documentación detallada por tema). Léelas para
el contexto completo; abajo van solo las reglas críticas.

## Reglas críticas

- **Configura, no hardcodees:** el comportamiento (pagos, tenancy, landing/app) va en
  `src/config/features.ts`. Ver `agents/02`.
- **Datos scopeados a la organización:** accede con `withOrg(orgId, ...)` + filtro
  explícito por `organizationId`. RLS es la red de seguridad. Ver `agents/05`.
- **Dos roles de BD:** runtime = `app_user` (RLS aplica), migraciones = `postgres`.
- **Estilo:** Biome — 4 espacios, sin punto y coma, imports sin usar = error.
- **Next 16:** el middleware es `src/proxy.ts`, runtime Node.
- **Verifica** con `pnpm check-types && pnpm lint` antes de cerrar un cambio.
