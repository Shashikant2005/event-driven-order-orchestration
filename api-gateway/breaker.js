const axios = require("axios");
require("dotenv").config()
const CircuitBreaker = require("opossum");

async function callOrderService(data) {
  return axios.post(
    `${process.env.ORDER_SERVICE_URL}/orders`,
    data
  );
}

function createOrderBreaker() {
  const breaker = new CircuitBreaker(callOrderService, {
    timeout: 5000,
    errorThresholdPercentage: 50,
    resetTimeout: 10000
  });

breaker.on("open", () => console.log("[APIGateway] [ERROR] Circuit OPEN - Order Service unavailable"));

breaker.on("halfOpen", () => console.log("[APIGateway] [WARN] Circuit HALF-OPEN - Checking Order Service recovery"));

breaker.on("close", () =>console.log("[APIGateway] [INFO] Circuit CLOSED - Order Service available"));


  return breaker;
}

module.exports = createOrderBreaker;
