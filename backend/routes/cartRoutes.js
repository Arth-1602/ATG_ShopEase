const express = require("express");
const cartController = require("../controllers/cartController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);
router.get("/", cartController.getCart);
router.post("/items", cartController.addCartItem);
router.patch("/items/:productId", cartController.updateCartItem);
router.delete("/items/:productId", cartController.removeCartItem);

module.exports = router;
