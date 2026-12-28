(() => {
  const API = window.WavefrontApi.base;
  const root = document.getElementById("page-content");
  const money = value => "₱" + Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 });
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const dateLabel = value => new Date(String(value).slice(0, 10) + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
  const state = { rows: [], filter: "all", query: "" };
  const banner = '<section class="hero"><div class="hero-copy"><div class="eyebrow">Wavefront Beach Resort</div><h2>My Reservations</h2><p>View and manage your current and past stays at Wavefront Beach Resort.</p></div><div class="hero-note">Sun. Sea.<br>Sand. Memories.</div></section>';
  root.innerHTML = banner + '<div class="tabs reservation-filters"><button class="tab active" data-filter="all">All Reservations (0)</button><button class="tab" data-filter="upcoming">Upcoming (0)</button><button class="tab" data-filter="past">Past Reservations (0)</button><button class="tab" data-filter="cancelled">Cancelled (0)</button><input class="search reservation-search" placeholder="Search reservation ID, room, or date..." aria-label="Search reservations"></div><div class="grid two-col"><div class="reservation-list" id="reservation-list"><section class="card">Loading your reservations…</section></div><aside class="stack"><section class="card"><h3>Quick Actions</h3><div class="quick-grid"><a class="quick" href="reservation.html"><span>▦</span>Make a Reservation</a><a class="quick" href="offers.html"><span>◇</span>Special Offers</a><a class="quick" href="gallery.html"><span>♡</span>Saved Rooms</a><a class="quick" href="events.html"><span>▦</span>Events</a></div></section><section class="card"><h3>Wavefront Rewards</h3><strong class="price">1,250 Points</strong><p class="muted">Rewards are shown here as a sample.</p><a class="btn full" href="offers.html">View Rewards</a></section></aside></div>';

  function category(row) {
    if (["cancelled", "expired"].includes(row.status)) return "cancelled";
    if (["completed"].includes(row.status)) return "past";
    if (row.check_out && new Date(String(row.check_out).slice(0, 10) + "T00:00:00") < new Date(new Date().toDateString())) return "past";
    return "upcoming";
  }

  function label(row) {
    return ({ pending_payment: "PENDING PAYMENT", pending_verification: "PAYMENT UNDER REVIEW", confirmed: "CONFIRMED", checked_in: "CHECKED IN", completed: "COMPLETED", cancelled: "CANCELLED", expired: "EXPIRED" })[row.status] || String(row.status).toUpperCase();
  }

  function render() {
    const counts = { all: state.rows.length, upcoming: 0, past: 0, cancelled: 0 };
    state.rows.forEach(row => counts[category(row)]++);
    document.querySelectorAll(".reservation-filters .tab").forEach(tab => {
      const filter = tab.dataset.filter;
      tab.textContent = (filter === "past" ? "Past Reservations" : filter[0].toUpperCase() + filter.slice(1)) + " (" + counts[filter] + ")";
      tab.classList.toggle("active", filter === state.filter);
    });
    const rows = state.rows.filter(row => (state.filter === "all" || category(row) === state.filter) &&
      (row.room_name + " " + row.reservation_code + " " + row.check_in + " " + row.check_out).toLowerCase().includes(state.query));
    const list = document.getElementById("reservation-list");
    if (!rows.length) {
      list.innerHTML = '<section class="card">No reservations found for this filter. <a class="link" href="reservation.html">Book a stay</a>.</section>';
      return;
    }
    list.innerHTML = rows.map(row => {
      const cat = category(row);
      const guests = `${row.adults} adult${row.adults === 1 ? "" : "s"}, ${row.children} children`;
      const unit = row.rate_unit === "day" ? "day" : "night";
      const canCancel = row.status === "pending_payment" || (row.status === "pending_verification" && row.payment_status === "pending") || row.status === "confirmed";
      return `<article class="card reservation-row" data-status="${cat}"><div class="photo" data-photo-label="${escapeHtml(row.room_name).toLowerCase()}"><span class="photo-label">${label(row)}</span></div><div><h3>${escapeHtml(row.room_name)}</h3><div class="muted">${escapeHtml(row.resort_name)}</div><div class="meta">▦ ${dateLabel(row.check_in)} – ${dateLabel(row.check_out)} (${row.nights} ${unit}${row.nights === 1 ? "" : "s"})</div><div class="meta">♙ ${guests} · 🛏 ${escapeHtml(row.bed_info || "Room")}</div><div class="meta">Entrance fee: ${money(row.entrance_fee_amount)}</div><div class="meta">Payment: ${escapeHtml(row.payment_method || "—")} · ${escapeHtml(row.payment_status || "—")}</div><strong>Reservation ID: ${escapeHtml(row.reservation_code)}</strong><div class="reservation-actions"><div><small>Total amount</small><h3 class="price">${money(row.total_amount)}</h3><small>Due at booking: ${money(row.amount_due_at_booking)}<br>Balance: ${money(row.balance_due)}</small></div>${canCancel ? `<button class="btn ghost cancel-action" type="button" data-id="${row.reservation_id}">Cancel reservation</button>` : ""}</div></article>`;
    }).join("");
  }

  document.querySelectorAll(".reservation-filters .tab").forEach(tab => tab.addEventListener("click", () => {
    state.filter = tab.dataset.filter;
    render();
  }));
  document.querySelector(".reservation-search").addEventListener("input", event => {
    state.query = event.target.value.toLowerCase();
    render();
  });

  document.getElementById("reservation-list").addEventListener("click", async event => {
    const button = event.target.closest(".cancel-action");
    if (!button || !window.confirm("Cancel this reservation? Any payment already received will not be refunded or returned.")) return;
    button.disabled = true;
    try {
      const response = await fetch(`${API}/reservations/${button.dataset.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("wf_token")}` },
        body: "{}"
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not cancel reservation.");
      state.filter = "cancelled";
      window.WavefrontUI.toast(data.message || "Reservation cancelled. Payments are not refunded.");
      await load();
    } catch (error) {
      window.WavefrontUI.toast(error.message);
      button.disabled = false;
    }
  });

  async function load() {
    let token;
    try { token = localStorage.getItem("wf_token"); } catch { token = null; }
    if (!token) {
      document.getElementById("reservation-list").innerHTML = '<section class="card">Log in to view your reservations.</section>';
      return;
    }
    try {
      const response = await fetch(API + "/reservations/mine", { headers: { Authorization: "Bearer " + token } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load reservations.");
      state.rows = (data.reservations || []).filter(row => row.resort_code === "wavefront");
      render();
    } catch (error) {
      document.getElementById("reservation-list").innerHTML = '<section class="card">' + escapeHtml(error.message) + '</section>';
    }
  }
  const paymentReturn = new URLSearchParams(window.location.search).get("payment");
  if (paymentReturn === "returned") {
    window.WavefrontUI.toast("Returned from GCash checkout. Reservation status updates when PayMongo confirms payment.");
    window.history.replaceState({}, "", window.location.pathname);
  } else if (paymentReturn === "cancelled") {
    window.WavefrontUI.toast("GCash checkout was closed. Your reservation hold remains active for up to 30 minutes.");
    window.history.replaceState({}, "", window.location.pathname);
  }
  load();
})();
