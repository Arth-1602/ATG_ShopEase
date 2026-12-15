const User = require("../models/User");

/**
 * Protects routes that require an authenticated customer session.
 */
async function requireAuth(req, res, next) {
  try {
    if (!req.session || !req.session.userId) {
      return res.status(401).json({
        ok: false,
        message: "Authentication required. Please sign in.",
      });
    }

    const user = await User.findById(req.session.userId);
    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({
        ok: false,
        message: "Session is no longer valid. Please sign in again.",
      });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { requireAuth };
