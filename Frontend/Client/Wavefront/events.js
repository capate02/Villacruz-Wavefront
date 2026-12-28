(function () {
  const root = document.getElementById("page-content");
  const API = window.WavefrontApi.base;
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const banner = '<section class="hero"><div class="hero-copy"><div class="eyebrow">Wavefront Beach Resort</div><h2>Resort Events</h2><p>Explore celebrations and events currently listed by the resort team.</p></div><div class="hero-note">Special Events<br>Unforgettable Moments</div></section>';
  root.innerHTML = banner + '<section class="card"><p class="muted">Loading current resort events…</p></section>';
  fetch(API + "/resorts/wavefront/information/events", { cache: "no-store" }).then(async response => {
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not load resort events.");
    const events = data.items || [];
    const categories = [...new Set(events.map(event => event.category).filter(Boolean))];
    const cards = events.map(event => `<article class="card item-card" data-category="${escapeHtml(event.category || "all")}"><div class="photo" data-photo-label="${escapeHtml((event.label || event.name || event.title).toLowerCase())}"><span class="photo-label">${escapeHtml(event.label || event.name || event.title)}</span></div>${event.tag ? `<span class="tag">${escapeHtml(event.tag)}</span>` : ""}<h4>${escapeHtml(event.name || event.title)}</h4><p>${escapeHtml(event.description || "Contact the resort for event details.")}</p><div class="meta">${escapeHtml(event.features || "Ask the resort about dates, packages, and availability.")}</div>${event.startDate ? `<div class="meta">${escapeHtml(new Date(`${event.startDate}T00:00:00`).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }))}</div>` : ""}<a class="btn full action" href="tel:+639756319258">Ask about this event</a></article>`).join("");
    root.innerHTML = banner + `<div class="tabs event-filters"><button class="tab active" data-filter="all">All Events</button>${categories.map(category => `<button class="tab" data-filter="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join("")}</div><div class="grid events-layout"><div class="item-grid event-cards">${cards || '<section class="card"><h3>No public events listed</h3><p class="muted">Contact the resort about private celebrations and venue availability.</p></section>'}</div><aside class="stack"><section class="card"><h3>Current Resort Events</h3><ul class="row-list">${events.slice(0, 6).map(event => `<li>${escapeHtml(event.name || event.title)}<b>${event.startDate ? escapeHtml(new Date(`${event.startDate}T00:00:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric" })) : "Date to be confirmed"}</b></li>`).join("") || '<li>No events listed.</li>'}</ul></section><section class="card"><h3>Plan Your Special Event</h3><p class="muted">Our event team can help with a celebration or group gathering.</p><a class="btn full" href="tel:+639756319258">Contact Wavefront</a></section></aside></div>`;
    document.querySelectorAll(".event-filters .tab").forEach(button => button.addEventListener("click", () => {
      document.querySelectorAll(".event-filters .tab").forEach(tab => tab.classList.toggle("active", tab === button));
      document.querySelectorAll(".event-cards .item-card").forEach(card => { card.hidden = button.dataset.filter !== "all" && card.dataset.category !== button.dataset.filter; });
    }));
  }).catch(error => { root.innerHTML = banner + `<section class="card"><h3>Could not load current events</h3><p class="muted">${escapeHtml(error.message)}</p></section>`; });
})();
