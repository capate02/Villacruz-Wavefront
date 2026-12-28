(() => {
  const api = window.villaCustomerApi;
  if (!api) return;
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const money = value => `₱${Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 })}`;
  const dateLabel = value => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }) : "—";
  const rateUnit = room => room.rate_unit === "day" ? "day" : "night";

  function showStats(data) {
    const values = [
      ["🗓", data.upcomingCount || 0, "Upcoming reservations"],
      ["✓", data.pastCount || 0, "Past reservations"],
      ["♡", data.savedCount || 0, "Saved rooms & rentals"],
      ["▣", data.totalBookings || 0, "Total reservations"]
    ];
    document.querySelectorAll(".stats .stat").forEach((stat, index) => {
      const [icon, count, label] = values[index];
      stat.innerHTML = `${icon} <strong>${escapeHtml(count)}</strong> ${escapeHtml(label)}`;
    });
  }

  function showNextReservation(row) {
    const section = [...document.querySelectorAll("main section.card")].find(card => card.querySelector("h2")?.textContent.includes("Upcoming Reservation"));
    if (!section) return;
    const container = section.querySelector(".reservation");
    if (!container) return;
    if (!row) {
      container.innerHTML = `<div class="photo"><span>YOUR NEXT GETAWAY</span></div><div><h2>No upcoming reservations</h2><p class="muted">Choose a Villa Cruz room, cottage, or rental and check availability for your dates.</p></div><a class="btn" href="reservation.html">Browse stays</a>`;
      return;
    }
    const status = ({ pending_payment: "Pending payment", pending_verification: "Payment under review", confirmed: "Confirmed", checked_in: "Checked in" })[row.status] || String(row.status || "Reservation").replaceAll("_", " ");
    container.innerHTML = `<div class="photo"><img style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" src="${escapeHtml(row.image_path || "assets/gallery/42.jpg")}" alt="${escapeHtml(row.room_name)}" loading="lazy"><span>${escapeHtml(status)}</span></div><div><h2>${escapeHtml(row.room_name)}</h2><p class="muted">Villa Cruz Nature’s Resort · ${escapeHtml(row.reservation_code)}</p><div class="meta">📅 ${dateLabel(row.check_in)} – ${dateLabel(row.check_out)} · ${Number(row.nights || 0)} ${escapeHtml(row.rate_unit === "day" ? "day(s)" : "night(s)")}</div><div class="meta">♙ ${Number(row.adults || 0)} adults · ${Number(row.children || 0)} children</div><b class="price">${money(row.total_amount)}</b></div><a class="btn" href="reservations.html">View reservation</a>`;
  }

  function showFeatured(roomTypes) {
    const section = [...document.querySelectorAll("main section.card")].find(card => card.querySelector("h2")?.textContent.includes("Featured Cottages"));
    const grid = section?.querySelector(".grid.cols-3");
    if (!grid) return;
    const featured = [...roomTypes].sort((a, b) => Number(a.price_per_night || 0) - Number(b.price_per_night || 0)).slice(0, 3);
    grid.innerHTML = featured.map(room => `<article class="card cottage"><div class="photo"><img style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" src="${escapeHtml(room.image_path || "assets/gallery/42.jpg")}" alt="${escapeHtml(room.room_name)} at Villa Cruz" loading="lazy"><span>${escapeHtml(room.rate_unit === "day" ? "Day rental" : "Overnight stay")}</span></div><h3>${escapeHtml(room.room_name)}</h3><p class="meta">${room.max_guests === null ? "Guest limit to be confirmed" : `Up to ${Number(room.max_guests)} guests`}</p><div class="section-head"><b class="price">${money(room.price_per_night)}</b><small> / ${escapeHtml(rateUnit(room))}</small></div><a class="btn full" href="reservation.html?roomType=${encodeURIComponent(room.room_type_id)}">Check availability</a></article>`).join("") || '<p class="muted">No rooms or rentals are listed yet.</p>';
  }

  async function showAmenities() {
    const list = document.querySelector(".list");
    if (!list) return;
    list.innerHTML = '<li>Loading current resort amenities…</li>';
    try {
      const data = await api.request("/resorts/villa_cruz/customer-content/amenities");
      list.innerHTML = (data.items || []).slice(0, 4).map(item => `<li>${escapeHtml(item.name)}<b>${escapeHtml(item.description)}</b></li>`).join("") || "<li>Contact the resort for current amenities.</li>";
    } catch { list.innerHTML = '<li><a class="link" href="information.html?section=amenities">View resort amenities</a></li>'; }
  }

  async function load() {
    const roomRequest = api.request("/resorts/villa_cruz/room-types");
    showAmenities();
    try {
      const [dashboard, catalog] = await Promise.all([
        api.request("/resorts/villa_cruz/dashboard"),
        roomRequest
      ]);
      showStats(dashboard);
      showNextReservation(dashboard.nextReservation);
      showFeatured(catalog.roomTypes || []);
    } catch (error) {
      showFeatured((await roomRequest.catch(() => ({ roomTypes: [] }))).roomTypes || []);
      showNextReservation(null);
      const stats = document.querySelector(".stats");
      if (stats) stats.innerHTML = `<section class="card" style="grid-column:1/-1"><p>${escapeHtml(error.message)}</p><a class="btn gold" href="../../login.html">Log in to see your reservations and saved rooms</a></section>`;
    }
  }

  const feature = document.querySelector(".feature");
  if (feature) feature.innerHTML = `<div class="photo"><img src="assets/gallery/rates.jpg" alt="Villa Cruz posted room and entrance rates" loading="lazy"><span>Villa Cruz rates</span></div><div class="feature-body"><h2>Plan your Villa Cruz visit</h2><p class="muted">See the posted rates, choose a stay or day rental, and check availability.</p><a class="btn gold" href="offers.html">View rooms and rates</a></div>`;
  showStats({ upcomingCount: 0, pastCount: 0, savedCount: 0, totalBookings: 0 });
  showNextReservation(null);
  showFeatured([]);
  load();
})();
