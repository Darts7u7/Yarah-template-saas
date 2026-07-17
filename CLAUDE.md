# CLAUDE.md

La fuente de verdad de este repo para agentes es **[`AGENTS.md`](./AGENTS.md)**
(estándar universal) + la carpeta **[`agents/`](./agents/README.md)** (documentación
detallada por tema).

**Claude Code:** lee `AGENTS.md` para las reglas críticas y los comandos, y entra en
`agents/` para el detalle del tema que toques (configuración, rebranding, auth,
multitenancy/RLS, pagos, env, docker).

## Reglas mínimas (el detalle está en AGENTS.md)

- Configura desde `src/config/features.ts`, no hardcodees comportamiento.
- Datos de negocio siempre scopeados a la organización (`withOrg` + filtro por
  `organizationId`); RLS es la red de seguridad.
- Runtime = rol `app_user`; migraciones = `postgres`. No los mezcles.
- Biome: 4 espacios, sin punto y coma, imports sin usar = error.
- Verifica con `pnpm check-types && pnpm lint` antes de cerrar cualquier cambio.

> Mantén este archivo como un **puntero corto**. No dupliques reglas: si cambia
> algo, actualiza `AGENTS.md` y `agents/`, no copies el contenido aquí.
