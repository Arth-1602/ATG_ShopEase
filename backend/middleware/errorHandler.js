/**
 * Central Express error handler.
 * Logs details server-side and returns safe, generic messages to clients.
 */
function notFoundHandler(_req, res) {
  res.status(404).json({
    ok: false,
    message: "Requested resource was not found.",
  });
}

function errorHandler(err, _req, res, _next) {
  if (process.env.NODE_ENV !== "test") {
    console.error("[ShopEase Error]", err.message);
  }

  if (err.name === "ValidationError") {
    const firstMsg = Object.values(err.errors || {})[0]?.message || "Invalid input provided.";
    return res.status(400).json({ ok: false, message: firstMsg });
  }

  if (err.code === 11000) {
    return res.status(409).json({ ok: false, message: "A record with that value already exists." });
  }

  if (err.name === "CastError") {
    return res.status(400).json({ ok: false, message: "Invalid identifier format." });
  }

  const status = err.statusCode || 500;
  const message =
    status >= 500
      ? "Something went wrong on our server. Please try again shortly."
      : err.message || "Request failed.";

  res.status(status).json({ ok: false, message });
}

module.exports = { notFoundHandler, errorHandler };
