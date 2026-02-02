const mongoose = require("mongoose");

const PaymentSchema = new mongoose.Schema({
  orderId: String,
  amount: Number,
  status: String, // SUCCESS | FAILED
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Payment", PaymentSchema);
