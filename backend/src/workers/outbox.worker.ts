
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { redis } from "../config/redis.js";

const STREAM_NAME = "eventflow:events";
const POLL_INTERVAL = 2000;
const BATCH_SIZE = 10;

let isRunning = true;

async function publishOutboxEvents() {
  const events = await prisma.$transaction(async (tx) => {
    const claimedEvents = await tx.$queryRaw<
      Array<{
        id: string;
        event_type: string;
        payload: Prisma.JsonValue;
      }>
    >`
      SELECT id, event_type, payload
      FROM outbox_events
      WHERE published = false
      ORDER BY created_at ASC
      LIMIT ${BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    `;

    return claimedEvents;
  });

  for (const event of events) {
    try {
      await redis.xadd(
        STREAM_NAME,
        "*",
        "eventId",
        event.id,
        "eventType",
        event.event_type,
        "payload",
        JSON.stringify(event.payload)
      );

      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          published: true,
          publishedAt: new Date(),
        },
      });

      console.log(`Published event: ${event.id}`);
    } catch (error) {
      console.error(`Failed to publish event ${event.id}:`, error);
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

    if (isRunning) {
      await new Promise((resolve) =>
        setTimeout(resolve, POLL_INTERVAL)
      );
    }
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
