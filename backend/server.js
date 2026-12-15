require("dotenv").config();
const { connectDB } = require("./config/db");
const { createApp } = require("./app");

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;
const SESSION_SECRET = process.env.SESSION_SECRET;

async function startServer() {
  try {
    await connectDB(MONGODB_URI);
    console.log("Connected to MongoDB.");

    const app = createApp({
      mongoUrl: MONGODB_URI,
      sessionSecret: SESSION_SECRET,
    });

    app.listen(PORT, () => {
      console.log(`ShopEase server running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error("Failed to start ShopEase server:", err.message);
    process.exit(1);
  }
}

startServer();
