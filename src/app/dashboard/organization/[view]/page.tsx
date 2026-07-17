import { OrganizationView } from "@daveyplate/better-auth-ui"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { showOrganizationUI } from "@/config/features"

export const metadata: Metadata = { title: "Organization" }

// Vistas de la organizacion activa (teams y api-keys estan deshabilitadas)
const views = ["settings", "members"]

export function generateStaticParams() {
    // En tenancy "single" no se pre-genera ninguna vista de organizacion
    return showOrganizationUI ? views.map((view) => ({ view })) : []
}

export default async function OrganizationPage({
    params
}: {
    params: Promise<{ view: string }>
}) {
    // Con la UI de orgs oculta (tenancy single), esta superficie no existe
    if (!showOrganizationUI) redirect("/dashboard")
    const { view } = await params
    if (!views.includes(view)) notFound()

    return (
        <main className="container p-4 md:p-6">
            <OrganizationView pathname={view} />
        </main>
    )
}
