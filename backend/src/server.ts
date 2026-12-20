
import app from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/database.js";
import { redis } from "./config/redis.js";

const server = app.listen(env.PORT, () => {
  console.log(`EventFlow API running on port ${env.PORT}`);
  console.log(`Environment: ${env.NODE_ENV}`);
});

let isShuttingDown = false;

async function shutdown(signal: string) {
  if (isShuttingDown) return;

  isShuttingDown = true;
  console.log(`\n${signal} received. Shutting down gracefully...`);

  server.close(async (error) => {
    if (error) {
      console.error("HTTP server shutdown error:", error);
      process.exitCode = 1;
    }

    try {
      await prisma.$disconnect();
      console.log("PostgreSQL disconnected.");

      redis.disconnect();
      console.log("Redis disconnected.");

      console.log("EventFlow shutdown complete.");
    } catch (shutdownError) {
      console.error("Error during shutdown:", shutdownError);
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
