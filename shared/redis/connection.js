const Redis = require("ioredis");
require("dotenv").config()
let redisClient = null;

async function connectRedis() {
  if (redisClient) {
    return redisClient;
  }

  redisClient = new Redis({
    host:process.env.REDIS_HOST,
    port: process.env.REDIS_PORT
  });

  redisClient.on("connect", () => {
    console.log("🔴 Redis connected");
  });

  redisClient.on("error", (err) => {
    console.error("❌ Redis error:", err);
  });

  return redisClient;
}

/* -----------------------------
   Get Redis Client
------------------------------ */
function getRedis() {
  if (!redisClient) {
    throw new Error("Redis not connected. Call connectRedis() first.");
  }
  return redisClient;
}

module.exports = {
  connectRedis,
  getRedis
};
