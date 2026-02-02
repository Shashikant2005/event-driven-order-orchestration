
const mongoose = require("mongoose");

const VendorOrderSchema = new mongoose.Schema({
  orderId: String,
  vendorId: String,
  status: String, // ACCEPTED | REJECTED
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("VendorOrder", VendorOrderSchema);
