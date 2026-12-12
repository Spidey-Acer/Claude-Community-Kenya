import { config } from "dotenv"
// Same precedence as Next: .env.local wins over .env, so the Prisma CLI, the seed and the
// scripts see the same DATABASE_URL as `next dev` (a laptop usually has only .env.local).
config({ path: [".env.local", ".env"] })
import { defineConfig } from "prisma/config"

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "npx tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
    // directUrl used for migrations (bypasses PgBouncer)
    ...(process.env["DIRECT_URL"] ? { directUrl: process.env["DIRECT_URL"] } : {}),
    // Optional. Only needed to diff the migrations directory (`migrate diff
    // --from-migrations`), which replays history into a throwaway database.
    // Unset in normal use, so nothing here can touch a real database.
    ...(process.env["SHADOW_DATABASE_URL"]
      ? { shadowDatabaseUrl: process.env["SHADOW_DATABASE_URL"] }
      : {}),
  },
})
