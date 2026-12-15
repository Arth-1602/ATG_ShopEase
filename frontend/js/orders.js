/**
 * ShopEase Orders & Confirmation Logic (orders.js)
 */

document.addEventListener("DOMContentLoaded", () => {
  const { formatINR } = window.ShopEaseData;
  const { getDemoOrders, getLastOrderNumber, clearLastOrderNumber } = window.ShopEaseStorage;
  const { escapeHTML } = window.ShopEaseUI;

  const confirmHost = document.getElementById("order-confirmation-host");
  const listHost = document.getElementById("orders-list-host");

  const params = new URLSearchParams(window.location.search);
  const confirmedParam = params.get("confirmed") || getLastOrderNumber();
  const orders = getDemoOrders();

  if (confirmedParam) {
    const matched = orders.find((o) => o.orderNumber === confirmedParam);
    if (matched) {
      confirmHost.innerHTML = `
        <div class="alert alert-success" style="margin-bottom: var(--space-6); padding: var(--space-5); display: block;">
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2); margin-bottom: var(--space-2);">
            <strong style="font-size: 1.1rem;">Order Confirmed (Prototype): #${escapeHTML(matched.orderNumber)}</strong>
            <span class="badge badge-success">${escapeHTML(matched.orderStatus)}</span>
          </div>
          <p style="margin: 0 0 var(--space-2);">
            Thank you, ${escapeHTML(matched.shippingAddress.fullName)}. Your demo order total of <strong>${formatINR(matched.totalAmount)}</strong> (${escapeHTML(matched.paymentMethod)} &mdash; ${escapeHTML(matched.paymentStatus)}) has been recorded locally.
          </p>
          <a href="products.html" class="btn btn-primary btn-sm" style="margin-top: var(--space-2);">Continue Shopping</a>
        </div>
      `;
      clearLastOrderNumber();
    }
  }

  if (orders.length === 0) {
    listHost.innerHTML = `
      <div class="state-box">
        <div class="state-box__icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>
        </div>
        <h2 class="state-box__title">No orders yet</h2>
        <p class="state-box__text">When you place a demo order at checkout, it will appear here in your order history.</p>
        <a href="products.html" class="btn btn-primary">Start Shopping</a>
      </div>
    `;
    return;
  }

  listHost.innerHTML = orders
    .map((order) => {
      const dateStr = new Date(order.createdAt).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });

      return `
        <article class="order-card">
          <div class="order-card__header">
            <div>
              <strong style="color: var(--color-navy); font-size: 1.05rem;">Order #${escapeHTML(order.orderNumber)}</strong>
              <div class="text-muted" style="font-size: 0.85rem;">Placed on ${escapeHTML(dateStr)}</div>
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center;">
              <span class="badge badge-neutral">${escapeHTML(order.paymentMethod)}: ${escapeHTML(order.paymentStatus)}</span>
              <span class="badge badge-primary">${escapeHTML(order.orderStatus)}</span>
            </div>
          </div>

          <div class="order-card__items">
            ${order.items
              .map(
                (item) => `
              <div class="order-line">
                <span>${escapeHTML(item.name)} &times; ${item.quantity} (${formatINR(item.unitPrice)} each)</span>
                <strong>${formatINR(item.lineTotal)}</strong>
              </div>
            `
              )
              .join("")}
          </div>

          <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--color-border);">
            <div class="text-secondary" style="font-size: 0.875rem;">
              Ship to: ${escapeHTML(order.shippingAddress.fullName)}, ${escapeHTML(order.shippingAddress.city)} - ${escapeHTML(order.shippingAddress.pinCode)}
            </div>
            <div style="font-size: 1.05rem; font-weight: 800; color: var(--color-navy);">
              Total: ${formatINR(order.totalAmount)}
            </div>
          </div>
        </article>
      `;
    })
    .join("");
});
