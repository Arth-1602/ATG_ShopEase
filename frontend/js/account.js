/**
 * ShopEase Account Page Logic (account.js)
 */

document.addEventListener("DOMContentLoaded", async () => {
  const { get } = window.ShopEaseAPI;
  const { init, getUser, getCartCount, logout } = window.ShopEaseStorage;
  const { escapeHTML, showToast } = window.ShopEaseUI;

  const host = document.getElementById("account-host");
  host.innerHTML = `<div class="skeleton" style="height: 220px;"></div>`;

  await init();

  async function renderAccount() {
    const user = getUser();

    if (!user) {
      host.innerHTML = `
        <div class="state-box">
          <h2 class="state-box__title">Sign in to view your account</h2>
          <p class="state-box__text">Sign in or create an account to manage your cart and view order history.</p>
          <div style="display: flex; gap: var(--space-3); justify-content: center; flex-wrap: wrap;">
            <a href="login.html?redirect=account.html" class="btn btn-primary">Sign In</a>
            <a href="register.html" class="btn btn-secondary">Create Account</a>
          </div>
        </div>
      `;
      return;
    }

    let orderCount = 0;
    try {
      const ordRes = await get("/api/orders");
      orderCount = (ordRes.orders || []).length;
    } catch {
      orderCount = 0;
    }

    const cartCount = getCartCount();

    host.innerHTML = `
      <div class="account-grid">
        <div class="card" style="padding: var(--space-6);">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--space-4);">
            <h2 style="margin: 0; font-size: 1.2rem; color: var(--color-text);">Profile Details</h2>
            <span class="badge badge-primary">${escapeHTML(user.role || "customer")}</span>
          </div>

          <div style="display: flex; flex-direction: column; gap: var(--space-3); margin-bottom: var(--space-6);">
            <div>
              <div class="text-muted" style="font-size: 0.8rem; font-weight: 600; text-transform: uppercase;">Full Name</div>
              <div style="font-weight: 600; font-size: 1.05rem;">${escapeHTML(user.name)}</div>
            </div>
            <div>
              <div class="text-muted" style="font-size: 0.8rem; font-weight: 600; text-transform: uppercase;">Email Address</div>
              <div style="font-weight: 500;">${escapeHTML(user.email)}</div>
            </div>
          </div>

          <button type="button" class="btn btn-danger-outline" id="logout-btn">
            Sign Out
          </button>
        </div>

        <div class="card" style="padding: var(--space-6);">
          <h2 style="margin: 0 0 var(--space-4); font-size: 1.2rem; color: var(--color-text);">Quick Access</h2>
          <div style="display: flex; flex-direction: column; gap: var(--space-3);">
            <a href="orders.html" class="btn btn-secondary" style="justify-content: space-between;">
              <span>Order History</span>
              <span class="badge badge-neutral">${orderCount}</span>
            </a>
            <a href="cart.html" class="btn btn-secondary" style="justify-content: space-between;">
              <span>Shopping Cart</span>
              <span class="badge badge-neutral">${cartCount}</span>
            </a>
            <a href="products.html" class="btn btn-primary">
              Browse Catalogue
            </a>
          </div>
        </div>
      </div>
    `;

    document.getElementById("logout-btn").addEventListener("click", async () => {
      try {
        await logout();
        showToast("Signed out successfully.");
        renderAccount();
      } catch (err) {
        showToast(err.message || "Could not sign out.", "error");
      }
    });
  }

  await renderAccount();
});
