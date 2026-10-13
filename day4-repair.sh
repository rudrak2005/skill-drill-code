#!/usr/bin/env bash
set -euo pipefail

# AlgoArenaAI Day 4 repair script.
# Run this from the repository root in GitHub Codespaces.

if [[ ! -f package.json || ! -f pnpm-workspace.yaml ]]; then
  echo "ERROR: Run this script from the Algo-Arena-Ai repository root."
  exit 1
fi

mkdir -p database/migrations packages/database/src packages/database/prisma apps/api/src/modules/health apps/api/src/config apps/api/src/http

# Restore the schemas workspace package name. It was incorrectly resolved as database.
cat > packages/schemas/package.json <<'EOF'
{
  "name": "@algoarenaai/schemas",
  "version": "0.1.0",
  "private": true,
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc --noEmit -p tsconfig.json",
    "clean": "rm -rf dist"
  },
  "devDependencies": {
    "typescript": "^5.0.0"
  }
}
EOF

# Correct package root and Prisma 7 configuration location.
cat > packages/database/package.json <<'EOF'
{
  "name": "@algoarenaai/database",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "scripts": {
    "build": "pnpm db:generate && tsc -p tsconfig.json",
    "typecheck": "pnpm db:generate && tsc --noEmit -p tsconfig.json",
    "db:generate": "prisma generate --config prisma.config.ts",
    "db:validate": "prisma validate --config prisma.config.ts",
    "db:migrate": "prisma migrate dev --config prisma.config.ts",
    "db:deploy": "prisma migrate deploy --config prisma.config.ts",
    "db:status": "prisma migrate status --config prisma.config.ts",
    "db:seed": "tsx prisma/seed.ts",
    "db:smoke": "tsx src/smoke-test.ts",
    "clean": "rm -rf dist src/generated"
  },
  "dependencies": {
    "@prisma/adapter-neon": "^7.0.0",
    "@prisma/client": "^7.0.0",
    "dotenv": "^16.4.7"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "prisma": "^7.0.0",
    "tsx": "^4.19.0",
    "typescript": "^5.7.0"
  }
}
EOF

cat > packages/database/tsconfig.json <<'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist",
    "rootDir": "src",
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "types": ["node"]
  },
  "include": ["src/**/*.ts"],
  "exclude": ["dist", "node_modules"]
}
EOF

cat > packages/database/prisma.config.ts <<'EOF'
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
EOF

# Put the schema at the one canonical location and align its generated output.
cat > database/schema.prisma <<'EOF'
generator client {
  provider = "prisma-client"
  output   = "../packages/database/src/generated/prisma"
}

datasource db {
  provider = "postgresql"
}

enum UserStatus {
  PENDING_VERIFICATION
  ACTIVE
  SUSPENDED
  DELETED
}

enum OrganizationStatus {
  ACTIVE
  SUSPENDED
  ARCHIVED
}

enum OrganizationMemberRole {
  OWNER
  ADMIN
  MEMBER
  RECRUITER
}

model User {
  id            String     @id @default(uuid()) @db.Uuid
  email         String     @unique @db.VarChar(254)
  passwordHash  String     @db.VarChar(255)
  displayName   String     @db.VarChar(100)
  status        UserStatus @default(PENDING_VERIFICATION)
  emailVerifiedAt DateTime?
  lastLoginAt   DateTime?
  createdAt     DateTime   @default(now())
  updatedAt     DateTime   @updatedAt

  profile                 Profile?
  sessions                Session[]
  roles                   UserRole[]
  skills                  UserSkill[]
  organizationMemberships OrganizationMember[]
  auditLogs               AuditLog[]       @relation("AuditActor")
  notifications           Notification[]
  analyticsEvents         AnalyticsEvent[]

  @@index([status, createdAt])
  @@index([createdAt])
}

model Profile {
  id                 String   @id @default(uuid()) @db.Uuid
  userId             String   @unique @db.Uuid
  bio                String?  @db.VarChar(500)
  avatarUrl          String?  @db.VarChar(2048)
  githubUrl          String?  @db.VarChar(2048)
  linkedinUrl        String?  @db.VarChar(2048)
  websiteUrl         String?  @db.VarChar(2048)
  preferredLanguage  String   @default("en") @db.VarChar(16)
  learningLanguage   String   @default("en") @db.VarChar(16)
  timezone           String   @default("UTC") @db.VarChar(64)
  dailyGoalMinutes   Int      @default(30)
  onboardingComplete Boolean  @default(false)
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([onboardingComplete])
}

