
import { randomUUID } from "node:crypto";
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../config/database.js";
import { redis } from "../config/redis.js";

const STREAM_NAME = "eventflow:events";
const POLL_INTERVAL = 2000;
const BATCH_SIZE = 10;
const CLAIM_TIMEOUT_MS = 30_000;

const workerId = randomUUID();

let isRunning = true;

type ClaimedEvent = {
  id: string;
  event_type: string;
  payload: Prisma.JsonValue;
};

async function claimEvents(): Promise<ClaimedEvent[]> {
  return prisma.$transaction(async (tx) => {
    return tx.$queryRaw<ClaimedEvent[]>`
      WITH candidates AS (
        SELECT id
        FROM outbox_events
        WHERE published = false
          AND (
            claim_expires_at IS NULL
            OR claim_expires_at < NOW()
          )
        ORDER BY created_at ASC
        LIMIT ${BATCH_SIZE}
        FOR UPDATE SKIP LOCKED
      )
      UPDATE outbox_events AS o
      SET
        claimed_at = NOW(),
        claimed_by = ${workerId},
        claim_expires_at = NOW() + INTERVAL '30 seconds'
      FROM candidates
      WHERE o.id = candidates.id
      RETURNING o.id, o.event_type, o.payload
    `;
  });
}

async function publishEvent(event: ClaimedEvent) {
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

    await prisma.outboxEvent.updateMany({
      where: {
        id: event.id,
        claimedBy: workerId,
        published: false,
      },
      data: {
        published: true,
        publishedAt: new Date(),
        claimedAt: null,
        claimedBy: null,
        claimExpiresAt: null,
      },
    });

    console.log(`Published event: ${event.id}`);
  } catch (error) {
    console.error(`Failed to publish event ${event.id}:`, error);

    await prisma.outboxEvent.updateMany({
      where: {
        id: event.id,
        claimedBy: workerId,
        published: false,
      },
      data: {
        claimedAt: null,
        claimedBy: null,
        claimExpiresAt: null,
      },
    });
  }
}

async function startWorker() {
  console.log(`Outbox Worker started: ${workerId}`);

  while (isRunning) {
    try {
      const events = await claimEvents();

      for (const event of events) {
        if (!isRunning) break;
        await publishEvent(event);
      }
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

async function shutdown() {
  isRunning = false;

  await prisma.$disconnect();
  redis.disconnect();

  console.log("Outbox Worker stopped.");
}

process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());

startWorker().catch(async (error) => {
  console.error("Worker crashed:", error);
  await shutdown();
  process.exitCode = 1;
});
