const rateLimit = require("express-rate-limit");

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test",
  message: {
    ok: false,
    message: "Too many authentication attempts. Please wait a few minutes and try again.",
  },
});

module.exports = { authLimiter };
