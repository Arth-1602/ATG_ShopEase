/**
 * ShopEase API Client (api.js)
 * Central fetch wrapper for all backend /api/* calls.
 * - Sends HTTP-only session cookies via credentials: "include"
 * - Automatically attaches CSRF token on state-changing requests
 */

window.ShopEaseAPI = (() => {
  let csrfToken = null;

  function formatINR(amount) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);
  }

  async function ensureCsrfToken(forceRefresh = false) {
    if (csrfToken && !forceRefresh) return csrfToken;
    const res = await fetch("/api/auth/csrf-token", {
      method: "GET",
      credentials: "include",
    });
    const data = await res.json();
    if (data && data.csrfToken) {
      csrfToken = data.csrfToken;
    }
    return csrfToken;
  }

  function setCsrfToken(token) {
    if (token) csrfToken = token;
  }

  async function request(method, path, body = null, retryCsrf = true) {
    const upper = method.toUpperCase();
    const isSafe = upper === "GET" || upper === "HEAD" || upper === "OPTIONS";
    const headers = {};

    if (!isSafe) {
      const token = await ensureCsrfToken();
      if (token) headers["x-csrf-token"] = token;
    }

    if (body !== null) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(path, {
      method: upper,
      credentials: "include",
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });

    const data = await res.json().catch(() => ({
      ok: false,
      message: "Unexpected server response.",
    }));

    if (data && data.csrfToken) {
      csrfToken = data.csrfToken;
    }

    // Retry once if session rotated and CSRF token expired
    if (res.status === 403 && !isSafe && retryCsrf) {
      await ensureCsrfToken(true);
      return request(method, path, body, false);
    }

    if (!res.ok) {
      const err = new Error(data.message || "Request failed.");
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  return {
    formatINR,
    setCsrfToken,
    get: (path) => request("GET", path),
    post: (path, body) => request("POST", path, body),
    patch: (path, body) => request("PATCH", path, body),
    del: (path) => request("DELETE", path),
  };
})();
