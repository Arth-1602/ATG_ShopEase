const express = require("express");
const returnController = require("../controllers/returnController");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.post("/", returnController.createReturnRequest);
router.get("/", returnController.listMyReturns);
router.get("/:id", returnController.getMyReturnById);

// Admin-only return & refund updates
router.patch("/:id/status", requireAdmin, returnController.updateReturnStatus);
router.patch("/:id/refund", requireAdmin, returnController.updateRefundStatus);

module.exports = router;
