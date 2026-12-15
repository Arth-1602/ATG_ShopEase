const mongoose = require("mongoose");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
const PHONE_REGEX = /^\d{10}$/;
const PIN_REGEX = /^\d{6}$/;

const SHIPPING_FEE_INR = 49;
const FREE_SHIPPING_THRESHOLD_INR = 999;

function calculateShipping(subtotal) {
  if (subtotal <= 0) return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD_INR ? 0 : SHIPPING_FEE_INR;
}

/**
 * Strips MongoDB operator keys ($gt, $ne, etc.) and dotted keys to prevent NoSQL injection.
 */
function sanitizeInput(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeInput);
  }
  if (value && typeof value === "object") {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith("$") || key.includes(".")) continue;
      clean[key] = sanitizeInput(val);
    }
    return clean;
  }
  return value;
}

function sanitizeMiddleware(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeInput(req.body);
  }
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeInput(req.query);
  }
  next();
}

function isValidObjectId(id) {
  return typeof id === "string" && mongoose.Types.ObjectId.isValid(id);
}

function validatePositiveInt(value, max = 100) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > max) return null;
  return num;
}

function validateShippingAddress(raw) {
  const errors = [];
  const fullName = String(raw?.fullName || "").trim();
  const phone = String(raw?.phone || "").trim();
  const address = String(raw?.address || "").trim();
  const city = String(raw?.city || "").trim();
  const state = String(raw?.state || "").trim();
  const pinCode = String(raw?.pinCode || "").trim();

  if (fullName.length < 2) errors.push("Recipient full name is required.");
  if (!PHONE_REGEX.test(phone)) errors.push("Phone number must be 10 digits.");
  if (address.length < 8) errors.push("Complete street address is required.");
  if (city.length < 2) errors.push("City is required.");
  if (state.length < 2) errors.push("State is required.");
  if (!PIN_REGEX.test(pinCode)) errors.push("PIN code must be 6 digits.");

  return {
    valid: errors.length === 0,
    errors,
    data: { fullName, phone, address, city, state, pinCode },
  };
}

module.exports = {
  EMAIL_REGEX,
  PASSWORD_POLICY_REGEX,
  SHIPPING_FEE_INR,
  FREE_SHIPPING_THRESHOLD_INR,
  calculateShipping,
  sanitizeMiddleware,
  isValidObjectId,
  validatePositiveInt,
  validateShippingAddress,
};
