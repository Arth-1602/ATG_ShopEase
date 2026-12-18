const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    name: { type: String, required: true },
    image: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pinCode: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const trackingEventSchema = new mongoose.Schema(
  {
    milestone: {
      type: String,
      enum: [
        "order_placed",
        "order_confirmed",
        "processing",
        "shipped",
        "arrived_city",
        "out_for_delivery",
        "delivered",
      ],
      required: true,
    },
    label: { type: String, required: true },
    description: { type: String, required: true },
    location: { type: String, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const deliveryPartnerSchema = new mongoose.Schema(
  {
    partnerName: { type: String, trim: true, default: "" },
    carrierName: { type: String, trim: true, default: "" },
    contactPhone: { type: String, trim: true, default: "" },
    trackingRef: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
    },
    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },
    subtotal: { type: Number, required: true, min: 0 },
    shippingCost: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["Cash on Delivery", "Simulated Demo Payment"],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ["Pending (COD)", "Simulated Paid (Demo)"],
      required: true,
    },
    orderStatus: {
      type: String,
      enum: [
        "Pending",
        "Confirmed",
        "Processing",
        "Shipped",
        "Arrived in City",
        "Out for Delivery",
        "Delivered",
        "Cancelled",
      ],
      default: "Confirmed",
    },
    trackingSource: {
      type: String,
      default: "Internal MVP Tracking",
    },
    estimatedDeliveryDate: {
      type: Date,
      default: null,
    },
    deliveredAt: {
      type: Date,
      default: null,
    },
    trackingEvents: {
      type: [trackingEventSchema],
      default: [],
    },
    deliveryPartner: {
      type: deliveryPartnerSchema,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
