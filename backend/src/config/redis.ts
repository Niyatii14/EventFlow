
import Redis from "ioredis";
import { env } from "./env.js";

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,

  retryStrategy(times) {
    if (times > 10) {
      return null;
    }

    return Math.min(times * 500, 5000);
  },
});

redis.on("connect", () => {
  console.log("Redis connection established");
});

redis.on("error", (error) => {
  console.error("Redis connection error:", error.message);
});
