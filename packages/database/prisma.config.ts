import dotenv from "dotenv";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "prisma/config";

const packageDirectory = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(packageDirectory, "../../.env"),
  override: false,
});
dotenv.config({
  path: resolve(packageDirectory, ".env"),
  override: false,
});

const cliArguments = process.argv.slice(2).join(" ");
const isMigrationCommand = /\bmigrate\b|\bdb\s+(push|pull)\b/.test(cliArguments);

if (isMigrationCommand && !process.env.DIRECT_URL) {
  throw new Error(
    "DIRECT_URL is required for database migrations. Add your Neon direct connection to the local root .env file.",
  );
}

export default defineConfig({
  schema: resolve(packageDirectory, "../../database/schema.prisma"),
  migrations: {
    path: resolve(packageDirectory, "../../database/migrations"),
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // A local placeholder lets generate/validate work without secrets. Migration
    // commands are explicitly blocked above unless DIRECT_URL is configured.
    url:
      process.env.DIRECT_URL ??
      process.env.DATABASE_URL ??
      "postgresql://placeholder:placeholder@localhost:5432/placeholder?schema=public",
  },
});
