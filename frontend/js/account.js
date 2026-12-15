/**
 * ShopEase Account Page Logic (account.js)
 */

document.addEventListener("DOMContentLoaded", () => {
  const { getDemoUser, clearDemoUser, getDemoOrders, getCartCount } = window.ShopEaseStorage;
  const { escapeHTML, showToast } = window.ShopEaseUI;

  const host = document.getElementById("account-host");

  function renderAccount() {
    const user = getDemoUser();

    if (!user) {
      host.innerHTML = `
        <div class="state-box">
          <div class="state-box__icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </div>
          <h2 class="state-box__title">Sign in to view your account</h2>
          <p class="state-box__text">Sign in or create a prototype account to preview your profile and order history.</p>
          <div style="display: flex; gap: var(--space-3); justify-content: center; flex-wrap: wrap;">
            <a href="login.html" class="btn btn-primary">Sign In</a>
            <a href="register.html" class="btn btn-secondary">Create Account</a>
          </div>
        </div>
      `;
      return;
    }

    const orderCount = getDemoOrders().length;
    const cartCount = getCartCount();

    host.innerHTML = `
      <div class="alert alert-info" style="margin-bottom: var(--space-5);">
        <strong>Phase 1 UI Preview:</strong>
        <span>Profile information is stored locally for frontend preview. Server-side sessions and account protection will be added in Phase 2.</span>
      </div>

      <div class="account-grid">
        <div class="card" style="padding: var(--space-6);">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: var(--space-4);">
            <h2 style="margin: 0; font-size: 1.2rem; color: var(--color-navy);">Profile Details</h2>
            <span class="badge badge-primary">Customer (Demo)</span>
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
          <h2 style="margin: 0 0 var(--space-4); font-size: 1.2rem; color: var(--color-navy);">Quick Access</h2>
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

    document.getElementById("logout-btn").addEventListener("click", () => {
      clearDemoUser();
      showToast("Signed out of prototype preview.");
      renderAccount();
    });
  }

  renderAccount();
});
