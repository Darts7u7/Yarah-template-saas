# 03 — Rebranding / rename

Cómo cambiar el nombre y la marca de la app. La mayoría de la UI lee el nombre
desde un solo sitio; el resto son hardcodes puntuales y la infra de Docker.

## Regla de oro

**El ~90% de la UI se rebrandea cambiando UNA línea:** `name` en
[`src/config/site.ts`](../src/config/site.ts). Todo lo que renderiza `site.name`
(navbar, sidebar, footer, `<title>`, OpenGraph/Twitter, manifest PWA, plantillas
de email) cambia solo. El trabajo manual son los pocos sitios **hardcodeados**.

## Paso 1 — Fuente de verdad (dinámico)

`src/config/site.ts`:

```ts
export const site = {
    name: "YarahProyect",          // ← cámbialo aquí
    description: "...",
    url: site_url,                 // desde NEXT_PUBLIC_APP_URL
    ogImage: `${site_url}/og.jpg`,
    logo: "/logo.svg",
    mailSupport: "hello@domain.com",
    mailFrom: process.env.MAIL_FROM || "noreply@domain.com",
    links: { twitter: "...", github: "...", linkedin: "..." }
} as const
```

Cambiar `name` propaga a: navbar, sidebar, footer (`© {site.name}`), metadata de
la landing, `manifest.ts` (PWA) y los emails de `auth.ts` (`siteName: site.name`).

## Paso 2 — Hardcodes que hay que tocar a mano

El nombre aparece "a pelo" (no vía `site.name`) en estos sitios:

| Archivo | Qué | Nota |
|---------|-----|------|
| [`src/components/layout/sections/hero.tsx`](../src/components/layout/sections/hero.tsx) | El `<h1>` grande de la landing | **El único texto de marca hardcodeado en la UI** |
| [`package.json`](../package.json) | `"name"` | usa minúsculas y sin espacios (convención npm) |
| [`src/components/layout/sections/footer.tsx`](../src/components/layout/sections/footer.tsx) | `utm_source=...` del link de atribución | opcional |
| [`README.md`](../README.md) | título, alt del logo, `cd <carpeta>`, `utm_campaign` | docs |

**Cómo encontrarlos todos** (sustituye `indiesaas` por el nombre viejo real):

```bash
grep -rin --exclude-dir={node_modules,.next,.git} \
  --exclude="pnpm-lock.yaml" --exclude="package-lock.json" \
  -E "indie[ -]?saas" .
```

⚠️ **Convención de mayúsculas:** usa el nombre tal cual (ej. `YarahProyect`) en
sitios visibles (`site.ts`, `hero.tsx`), pero **minúsculas** en identificadores
(`package.json`, Docker, base de datos): `yarahproyect`.

## Paso 3 — Infraestructura Docker (opcional pero recomendado)

Si quieres que el nombre sea coherente también en Docker/BD, renombra
[`docker-compose.yml`](../docker-compose.yml) y las connection strings del `.env`.
**Todos** los `indiesaas` de `docker-compose.yml` pasan a `yarahproyect`:
project name, `container_name` (x2), `POSTGRES_DB`, healthcheck, `DATABASE_URL`,
`MIGRATE_DATABASE_URL`, y los 3 volúmenes.

En `.env` solo cambia el nombre de la BD al final de las dos URLs:
`.../localhost:5432/<db>`.

⚠️ **Renombrar la BD y los volúmenes crea un entorno LIMPIO.** La BD nueva arranca
vacía (se pierden los datos de dev; las migraciones se re-aplican al arrancar).
Los volúmenes viejos quedan como respaldo hasta que los borres. Si quieres
**conservar** los datos, NO renombres `POSTGRES_DB` ni los volúmenes: renombra solo
el project name y los `container_name` (cosmético).

### Secuencia de "bajar y subir" (orden importa)

```bash
# 1. Baja el stack viejo ANTES de editar el compose (para que encuentre los
#    contenedores por su nombre viejo). Sin -v conserva los volúmenes viejos.
docker compose down

# 2. Edita docker-compose.yml y .env (rename)

# 3. Levanta el stack nuevo. --build reconstruye la imagen con el package.json
#    renombrado; el volumen node_modules se re-siembra desde la imagen.
docker compose up -d --build
```

⚠️ Si editas el compose **antes** de bajar, `docker compose down` usará el nombre
nuevo y no encontrará los contenedores viejos (seguirán ocupando los puertos
3000/5432). En ese caso, párralos por nombre: `docker stop <viejo>-app <viejo>-db`.

⚠️ `docker compose down -v` (borrar volúmenes) puede estar **bloqueado** por
políticas de permisos por ser destructivo. Si necesitas limpiar volúmenes viejos,
hazlo explícitamente y con confirmación del usuario:
`docker volume rm <proyecto>_<proyecto>_pgdata ...` (el nombre lleva doble prefijo
del project name, verifícalo con `docker volume ls`).

## Paso 4 — Verificación

```bash
curl -s http://localhost:3000/ | grep -c "YarahProyect"   # nombre en la landing
grep -rin -E "indie[ -]?saas" src/                        # residuos en el código
pnpm check-types && pnpm lint                              # nada roto
```

Y un smoke funcional: un signup nuevo debe crear la organización personal (prueba
que la BD nueva migró bien). Ver doc 04/05.

## Lo que NO se puede automatizar (avísale al usuario)

- **Logo visual** (`public/logo.svg`, `public/logo.png`): son imágenes de la marca
  anterior. Hay que reemplazarlas por las nuevas; un agente no puede diseñarlas.
- **Handles sociales** (`site.ts` → `links.twitter/github/linkedin`) y el **clone
  URL** del README: apuntan al dueño original. Cámbialos solo si tienes los nuevos
  (si no, dejarlos evita links rotos a perfiles inexistentes).
- **Analytics** (`src/app/layout.tsx` → `<Script src="/seline.js" data-token=...>`):
  el token está atado a la cuenta del dueño original.
- **Assets faltantes**: `public/og.jpg` y `public/favicon.ico` no existen aunque se
  referencian; conviene crearlos en un rebrand serio.

## Checklist de rebranding

- [ ] `site.ts` → `name`
- [ ] `hero.tsx` → `<h1>`
- [ ] `package.json` → `name` (minúsculas)
- [ ] `footer.tsx` + `README.md` → utm/título/cd
- [ ] `grep` sin residuos inesperados (solo quedan handles/atribución intencionales)
- [ ] Docker: compose + `.env` renombrados, `down` → `up -d --build`
- [ ] `pnpm check-types && pnpm lint` limpios
- [ ] Smoke: la landing muestra el nombre nuevo; signup crea org personal
- [ ] Avisar al usuario: logo, handles, analytics, og/favicon (manuales)