model Session {
  id        String    @id @default(uuid()) @db.Uuid
  userId    String    @db.Uuid
  tokenHash String    @unique @db.VarChar(255)
  userAgent String?   @db.VarChar(500)
  ipAddress String?   @db.VarChar(45)
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, expiresAt])
  @@index([expiresAt])
  @@index([revokedAt])
}

model Role {
  id          String   @id @default(uuid()) @db.Uuid
  code        String   @unique @db.VarChar(64)
  name        String   @db.VarChar(100)
  description String?  @db.VarChar(500)
  isSystem    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  users       UserRole[]
  permissions RolePermission[]
}

model Permission {
  id          String   @id @default(uuid()) @db.Uuid
  code        String   @unique @db.VarChar(100)
  description String?  @db.VarChar(500)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  roles RolePermission[]
}

model UserRole {
  userId     String   @db.Uuid
  roleId     String   @db.Uuid
  assignedAt DateTime @default(now())
  assignedBy String?  @db.Uuid

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  role Role @relation(fields: [roleId], references: [id], onDelete: Cascade)

  @@id([userId, roleId])
  @@index([roleId])
}

model RolePermission {
  roleId       String   @db.Uuid
  permissionId String   @db.Uuid
  assignedAt   DateTime @default(now())

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@id([roleId, permissionId])
  @@index([permissionId])
}

model Skill {
  id          String   @id @default(uuid()) @db.Uuid
  slug        String   @unique @db.VarChar(120)
  name        String   @db.VarChar(120)
  description String?  @db.VarChar(500)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  users UserSkill[]
}

model UserSkill {
  userId        String   @db.Uuid
  skillId       String   @db.Uuid
  level         Int      @default(0)
  evidenceCount Int      @default(0)
  updatedAt     DateTime @updatedAt

  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)
  skill Skill @relation(fields: [skillId], references: [id], onDelete: Cascade)

  @@id([userId, skillId])
  @@index([skillId, level])
}

model Topic {
  id          String   @id @default(uuid()) @db.Uuid
  slug        String   @unique @db.VarChar(120)
  name        String   @db.VarChar(120)
  description String?  @db.VarChar(500)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Tag {
  id        String   @id @default(uuid()) @db.Uuid
  slug      String   @unique @db.VarChar(120)
  name      String   @unique @db.VarChar(80)
  createdAt DateTime @default(now())
}

model Organization {
  id        String             @id @default(uuid()) @db.Uuid
  slug      String             @unique @db.VarChar(120)
  name      String             @db.VarChar(160)
  status    OrganizationStatus @default(ACTIVE)
  createdAt DateTime           @default(now())
  updatedAt DateTime           @updatedAt

  members OrganizationMember[]

  @@index([status, createdAt])
}

model OrganizationMember {
  organizationId String                 @db.Uuid
  userId         String                 @db.Uuid
  role           OrganizationMemberRole @default(MEMBER)
  joinedAt       DateTime               @default(now())

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([organizationId, userId])
  @@index([userId, role])
}

model AuditLog {
  id         String   @id @default(uuid()) @db.Uuid
  actorId    String?  @db.Uuid
  action     String   @db.VarChar(120)
  targetType String?  @db.VarChar(100)
  targetId   String?  @db.VarChar(120)
  ipAddress  String?  @db.VarChar(45)
  metadata   Json?
  createdAt  DateTime @default(now())

  actor User? @relation("AuditActor", fields: [actorId], references: [id], onDelete: SetNull)

  @@index([actorId, createdAt])
  @@index([targetType, targetId])
  @@index([createdAt])
}

model Notification {
  id        String   @id @default(uuid()) @db.Uuid
  userId    String   @db.Uuid
  category  String   @db.VarChar(80)
  title     String   @db.VarChar(200)
  body      String   @db.VarChar(1000)
  metadata  Json?
  readAt    DateTime?
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, readAt, createdAt])
}

model AnalyticsEvent {
  id         String   @id @default(uuid()) @db.Uuid
  userId     String?  @db.Uuid
  eventName  String   @db.VarChar(120)
  sessionRef String?  @db.VarChar(120)
  properties Json?
  occurredAt DateTime @default(now())

  user User? @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([eventName, occurredAt])
  @@index([userId, occurredAt])
}
EOF

cat > packages/database/src/index.ts <<'EOF'
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "./generated/prisma/client.js";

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
    throw new Error("DATABASE_URL is missing. Configure the Neon runtime connection in the local .env file.");
  }

  const adapter = new PrismaNeon({ connectionString });
  const client = new PrismaClient({ adapter });
  globalForPrisma.__algoArenaPrisma = client;
  return client;
}

export async function checkDatabaseConnection(): Promise<{ status: "ok" }> {
  await getPrismaClient().$queryRaw`SELECT 1`;
  return { status: "ok" };
}

