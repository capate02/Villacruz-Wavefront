(() => {
  const API = window.WavefrontApi.base;
  const root = document.getElementById("page-content");
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const money = value => "₱" + Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 });
  const tabs = [
    ["overview", "ⓘ Overview"],
    ["amenities", "≋ Amenities"],
    ["rooms", "⌂ Rooms & Villas"],
    ["function-hall", "▦ Function Hall"],
    ["activities", "♧ Activities"],
    ["location", "⌖ Location"]
  ];
  let requestController = null;
  let selectedSection = "overview";

  function renderBanner() {
    return '<section class="hero"><div class="hero-copy"><div class="eyebrow">Wavefront Beach Resort · San Roque, Northern Samar</div>' +
      '<h2>Resort Information</h2><p>Explore resort details, amenities, accommodations, activities, and location.</p></div>' +
      '<div class="hero-note">Sun. Sea. Sand.<br>Unforgettable Memories.</div></section>';
  }

  function renderTabs() {
    return '<nav class="info-tabs" aria-label="Resort information sections">' + tabs.map(([key, label]) =>
      '<button type="button" class="tab' + (key === selectedSection ? ' active' : '') + '" data-section="' + key + '" aria-pressed="' + (key === selectedSection) + '">' + label + '</button>'
    ).join("") + '</nav>';
  }

  function featureList(items) {
    return '<ul class="row-list">' + (items || []).map(item => '<li>✓ ' + escapeHtml(item) + '</li>').join("") + '</ul>';
  }

  function cardGrid(items, renderItem) {
    if (!items || !items.length) return '<p class="muted">No information has been added yet.</p>';
    return '<div class="item-grid information-card-grid">' + items.map(renderItem).join("") + '</div>';
  }

  function renderOverview(data) {
    const details = (data.details || []).map(item => '<li>' + escapeHtml(item.label) + '<b>' +
      (item.href ? '<a href="' + escapeHtml(item.href) + '">' + escapeHtml(item.value) + '</a>' : escapeHtml(item.label === "Resort" ? data.resort?.name : item.value)) + '</b></li>').join("");
    const highlights = (data.highlights || []).map(item => '<span class="quick"><span>✓</span>' + escapeHtml(item) + '</span>').join("");
    const faqs = (data.faqs || []).map(item => '<details><summary>' + escapeHtml(item.question) + '</summary><p class="muted">' + escapeHtml(item.answer) + '</p></details>').join("");
    return '<div class="grid info-layout"><div class="stack"><section class="card"><h3>' + escapeHtml(data.title) + '</h3>' +
      '<p>' + escapeHtml(data.description) + '</p><div class="quick-grid">' + highlights + '</div></section>' +
      '<section class="card"><div class="section-head"><h3>Resort Policies</h3></div>' + featureList(data.policies) + '</section>' +
      '<section class="card"><h3>Frequently Asked Questions</h3>' + faqs + '</section></div>' +
      '<aside class="stack"><section class="card"><h3>Resort Details</h3><ul class="row-list">' + details + '</ul></section>' +
      '<section class="card"><h3>Plan your visit</h3><p class="muted">Check current cottage and room options before booking.</p><a class="btn full" href="reservation.html">Make a Reservation</a></section></aside></div>';
  }

  function renderAmenities(data) {
    return '<section class="card"><div class="section-head"><div><h3>' + escapeHtml(data.title) + '</h3><p class="muted">Facilities and services listed for Wavefront Beach Resort.</p></div></div>' +
      cardGrid(data.items, item => '<article class="card item-card"><div class="photo" data-photo-label="' + escapeHtml(item.name).toLowerCase() + '"><span class="photo-label">' + escapeHtml(item.name) + '</span></div>' +
        '<h4>' + escapeHtml(item.name) + '</h4><p>' + escapeHtml(item.description) + '</p>' + featureList(item.features) + '</article>') + '</section>';
  }

  function renderRooms(data) {
    return '<section class="card"><div class="section-head"><div><h3>' + escapeHtml(data.title) + '</h3><p class="muted">Rates, guest limits, and unit counts are read from the resort database.</p></div><a href="reservation.html">Book a stay →</a></div>' +
      cardGrid(data.items, room => '<article class="card item-card"><div class="photo" data-photo-label="' + escapeHtml(room.room_name).toLowerCase() + '"><span class="photo-label">' + escapeHtml(room.view_label || "Wavefront accommodation") + '</span></div>' +
        '<h4>' + escapeHtml(room.room_name) + '</h4><p>' + escapeHtml(room.description || "Ask the resort for more details about this accommodation.") + '</p>' +
        '<div class="meta">' + [room.bed_info, room.max_guests ? "Up to " + room.max_guests + " guests" : null, room.area_sqm ? room.area_sqm + " m²" : null].filter(Boolean).map(escapeHtml).join(" · ") + '</div>' +
        (Array.isArray(room.amenities) && room.amenities.length ? featureList(room.amenities) : '') +
        '<div class="section-head information-room-rate"><strong class="price">' + (room.price_per_night === null ? "Rate unavailable" : money(room.price_per_night)) + '</strong><span class="muted"> / ' + escapeHtml(room.rate_unit === "day" ? "day" : "night") + '</span></div>' +
        '<p class="muted">' + Number(room.total_units || 0) + ' unit' + (Number(room.total_units || 0) === 1 ? '' : 's') + ' recorded</p></article>') + '</section>';
  }

  function renderFunctionHall(data) {
    const items = data.items || [];
    const content = items.length ? cardGrid(items, room => '<article class="card item-card"><div class="photo" data-photo-label="' + escapeHtml(room.room_name).toLowerCase() + '"><span class="photo-label">Function Hall</span></div>' +
      '<h4>' + escapeHtml(room.room_name) + '</h4><p>' + escapeHtml(room.description || "Contact the resort for venue setup and details.") + '</p>' +
      '<div class="meta">' + [room.bed_info, room.max_guests ? "Capacity recorded: " + room.max_guests : null, room.area_sqm ? room.area_sqm + " m²" : null].filter(Boolean).map(escapeHtml).join(" · ") + '</div>' +
      '<strong class="price">' + (room.price_per_night === null ? "Rate unavailable" : money(room.price_per_night)) + '</strong><p class="muted">' + Number(room.total_units || 0) + ' unit(s) recorded</p></article>') :
      '<div class="information-empty"><h4>No function hall listing yet</h4><p class="muted">' + escapeHtml(data.emptyMessage) + '</p></div>';
    return '<section class="card"><h3>' + escapeHtml(data.title) + '</h3><p class="muted">Function hall records are loaded from the resort room types in MySQL.</p>' + content + '</section>';
  }

  function renderActivities(data) {
    return '<section class="card"><div class="section-head"><div><h3>' + escapeHtml(data.title) + '</h3><p class="muted">Activity options and sample rates currently listed by the resort.</p></div></div>' +
      cardGrid(data.items, item => '<article class="card item-card"><div class="photo" data-photo-label="' + escapeHtml(item.name).toLowerCase() + '"><span class="photo-label">' + escapeHtml(item.name) + '</span></div>' +
        '<h4>' + escapeHtml(item.name) + '</h4><p>' + escapeHtml(item.description) + '</p>' + featureList(item.features) +
        '<div class="section-head information-room-rate"><strong class="price">' + (Number(item.price) === 0 ? "Free" : money(item.price)) + '</strong><span class="muted">' + (item.unit ? ' / ' + escapeHtml(item.unit) : '') + '</span></div></article>') + '</section>';
  }

  function renderLocation(data) {
    const phoneHref = "tel:" + String(data.phone || "").replace(/[^\d+]/g, "");
    const emailHref = "mailto:" + String(data.email || "");
    return '<div class="grid info-layout"><section class="card"><h3>' + escapeHtml(data.title) + '</h3><p>' + escapeHtml(data.address) + '</p>' +
      '<div class="photo information-map" data-photo-label="beach area"><span class="photo-label">Wavefront Beach Resort · San Roque, Northern Samar</span></div>' +
      '<a class="btn" href="' + escapeHtml(data.mapUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(data.directions) + ' ↗</a></section>' +
      '<aside class="stack"><section class="card"><h3>Contact Wavefront</h3><ul class="row-list"><li>Hours <b>' + escapeHtml(data.businessHours) + '</b></li><li>Weekly event <b>' + escapeHtml(data.weeklyEvent) + '</b></li><li>Phone <b><a href="' + escapeHtml(phoneHref) + '">' + escapeHtml(data.phone) + '</a></b></li><li>Email <b><a href="' + escapeHtml(emailHref) + '">' + escapeHtml(data.email) + '</a></b></li><li>Facebook <b>' + escapeHtml(data.facebookPage) + '</b></li></ul></section></aside></div>';
  }

  function sectionMarkup(data) {
    switch (data.section) {
      case "overview": return renderOverview(data);
      case "amenities": return renderAmenities(data);
      case "rooms": return renderRooms(data);
      case "function-hall": return renderFunctionHall(data);
      case "activities": return renderActivities(data);
      case "location": return renderLocation(data);
      default: return '<section class="card"><p class="muted">This resort information section is unavailable.</p></section>';
    }
  }

  async function loadSection(section) {
    selectedSection = section;
    if (requestController) requestController.abort();
    requestController = new AbortController();
    const panel = document.getElementById("information-panel");
    root.querySelectorAll(".info-tabs .tab").forEach(button => {
      const active = button.dataset.section === section;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    panel.innerHTML = '<p class="muted">Loading ' + escapeHtml(tabs.find(tab => tab[0] === section)?.[1].replace(/^[^ ]+ /, "") || "resort information") + '…</p>';
    try {
      const response = await fetch(API + "/resorts/wavefront/information/" + encodeURIComponent(section), {
        cache: "no-store",
        signal: requestController.signal
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load resort information.");
      if (section !== selectedSection) return;
      panel.innerHTML = sectionMarkup(data);
    } catch (error) {
      if (error.name === "AbortError") return;
      panel.innerHTML = '<section class="card information-error"><h3>Could not load this section</h3><p class="muted">' +
        escapeHtml(error.message || "Make sure the backend and database are running.") + '</p><button class="btn" type="button" data-retry-section="' + escapeHtml(section) + '">Try again</button></section>';
    }
  }

  root.innerHTML = renderBanner() + renderTabs() + '<section id="information-panel" class="information-panel" aria-live="polite"><section class="card"><p class="muted">Loading resort information…</p></section></section>';
  root.querySelector(".info-tabs").addEventListener("click", event => {
    const button = event.target.closest("button[data-section]");
    if (button) loadSection(button.dataset.section);
  });
  root.addEventListener("click", event => {
    const retryButton = event.target.closest("[data-retry-section]");
    if (retryButton) loadSection(retryButton.dataset.retrySection);
  });
  loadSection("overview");
})();
