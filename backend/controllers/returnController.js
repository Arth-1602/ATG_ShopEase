const crypto = require("crypto");
const Order = require("../models/Order");
const ReturnRequest = require("../models/ReturnRequest");
const { RETURN_REASONS, RETURN_STATUSES } = require("../models/ReturnRequest");
const { RETURN_WINDOW_DAYS } = require("../services/trackingService");
const { isValidObjectId, validatePositiveInt } = require("../utils/validators");

const ALLOWED_IMAGE_DATA_URL = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;
const MAX_EVIDENCE_IMAGES = 3;
const MAX_IMAGE_CHARS = 450000; // ~330KB binary per image

const REFUND_STATUSES = new Set(["Pending", "Initiated", "Completed"]);

function validateEvidenceImages(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw Object.assign(new Error("Evidence images must be an array."), { statusCode: 400 });
  }
  if (raw.length > MAX_EVIDENCE_IMAGES) {
    throw Object.assign(
      new Error(`You can upload up to ${MAX_EVIDENCE_IMAGES} evidence images.`),
      { statusCode: 400 }
    );
  }

  return raw.map((img) => {
    const str = String(img || "").trim();
    if (!ALLOWED_IMAGE_DATA_URL.test(str)) {
      throw Object.assign(
        new Error("Evidence images must be PNG, JPEG, or WEBP files."),
        { statusCode: 400 }
      );
    }
    if (str.length > MAX_IMAGE_CHARS) {
      throw Object.assign(
        new Error("Each evidence image must be 300KB or smaller."),
        { statusCode: 400 }
      );
    }
    return str;
  });
}

async function createReturnRequest(req, res, next) {
  try {
    const orderId = String(req.body?.orderId || "").trim();
    const productId = String(req.body?.productId || "").trim();
    const reason = String(req.body?.reason || "").trim();
    const description = String(req.body?.description || "").trim();
    const requestedQty = req.body?.quantity !== undefined ? validatePositiveInt(req.body.quantity, 50) : null;

    if (!isValidObjectId(orderId) || !isValidObjectId(productId)) {
      return res.status(400).json({ ok: false, message: "Valid order and product IDs are required." });
    }
    if (!RETURN_REASONS.includes(reason)) {
      return res.status(400).json({ ok: false, message: "Please select a valid return reason." });
    }

    const evidenceImages = validateEvidenceImages(req.body?.evidenceImages);

    const order = await Order.findOne({ _id: orderId, user: req.user._id });
    if (!order) {
      return res.status(404).json({ ok: false, message: "Order not found." });
    }
    if (order.orderStatus !== "Delivered" || !order.deliveredAt) {
      return res.status(400).json({
        ok: false,
        message: "Returns are only available after an order has been delivered.",
      });
    }

    const deadline = new Date(order.deliveredAt.getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000);
    if (Date.now() > deadline.getTime()) {
      return res.status(400).json({
        ok: false,
        message: `The ${RETURN_WINDOW_DAYS}-day return window for this order has expired.`,
      });
    }

    const orderItem = order.items.find((i) => i.product.toString() === productId);
    if (!orderItem) {
      return res.status(400).json({ ok: false, message: "Selected product is not part of this order." });
    }

    const quantity = requestedQty === null ? orderItem.quantity : requestedQty;
    if (!quantity || quantity > orderItem.quantity) {
      return res.status(400).json({
        ok: false,
        message: `Return quantity must be between 1 and ${orderItem.quantity}.`,
      });
    }

    // Prevent duplicate return requests for the same order item
    const existing = await ReturnRequest.findOne({
      order: order._id,
      user: req.user._id,
      "item.product": orderItem.product,
    });
    if (existing) {
      return res.status(409).json({
        ok: false,
        message: "A return request has already been submitted for this item.",
      });
    }

    // Server-calculated refund amount from immutable order item snapshot
    const refundAmount = orderItem.unitPrice * quantity;
    const refundMethod =
      order.paymentMethod === "Simulated Demo Payment"
        ? "Original Demo Payment Method"
        : "Store Credit / Bank Transfer (Demo)";

    const returnNumber = `RET-${Date.now().toString().slice(-6)}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const now = new Date();
    const returnRequest = await ReturnRequest.create({
      returnNumber,
      order: order._id,
      user: req.user._id,
      item: {
        product: orderItem.product,
        name: orderItem.name,
        image: orderItem.image,
        unitPrice: orderItem.unitPrice,
        quantity,
        lineTotal: refundAmount,
      },
      reason,
      description,
      evidenceImages,
      status: "Return requested",
      statusHistory: [
        {
          status: "Return requested",
          description: "Customer submitted return request.",
          timestamp: now,
        },
      ],
      refund: {
        amount: refundAmount,
        method: refundMethod,
        status: "Pending",
      },
    });

    res.status(201).json({
      ok: true,
      message: "Return request submitted successfully.",
      returnRequest,
    });
  } catch (err) {
    next(err);
  }
}

async function listMyReturns(req, res, next) {
  try {
    const returns = await ReturnRequest.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ ok: true, returns });
  } catch (err) {
    next(err);
  }
}

async function getMyReturnById(req, res, next) {
  try {
    const id = String(req.params.id || "").trim();
    const query = isValidObjectId(id)
      ? { _id: id, user: req.user._id }
      : { returnNumber: id, user: req.user._id };

    const returnRequest = await ReturnRequest.findOne(query).lean();
    if (!returnRequest) {
      return res.status(404).json({ ok: false, message: "Return request not found." });
    }
    res.json({ ok: true, returnRequest });
  } catch (err) {
    next(err);
  }
}

async function updateReturnStatus(req, res, next) {
  try {
    const id = String(req.params.id || "").trim();
    const status = String(req.body?.status || "").trim();
    const description = String(req.body?.description || "").trim();

    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, message: "Invalid return request ID." });
    }
    if (!RETURN_STATUSES.includes(status)) {
      return res.status(400).json({ ok: false, message: "Invalid return status." });
    }

    const ret = await ReturnRequest.findById(id);
    if (!ret) {
      return res.status(404).json({ ok: false, message: "Return request not found." });
    }

    const now = new Date();
    ret.status = status;
    ret.statusHistory.push({
      status,
      description: description || `Status updated to ${status}.`,
      timestamp: now,
    });

    if (status === "Refund initiated" && ret.refund.status === "Pending") {
      ret.refund.status = "Initiated";
      ret.refund.initiatedAt = now;
    } else if (status === "Refund completed") {
      ret.refund.status = "Completed";
      ret.refund.initiatedAt = ret.refund.initiatedAt || now;
      ret.refund.completedAt = now;
      ret.refund.referenceId =
        ret.refund.referenceId || `REF-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    }

    await ret.save();
    res.json({ ok: true, message: "Return status updated.", returnRequest: ret });
  } catch (err) {
    next(err);
  }
}

