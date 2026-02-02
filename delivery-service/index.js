const { connectDB } = require("./db");

const Delivery = require("./models/Delivery");

const {
  connectRabbitMQ,
  getChannel
} = require("../shared/rabbitmq/connection");

const EVENTS = require("../shared/events/orderEvents");

// Exchanges & Queues
const ORDER_EXCHANGE = "order_exchange";
const DELIVERY_EXCHANGE = "delivery_exchange";
const DELIVERY_QUEUE = "delivery_queue";

/* -----------------------------
   RabbitMQ Setup
------------------------------ */
async function setupRabbitMQ() {
  const channel = getChannel();

  await channel.assertExchange(ORDER_EXCHANGE, "fanout", { durable: true });
  await channel.assertExchange(DELIVERY_EXCHANGE, "fanout", { durable: true });

  await channel.assertQueue(DELIVERY_QUEUE, { durable: true });
  await channel.bindQueue(DELIVERY_QUEUE, ORDER_EXCHANGE, "");

  return channel;
}


/* -----------------------------
   Delivery Consumer
------------------------------ */

async function startDeliveryConsumer(channel) {
    
  console.log("[DeliveryService] 🚚 Delivery Service waiting for orders...");

  channel.consume(DELIVERY_QUEUE, async (msg) => {
    const order = JSON.parse(msg.content.toString());
    const {orderId} = order
    //console.log("📥 Delivery received order:", order.orderId);
    console.log(`[DeliveryService] [orderId=${orderId}] [INFO] Received ORDER_CREATED event`);


    // Decide delivery availability
    const failed = order.simulate?.deliveryFail === true;
    const status = failed ? "FAILED" : "ASSIGNED";

    // Save delivery result
    await Delivery.create({
      orderId: order.orderId,
      partnerId: failed ? null : "DELIVERY_PARTNER_1",
      status
    });

    if(status==="ASSIGNED") console.log(`[DeliveryService] [orderId=${orderId}] [INFO] Delivery ASSIGNED`);
    else console.log(`[DeliveryService] [orderId=${orderId}] [WARN] Delivery FAILED`);

    const eventType = failed
      ? EVENTS.DELIVERY_FAILED
      : EVENTS.DELIVERY_ASSIGNED;

    // Publish delivery result for Saga
    channel.publish(
      DELIVERY_EXCHANGE,
      "",
      Buffer.from(JSON.stringify({
        event: eventType,
        orderId: order.orderId
      })),
      { persistent: true }
    );

   console.log(`[DeliveryService] [orderId=${orderId}] [INFO] Published ${eventType} event`);
    channel.ack(msg);
  });
}

/* -----------------------------
   Service Bootstrap
------------------------------ */
async function start() {
  await connectDB();
  await connectRabbitMQ();

  const channel = await setupRabbitMQ();
  await startDeliveryConsumer(channel);
}

start();
