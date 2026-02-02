const amqp = require("amqplib");
require("dotenv").config();

let connection;
let channel;

const MAX_RETRIES = 10;
const RETRY_DELAY_MS = 3000;

/**
 * Create RabbitMQ connection & channel with retry
 */
async function connectRabbitMQ() {
  if (channel) return channel;

  let attempt = 0;

  while (attempt < MAX_RETRIES) {
    try {
      attempt++;
      console.log(`🐇 Connecting to RabbitMQ (attempt ${attempt})...`);

      connection = await amqp.connect(process.env.RABBITMQ_URL);
      channel = await connection.createChannel();

      console.log("🐇 RabbitMQ connected");
      return channel;

    } catch (err) {
      console.error(
        `❌ RabbitMQ connection failed (attempt ${attempt})`,
        err.message
      );

      if (attempt >= MAX_RETRIES) {
        console.error("💥 Max RabbitMQ retries reached. Exiting...");
        process.exit(1);
      }

      await new Promise(res => setTimeout(res, RETRY_DELAY_MS));
    }
  }
}

/**
 * Get existing channel
 */
function getChannel() {
  if (!channel) {
    throw new Error("RabbitMQ channel not initialized");
  }
  return channel;
}

module.exports = {
  connectRabbitMQ,
  getChannel
};
