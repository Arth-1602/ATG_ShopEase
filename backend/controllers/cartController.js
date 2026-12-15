const Cart = require("../models/Cart");
const Product = require("../models/Product");
const {
  calculateShipping,
  isValidObjectId,
  validatePositiveInt,
  FREE_SHIPPING_THRESHOLD_INR,
} = require("../utils/validators");

/**
 * Loads the user's cart from MongoDB and recalculates all unit prices,
 * line totals, subtotal, and shipping on the server from Product records.
 */
async function buildHydratedCart(userId) {
  const cart = await Cart.findOne({ user: userId }).populate("items.product").lean();
  if (!cart || !cart.items.length) {
    return {
      items: [],
      itemCount: 0,
      subtotal: 0,
      shippingCost: 0,
      totalAmount: 0,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD_INR,
    };
  }

  const items = [];
  for (const entry of cart.items) {
    const product = entry.product;
    if (!product || !product.isActive) continue;

    const quantity = Math.max(1, entry.quantity);
    const lineTotal = product.price * quantity;
    items.push({
      productId: product._id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      image: product.images[0],
      unitPrice: product.price,
      stock: product.stock,
      quantity,
      lineTotal,
    });
  }

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const shippingCost = calculateShipping(subtotal);
  const totalAmount = subtotal + shippingCost;

  return {
    items,
    itemCount,
    subtotal,
    shippingCost,
    totalAmount,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD_INR,
  };
}

async function getCart(req, res, next) {
  try {
    const cart = await buildHydratedCart(req.user._id);
    res.json({ ok: true, cart });
  } catch (err) {
    next(err);
  }
}

async function addCartItem(req, res, next) {
  try {
    const productId = String(req.body?.productId || "").trim();
    const quantity = validatePositiveInt(req.body?.quantity ?? 1, 50);

    if (!isValidObjectId(productId)) {
      return res.status(400).json({ ok: false, message: "Invalid product ID." });
    }
    if (!quantity) {
      return res.status(400).json({ ok: false, message: "Quantity must be a positive integer." });
    }

    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) {
      return res.status(404).json({ ok: false, message: "Product not found or unavailable." });
    }
    if (product.stock <= 0) {
      return res.status(400).json({ ok: false, message: "This product is currently out of stock." });
    }

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    const existing = cart.items.find((i) => i.product.toString() === productId);
    const nextQty = (existing ? existing.quantity : 0) + quantity;

    if (nextQty > product.stock) {
      return res.status(400).json({
        ok: false,
        message: `Only ${product.stock} unit(s) available in stock.`,
      });
    }

    if (existing) {
      existing.quantity = nextQty;
    } else {
      cart.items.push({ product: product._id, quantity });
    }

    await cart.save();
    const hydrated = await buildHydratedCart(req.user._id);
    res.status(200).json({
      ok: true,
      message: `Added ${quantity} × "${product.name}" to your cart.`,
      cart: hydrated,
    });
  } catch (err) {
    next(err);
  }
}

async function updateCartItem(req, res, next) {
  try {
    const productId = String(req.params.productId || "").trim();
    const quantity = validatePositiveInt(req.body?.quantity, 50);

    if (!isValidObjectId(productId)) {
      return res.status(400).json({ ok: false, message: "Invalid product ID." });
    }
    if (!quantity) {
      return res.status(400).json({ ok: false, message: "Quantity must be at least 1." });
    }

    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) {
      return res.status(404).json({ ok: false, message: "Product not found or unavailable." });
    }
    if (quantity > product.stock) {
      return res.status(400).json({
        ok: false,
        message: `Only ${product.stock} unit(s) available in stock.`,
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      return res.status(404).json({ ok: false, message: "Cart not found." });
    }

    const item = cart.items.find((i) => i.product.toString() === productId);
    if (!item) {
      return res.status(404).json({ ok: false, message: "Item not found in cart." });
    }

    item.quantity = quantity;
    await cart.save();

    const hydrated = await buildHydratedCart(req.user._id);
    res.json({ ok: true, message: "Cart updated.", cart: hydrated });
  } catch (err) {
    next(err);
  }
}

async function removeCartItem(req, res, next) {
  try {
    const productId = String(req.params.productId || "").trim();
    if (!isValidObjectId(productId)) {
      return res.status(400).json({ ok: false, message: "Invalid product ID." });
    }

    await Cart.updateOne(
      { user: req.user._id },
      { $pull: { items: { product: productId } } }
    );

    const hydrated = await buildHydratedCart(req.user._id);
    res.json({ ok: true, message: "Item removed from cart.", cart: hydrated });
  } catch (err) {
    next(err);
  }
}

module.exports = { getCart, addCartItem, updateCartItem, removeCartItem, buildHydratedCart };
