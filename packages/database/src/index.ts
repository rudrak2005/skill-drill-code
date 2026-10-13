import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "./generated/prisma/client.js";

// Works when running from src/ through tsx or from compiled dist/.
const moduleDirectory = dirname(fileURLToPath(import.meta.url));

// Load repository root secrets without overwriting environment variables
// already supplied by the deployment environment.
dotenv.config({
  path: resolve(moduleDirectory, "../../../.env"),
  override: false,
});

// Optional database-package-local fallback.
dotenv.config({
  path: resolve(moduleDirectory, "../.env"),
  override: false,
});

type PrismaGlobal = typeof globalThis & {
  __algoArenaPrisma?: PrismaClient;
};

const globalForPrisma = globalThis as PrismaGlobal;

export function getPrismaClient(): PrismaClient {
  if (globalForPrisma.__algoArenaPrisma) {
    return globalForPrisma.__algoArenaPrisma;
  }

  const connectionString = process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is missing. Configure the runtime Neon connection.",
    );
  }

  const adapter = new PrismaNeon({ connectionString });
  const client = new PrismaClient({ adapter });

  globalForPrisma.__algoArenaPrisma = client;

  return client;
}

export async function checkDatabaseConnection(): Promise<{
  status: "ok";
}> {
  const prisma = getPrismaClient();

  await prisma.$queryRaw`SELECT 1`;

  return { status: "ok" };
}

export async function disconnectDatabase(): Promise<void> {
  const prisma = globalForPrisma.__algoArenaPrisma;

  if (!prisma) {
    return;
  }

  await prisma.$disconnect();
  delete globalForPrisma.__algoArenaPrisma;
}

export type { PrismaClient };