
import {
  disconnectDatabase,
  getPrismaClient,
} from "../src/index.js";

async function main(): Promise<void> {
  if (process.env.NODE_ENV !== "development") {
    throw new Error(
      "Admin assignment is allowed only in development.",
    );
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

  if (!email) {
    throw new Error(
      "Set ADMIN_EMAIL to the exact email of your existing account.",
    );
  }

  const prisma = getPrismaClient();

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true },
  });

  if (!user) {
    throw new Error(
      "No account found for ADMIN_EMAIL. Check the email and try again.",
    );
  }

  const adminRole = await prisma.role.findUnique({
    where: { code: "ADMIN" },
    select: { id: true },
  });

  if (!adminRole) {
    throw new Error(
      'ADMIN role not found. Run "pnpm --filter @algoarenaai/database db:seed" first.',
    );
  }

  await prisma.userRole.upsert({
    where: {
      userId_roleId: {
        userId: user.id,
        roleId: adminRole.id,
      },
    },
    create: {
      userId: user.id,
      roleId: adminRole.id,
    },
    update: {},
  });

  console.log("ADMIN role assigned successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Admin assignment failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
