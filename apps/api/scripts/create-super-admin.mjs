import dotenv from "dotenv";
import { resolve } from "node:path";
import * as argon2 from "argon2";
import { getPrismaClient } from "@algoarenaai/database";

dotenv.config({ path: resolve(process.cwd(), ".env"), override: false });
dotenv.config({ path: resolve(process.cwd(), "../../.env"), override: false });

const [emailArg, passwordArg, displayNameArg] = process.argv.slice(2);

if (!emailArg || !passwordArg) {
  console.error(
    'Usage: node apps/api/scripts/create-super-admin.mjs <email> <password> "<DisplayName>"',
  );
  process.exit(1);
}

const prisma = getPrismaClient();
const email = emailArg.trim().toLowerCase();
const displayName = (displayNameArg || "Super Admin").trim();

const role = await prisma.role.upsert({
  where: { code: "SUPER_ADMIN" },
  update: {},
  create: {
    code: "SUPER_ADMIN",
    name: "SUPER ADMIN",
    description: "System role: SUPER_ADMIN",
    isSystem: true,
  },
});

const passwordHash = await argon2.hash(passwordArg, { type: argon2.argon2id });

const user = await prisma.user.upsert({
  where: { email },
  update: {
    passwordHash,
    status: "ACTIVE",
    emailVerifiedAt: new Date(),
  },
  create: {
    email,
    displayName,
    passwordHash,
    status: "ACTIVE",
    emailVerifiedAt: new Date(),
  },
});

await prisma.userRole.upsert({
  where: { userId_roleId: { userId: user.id, roleId: role.id } },
  update: {},
  create: { userId: user.id, roleId: role.id },
});

console.log(`SUPER_ADMIN ready: ${user.email} (id: ${user.id})`);
await prisma.$disconnect();
