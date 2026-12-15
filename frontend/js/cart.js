/**
 * ShopEase Cart Page Logic (cart.js)
 * Loads and updates the authenticated user's MongoDB-backed cart.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const { formatINR } = window.ShopEaseAPI;
  const { init, getUser, fetchCart, updateCartQuantity, removeFromCart } = window.ShopEaseStorage;
  const { escapeHTML, showToast } = window.ShopEaseUI;

  const cartHost = document.getElementById("cart-host");
  cartHost.innerHTML = `<div class="skeleton" style="height: 240px;"></div>`;

  await init();
  const user = getUser();

  if (!user) {
    cartHost.innerHTML = `
      <div class="state-box">
        <h2 class="state-box__title">Sign in to view your cart</h2>
        <p class="state-box__text">ShopEase saves your cart securely to your account so it persists across devices and refreshes.</p>
        <div style="display: flex; gap: var(--space-3); justify-content: center; flex-wrap: wrap;">
          <a href="login.html?redirect=cart.html" class="btn btn-primary">Sign In</a>
          <a href="register.html" class="btn btn-secondary">Create Account</a>
        </div>
      </div>
    `;
    return;
  }

  function renderCart(cart) {
    if (!cart || !cart.items || cart.items.length === 0) {
      cartHost.innerHTML = `
        <div class="state-box">
          <h2 class="state-box__title">Your cart is empty</h2>
          <p class="state-box__text">Looks like you haven't added any items yet. Explore our catalogue to get started.</p>
          <a href="products.html" class="btn btn-primary">Continue Shopping</a>
        </div>
      `;
      return;
    }

    const { items, itemCount, subtotal, shippingCost, totalAmount, freeShippingThreshold } = cart;

    cartHost.innerHTML = `
      <div class="split-layout">
        <div class="cart-list">
          ${items
            .map(
              (item) => `
            <article class="cart-item">
              <a href="product-details.html?id=${encodeURIComponent(item.productId)}">
                <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" class="cart-item__img" />
              </a>

              <div>
                <h2 class="cart-item__title">
                  <a href="product-details.html?id=${encodeURIComponent(item.productId)}">${escapeHTML(item.name)}</a>
                </h2>
                <div class="cart-item__meta">
                  ${escapeHTML(item.category)} &bull; Unit Price: ${formatINR(item.unitPrice)}
                </div>

                <div class="cart-item__controls">
                  <div class="qty-selector" aria-label="Quantity for ${escapeHTML(item.name)}">
                    <button type="button" data-qty-dec="${escapeHTML(item.productId)}" aria-label="Decrease quantity">-</button>
                    <input
                      type="number"
                      value="${item.quantity}"
                      min="1"
                      max="${item.stock}"
                      data-qty-input="${escapeHTML(item.productId)}"
                      aria-label="Quantity"
                    />
                    <button type="button" data-qty-inc="${escapeHTML(item.productId)}" aria-label="Increase quantity">+</button>
                  </div>

                  <button type="button" class="btn btn-danger-outline btn-sm" data-remove-item="${escapeHTML(item.productId)}">
                    Remove
                  </button>
                </div>
              </div>

              <div class="cart-item__total">
                <span class="text-muted" style="font-size: 0.8rem; font-weight: 500;">Line Total</span>
                <span>${formatINR(item.lineTotal)}</span>
              </div>
            </article>
          `
            )
            .join("")}
        </div>

        <aside class="summary-card" aria-label="Order summary">
          <h2 class="summary-card__title">Order Summary</h2>
          <div class="summary-row">
            <span>Subtotal (${itemCount} ${itemCount === 1 ? "item" : "items"})</span>
            <span>${formatINR(subtotal)}</span>
          </div>
          <div class="summary-row">
            <span>Shipping</span>
            <span>${shippingCost === 0 ? "Free" : formatINR(shippingCost)}</span>
          </div>
          ${
            shippingCost > 0
              ? `<p class="form-hint" style="margin-top: 0;">Add ${formatINR(freeShippingThreshold - subtotal)} more for free shipping.</p>`
              : `<p class="form-hint" style="margin-top: 0; color: var(--color-success);">You qualify for free shipping.</p>`
          }
          <div class="summary-row summary-row--total">
            <span>Total</span>
            <span>${formatINR(totalAmount)}</span>
          </div>

          <a href="checkout.html" class="btn btn-primary btn-lg btn-block" style="margin-top: var(--space-4);">
            Proceed to Checkout
          </a>
          <a href="products.html" class="btn btn-secondary btn-block" style="margin-top: var(--space-2);">
            Continue Shopping
          </a>
        </aside>
      </div>
    `;

    cartHost.querySelectorAll("[data-qty-dec]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-qty-dec");
        const input = cartHost.querySelector(`[data-qty-input="${id}"]`);
        const next = (Number(input.value) || 1) - 1;
        try {
          const updated =
            next <= 0 ? await removeFromCart(id) : await updateCartQuantity(id, next);
          renderCart(updated);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    cartHost.querySelectorAll("[data-qty-inc]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-qty-inc");
        const input = cartHost.querySelector(`[data-qty-input="${id}"]`);
        const next = (Number(input.value) || 1) + 1;
        try {
          const updated = await updateCartQuantity(id, next);
          renderCart(updated);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });

    cartHost.querySelectorAll("[data-qty-input]").forEach((input) => {
      input.addEventListener("change", async () => {
        const id = input.getAttribute("data-qty-input");
        const next = Number(input.value);
        try {
          const updated =
            next <= 0 ? await removeFromCart(id) : await updateCartQuantity(id, next);
          renderCart(updated);
        } catch (err) {
          showToast(err.message, "error");
          const fresh = await fetchCart().catch(() => null);
          if (fresh) renderCart(fresh);
        }
      });
    });

    cartHost.querySelectorAll("[data-remove-item]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-remove-item");
        try {
          const updated = await removeFromCart(id);
          showToast("Item removed from cart.");
          renderCart(updated);
        } catch (err) {
          showToast(err.message, "error");
        }
      });
    });
  }

  try {
    const cart = await fetchCart();
    renderCart(cart);
  } catch (err) {
    cartHost.innerHTML = `
      <div class="state-box">
        <h2 class="state-box__title">Unable to load cart</h2>
        <p class="state-box__text">${escapeHTML(err.message)}</p>
      </div>
    `;
  }
});
