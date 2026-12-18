const express = require("express");
const orderController = require("../controllers/orderController");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.post("/", orderController.createOrder);
router.get("/", orderController.listMyOrders);
router.get("/:id", orderController.getMyOrderById);
router.get("/:id/tracking", orderController.getMyOrderTracking);

// Admin-only internal MVP tracking updates
router.patch("/:id/tracking", requireAdmin, orderController.adminUpdateTracking);
router.patch("/:id/delivery-partner", requireAdmin, orderController.adminAssignDeliveryPartner);

module.exports = router;
