const Order = require("../models/Order");
const { createOrderFromCart } = require("../services/orderService");
const { isValidObjectId } = require("../utils/validators");

async function createOrder(req, res, next) {
  try {
    const order = await createOrderFromCart(req.user._id, req.body);
    res.status(201).json({
      ok: true,
      message: "Order placed successfully.",
      order,
    });
  } catch (err) {
    next(err);
  }
}

async function listMyOrders(req, res, next) {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ ok: true, orders });
  } catch (err) {
    next(err);
  }
}

async function getMyOrderById(req, res, next) {
  try {
    const id = String(req.params.id || "").trim();
    const query = isValidObjectId(id)
      ? { _id: id, user: req.user._id }
      : { orderNumber: id, user: req.user._id };

    const order = await Order.findOne(query).lean();
    if (!order) {
      return res.status(404).json({ ok: false, message: "Order not found." });
    }

    res.json({ ok: true, order });
  } catch (err) {
    next(err);
  }
}

module.exports = { createOrder, listMyOrders, getMyOrderById };
