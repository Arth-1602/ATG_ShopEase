/**
 * ShopEase Cart Page Logic (cart.js)
 */

document.addEventListener("DOMContentLoaded", () => {
  const { formatINR, getProductById, calculateShipping, FREE_SHIPPING_THRESHOLD_INR } =
    window.ShopEaseData;
  const { getCart, updateCartQuantity, removeFromCart } = window.ShopEaseStorage;
  const { escapeHTML, showToast } = window.ShopEaseUI;

  const cartHost = document.getElementById("cart-host");

  function renderCart() {
    const rawCart = getCart();
    const resolvedItems = rawCart
      .map((entry) => {
        const product = getProductById(entry.productId);
        if (!product) return null;
        const qty = Math.min(Math.max(1, entry.quantity), Math.max(1, product.stock));
        return {
          product,
          quantity: qty,
          lineTotal: product.price * qty,
        };
      })
      .filter(Boolean);

    if (resolvedItems.length === 0) {
      cartHost.innerHTML = `
        <div class="state-box">
          <div class="state-box__icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
          </div>
          <h2 class="state-box__title">Your cart is empty</h2>
          <p class="state-box__text">Looks like you haven't added any items yet. Explore our catalogue to get started.</p>
          <a href="products.html" class="btn btn-primary">Continue Shopping</a>
        </div>
      `;
      return;
    }

    const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const shipping = calculateShipping(subtotal);
    const total = subtotal + shipping;
    const totalCount = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);

    cartHost.innerHTML = `
      <div class="split-layout">
        <div class="cart-list">
          ${resolvedItems
            .map(
              ({ product, quantity, lineTotal }) => `
            <article class="cart-item">
              <a href="product-details.html?id=${encodeURIComponent(product.id)}">
                <img src="${escapeHTML(product.images[0])}" alt="${escapeHTML(product.name)}" class="cart-item__img" />
              </a>

              <div>
                <h2 class="cart-item__title">
                  <a href="product-details.html?id=${encodeURIComponent(product.id)}">${escapeHTML(product.name)}</a>
                </h2>
                <div class="cart-item__meta">
                  ${escapeHTML(product.category)} &bull; Unit Price: ${formatINR(product.price)}
                </div>

                <div class="cart-item__controls">
                  <div class="qty-selector" aria-label="Quantity for ${escapeHTML(product.name)}">
                    <button type="button" data-qty-dec="${escapeHTML(product.id)}" aria-label="Decrease quantity">-</button>
                    <input
                      type="number"
                      value="${quantity}"
                      min="1"
                      max="${product.stock}"
                      data-qty-input="${escapeHTML(product.id)}"
                      aria-label="Quantity"
                    />
                    <button type="button" data-qty-inc="${escapeHTML(product.id)}" aria-label="Increase quantity">+</button>
                  </div>

                  <button type="button" class="btn btn-danger-outline btn-sm" data-remove-item="${escapeHTML(product.id)}">
                    Remove
                  </button>
                </div>
              </div>

              <div class="cart-item__total">
                <span class="text-muted" style="font-size: 0.8rem; font-weight: 500;">Line Total</span>
                <span>${formatINR(lineTotal)}</span>
              </div>
            </article>
          `
            )
            .join("")}
        </div>

        <aside class="summary-card" aria-label="Order summary">
          <h2 class="summary-card__title">Order Summary</h2>
          <div class="summary-row">
            <span>Subtotal (${totalCount} ${totalCount === 1 ? "item" : "items"})</span>
            <span>${formatINR(subtotal)}</span>
          </div>
          <div class="summary-row">
            <span>Shipping</span>
            <span>${shipping === 0 ? "Free" : formatINR(shipping)}</span>
          </div>
          ${
            shipping > 0
              ? `<p class="form-hint" style="margin-top: 0;">Add ${formatINR(FREE_SHIPPING_THRESHOLD_INR - subtotal)} more for free shipping.</p>`
              : `<p class="form-hint" style="margin-top: 0; color: var(--color-success);">You qualify for free shipping.</p>`
          }
          <div class="summary-row summary-row--total">
            <span>Estimated Total</span>
            <span>${formatINR(total)}</span>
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

    // Wire quantity buttons & remove actions
    cartHost.querySelectorAll("[data-qty-dec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-dec");
        const input = cartHost.querySelector(`[data-qty-input="${id}"]`);
        const next = Math.max(0, (Number(input.value) || 1) - 1);
        const res = updateCartQuantity(id, next);
        if (!res.ok && res.message) showToast(res.message, "error");
        renderCart();
      });
    });

    cartHost.querySelectorAll("[data-qty-inc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-qty-inc");
        const input = cartHost.querySelector(`[data-qty-input="${id}"]`);
        const next = (Number(input.value) || 1) + 1;
        const res = updateCartQuantity(id, next);
        if (!res.ok && res.message) showToast(res.message, "error");
        renderCart();
      });
    });

    cartHost.querySelectorAll("[data-qty-input]").forEach((input) => {
      input.addEventListener("change", () => {
        const id = input.getAttribute("data-qty-input");
        const res = updateCartQuantity(id, Number(input.value));
        if (!res.ok && res.message) showToast(res.message, "error");
        renderCart();
      });
    });

    cartHost.querySelectorAll("[data-remove-item]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-remove-item");
        removeFromCart(id);
        showToast("Item removed from cart.");
        renderCart();
      });
    });
  }

  renderCart();
});
