import "dotenv/config"
import { defineConfig } from "drizzle-kit"

export default defineConfig({
    out: "./migrations",
    schema: "src/database/schema.ts",
    dialect: "postgresql",
    dbCredentials: {
        // Las migraciones corren como el rol propietario (postgres); la app en
        // runtime usa un rol sin privilegios (app_user) para que RLS aplique
        url: process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL!
    }
})
