/**
 * ShopEase Session & Cart State Manager (storage.js)
 * Connects the frontend to Express + MongoDB session and cart APIs.
 */

window.ShopEaseStorage = (() => {
  let currentUser = null;
  let currentCart = { items: [], itemCount: 0, subtotal: 0, shippingCost: 0, totalAmount: 0 };
  let sessionReadyPromise = null;

  async function refreshSessionAndCart() {
    try {
      const meRes = await window.ShopEaseAPI.get("/api/auth/me");
      currentUser = meRes.user;
      if (meRes.csrfToken) {
        window.ShopEaseAPI.setCsrfToken(meRes.csrfToken);
      }
      const cartRes = await window.ShopEaseAPI.get("/api/cart");
      currentCart = cartRes.cart;
    } catch {
      currentUser = null;
      currentCart = { items: [], itemCount: 0, subtotal: 0, shippingCost: 0, totalAmount: 0 };
    }
    window.dispatchEvent(new CustomEvent("shopease:auth-updated"));
    window.dispatchEvent(new CustomEvent("shopease:cart-updated"));
    return { user: currentUser, cart: currentCart };
  }

  function init() {
    if (!sessionReadyPromise) {
      sessionReadyPromise = refreshSessionAndCart();
    }
    return sessionReadyPromise;
  }

  function getUser() {
    return currentUser;
  }

  function getCartCount() {
    return currentCart?.itemCount || 0;
  }

  function getCachedCart() {
    return currentCart;
  }

  async function fetchCart() {
    const res = await window.ShopEaseAPI.get("/api/cart");
    currentCart = res.cart;
    window.dispatchEvent(new CustomEvent("shopease:cart-updated"));
    return currentCart;
  }

  async function addToCart(productId, quantity = 1) {
    try {
      const res = await window.ShopEaseAPI.post("/api/cart/items", { productId, quantity });
      currentCart = res.cart;
      window.dispatchEvent(new CustomEvent("shopease:cart-updated"));
      return { ok: true, message: res.message, cart: currentCart };
    } catch (err) {
      if (err.status === 401) {
        return {
          ok: false,
          requiresAuth: true,
          message: "Please sign in to save items to your cart.",
        };
      }
      return { ok: false, message: err.message };
    }
  }

  async function updateCartQuantity(productId, quantity) {
    const res = await window.ShopEaseAPI.patch(`/api/cart/items/${encodeURIComponent(productId)}`, {
      quantity,
    });
    currentCart = res.cart;
    window.dispatchEvent(new CustomEvent("shopease:cart-updated"));
    return currentCart;
  }

  async function removeFromCart(productId) {
    const res = await window.ShopEaseAPI.del(`/api/cart/items/${encodeURIComponent(productId)}`);
    currentCart = res.cart;
    window.dispatchEvent(new CustomEvent("shopease:cart-updated"));
    return currentCart;
  }

  async function login(email, password) {
    const res = await window.ShopEaseAPI.post("/api/auth/login", { email, password });
    currentUser = res.user;
    await fetchCart().catch(() => {});
    window.dispatchEvent(new CustomEvent("shopease:auth-updated"));
    return res;
  }

  async function register(name, email, password) {
    const res = await window.ShopEaseAPI.post("/api/auth/register", { name, email, password });
    currentUser = res.user;
    currentCart = { items: [], itemCount: 0, subtotal: 0, shippingCost: 0, totalAmount: 0 };
    window.dispatchEvent(new CustomEvent("shopease:auth-updated"));
    window.dispatchEvent(new CustomEvent("shopease:cart-updated"));
    return res;
  }

  async function logout() {
    await window.ShopEaseAPI.post("/api/auth/logout");
    currentUser = null;
    currentCart = { items: [], itemCount: 0, subtotal: 0, shippingCost: 0, totalAmount: 0 };
    window.dispatchEvent(new CustomEvent("shopease:auth-updated"));
    window.dispatchEvent(new CustomEvent("shopease:cart-updated"));
  }

  return {
    init,
    refreshSessionAndCart,
    getUser,
    getCartCount,
    getCachedCart,
    fetchCart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    login,
    register,
    logout,
  };
})();
