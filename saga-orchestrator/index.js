const { connectRabbitMQ, getChannel } = require("../shared/rabbitmq/connection");
const { connectRedis, getRedis } = require("../shared/redis/connection");

const EVENTS = require("../shared/events/orderEvents");

// Exchanges (services → saga)
const PAYMENT_EXCHANGE = "payment_exchange";
const VENDOR_EXCHANGE = "vendor_exchange";
const DELIVERY_EXCHANGE = "delivery_exchange";
const ORDER_EXCHANGE = "order_exchange";


// Saga → downstream
const SAGA_EXCHANGE = "saga_exchange";

// Queues
const SAGA_QUEUE = "saga_queue";
const SAGA_TIMEOUT_QUEUE = "saga_timeout_queue";

// Timeout (60s)
const SAGA_TIMEOUT_MS = 60 * 1000;

/* =============================
   Redis Helpers
============================= */
async function updateSaga(redis, orderId, service, result) {
  const key = `saga:${orderId}`;
  const existing = await redis.hget(key, service);
  if (existing) return; // idempotent
  console.log(`[Saga] [orderId=${orderId}] [DEBUG] Updated state: ${service}=${result}`);
  await redis.hset(key, service, result);
}

async function getSagaState(redis, orderId) {
  return redis.hgetall(`saga:${orderId}`);
}

function isComplete(state) {
  return state.payment && state.vendor && state.delivery;
}

function hasFailure(state) {
  return (
    state.payment === "FAILED" ||
    state.vendor === "FAILED" ||
    state.delivery === "FAILED"
  );
}

/* =============================
   RabbitMQ Setup
============================= */
async function setupRabbitMQ() {
  const channel = getChannel();

  // Saga queue
  await channel.assertQueue(SAGA_QUEUE, { durable: true });

  // Result exchanges
  await channel.assertExchange(PAYMENT_EXCHANGE, "fanout", { durable: true });
  await channel.assertExchange(VENDOR_EXCHANGE, "fanout", { durable: true });
  await channel.assertExchange(DELIVERY_EXCHANGE, "fanout", { durable: true });
  await channel.assertExchange(ORDER_EXCHANGE, "fanout", { durable: true });

  // Final saga exchange
  await channel.assertExchange(SAGA_EXCHANGE, "fanout", { durable: true });

  // Bind saga queue
  await channel.bindQueue(SAGA_QUEUE, PAYMENT_EXCHANGE, "");
  await channel.bindQueue(SAGA_QUEUE, VENDOR_EXCHANGE, "");
  await channel.bindQueue(SAGA_QUEUE, DELIVERY_EXCHANGE, "");
  await channel.bindQueue(SAGA_QUEUE, SAGA_EXCHANGE, "");
  await channel.bindQueue(SAGA_QUEUE, ORDER_EXCHANGE, "");

  // 🔥 Timeout queue (DELAY QUEUE)
  await channel.assertQueue(SAGA_TIMEOUT_QUEUE, {
    durable: true,
    arguments: {
      "x-message-ttl": SAGA_TIMEOUT_MS,
      "x-dead-letter-exchange": SAGA_EXCHANGE
    }
  });

  return channel;
}

/* =============================
   Timeout Scheduling
============================= */

async function scheduleTimeoutIfNeeded(channel, redis, orderId) {
  const key = `saga:${orderId}`;
  const exists = await redis.exists(key);

  if (!exists) {
    await redis.hset(key, "started", "true");

    channel.sendToQueue(
      SAGA_TIMEOUT_QUEUE,
      Buffer.from(
        JSON.stringify({
          event: EVENTS.SAGA_TIMEOUT,
          orderId
        })
      ),
      { persistent: true }
    );

  //  console.log(`⏳ Timeout scheduled for ${orderId}`);
    console.log(`[Saga] [orderId=${orderId}] [INFO] Timeout scheduled (60s)`);

  }
}

