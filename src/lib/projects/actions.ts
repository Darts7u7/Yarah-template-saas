"use server"

import { randomUUID } from "node:crypto"
import { revalidatePath } from "next/cache"
import { and, desc, eq } from "drizzle-orm"
import { db } from "@/database/db"
import { members, projects } from "@/database/schema"
import { getActiveOrgContext, requireActiveOrg, withOrg } from "@/lib/tenant"

// Patron de acceso a datos por-tenant: withOrg fija el GUC que evaluan las
// policies RLS (red de seguridad) y ademas cada query filtra explicitamente
// por organizationId (camino primario). Nunca confiar en una sola capa.

export async function listProjects() {
    const ctx = await getActiveOrgContext()
    if (!ctx) return []

    return withOrg(ctx.organizationId, (tx) =>
        tx
            .select()
            .from(projects)
            .where(eq(projects.organizationId, ctx.organizationId))
            .orderBy(desc(projects.createdAt))
    )
}

export async function createProject(formData: FormData) {
    const ctx = await requireActiveOrg()
    const name = String(formData.get("name") ?? "").trim()
    if (!name || name.length > 100) return

    await withOrg(ctx.organizationId, (tx) =>
        tx.insert(projects).values({
            id: randomUUID().replace(/-/g, ""),
            organizationId: ctx.organizationId,
            name,
            createdBy: ctx.userId
        })
    )
    revalidatePath("/dashboard/projects")
}

export async function deleteProject(formData: FormData) {
    const ctx = await requireActiveOrg()
    const id = String(formData.get("id") ?? "")
    if (!id) return

    const [membership] = await db
        .select({ role: members.role })
        .from(members)
        .where(
            and(
                eq(members.organizationId, ctx.organizationId),
                eq(members.userId, ctx.userId)
            )
        )
        .limit(1)

    if (
        !membership ||
        (membership.role !== "owner" && membership.role !== "admin")
    ) {
        return
    }

    await withOrg(ctx.organizationId, (tx) =>
        tx
            .delete(projects)
            .where(
                and(
                    eq(projects.id, id),
                    eq(projects.organizationId, ctx.organizationId)
                )
            )
    )
    revalidatePath("/dashboard/projects")
}
