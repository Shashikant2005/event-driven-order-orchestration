const rateLimit = require("express-rate-limit");

function rateLimiter() {
  return rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10,             // 10 requests
    standardHeaders: true,
    legacyHeaders: false
  });
}

module.exports = rateLimiter;