export async function disconnectDatabase(): Promise<void> {
  const client = globalForPrisma.__algoArenaPrisma;
  if (!client) return;
  await client.$disconnect();
  delete globalForPrisma.__algoArenaPrisma;
}

export type { PrismaClient };
EOF

cat > packages/database/src/smoke-test.ts <<'EOF'
import { checkDatabaseConnection, disconnectDatabase } from "./index.js";

async function main(): Promise<void> {
  try {
    await checkDatabaseConnection();
    console.log("Database connectivity test passed.");
  } catch {
    console.error("Database connectivity test failed. Check DATABASE_URL, Neon availability, and credentials.");
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

void main();
EOF

cat > packages/database/prisma/seed.ts <<'EOF'
import { disconnectDatabase, getPrismaClient } from "../src/index.js";

const permissions = [
  ["profile.read", "Read permitted profile information"],
  ["profile.update", "Update permitted profile information"],
  ["problem.read", "Read published problems"],
  ["problem.create", "Create problem drafts"],
  ["problem.edit.own", "Edit owned problem drafts"],
  ["problem.publish", "Publish approved problem content"],
  ["submission.create", "Submit code for evaluation"],
  ["submission.read.own", "Read own submission history"],
  ["contest.read", "Read visible contests"],
  ["contest.create", "Create contests"],
  ["contest.manage", "Manage permitted contests"],
  ["assessment.create", "Create assessments"],
  ["organization.manage", "Manage organization resources"],
  ["user.moderate", "Perform authorized moderation actions"],
  ["analytics.read", "Read authorized analytics"],
  ["billing.manage", "Manage billing configuration"],
] as const;

type PermissionCode = (typeof permissions)[number][0];

const roles: {
  code: string;
  name: string;
  description: string;
  permissions: PermissionCode[];
}[] = [
  { code: "USER", name: "User", description: "Standard learning platform user", permissions: ["profile.read", "profile.update", "problem.read", "submission.create", "submission.read.own", "contest.read"] },
  { code: "AUTHOR", name: "Author", description: "Creates problem drafts", permissions: ["problem.read", "problem.create", "problem.edit.own"] },
  { code: "MENTOR", name: "Mentor", description: "Supports learning workflows", permissions: ["profile.read", "problem.read", "contest.read"] },
  { code: "MODERATOR", name: "Moderator", description: "Handles authorized moderation", permissions: ["problem.read", "user.moderate"] },
  { code: "ADMIN", name: "Administrator", description: "Privileged platform administration", permissions: ["profile.read", "profile.update", "problem.read", "problem.create", "problem.edit.own", "problem.publish", "submission.read.own", "contest.read", "contest.create", "contest.manage", "assessment.create", "organization.manage", "user.moderate", "analytics.read", "billing.manage"] },
  { code: "ORGANIZATION_ADMIN", name: "Organization administrator", description: "Manages permitted organization resources", permissions: ["profile.read", "problem.read", "contest.read", "organization.manage", "analytics.read"] },
  { code: "RECRUITER", name: "Recruiter", description: "Uses authorized recruitment workflows", permissions: ["problem.read", "contest.read", "assessment.create"] },
];

async function main(): Promise<void> {
  const prisma = getPrismaClient();
  const permissionIds = new Map<string, string>();

  for (const [code, description] of permissions) {
    const record = await prisma.permission.upsert({
      where: { code },
      create: { code, description },
      update: { description },
    });
    permissionIds.set(code, record.id);
  }

  for (const item of roles) {
    const role = await prisma.role.upsert({
      where: { code: item.code },
      create: { code: item.code, name: item.name, description: item.description, isSystem: true },
      update: { name: item.name, description: item.description, isSystem: true },
    });

    for (const permissionCode of item.permissions) {
      const permissionId = permissionIds.get(permissionCode);
      if (!permissionId) throw new Error(`Missing permission definition: ${permissionCode}`);
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        create: { roleId: role.id, permissionId },
        update: {},
      });
    }
  }

  console.log("Initial roles and permissions seeded successfully.");
}

main()
  .catch(() => {
    console.error("Database seeding failed. Check Neon connectivity and migration status.");
    process.exitCode = 1;
  })
  .finally(async () => disconnectDatabase());
EOF

# Restore the native Node HTTP API foundation (not NestJS).
cat > apps/api/tsconfig.json <<'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "CommonJS",
    "moduleResolution": "Node",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "types": ["node"]
  },
  "include": ["src/**/*.ts"],
  "exclude": ["dist", "node_modules"]
}
EOF

cat > apps/api/src/modules/health/health.ts <<'EOF'
import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import type { ApiResponse, HealthData } from "../../http/types";
import type { ApiConfig } from "../../config/env";

