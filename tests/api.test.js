process.env.NODE_ENV = "test";

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

const { connectDB } = require("../backend/config/db");
const { createApp } = require("../backend/app");
const { seedProducts } = require("../backend/seed/seedProducts");
const Product = require("../backend/models/Product");
const User = require("../backend/models/User");

/**
 * Simple cookie-jar + CSRF helper for Node's built-in fetch().
 */
class TestClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookie = "";
    this.csrfToken = "";
  }

  captureCookies(res) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    if (setCookies.length > 0) {
      const pairs = setCookies.map((c) => c.split(";")[0]);
      this.cookie = pairs.join("; ");
    }
  }

  async request(method, path, body = null, { includeCsrf = true } = {}) {
    const upper = method.toUpperCase();
    const headers = {};

    if (includeCsrf && !["GET", "HEAD", "OPTIONS"].includes(upper)) {
      if (!this.csrfToken) {
        const tokRes = await this.request("GET", "/api/auth/csrf-token");
        this.csrfToken = tokRes.data.csrfToken;
      }
      headers["x-csrf-token"] = this.csrfToken;
    }

    if (this.cookie) headers["cookie"] = this.cookie;

    if (body !== null) {
      headers["content-type"] = "application/json";
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      method: upper,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });

    this.captureCookies(res);
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    if (data && typeof data === "object" && data.csrfToken) {
      this.csrfToken = data.csrfToken;
    }
    return { status: res.status, data };
  }
}

