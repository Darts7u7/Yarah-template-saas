import { relations, sql } from "drizzle-orm"
import {
    boolean,
    index,
    integer,
    pgPolicy,
    pgTable,
    text,
    timestamp
} from "drizzle-orm/pg-core"

export const users = pgTable("users", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").default(false).notNull(),
    image: text("image"),
    avatar: text("avatar"),
    avatarUrl: text("avatar_url"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at")
        .defaultNow()
        .$onUpdate(() => /* @__PURE__ */ new Date())
        .notNull(),
    stripeCustomerId: text("stripe_customer_id")
})

export const sessions = pgTable(
    "sessions",
    {
        id: text("id").primaryKey(),
        expiresAt: timestamp("expires_at").notNull(),
        token: text("token").notNull().unique(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        updatedAt: timestamp("updated_at")
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull(),
        ipAddress: text("ip_address"),
        userAgent: text("user_agent"),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        activeOrganizationId: text("active_organization_id")
    },
    (table) => [index("sessions_userId_idx").on(table.userId)]
)

export const accounts = pgTable(
    "accounts",
    {
        id: text("id").primaryKey(),
        accountId: text("account_id").notNull(),
        providerId: text("provider_id").notNull(),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        accessToken: text("access_token"),
        refreshToken: text("refresh_token"),
        idToken: text("id_token"),
        accessTokenExpiresAt: timestamp("access_token_expires_at"),
        refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
        scope: text("scope"),
        password: text("password"),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        updatedAt: timestamp("updated_at")
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull()
    },
    (table) => [index("accounts_userId_idx").on(table.userId)]
)

export const verifications = pgTable(
    "verifications",
    {
        id: text("id").primaryKey(),
        identifier: text("identifier").notNull(),
        value: text("value").notNull(),
        expiresAt: timestamp("expires_at").notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        updatedAt: timestamp("updated_at")
            .defaultNow()
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull()
    },
    (table) => [index("verifications_identifier_idx").on(table.identifier)]
)

export const subscriptions = pgTable("subscriptions", {
    id: text("id").primaryKey(),
    plan: text("plan").notNull(),
    referenceId: text("reference_id").notNull(),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    status: text("status").default("incomplete"),
    periodStart: timestamp("period_start"),
    periodEnd: timestamp("period_end"),
    trialStart: timestamp("trial_start"),
    trialEnd: timestamp("trial_end"),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),
    cancelAt: timestamp("cancel_at"),
    canceledAt: timestamp("canceled_at"),
    endedAt: timestamp("ended_at"),
    seats: integer("seats"),
    billingInterval: text("billing_interval"),
    stripeScheduleId: text("stripe_schedule_id")
})

export const organizations = pgTable("organizations", {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    logo: text("logo"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    metadata: text("metadata"),
    stripeCustomerId: text("stripe_customer_id")
})

export const members = pgTable(
    "members",
    {
        id: text("id").primaryKey(),
        organizationId: text("organization_id")
            .notNull()
            .references(() => organizations.id, { onDelete: "cascade" }),
        userId: text("user_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" }),
        role: text("role").default("member").notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull()
    },
    (table) => [
        index("members_organizationId_idx").on(table.organizationId),
        index("members_userId_idx").on(table.userId)
    ]
)

export const invitations = pgTable(
    "invitations",
    {
        id: text("id").primaryKey(),
        organizationId: text("organization_id")
            .notNull()
            .references(() => organizations.id, { onDelete: "cascade" }),
        email: text("email").notNull(),
        role: text("role"),
        status: text("status").default("pending").notNull(),
        expiresAt: timestamp("expires_at").notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        inviterId: text("inviter_id")
            .notNull()
            .references(() => users.id, { onDelete: "cascade" })
    },
    (table) => [
        index("invitations_organizationId_idx").on(table.organizationId),
        index("invitations_email_idx").on(table.email)
    ]
)

// Tabla de ejemplo de datos de negocio por-tenant. Aislamiento en dos capas:
// filtro explicito por organizationId en cada query (via withOrg) + policy RLS
// como red de seguridad. El patron a copiar para cualquier tabla nueva.
export const projects = pgTable(
    "projects",
    {
        id: text("id").primaryKey(),
        organizationId: text("organization_id")
            .notNull()
            .references(() => organizations.id, { onDelete: "cascade" }),
        name: text("name").notNull(),
        createdBy: text("created_by").references(() => users.id, {
            onDelete: "set null"
        }),
        createdAt: timestamp("created_at").defaultNow().notNull(),
        updatedAt: timestamp("updated_at")
            .defaultNow()
            .$onUpdate(() => /* @__PURE__ */ new Date())
            .notNull()
    },
    (table) => [
        index("projects_organizationId_createdAt_idx").on(
            table.organizationId,
            table.createdAt
        ),
        // (select ...) fuerza un InitPlan: current_setting se evalua una vez
        // por query, no por fila. current_setting(..., true) devuelve NULL si
        // no hay contexto de tenant -> 0 filas (fail closed).
        pgPolicy("projects_org_isolation", {
            as: "permissive",
            for: "all",
            to: "public",
            using: sql`${table.organizationId} = (select current_setting('app.current_org_id', true))`,
            withCheck: sql`${table.organizationId} = (select current_setting('app.current_org_id', true))`
        })
    ]
)

export const usersRelations = relations(users, ({ many }) => ({
    sessions: many(sessions),
    accounts: many(accounts),
    members: many(members)
}))

export const sessionsRelations = relations(sessions, ({ one }) => ({
    users: one(users, {
        fields: [sessions.userId],
        references: [users.id]
    })
}))

export const accountsRelations = relations(accounts, ({ one }) => ({
    users: one(users, {
        fields: [accounts.userId],
        references: [users.id]
    })
}))

export const organizationsRelations = relations(organizations, ({ many }) => ({
    members: many(members),
    invitations: many(invitations),
    projects: many(projects)
}))

export const membersRelations = relations(members, ({ one }) => ({
    organizations: one(organizations, {
        fields: [members.organizationId],
        references: [organizations.id]
    }),
    users: one(users, {
        fields: [members.userId],
        references: [users.id]
    })
}))

export const invitationsRelations = relations(invitations, ({ one }) => ({
    organizations: one(organizations, {
        fields: [invitations.organizationId],
        references: [organizations.id]
    }),
    inviter: one(users, {
        fields: [invitations.inviterId],
        references: [users.id]
    })
}))

export const projectsRelations = relations(projects, ({ one }) => ({
    organizations: one(organizations, {
        fields: [projects.organizationId],
        references: [organizations.id]
    })
}))
