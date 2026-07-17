"use server"

//Docs: https://www.better-auth.com/docs/plugins/stripe
import { auth } from "@/lib/auth"
import { billingEntity } from "@/config/features"
import { db } from "@/database/db"
import { members, subscriptions } from "@/database/schema"
import type { Subscription } from "@better-auth/stripe"
import { and, eq } from "drizzle-orm"
import { headers } from "next/headers"
import Stripe from "stripe"

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!)

// Suscripcion activa de la ORGANIZACION activa de la sesion (no del usuario):
// el billing es por tenant. Cualquier miembro puede consultarla
// (authorizeReference permite list-subscription a todo miembro).
export async function getActiveSubscription(): Promise<{
    status: boolean
    message?: string
    subscription: Subscription | null
}> {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session) {
        return {
            status: false,
            message: "You need to be logged in.",
            subscription: null
        }
    }

    // El billing es por organizacion activa o por usuario, segun la config
    const referenceId =
        billingEntity === "organization"
            ? session.session.activeOrganizationId
            : session.user.id
    if (!referenceId) {
        return {
            status: false,
            message: "No active organization.",
            subscription: null
        }
    }

    try {
        const activeSubs = await auth.api.listActiveSubscriptions({
            headers: await headers(),
            query: {
                referenceId,
                customerType: billingEntity
            }
        })
        const activeSub =
            activeSubs.length > 1
                ? activeSubs.find(
                      (sub) =>
                          sub.status === "active" || sub.status === "trialing"
                  )
                : activeSubs[0]
        return {
            subscription: activeSub ?? null,
            status: true
        }
    } catch (error) {
        console.error(error)
        return {
            status: false,
            message: "Something went wrong.",
            subscription: null
        }
    }
}

export async function updateExistingSubscription(
    subId: string,
    switchToPriceId: string
): Promise<{ status: boolean; message: string }> {
    const session = await auth.api.getSession({ headers: await headers() })
    if (!session) {
        return {
            status: false,
            message: "You need to be logged in."
        }
    }

    if (!subId || !switchToPriceId) {
        return {
            status: false,
            message: "Invalid parameters."
        }
    }

    // Reference de facturacion: la org activa o el propio usuario
    let referenceId: string
    if (billingEntity === "organization") {
        const organizationId = session.session.activeOrganizationId
        if (!organizationId) {
            return {
                status: false,
                message: "No active organization."
            }
        }

        // Esta action llama a Stripe directamente (sin pasar por better-auth),
        // asi que replica aqui la autorizacion de authorizeReference: solo
        // owner/admin de la org pueden gestionar su billing
        const [membership] = await db
            .select({ role: members.role })
            .from(members)
            .where(
                and(
                    eq(members.organizationId, organizationId),
                    eq(members.userId, session.user.id)
                )
            )
            .limit(1)

        if (
            !membership ||
            (membership.role !== "owner" && membership.role !== "admin")
        ) {
            return {
                status: false,
                message:
                    "Only organization owners and admins can manage billing."
            }
        }
        referenceId = organizationId
    } else {
        // Billing por usuario: cada quien gestiona su propia suscripcion
        referenceId = session.user.id
    }

    // La suscripcion debe pertenecer al reference resuelto (org o usuario)
    const [ownedSubscription] = await db
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .where(
            and(
                eq(subscriptions.stripeSubscriptionId, subId),
                eq(subscriptions.referenceId, referenceId)
            )
        )
        .limit(1)

    if (!ownedSubscription) {
        return {
            status: false,
            message: "Subscription does not belong to the current account."
        }
    }

    try {
        const subscription = await stripeClient.subscriptions.retrieve(subId)
        if (!subscription.items.data.length) {
            return {
                status: false,
                message: "Invalid subscription. No subscription items found!"
            }
        }

        await stripeClient.subscriptions.update(subId, {
            items: [
                {
                    id: subscription.items.data[0].id,
                    price: switchToPriceId
                }
            ],
            cancel_at_period_end: false,
            proration_behavior: "create_prorations"
        })

        return {
            status: true,
            message: "Subscription updated successfully!"
        }
    } catch (error) {
        console.error(error)
        return {
            status: false,
            message: "Something went wrong while updating the subscription."
        }
    }
}
