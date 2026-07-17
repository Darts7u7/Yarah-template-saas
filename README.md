<div align="center">
  <img src="public/logo.svg" alt="YarahProyect Starter Logo" width="80" height="80">
  <h1 style="color: #6d28d9; font-family: 'Poppins', sans-serif; font-weight: 600; font-size: 42px; text-align: center; margin: 20px 0 0 0;">
    YarahProyect Starter
  </h1>
</div>


YarahProyect is a modern, multitenant Next.js SaaS starter with authentication on Better Auth, organizations with row-level tenant isolation, Stripe billing, and a polished shadcn/ui interface.

## Tech Stack

- **Better Auth UI** - Pre-built authentication components
- **shadcn/ui** - Beautiful, accessible component library
- **Stripe** - Payment Provider
- **Biome** - Fast linter and formatter
- **Turborepo** - Monorepo build system
- **PostgreSQL** - Robust, production-ready database
- **Drizzle ORM** - Type-safe database queries
- **UploadThing** - Modern file uploads with built-in storage
- **Resend** - Transactional email service


## Roadmap

- [x] landing page
- [x] Authentication with Better Auth
- [x] Dashboard
- [x] Stripe Payment




##  Quick start

### 1. Clone the Repository
```bash
git clone https://github.com/Darts7u7/Yarah-template-saas
cd Yarah-template-saas
```

### 2. Install Dependencies
```bash
npm install
# or
pnpm install
```

### 3. Environment Setup
Copy `.env.example` to `.env.local` and update the variables.

```bash
cp .env.example .env.local
```

### 4. Database Setup
Generate the authentication schema and run migrations:

```bash
# Generate Better Auth schema
npx @better-auth/cli generate

# Generate Drizzle migrations
npx drizzle-kit generate

# Run migrations
npx drizzle-kit migrate
```

### 5. Start Development Server
```bash
npm run dev
# or
pnpm dev
```

##  Project Structure

Key configuration and structure files:

```
src/
├── app/                    # Next.js app directory
│   ├── (marketing)/       # Marketing pages
│   ├── auth/              # Authentication pages
│   ├── dashboard/         # Dashboard pages
│   └── api/               # API routes
├── components/            # React components
│   ├── layout/           # Layout components
│   └── ui/               # shadcn/ui components
├── config/
│   └── site.ts           # Site configuration
├── lib/
│   ├── auth.ts           # Better Auth configuration
│   └── payments/         # Stripe payment logic
├── database/
│   ├── db.ts             # Database connection
│   └── schema.ts         # Database schema
└── styles/               # Global styles

drizzle.config.ts         # Drizzle ORM configuration
next.config.ts            # Next.js configuration
biome.json                # Biome linter/formatter config
```


## Multi-tenancy

The app is fully multi-tenant using the **pool model** (shared schema + `organization_id` column), the 2026 industry default for B2B SaaS on a single Postgres:

- **Organizations** via Better Auth's `organization` plugin: `organizations`, `members`, `invitations` tables plus `sessions.active_organization_id`. Every new user gets a personal workspace automatically (created by the `session.create.before` database hook, which in better-auth 1.6 runs *before* `user.create.after`).
- **Tenant switching** is session-based (Slack/Linear style): the `OrganizationSwitcher` in the dashboard sidebar calls `organization.setActive()`. No subdomains needed.
- **Billing is per organization**: checkouts run with `customerType: "organization"`, subscriptions reference the org (`subscriptions.reference_id = organization.id`), and `authorizeReference` restricts management to owners/admins. The org's Stripe customer is created lazily on first checkout.
- **Two-layer tenant isolation** for business data (see `projects` as the reference implementation):
  1. Application layer (primary): every query filters by `organizationId`; use the `withOrg()` helper from `src/lib/tenant.ts`.
  2. PostgreSQL Row-Level Security (safety net): policies compare `organization_id` against the `app.current_org_id` GUC that `withOrg()` sets transactionally (`set_config(..., true)` — pool/pgbouncer safe). Tables use `FORCE ROW LEVEL SECURITY`.
- **Split database roles**: the app connects as the least-privileged `app_user` (no table ownership, no BYPASSRLS — RLS actually applies), while migrations run as the owner role via `MIGRATE_DATABASE_URL`. Migration `0002` creates `app_user` with a dev password — override it in production.
- **Invitations** are emailed via Resend and accepted at `/auth/accept-invitation?invitationId=...`. With a placeholder `RESEND_API_KEY` the email send fails gracefully (logged) but the invitation still works via the link.

To add a new tenant-scoped table, copy the `projects` pattern in `src/database/schema.ts` (an `organization_id` FK + composite index + `pgPolicy`), add `FORCE ROW LEVEL SECURITY` in a custom migration, and go through `withOrg()` + explicit `organizationId` filters in queries.

## Usage

Feel free to use and customize this template as per your requirements. You can modify the components, styles, and content to create your unique website.

## License

This project is licensed under the MIT License. You are free to use, modify, and distribute it as you wish.

## 🙏 Credits


- [Better Auth Ui](https://better-auth-ui.com) - Pre-built authentication components
- [shadcn landing page](https://github.com/nobruf/shadcn-landing-page) - landing page used for this project



