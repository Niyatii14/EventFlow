
import "dotenv/config";
import { redis } from "../config/redis.js";

async function testRedisStream() {
  const streamName = "eventflow:test";

  try {
    console.log("Publishing test event...");

    const messageId = await redis.xadd(
      streamName,
      "*",
      "eventType",
      "ORDER_CREATED",
      "payload",
      JSON.stringify({
        orderId: "order-101",
        amount: 1500,
      })
    );

    console.log("Event published:", messageId);

    console.log("Reading test event...");

    const messages = await redis.xrange(
      streamName,
      messageId!,
      messageId!
    );

    console.log("Retrieved event:", messages);
  } catch (error) {
    console.error("Redis Stream test failed:", error);
    process.exitCode = 1;
  } finally {
    await redis.del(streamName);
    redis.disconnect();
  }
}

testRedisStream();
