
import type { Request, Response, NextFunction } from "express";
import { createEventSchema } from "./event.schema.js";
import { publishEvent } from "./event.service.js";

export async function createEventController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // Validate incoming request
    const validatedData = createEventSchema.parse(req.body);

    // Persist event and outbox record
    const event = await publishEvent(validatedData);

    return res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  } catch (error) {
    return next(error);
  }
}
