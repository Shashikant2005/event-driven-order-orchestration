require("dotenv").config();
const express = require("express");

const rateLimiter = require("./rateLimit");
const createOrderBreaker = require("./breaker");

const app = express();
app.use(express.json());
app.use(rateLimiter());

const orderBreaker = createOrderBreaker();

/**
 * Client → API Gateway → Order Service
 */
app.post("/orders", async (req, res) => {
  try {
    console.log(`[APIGateway] [INFO] Incoming request POST /orders Recieved`);

    const response = await orderBreaker.fire(req.body);

    res.status(response.status).json(response.data);

  } catch (err) {
     console.log(`[APIGateway] [ERROR] Failed to reach Order Service`);
     res.status(503).json({
      message: "Order Service temporarily unavailable"
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`[APIGateway] API Gateway running on port ${PORT}`);
});
