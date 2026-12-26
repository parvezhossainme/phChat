import { PrismaClient } from "@prisma/client";

/**
 * Prisma singleton. Cached on globalThis so Next.js dev hot-reload does not
 * open a new connection pool on every reload.
 */
const globalForPrisma = globalThis as unknown as {
  phchatPrisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.phchatPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.phchatPrisma = prisma;
}
