/**
 * ShopEase Product Details Logic (product-details.js)
 * Fetches product details and related products from /api/products/:id.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const { get, formatINR } = window.ShopEaseAPI;
  const { createProductCard, escapeHTML, showToast } = window.ShopEaseUI;

  const host = document.getElementById("product-details-host");
  const relatedSection = document.getElementById("related-section");
  const relatedGrid = document.getElementById("related-products-grid");
  const relatedLink = document.getElementById("related-category-link");

  const params = new URLSearchParams(window.location.search);
  const productId = params.get("id");

  if (!productId) {
    document.title = "Product Not Found — ShopEase";
    host.innerHTML = `
      <div class="state-box">
        <h1 class="state-box__title">Product not found</h1>
        <p class="state-box__text">No product identifier was provided in the link.</p>
        <a href="products.html" class="btn btn-primary">Browse All Products</a>
      </div>
    `;
    return;
  }

  host.innerHTML = `<div class="skeleton" style="height: 420px;"></div>`;

  let product;
  let related = [];
  try {
    const data = await get(`/api/products/${encodeURIComponent(productId)}`);
    product = data.product;
    related = data.related || [];
  } catch (err) {
    document.title = "Product Not Found — ShopEase";
    host.innerHTML = `
      <div class="state-box">
        <h1 class="state-box__title">Product not found</h1>
        <p class="state-box__text">${escapeHTML(err.message || "The product you requested is unavailable.")}</p>
        <a href="products.html" class="btn btn-primary">Browse All Products</a>
      </div>
    `;
    return;
  }

  document.title = `${product.name} — ShopEase`;

  const hasDiscount =
    typeof product.originalPrice === "number" && product.originalPrice > product.price;
  const discountPct = hasDiscount
    ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
    : 0;
  const outOfStock = product.stock <= 0;

  let stockBadge = `<span class="badge badge-success">In Stock (${product.stock} available)</span>`;
  if (outOfStock) {
    stockBadge = `<span class="badge badge-error">Out of Stock</span>`;
  } else if (product.stock <= 5) {
    stockBadge = `<span class="badge badge-warning">Low Stock (${product.stock} left)</span>`;
  }

  host.innerHTML = `
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="index.html">Home</a>
      <span class="breadcrumb__sep" aria-hidden="true">/</span>
      <a href="products.html">Products</a>
      <span class="breadcrumb__sep" aria-hidden="true">/</span>
      <a href="products.html?category=${encodeURIComponent(product.categoryId)}">${escapeHTML(product.category)}</a>
      <span class="breadcrumb__sep" aria-hidden="true">/</span>
      <span aria-current="page">${escapeHTML(product.name)}</span>
    </nav>

    <div class="details-grid">
      <div>
        <div class="details-gallery__main">
          <img id="main-product-image" src="${escapeHTML(product.images[0])}" alt="${escapeHTML(product.name)}" />
        </div>
        ${
          product.images.length > 1
            ? `<div class="details-gallery__thumbs" id="gallery-thumbs">
                ${product.images
                  .map(
                    (img, idx) => `
                  <button type="button" class="details-thumb${idx === 0 ? " is-active" : ""}" data-img="${escapeHTML(img)}" aria-label="View image ${idx + 1}">
                    <img src="${escapeHTML(img)}" alt="" />
                  </button>
                `
                  )
                  .join("")}
              </div>`
            : ""
        }
      </div>

      <div>
        <span class="badge badge-primary">${escapeHTML(product.category)}</span>
        <h1 class="details-info__title">${escapeHTML(product.name)}</h1>

        <div class="details-info__price-row">
          <span class="details-info__price">${formatINR(product.price)}</span>
          ${hasDiscount ? `<span class="details-info__original">${formatINR(product.originalPrice)}</span>` : ""}
          ${hasDiscount ? `<span class="badge badge-neutral">Save ${discountPct}%</span>` : ""}
        </div>

        <div style="margin-bottom: var(--space-4);">${stockBadge}</div>
        <p class="details-info__desc">${escapeHTML(product.description)}</p>

        <div class="form-group" style="margin-bottom: var(--space-2);">
          <label for="details-qty" class="form-label">Quantity</label>
          <div class="details-purchase-row" style="margin-top: 0;">
            <div class="qty-selector">
              <button type="button" id="qty-dec" aria-label="Decrease quantity" ${outOfStock ? "disabled" : ""}>-</button>
              <input
                type="number"
                id="details-qty"
                value="${outOfStock ? 0 : 1}"
                min="${outOfStock ? 0 : 1}"
                max="${product.stock}"
                ${outOfStock ? "disabled" : ""}
              />
              <button type="button" id="qty-inc" aria-label="Increase quantity" ${outOfStock ? "disabled" : ""}>+</button>
            </div>

            <button
              type="button"
              id="add-to-cart-btn"
              class="btn btn-primary btn-lg"
              style="flex: 1; min-width: 200px;"
              ${outOfStock ? "disabled" : ""}
            >
              ${outOfStock ? "Currently Out of Stock" : "Add to Cart"}
            </button>
          </div>
        </div>

        <div style="margin-top: var(--space-5); padding-top: var(--space-4); border-top: 1px solid var(--color-border); font-size: 0.875rem; color: var(--color-text-secondary);">
          <div>Free shipping on orders ₹999 and above (₹49 flat fee below ₹999).</div>
        </div>
      </div>
    </div>
  `;

  const mainImg = document.getElementById("main-product-image");
  host.querySelectorAll(".details-thumb").forEach((btn) => {
    btn.addEventListener("click", () => {
      mainImg.src = btn.getAttribute("data-img");
      host.querySelectorAll(".details-thumb").forEach((t) => t.classList.remove("is-active"));
      btn.classList.add("is-active");
    });
  });

  if (!outOfStock) {
    const qtyInput = document.getElementById("details-qty");
    const decBtn = document.getElementById("qty-dec");
    const incBtn = document.getElementById("qty-inc");
    const addBtn = document.getElementById("add-to-cart-btn");

    const clampQty = () => {
      let val = parseInt(qtyInput.value, 10);
      if (Number.isNaN(val) || val < 1) val = 1;
      if (val > product.stock) val = product.stock;
      qtyInput.value = String(val);
      return val;
    };

    decBtn.addEventListener("click", () => {
      const current = clampQty();
      if (current > 1) qtyInput.value = String(current - 1);
    });

    incBtn.addEventListener("click", () => {
      const current = clampQty();
      if (current < product.stock) qtyInput.value = String(current + 1);
    });

    qtyInput.addEventListener("change", clampQty);

    addBtn.addEventListener("click", async () => {
      const qty = clampQty();
      addBtn.disabled = true;
      addBtn.textContent = "Adding...";
      const res = await window.ShopEaseStorage.addToCart(product._id, qty);
      addBtn.disabled = false;
      addBtn.textContent = "Add to Cart";

      if (res.requiresAuth) {
        showToast(res.message, "error");
        setTimeout(() => {
          const returnTo = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `login.html?redirect=${returnTo}`;
        }, 900);
        return;
      }
      showToast(res.message, res.ok ? "success" : "error");
    });
  }

  if (related.length > 0) {
    relatedSection.classList.remove("hidden");
    relatedLink.href = `products.html?category=${encodeURIComponent(product.categoryId)}`;
    related.forEach((item) => relatedGrid.appendChild(createProductCard(item)));
  }
});
