require("dotenv").config();
const mongoose = require("mongoose");
const { connectDB } = require("../config/db");
const Product = require("../models/Product");
const { SEED_PRODUCTS } = require("./seedData");

async function seedProducts() {
  for (const item of SEED_PRODUCTS) {
    await Product.findOneAndUpdate(
      { sku: item.sku },
      { $set: item },
      { upsert: true, new: true, runValidators: true }
    );
  }
  return SEED_PRODUCTS.length;
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      const count = await seedProducts();
      console.log(`Seeded ${count} demo products into MongoDB.`);
    } catch (err) {
      console.error("Failed to seed products:", err.message);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}

module.exports = { seedProducts };
