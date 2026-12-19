
import express from "express";
import cors from "cors";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({
    status: "success",
    service: "EventFlow API",
    message: "Server is healthy",
    timestamp: new Date().toISOString()
  });
});

export default app;