/* =============================
   Handle Timeout
============================= */
async function handleTimeout(channel, redis, orderId) {
  const key = `saga:${orderId}`;
  const exists = await redis.exists(key);
  const curstate = await redis.hgetall(key)

  if (curstate.completed === "true"){
    //console.log(`⏰ Timeout ignored (already completed): ${orderId}`);
    return;
  }

 // console.log(`⏰ Saga  is TIMEOUT for ${orderId} so canceling order`);
 console.log(`[Saga] [orderId=${orderId}] [ERROR] Saga TIMEOUT occurred so canceling Order`);


  // Cancel order
  channel.publish(
    SAGA_EXCHANGE,
    "",
    Buffer.from(
      JSON.stringify({
        event: EVENTS.ORDER_CANCELLED,
        orderId
      })
    ),
    { persistent: true }
  );

  // Compensation
  const state = await getSagaState(redis, orderId);

  if (state.payment === "SUCCESS") {
    channel.publish(
      PAYMENT_EXCHANGE,
      "",
      Buffer.from(
        JSON.stringify({
          event: EVENTS.PAYMENT_REFUND,
          orderId
        })
      ),
      { persistent: true }
    );

    //console.log(`🔁 Refund triggered for ${orderId}`);
    console.log(`[Saga] [orderId=${orderId}] [INFO] Compensation triggered → PAYMENT_REFUND`);

  }

  // Mark completed (keep briefly to ignore late events)
  await redis.hset(key, "completed", "true");
  await redis.expire(key, 300); // 5 min
}

/* =============================
   Saga Consumer
============================= */
async function startSagaConsumer(channel, redis) {

  console.log(`[Saga] [INFO] 🧠 Saga Orchestrator started and listening...`);

  channel.consume(SAGA_QUEUE, async (msg) => {
    const { event, orderId } = JSON.parse(msg.content.toString());
    const key = `saga:${orderId}`;
    
    if(event===EVENTS.ORDER_CONFIRMED || event===EVENTS.ORDER_CANCELLED || event===EVENTS.SAGA_TIMEOUT || event===EVENTS.PAYMENT_REFUND){
     // dont log these event just ignore
    }
    else console.log(`[Saga] [orderId=${orderId}] [INFO] Received ${event}`);

    // Schedule timeout only for non-timeout events
    if (event !== EVENTS.SAGA_TIMEOUT) {
      await scheduleTimeoutIfNeeded(channel, redis, orderId);
    }

    // Handle timeout
    if (event === EVENTS.SAGA_TIMEOUT) {
      await handleTimeout(channel, redis, orderId);
      channel.ack(msg);
      return;
    }

    // Update saga state
    switch (event) {
      case EVENTS.PAYMENT_SUCCESS:
        await updateSaga(redis, orderId, "payment", "SUCCESS");
        break;
      case EVENTS.PAYMENT_FAILED:
        await updateSaga(redis, orderId, "payment", "FAILED");
        break;
      case EVENTS.VENDOR_ACCEPTED:
        await updateSaga(redis, orderId, "vendor", "SUCCESS");
        break;
      case EVENTS.VENDOR_REJECTED:
        await updateSaga(redis, orderId, "vendor", "FAILED");
        break;
      case EVENTS.DELIVERY_ASSIGNED:
        await updateSaga(redis, orderId, "delivery", "SUCCESS");
        break;
      case EVENTS.DELIVERY_FAILED:
        await updateSaga(redis, orderId, "delivery", "FAILED");
        break;
      default:
        channel.ack(msg);
        return;
    }

    const state = await getSagaState(redis, orderId);

    // Ignore if already completed
    if (state.completed === "true") {
      channel.ack(msg);
      return;
    }

    // Final decision
    if (isComplete(state)) {
      const finalEvent = hasFailure(state)
        ? EVENTS.ORDER_CANCELLED
        : EVENTS.ORDER_CONFIRMED;

        

      channel.publish(
        SAGA_EXCHANGE,
        "",
        Buffer.from(
          JSON.stringify({
            event: finalEvent,
            orderId
          })
        ),
        { persistent: true }
      );
      
      if(finalEvent===EVENTS.ORDER_CONFIRMED) console.log(`[Saga] [orderId=${orderId}] [INFO] Saga completed → ORDER_CONFIRMED`);
      else console.log(`[Saga] [orderId=${orderId}] [WARN] Saga failed → ORDER_CANCELLED`);

      //console.log(`📤 Saga decided ${finalEvent} for ${orderId}`);


      if (finalEvent === EVENTS.ORDER_CANCELLED && state.payment === "SUCCESS") {
        channel.publish(
          PAYMENT_EXCHANGE,
          "",
          Buffer.from(
            JSON.stringify({
              event: EVENTS.PAYMENT_REFUND,
              orderId
            })
          ),
          { persistent: true }
        );
        console.log(
          `[Saga] [orderId=${orderId}] [INFO] Compensation triggered → PAYMENT_REFUND`
        );
      }

      await redis.hset(key, "completed", "true");
      await redis.expire(key, 300);
    }

    channel.ack(msg);
  });
}

/* =============================
   Bootstrap
============================= */
async function start() {
  await connectRabbitMQ();
  await connectRedis();

  const channel = await setupRabbitMQ();
  const redis = getRedis();

  await startSagaConsumer(channel, redis);
}

start();
