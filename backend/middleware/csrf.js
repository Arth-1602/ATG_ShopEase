const crypto = require("crypto");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Ensures the current session has a CSRF token and returns it.
 */
function ensureCsrfToken(req) {
  if (!req.session) {
    throw new Error("Session middleware must be initialized before CSRF.");
  }
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  }
  return req.session.csrfToken;
}

/**
 * Protects state-changing API routes (POST, PATCH, PUT, DELETE)
 * using the Synchronizer Token Pattern bound to the user's session.
 */
function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const sessionToken = req.session?.csrfToken;
  const headerToken = req.get("x-csrf-token");

  if (!sessionToken || !headerToken || typeof headerToken !== "string") {
    return res.status(403).json({
      ok: false,
      message: "Invalid or missing security token. Please refresh and try again.",
    });
  }

  const a = Buffer.from(sessionToken, "utf8");
  const b = Buffer.from(headerToken, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({
      ok: false,
      message: "Security token mismatch. Please refresh and try again.",
    });
  }

  next();
}

module.exports = { ensureCsrfToken, csrfProtection };
