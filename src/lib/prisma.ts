import { PrismaClient } from "@/generated/prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) {
    // Without a URL the pg driver falls back to PGHOST/PGPORT or localhost, and
    // every query fails with a confusing connection error. Say so once, up front.
    console.error(
      "[prisma] DATABASE_URL is not set. Every database read will fail; the public pages fall back to their no-database state. Set it in .env.local (see .env.example).",
    )
  }
  const adapter = new PrismaPg({ connectionString, max: 5 })
  return new PrismaClient({ adapter })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
