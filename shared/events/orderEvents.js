module.exports = {
  // Order lifecycle
  ORDER_CREATED: "order.created",
  ORDER_CONFIRMED: "order.confirmed",
  ORDER_CANCELLED: "order.cancelled",

  // Payment events
   PAYMENT_SUCCESS: "payment.success",
  PAYMENT_FAILED: "payment.failed",
  PAYMENT_REFUND: "payment.refund",
  PAYMENT_REFUNDED: "payment.refunded",

  // Vendor events
  VENDOR_ACCEPTED: "vendor.accepted",
  VENDOR_REJECTED: "vendor.rejected",

  // Delivery events
  DELIVERY_ASSIGNED: "delivery.assigned",
  DELIVERY_FAILED: "delivery.failed",

  // saga events
  SAGA_TIMEOUT: "saga.timeout"
};