export function handleHealthRequest(
  _request: IncomingMessage,
  response: ServerResponse,
  config: ApiConfig,
): void {
  const body: ApiResponse<HealthData> = {
    success: true,
    data: {
      service: "api",
      status: "ok",
      version: config.version,
      environment: config.nodeEnv,
    },
    message: "API is healthy",
    error: null,
    requestId: randomUUID(),
  };

  response.writeHead(200, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(JSON.stringify(body));
}
EOF

cat > apps/api/src/app.ts <<'EOF'
import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { checkDatabaseConnection } from "@algoarenaai/database";
import type { ApiConfig } from "./config/env";
import { handleHealthRequest } from "./modules/health/health";
import type { ApiResponse } from "./http/types";

function sendJson<T>(response: ServerResponse, status: number, body: ApiResponse<T>): void {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

async function handleReadiness(response: ServerResponse, config: ApiConfig): Promise<void> {
  const requestId = randomUUID();
  try {
    await checkDatabaseConnection();
    sendJson(response, 200, {
      success: true,
      data: {
        service: "api",
        status: "ok",
        database: "connected",
        version: config.version,
        environment: config.nodeEnv,
      },
      message: "API and database are ready",
      error: null,
      requestId,
    });
  } catch {
    sendJson(response, 503, {
      success: false,
      data: null,
      message: "Service temporarily unavailable",
      error: { code: "DATABASE_UNAVAILABLE", details: [] },
      requestId,
    });
  }
}

export function createApp(config: ApiConfig) {
  return (request: IncomingMessage, response: ServerResponse): void => {
    const method = request.method ?? "GET";
    const url = new URL(request.url ?? "/", "http://localhost");

    if (method === "GET" && url.pathname === "/api/v1/health") {
      handleHealthRequest(request, response, config);
      return;
    }

    if (method === "GET" && url.pathname === "/api/v1/health/ready") {
      void handleReadiness(response, config);
      return;
    }

    sendJson(response, 404, {
      success: false,
      data: null,
      message: "Route not found",
      error: { code: "NOT_FOUND", details: [] },
      requestId: randomUUID(),
    });
  };
}
EOF

# Ensure API package uses the shared DB package and Node.js types.
node <<'NODE'
const fs = require('node:fs');
const path = 'apps/api/package.json';
const pkg = JSON.parse(fs.readFileSync(path, 'utf8'));
pkg.dependencies = { ...(pkg.dependencies || {}), '@algoarenaai/database': 'workspace:*' };
pkg.devDependencies = {
  ...(pkg.devDependencies || {}),
  '@types/node': '^22.0.0',
  typescript: pkg.devDependencies?.typescript || '^5.7.0',
  tsx: pkg.devDependencies?.tsx || '^4.19.0'
};
pkg.scripts = pkg.scripts || {};
pkg.scripts.predev = 'pnpm --filter @algoarenaai/database build';
pkg.scripts.prebuild = 'pnpm --filter @algoarenaai/database build';
pkg.scripts.pretypecheck = 'pnpm --filter @algoarenaai/database build';
pkg.scripts.build = 'tsc -p tsconfig.json';
pkg.scripts.typecheck = 'tsc --noEmit -p tsconfig.json';
fs.writeFileSync(path, JSON.stringify(pkg, null, 2) + '\n');
NODE

# Add secret and generated-client ignores without deleting existing rules.
for rule in '.env' '.env.*' '!.env.example' '**/.env' '**/.env.*' '!**/.env.example' 'packages/database/src/generated/'; do
  grep -Fqx "$rule" .gitignore 2>/dev/null || printf '\n%s\n' "$rule" >> .gitignore
done

# Document connection variables in .env.example without replacing other entries.
for entry in \
  'DATABASE_URL="postgresql://USERNAME:PASSWORD@YOUR-POOLER-HOST/neondb?sslmode=require"' \
  'DIRECT_URL="postgresql://USERNAME:PASSWORD@YOUR-DIRECT-HOST/neondb?sslmode=require"'; do
  key="${entry%%=*}"
  grep -Eq "^${key}=" .env.example 2>/dev/null || printf '\n%s\n' "$entry" >> .env.example
done

# Remove only the misplaced NestJS files shown in the screenshots.
rm -f packages/database/prisma7.config.ts packages/database/schema.prisma
rm -rf packages/database/src/database
rm -f apps/api/src/modules/health/app.module.ts

printf '\nDay 4 repair applied. No ZIP was created.\n'
printf 'Next: pnpm install\n'
printf 'Then: pnpm --filter @algoarenaai/database db:validate\n'
