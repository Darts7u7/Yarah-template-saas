# 08 — Docker y desarrollo

El desarrollo va sobre **Docker Compose**: levanta PostgreSQL + la app, corre las
migraciones automáticamente y sirve `next dev` con hot-reload.

## Servicios (`docker-compose.yml`)

| Servicio | Imagen | Puerto | Notas |
|----------|--------|--------|-------|
| `db` | `postgres:17-alpine` | 5432 | healthcheck con `pg_isready`; datos en volumen `*_pgdata` |
| `app` | build `Dockerfile.dev` (node:22-slim) | 3000 | depende de `db` healthy; monta el código del host |

El comando del contenedor `app` es:

```sh
pnpm drizzle-kit migrate && pnpm dev
```

→ **las migraciones se aplican solas** al arrancar, y luego levanta el dev server.

### Volúmenes

| Volumen | Contenido | Al recrearse |
|---------|-----------|--------------|
| `*_pgdata` | datos de PostgreSQL | BD vacía → migraciones re-aplican |
| `*_node_modules` | dependencias Linux del contenedor | se **re-siembra desde la imagen** (que ya hizo `pnpm install`) |
| `*_next` | caché de build `.next` | se regenera |

⚠️ El nombre real de los volúmenes lleva **doble prefijo** del project name
(ej. `yarahproyect_yarahproyect_pgdata`). Compruébalo con `docker volume ls`.

### Dependencias

`Dockerfile.dev` hace `pnpm install --frozen-lockfile` en el build. El volumen
`node_modules` se siembra desde la imagen la primera vez. Por eso:
- **Cambiaste `package.json` (deps)** → reconstruye la imagen:
  `docker compose up -d --build` (o `docker compose build app`).
- Renombrar/crear el volumen `node_modules` vacío es seguro: se re-siembra de la
  imagen.

## Comandos comunes

```bash
# Levantar todo (primera vez o tras cambios de compose)
docker compose up -d

# Levantar reconstruyendo la imagen (tras cambiar package.json)
docker compose up -d --build

# Ver logs del app (migraciones, errores, dev server)
docker compose logs -f app

# Reiniciar solo el app (ver gotcha de hot-reload abajo)
docker compose restart app

# Bajar (conserva volúmenes)
docker compose down

# Bajar y BORRAR volúmenes (⚠️ destructivo: pierde la BD). Puede estar
# bloqueado por políticas de permisos.
docker compose down -v

# Estado
docker compose ps
```

## Migraciones (Drizzle)

Config en [`drizzle.config.ts`](../drizzle.config.ts): esquema en
`src/database/schema.ts`, SQL de salida en `./migrations/`, conexión
`MIGRATE_DATABASE_URL` (owner).

```bash
# Generar una migración tras cambiar schema.ts
docker compose exec app pnpm drizzle-kit generate

# Aplicar migraciones (también ocurre solo al arrancar el contenedor)
docker compose exec app pnpm drizzle-kit migrate
```

⚠️ **drizzle-kit NO genera `FORCE ROW LEVEL SECURITY` ni los `GRANT` de `app_user`.**
Al añadir tablas con RLS, edita la migración generada a mano copiando el patrón de
`0002_rls_runtime_role_and_backfill.sql`. Ver doc 05.

### Acceso directo a la BD

```bash
# Como owner (postgres) — bypasea RLS, útil para setup/inspección
docker compose exec db sh -c 'PGPASSWORD=$POSTGRES_PASSWORD psql -U postgres -d <db>'

# Como app_user — RLS aplica (para tests de aislamiento, ver doc 05)
APP_PASS=$(docker compose exec app printenv DATABASE_URL | sed -E 's|.*app_user:([^@]+)@.*|\1|')
docker compose exec -e PGPASSWORD="$APP_PASS" db psql -U app_user -h localhost -d <db>
```

## Build de producción (verificación)

`.next` es un volumen compartido con el dev server, así que un build colisiona con
él. Para verificar el build sin romper el dev:

```bash
docker compose stop app                              # libera .next
docker compose run --rm --no-deps app sh -c "pnpm build"   # build en efímero
docker compose run --rm --no-deps app sh -c "rm -rf /app/.next/*"  # limpia artefacto
docker compose up -d app                             # reinicia dev limpio
```

Un build sano genera todas las páginas sin errores de tipos/compilación.

## Gotchas de desarrollo

- ⚠️ **Hot-reload poco fiable para Server Components con `generateStaticParams`.**
  Tras cambiar un config que afecta esas rutas (ej. `features.ts`, la ruta
  `organization/[view]`), a veces hay que `docker compose restart app` para que
  recompile. Un cambio de config no siempre se refleja en caliente.
- ⚠️ **Cambios en `features.ts`/`site.ts`** los leen módulos que pueden estar
  cacheados; si no ves el cambio, reinicia el `app`.
- `WATCHPACK_POLLING="true"` está activado en el compose para que el file-watching
  funcione dentro de Docker (necesario en macOS con volúmenes montados).
- Al **verificar rutas con `curl`**: un Server Component con `redirect()` puede
  responder 200 con la redirección en el payload RSC (curl no ve el `Location`).
  Para UI client-rendered (switcher de org, formularios de better-auth-ui) usa un
  navegador real, no `curl` — no están en el HTML inicial.
- Tras recrear la BD (rename, `down -v`), **las sesiones viejas del navegador dejan
  de servir** (los usuarios ya no existen): hay que registrarse de nuevo.
