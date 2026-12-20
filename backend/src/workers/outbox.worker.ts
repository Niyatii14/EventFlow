
import "dotenv/config";

import { prisma } from "../config/database.js";
import { redis } from "../config/redis.js";

const STREAM_NAME = "eventflow:events";
const POLL_INTERVAL = 2000;
const BATCH_SIZE = 10;

let isRunning = true;

async function publishOutboxEvents() {
  const events = await prisma.outboxEvent.findMany({
    where: {
      published: false,
    },
    orderBy: {
      createdAt: "asc",
    },
    take: BATCH_SIZE,
  });

  for (const event of events) {
    try {
      await redis.xadd(
        STREAM_NAME,
        "*",
        "eventId",
        event.id,
        "eventType",
        event.eventType,
        "payload",
        JSON.stringify(event.payload)
      );

      await prisma.outboxEvent.update({
        where: {
          id: event.id,
        },
        data: {
          published: true,
          publishedAt: new Date(),
        },
      });

      console.log(`Published event: ${event.id}`);
    } catch (error) {
      console.error(
        `Failed to publish event ${event.id}:`,
        error
      );
    }
  }
}

async function startWorker() {
  console.log("Outbox Publisher Worker started...");

  while (isRunning) {
    try {
      await publishOutboxEvents();
    } catch (error) {
      console.error("Outbox polling error:", error);
    }

    await new Promise((resolve) =>
      setTimeout(resolve, POLL_INTERVAL)
    );
  }
}

process.on("SIGINT", () => {
  console.log("Stopping Outbox Publisher Worker...");
  isRunning = false;
});

startWorker().finally(async () => {
  await prisma.$disconnect();
  redis.disconnect();
  console.log("Outbox Publisher Worker stopped.");
});
