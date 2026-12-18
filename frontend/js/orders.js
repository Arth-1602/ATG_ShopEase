/**
 * ShopEase Orders, Live Tracking & Return/Refund Logic (orders.js)
 * Connects to:
 *  - GET /api/orders
 *  - GET /api/orders/:id/tracking
 *  - POST /api/returns
 */

document.addEventListener("DOMContentLoaded", async () => {
  const { get, post, formatINR } = window.ShopEaseAPI;
  const { init, getUser } = window.ShopEaseStorage;
  const { escapeHTML, showToast } = window.ShopEaseUI;

  const confirmHost = document.getElementById("order-confirmation-host");
  const trackingHost = document.getElementById("order-tracking-host");
  const listHost = document.getElementById("orders-list-host");

  const RETURN_REASONS = [
    "Damaged product",
    "Defective product",
    "Wrong product received",
    "Missing item",
    "Incorrect size or variant",
    "Other permitted reason",
  ];

  const RETURN_TIMELINE_STEPS = [
    "Return requested",
    "Request under review",
    "Approved",
    "Pickup scheduled",
    "Item picked up",
    "Quality inspection",
    "Refund initiated",
    "Refund completed",
  ];

  const MILESTONE_ICONS = {
    order_placed: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/></svg>`,
    order_confirmed: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    processing: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
    shipped: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>`,
    arrived_city: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
    out_for_delivery: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    delivered: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/></svg>`,
  };

  function formatDate(iso, withTime = true) {
    if (!iso) return "";
    return new Date(iso).toLocaleString(
      "en-IN",
      withTime
        ? { dateStyle: "medium", timeStyle: "short" }
        : { dateStyle: "medium" }
    );
  }

  function statusBadgeClass(status) {
    if (status === "Delivered" || status === "Refund completed") return "badge-success";
    if (status === "Cancelled" || status === "Rejected") return "badge-error";
    return "badge-primary";
  }

  listHost.innerHTML = `<div class="skeleton" style="height: 220px;"></div>`;

  await init();
  const user = getUser();

  if (!user) {
    listHost.innerHTML = `
      <div class="state-box">
        <h2 class="state-box__title">Sign in to view your orders</h2>
        <p class="state-box__text">Order history and tracking are private to your account. Please sign in to continue.</p>
        <a href="login.html?redirect=orders.html" class="btn btn-primary">Sign In</a>
      </div>
    `;
    return;
  }

  let orders = [];
  try {
    const res = await get("/api/orders");
    orders = res.orders || [];
  } catch (err) {
    listHost.innerHTML = `
      <div class="state-box">
        <h2 class="state-box__title">Unable to load orders</h2>
        <p class="state-box__text">${escapeHTML(err.message)}</p>
      </div>
    `;
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const confirmedParam = params.get("confirmed");
  if (confirmedParam) {
    const matched = orders.find((o) => o.orderNumber === confirmedParam);
    if (matched) {
      confirmHost.innerHTML = `
        <div class="alert alert-success" style="margin-bottom: var(--space-6); padding: var(--space-5); display: block;">
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2); margin-bottom: var(--space-2);">
            <strong style="font-size: 1.1rem;">Order Confirmed: #${escapeHTML(matched.orderNumber)}</strong>
            <span class="badge badge-success">${escapeHTML(matched.orderStatus)}</span>
          </div>
          <p style="margin: 0 0 var(--space-2);">
            Thank you, ${escapeHTML(matched.shippingAddress.fullName)}. Your order total of <strong>${formatINR(matched.totalAmount)}</strong> (${escapeHTML(matched.paymentMethod)} &mdash; ${escapeHTML(matched.paymentStatus)}) has been placed.
          </p>
          <div style="display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-3);">
            <button type="button" class="btn btn-primary btn-sm" data-track-order="${escapeHTML(matched._id)}">Track Order</button>
            <a href="products.html" class="btn btn-secondary btn-sm">Continue Shopping</a>
          </div>
        </div>
      `;
    }
  }

  if (orders.length === 0) {
    listHost.innerHTML = `
      <div class="state-box">
        <h2 class="state-box__title">No orders yet</h2>
        <p class="state-box__text">When you place an order at checkout, it will appear here in your order history.</p>
        <a href="products.html" class="btn btn-primary">Start Shopping</a>
      </div>
    `;
    return;
  }

  function renderReturnSection(tracking) {
    const { returnPolicy, returns } = tracking;
    let html = "";

    if (returns && returns.length > 0) {
      html += returns
        .map((ret) => {
          const isRejected = ret.status === "Rejected";
          const timelineSteps = isRejected
            ? ["Return requested", "Request under review", "Rejected"]
            : RETURN_TIMELINE_STEPS;
          const activeIdx = timelineSteps.indexOf(ret.status);
          const historyMap = new Map((ret.statusHistory || []).map((h) => [h.status, h]));

          return `
            <div class="tracking-subcard" style="margin-top: var(--space-5);">
              <div class="order-card__header" style="margin-bottom: var(--space-3);">
                <div>
                  <strong style="color: var(--color-text);">Return #${escapeHTML(ret.returnNumber)}</strong>
                  <div class="text-muted" style="font-size: 0.84rem;">
                    ${escapeHTML(ret.item.name)} &times; ${ret.item.quantity} &bull; Reason: ${escapeHTML(ret.reason)}
                  </div>
                </div>
                <span class="badge ${statusBadgeClass(ret.status)}">${escapeHTML(ret.status)}</span>
              </div>

              <div class="return-steps" role="list" aria-label="Return status timeline">
                ${timelineSteps
                  .map((stepLabel, idx) => {
                    const ev = historyMap.get(stepLabel);
                    const state =
                      idx < activeIdx || ret.status === "Refund completed" || (isRejected && idx === 2)
                        ? "completed"
                        : idx === activeIdx
                        ? "current"
                        : "pending";
                    return `
                      <div class="return-step is-${state}" role="listitem">
                        <span class="return-step__dot" aria-hidden="true"></span>
                        <div>
                          <div class="return-step__title">${escapeHTML(stepLabel)}</div>
                          ${ev ? `<div class="text-muted" style="font-size: 0.78rem;">${escapeHTML(formatDate(ev.timestamp))}</div>` : ""}
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>

              <div class="refund-summary">
                <div><strong>Refund Amount:</strong> ${formatINR(ret.refund.amount)}</div>
                <div><strong>Method:</strong> ${escapeHTML(ret.refund.method)}</div>
                <div><strong>Refund Status:</strong> ${escapeHTML(ret.refund.status)}</div>
                ${ret.refund.initiatedAt ? `<div><strong>Initiated:</strong> ${escapeHTML(formatDate(ret.refund.initiatedAt))}</div>` : ""}
                ${ret.refund.completedAt ? `<div><strong>Completed:</strong> ${escapeHTML(formatDate(ret.refund.completedAt))}</div>` : ""}
                ${ret.refund.referenceId ? `<div><strong>Reference ID:</strong> ${escapeHTML(ret.refund.referenceId)}</div>` : ""}
              </div>
            </div>
          `;
        })
        .join("");
    }

    if (returnPolicy.canRequestReturn) {
      html += `
        <div class="tracking-subcard" style="margin-top: var(--space-5);">
          <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: var(--space-2); margin-bottom: var(--space-3);">
            <div>
              <h3 style="margin: 0; font-size: 1.05rem;">Request a Return / Refund</h3>
              <p class="text-secondary" style="margin: 0.2rem 0 0; font-size: 0.85rem;">
                Eligible within ${returnPolicy.windowDays} days of delivery (until ${escapeHTML(formatDate(returnPolicy.deadline, false))}).
              </p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="toggle-return-form-btn">Open Return Form</button>
          </div>

          <form id="return-request-form" class="hidden" novalidate style="margin-top: var(--space-4); padding-top: var(--space-4); border-top: 1px solid var(--color-border);">
            <div id="return-form-error" class="alert alert-error hidden" role="alert" style="margin-bottom: var(--space-4);"></div>

            <div class="form-grid-2">
              <div class="form-group">
                <label for="ret-product" class="form-label">Product to return <span class="required-mark">*</span></label>
                <select id="ret-product" class="form-select" required>
                  ${returnPolicy.eligibleItems
                    .map(
                      (it) =>
                        `<option value="${escapeHTML(it.productId)}" data-max-qty="${it.quantity}">${escapeHTML(it.name)} (Max: ${it.quantity})</option>`
                    )
                    .join("")}
                </select>
              </div>

              <div class="form-group">
                <label for="ret-qty" class="form-label">Quantity <span class="required-mark">*</span></label>
                <input type="number" id="ret-qty" class="form-input" min="1" max="${returnPolicy.eligibleItems[0].quantity}" value="1" required />
              </div>
            </div>

            <div class="form-group">
              <label for="ret-reason" class="form-label">Return reason <span class="required-mark">*</span></label>
              <select id="ret-reason" class="form-select" required>
                ${RETURN_REASONS.map((r) => `<option value="${escapeHTML(r)}">${escapeHTML(r)}</option>`).join("")}
              </select>
            </div>

            <div class="form-group">
              <label for="ret-desc" class="form-label">Additional details</label>
              <textarea id="ret-desc" class="form-textarea" rows="3" maxlength="1000" placeholder="Describe the issue (optional)..."></textarea>
            </div>

            <div class="form-group">
              <label for="ret-images" class="form-label">Evidence images (Optional, up to 3 PNG/JPEG/WEBP, max 300KB each)</label>
              <input type="file" id="ret-images" class="form-input" accept="image/png,image/jpeg,image/webp" multiple />
              <div id="ret-image-preview" class="evidence-preview"></div>
            </div>

            <button type="submit" class="btn btn-primary" id="submit-return-btn">Submit Return Request</button>
          </form>
        </div>
      `;
    } else if (!returnPolicy.isDelivered && tracking.orderStatus !== "Cancelled") {
      html += `
        <div class="alert alert-info" style="margin-top: var(--space-5);">
          <span>Returns become available after the order is marked <strong>Delivered</strong> (${returnPolicy.windowDays}-day return policy).</span>
        </div>
      `;
    }

    return html;
  }

  async function openOrderTracking(orderId) {
    trackingHost.innerHTML = `<div class="skeleton" style="height: 300px; margin-bottom: var(--space-6);"></div>`;
    trackingHost.scrollIntoView({ behavior: "smooth", block: "start" });

    let tracking;
    try {
      const res = await get(`/api/orders/${encodeURIComponent(orderId)}/tracking`);
      tracking = res.tracking;
    } catch (err) {
      trackingHost.innerHTML = `
        <div class="alert alert-error" style="margin-bottom: var(--space-6);">
          <span>${escapeHTML(err.message || "Unable to load tracking details.")}</span>
        </div>
      `;
      return;
    }

    const dp = tracking.deliveryPartner;
    const isDelivered = tracking.orderStatus === "Delivered";

    trackingHost.innerHTML = `
      <section class="tracking-dashboard" aria-label="Order tracking dashboard">
        <div class="tracking-dashboard__top">
          <div>
            <div style="display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2);">
              <h2 style="margin: 0; font-size: 1.3rem;">Tracking Order #${escapeHTML(tracking.orderNumber)}</h2>
              <span class="badge ${statusBadgeClass(tracking.orderStatus)}">${escapeHTML(tracking.orderStatus)}</span>
              <span class="badge badge-neutral">${escapeHTML(tracking.trackingSource)}</span>
            </div>
            <p class="text-secondary" style="margin: 0.35rem 0 0; font-size: 0.875rem;">
              Placed on ${escapeHTML(formatDate(tracking.createdAt))}
              ${tracking.estimatedDeliveryDate && !isDelivered ? ` &bull; Est. Delivery: ${escapeHTML(formatDate(tracking.estimatedDeliveryDate, false))}` : ""}
            </p>
          </div>

          <div style="display: flex; align-items: center; gap: var(--space-3);">
            <div class="delivery-motion" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="close-tracking-btn">Close</button>
          </div>
        </div>

        ${
          isDelivered
            ? `<div class="alert alert-success" style="margin-bottom: var(--space-5);">
                <div>
                  <strong>Delivered Successfully</strong>
                  <div style="font-size: 0.875rem; margin-top: 2px;">
                    Delivered on ${escapeHTML(formatDate(tracking.deliveredAt))}. ${tracking.returnPolicy.canRequestReturn ? "Eligible items can be returned below." : ""}
                  </div>
                </div>
              </div>`
            : ""
        }

        <!-- 7-Step Animated Timeline -->
        <div class="tracking-timeline-wrap">
          <div class="tracking-progress-track" aria-hidden="true">
            <div class="tracking-progress-fill" style="--progress: ${tracking.progressPercent}%;"></div>
          </div>

          <ol class="tracking-timeline" aria-label="Delivery milestones">
            ${tracking.milestones
              .map(
                (m) => `
              <li class="tracking-step is-${escapeHTML(m.state)}">
                <div class="tracking-step__node" aria-hidden="true">
                  ${MILESTONE_ICONS[m.key] || ""}
                </div>
                <div class="tracking-step__body">
                  <div class="tracking-step__title">${escapeHTML(m.label)}</div>
                  <div class="tracking-step__desc">${escapeHTML(m.description)}</div>
                  ${m.location ? `<div class="tracking-step__meta">Location: ${escapeHTML(m.location)}</div>` : ""}
                  ${m.timestamp ? `<div class="tracking-step__meta">${escapeHTML(formatDate(m.timestamp))}</div>` : ""}
                </div>
              </li>
            `
              )
              .join("")}
          </ol>
        </div>

        <!-- Order Summary & Delivery Partner Grid -->
        <div class="tracking-details-grid">
          <div class="tracking-subcard">
            <h3 style="margin: 0 0 var(--space-3); font-size: 1.05rem;">Order Summary</h3>
            <div style="display: flex; flex-direction: column; gap: var(--space-3); margin-bottom: var(--space-4);">
              ${tracking.items
                .map(
                  (item) => `
                <div style="display: flex; align-items: center; gap: var(--space-3);">
                  <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.name)}" style="width: 48px; height: 48px; object-fit: contain; background: var(--color-bg); border-radius: var(--radius-sm); padding: 4px; border: 1px solid var(--color-border);" />
                  <div style="flex: 1; min-width: 0;">
                    <div style="font-weight: 600; font-size: 0.9rem;">${escapeHTML(item.name)}</div>
                    <div class="text-muted" style="font-size: 0.8rem;">Qty: ${item.quantity} &times; ${formatINR(item.unitPrice)}</div>
                  </div>
                  <strong>${formatINR(item.lineTotal)}</strong>
                </div>
              `
                )
                .join("")}
            </div>
            <div class="text-secondary" style="font-size: 0.85rem; padding-top: var(--space-3); border-top: 1px solid var(--color-border);">
              <div><strong>Total:</strong> ${formatINR(tracking.totalAmount)} (${escapeHTML(tracking.paymentMethod)})</div>
              <div style="margin-top: 4px;">
                <strong>Delivery Address:</strong> ${escapeHTML(tracking.shippingAddress.fullName)}, ${escapeHTML(tracking.shippingAddress.address)}, ${escapeHTML(tracking.shippingAddress.city)}, ${escapeHTML(tracking.shippingAddress.state)} - ${escapeHTML(tracking.shippingAddress.pinCode)}
              </div>
            </div>
          </div>

          <div class="tracking-subcard">
            <h3 style="margin: 0 0 var(--space-3); font-size: 1.05rem;">Delivery Partner</h3>
            ${
              dp
                ? `<div style="display: flex; flex-direction: column; gap: var(--space-2); font-size: 0.9rem;">
                    ${dp.partnerName ? `<div><strong>Partner:</strong> ${escapeHTML(dp.partnerName)}</div>` : ""}
                    ${dp.carrierName ? `<div><strong>Carrier:</strong> ${escapeHTML(dp.carrierName)}</div>` : ""}
                    ${dp.trackingRef ? `<div><strong>Tracking Ref:</strong> ${escapeHTML(dp.trackingRef)}</div>` : ""}
                    ${dp.maskedContact ? `<div><strong>Contact:</strong> ${escapeHTML(dp.maskedContact)}</div>` : ""}
                    ${dp.estimatedDeliveryDate ? `<div><strong>Est. Delivery:</strong> ${escapeHTML(formatDate(dp.estimatedDeliveryDate, false))}</div>` : ""}
                    ${
                      dp.contactHref
                        ? `<a href="${escapeHTML(dp.contactHref)}" class="btn btn-outline btn-sm" style="margin-top: var(--space-2); align-self: flex-start;">Call Delivery Partner</a>`
                        : ""
                    }
                  </div>`
                : `<p class="text-secondary" style="margin: 0; font-size: 0.9rem;">Delivery partner details will appear here once assigned by ShopEase.</p>`
            }
          </div>
        </div>

        ${renderReturnSection(tracking)}
      </section>
    `;

    document.getElementById("close-tracking-btn")?.addEventListener("click", () => {
      trackingHost.innerHTML = "";
    });

    const toggleFormBtn = document.getElementById("toggle-return-form-btn");
    const retForm = document.getElementById("return-request-form");
    if (toggleFormBtn && retForm) {
      toggleFormBtn.addEventListener("click", () => {
        const isHidden = retForm.classList.toggle("hidden");
        toggleFormBtn.textContent = isHidden ? "Open Return Form" : "Hide Return Form";
      });

      const prodSelect = document.getElementById("ret-product");
      const qtyInput = document.getElementById("ret-qty");
      prodSelect.addEventListener("change", () => {
        const maxQ = Number(prodSelect.selectedOptions[0]?.getAttribute("data-max-qty") || 1);
        qtyInput.max = String(maxQ);
        if (Number(qtyInput.value) > maxQ) qtyInput.value = String(maxQ);
      });

      const fileInput = document.getElementById("ret-images");
      const previewEl = document.getElementById("ret-image-preview");
      let encodedImages = [];

      fileInput.addEventListener("change", async () => {
        encodedImages = [];
        previewEl.innerHTML = "";
        const files = Array.from(fileInput.files || []).slice(0, 3);
        for (const file of files) {
          if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
            showToast("Only PNG, JPEG, and WEBP images are allowed.", "error");
            continue;
          }
          if (file.size > 300 * 1024) {
            showToast(`"${file.name}" exceeds 300KB limit.`, "error");
            continue;
          }
          const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.readAsDataURL(file);
          });
          encodedImages.push(dataUrl);
          const img = document.createElement("img");
          img.src = dataUrl;
          img.alt = "Return evidence preview";
          previewEl.appendChild(img);
        }
      });

      retForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const errBox = document.getElementById("return-form-error");
        const submitBtn = document.getElementById("submit-return-btn");
        errBox.classList.add("hidden");
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";

        try {
          await post("/api/returns", {
            orderId: tracking.orderId,
            productId: prodSelect.value,
            quantity: Number(qtyInput.value),
            reason: document.getElementById("ret-reason").value,
            description: document.getElementById("ret-desc").value.trim(),
            evidenceImages: encodedImages,
          });
          showToast("Return request submitted.", "success");
          await openOrderTracking(tracking.orderId);
        } catch (err) {
          errBox.textContent = err.message || "Could not submit return request.";
          errBox.classList.remove("hidden");
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit Return Request";
        }
      });
    }
  }

  listHost.innerHTML = orders
    .map((order) => {
      const dateStr = formatDate(order.createdAt);

      return `
        <article class="order-card">
          <div class="order-card__header">
            <div>
              <strong style="color: var(--color-text); font-size: 1.05rem;">Order #${escapeHTML(order.orderNumber)}</strong>
              <div class="text-muted" style="font-size: 0.85rem;">Placed on ${escapeHTML(dateStr)}</div>
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center;">
              <span class="badge badge-neutral">${escapeHTML(order.paymentMethod)}: ${escapeHTML(order.paymentStatus)}</span>
              <span class="badge ${statusBadgeClass(order.orderStatus)}">${escapeHTML(order.orderStatus)}</span>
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
            <div style="display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3);">
              <div style="font-size: 1.05rem; font-weight: 800; color: var(--color-text);">
                Total: ${formatINR(order.totalAmount)}
              </div>
              <button type="button" class="btn btn-primary btn-sm" data-track-order="${escapeHTML(order._id)}">
                Track Order
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

  document.querySelectorAll("[data-track-order]").forEach((btn) => {
    btn.addEventListener("click", () => {
      openOrderTracking(btn.getAttribute("data-track-order"));
    });
  });

  const trackParam = params.get("track");
  if (trackParam) {
    openOrderTracking(trackParam);
  }
});
