/**
 * ShopEase Prototype Storage (storage.js)
 * ---------------------------------------------------------------------------
 * IMPORTANT (Phase 1 Prototype Only):
 * Uses browser localStorage so cart, demo account preview, and demo orders
 * persist across page refreshes while there is no backend yet.
 *
 * In Phase 2 & 3, this will be replaced by real Express + MongoDB APIs:
 *   - /api/cart (database-backed cart)
 *   - /api/auth/* (HTTP-only session cookies + bcrypt)
 *   - /api/orders (server-validated orders)
 *
 * Never store passwords or sensitive credentials in localStorage.
 */

window.ShopEaseStorage = (() => {
  const CART_KEY = "shopease_demo_cart_v1";
  const USER_KEY = "shopease_demo_user_v1";
  const ORDERS_KEY = "shopease_demo_orders_v1";
  const LAST_ORDER_KEY = "shopease_demo_last_order_v1";

  function safeParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  /* ---------- Cart Helpers ---------- */
  function getCart() {
    const items = safeParse(localStorage.getItem(CART_KEY), []);
    return Array.isArray(items) ? items : [];
  }

  function saveCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent("shopease:cart-updated"));
  }

  function getCartCount() {
    return getCart().reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  }

  function addToCart(productId, quantity = 1) {
    const product = window.ShopEaseData.getProductById(productId);
    if (!product) {
      return { ok: false, message: "Product is unavailable." };
    }
    if (product.stock <= 0) {
      return { ok: false, message: "This product is currently out of stock." };
    }

    const qtyToAdd = Math.max(1, Math.floor(Number(quantity) || 1));
    const cart = getCart();
    const existing = cart.find((item) => item.productId === productId);
    const currentQty = existing ? existing.quantity : 0;
    const nextQty = currentQty + qtyToAdd;

    if (nextQty > product.stock) {
      return {
        ok: false,
        message: `Only ${product.stock} unit(s) available in stock.`,
      };
    }

    if (existing) {
      existing.quantity = nextQty;
    } else {
      cart.push({ productId, quantity: qtyToAdd });
    }

    saveCart(cart);
    return {
      ok: true,
      message: `Added ${qtyToAdd} × "${product.name}" to your cart.`,
    };
  }

  function updateCartQuantity(productId, quantity) {
    const product = window.ShopEaseData.getProductById(productId);
    const cart = getCart();
    const index = cart.findIndex((item) => item.productId === productId);
    if (index === -1) return { ok: false, message: "Item not in cart." };

    const nextQty = Math.floor(Number(quantity) || 0);
    if (nextQty <= 0) {
      cart.splice(index, 1);
      saveCart(cart);
      return { ok: true, message: "Item removed from cart." };
    }

    if (product && nextQty > product.stock) {
      return {
        ok: false,
        message: `Maximum available stock is ${product.stock}.`,
      };
    }

    cart[index].quantity = nextQty;
    saveCart(cart);
    return { ok: true };
  }

  function removeFromCart(productId) {
    const next = getCart().filter((item) => item.productId !== productId);
    saveCart(next);
    return { ok: true, message: "Item removed from cart." };
  }

  function clearCart() {
    saveCart([]);
  }

  /* ---------- Prototype UI User (NOT real authentication) ---------- */
  function getDemoUser() {
    return safeParse(localStorage.getItem(USER_KEY), null);
  }

  function setDemoUser(user) {
    // Store only display name & email for UI preview — never passwords
    const safeUser = {
      name: String(user.name || "").trim(),
      email: String(user.email || "").trim().toLowerCase(),
      isDemoPrototype: true,
      signedInAt: new Date().toISOString(),
    };
    localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
    window.dispatchEvent(new CustomEvent("shopease:auth-updated"));
    return safeUser;
  }

  function clearDemoUser() {
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new CustomEvent("shopease:auth-updated"));
  }

  /* ---------- Prototype Orders ---------- */
  function getDemoOrders() {
    const orders = safeParse(localStorage.getItem(ORDERS_KEY), []);
    return Array.isArray(orders) ? orders : [];
  }

  function addDemoOrder(order) {
    const orders = getDemoOrders();
    orders.unshift(order);
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    sessionStorage.setItem(LAST_ORDER_KEY, order.orderNumber);
    return order;
  }

  function getLastOrderNumber() {
    return sessionStorage.getItem(LAST_ORDER_KEY);
  }

  function clearLastOrderNumber() {
    sessionStorage.removeItem(LAST_ORDER_KEY);
  }

  return {
    getCart,
    getCartCount,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    getDemoUser,
    setDemoUser,
    clearDemoUser,
    getDemoOrders,
    addDemoOrder,
    getLastOrderNumber,
    clearLastOrderNumber,
  };
})();
