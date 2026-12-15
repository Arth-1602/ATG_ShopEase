/**
 * ShopEase Product Catalogue Logic (products.js)
 * Fetches categories & filtered/sorted/paginated products from /api/products.
 */

document.addEventListener("DOMContentLoaded", async () => {
  const PAGE_SIZE = 9;
  const { get } = window.ShopEaseAPI;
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

  let categories = [];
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
    const options = [{ id: "all", name: "All Categories", slug: "all" }, ...categories];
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
        loadProducts();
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

  function renderPagination(pagination) {
    const { page, totalPages } = pagination;
    if (totalPages <= 1) {
      paginationEl.innerHTML = "";
      return;
    }

    let html = `<button type="button" class="page-btn" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>Previous</button>`;
    for (let i = 1; i <= totalPages; i++) {
      html += `<button type="button" class="page-btn${i === page ? " is-active" : ""}" data-page="${i}">${i}</button>`;
    }
    html += `<button type="button" class="page-btn" data-page="${page + 1}" ${page >= totalPages ? "disabled" : ""}>Next</button>`;

    paginationEl.innerHTML = html;
    paginationEl.querySelectorAll("[data-page]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextPage = Number(btn.getAttribute("data-page"));
        if (nextPage >= 1 && nextPage <= totalPages) {
          state.page = nextPage;
          syncUrl();
          loadProducts();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  }

  async function loadProducts() {
    statusEl.innerHTML = "";
    gridEl.innerHTML = Array.from({ length: 6 })
      .map(() => `<div class="skeleton" style="height: 340px;"></div>`)
      .join("");

    const params = new URLSearchParams({
      limit: String(PAGE_SIZE),
      page: String(state.page),
      sort: state.sort,
    });
    if (state.search) params.set("search", state.search);
    if (state.category !== "all") params.set("category", state.category);
    if (state.minPrice !== "") params.set("minPrice", state.minPrice);
    if (state.maxPrice !== "") params.set("maxPrice", state.maxPrice);

    try {
      const data = await get(`/api/products?${params.toString()}`);
      gridEl.innerHTML = "";

      const { products, pagination } = data;
      const total = pagination.total;
      resultCountEl.textContent =
        total === 1 ? "Showing 1 product" : `Showing ${total} products`;

      if (products.length === 0) {
        paginationEl.innerHTML = "";
        statusEl.innerHTML = `
          <div class="state-box">
            <h2 class="state-box__title">No matching products found</h2>
            <p class="state-box__text">Try adjusting your search keywords, category, or price range.</p>
            <button type="button" class="btn btn-primary" id="empty-reset-btn">Clear Filters</button>
          </div>
        `;
        document.getElementById("empty-reset-btn")?.addEventListener("click", resetFilters);
        return;
      }

      products.forEach((product) => gridEl.appendChild(createProductCard(product)));
      renderPagination(pagination);
    } catch (err) {
      gridEl.innerHTML = "";
      paginationEl.innerHTML = "";
      resultCountEl.textContent = "Unable to load products";
      statusEl.innerHTML = `
        <div class="state-box">
          <h2 class="state-box__title">Failed to load catalogue</h2>
          <p class="state-box__text">${escapeHTML(err.message || "Please check your connection and try again.")}</p>
          <button type="button" class="btn btn-primary" id="retry-catalogue-btn">Retry</button>
        </div>
      `;
      document.getElementById("retry-catalogue-btn")?.addEventListener("click", loadProducts);
    }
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
    loadProducts();
  }

  let searchTimer = null;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = searchInput.value.trim();
      state.page = 1;
      syncUrl();
      loadProducts();
    }, 220);
  });

  applyPriceBtn.addEventListener("click", () => {
    state.minPrice = minPriceInput.value.trim();
    state.maxPrice = maxPriceInput.value.trim();
    state.page = 1;
    syncUrl();
    loadProducts();
  });

  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    state.page = 1;
    syncUrl();
    loadProducts();
  });

  clearBtn.addEventListener("click", resetFilters);

  readParams();
  try {
    const catRes = await get("/api/categories");
    categories = catRes.categories || [];
  } catch {
    categories = [];
  }
  syncControlsFromState();
  await loadProducts();
});
