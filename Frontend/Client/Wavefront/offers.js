(() => {
  const API = window.WavefrontApi.base;
  const root = document.getElementById("page-content");
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const validPosition = value => ["left center", "center center", "right center"].includes(value) ? value : "center center";

  function banner(kicker, title, copy, note) {
    return `<section class="hero"><div class="hero-copy"><div class="eyebrow">${escapeHtml(kicker)}</div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(copy)}</p></div><div class="hero-note">${note}</div></section>`;
  }

  function photo(label, position, extraClass = "") {
    return `<div class="photo ${extraClass}" data-photo-label="${escapeHtml(label).toLowerCase()}" data-photo-position="${escapeHtml(validPosition(position))}"><span class="photo-label">${escapeHtml(label)}</span></div>`;
  }

  function offerCard(offer) {
    const features = Array.isArray(offer.features) ? offer.features : [];
    return `<article class="card item-card offer-card" data-category="${escapeHtml(offer.category)}">
      ${photo(offer.imageLabel, offer.imagePosition)}
      <span class="tag">${escapeHtml(offer.tag)}</span>
      <h4>${escapeHtml(offer.name)}</h4>
      <p>${escapeHtml(offer.description)}</p>
      <div class="meta">${features.map(escapeHtml).join("　·　")}</div>
      <div class="section-head"><strong class="price">${escapeHtml(offer.priceLabel)}</strong></div>
      <button class="btn full offer-details" type="button" data-offer-slug="${escapeHtml(offer.slug)}">View Details</button>
    </article>`;
  }

  root.innerHTML = banner("Wavefront Beach Resort", "Exclusive Deals for a Memorable Stay", "Enjoy special packages, discounts, and seasonal promos beside the sea.", "Sun. Sea.<br>Sand. Special Deals.") +
    '<div class="tabs offer-filters"><button class="tab active" data-filter="all" type="button">All Offers</button><button class="tab" data-filter="rooms" type="button">Room & Villa Packages</button><button class="tab" data-filter="group" type="button">Group & Family Deals</button><button class="tab" data-filter="events" type="button">Events & Celebrations</button><button class="tab" data-filter="seasonal" type="button">Seasonal Promos</button></div>' +
    '<div class="grid two-col"><div class="item-grid offer-cards" id="offer-cards"><section class="card offer-message">Loading special offers…</section></div><aside class="stack"><section class="card" id="limited-offer"><h3>⏱ Limited Time Offer</h3><p class="muted">Loading promotion…</p></section><section class="card"><h3>Why Book Direct?</h3><ul class="row-list"><li>✓ Direct booking support</li><li>✓ Exclusive packages and freebies</li><li>✓ Great for families and groups</li><li>✓ Earn Wavefront Rewards points</li><li>✓ Flexible options on selected stays</li></ul></section><section class="card"><h3>Have a Question?</h3><p class="muted">Our friendly team can help with an offer.</p><button class="btn light full offer-contact" type="button">Contact Us</button></section></aside></div>' +
    '<dialog class="offer-details-modal" id="offer-details-modal" aria-labelledby="offer-modal-title"><button class="modal-close" type="button" aria-label="Close offer details">×</button><div id="offer-modal-content"><p class="muted">Loading offer details…</p></div></dialog>';

  const cards = root.querySelector("#offer-cards");
  const modal = root.querySelector("#offer-details-modal");
  const modalContent = root.querySelector("#offer-modal-content");
  let offers = [];
  let currentFilter = "all";
  let detailRequestId = 0;

  function applyPhotoPositions(scope = root) {
    scope.querySelectorAll("[data-photo-position]").forEach(element => {
      element.style.backgroundPosition = validPosition(element.dataset.photoPosition);
    });
  }

  function renderOffers() {
    const visible = offers.filter(offer => currentFilter === "all" || offer.category === currentFilter);
    cards.innerHTML = visible.length
      ? visible.map(offerCard).join("")
      : '<section class="card offer-message">There are no offers in this category right now.</section>';
    applyPhotoPositions(cards);
    root.querySelectorAll(".offer-filters .tab").forEach(tab => tab.classList.toggle("active", tab.dataset.filter === currentFilter));
  }

  function renderLimitedOffer(offer) {
    const container = root.querySelector("#limited-offer");
    if (!offer) {
      container.innerHTML = '<h3>Limited Time Offer</h3><p class="muted">There are no limited-time promotions right now.</p>';
      return;
    }
    container.innerHTML = `<h3>⏱ ${escapeHtml(offer.tag || "Limited Time Offer")}</h3>
      ${photo(offer.imageLabel, offer.imagePosition, "limited-offer-photo")}
      <h4>${escapeHtml(offer.name)}</h4><p>${escapeHtml(offer.description)}</p>
      <strong class="price">${escapeHtml(offer.priceLabel)}</strong>
      <button class="btn full offer-details" type="button" data-offer-slug="${escapeHtml(offer.slug)}">View Details</button>`;
    applyPhotoPositions(container);
  }

  async function loadOffers() {
    cards.innerHTML = '<section class="card offer-message">Loading special offers…</section>';
    try {
      const response = await fetch(`${API}/resorts/wavefront/offers`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load special offers.");
      offers = Array.isArray(data.offers) ? data.offers : [];
      renderOffers();
      renderLimitedOffer(data.limitedOffer);
    } catch (error) {
      cards.innerHTML = `<section class="card offer-message" role="alert">${escapeHtml(error.message)}<button type="button" class="btn offer-retry">Try Again</button></section>`;
      renderLimitedOffer(null);
    }
  }

  function detailMarkup(offer) {
    const list = items => Array.isArray(items) && items.length
      ? `<ul>${items.map(item => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
      : "<p class=\"muted\">No additional information provided.</p>";
    return `<span class="tag">${escapeHtml(offer.tag)}</span>
      <h2 id="offer-modal-title">${escapeHtml(offer.name)}</h2>
      ${photo(offer.imageLabel, offer.imagePosition, "offer-modal-photo")}
      <p class="offer-modal-description">${escapeHtml(offer.details || offer.description)}</p>
      <div class="offer-modal-price"><span>Package price</span><strong>${escapeHtml(offer.priceLabel)}</strong></div>
      <h3>What’s included</h3>${list(offer.inclusions)}
      <h3>Availability</h3><p>${escapeHtml(offer.validity || "Ask the resort to confirm availability.")}</p>
      <h3>Terms</h3>${list(offer.terms)}
      <p class="muted offer-confirmation-note">Ask the resort to confirm eligible dates and final pricing before payment.</p>
      <a class="btn full" href="reservation.html">Browse Rooms to Book</a>`;
  }

  async function openOffer(slug) {
    const requestId = ++detailRequestId;
    modalContent.innerHTML = '<p class="muted">Loading offer details…</p>';
    modal.showModal();
    try {
      const response = await fetch(`${API}/resorts/wavefront/offers/${encodeURIComponent(slug)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load this offer.");
      if (requestId !== detailRequestId || !modal.open) return;
      modalContent.innerHTML = detailMarkup(data.offer);
      applyPhotoPositions(modalContent);
    } catch (error) {
      if (requestId === detailRequestId && modal.open) modalContent.innerHTML = `<p role="alert">${escapeHtml(error.message)}</p>`;
    }
  }

  root.addEventListener("click", event => {
    const filterButton = event.target.closest(".offer-filters .tab");
    if (filterButton) {
      currentFilter = filterButton.dataset.filter;
      renderOffers();
      return;
    }
    const offerButton = event.target.closest(".offer-details");
    if (offerButton) {
      openOffer(offerButton.dataset.offerSlug);
      return;
    }
    if (event.target.closest(".offer-retry")) {
      loadOffers();
      return;
    }
    if (event.target.closest(".offer-contact")) {
      window.WavefrontUI.toast("Contact Wavefront at 0975 631 9258.");
    }
  });

  modal.querySelector(".modal-close").addEventListener("click", () => modal.close());
  modal.addEventListener("click", event => { if (event.target === modal) modal.close(); });
  modal.addEventListener("close", () => { detailRequestId += 1; });
  loadOffers();
})();
