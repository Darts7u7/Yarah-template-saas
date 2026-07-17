# 06 — Pagos y facturación

Facturación con **Stripe** vía el plugin `@better-auth/stripe`. Se controla con la
palanca `payments` (ver doc 02). Puede facturar a la **organización** o al
**usuario** individual.

## Piezas

| Pieza | Ubicación | Qué hace |
|-------|-----------|----------|
| Plugin Stripe | `src/lib/auth.ts` → `stripe({...})` | endpoints `/api/auth/subscription/*` |
| Planes | [`src/lib/payments/plans.ts`](../src/lib/payments/plans.ts) | catálogo (`priceId` de Stripe, límites, precio) |
| Server actions | [`src/lib/payments/actions.ts`](../src/lib/payments/actions.ts) | `getActiveSubscription`, `updateExistingSubscription` |
| UI | `src/app/dashboard/billing/` | página, selector de plan, botones subscribe/cancel |
| Landing | `src/components/layout/sections/pricing.tsx` | sección de precios (estática) |

## La palanca `payments`

```ts
payments: { enabled: boolean, billingEntity: "user" | "organization" }
```

### `enabled` — cobro on/off

Cuando es `false`, se **oculta toda la UI de pago y se protegen las rutas**:
- item "Billing" del sidebar y del menú de usuario
- ruta `/dashboard/billing` → `redirect("/dashboard")`
- `PricingSection` de la landing
- links "Pricing" de navbar y footer

⚠️ **El plugin de Stripe se mantiene cargado** en `auth.ts` aunque `enabled` sea
`false`. Quitarlo rompería los tipos de `authClient.subscription.*` y `auth.api.*`.
Solo se oculta UI; el plugin sigue montado, inofensivo.

### `billingEntity` — a quién se factura

Controla el `customerType` que se envía a Stripe y la resolución del `referenceId`:

| `billingEntity` | `customerType` | `referenceId` | Autorización |
|-----------------|----------------|---------------|--------------|
| `"organization"` | `"organization"` | `session.activeOrganizationId` | `authorizeReference` (membership) |
| `"user"` | `"user"` | `session.user.id` | ninguna (uno gestiona lo suyo) |

## Cómo resuelve el plugin la referencia (mecánica interna)

El middleware del plugin (`referenceMiddleware`) decide antes de llamar a Stripe:

- **`customerType: "organization"`**: exige que `authorizeReference` esté definido;
  resuelve `referenceId = referenceId explícito || session.activeOrganizationId`; y
  **llama a `authorizeReference`** para autorizar.
- **`customerType: "user"`** (o ausente): `referenceId = user.id`. Si no se pasa un
  `referenceId` explícito distinto, **`authorizeReference` NO se llama** (un usuario
  siempre está autorizado sobre lo suyo).

⚠️ Implicación práctica: el `authorizeReference` (que valida membership de org)
**nunca interfiere** con el billing por usuario. Por eso las dos modalidades
conviven sin conflicto.

## `authorizeReference` (en `auth.ts`)

Obligatorio para billing por organización. Valida que quien opera sobre una org es
miembro, y con qué permiso:

```ts
authorizeReference: async ({ user, referenceId, action }) => {
    const [membership] = await db.select({ role: members.role })
        .from(members)
        .where(and(eq(members.organizationId, referenceId), eq(members.userId, user.id)))
        .limit(1)
    if (!membership) return false
    if (action === "list-subscription") return true          // cualquier miembro ve
    return membership.role === "owner" || membership.role === "admin"  // solo owner/admin gestiona
}
```

Regla: **cualquier miembro puede VER** la suscripción; **solo owner/admin puede
GESTIONARLA** (upgrade/cancel).

## Server actions (`actions.ts`)

- **`getActiveSubscription()`**: resuelve `referenceId` según `billingEntity`
  (org activa o `user.id`) y llama `auth.api.listActiveSubscriptions({ referenceId, customerType })`.
- **`updateExistingSubscription(subId, priceId)`**: llama a Stripe **directamente**
  (sin pasar por better-auth), así que **replica** la autorización a mano: en modo
  org, comprueba membership owner/admin; luego verifica que la suscripción
  pertenece al `referenceId` resuelto antes de actualizarla en Stripe.

## Planes (`plans.ts`)

Array de `Plan` con `id`, `name` (minúsculas — se usa como clave contra
`subscriptions.plan`), `priceId` (de Stripe), `limits`, `features`, `price`,
`trialDays`. El `trialDays` se aplica en `getCheckoutSessionParams` (en `auth.ts`)
solo si el usuario tiene `trialAllowed`.

## Botones cliente

`subscription-button.tsx` y `cancel-sub-button.tsx` (client components) llaman
`authClient.subscription.upgrade/cancel` pasando `customerType: billingEntity`
(el valor del config). No hardcodean el tipo.

## ⚠️ Testing sin Stripe real

En dev, `STRIPE_SECRET_KEY` suele ser un **placeholder** (`sk_test_placeh...`), así
que **no se puede completar un checkout real** — cualquier upgrade llega hasta la
llamada a Stripe y falla con `400 UNABLE_TO_CREATE_CUSTOMER`.

Para validar la lógica de billing **sin key real**, usa que el `referenceMiddleware`
corre ANTES de Stripe y discrimina por el código de error de
`POST /api/auth/subscription/upgrade`:

| Caso | Resultado | Prueba |
|------|-----------|--------|
| `customerType:"user"` | `400 UNABLE_TO_CREATE_CUSTOMER` | pasó el middleware, falló solo en Stripe |
| `customerType:"organization"` (org propia, owner) | `400 UNABLE_TO_CREATE_CUSTOMER` | `authorizeReference` aceptó |
| `customerType:"organization"` (org ajena) | `401 UNAUTHORIZED` | `authorizeReference` rechazó |

El POST necesita cookie de sesión + header `Origin: http://localhost:3000`.

Con una key de test real de Stripe + `STRIPE_WEBHOOK_SECRET`, el checkout completo
(pago → webhook → suscripción activa) sí funciona.
