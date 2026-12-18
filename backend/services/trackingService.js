const Order = require("../models/Order");
const ReturnRequest = require("../models/ReturnRequest");

const RETURN_WINDOW_DAYS = 7;

const MILESTONE_DEFINITIONS = [
  {
    key: "order_placed",
    label: "Order placed",
    defaultDescription: "Order received by ShopEase.",
    orderStatus: "Pending",
  },
  {
    key: "order_confirmed",
    label: "Order confirmed",
    defaultDescription: "Order verified and ready for processing.",
    orderStatus: "Confirmed",
  },
  {
    key: "processing",
    label: "Processing / Packing",
    defaultDescription: "Items are being packed at our fulfillment desk.",
    orderStatus: "Processing",
  },
  {
    key: "shipped",
    label: "Shipped / In transit",
    defaultDescription: "Package handed over for transit.",
    orderStatus: "Shipped",
  },
  {
    key: "arrived_city",
    label: "Arrived in destination city",
    defaultDescription: "Package reached the destination city hub.",
    orderStatus: "Arrived in City",
  },
  {
    key: "out_for_delivery",
    label: "Out for delivery",
    defaultDescription: "Package is out for delivery to your address.",
    orderStatus: "Out for Delivery",
  },
  {
    key: "delivered",
    label: "Delivered successfully",
    defaultDescription: "Package delivered to the recipient.",
    orderStatus: "Delivered",
  },
];

