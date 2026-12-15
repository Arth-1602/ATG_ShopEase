const express = require("express");
const productController = require("../controllers/productController");

const router = express.Router();

router.get("/products", productController.listProducts);
router.get("/products/:id", productController.getProductById);
router.get("/categories", productController.listCategories);

module.exports = router;
