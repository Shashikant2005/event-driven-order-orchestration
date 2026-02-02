const {
  connectRabbitMQ,
  getChannel
} = require("../shared/rabbitmq/connection");

const EVENTS = require("../shared/events/orderEvents");

// Exchange & Queue
const SAGA_EXCHANGE = "saga_exchange";
const NOTIFICATION_QUEUE = "notification_queue";

/* -----------------------------
   RabbitMQ Setup
------------------------------ */
async function setupRabbitMQ() {
  const channel = getChannel();

  await channel.assertExchange(SAGA_EXCHANGE, "fanout", { durable: true });
  await channel.assertQueue(NOTIFICATION_QUEUE, { durable: true });
  await channel.bindQueue(NOTIFICATION_QUEUE, SAGA_EXCHANGE, "");

  return channel;
}

/* -----------------------------
   Notification Consumer
------------------------------ */
async function startNotificationConsumer(channel) {
  console.log("[Notification Service] 🔔 started and listening...");

  channel.consume(NOTIFICATION_QUEUE, (msg) => {
    const { event, orderId } = JSON.parse(msg.content.toString());

    if (event === EVENTS.ORDER_CONFIRMED) {
      // console.log(`📧 Email sent: Order ${orderId} CONFIRMED`);
      // console.log(`📱 SMS sent: Your order ${orderId} is confirmed`);
      console.log(`[NotificationService] [orderId=${orderId}] [INFO] Sent confirmation notification`);
    }

    if (event === EVENTS.ORDER_CANCELLED) {
      // console.log(`📧 Email sent: Order ${orderId} CANCELLED`);
      // console.log(`📱 SMS sent: Your order ${orderId} was cancelled`);
      console.log(`[NotificationService] [orderId=${orderId}] [INFO] Sent cancellation notification`);
    }

    channel.ack(msg);
  });
}

/* -----------------------------
   Service Bootstrap
------------------------------ */
async function start() {
  await connectRabbitMQ();
  const channel = await setupRabbitMQ();
  await startNotificationConsumer(channel);
}

start();