const STATUS_TO_MILESTONE_INDEX = {
  Pending: 0,
  Confirmed: 1,
  Processing: 2,
  Shipped: 3,
  "Arrived in City": 4,
  "Out for Delivery": 5,
  Delivered: 6,
};

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function maskPhoneNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 4) return "";
  return `${"*".repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

/**
 * Builds the full 7-step tracking view, delivery partner view (only when assigned),
 * and return eligibility for an order.
 */
async function buildOrderTrackingView(orderDoc) {
  const order = typeof orderDoc.toObject === "function" ? orderDoc.toObject() : orderDoc;
  const events = Array.isArray(order.trackingEvents) ? order.trackingEvents : [];
  const eventMap = new Map(events.map((ev) => [ev.milestone, ev]));

  const isCancelled = order.orderStatus === "Cancelled";
  const currentIdx = isCancelled
    ? -1
    : STATUS_TO_MILESTONE_INDEX[order.orderStatus] ?? 1;

  const milestones = MILESTONE_DEFINITIONS.map((def, idx) => {
    const recorded = eventMap.get(def.key);
    let state = "pending";
    if (!isCancelled) {
      if (idx < currentIdx || (def.key === "delivered" && order.orderStatus === "Delivered")) {
        state = "completed";
      } else if (idx === currentIdx) {
        state = "current";
      }
    } else if (recorded) {
      state = "completed";
    }

    return {
      key: def.key,
      label: recorded?.label || def.label,
      description:
        state === "pending"
          ? "Awaiting update."
          : recorded?.description || def.defaultDescription,
      location: recorded?.location || "",
      timestamp: state === "pending" ? null : recorded?.timestamp || (idx <= 1 ? order.createdAt : null),
      state,
      completed: state === "completed",
      isCurrent: state === "current",
    };
  });

  // Delivery partner is returned ONLY when actual data exists
  let deliveryPartner = null;
  const dp = order.deliveryPartner;
  if (dp && (dp.partnerName || dp.carrierName || dp.contactPhone || dp.trackingRef)) {
    const validPhone = String(dp.contactPhone || "").replace(/[^\d+]/g, "");
    deliveryPartner = {
      partnerName: dp.partnerName || "",
      carrierName: dp.carrierName || "",
      maskedContact: validPhone ? maskPhoneNumber(validPhone) : "",
      contactHref: validPhone.length >= 10 ? `tel:${validPhone}` : "",
      trackingRef: dp.trackingRef || "",
      estimatedDeliveryDate: order.estimatedDeliveryDate || null,
    };
  }

  // Return eligibility: Delivered + within RETURN_WINDOW_DAYS + items not already returned
  const existingReturns = await ReturnRequest.find({ order: order._id })
    .sort({ createdAt: -1 })
    .lean();
  const returnedProductIds = new Set(existingReturns.map((r) => r.item.product.toString()));

  const deliveredAt = order.deliveredAt ? new Date(order.deliveredAt) : null;
  const deadline = deliveredAt
    ? new Date(deliveredAt.getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000)
    : null;
  const withinWindow =
    order.orderStatus === "Delivered" &&
    deadline !== null &&
    Date.now() <= deadline.getTime();

  const eligibleItems = withinWindow
    ? order.items
        .filter((item) => !returnedProductIds.has(item.product.toString()))
        .map((item) => ({
          productId: item.product,
          name: item.name,
          image: item.image,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }))
    : [];

  return {
    orderId: order._id,
    orderNumber: order.orderNumber,
    orderStatus: order.orderStatus,
    trackingSource: order.trackingSource || "Internal MVP Tracking",
    createdAt: order.createdAt,
    estimatedDeliveryDate: order.estimatedDeliveryDate || null,
    deliveredAt: order.deliveredAt || null,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    totalAmount: order.totalAmount,
    shippingAddress: order.shippingAddress,
    items: order.items,
    milestones,
    progressPercent: isCancelled
      ? 0
      : Math.round((currentIdx / (MILESTONE_DEFINITIONS.length - 1)) * 100),
    deliveryPartner,
    returnPolicy: {
      windowDays: RETURN_WINDOW_DAYS,
      deadline,
      isDelivered: order.orderStatus === "Delivered",
      withinWindow,
      canRequestReturn: eligibleItems.length > 0,
      eligibleItems,
    },
    returns: existingReturns,
  };
}

/**
 * Admin-only: Advance or record an order tracking milestone.
 */
async function updateOrderMilestone(orderId, { milestone, description, location }) {
  const defIndex = MILESTONE_DEFINITIONS.findIndex((m) => m.key === milestone);
  if (defIndex === -1) {
    throw createHttpError(400, "Invalid tracking milestone.");
  }

  const order = await Order.findById(orderId);
  if (!order) {
    throw createHttpError(404, "Order not found.");
  }
  if (order.orderStatus === "Cancelled") {
    throw createHttpError(400, "Cancelled orders cannot be updated.");
  }

  const def = MILESTONE_DEFINITIONS[defIndex];
  const now = new Date();
  const cleanDesc = String(description || def.defaultDescription).trim();
  const cleanLoc = String(location || "").trim();

  const existingIdx = order.trackingEvents.findIndex((e) => e.milestone === milestone);
  if (existingIdx >= 0) {
    order.trackingEvents[existingIdx].description = cleanDesc;
    order.trackingEvents[existingIdx].location = cleanLoc;
    order.trackingEvents[existingIdx].timestamp = now;
  } else {
    order.trackingEvents.push({
      milestone: def.key,
      label: def.label,
      description: cleanDesc,
      location: cleanLoc,
      timestamp: now,
    });
  }

  order.orderStatus = def.orderStatus;
  if (def.key === "delivered") {
    order.deliveredAt = order.deliveredAt || now;
  }

  await order.save();
  return buildOrderTrackingView(order);
}

/**
 * Admin-only: Assign or update delivery partner details.
 */
async function assignDeliveryPartner(orderId, { partnerName, carrierName, contactPhone, trackingRef }) {
  const order = await Order.findById(orderId);
  if (!order) {
    throw createHttpError(404, "Order not found.");
  }

  const cleanPartner = String(partnerName || "").trim();
  const cleanCarrier = String(carrierName || "").trim();
  const cleanPhone = String(contactPhone || "").trim();
  const cleanRef = String(trackingRef || "").trim();

  if (!cleanPartner && !cleanCarrier && !cleanRef) {
    throw createHttpError(400, "Provide delivery partner name, carrier, or tracking reference.");
  }

  order.deliveryPartner = {
    partnerName: cleanPartner,
    carrierName: cleanCarrier,
    contactPhone: cleanPhone,
    trackingRef: cleanRef,
  };

  await order.save();
  return buildOrderTrackingView(order);
}

module.exports = {
  MILESTONE_DEFINITIONS,
  RETURN_WINDOW_DAYS,
  buildOrderTrackingView,
  updateOrderMilestone,
  assignDeliveryPartner,
};
