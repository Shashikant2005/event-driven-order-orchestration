const { connectDB } = require("./db");
const VendorOrder = require("./models/VendorOrder");

const {
  connectRabbitMQ,
  getChannel
} = require("../shared/rabbitmq/connection");

const EVENTS = require("../shared/events/orderEvents");

// Exchanges & Queue
const ORDER_EXCHANGE = "order_exchange";
const VENDOR_EXCHANGE = "vendor_exchange";
const VENDOR_QUEUE = "vendor_queue";

/* -----------------------------
   RabbitMQ Setup
------------------------------ */
async function setupRabbitMQ() {
  const channel = getChannel();

  await channel.assertExchange(ORDER_EXCHANGE, "fanout", { durable: true });
  await channel.assertExchange(VENDOR_EXCHANGE, "fanout", { durable: true });

  await channel.assertQueue(VENDOR_QUEUE, { durable: true });
  await channel.bindQueue(VENDOR_QUEUE, ORDER_EXCHANGE, "");

  return channel;
}

/* -----------------------------
   Vendor Consumer
------------------------------ */
async function startVendorConsumer(channel) {

  console.log("[Vendor Service] [INFO] Vendor Service waiting for orders ");

  channel.consume(VENDOR_QUEUE, async (msg) => {
    const order = JSON.parse(msg.content.toString());
    const {orderId} = order
    // console.log("📥 Vendor received order:", order.orderId);
    console.log(`[VendorService] [orderId=${orderId}] [INFO] Received ORDER_CREATED event`);


    // Decide accept / reject
    const rejected = order.simulate?.vendorReject === true;
    const status = rejected ? "REJECTED" : "ACCEPTED";
    

    // Save vendor decision
    await VendorOrder.create({
      orderId: order.orderId,
      vendorId: "VENDOR_1",
      status
    });

    if(status==="ACCEPTED") console.log(`[VendorService] [orderId=${orderId}] [INFO] Vendor ACCEPTED order`);
    else console.log(`[VendorService] [orderId=${orderId}] [INFO] Vendor REJECTED order`);

    const eventType = rejected
      ? EVENTS.VENDOR_REJECTED
      : EVENTS.VENDOR_ACCEPTED;

    // Publish vendor result for Saga
    channel.publish(
      VENDOR_EXCHANGE,
      "",
      Buffer.from(JSON.stringify({
        event: eventType,
        orderId: order.orderId
      })),
      { persistent: true }
    );

    //console.log(`📤 Vendor ${status} order ${order.orderId}`);
    console.log(`[VendorService] [orderId=${orderId}] [INFO] Published ${eventType} event`);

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
  await startVendorConsumer(channel);
}

start();
