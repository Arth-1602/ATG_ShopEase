const crypto = require("crypto");
const Cart = require("../models/Cart");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { calculateShipping, validateShippingAddress } = require("../utils/validators");

const ALLOWED_PAYMENT_METHODS = new Set(["Cash on Delivery", "Simulated Demo Payment"]);

function createHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Creates a verified order on the server from the user's MongoDB cart.
 * - Never trusts client prices, totals, or items.
 * - Atomically decrements stock with conditional updates ($gte) and rolls back
 *   any decrements if a later item fails.
 * - Clears the cart only after the order document is successfully saved.
 */
async function createOrderFromCart(userId, payload) {
  const shippingCheck = validateShippingAddress(payload?.shippingAddress);
  if (!shippingCheck.valid) {
    throw createHttpError(400, shippingCheck.errors[0]);
  }

  const paymentMethod = String(payload?.paymentMethod || "").trim();
  if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
    throw createHttpError(400, "Select a valid payment method (Cash on Delivery or Simulated Demo Payment).");
  }

  const cart = await Cart.findOne({ user: userId });
  if (!cart || cart.items.length === 0) {
    throw createHttpError(400, "Your cart is empty.");
  }

  // Load authoritative product records from MongoDB
  const productIds = cart.items.map((i) => i.product);
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const orderItems = [];
  for (const cartItem of cart.items) {
    const product = productMap.get(cartItem.product.toString());
    if (!product || !product.isActive) {
      throw createHttpError(400, "One or more items in your cart are no longer available.");
    }
    if (cartItem.quantity < 1 || !Number.isInteger(cartItem.quantity)) {
      throw createHttpError(400, `Invalid quantity for "${product.name}".`);
    }
    if (product.stock < cartItem.quantity) {
      throw createHttpError(
        400,
        product.stock === 0
          ? `"${product.name}" is out of stock.`
          : `Only ${product.stock} unit(s) of "${product.name}" remain in stock.`
      );
    }

    const lineTotal = product.price * cartItem.quantity;
    orderItems.push({
      product: product._id,
      name: product.name,
      image: product.images[0],
      unitPrice: product.price,
      quantity: cartItem.quantity,
      lineTotal,
    });
  }

  const subtotal = orderItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const shippingCost = calculateShipping(subtotal);
  const totalAmount = subtotal + shippingCost;
  const paymentStatus =
    paymentMethod === "Simulated Demo Payment" ? "Simulated Paid (Demo)" : "Pending (COD)";

  // Consistency-safe atomic stock reservation with rollback on partial failure
  const decremented = [];
  try {
    for (const item of orderItems) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.product, isActive: true, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { new: true }
      );
      if (!updated) {
        throw createHttpError(409, `Insufficient stock for "${item.name}". Please review your cart.`);
      }
      decremented.push({ productId: item.product, quantity: item.quantity });
    }

    const orderNumber = `SE-${Date.now().toString().slice(-6)}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const now = new Date();
    const estimatedDeliveryDate = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

    const order = await Order.create({
      orderNumber,
      user: userId,
      items: orderItems,
      shippingAddress: shippingCheck.data,
      subtotal,
      shippingCost,
      totalAmount,
      paymentMethod,
      paymentStatus,
      orderStatus: "Confirmed",
      trackingSource: "Internal MVP Tracking",
      estimatedDeliveryDate,
      trackingEvents: [
        {
          milestone: "order_placed",
          label: "Order placed",
          description: "Your order has been received by ShopEase.",
          location: "",
          timestamp: now,
        },
        {
          milestone: "order_confirmed",
          label: "Order confirmed",
          description: "Order details verified and queued for packing.",
          location: "",
          timestamp: now,
        },
      ],
    });

    // Clear cart ONLY after successful order creation
    cart.items = [];
    await cart.save();

    return order;
  } catch (err) {
    // Roll back stock decrements if order creation failed
    for (const entry of decremented) {
      await Product.updateOne(
        { _id: entry.productId },
        { $inc: { stock: entry.quantity } }
      ).catch(() => {});
    }
    throw err;
  }
}

module.exports = { createOrderFromCart };
