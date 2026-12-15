/**
 * ShopEase Authentication Forms Logic (auth.js)
 * Connects login.html and register.html to /api/auth/login and /api/auth/register.
 */

document.addEventListener("DOMContentLoaded", () => {
  const { login, register } = window.ShopEaseStorage;
  const { showToast } = window.ShopEaseUI;

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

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

  function showServerAlert(message) {
    const alertEl = document.getElementById("auth-alert");
    if (!alertEl) return;
    if (!message) {
      alertEl.classList.add("hidden");
      alertEl.textContent = "";
    } else {
      alertEl.classList.remove("hidden");
      alertEl.textContent = message;
    }
  }

  // Login Form
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showServerAlert("");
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

      try {
        await login(email, password);
        showToast("Signed in successfully.", "success");
        const redirect = new URLSearchParams(window.location.search).get("redirect");
        window.location.href = redirect && !redirect.startsWith("http") ? redirect : "account.html";
      } catch (err) {
        showServerAlert(err.message || "Unable to sign in.");
        submitBtn.disabled = false;
        submitBtn.textContent = "Sign In";
      }
    });
  }

  // Registration Form
  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      showServerAlert("");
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

      try {
        await register(name, email, password);
        showToast("Account created successfully.", "success");
        window.location.href = "account.html";
      } catch (err) {
        showServerAlert(err.message || "Unable to create account.");
        submitBtn.disabled = false;
        submitBtn.textContent = "Create Account";
      }
    });
  }
});
