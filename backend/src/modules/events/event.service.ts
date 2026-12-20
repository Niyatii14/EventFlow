
import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../config/database.js";
import type { CreateEventInput } from "./event.schema.js";

export async function publishEvent(input: CreateEventInput) {
  const payload = input.payload as Prisma.InputJsonObject;

  const event = await prisma.$transaction(async (tx) => {
    const createdEvent = await tx.event.create({
      data: {
        eventType: input.eventType,
        payload,
      },
    });

    await tx.outboxEvent.create({
      data: {
        eventType: input.eventType,
        payload,
      },
    });

    return createdEvent;
  });

  return event;
}
