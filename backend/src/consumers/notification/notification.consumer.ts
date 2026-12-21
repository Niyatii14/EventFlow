
import { redis } from "../../config/redis.js";
import { prisma } from "../../config/database.js";

const STREAM_NAME = "eventflow:events";
const GROUP_NAME = "notification-group";
const CONSUMER_NAME = "notification-worker-1";

async function initializeConsumerGroup() {
  try {
    await redis.xgroup(
      "CREATE",
      STREAM_NAME,
      GROUP_NAME,
      "0",
      "MKSTREAM"
    );

    console.log("Notification consumer group created.");
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("BUSYGROUP")
    ) {
      console.log("Notification consumer group already exists.");
      return;
    }

    throw error;
  }
}

async function processEvent(
  messageId: string,
  fields: string[]
) {
  const data = Object.fromEntries(
    Array.from(
      { length: fields.length / 2 },
      (_, index) => [
        fields[index * 2],
        fields[index * 2 + 1],
      ]
    )
  );

  const eventId = data.eventId;
  const eventType = data.eventType;

  if (!eventId || !eventType) {
    throw new Error("Invalid event message");
  }

  await prisma.$transaction(async (tx) => {
    const existing = await tx.processedEvent.findUnique({
      where: {
        eventId_consumer: {
          eventId,
          consumer: GROUP_NAME,
        },
      },
    });

    if (existing) {
      console.log(`Duplicate event skipped: ${eventId}`);
      return;
    }

    if (eventType === "ORDER_CREATED") {
      console.log(`Notification: Order created - ${eventId}`);
    }

    await tx.processedEvent.create({
      data: {
        eventId,
        consumer: GROUP_NAME,
      },
    });
  });

  await redis.xack(STREAM_NAME, GROUP_NAME, messageId);

  console.log(`Acknowledged event: ${eventId}`);
}

async function startConsumer() {
  await initializeConsumerGroup();

  console.log("Notification Consumer started...");

  while (true) {
    try {
      const result = await redis.xreadgroup(
        "GROUP",
        GROUP_NAME,
        CONSUMER_NAME,
        "COUNT",
        10,
        "BLOCK",
        5000,
        "STREAMS",
        STREAM_NAME,
        ">"
      );

      if (!result) continue;

      for (const [, messages] of result) {
  for (const [messageId, fields] of messages) {
    try {
      if (!fields) {
        console.error(`Empty message fields: ${messageId}`);
        continue;
      }

      await processEvent(messageId, fields);
    } catch (error) {
      console.error("Event processing failed:", error);
    }
  }
}
    } catch (error) {
      console.error("Consumer error:", error);
    }
  }
}

startConsumer();

