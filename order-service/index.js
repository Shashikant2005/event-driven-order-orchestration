const express = require("express");
const { v4: uuidv4 } = require("uuid");

const { connectDB } = require("./db");
const Order = require("./models/Order");

const {
  connectRabbitMQ,
  getChannel
} = require("../shared/rabbitmq/connection");

const EVENTS = require("../shared/events/orderEvents");

const app = express();
app.use(express.json());

// Exchanges & Queues
const ORDER_EXCHANGE = "order_exchange";
const SAGA_EXCHANGE = "saga_exchange";
const ORDER_SERVICE_QUEUE = "order_service_queue";

/* -----------------------------
   RabbitMQ Setup
------------------------------ */
async function setupRabbitMQ() {
  const channel = getChannel();

  await channel.assertExchange(ORDER_EXCHANGE, "fanout", { durable: true });
  await channel.assertExchange(SAGA_EXCHANGE, "fanout", { durable: true });

  await channel.assertQueue(ORDER_SERVICE_QUEUE, { durable: true });
  await channel.bindQueue(ORDER_SERVICE_QUEUE, SAGA_EXCHANGE, "");

  return channel;
}

/* -----------------------------
   Create Order API
------------------------------ */
function setupOrderRoutes(channel) {
  app.post("/orders", async (req, res) => {
    try {
      const body = req.body;
      const traceId = uuidv4();   // 🔥 tracing id
      const orderId = uuidv4();   // business id


      // 1️⃣ Calculate total amount
      const totalAmount = body.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );

      // 2️⃣ Save order
      await Order.create({
        orderId,
        ...body,
        totalAmount,
        status: "PENDING"
      });

     console.log(`[OrderService] [orderId=${orderId}] [INFO] Order created and saved as PENDING`);

      // 3️⃣ Publish order.created
      channel.publish(
        ORDER_EXCHANGE,
        "",
        Buffer.from(JSON.stringify({
          event: EVENTS.ORDER_CREATED,
          orderId,
          ...body,
          totalAmount
        })),
        { persistent: true }
      );

      //console.log(`📦 Order ${orderId} created`);

      console.log(`[OrderService] [orderId=${orderId}] [INFO] Published ORDER_CREATED event`);

      res.status(201).json({
        orderId,
        status: "PENDING",
        message: "Order created successfully"
      });

    } catch (err) {
     // console.error("❌ Order creation failed", err.message);

      console.log(`[OrderService] [orderId=${orderId}] [ERROR] Order Creation Failed`);
      res.status(500).json({ message: "Order creation failed" });
    }
  });
}

/* -----------------------------
   Saga Result Consumer
------------------------------ */
async function startOrderStatusConsumer(channel) {

  //console.log("[OrderService]  Order Service listening for final order status...");

  channel.consume(ORDER_SERVICE_QUEUE, async (msg) => {
    const { event, orderId } = JSON.parse(msg.content.toString());

    // ✅ Ignore events not meant for Order Service
      if (
        event !== EVENTS.ORDER_CONFIRMED &&
        event !== EVENTS.ORDER_CANCELLED
      ) {
        // console.log(`⚠️ Ignored event ${event}`);
        channel.ack(msg);
        return;
      }

    // console.log(`📥 Order Service received ${event} for ${orderId}`);
     console.log(`[OrderService] [orderId=${orderId}] [INFO] Received ${event} from Saga`);
     
    //  const order = await Order.findOne({ orderId });

    //   if (!order || order.status !== "PENDING") {
    //     console.log(`[OrderService] [orderId=${orderId}] [WARN] Ignoring ${event}, order already ${order?.status}`);
    //     channel.ack(msg);
    //     return;
    //   }

    const status =
      event === EVENTS.ORDER_CONFIRMED ? "CONFIRMED" : "CANCELLED";

    await Order.updateOne(
      { orderId },
      { $set: { status } }
    );

    //console.log(`✅ Order ${orderId} updated to ${status}`);
    console.log(`[OrderService] [orderId=${orderId}] [INFO] Order status updated to ${status}`);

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

  setupOrderRoutes(channel);
  await startOrderStatusConsumer(channel);

  app.listen(3001, () => {
    console.log("[ORDER_SERVICE] Order Service running on port 3001");
  });
}

start();
