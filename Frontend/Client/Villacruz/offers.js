(() => {
  const API = window.WavefrontApi.base;
  const money = value => "₱" + Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 });
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const content = document.querySelector("main .grid.cols-main");
  const tabs = document.querySelector("main .tabs");
  if (!content || !tabs) return;

  const categoryFor = room => room.room_name.toLowerCase().includes("spa")
    ? "Spa Rooms"
    : room.room_name.toLowerCase().includes("function hall")
      ? "Function Hall"
      : room.room_name.toLowerCase().includes("day rent")
        ? "Day Rentals"
        : "Rooms & Cottages";

  function render(roomTypes, savedIds = new Set()) {
    const categories = ["All Offers", ...new Set(roomTypes.map(categoryFor))];
    tabs.innerHTML = categories.map((category, index) => `<button class="tab${index === 0 ? " active" : ""}" type="button" data-filter="${category}" aria-pressed="${index === 0}">${category}</button>`).join("");
    content.innerHTML = `<div class="grid cols-3 offer-grid"></div><aside class="stack"><section class="card"><h2>Villa Cruz rate notes</h2><div class="photo offer-rate-photo"><img src="assets/gallery/rates.jpg" alt="Villa Cruz rates poster" loading="lazy"><span>Posted rate card</span></div><p>The posted entrance fee is ₱250 per guest. Contact Villa Cruz to confirm current fees before arrival.</p><p class="muted">Room, spa, function hall, and Day Rent Cottage rates are per day. Overnight Cottage is per night.</p><a class="btn gold full" href="reservation.html">Check dates and reserve</a></section><section class="card"><h2>Choose your booking dates</h2><p class="muted">Availability is checked against Villa Cruz inventory before you submit a reservation request.</p><a class="btn ghost full" href="gallery.html">View resort photos</a></section></aside>`;
    const grid = content.querySelector(".offer-grid");
    grid.innerHTML = roomTypes.map(room => {
      const category = categoryFor(room);
      const capacity = room.max_guests === null ? "Guest limit to be confirmed" : `Maximum ${room.max_guests} guests`;
      const available = Number(room.available_units || 0);
      const photo = room.image_path || "assets/gallery/42.jpg";
      const isSaved = savedIds.has(Number(room.room_type_id));
      return `<article class="card event-card" data-category="${escapeHtml(category)}"><div class="photo"><img src="${escapeHtml(photo)}" alt="${escapeHtml(room.room_name)} at Villa Cruz" loading="lazy"><span>${escapeHtml(category)}</span></div><h3>${escapeHtml(room.room_name)}</h3><p>${escapeHtml(room.description || capacity)}</p><div class="meta">${escapeHtml(capacity)} · ${available} unit${available === 1 ? "" : "s"} listed</div><div class="section-head"><b class="price">${money(room.price_per_night)} / ${room.rate_unit === "day" ? "day" : "night"}</b><button class="favorite-button${isSaved ? " saved" : ""}" type="button" data-favorite="${room.room_type_id}" aria-pressed="${isSaved}" title="${isSaved ? "Remove from" : "Save to"} favorites">${isSaved ? "♥ Saved" : "♡ Save"}</button></div><a class="btn gold full" href="reservation.html?roomType=${encodeURIComponent(room.room_type_id)}">${available ? "Choose dates" : "Check availability"}</a></article>`;
    }).join("") || '<p class="muted">No Villa Cruz rooms or rentals are available yet.</p>';

    tabs.addEventListener("click", event => {
      const button = event.target.closest("[data-filter]");
      if (!button) return;
      tabs.querySelectorAll(".tab").forEach(tab => {
        const selected = tab === button;
        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-pressed", String(selected));
      });
      grid.querySelectorAll(".event-card").forEach(card => {
        card.hidden = button.dataset.filter !== "All Offers" && card.dataset.category !== button.dataset.filter;
      });
    });
    grid.addEventListener("click", async event => {
      const button = event.target.closest("[data-favorite]");
      if (!button) return;
      const customerApi = window.villaCustomerApi;
      if (!customerApi?.token()) {
        window.location.href = "../../login.html";
        return;
      }
      button.disabled = true;
      try {
        const id = Number(button.dataset.favorite);
        const result = await customerApi.request(button.getAttribute("aria-pressed") === "true" ? `/customer/favorites/${id}/remove` : "/customer/favorites", {
          method: "POST",
          body: JSON.stringify(button.getAttribute("aria-pressed") === "true" ? {} : { roomTypeId: id })
        });
        savedIds = new Set((result.favorites || []).map(item => Number(item.room_type_id)));
        grid.querySelectorAll("[data-favorite]").forEach(item => {
          const saved = savedIds.has(Number(item.dataset.favorite));
          item.classList.toggle("saved", saved);
          item.setAttribute("aria-pressed", String(saved));
          item.textContent = saved ? "♥ Saved" : "♡ Save";
          item.title = `${saved ? "Remove from" : "Save to"} favorites`;
        });
        customerApi.notify(result.message || "Favorites updated.");
      } catch (error) { customerApi.notify(error.message); }
      finally { button.disabled = false; }
    });
  }

  content.innerHTML = '<p class="muted" aria-live="polite">Loading current room and rental rates…</p>';
  fetch(`${API}/resorts/villa_cruz/room-types`, { cache: "no-store" })
    .then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load Villa Cruz rates.");
      return data.roomTypes || [];
    })
    .then(async roomTypes => {
      let savedIds = new Set();
      if (window.villaCustomerApi?.token()) {
        try {
          const data = await window.villaCustomerApi.request("/customer/favorites");
          savedIds = new Set((data.favorites || []).map(item => Number(item.room_type_id)));
        } catch { /* Public room listings remain available if a saved list cannot load. */ }
      }
      render(roomTypes, savedIds);
    })
    .catch(error => { content.innerHTML = `<section class="card"><p class="muted">${escapeHtml(error.message)}</p><a class="btn gold" href="reservation.html">Open reservation page</a></section>`; });
})();
