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
