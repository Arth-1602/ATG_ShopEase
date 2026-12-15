/**
 * ShopEase Authentication Forms Logic (auth.js)
 * Phase 1: Client-side validation, password policy checks, show/hide toggle,
 * and UI-only demo preview state (no fake secure auth or password storage).
 */

document.addEventListener("DOMContentLoaded", () => {
  const { setDemoUser } = window.ShopEaseStorage;
  const { showToast } = window.ShopEaseUI;

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

  // Password show/hide toggles
  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-toggle-password");
      const input = document.getElementById(targetId);
      if (!input) return;
      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
      btn.textContent = isPassword ? "Hide" : "Show";
      btn.setAttribute("aria-label", isPassword ? "Hide password" : "Show password");
    });
  });

  function setFieldError(inputId, errorId, message) {
    const input = document.getElementById(inputId);
    const errorEl = document.getElementById(errorId);
    if (input) input.classList.toggle("is-invalid", Boolean(message));
    if (errorEl) errorEl.textContent = message || "";
    return !message;
  }

  // Login Form
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-password").value;

      const emailValid = setFieldError(
        "login-email",
        "login-email-error",
        !email
          ? "Email address is required."
          : !EMAIL_REGEX.test(email)
          ? "Enter a valid email address."
          : ""
      );

      const passwordValid = setFieldError(
        "login-password",
        "login-password-error",
        !password ? "Password is required." : ""
      );

      if (!emailValid || !passwordValid) return;

      const submitBtn = document.getElementById("login-submit-btn");
      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in...";

      const displayName = email.split("@")[0].replace(/[._-]+/g, " ");
      const formattedName = displayName.replace(/\b\w/g, (c) => c.toUpperCase());
      setDemoUser({ name: formattedName || "Customer", email });

      showToast("Signed in (Phase 1 UI preview).", "success");
      const redirect = new URLSearchParams(window.location.search).get("redirect");
      window.location.href = redirect || "account.html";
    });
  }

  // Registration Form
  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    registerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("reg-name").value.trim();
      const email = document.getElementById("reg-email").value.trim();
      const password = document.getElementById("reg-password").value;
      const confirm = document.getElementById("reg-confirm").value;

      const nameValid = setFieldError(
        "reg-name",
        "reg-name-error",
        !name
          ? "Full name is required."
          : name.length < 2
          ? "Name must be at least 2 characters."
          : ""
      );

      const emailValid = setFieldError(
        "reg-email",
        "reg-email-error",
        !email
          ? "Email address is required."
          : !EMAIL_REGEX.test(email)
          ? "Enter a valid email address."
          : ""
      );

      const passwordValid = setFieldError(
        "reg-password",
        "reg-password-error",
        !password
          ? "Password is required."
          : !PASSWORD_POLICY_REGEX.test(password)
          ? "Use at least 8 characters with 1 letter and 1 number."
          : ""
      );

      const confirmValid = setFieldError(
        "reg-confirm",
        "reg-confirm-error",
        !confirm
          ? "Please confirm your password."
          : confirm !== password
          ? "Passwords do not match."
          : ""
      );

      if (!nameValid || !emailValid || !passwordValid || !confirmValid) return;

      const submitBtn = document.getElementById("register-submit-btn");
      submitBtn.disabled = true;
      submitBtn.textContent = "Creating account...";

      setDemoUser({ name, email });
      showToast("Account preview created (Phase 1).", "success");
      window.location.href = "account.html";
    });
  }
});
