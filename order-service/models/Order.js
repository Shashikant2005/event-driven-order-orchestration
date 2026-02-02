const mongoose = require("mongoose");

const OrderSchema = new mongoose.Schema({
  orderId: String,

  customer: {
    id: String,
    name: String
  },

  items: Array,

  deliveryAddress: Object,

  paymentMethod: String,

  totalAmount: Number,

  status: String, // PENDING | CONFIRMED | CANCELLED

  simulate: Object,

  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Order", OrderSchema);
