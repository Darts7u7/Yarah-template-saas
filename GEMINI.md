# GEMINI.md

Gemini CLI usa este archivo (no lee `AGENTS.md` automáticamente). La **fuente de
verdad** del repo es **[`AGENTS.md`](./AGENTS.md)** + la carpeta
**[`agents/`](./agents/README.md)** (documentación detallada por tema).

Lee `AGENTS.md` para las reglas y comandos, y entra en `agents/` para el detalle.

## Reglas mínimas (el detalle está en AGENTS.md)

- Configura desde `src/config/features.ts`, no hardcodees comportamiento.
- Datos de negocio siempre scopeados a la organización (`withOrg` + filtro por
  `organizationId`); RLS es la red de seguridad.
- Runtime = rol `app_user`; migraciones = `postgres`. No los mezcles.
- Biome: 4 espacios, sin punto y coma, imports sin usar = error.
- Verifica con `pnpm check-types && pnpm lint` antes de cerrar cualquier cambio.
- Next 16: el middleware es `src/proxy.ts` (no `middleware.ts`).
