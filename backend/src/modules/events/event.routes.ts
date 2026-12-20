
import { Router } from "express";
import { createEventController } from "./event.controller.js";

const router = Router();

// Publish a new event
router.post("/", createEventController);

export default router;
