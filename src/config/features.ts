/**
 * Configuración de comportamiento del starter (palancas de features).
 * Complementa a `site.ts` (identidad/branding). Es un objeto con anotación de
 * tipo directa (`: FeaturesConfig`) para que los flags tomen tipos unión y se
 * puedan comparar sin que TS marque ramas como inalcanzables.
 */

interface SurfacesConfig {
    /**
     * Landing page pública (route group `(marketing)`, home en `/`).
     * `false` = sin web pública; la home entra directa a la app.
     */
    marketing: boolean
    /**
     * Aplicación interna: dashboard y autenticación (`/dashboard`, `/auth`).
     * `false` = solo landing (modo waitlist / coming soon); las rutas de app
     * redirigen a la home.
     */
    app: boolean
}

interface TenancyConfig {
    /**
     * "multi": los usuarios ven y gestionan organizaciones/equipos (switcher,
     * miembros, invitaciones). "single": la infraestructura de organizaciones
     * sigue por debajo (cada usuario tiene su workspace personal auto-creado),
     * pero se oculta toda la UI de equipos — el usuario nunca ve la palabra
     * "organización". Cambiar el modo NO requiere migración de base de datos.
     */
    mode: "single" | "multi"
}

interface PaymentsConfig {
    /**
     * Activa el cobro: item de billing, página `/dashboard/billing` y el
     * checkout del pricing. `false` = sin ninguna UI de pago.
     */
    enabled: boolean
    /**
     * A quién pertenece la suscripción: `organization` (factura la org activa)
     * o `user` (la cuenta individual). En tenancy `single` lo natural es `user`.
     */
    billingEntity: "user" | "organization"
}

interface FeaturesConfig {
    /**
     * Qué "mitades" del producto existen. Al menos una debe estar activa.
     * - solo `marketing`: landing sin app (captación / waitlist).
     * - solo `app`: herramienta interna sin web pública.
     * - ambas: SaaS completo (por defecto).
     */
    surfaces: SurfacesConfig
    /** Organizaciones / multi-tenant. */
    tenancy: TenancyConfig
    /** Pagos y facturación. */
    payments: PaymentsConfig
}

// Anotación de tipo directa (no `as const`): las propiedades toman el tipo de
// la interfaz — uniones como "single" | "multi" en vez del literal actual — lo
// que permite comparar los flags sin TS2367 y sin marcar código inalcanzable.
export const features: FeaturesConfig = {
    surfaces: {
        marketing: true,
        app: true
    },
    tenancy: {
        mode: "multi"
    },
    payments: {
        enabled: true,
        billingEntity: "organization"
    }
}

// Derivados de conveniencia

/** La UI de organizaciones/equipos es visible (tenancy multi). */
export const showOrganizationUI = features.tenancy.mode === "multi"

/** Los pagos están activos. */
export const paymentsEnabled = features.payments.enabled

/** Entidad de facturación: la organización activa o el usuario. */
export const billingEntity = features.payments.billingEntity

// Aviso en desarrollo: al menos una superficie debe estar activa (si no, el
// sitio no tiene ni landing ni app y el routing no redirige a ningún lado)
if (
    process.env.NODE_ENV !== "production" &&
    !features.surfaces.marketing &&
    !features.surfaces.app
) {
    console.warn(
        "[config] surfaces.marketing y surfaces.app están ambos en false: activa al menos una."
    )
}
