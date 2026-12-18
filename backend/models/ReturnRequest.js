const mongoose = require("mongoose");

const RETURN_REASONS = [
  "Damaged product",
  "Defective product",
  "Wrong product received",
  "Missing item",
  "Incorrect size or variant",
  "Other permitted reason",
];

const RETURN_STATUSES = [
  "Return requested",
  "Request under review",
  "Approved",
  "Rejected",
  "Pickup scheduled",
  "Item picked up",
  "Quality inspection",
  "Refund initiated",
  "Refund completed",
];

const returnStatusEventSchema = new mongoose.Schema(
  {
    status: { type: String, enum: RETURN_STATUSES, required: true },
    description: { type: String, default: "" },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const returnItemSchema = new mongoose.Schema(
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

const refundSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, required: true },
    status: {
      type: String,
      enum: ["Pending", "Initiated", "Completed"],
      default: "Pending",
    },
    initiatedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    referenceId: { type: String, default: "" },
  },
  { _id: false }
);

const returnRequestSchema = new mongoose.Schema(
  {
    returnNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    item: {
      type: returnItemSchema,
      required: true,
    },
    reason: {
      type: String,
      enum: RETURN_REASONS,
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    evidenceImages: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: RETURN_STATUSES,
      default: "Return requested",
    },
    statusHistory: {
      type: [returnStatusEventSchema],
      default: [],
    },
    refund: {
      type: refundSchema,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ReturnRequest", returnRequestSchema);
module.exports.RETURN_REASONS = RETURN_REASONS;
module.exports.RETURN_STATUSES = RETURN_STATUSES;
