# 02 — Sistema de configuración

Hay **dos** archivos de config, con responsabilidades distintas:

| Archivo | Responsabilidad | Ejemplo |
|---------|-----------------|---------|
| [`src/config/site.ts`](../src/config/site.ts) | **Identidad / branding**: quién es la app | nombre, logo, descripción, emails, links sociales |
| [`src/config/features.ts`](../src/config/features.ts) | **Comportamiento**: qué está activo | pagos on/off, single/multi tenant, landing/app |

Para el **rename/rebranding** (tocar `site.ts` + hardcodes) ver [doc 03](./03-rebranding.md).
Este documento cubre `features.ts`.

## `features.ts` — las palancas

```ts
export const features: FeaturesConfig = {
    surfaces: { marketing: true, app: true },
    tenancy:  { mode: "multi" },
    payments: { enabled: true, billingEntity: "organization" }
}
```

⚠️ **Patrón de tipado importante.** Se usa anotación de tipo directa
(`export const features: FeaturesConfig = {...}`), **no** `as const satisfies`.
Con `as const`, TypeScript congela `mode` al literal `"multi"` y luego marca
comparaciones como `mode === "single"` como error TS2367 ("no overlap") y como
código inalcanzable. Con la anotación directa, los campos toman el **tipo unión**
(`"single" | "multi"`) y las comparaciones compilan. Si añades una palanca y ves
TS2367, esta es la causa.

### Palanca 1: `surfaces` — qué mitades del producto existen

```ts
surfaces: { marketing: boolean, app: boolean }
```

- `marketing`: la landing pública (route group `(marketing)`, home en `/`).
- `app`: el dashboard + autenticación (`/dashboard`, `/auth`).
- Al menos una debe estar `true` (hay un `console.warn` en dev si ambas son `false`).

Combinaciones:
- ambas `true` → SaaS completo (por defecto)
- solo `marketing` → landing sin app (modo waitlist / coming soon)
- solo `app` → herramienta interna sin web pública

**Dónde se consume:** [`src/proxy.ts`](../src/proxy.ts) hace el routing:
- app off → las rutas de app redirigen a `/` (si hay marketing)
- marketing off → la home (`/`) redirige a `/dashboard`
- Además, la navbar y el hero ocultan los botones de auth (`Sign In` / `Get Started`)
  cuando `app` está off.

### Palanca 2: `tenancy` — organizaciones sí/no

```ts
tenancy: { mode: "single" | "multi" }
```

- `"multi"`: los usuarios ven y gestionan organizaciones/equipos (switcher,
  miembros, invitaciones).
- `"single"`: **la infraestructura de organizaciones sigue existiendo por debajo**
  (cada usuario tiene un workspace personal auto-creado), pero se oculta toda la
  UI de equipos. El usuario nunca ve la palabra "organización".

⚠️ **Cambiar el modo NO requiere migración de base de datos.** Es un modo
"ocultar UI": las organizaciones siempre existen en la BD (ver doc 05); `single`
solo esconde su superficie. Esto permite empezar en `single` y activar equipos
después sin migrar nada.

**Derivado:** `export const showOrganizationUI = features.tenancy.mode === "multi"`

**Dónde se consume** (`showOrganizationUI`):
- [`app-sidebar.tsx`](../src/components/layout/app-sidebar.tsx): oculta el
  `<OrganizationSwitcher>` y el item de nav "Organization".
- [`dashboard/settings/page.tsx`](../src/app/dashboard/settings/page.tsx): oculta
  la pestaña "Workspaces".
- [`dashboard/organization/[view]/page.tsx`](../src/app/dashboard/organization/[view]/page.tsx):
  si está en `single`, `redirect("/dashboard")`; además `generateStaticParams`
  devuelve `[]` para no pre-generar esas vistas.

### Palanca 3: `payments` — cobro

```ts
payments: { enabled: boolean, billingEntity: "user" | "organization" }
```

- `enabled`: activa/desactiva **todo** el cobro (UI + rutas).
- `billingEntity`: a quién pertenece la suscripción.
  - `"organization"`: factura la org activa (requiere membership; ver doc 06).
  - `"user"`: factura la cuenta individual.
  - En tenancy `single` lo natural es `"user"`; en `multi`, `"organization"`.
  - Son **independientes**: puedes tener `multi` + `user` (equipos para colaborar,
    pero cada quien paga su cuenta).

**Derivados:** `paymentsEnabled`, `billingEntity`.

**Dónde se consume** (ver doc 06 para el detalle):
- `enabled` oculta: item "Billing" del sidebar y del menú de usuario, la ruta
  `/dashboard/billing` (redirige a `/dashboard`), la `PricingSection` de la landing,
  y los links "Pricing" de navbar y footer.
- `billingEntity` controla el `customerType` que se envía a Stripe y la resolución
  de `referenceId` en el servidor.

⚠️ **El plugin de Stripe se mantiene SIEMPRE cargado** en `auth.ts`, aunque
`enabled` sea `false`. Si lo condicionaras, romperías los tipos de
`authClient.subscription.*` y `auth.api.*`. Con pagos desactivados solo se oculta
la UI y se protegen las rutas.

## Cómo añadir una palanca nueva

1. Define su interfaz y añádela a `FeaturesConfig` en `features.ts`, con JSDoc que
   explique cada valor.
2. Añade el valor por defecto al objeto `features`.
3. Exporta un **derivado** de conveniencia si se va a comparar mucho
   (ej. `export const algoActivo = features.x.y === "z"`).
4. Consúmelo donde toque. Regla: **oculta UI y protege rutas**; evita romper tipos
   quitando plugins/imports (sigue el patrón de `payments`).
5. Verifica con `pnpm check-types` (ojo al TS2367 descrito arriba) y `pnpm lint`.
6. Documenta la palanca aquí.

## Tabla resumen

| Palanca | Valores | Efecto | Requiere migración |
|---------|---------|--------|--------------------|
| `surfaces.marketing` | bool | landing pública on/off | no |
| `surfaces.app` | bool | dashboard + auth on/off | no |
| `tenancy.mode` | `single`\|`multi` | UI de organizaciones on/off | **no** (solo oculta UI) |
| `payments.enabled` | bool | cobro on/off | no |
| `payments.billingEntity` | `user`\|`organization` | a quién se factura | no |
