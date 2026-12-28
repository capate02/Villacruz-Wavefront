(function () {
  const root = document.getElementById("page-content");
  const API = window.WavefrontApi.base;
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const banner = '<section class="hero"><div class="hero-copy"><div class="eyebrow">Wavefront Beach Resort</div><h2>World-Class Amenities</h2><p>Explore facilities and services listed by the resort team.</p></div><div class="hero-note">More Than a Stay<br>A Beach Experience</div></section>';
  root.innerHTML = banner + '<section class="card"><p class="muted">Loading current resort amenities…</p></section>';
  fetch(API + "/resorts/wavefront/information/amenities", { cache: "no-store" }).then(async response => {
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not load resort amenities.");
    const items = data.items || [];
    const cards = items.map(item => {
      const details = item.features || item.description || "Contact the resort for current details.";
      const availability = item.status === "available" ? "Available" : item.status === "maintenance" ? "Under maintenance" : "Currently unavailable";
      return `<article class="card item-card" data-category="${escapeHtml(item.category || "all")}"><div class="photo" data-photo-label="${escapeHtml((item.label || item.name).toLowerCase())}"><span class="photo-label">${escapeHtml(item.label || item.name)}</span></div>${item.tag ? `<span class="tag">${escapeHtml(item.tag)}</span>` : ""}<h4>${escapeHtml(item.name)}</h4><p>${escapeHtml(item.description)}</p><div class="meta">${escapeHtml(details)}</div><div class="meta"><b>${escapeHtml(availability)}</b>${item.fee ? ` · ₱${Number(item.fee).toLocaleString("en-PH")} ${escapeHtml(item.feeUnit || "")}` : ""}</div><a class="btn full" href="gallery.html">View Photos</a></article>`;
    }).join("");
    root.innerHTML = banner + `<div class="grid amenities-layout"><div class="item-grid amenities-cards">${cards || '<section class="card"><h3>No amenities listed</h3><p class="muted">Please contact the resort for current facilities.</p></section>'}</div><aside class="stack"><section class="card"><h3>Resort Amenities at a Glance</h3><div class="quick-grid">${items.map(item => `<span class="quick"><span>✓</span>${escapeHtml(item.name)}</span>`).join("") || '<span class="muted">No amenities listed.</span>'}</div></section><section class="card"><h3>Need more information?</h3><p class="muted">Ask the resort team about current hours, fees, and access.</p><a class="btn full" href="tel:+639756319258">Contact Wavefront</a><a class="btn ghost full" href="reservation.html">Make a Reservation</a></section></aside></div>`;
  }).catch(error => { root.innerHTML = banner + `<section class="card"><h3>Could not load current amenities</h3><p class="muted">${escapeHtml(error.message)}</p></section>`; });
})();
