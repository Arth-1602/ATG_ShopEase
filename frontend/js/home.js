/**
 * ShopEase Homepage Logic (home.js)
 */

document.addEventListener("DOMContentLoaded", () => {
  const { CATEGORIES, PRODUCTS, formatINR } = window.ShopEaseData;
  const { createProductCard, escapeHTML } = window.ShopEaseUI;

  const activeProducts = PRODUCTS.filter((p) => p.isActive);

  // 1. Hero mini showcase (first 4 featured items)
  const heroShowcase = document.getElementById("hero-showcase");
  if (heroShowcase) {
    const showcaseItems = activeProducts.filter((p) => p.featured).slice(0, 4);
    heroShowcase.innerHTML = showcaseItems
      .map(
        (item) => `
        <a href="product-details.html?id=${encodeURIComponent(item.id)}" class="hero-mini-card">
          <img src="${escapeHTML(item.images[0])}" alt="${escapeHTML(item.name)}" />
          <span class="hero-mini-card__name">${escapeHTML(item.name)}</span>
          <span class="hero-mini-card__price">${formatINR(item.price)}</span>
        </a>
      `
      )
      .join("");
  }

  // 2. Category Grid
  const categoryIcons = {
    electronics: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
    fashion: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>`,
    "home-living": `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
    accessories: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
    beauty: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
    sports: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`,
  };

  const categoriesHost = document.getElementById("home-categories");
  if (categoriesHost) {
    categoriesHost.innerHTML = CATEGORIES.map((cat) => {
      const count = activeProducts.filter((p) => p.categoryId === cat.id).length;
      return `
        <a href="products.html?category=${encodeURIComponent(cat.slug)}" class="category-card">
          <div class="category-card__icon" aria-hidden="true">${categoryIcons[cat.id] || ""}</div>
          <span class="category-card__name">${escapeHTML(cat.name)}</span>
          <span class="category-card__count">${count} products</span>
        </a>
      `;
    }).join("");
  }

  // 3. Featured Products (up to 8)
  const featuredHost = document.getElementById("home-featured-products");
  if (featuredHost) {
    const featured = activeProducts.filter((p) => p.featured).slice(0, 8);
    featured.forEach((product) => {
      featuredHost.appendChild(createProductCard(product));
    });
  }

  // 4. New Arrivals (up to 4)
  const newArrivalsHost = document.getElementById("home-new-arrivals");
  if (newArrivalsHost) {
    const arrivals = activeProducts.filter((p) => p.isNew).slice(0, 4);
    arrivals.forEach((product) => {
      newArrivalsHost.appendChild(createProductCard(product));
    });
  }
});
