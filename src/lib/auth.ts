import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { organization } from "better-auth/plugins"
import { stripe } from "@better-auth/stripe"
import Stripe from "stripe"
import { and, eq } from "drizzle-orm"
import { Resend } from "resend"
import { EmailTemplate } from "@daveyplate/better-auth-ui/server"
import React from "react"
import { db } from "@/database/db"
import * as schema from "@/database/schema"
import { type Plan, plans } from "@/lib/payments/plans"
import { site } from "@/config/site"

const stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    // Sin apiVersion explicita: usa la version fijada por el SDK (v22 -> 2026-06-24.dahlia)
    typescript: true
})

const resend = new Resend(process.env.RESEND_API_KEY)

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "pg",
        usePlural: true,
        schema
    }),
    emailAndPassword: {
        enabled: true,
        sendResetPassword: async ({ user, url }) => {
            const name = user.name || user.email.split("@")[0]

            await resend.emails.send({
                from: site.mailFrom,
                to: user.email,
                subject: "Reset your password",
                react: EmailTemplate({
                    heading: "Reset your password",
                    content: React.createElement(
                        React.Fragment,
                        null,
                        React.createElement("p", null, `Hi ${name},`),
                        React.createElement(
                            "p",
                            null,
                            "Someone requested a password reset for your account. If this was you, ",
                            "click the button below to reset your password."
                        ),
                        React.createElement(
                            "p",
                            null,
                            "If you didn't request this, you can safely ignore this email."
                        )
                    ),
                    action: "Reset Password",
                    url,
                    siteName: site.name,
                    baseUrl: site.url,
                    imageUrl: `${site.url}/logo.png` // svg are not supported by resend
                })
            })
        }
    },
    socialProviders: {
        github: {
            clientId: process.env.GITHUB_CLIENT_ID as string,
            clientSecret: process.env.GITHUB_CLIENT_SECRET as string
        },
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string
        },
        twitter: {
            clientId: process.env.TWITTER_CLIENT_ID as string,
            clientSecret: process.env.TWITTER_CLIENT_SECRET as string
        }
    },
    databaseHooks: {
        user: {
            create: {
                // Respaldo para flujos que crean usuario sin sesion; en el
                // sign-up normal la org ya la creo el hook de sesion (que en
                // better-auth 1.6 corre ANTES que user.create.after)
                after: async (user) => {
                    await ensurePersonalOrganization(user.id)
                }
            }
        },
        session: {
            create: {
                // La org activa es estado por-sesion y better-auth la deja en
                // null por defecto: sin este hook el usuario entra "sin tenant".
                // ensure... ademas crea el workspace personal en el primer
                // registro (email u OAuth) porque este hook corre antes que
                // user.create.after
                before: async (session) => {
                    const organizationId = await ensurePersonalOrganization(
                        session.userId
                    )
                    return {
                        data: {
                            ...session,
                            activeOrganizationId: organizationId
                        }
                    }
                }
            }
        }
    },
    plugins: [
        organization({
            sendInvitationEmail: async (data) => {
                // better-auth-ui espera el query param `invitationId` en la
                // vista /auth/accept-invitation
                const inviteLink = `${site.url}/auth/accept-invitation?invitationId=${data.id}`
                const inviterName =
                    data.inviter.user.name || data.inviter.user.email

                try {
                    // Resend v6 no lanza: devuelve { error } (p.ej. API key
                    // placeholder en dev). En cualquier caso la invitacion ya
                    // esta creada y el enlace es utilizable.
                    const { error } = await resend.emails.send({
                        from: site.mailFrom,
                        to: data.email,
                        subject: `Join ${data.organization.name} on ${site.name}`,
                        react: EmailTemplate({
                            heading: `Join ${data.organization.name}`,
                            content: React.createElement(
                                React.Fragment,
                                null,
                                React.createElement(
                                    "p",
                                    null,
                                    `${inviterName} invited you to join ${data.organization.name}.`
                                ),
                                React.createElement(
                                    "p",
                                    null,
                                    "Click the button below to accept the invitation. ",
                                    "If you didn't expect this, you can safely ignore this email."
                                )
                            ),
                            action: "Accept Invitation",
                            url: inviteLink,
                            siteName: site.name,
                            baseUrl: site.url,
                            imageUrl: `${site.url}/logo.png`
                        })
                    })
                    if (error) {
                        console.error(
                            `Failed to send invitation email (${inviteLink})`,
                            error
                        )
                    }
                } catch (error) {
                    console.error(
                        `Failed to send invitation email (${inviteLink})`,
                        error
                    )
                }
            }
        }),
        stripe({
            stripeClient,
            stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET!,
            createCustomerOnSignUp: true,
            // El customer de Stripe de una org se crea lazy en su primer
            // checkout y se guarda en organizations.stripe_customer_id
            organization: {
                enabled: true
            },
            subscription: {
                enabled: true,
                plans: plans,
                // Obligatorio para billing por organizacion: valida que quien
                // opera sobre referenceId (la org) es miembro; ver la sub la
                // puede cualquier miembro, gestionarla solo owner/admin
                authorizeReference: async ({ user, referenceId, action }) => {
                    const [membership] = await db
                        .select({ role: schema.members.role })
                        .from(schema.members)
                        .where(
                            and(
                                eq(schema.members.organizationId, referenceId),
                                eq(schema.members.userId, user.id)
                            )
                        )
                        .limit(1)

                    if (!membership) return false
                    if (action === "list-subscription") return true
                    return (
                        membership.role === "owner" ||
                        membership.role === "admin"
                    )
                },
                getCheckoutSessionParams: async ({ user, plan }) => {
                    const checkoutSession: {
                        params: {
                            subscription_data?: {
                                trial_period_days: number
                            }
                        }
                    } = {
                        params: {}
                    }

                    if (user.trialAllowed) {
                        checkoutSession.params.subscription_data = {
                            trial_period_days: (plan as Plan).trialDays
                        }
                    }

                    return checkoutSession
                }
            }
        })
    ]
})

// Devuelve la primera org del usuario, creando su workspace personal si aun
// no tiene ninguna (idempotente: los dos hooks pueden llamarla sin duplicar).
// Sin headers no hay sesion -> better-auth lo trata como "system action" y
// permite crear la org en nombre de userId. Tipos explicitos para no crear
// una referencia circular en la inferencia del tipo de `auth`.
async function ensurePersonalOrganization(
    userId: string
): Promise<string | null> {
    const [membership] = await db
        .select({ organizationId: schema.members.organizationId })
        .from(schema.members)
        .where(eq(schema.members.userId, userId))
        .limit(1)
    if (membership) return membership.organizationId

    const [user] = await db
        .select({ name: schema.users.name, email: schema.users.email })
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1)
    if (!user) return null

    try {
        const org = await auth.api.createOrganization({
            body: {
                name: `${user.name || user.email.split("@")[0]}'s Workspace`,
                slug: `ws-${userId.toLowerCase()}`,
                userId,
                keepCurrentActiveOrganization: false
            }
        })
        return org?.id ?? null
    } catch (error) {
        console.error(
            `Failed to create personal organization for user ${userId}`,
            error
        )
        return null
    }
}
