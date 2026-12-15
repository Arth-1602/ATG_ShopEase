/**
 * ShopEase Homepage Logic (home.js)
 * Fetches categories, featured products, and new arrivals from the backend API.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const { get, formatINR } = window.ShopEaseAPI;
  const { createProductCard, escapeHTML } = window.ShopEaseUI;

  const heroShowcase = document.getElementById("hero-showcase");
  const categoriesHost = document.getElementById("home-categories");
  const featuredHost = document.getElementById("home-featured-products");
  const newArrivalsHost = document.getElementById("home-new-arrivals");

  const categoryIcons = {
    electronics: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
    fashion: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>`,
    "home-living": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
    accessories: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
    beauty: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
    sports: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`,
  };

  try {
    const [catRes, featRes, newRes] = await Promise.all([
      get("/api/categories"),
      get("/api/products?featured=true&limit=8"),
      get("/api/products?isNew=true&limit=4"),
    ]);

    if (heroShowcase) {
      const showcaseItems = featRes.products.slice(0, 4);
      heroShowcase.innerHTML = showcaseItems
        .map(
          (item) => `
          <a href="product-details.html?id=${encodeURIComponent(item._id)}" class="hero-mini-card">
            <img src="${escapeHTML(item.images[0])}" alt="${escapeHTML(item.name)}" />
            <span class="hero-mini-card__name">${escapeHTML(item.name)}</span>
            <span class="hero-mini-card__price">${formatINR(item.price)}</span>
          </a>
        `
        )
        .join("");
    }

    if (categoriesHost) {
      categoriesHost.innerHTML = catRes.categories
        .map(
          (cat) => `
          <a href="products.html?category=${encodeURIComponent(cat.slug)}" class="category-card">
            <div class="category-card__icon" aria-hidden="true">${categoryIcons[cat.id] || ""}</div>
            <span class="category-card__name">${escapeHTML(cat.name)}</span>
            <span class="category-card__count">${cat.productCount} products</span>
          </a>
        `
        )
        .join("");
    }

    if (featuredHost) {
      featRes.products.forEach((p) => featuredHost.appendChild(createProductCard(p)));
    }

    if (newArrivalsHost) {
      newRes.products.forEach((p) => newArrivalsHost.appendChild(createProductCard(p)));
    }
  } catch (err) {
    if (featuredHost) {
      featuredHost.innerHTML = `<div class="alert alert-error" style="grid-column: 1 / -1;">Unable to load products right now. Please make sure the backend server is running.</div>`;
    }
  }
});
