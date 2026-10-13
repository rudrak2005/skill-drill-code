import {
  disconnectDatabase,
  getPrismaClient,
} from "../src/index.js";

async function main(): Promise<void> {
  const prisma = getPrismaClient();

  try {
    const users = await prisma.user.findMany({
      select: {
        email: true,
        displayName: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    if (users.length === 0) {
      console.log("No users found in this database.");
      return;
    }

    console.table(users);
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error: unknown) => {
  console.error("Could not list users:", error);
  process.exitCode = 1;
});
