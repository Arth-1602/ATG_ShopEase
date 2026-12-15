const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { ensureCsrfToken } = require("../middleware/csrf");
const { EMAIL_REGEX, PASSWORD_POLICY_REGEX } = require("../utils/validators");

const BCRYPT_ROUNDS = 12;

function getCsrfToken(req, res) {
  const token = ensureCsrfToken(req);
  res.json({ ok: true, csrfToken: token });
}

async function register(req, res, next) {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ ok: false, message: "Name must be between 2 and 80 characters." });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ ok: false, message: "Please provide a valid email address." });
    }
    if (!PASSWORD_POLICY_REGEX.test(password)) {
      return res.status(400).json({
        ok: false,
        message: "Password must be at least 8 characters and include at least 1 letter and 1 number.",
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        ok: false,
        message: "Unable to create account with that email. Try signing in instead.",
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await User.create({ name, email, passwordHash, role: "customer" });

    req.session.regenerate((regenErr) => {
      if (regenErr) return next(regenErr);
      req.session.userId = user._id.toString();
      const csrfToken = ensureCsrfToken(req);
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        res.status(201).json({
          ok: true,
          message: "Account created successfully.",
          user: { id: user._id, name: user.name, email: user.email, role: user.role },
          csrfToken,
        });
      });
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({ ok: false, message: "Valid email and password are required." });
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return res.status(401).json({ ok: false, message: "Invalid email or password." });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ ok: false, message: "Invalid email or password." });
    }

    req.session.regenerate((regenErr) => {
      if (regenErr) return next(regenErr);
      req.session.userId = user._id.toString();
      const csrfToken = ensureCsrfToken(req);
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        res.json({
          ok: true,
          message: "Signed in successfully.",
          user: { id: user._id, name: user.name, email: user.email, role: user.role },
          csrfToken,
        });
      });
    });
  } catch (err) {
    next(err);
  }
}

function logout(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("shopease.sid");
    res.json({ ok: true, message: "Signed out successfully." });
  });
}

function me(req, res) {
  const csrfToken = ensureCsrfToken(req);
  res.json({
    ok: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    },
    csrfToken,
  });
}

module.exports = { getCsrfToken, register, login, logout, me };
