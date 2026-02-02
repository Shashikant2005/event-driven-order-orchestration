const { connectDB } = require("./db");
const Payment = require("./models/Payment");

const {
  connectRabbitMQ,
  getChannel
} = require("../shared/rabbitmq/connection");

const EVENTS = require("../shared/events/orderEvents");

// Exchanges & Queues
const ORDER_EXCHANGE = "order_exchange";
const PAYMENT_EXCHANGE = "payment_exchange";

const PAYMENT_QUEUE = "payment_queue";
const PAYMENT_REFUND_QUEUE = "payment_refund_queue";

/* -----------------------------
   RabbitMQ Setup
------------------------------ */
async function setupRabbitMQ() {
  const channel = getChannel();

  await channel.assertExchange(ORDER_EXCHANGE, "fanout", { durable: true });
  await channel.assertExchange(PAYMENT_EXCHANGE, "fanout", { durable: true });

  await channel.assertQueue(PAYMENT_QUEUE, { durable: true });
  await channel.assertQueue(PAYMENT_REFUND_QUEUE, { durable: true });

  await channel.bindQueue(PAYMENT_QUEUE, ORDER_EXCHANGE, "");
  await channel.bindQueue(PAYMENT_REFUND_QUEUE, PAYMENT_EXCHANGE, "");

  return channel;
}

/* -----------------------------
   Order Payment Consumer
------------------------------ */
async function startPaymentConsumer(channel) {

  console.log("[PAYMENT_SERVICE] Payment Service waiting for orders...");

  channel.consume(PAYMENT_QUEUE, async (msg) => {

     const order = JSON.parse(msg.content.toString());
     const {orderId} = order
    //console.log("📥 Payment received:", order.orderId);
    console.log(`[PaymentService] [orderId=${orderId}] [INFO] Received ORDER_CREATED event`);

    // BEFORE creating payment
     const existingPayment = await Payment.findOne({ orderId: order.orderId });

    if (existingPayment) {
      //console.log(`⚠️ Payment already processed for ${order.orderId}`);
      console.log(`[PaymentService] [orderId=${orderId}] [WARN] Payment already processed, skipping`);
      channel.ack(msg);
      return;
    }

    const paymentFailed = order.simulate?.paymentFailure === true;
    const status = paymentFailed ? "FAILED" : "SUCCESS";

    await Payment.create({
      orderId: order.orderId,
      amount: order.totalAmount,
      status
    });

    if(status==="SUCCESS") console.log(`[PaymentService] [orderId=${orderId}] [INFO] Payment SUCCESS`);
    else console.log(`[PaymentService] [orderId=${orderId}] [WARN] Payment FAILED`);

    const eventType = paymentFailed
      ? EVENTS.PAYMENT_FAILED
      : EVENTS.PAYMENT_SUCCESS;

    channel.publish(
      PAYMENT_EXCHANGE,
      "",
      Buffer.from(JSON.stringify({
        event: eventType,
        orderId: order.orderId
      })),
      { persistent: true }
    );
    
    // console.log(`📤 Payment ${status} for order ${order.orderId}`);
    console.log(`[PaymentService] [orderId=${orderId}] [INFO] Published ${eventType} event`);

    channel.ack(msg);
  });
}

/* -----------------------------
   Refund Consumer (Compensation)
------------------------------ */

async function startRefundConsumer(channel) {

  //console.log("[PaymentService] [INFO] Refund consumer started and waiting for PAYMENT_REFUND events");

  channel.consume(PAYMENT_REFUND_QUEUE, async (msg) => {

    const { event, orderId } = JSON.parse(msg.content.toString());
    
    // Implementing Idempotency guard
    
    if (event !== EVENTS.PAYMENT_REFUND) {
      channel.ack(msg);
      return;
    }

    console.log(`[PaymentService] [orderId=${orderId}] [INFO] Received PAYMENT_REFUND request` );

    const payment = await Payment.findOne({ orderId });

    if (!payment) {
      //console.log(`⚠️ No payment found for order ${orderId}`);
       console.log( `[PaymentService] [orderId=${orderId}] [WARN] No payment record found, skipping refund`);
      channel.ack(msg);
      return;
    }

    
    if (payment.status === "REFUNDED") {
       console.log(`[PaymentService] [orderId=${orderId}] [WARN] Refund already processed, skipping`);
      channel.ack(msg);
      return;
    }

    console.log(`[PaymentService] [orderId=${orderId}] [INFO] Processing refund`);

    await Payment.updateOne(
      { orderId },
      { $set: { status: "REFUNDED" } }
    );

    console.log(`[PaymentService] [orderId=${orderId}] [INFO] refund Done`);
    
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

  await startPaymentConsumer(channel);
  await startRefundConsumer(channel);
}

start();
