import { getSessionCookie } from "better-auth/cookies"
import { type NextRequest, NextResponse } from "next/server"
import { features } from "@/config/features"

// Next 16: "proxy" reemplaza a "middleware" (mismo comportamiento, runtime Node).
// Punto central de routing: aplica las palancas de superficie (marketing/app)
// y la protección optimista de sesión del dashboard.
export async function proxy(request: NextRequest) {
    const { pathname, search } = request.nextUrl
    const { marketing, app } = features.surfaces

    const isAppRoute =
        pathname === "/dashboard" ||
        pathname.startsWith("/dashboard/") ||
        pathname.startsWith("/auth")

    // Superficie "app" desactivada -> no existe dashboard ni auth
    if (!app && isAppRoute) {
        // Si hay landing, mandamos ahí; si tampoco (config incoherente),
        // dejamos pasar para no entrar en un bucle de redirects
        if (marketing) {
            return NextResponse.redirect(new URL("/", request.url))
        }
        return NextResponse.next()
    }

    // Superficie "marketing" desactivada -> la home entra directa a la app
    if (!marketing && app && pathname === "/") {
        return NextResponse.redirect(new URL("/dashboard", request.url))
    }

    // Protección optimista de sesión (solo si la app existe). Usa getSession en
    // el RSC para proteger de verdad vía SSR; esto es solo un redirect rápido.
    const needsAuth =
        pathname === "/dashboard" ||
        pathname.startsWith("/dashboard/") ||
        pathname === "/auth/settings"
    if (app && needsAuth) {
        const sessionCookie = getSessionCookie(request)
        if (!sessionCookie) {
            return NextResponse.redirect(
                new URL(
                    `/auth/sign-in?redirectTo=${pathname}${search}`,
                    request.url
                )
            )
        }
    }

    return NextResponse.next()
}

export const config = {
    // Home (superficies) + rutas de app (superficies + sesión)
    matcher: ["/", "/dashboard/:path*", "/auth/:path*"]
}
