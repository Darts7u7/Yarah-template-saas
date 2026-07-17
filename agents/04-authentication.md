# 04 — Autenticación

Auth con **better-auth** 1.6.23. Config server en [`src/lib/auth.ts`](../src/lib/auth.ts),
cliente browser en [`src/lib/auth-client.ts`](../src/lib/auth-client.ts), UI vía
`@daveyplate/better-auth-ui`.

## Piezas y rutas

| Pieza | Ubicación | Qué hace |
|-------|-----------|----------|
| Config server | `src/lib/auth.ts` | `betterAuth({...})` con adapter, providers, hooks, plugins |
| Handler HTTP | `src/app/api/auth/[...all]/route.ts` | expone `/api/auth/*` (sign-in, sign-up, session, etc.) |
| UI de auth | `src/app/auth/[pathname]/page.tsx` | páginas sign-in/sign-up/... renderizadas por better-auth-ui |
| Cliente | `src/lib/auth-client.ts` | `authClient` para el browser (`authClient.subscription.*`, etc.) |
| Protección | `src/proxy.ts` | redirect optimista a `/auth/sign-in` si no hay cookie de sesión |

## Cómo se obtiene la sesión (server)

En cualquier Server Component o server action:

```ts
import { auth } from "@/lib/auth"
import { headers } from "next/headers"

const session = await auth.api.getSession({ headers: await headers() })
// session.user.id
// session.session.activeOrganizationId   ← la organización activa (ver doc 05)
```

⚠️ **El proxy no autentica de verdad**, solo hace un redirect rápido mirando la
cookie. La comprobación real (¿hay sesión? ¿tiene permiso?) va **siempre** en el
Server Component / action con `getSession`.

## Configuración (`auth.ts`) — resumen

- **Adapter:** `drizzleAdapter(db, { provider: "pg", usePlural: true, schema })`.
  `usePlural` → las tablas son `users`, `sessions`, `organizations`, etc.
- **Email + password:** activado. `sendResetPassword` envía el correo vía Resend
  con una plantilla de better-auth-ui.
- **Social providers:** GitHub, Google, Twitter (activos solo si tienen
  `CLIENT_ID`/`CLIENT_SECRET` en el env; si faltan, better-auth emite un warning
  y ese botón no funciona).
- **Plugins:** `organization(...)` y `stripe(...)` (ver doc 05 y 06).

## Database hooks (⚠️ el punto delicado)

El multitenant depende de dos hooks en `auth.ts`:

```ts
databaseHooks: {
    user: {
        create: {
            after: async (user) => { await ensurePersonalOrganization(user.id) }
        }
    },
    session: {
        create: {
            before: async (session) => {
                const orgId = await ensurePersonalOrganization(session.userId)
                return { data: { ...session, activeOrganizationId: orgId } }
            }
        }
    }
}
```

Qué garantizan:
1. **Cada usuario tiene una organización personal** ("Su Workspace"), creada la
   primera vez que se registra o inicia sesión.
2. **Cada sesión arranca con una organización activa** (`activeOrganizationId`).
   Sin este hook, better-auth deja ese campo en `null` y el usuario entraría "sin
   tenant", rompiendo todo el acceso a datos.

⚠️ **Orden de ejecución en better-auth 1.6:** `session.create.before` corre
**ANTES** que `user.create.after`. Por eso `ensurePersonalOrganization` se llama
desde **ambos** hooks y es **idempotente** (si ya existe una org para el usuario,
la devuelve; no duplica). No asumas que la org existe "porque el usuario ya se creó".

### `ensurePersonalOrganization(userId)`

Helper en `auth.ts`. Idempotente:
1. Si el usuario ya es miembro de alguna org → devuelve esa org.
2. Si no → crea una org `"<nombre o email>'s Workspace"` con slug `ws-<userId>` y
   al usuario como `owner`, vía `auth.api.createOrganization`.

Se ejecuta como "system action" (sin headers → better-auth lo permite crear la org
en nombre del `userId`). Tipos de retorno explícitos para evitar una referencia
circular en la inferencia del tipo `auth`.

## Organizaciones (plugin `organization`)

- Tablas: `organizations`, `members`, `invitations` (ver doc 05).
- `sendInvitationEmail`: envía la invitación vía Resend con un link a
  `/auth/accept-invitation?invitationId=...` (better-auth-ui espera ese query param).
- La organización activa por sesión se cambia con `authClient.organization.setActive`,
  que valida membership internamente.

⚠️ **Toda la UI de organizaciones se oculta con `tenancy: single`** (ver doc 02),
pero el plugin y las tablas siguen activos: las orgs personales existen siempre.

## Flujos de email (Resend)

- **Reset de contraseña** y **invitaciones** usan `resend.emails.send(...)`.
- Resend v6 **no lanza** en error: devuelve `{ error }`. Si `RESEND_API_KEY` es un
  placeholder (dev), el email no sale pero la operación subyacente (la invitación,
  el token de reset) **ya se creó** y el link es utilizable. Útil para testear sin
  un Resend real.

## Cliente (browser)

`src/lib/auth-client.ts` exporta `authClient`. Se usa en client components para:
- `authClient.subscription.upgrade / cancel / list` (ver doc 06)
- `authClient.organization.setActive / ...`
- `<SignedIn>`, `<SignedOut>`, `<OrganizationSwitcher>`, etc. de better-auth-ui

## Gotchas de testing

- El endpoint `sign-up/email` **no acepta** el header `Origin` (devuelve 400 si se
  envía). En cambio, las mutaciones como `set-active` o `invite` **sí lo exigen**.
- Un `notFound()` / `redirect()` en un Server Component durante streaming puede
  devolver **HTTP 200** con la redirección en el payload RSC (el browser la ejecuta,
  `curl` no ve el `Location`). No te fíes solo del status con curl; mira la URL final
  en un navegador.
