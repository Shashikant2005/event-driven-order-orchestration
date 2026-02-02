const mongoose = require("mongoose");

const DeliverySchema = new mongoose.Schema({
  orderId: String,
  partnerId: String,
  status: String, // ASSIGNED | FAILED
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Delivery", DeliverySchema);