import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { sql } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { db } from "@/database/db"

export type OrgContext = {
    userId: string
    organizationId: string
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

// Contexto de tenant del request actual (sesion + organizacion activa).
// Devuelve null si no hay sesion o la sesion no tiene org activa.
export async function getActiveOrgContext(): Promise<OrgContext | null> {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session) return null

    const organizationId = session.session.activeOrganizationId
    if (!organizationId) return null

    return { userId: session.user.id, organizationId }
}

export async function requireActiveOrg(): Promise<OrgContext> {
    const ctx = await getActiveOrgContext()
    if (!ctx) redirect("/auth/sign-in")
    return ctx
}

// Ejecuta queries con el contexto de tenant fijado para RLS. Las policies
// (p.ej. projects_org_isolation) comparan organization_id contra este GUC.
// set_config(..., true) es transaccional: muere en COMMIT/ROLLBACK y nunca
// contamina otras requests que reusen la conexion del pool. El valor va
// parametrizado (nunca sql.raw) para evitar inyeccion.
// RLS es la red de seguridad: cada query debe seguir filtrando explicitamente
// por organizationId (defensa en profundidad).
export async function withOrg<T>(
    organizationId: string,
    fn: (tx: Tx) => Promise<T>
): Promise<T> {
    return db.transaction(async (tx) => {
        await tx.execute(
            sql`select set_config('app.current_org_id', ${organizationId}, true)`
        )
        return fn(tx)
    })
}