describe("ShopEase Full-Stack API & Security Tests", () => {
  let mongod;
  let server;
  let app;
  let baseUrl;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    const mongoUri = mongod.getUri();
    await connectDB(mongoUri);
    await seedProducts();

    app = createApp({
      mongoUrl: mongoUri,
      sessionSecret: "test_session_secret_at_least_32_characters_long",
    });

    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
    if (app?.locals?.sessionStore) {
      await app.locals.sessionStore.close();
    }
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it("serves frontend index.html and health endpoint", async () => {
    const client = new TestClient(baseUrl);
    const health = await client.request("GET", "/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);

    const home = await client.request("GET", "/index.html");
    assert.equal(home.status, 200);
    assert.match(home.data, /ShopEase/);
  });

  it("lists seeded products, supports search, category, price filter, sorting, pagination, and details", async () => {
    const client = new TestClient(baseUrl);

    const cats = await client.request("GET", "/api/categories");
    assert.equal(cats.status, 200);
    assert.equal(cats.data.categories.length, 6);

    const page1 = await client.request("GET", "/api/products?limit=9&page=1");
    assert.equal(page1.status, 200);
    assert.equal(page1.data.products.length, 9);
    assert.equal(page1.data.pagination.total, 28);
    assert.equal(page1.data.pagination.totalPages, 4);

    const search = await client.request("GET", "/api/products?search=Headphones");
    assert.equal(search.status, 200);
    assert.equal(search.data.products.length, 1);
    assert.match(search.data.products[0].name, /Headphones/);

    const sorted = await client.request("GET", "/api/products?category=electronics&sort=price-asc");
    assert.equal(sorted.status, 200);
    const prices = sorted.data.products.map((p) => p.price);
    assert.deepEqual(prices, [...prices].sort((a, b) => a - b));

    const detail = await client.request("GET", `/api/products/${search.data.products[0]._id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.product.sku, "se-elec-01");

    const invalid = await client.request("GET", "/api/products/nonexistent-id");
    assert.equal(invalid.status, 404);
  });

  it("enforces authentication, password policy, duplicate email prevention, CSRF, and logout", async () => {
    const client = new TestClient(baseUrl);

    // Protected route rejects unauthenticated access
    const unauthCart = await client.request("GET", "/api/cart");
    assert.equal(unauthCart.status, 401);

    // Weak password rejected
    const weak = await client.request("POST", "/api/auth/register", {
      name: "Aarav Sharma",
      email: "aarav@example.com",
      password: "weak",
    });
    assert.equal(weak.status, 400);

    // CSRF missing token rejected
    const noCsrf = await client.request(
      "POST",
      "/api/auth/register",
      { name: "Aarav Sharma", email: "aarav@example.com", password: "Password123" },
      { includeCsrf: false }
    );
    assert.equal(noCsrf.status, 403);

    // Valid registration
    const reg = await client.request("POST", "/api/auth/register", {
      name: "Aarav Sharma",
      email: "Aarav@Example.com",
      password: "Password123",
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.email, "aarav@example.com");
    assert.equal(reg.data.user.passwordHash, undefined);

    // Duplicate email rejected
    const dup = await client.request("POST", "/api/auth/register", {
      name: "Another User",
      email: "aarav@example.com",
      password: "Password123",
    });
    assert.equal(dup.status, 409);

    // Session persists on /api/auth/me
    const me = await client.request("GET", "/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, "aarav@example.com");

    // Logout clears session
    const out = await client.request("POST", "/api/auth/logout");
    assert.equal(out.status, 200);
    client.csrfToken = "";
    client.cookie = "";

    const afterOut = await client.request("GET", "/api/auth/me");
    assert.equal(afterOut.status, 401);

    // Invalid login rejected
    const badLogin = await client.request("POST", "/api/auth/login", {
      email: "aarav@example.com",
      password: "WrongPassword1",
    });
    assert.equal(badLogin.status, 401);

    // Valid login succeeds
    const goodLogin = await client.request("POST", "/api/auth/login", {
      email: "aarav@example.com",
      password: "Password123",
    });
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.data.user.email, "aarav@example.com");
  });

  it("handles cart, server-side totals, manipulated price immunity, stock checks, order creation, and ownership", async () => {
    const userA = new TestClient(baseUrl);
    await userA.request("POST", "/api/auth/register", {
      name: "Priya Nair",
      email: "priya@example.com",
      password: "Password123",
    });

    const headphones = await Product.findOne({ sku: "se-elec-01" }); // price 2499, stock 18
    const outOfStock = await Product.findOne({ sku: "se-beau-04" }); // stock 0

    // Out-of-stock rejected
    const oosRes = await userA.request("POST", "/api/cart/items", {
      productId: outOfStock._id.toString(),
      quantity: 1,
    });
    assert.equal(oosRes.status, 400);

    // Invalid quantity rejected
    const badQty = await userA.request("POST", "/api/cart/items", {
      productId: headphones._id.toString(),
      quantity: 0,
    });
    assert.equal(badQty.status, 400);

    // Add valid item
    const addRes = await userA.request("POST", "/api/cart/items", {
      productId: headphones._id.toString(),
      quantity: 2,
    });
    assert.equal(addRes.status, 200);
    assert.equal(addRes.data.cart.subtotal, 4998);
    assert.equal(addRes.data.cart.shippingCost, 0);

    // Invalid shipping rejected and cart preserved
    const badShip = await userA.request("POST", "/api/orders", {
      shippingAddress: { fullName: "P", phone: "123", address: "x", city: "", state: "", pinCode: "12" },
      paymentMethod: "Cash on Delivery",
    });
    assert.equal(badShip.status, 400);
    const cartStillThere = await userA.request("GET", "/api/cart");
    assert.equal(cartStillThere.data.cart.itemCount, 2);

    // Attempt to manipulate totalAmount/unitPrice in checkout payload — server must ignore it
    const orderRes = await userA.request("POST", "/api/orders", {
      shippingAddress: {
        fullName: "Priya Nair",
        phone: "9876543210",
        address: "42 MG Road, Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560038",
      },
      paymentMethod: "Simulated Demo Payment",
      totalAmount: 1,
      subtotal: 1,
    });
    assert.equal(orderRes.status, 201);
    assert.equal(orderRes.data.order.totalAmount, 4998);
    assert.equal(orderRes.data.order.paymentStatus, "Simulated Paid (Demo)");

    // Cart cleared after order creation & stock decremented
    const cartAfter = await userA.request("GET", "/api/cart");
    assert.equal(cartAfter.data.cart.itemCount, 0);
    const updatedProduct = await Product.findById(headphones._id);
    assert.equal(updatedProduct.stock, 16);

    // User B cannot access User A's order
    const userB = new TestClient(baseUrl);
    await userB.request("POST", "/api/auth/register", {
      name: "Rohan Verma",
      email: "rohan@example.com",
      password: "Password123",
    });
    const stealOrder = await userB.request("GET", `/api/orders/${orderRes.data.order._id}`);
    assert.equal(stealOrder.status, 404);
  });

  it("supports order tracking milestones, admin-only updates, delivery partner, and return/refund lifecycle", async () => {
    const customer = new TestClient(baseUrl);
    await customer.request("POST", "/api/auth/register", {
      name: "Meera Kapoor",
      email: "meera@example.com",
      password: "Password123",
    });

    const item = await Product.findOne({ sku: "se-elec-02" }); // price 1999
    await customer.request("POST", "/api/cart/items", {
      productId: item._id.toString(),
      quantity: 2,
    });

    const orderRes = await customer.request("POST", "/api/orders", {
      shippingAddress: {
        fullName: "Meera Kapoor",
        phone: "9876501234",
        address: "18 Park Street",
        city: "Kolkata",
        state: "West Bengal",
        pinCode: "700016",
      },
      paymentMethod: "Cash on Delivery",
    });
    assert.equal(orderRes.status, 201);
    const orderId = orderRes.data.order._id;

    // 1. Initial tracking state: placed & confirmed only, future milestones pending, no delivery partner
    const track1 = await customer.request("GET", `/api/orders/${orderId}/tracking`);
    assert.equal(track1.status, 200);
    assert.equal(track1.data.tracking.deliveryPartner, null);
    assert.equal(track1.data.tracking.returnPolicy.canRequestReturn, false);
    assert.equal(track1.data.tracking.milestones[0].state, "completed");
    assert.equal(track1.data.tracking.milestones[1].state, "current");
    assert.equal(track1.data.tracking.milestones[6].state, "pending");

    // 2. Non-delivered order cannot be returned
    const earlyReturn = await customer.request("POST", "/api/returns", {
      orderId,
      productId: item._id.toString(),
      quantity: 1,
      reason: "Damaged product",
    });
    assert.equal(earlyReturn.status, 400);

    // 3. Customer cannot update tracking or assign delivery partner (403)
    const unauthUpdate = await customer.request("PATCH", `/api/orders/${orderId}/tracking`, {
      milestone: "delivered",
    });
    assert.equal(unauthUpdate.status, 403);

    const unauthPartner = await customer.request("PATCH", `/api/orders/${orderId}/delivery-partner`, {
      partnerName: "Ravi",
    });
    assert.equal(unauthPartner.status, 403);

    // 4. Create admin user & update tracking + delivery partner + mark delivered
    const admin = new TestClient(baseUrl);
    await admin.request("POST", "/api/auth/register", {
      name: "ShopEase Admin",
      email: "admin@shopease.local",
      password: "AdminPass123",
    });
    await User.updateOne({ email: "admin@shopease.local" }, { $set: { role: "admin" } });

    const partnerRes = await admin.request("PATCH", `/api/orders/${orderId}/delivery-partner`, {
      partnerName: "Arjun Rao",
      carrierName: "ShopEase Express",
      contactPhone: "9811122233",
      trackingRef: "SE-TRK-9001",
    });
    assert.equal(partnerRes.status, 200);
    assert.equal(partnerRes.data.tracking.deliveryPartner.maskedContact, "******2233");

    const shipRes = await admin.request("PATCH", `/api/orders/${orderId}/tracking`, {
      milestone: "shipped",
      description: "Dispatched from Bengaluru hub.",
      location: "Bengaluru",
    });
    assert.equal(shipRes.status, 200);
    assert.equal(shipRes.data.tracking.orderStatus, "Shipped");

    const delivRes = await admin.request("PATCH", `/api/orders/${orderId}/tracking`, {
      milestone: "delivered",
      description: "Handed over to recipient.",
      location: "Kolkata",
    });
    assert.equal(delivRes.status, 200);
    assert.equal(delivRes.data.tracking.orderStatus, "Delivered");
    assert.ok(delivRes.data.tracking.deliveredAt);
    assert.equal(delivRes.data.tracking.returnPolicy.canRequestReturn, true);

    // 5. Invalid image evidence rejected
    const badImg = await customer.request("POST", "/api/returns", {
      orderId,
      productId: item._id.toString(),
      quantity: 1,
      reason: "Damaged product",
      evidenceImages: ["data:text/plain;base64,SGVsbG8="],
    });
    assert.equal(badImg.status, 400);

    // 6. Valid return request succeeds with server-calculated refund amount
    const retRes = await customer.request("POST", "/api/returns", {
      orderId,
      productId: item._id.toString(),
      quantity: 1,
      reason: "Damaged product",
      description: "Outer box was dented.",
      evidenceImages: ["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="],
    });
    assert.equal(retRes.status, 201);
    assert.equal(retRes.data.returnRequest.refund.amount, 1999);
    assert.equal(retRes.data.returnRequest.refund.status, "Pending");
    const returnId = retRes.data.returnRequest._id;

    // 7. Duplicate return rejected (409)
    const dupRet = await customer.request("POST", "/api/returns", {
      orderId,
      productId: item._id.toString(),
      quantity: 1,
      reason: "Defective product",
    });
    assert.equal(dupRet.status, 409);

    // 8. Customer cannot update return status (403); Admin updates return & completes refund
    const custRetPatch = await customer.request("PATCH", `/api/returns/${returnId}/status`, {
      status: "Approved",
    });
    assert.equal(custRetPatch.status, 403);

    const adminRetPatch = await admin.request("PATCH", `/api/returns/${returnId}/status`, {
      status: "Approved",
      description: "Approved after photo check.",
    });
    assert.equal(adminRetPatch.status, 200);
    assert.equal(adminRetPatch.data.returnRequest.status, "Approved");

    const adminRefundPatch = await admin.request("PATCH", `/api/returns/${returnId}/refund`, {
      status: "Completed",
    });
    assert.equal(adminRefundPatch.status, 200);
    assert.equal(adminRefundPatch.data.returnRequest.refund.status, "Completed");
    assert.ok(adminRefundPatch.data.returnRequest.refund.referenceId);
    assert.ok(adminRefundPatch.data.returnRequest.refund.completedAt);

    // 9. Another user cannot view customer's tracking or return
    const outsider = new TestClient(baseUrl);
    await outsider.request("POST", "/api/auth/register", {
      name: "Outsider",
      email: "outsider@example.com",
      password: "Password123",
    });
    const stealTrack = await outsider.request("GET", `/api/orders/${orderId}/tracking`);
    assert.equal(stealTrack.status, 404);
    const stealRet = await outsider.request("GET", `/api/returns/${returnId}`);
    assert.equal(stealRet.status, 404);
  });
});
