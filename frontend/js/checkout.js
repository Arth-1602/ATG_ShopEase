/**
 * ShopEase Checkout Logic (checkout.js)
 * Submits shipping address & payment method to POST /api/orders.
 * Server validates cart, stock, prices, and calculates final totals.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const { post, formatINR } = window.ShopEaseAPI;
  const { init, getUser, fetchCart, refreshSessionAndCart } = window.ShopEaseStorage;
  const { escapeHTML, showToast } = window.ShopEaseUI;

  const host = document.getElementById("checkout-host");
  host.innerHTML = `<div class="skeleton" style="height: 320px;"></div>`;

  await init();
  const user = getUser();

  if (!user) {
    host.innerHTML = `
      <div class="state-box">
        <h2 class="state-box__title">Sign in required for checkout</h2>
        <p class="state-box__text">Please sign in to your ShopEase account to place an order.</p>
        <a href="login.html?redirect=checkout.html" class="btn btn-primary">Sign In to Continue</a>
      </div>
    `;
    return;
  }

  let cart;
  try {
    cart = await fetchCart();
  } catch (err) {
    host.innerHTML = `
      <div class="state-box">
        <h2 class="state-box__title">Unable to load checkout</h2>
        <p class="state-box__text">${escapeHTML(err.message)}</p>
      </div>
    `;
    return;
  }

  if (!cart.items || cart.items.length === 0) {
    host.innerHTML = `
      <div class="state-box">
        <h2 class="state-box__title">No items to check out</h2>
        <p class="state-box__text">Add at least one available product to your cart before proceeding to checkout.</p>
        <a href="products.html" class="btn btn-primary">Browse Products</a>
      </div>
    `;
    return;
  }

  const { items, subtotal, shippingCost, totalAmount } = cart;

  host.innerHTML = `
    <div class="split-layout">
      <form id="checkout-form" class="card" style="padding: var(--space-6);" novalidate>
        <h2 class="summary-card__title">Shipping Information</h2>

        <div id="checkout-error-alert" class="alert alert-error hidden" style="margin-bottom: var(--space-4);" role="alert"></div>

        <div class="form-group">
          <label for="ship-name" class="form-label">Recipient full name <span class="required-mark">*</span></label>
          <input type="text" id="ship-name" class="form-input" placeholder="Aarav Sharma" value="${escapeHTML(user.name || "")}" required />
          <span class="form-error" id="ship-name-error"></span>
        </div>

        <div class="form-group">
          <label for="ship-phone" class="form-label">Phone number (10 digits) <span class="required-mark">*</span></label>
          <input type="tel" id="ship-phone" class="form-input" placeholder="9876543210" maxlength="10" required />
          <span class="form-error" id="ship-phone-error"></span>
        </div>

        <div class="form-group">
          <label for="ship-address" class="form-label">Street address <span class="required-mark">*</span></label>
          <textarea id="ship-address" class="form-textarea" rows="2" placeholder="House / Flat no., Building, Street, Locality" required></textarea>
          <span class="form-error" id="ship-address-error"></span>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label for="ship-city" class="form-label">City <span class="required-mark">*</span></label>
            <input type="text" id="ship-city" class="form-input" placeholder="Bengaluru" required />
            <span class="form-error" id="ship-city-error"></span>
          </div>

          <div class="form-group">
            <label for="ship-state" class="form-label">State <span class="required-mark">*</span></label>
            <input type="text" id="ship-state" class="form-input" placeholder="Karnataka" required />
            <span class="form-error" id="ship-state-error"></span>
          </div>
        </div>

        <div class="form-group">
          <label for="ship-pin" class="form-label">PIN / Postal code (6 digits) <span class="required-mark">*</span></label>
          <input type="text" id="ship-pin" class="form-input" placeholder="560001" maxlength="6" required />
          <span class="form-error" id="ship-pin-error"></span>
        </div>

        <h2 class="summary-card__title" style="margin-top: var(--space-6);">Payment Method</h2>

        <label class="payment-option">
          <input type="radio" name="paymentMethod" value="Cash on Delivery" checked />
          <div>
            <strong>Cash on Delivery (COD)</strong>
            <div class="form-hint">Pay when your order arrives.</div>
          </div>
        </label>

        <label class="payment-option">
          <input type="radio" name="paymentMethod" value="Simulated Demo Payment" />
          <div>
            <strong>Simulated Demo Payment (Test Flow)</strong>
            <div class="form-hint">Marks order as demo-paid for MVP testing. No real card or UPI details are collected.</div>
          </div>
        </label>

        <button type="submit" class="btn btn-primary btn-lg btn-block" id="place-order-btn" style="margin-top: var(--space-4);">
          Place Order (${formatINR(totalAmount)})
        </button>
      </form>

      <aside class="summary-card" aria-label="Checkout order summary">
        <h2 class="summary-card__title">Order Summary</h2>

        <div class="order-card__items" style="margin-bottom: var(--space-4);">
          ${items
            .map(
              (item) => `
            <div class="order-line">
              <span>${escapeHTML(item.name)} &times; ${item.quantity}</span>
              <strong>${formatINR(item.lineTotal)}</strong>
            </div>
          `
            )
            .join("")}
        </div>

        <div class="summary-row">
          <span>Subtotal</span>
          <span>${formatINR(subtotal)}</span>
        </div>
        <div class="summary-row">
          <span>Shipping</span>
          <span>${shippingCost === 0 ? "Free" : formatINR(shippingCost)}</span>
        </div>
        <div class="summary-row summary-row--total">
          <span>Final Total</span>
          <span>${formatINR(totalAmount)}</span>
        </div>

        <a href="cart.html" class="btn btn-secondary btn-block" style="margin-top: var(--space-4);">
          Back to Cart
        </a>
      </aside>
    </div>
  `;

  const form = document.getElementById("checkout-form");
  const submitBtn = document.getElementById("place-order-btn");
  const errorAlert = document.getElementById("checkout-error-alert");
  let isSubmitting = false;

  function validateField(inputId, errorId, validator) {
    const input = document.getElementById(inputId);
    const errorEl = document.getElementById(errorId);
    const val = input.value.trim();
    const message = validator(val);
    input.classList.toggle("is-invalid", Boolean(message));
    errorEl.textContent = message || "";
    return { valid: !message, value: val };
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    errorAlert.classList.add("hidden");

    const nameRes = validateField("ship-name", "ship-name-error", (v) =>
      !v ? "Recipient name is required." : v.length < 2 ? "Enter a valid full name." : ""
    );
    const phoneRes = validateField("ship-phone", "ship-phone-error", (v) =>
      !/^\d{10}$/.test(v) ? "Enter a valid 10-digit phone number." : ""
    );
    const addrRes = validateField("ship-address", "ship-address-error", (v) =>
      !v || v.length < 8 ? "Enter a complete street address." : ""
    );
    const cityRes = validateField("ship-city", "ship-city-error", (v) =>
      !v ? "City is required." : ""
    );
    const stateRes = validateField("ship-state", "ship-state-error", (v) =>
      !v ? "State is required." : ""
    );
    const pinRes = validateField("ship-pin", "ship-pin-error", (v) =>
      !/^\d{6}$/.test(v) ? "Enter a valid 6-digit PIN code." : ""
    );

    if (
      !nameRes.valid ||
      !phoneRes.valid ||
      !addrRes.valid ||
      !cityRes.valid ||
      !stateRes.valid ||
      !pinRes.valid
    ) {
      showToast("Please fix the highlighted shipping fields.", "error");
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Placing Order...";

    const paymentMethod =
      form.querySelector('input[name="paymentMethod"]:checked')?.value || "Cash on Delivery";

    try {
      const res = await post("/api/orders", {
        shippingAddress: {
          fullName: nameRes.value,
          phone: phoneRes.value,
          address: addrRes.value,
          city: cityRes.value,
          state: stateRes.value,
          pinCode: pinRes.value,
        },
        paymentMethod,
      });

      await refreshSessionAndCart();
      window.location.href = `orders.html?confirmed=${encodeURIComponent(res.order.orderNumber)}`;
    } catch (err) {
      errorAlert.textContent = err.message || "Could not place order. Please try again.";
      errorAlert.classList.remove("hidden");
      showToast(err.message || "Order failed.", "error");
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = `Place Order (${formatINR(totalAmount)})`;
    }
  });
});
