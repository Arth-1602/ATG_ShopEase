const mongoose = require("mongoose");

/**
 * Connects to MongoDB using the MONGODB_URI environment variable.
 * Fails fast if no URI is configured so missing config is obvious.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error("MONGODB_URI is not set. Check your .env file.");
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(uri);
  return mongoose.connection;
}

module.exports = { connectDB };
