# 07 — Variables de entorno

La plantilla está en [`.env.example`](../.env.example). Copia a `.env` y rellena.
En Docker, algunas se definen directamente en `docker-compose.yml` (las de BD) y el
resto se cargan desde `.env` vía `env_file`.

## Tabla de variables

| Variable | ¿Obligatoria? | Quién la usa | Para qué |
|----------|---------------|--------------|----------|
| `BETTER_AUTH_SECRET` | **Sí** | better-auth (interno) | firma/cifra sesiones y tokens. Genera uno aleatorio y fuerte |
| `BETTER_AUTH_URL` | **Sí** | better-auth (interno) | base URL para callbacks/redirects de auth |
| `NEXT_PUBLIC_APP_URL` | **Sí** | código (`site.ts`) | URL pública del sitio (`site.url`, OG images, links de invitación) |
| `DATABASE_URL` | **Sí** | app runtime (`db.ts`) | conexión de la app. **Debe ser el rol `app_user`** (sin BYPASSRLS) |
| `MIGRATE_DATABASE_URL` | Recom. | drizzle-kit | conexión de migraciones como owner (`postgres`). Si falta, cae a `DATABASE_URL` |
| `STRIPE_SECRET_KEY` | Para pagos | plugin Stripe | key secreta de Stripe. En dev suele ser placeholder (ver doc 06) |
| `STRIPE_WEBHOOK_SECRET` | Para pagos | plugin Stripe | verifica los webhooks de Stripe |
| `RESEND_API_KEY` | Para emails | Resend | envío de reset password / invitaciones |
| `MAIL_FROM` | Para emails | código (`auth.ts`) | remitente de los emails transaccionales |
| `UPLOADTHING_TOKEN` | Para uploads | UploadThing (interno) | subida de avatares |
| `GITHUB_CLIENT_ID` / `_SECRET` | Opcional | código (`auth.ts`) | login con GitHub |
| `GOOGLE_CLIENT_ID` / `_SECRET` | Opcional | código (`auth.ts`) | login con Google |
| `TWITTER_CLIENT_ID` / `_SECRET` | Opcional | código (`auth.ts`) | login con Twitter |
| `NODE_ENV` | Auto | Next / código | `production` desactiva algunos warnings de dev |

⚠️ **`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` y `UPLOADTHING_TOKEN` no aparecen en un
`grep process.env` del código** porque las leen sus librerías internamente. Siguen
siendo necesarias — no asumas que sobran porque no estén referenciadas en `src/`.

⚠️ **Discrepancia conocida:** `.env.example` documenta `BETTER_AUTH_URL`, pero el
código usa `NEXT_PUBLIC_APP_URL` para `site.url`. En la práctica **ambas deben
apuntar a la misma base URL** (`http://localhost:3000` en dev). Configura las dos.

## Los dos connection strings (⚠️ no los confundas)

El multitenant con RLS depende de correr la app con un rol de mínimo privilegio:

```bash
# Runtime: rol app_user (SIN BYPASSRLS) → las policies RLS aplican de verdad
DATABASE_URL="postgresql://app_user:...@host:5432/<db>"

# Migraciones: rol owner (postgres) → puede crear tablas, roles, policies
MIGRATE_DATABASE_URL="postgresql://postgres:...@host:5432/<db>"
```

- La app **nunca** debe usar el rol `postgres` en runtime (bypasearía RLS).
- El rol `app_user` lo crea la migración `0002`. Ver doc 05.
- En Docker, dentro de la red el host de la BD es `db` (nombre del servicio); desde
  el host de tu máquina es `localhost`. Por eso `docker-compose.yml` usa `@db:...`
  y el `.env` local usa `@localhost:...`.

## Notas por entorno

- **Docker (dev):** `DATABASE_URL` y `MIGRATE_DATABASE_URL` se definen en
  `docker-compose.yml` (apuntando a `@db`). El resto sale de `.env`.
- **Local sin Docker:** rellena todo en `.env` apuntando a `@localhost`.
- **Producción:** usa secretos reales; `BETTER_AUTH_SECRET` fuerte y único;
  `NEXT_PUBLIC_APP_URL`/`BETTER_AUTH_URL` con el dominio real; una key de Stripe
  real si quieres cobrar.

## Placeholders y su efecto

Con keys placeholder (típico en dev), las features degradan sin romper el arranque:
- **Stripe placeholder** → el checkout falla en la llamada a Stripe (ver doc 06).
- **Resend placeholder** → el email no sale, pero la invitación/token **sí se crea**
  y el link es usable (Resend v6 no lanza, devuelve `{ error }`).
- **OAuth sin credenciales** → better-auth emite un warning y ese botón no funciona.
