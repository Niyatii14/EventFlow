
import { prisma } from "../config/database.js";

async function testDatabaseConnection() {
  try {
    console.log("Connecting to PostgreSQL...");

    const result = await prisma.$queryRaw`
      SELECT NOW() AS current_time
    `;

    console.log("PostgreSQL connection successful!");
    console.log("Database response:", result);
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

testDatabaseConnection();
