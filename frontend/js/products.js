/**
 * ShopEase Product Catalogue Logic (products.js)
 * Handles search, category filter, price range filter, sorting,
 * URL query string synchronization, pagination, and loading/empty/error states.
 */

document.addEventListener("DOMContentLoaded", () => {
  const PAGE_SIZE = 9;
  const { CATEGORIES, PRODUCTS } = window.ShopEaseData;
  const { createProductCard, escapeHTML } = window.ShopEaseUI;

  const searchInput = document.getElementById("catalogue-search");
  const categoryList = document.getElementById("category-filter-list");
  const minPriceInput = document.getElementById("min-price");
  const maxPriceInput = document.getElementById("max-price");
  const applyPriceBtn = document.getElementById("apply-price-btn");
  const clearBtn = document.getElementById("clear-filters-btn");
  const sortSelect = document.getElementById("sort-select");
  const resultCountEl = document.getElementById("result-count");
  const statusEl = document.getElementById("catalogue-status");
  const gridEl = document.getElementById("catalogue-grid");
  const paginationEl = document.getElementById("catalogue-pagination");

  const state = {
    search: "",
    category: "all",
    minPrice: "",
    maxPrice: "",
    sort: "featured",
    page: 1,
  };

  function readParams() {
    const params = new URLSearchParams(window.location.search);
    state.search = (params.get("search") || "").trim();
    state.category = params.get("category") || "all";
    state.minPrice = params.get("minPrice") || "";
    state.maxPrice = params.get("maxPrice") || "";
    state.sort = params.get("sort") || "featured";
    state.page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);
  }

  function syncUrl() {
    const params = new URLSearchParams();
    if (state.search) params.set("search", state.search);
    if (state.category && state.category !== "all") params.set("category", state.category);
    if (state.minPrice !== "") params.set("minPrice", state.minPrice);
    if (state.maxPrice !== "") params.set("maxPrice", state.maxPrice);
    if (state.sort && state.sort !== "featured") params.set("sort", state.sort);
    if (state.page > 1) params.set("page", String(state.page));

    const query = params.toString();
    const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);
  }

  function renderCategoryFilters() {
    const options = [{ id: "all", name: "All Categories", slug: "all" }, ...CATEGORIES];
    categoryList.innerHTML = options
      .map(
        (cat) => `
        <label class="filter-radio">
          <input
            type="radio"
            name="category-filter"
            value="${escapeHTML(cat.slug)}"
            ${state.category === cat.slug ? "checked" : ""}
          />
          <span>${escapeHTML(cat.name)}</span>
        </label>
      `
      )
      .join("");

    categoryList.querySelectorAll('input[name="category-filter"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        state.category = radio.value;
        state.page = 1;
        syncUrl();
        renderProducts();
      });
    });
  }

  function syncControlsFromState() {
    searchInput.value = state.search;
    minPriceInput.value = state.minPrice;
    maxPriceInput.value = state.maxPrice;
    sortSelect.value = state.sort;
    renderCategoryFilters();
  }

  function getFilteredProducts() {
    let list = PRODUCTS.filter((p) => p.isActive);

    if (state.category !== "all") {
      list = list.filter((p) => p.categoryId === state.category);
    }

    if (state.search) {
      const q = state.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }

    const min = state.minPrice !== "" ? Number(state.minPrice) : null;
    const max = state.maxPrice !== "" ? Number(state.maxPrice) : null;
    if (min !== null && !Number.isNaN(min)) {
      list = list.filter((p) => p.price >= min);
    }
    if (max !== null && !Number.isNaN(max)) {
      list = list.filter((p) => p.price <= max);
    }

    const sorted = [...list];
    switch (state.sort) {
      case "price-asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        sorted.sort((a, b) => b.price - a.price);
        break;
      case "name-asc":
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "newest":
        sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
      case "featured":
      default:
        sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
        break;
    }

    return sorted;
  }

  function renderPagination(totalPages) {
    if (totalPages <= 1) {
      paginationEl.innerHTML = "";
      return;
    }

    let html = `<button type="button" class="page-btn" data-page="${state.page - 1}" ${state.page <= 1 ? "disabled" : ""}>Previous</button>`;
    for (let i = 1; i <= totalPages; i++) {
      html += `<button type="button" class="page-btn${i === state.page ? " is-active" : ""}" data-page="${i}">${i}</button>`;
    }
    html += `<button type="button" class="page-btn" data-page="${state.page + 1}" ${state.page >= totalPages ? "disabled" : ""}>Next</button>`;

    paginationEl.innerHTML = html;
    paginationEl.querySelectorAll("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextPage = Number(btn.getAttribute("data-page"));
        if (nextPage >= 1 && nextPage <= totalPages) {
          state.page = nextPage;
          syncUrl();
          renderProducts();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  }

  function renderProducts() {
    gridEl.innerHTML = "";
    statusEl.innerHTML = "";

    const filtered = getFilteredProducts();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    resultCountEl.textContent =
      total === 1 ? "Showing 1 product" : `Showing ${total} products`;

    if (total === 0) {
      paginationEl.innerHTML = "";
      statusEl.innerHTML = `
        <div class="state-box">
          <div class="state-box__icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </div>
          <h2 class="state-box__title">No matching products found</h2>
          <p class="state-box__text">Try adjusting your search keywords, category, or price range.</p>
          <button type="button" class="btn btn-primary" id="empty-reset-btn">Clear Filters</button>
        </div>
      `;
      document.getElementById("empty-reset-btn")?.addEventListener("click", resetFilters);
      return;
    }

    const start = (state.page - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(start, start + PAGE_SIZE);
    pageItems.forEach((product) => gridEl.appendChild(createProductCard(product)));
    renderPagination(totalPages);
  }

  function resetFilters() {
    state.search = "";
    state.category = "all";
    state.minPrice = "";
    state.maxPrice = "";
    state.sort = "featured";
    state.page = 1;
    syncControlsFromState();
    syncUrl();
    renderProducts();
  }

  // Event listeners
  let searchTimer = null;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = searchInput.value.trim();
      state.page = 1;
      syncUrl();
      renderProducts();
    }, 180);
  });

  applyPriceBtn.addEventListener("click", () => {
    state.minPrice = minPriceInput.value.trim();
    state.maxPrice = maxPriceInput.value.trim();
    state.page = 1;
    syncUrl();
    renderProducts();
  });

  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    state.page = 1;
    syncUrl();
    renderProducts();
  });

  clearBtn.addEventListener("click", resetFilters);

  // Initial load with brief loading skeleton for clean feedback
  readParams();
  syncControlsFromState();

  gridEl.innerHTML = Array.from({ length: 6 })
    .map(() => `<div class="skeleton" style="height: 340px;"></div>`)
    .join("");

  setTimeout(() => {
    renderProducts();
  }, 120);
});