async function updateRefundStatus(req, res, next) {
  try {
    const id = String(req.params.id || "").trim();
    const status = String(req.body?.status || "").trim();
    const referenceId = String(req.body?.referenceId || "").trim();

    if (!isValidObjectId(id)) {
      return res.status(400).json({ ok: false, message: "Invalid return request ID." });
    }
    if (!REFUND_STATUSES.has(status)) {
      return res.status(400).json({ ok: false, message: "Invalid refund status." });
    }

    const ret = await ReturnRequest.findById(id);
    if (!ret) {
      return res.status(404).json({ ok: false, message: "Return request not found." });
    }
    if (ret.status === "Rejected") {
      return res.status(400).json({ ok: false, message: "Rejected return requests cannot be refunded." });
    }

    const now = new Date();
    ret.refund.status = status;
    if (referenceId) {
      ret.refund.referenceId = referenceId;
    }

    if (status === "Initiated") {
      ret.refund.initiatedAt = ret.refund.initiatedAt || now;
      if (ret.status !== "Refund initiated" && ret.status !== "Refund completed") {
        ret.status = "Refund initiated";
        ret.statusHistory.push({
          status: "Refund initiated",
          description: "Refund initiated by ShopEase.",
          timestamp: now,
        });
      }
    } else if (status === "Completed") {
      ret.refund.initiatedAt = ret.refund.initiatedAt || now;
      ret.refund.completedAt = now;
      ret.refund.referenceId =
        ret.refund.referenceId || `REF-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      if (ret.status !== "Refund completed") {
        ret.status = "Refund completed";
        ret.statusHistory.push({
          status: "Refund completed",
          description: `Refund completed (Ref: ${ret.refund.referenceId}).`,
          timestamp: now,
        });
      }
    }

    await ret.save();
    res.json({ ok: true, message: "Refund record updated.", returnRequest: ret });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createReturnRequest,
  listMyReturns,
  getMyReturnById,
  updateReturnStatus,
  updateRefundStatus,
};
