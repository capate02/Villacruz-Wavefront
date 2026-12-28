(() => {
  const API = window.WavefrontApi.base;
  const money = value => "₱" + Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 });
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const dateLabel = value => new Date(String(value).slice(0, 10) + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
  const list = document.getElementById("reservation-list");
  list.innerHTML = '<section class="card" aria-live="polite">Loading your Villa Cruz reservations…</section>';
  let rows = [];
  let filter = "all";
  let search = "";

  function category(row) {
    if (["cancelled", "expired"].includes(row.status)) return "cancelled";
    if (row.status === "completed") return "past";
    if (new Date(String(row.check_out).slice(0, 10) + "T00:00:00") < new Date(new Date().toDateString())) return "past";
    return "upcoming";
  }

  function statusLabel(status) {
    return ({ pending_payment: "PENDING PAYMENT", pending_verification: "PAYMENT UNDER REVIEW", confirmed: "CONFIRMED", checked_in: "CHECKED IN", completed: "COMPLETED", cancelled: "CANCELLED", expired: "EXPIRED" })[status] || String(status).toUpperCase();
  }

  function render() {
    const counts = { all: rows.length, upcoming: 0, past: 0, cancelled: 0 };
    rows.forEach(row => counts[category(row)]++);
    document.querySelectorAll(".tabs .tab[data-filter]").forEach(button => {
      const key = button.dataset.filter;
      const title = key === "all" ? "All Reservations" : key === "past" ? "Past" : key[0].toUpperCase() + key.slice(1);
      button.textContent = `${title} (${counts[key]})`;
      button.classList.toggle("active", filter === key);
    });
    const visible = rows.filter(row => (filter === "all" || category(row) === filter) &&
      `${row.room_name} ${row.reservation_code} ${row.check_in} ${row.check_out}`.toLowerCase().includes(search));
    if (!visible.length) {
      list.innerHTML = '<section class="card">No reservations found. <a class="link" href="reservation.html">Make a reservation</a>.</section>';
      return;
    }
    list.innerHTML = visible.map(row => {
      const cat = category(row);
      const unit = row.rate_unit === "day" ? "day" : "night";
      const canCancel = row.status === "pending_payment" || (row.status === "pending_verification" && row.payment_status === "pending") || row.status === "confirmed";
      return `<section class="card reservation" data-status="${cat}"><div class="photo" style="background-image:url('${escapeHtml(row.image_path || "/Client/Villacruz/assets/gallery/42.jpg")}')"><span>${statusLabel(row.status)}</span></div><div><h2>${escapeHtml(row.room_name)}</h2><p class="muted">${escapeHtml(row.resort_name)}</p><div class="meta">📅 ${dateLabel(row.check_in)} – ${dateLabel(row.check_out)} · ${row.nights} ${unit}${row.nights === 1 ? "" : "s"}</div><div class="meta">♙ ${row.adults} adults, ${row.children} children · 🛏 ${escapeHtml(row.bed_info || "Cottage")}</div><div class="meta">Entrance fee: ${money(row.entrance_fee_amount)}</div><div class="meta">Payment: ${escapeHtml(row.payment_method || "—")} · ${escapeHtml(row.payment_status || "—")}</div><b>Reservation ID: ${escapeHtml(row.reservation_code)}</b><p class="muted">Due at booking: ${money(row.amount_due_at_booking)} · Balance: ${money(row.balance_due)}</p><b class="price">${money(row.total_amount)}</b></div><div class="stack"><button class="btn gold action" type="button" data-code="${escapeHtml(row.reservation_code)}">View reservation</button>${canCancel ? `<button class="btn ghost cancel-action" type="button" data-id="${row.reservation_id}">Cancel reservation</button>` : ""}</div></section>`;
    }).join("");
    list.querySelectorAll(".action").forEach(button => button.addEventListener("click", () => {
      const row = rows.find(item => item.reservation_code === button.dataset.code);
      window.alert(`Reservation ${row.reservation_code}\nStatus: ${statusLabel(row.status)}\nPayment reference: ${row.reference_number || "—"}`);
    }));
    list.querySelectorAll(".cancel-action").forEach(button => button.addEventListener("click", async () => {
      if (!window.confirm("Cancel this reservation? Any payment already received will not be refunded or returned.")) return;
      try {
        const response = await fetch(`${API}/reservations/${button.dataset.id}/cancel`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("wf_token")}` },
          body: "{}"
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Could not cancel reservation.");
        filter = "cancelled";
        toast(data.message || "Reservation cancelled. Payments are not refunded.");
        await load();
      } catch (error) { toast(error.message); }
    }));
  }

  function toast(message) {
    const element = document.getElementById("toast");
    element.textContent = message;
    element.classList.add("show");
    clearTimeout(window.villaToastTimer);
    window.villaToastTimer = setTimeout(() => element.classList.remove("show"), 3000);
  }

  document.querySelectorAll(".tabs .tab[data-filter]").forEach(button => button.addEventListener("click", () => {
    filter = button.dataset.filter;
    render();
  }));
  document.getElementById("reservation-search").addEventListener("input", event => {
    search = event.target.value.toLowerCase();
    render();
  });

  async function load() {
    let token;
    try { token = localStorage.getItem("wf_token"); } catch { token = null; }
    if (!token) {
      list.innerHTML = '<section class="card"><p>Log in to view your Villa Cruz reservations.</p><a class="btn gold" href="../../login.html">Log in</a></section>';
      return;
    }
    try {
      const response = await fetch(`${API}/reservations/mine`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load reservations.");
      rows = (data.reservations || []).filter(row => row.resort_code === "villa_cruz");
      render();
    } catch (error) {
      list.innerHTML = `<section class="card">${escapeHtml(error.message)}</section>`;
    }
  }

  const paymentReturn = new URLSearchParams(window.location.search).get("payment");
  if (paymentReturn === "returned") {
    toast("Returned from GCash checkout. Reservation status updates when PayMongo confirms payment.");
    window.history.replaceState({}, "", window.location.pathname);
  } else if (paymentReturn === "cancelled") {
    toast("GCash checkout was closed. Your reservation hold remains active for up to 30 minutes.");
    window.history.replaceState({}, "", window.location.pathname);
  }
  load();
})();
