const path = require("path");
const express = require("express");
const helmet = require("helmet");
const session = require("express-session");
const MongoStore = require("connect-mongo");

const { sanitizeMiddleware } = require("./utils/validators");
const { csrfProtection } = require("./middleware/csrf");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const productRoutes = require("./routes/productRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const returnRoutes = require("./routes/returnRoutes");

/**
 * Creates and configures the Express application.
 */
function createApp({ mongoUrl, sessionSecret }) {
  if (!mongoUrl) {
    throw new Error("mongoUrl is required to initialize session store.");
  }
  if (!sessionSecret || sessionSecret.length < 16) {
    throw new Error("SESSION_SECRET must be set (at least 16 characters).");
  }

  const app = express();
  const isProd = process.env.NODE_ENV === "production";

  if (isProd) {
    app.set("trust proxy", 1);
  }

  // Security headers (CSP allows local scripts/styles/images)
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
        },
      },
    })
  );

  // Body parsing with size limit (supports validated small return evidence images)
  app.use(express.json({ limit: "2mb" }));
  app.use(sanitizeMiddleware);

  // Persistent MongoDB-backed sessions with HTTP-only cookies
  const sessionStore = MongoStore.create({
    mongoUrl,
    collectionName: "sessions",
    ttl: 7 * 24 * 60 * 60, // 7 days
  });
  app.locals.sessionStore = sessionStore;

  app.use(
    session({
      name: "shopease.sid",
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: sessionStore,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    })
  );

  // CSRF protection for all state-changing /api requests
  app.use("/api", csrfProtection);

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, status: "healthy" });
  });

  // API routes
  app.use("/api/auth", authRoutes);
  app.use("/api", productRoutes);
  app.use("/api/cart", cartRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/returns", returnRoutes);

  // Serve static frontend files on the same origin
  const frontendDir = path.join(__dirname, "..", "frontend");
  app.use(express.static(frontendDir));

  // API 404 & central error handling
  app.use("/api", notFoundHandler);

  // Fallback for unknown frontend HTML routes
  app.use((req, res) => {
    res.status(404).sendFile(path.join(frontendDir, "index.html"));
  });

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
