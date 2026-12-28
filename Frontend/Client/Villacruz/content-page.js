(() => {
  const api = window.villaCustomerApi;
  const page = document.body.dataset.page;
  if (!api || !["information", "amenities", "activities", "events"].includes(page)) return;
  const content = document.querySelector("main .content") || document.querySelector("main");
  const layout = content.querySelector(".grid.cols-main");
  const tabs = content.querySelector(".tabs");
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const money = value => `₱${Number(value || 0).toLocaleString("en-PH", { maximumFractionDigits: 2 })}`;
  if (!layout) return;

  function photoStrip(images, label) {
    const photos = Array.isArray(images) ? images.filter(Boolean).slice(0, 4) : [];
    if (!photos.length) return "";
    return `<div class="content-photo-strip" aria-label="More ${escapeHtml(label)} photos">${photos.map((src, index) => `<a href="gallery.html" aria-label="View ${escapeHtml(label)} photo ${index + 1} in gallery"><img src="${escapeHtml(src)}" alt="${escapeHtml(label)} photo ${index + 1}" loading="lazy"></a>`).join("")}</div>`;
  }

  function imageCard(item, category) {
    const image = item.image || item.image_path || "assets/gallery/42.jpg";
    const name = item.name || item.room_name;
    return `<article class="card ${category === "rooms" ? "cottage" : "amenity"}"><div class="photo"><img style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" src="${escapeHtml(image)}" alt="${escapeHtml(name)}" loading="lazy"><span>${escapeHtml(category === "rooms" ? item.view_label || "Villa Cruz" : name)}</span></div><div><h3>${escapeHtml(name)}</h3><p class="muted">${escapeHtml(item.description || item.goodFor || "")}</p>${category === "rooms" ? `<div class="meta">${item.max_guests === null ? "Guest limit to be confirmed" : `Maximum ${Number(item.max_guests)} guests`}</div><b class="price">${money(item.price_per_night)} / ${item.rate_unit === "day" ? "day" : "night"}</b><a class="btn gold full" href="reservation.html?roomType=${encodeURIComponent(item.room_type_id)}">Check availability</a>` : `${photoStrip(item.galleryImages, name)}<a class="link" href="gallery.html">View all resort photos →</a>`}</div></article>`;
  }

  function renderInformation(data, section) {
    if (section === "overview") {
      const resort = data.resort || {};
      layout.innerHTML = `<div class="stack"><section class="card"><h2>${escapeHtml(data.title)}</h2><p>${escapeHtml(data.description)}</p><div class="photo info-hero-photo"><img style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" src="assets/gallery/46.jpg" alt="Villa Cruz resort courtyard and parking area" loading="lazy"><span>Villa Cruz Nature’s Resort</span></div>${photoStrip(["assets/gallery/47.jpg", "assets/gallery/50.jpg", "assets/gallery/51.jpg", "assets/gallery/57.jpg"], "Villa Cruz resort")}</section><section class="card"><h2>Resort policies</h2><ul class="list">${(data.policies || []).map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section></div><aside class="stack"><section class="card"><h2>Resort details</h2><ul class="list"><li>Location<b>${escapeHtml(resort.address)}</b></li><li>Hours<b>${escapeHtml(resort.businessHours)}</b></li><li>Phone<b><a href="${escapeHtml(resort.phoneHref)}">${escapeHtml(resort.phone)}</a></b></li></ul><a class="btn gold full" href="${escapeHtml(resort.phoneHref)}">Call the resort</a></section><section class="card"><h2>Frequently asked questions</h2>${(data.faqs || []).map(item => `<details><summary>${escapeHtml(item.question)}</summary><p class="muted">${escapeHtml(item.answer)}</p></details>`).join("")}</section></aside>`;
      return;
    }
    if (section === "location") {
      layout.innerHTML = `<section class="card"><h2>${escapeHtml(data.title)}</h2><p>${escapeHtml(data.address)}</p><a class="btn gold" href="${escapeHtml(data.mapUrl)}" target="_blank" rel="noopener">${escapeHtml(data.directions)}</a></section><aside class="stack"><section class="card"><h2>Contact Villa Cruz</h2><p><a href="${escapeHtml(data.phoneHref)}">${escapeHtml(data.phone)}</a></p><p>${escapeHtml(data.businessHours)}</p></section></aside>`;
      return;
    }
    const items = data.items || [];
    layout.innerHTML = `<div class="grid cols-3 content-items">${items.map(item => imageCard(item, section)).join("")}</div><aside class="stack"><section class="card"><h2>${escapeHtml(data.title)}</h2><p class="muted">${section === "rooms" ? "Rates and available dates are checked against the reservation inventory." : "Contact the resort to confirm current availability and service details."}</p><a class="btn gold full" href="${section === "rooms" ? "reservation.html" : "tel:+639694899978"}">${section === "rooms" ? "Open reservations" : "Contact Villa Cruz"}</a><a class="btn ghost full" href="gallery.html">View photos</a></section></aside>`;
  }

  function renderEvents(data) {
    const events = data.items || [];
    layout.innerHTML = `<div class="grid cols-3 content-items">${events.map(event => { const start = event.startDate ? new Date(`${event.startDate}T00:00:00`).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }) : "Date to be confirmed"; const end = event.endDate && event.endDate !== event.startDate ? ` – ${new Date(`${event.endDate}T00:00:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}` : ""; return `<article class="card event-card"><div class="photo"><img style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover" src="${escapeHtml(event.image)}" alt="${escapeHtml(event.title)}" loading="lazy"><span>${escapeHtml(event.category)}</span></div><h3>${escapeHtml(event.title)}</h3><div class="meta">${escapeHtml(start)}${escapeHtml(end)}</div><p>${escapeHtml(event.description)}</p>${photoStrip(event.galleryImages, event.title)}<a class="btn gold full" href="tel:+639694899978">Call to ask about this event</a></article>`; }).join("") || '<section class="card"><h2>No upcoming public events listed</h2><p class="muted">Contact Villa Cruz about private celebrations, meetings, and venue availability.</p></section>'}</div><aside class="stack"><section class="card"><h2>Plan a gathering</h2><p class="muted">Ask about the function hall, group pavilions, and cottage options.</p><a class="btn gold full" href="tel:+639694899978">Call Villa Cruz</a><a class="btn ghost full" href="gallery.html">See resort photos</a></section></aside>`;
  }

  async function show(section) {
    if (tabs) tabs.querySelectorAll(".tab").forEach(button => button.classList.toggle("active", button.dataset.section === section));
    layout.innerHTML = '<section class="card">Loading Villa Cruz information…</section>';
    try {
      const data = await api.request(`/resorts/villa_cruz/customer-content/${section}`);
      if (page === "events") renderEvents(data);
      else renderInformation(data, section);
    } catch (error) { layout.innerHTML = `<section class="card">${escapeHtml(error.message)}</section>`; }
  }

  if (page === "information") {
    const sections = [["overview", "Overview"], ["amenities", "Amenities"], ["rooms", "Rooms & Rentals"], ["location", "Location"]];
    tabs.innerHTML = sections.map(([id, label], index) => `<button class="tab${index === 0 ? " active" : ""}" type="button" data-section="${id}">${label}</button>`).join("");
    tabs.addEventListener("click", event => { const button = event.target.closest("[data-section]"); if (button) show(button.dataset.section); });
    show(new URLSearchParams(window.location.search).get("section") || "overview");
  } else {
    show(page);
  }
})();
