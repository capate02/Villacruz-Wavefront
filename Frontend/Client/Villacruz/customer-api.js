(() => {
  const base = window.WavefrontApi.base;
  function token() {
    try { return localStorage.getItem("wf_token"); } catch { return null; }
  }
  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const session = token();
    if (session) headers.set("Authorization", `Bearer ${session}`);
    if (options.body !== undefined && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    const response = await fetch(`${base}${path}`, { ...options, headers, cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || "The request could not be completed.");
      error.status = response.status;
      throw error;
    }
    return data;
  }
  function notify(message) {
    const element = document.getElementById("toast");
    if (!element) return;
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(window.villaToastTimer);
    window.villaToastTimer = setTimeout(() => element.classList.remove("show"), 3200);
  }
  window.villaCustomerApi = { request, token, notify, base };
})();
