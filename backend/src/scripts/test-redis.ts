
import "dotenv/config";
import { redis } from "../config/redis.js";

async function testRedisConnection() {
  try {
    console.log("Connecting to Redis...");

    const pong = await redis.ping();

    console.log("Redis connection successful!");
    console.log("Redis response:", pong);
  } catch (error) {
    console.error("Redis connection failed:", error);
    process.exitCode = 1;
  } finally {
    redis.disconnect();
  }
}

testRedisConnection();
