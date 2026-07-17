# 05 — Multitenancy y aislamiento (RLS)

El proyecto es multitenant con el modelo **pool** (shared schema): **una sola base
de datos, un solo esquema**, y cada fila de negocio lleva un `organization_id`. El
aislamiento entre organizaciones se garantiza en **dos capas**:

1. **Filtrado a nivel de app** (primario): cada query filtra por `organization_id`.
2. **Row-Level Security de PostgreSQL** (red de seguridad): aunque un bug omita el
   filtro, la BD no deja ver/escribir filas de otra organización.

Esto es **defensa en profundidad**: ninguna de las dos capas se confía sola.

## Conceptos clave

- **Organización = tenant.** Todo usuario tiene al menos su "workspace personal"
  (auto-creado, ver doc 04). En `tenancy: multi` puede pertenecer a varias.
- **La organización activa vive en la sesión:** `session.activeOrganizationId`.
- **`tenancy: single` NO cambia esto:** las orgs siempre existen; `single` solo
  oculta la UI (doc 02). Por eso pasar de `single` a `multi` no requiere migración.

## Tablas (en `src/database/schema.ts`)

| Tabla | Rol |
|-------|-----|
| `users`, `sessions`, `accounts`, `verifications` | auth (better-auth) |
| `organizations` | los tenants |
| `members` | usuario ↔ organización, con `role` (`owner`/`admin`/`member`) |
| `invitations` | invitaciones pendientes a una org |
| `subscriptions` | suscripciones de Stripe, con `referenceId` (= org o user) |
| `projects` | **ejemplo de recurso por-tenant** con RLS activo |

`sessions` tiene la columna extra `activeOrganizationId`.

## Los dos roles de base de datos (⚠️ crítico)

RLS **no aplica al dueño de la tabla** salvo `FORCE ROW LEVEL SECURITY`, y **nunca**
aplica a superusuarios o roles con `BYPASSRLS`. Por eso hay separación de roles:

| Rol | Uso | Privilegios |
|-----|-----|-------------|
| `postgres` | **migraciones** (`MIGRATE_DATABASE_URL`) | owner, superuser → **bypasea RLS** |
| `app_user` | **runtime de la app** (`DATABASE_URL`) | sin ownership, sin BYPASSRLS → **RLS aplica de verdad** |

Si la app corriera como `postgres`, RLS sería decorativo. Corre como `app_user`.
El rol `app_user` lo crea la **migración 0002** (junto con los `GRANT` y el
`FORCE ROW LEVEL SECURITY`, porque drizzle-kit no genera `FORCE` automáticamente).

## Cómo funciona RLS aquí

La policy de `projects` (en `schema.ts`, vía `pgPolicy`):

```ts
pgPolicy("projects_org_isolation", {
    as: "permissive",
    for: "all",
    to: "public",
    using:     sql`${table.organizationId} = (select current_setting('app.current_org_id', true))`,
    withCheck: sql`${table.organizationId} = (select current_setting('app.current_org_id', true))`
})
```

- `using` filtra **lecturas/updates/deletes**; `withCheck` valida **inserts/updates**.
- `current_setting('app.current_org_id', true)` lee un GUC (variable de sesión). El
  segundo argumento `true` = "missing_ok": devuelve **NULL** si no hay contexto.
- ⚠️ **Fail-closed:** sin contexto, el GUC es NULL, `organization_id = NULL` es
  falso para toda fila → **0 filas visibles**. Un bug que olvide fijar el contexto
  no filtra datos: no ve nada.
- ⚠️ El `(select ...)` alrededor de `current_setting` fuerza un **InitPlan**: se
  evalúa **una vez por query**, no una vez por fila (optimización importante).

## `src/lib/tenant.ts` — cómo se fija el contexto

```ts
// Contexto (sesión + org activa) o null
getActiveOrgContext(): Promise<OrgContext | null>

// Igual pero redirige a /auth/sign-in si no hay contexto
requireActiveOrg(): Promise<OrgContext>

// Ejecuta queries con el contexto RLS fijado, en una transacción
withOrg<T>(organizationId: string, fn: (tx) => Promise<T>): Promise<T>
```

`withOrg` es el patrón central de acceso a datos por-tenant:

```ts
return db.transaction(async (tx) => {
    await tx.execute(
        sql`select set_config('app.current_org_id', ${organizationId}, true)`
    )
    return fn(tx)   // las queries dentro ven el GUC → RLS aplica
})
```

⚠️ `set_config(..., true)` es **transaccional**: el GUC muere al terminar la
transacción (COMMIT/ROLLBACK), así que **nunca contamina** otra request que reuse
la misma conexión del pool. El `organizationId` va **parametrizado** (nunca
`sql.raw`) para evitar inyección.

## Patrón de una server action por-tenant

Ejemplo real ([`src/lib/projects/actions.ts`](../src/lib/projects/actions.ts)):

```ts
export async function listProjects() {
    const ctx = await requireActiveOrg()               // 1. sesión + org activa
    return withOrg(ctx.organizationId, (tx) =>          // 2. fija contexto RLS
        tx.select().from(projects)
          .where(eq(projects.organizationId, ctx.organizationId))  // 3. filtra igual (defensa en profundidad)
    )
}

export async function createProject(formData: FormData) {
    const ctx = await requireActiveOrg()
    await withOrg(ctx.organizationId, (tx) =>
        tx.insert(projects).values({ /* ..., organizationId: ctx.organizationId */ })
    )
}
```

Fíjate que **filtra por `organizationId` aunque RLS ya lo haría**: las dos capas.

## Cómo añadir una tabla por-tenant (receta)

1. En `schema.ts`, añade la tabla con `organizationId: text("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" })`.
2. Añade el índice `(organizationId, ...)` y un `pgPolicy` copiando el de `projects`
   (mismo `using`/`withCheck` con `current_setting('app.current_org_id', true)`).
3. Genera la migración: `pnpm drizzle-kit generate` (ver doc 08).
4. ⚠️ **Añade a mano el `FORCE ROW LEVEL SECURITY`** y los `GRANT` para `app_user`
   en la migración generada (drizzle-kit no los emite). Míralo en `0002_*.sql`.
5. Accede siempre vía `withOrg(...)` + filtro explícito por `organizationId`.

## Cómo verificar el aislamiento (test adversarial)

Conéctate **como `app_user`** (no como `postgres`, que bypasea RLS) y comprueba:

```sql
-- Sin contexto → 0 filas (fail-closed)
SELECT count(*) FROM projects;

-- Con contexto de la org A → solo filas de A
BEGIN;
  SELECT set_config('app.current_org_id', '<org_A>', true);
  SELECT * FROM projects;              -- solo A
  INSERT INTO projects (...) VALUES (..., '<org_B>', ...);  -- ERROR: viola withCheck
  UPDATE projects SET name='x' WHERE id='<de_B>';           -- 0 filas
  DELETE FROM projects WHERE id='<de_B>';                   -- 0 filas
COMMIT;
```

Resultado esperado: lectura aislada, y escritura/update/delete cross-tenant
bloqueados. Para obtener la password de `app_user` sin exponerla, extráela del env
del contenedor (`docker compose exec app printenv DATABASE_URL`).
