/**
 * ShopEase Shared Layout & UI Helpers (layout.js)
 * Renders the shared header, mobile drawer, footer, toast notifications,
 * and reusable product cards connected to live backend APIs.
 */

window.ShopEaseUI = (() => {
  const PAGE_NAME = window.location.pathname.split("/").pop() || "index.html";

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "default") {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast${type === "success" ? " toast--success" : type === "error" ? " toast--error" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  function renderHeader() {
    const headerHost = document.getElementById("site-header-host");
    if (!headerHost) return;

    const user = window.ShopEaseStorage.getUser();
    const cartCount = window.ShopEaseStorage.getCartCount();
    const urlParams = new URLSearchParams(window.location.search);
    const currentSearch = PAGE_NAME === "products.html" ? urlParams.get("search") || "" : "";

    const navItems = [
      { href: "index.html", label: "Home" },
      { href: "products.html", label: "Shop All" },
      { href: "products.html?category=electronics", label: "Electronics" },
      { href: "products.html?category=fashion", label: "Fashion" },
      { href: "orders.html", label: "Orders" },
    ];

    const isActive = (href) => {
      if (href === "index.html" && (PAGE_NAME === "index.html" || PAGE_NAME === "")) return true;
      if (href === "products.html" && PAGE_NAME === "products.html" && !urlParams.get("category")) return true;
      if (href.includes("category=") && PAGE_NAME === "products.html") {
        return href.endsWith(`category=${urlParams.get("category")}`);
      }
      return PAGE_NAME === href;
    };

    const accountHref = user ? "account.html" : "login.html";
    const accountLabel = user ? escapeHTML(user.name.split(" ")[0]) : "Sign In";

    const brandMarkSvg = `
      <span class="brand-logo__mark" aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 7h12l1 12H5L6 7Z"/>
          <path d="M9 7V5a3 3 0 0 1 6 0v2"/>
        </svg>
      </span>
    `;

    headerHost.innerHTML = `
      <a class="skip-link" href="#main-content">Skip to main content</a>
      <div class="announcement-bar">
        <div class="container announcement-bar__inner">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>
          <span><strong>ShopEase:</strong> Free shipping on orders ₹999+ &bull; Cash on Delivery &amp; Demo Checkout</span>
        </div>
      </div>
      <header class="site-header">
        <div class="container header-inner">
          <a href="index.html" class="brand-logo" aria-label="ShopEase Home">
            ${brandMarkSvg}
            <span>ShopEase</span>
          </a>

          <div class="header-search">
            <form class="search-form" data-header-search role="search" aria-label="Search products">
              <label for="desktop-search-input" class="sr-only">Search products</label>
              <input
                id="desktop-search-input"
                type="search"
                class="search-form__input"
                placeholder="Search products, categories..."
                value="${escapeHTML(currentSearch)}"
              />
              <button type="submit" class="search-form__btn" aria-label="Submit search">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              </button>
            </form>
          </div>

          <nav class="header-nav" aria-label="Primary navigation">
            ${navItems
              .map(
                (item) =>
                  `<a href="${item.href}" class="nav-link${isActive(item.href) ? " is-active" : ""}">${item.label}</a>`
              )
              .join("")}
          </nav>

          <div class="header-actions">
            <a href="${accountHref}" class="icon-action icon-action--account" aria-label="${user ? "My Account" : "Sign In"}">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              <span>${accountLabel}</span>
            </a>

            <a href="cart.html" class="icon-action" aria-label="Shopping Cart">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
              <span>Cart</span>
              <span class="cart-badge" id="header-cart-count">${cartCount}</span>
            </a>

            <button
              type="button"
              class="mobile-menu-btn"
              id="mobile-menu-toggle"
              aria-expanded="false"
              aria-controls="mobile-drawer"
              aria-label="Toggle navigation menu"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
            </button>
          </div>
        </div>

        <div class="mobile-drawer" id="mobile-drawer">
          <div class="mobile-drawer__search">
            <form class="search-form" data-header-search role="search" aria-label="Search products on mobile">
              <label for="mobile-search-input" class="sr-only">Search products</label>
              <input
                id="mobile-search-input"
                type="search"
                class="search-form__input"
                placeholder="Search products..."
                value="${escapeHTML(currentSearch)}"
              />
              <button type="submit" class="search-form__btn" aria-label="Submit search">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
              </button>
            </form>
          </div>
          <div class="mobile-drawer__links">
            ${navItems
              .map(
                (item) =>
                  `<a href="${item.href}" class="mobile-drawer__link${isActive(item.href) ? " is-active" : ""}">${item.label}</a>`
              )
              .join("")}
            <a href="${accountHref}" class="mobile-drawer__link">${user ? `Account (${accountLabel})` : "Sign In / Register"}</a>
          </div>
        </div>
      </header>
    `;

    headerHost.querySelectorAll("[data-header-search]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = form.querySelector("input");
        const query = (input?.value || "").trim();
        window.location.href = query
          ? `products.html?search=${encodeURIComponent(query)}`
          : "products.html";
      });
    });

    const toggleBtn = document.getElementById("mobile-menu-toggle");
    const drawer = document.getElementById("mobile-drawer");
    if (toggleBtn && drawer) {
      toggleBtn.addEventListener("click", () => {
        const isOpen = drawer.classList.toggle("is-open");
        toggleBtn.setAttribute("aria-expanded", String(isOpen));
      });
    }
  }

  function renderFooter() {
    const footerHost = document.getElementById("site-footer-host");
    if (!footerHost) return;

    footerHost.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              <a href="index.html" class="footer-brand">
                <span class="brand-logo__mark brand-logo__mark--footer" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M6 7h12l1 12H5L6 7Z"/>
                    <path d="M9 7V5a3 3 0 0 1 6 0v2"/>
                  </svg>
                </span>
                <span>ShopEase</span>
              </a>
              <p class="footer-desc">
                Your Shopping, Made Easier. A clean, responsive full-stack e-commerce MVP built for the AI Tech Gen Internship.
              </p>
            </div>

            <div>
              <h3 class="footer-heading">Shop</h3>
              <ul class="footer-links">
                <li><a href="products.html">All Products</a></li>
                <li><a href="products.html?category=electronics">Electronics</a></li>
                <li><a href="products.html?category=fashion">Fashion</a></li>
                <li><a href="products.html?category=home-living">Home &amp; Living</a></li>
                <li><a href="products.html?category=accessories">Accessories</a></li>
              </ul>
            </div>

            <div>
              <h3 class="footer-heading">Customer</h3>
              <ul class="footer-links">
                <li><a href="cart.html">Shopping Cart</a></li>
                <li><a href="checkout.html">Checkout</a></li>
                <li><a href="orders.html">Order History</a></li>
                <li><a href="account.html">My Account</a></li>
              </ul>
            </div>

            <div>
              <h3 class="footer-heading">Account</h3>
              <ul class="footer-links">
                <li><a href="login.html">Sign In</a></li>
                <li><a href="register.html">Create Account</a></li>
                <li><a href="products.html?sort=newest">New Arrivals</a></li>
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <span>&copy; 2026 ShopEase MVP. Demo catalogue data only.</span>
            <span>Full-Stack MVP</span>
          </div>
        </div>
      </footer>
    `;
  }

  function updateCartBadge() {
    const badge = document.getElementById("header-cart-count");
    if (!badge) return;
    const nextVal = String(window.ShopEaseStorage.getCartCount());
    if (badge.textContent !== nextVal) {
      badge.textContent = nextVal;
      badge.classList.remove("is-bumped");
      void badge.offsetWidth;
      badge.classList.add("is-bumped");
    }
  }

  function initScrollReveal() {
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || typeof IntersectionObserver === "undefined") return;

    const sections = document.querySelectorAll("main .section");
    if (!sections.length) return;

    document.documentElement.classList.add("reveal-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );

    sections.forEach((sec) => {
      sec.classList.add("reveal-section");
      observer.observe(sec);
    });
  }

  function createProductCard(product) {
    const { formatINR } = window.ShopEaseAPI;
    const productId = product._id || product.id;
    const hasDiscount =
      typeof product.originalPrice === "number" &&
      product.originalPrice > product.price;
    const discountPct = hasDiscount
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;
    const outOfStock = product.stock <= 0;

    const card = document.createElement("article");
    card.className = "product-card";
    card.innerHTML = `
      <a href="product-details.html?id=${encodeURIComponent(productId)}" class="product-card__media">
        <img src="${escapeHTML(product.images[0])}" alt="${escapeHTML(product.name)}" loading="lazy" />
        ${hasDiscount ? `<span class="product-card__discount">-${discountPct}%</span>` : ""}
      </a>
      <div class="product-card__body">
        <span class="product-card__category">${escapeHTML(product.category)}</span>
        <h3 class="product-card__title">
          <a href="product-details.html?id=${encodeURIComponent(productId)}">${escapeHTML(product.name)}</a>
        </h3>
        <div class="product-card__price-row">
          <span class="product-card__price">${formatINR(product.price)}</span>
          ${hasDiscount ? `<span class="product-card__original">${formatINR(product.originalPrice)}</span>` : ""}
        </div>
        <div class="product-card__actions">
          <button
            type="button"
            class="btn btn-primary btn-sm btn-block"
            data-add-cart="${escapeHTML(productId)}"
            ${outOfStock ? "disabled" : ""}
          >
            ${outOfStock ? "Out of Stock" : "Add to Cart"}
          </button>
          <a href="product-details.html?id=${encodeURIComponent(productId)}" class="btn btn-secondary btn-sm">
            Details
          </a>
        </div>
      </div>
    `;

    const addBtn = card.querySelector("[data-add-cart]");
    if (addBtn && !outOfStock) {
      addBtn.addEventListener("click", async () => {
        addBtn.disabled = true;
        const originalText = addBtn.textContent;
        addBtn.textContent = "Adding...";
        const res = await window.ShopEaseStorage.addToCart(productId, 1);
        addBtn.disabled = false;
        addBtn.textContent = originalText;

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

    return card;
  }

  document.addEventListener("DOMContentLoaded", async () => {
    renderHeader();
    renderFooter();
    initScrollReveal();
    await window.ShopEaseStorage.init();
  });

  window.addEventListener("shopease:cart-updated", updateCartBadge);
  window.addEventListener("shopease:auth-updated", renderHeader);

  return {
    escapeHTML,
    showToast,
    createProductCard,
    updateCartBadge,
  };
})();
