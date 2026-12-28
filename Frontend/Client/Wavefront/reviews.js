(() => {
  const API = window.WavefrontApi.base;
  const root = document.getElementById("page-content");
  const categories = {
    beach: "Beach",
    rooms: "Rooms",
    activities: "Activities",
    staff: "Staff",
    events: "Events"
  };
  const state = { reviews: [], page: null, controller: null, debounce: null };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  function getToken() {
    try { return localStorage.getItem("wf_token"); } catch { return null; }
  }

  function banner(kicker, title, copy, note) {
    return `<section class="hero"><div class="hero-copy"><div class="eyebrow">${escapeHtml(kicker)}</div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(copy)}</p></div><div class="hero-note">${note}</div></section>`;
  }

  function reviewCard(review) {
    const stars = "★".repeat(review.rating) + "☆".repeat(5 - review.rating);
    const date = review.date ? new Date(`${review.date}T00:00:00`) : null;
    const dateText = date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date)
      : "Recently";
    const initials = String(review.authorName || "Guest").split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
    return `<article class="card review-card">
      <div class="review-head"><span><span class="avatar review-avatar" aria-hidden="true">${escapeHtml(initials)}</span> ${escapeHtml(review.authorName)}</span><time datetime="${escapeHtml(review.date)}">${escapeHtml(dateText)}</time></div>
      <div class="stars" aria-label="${review.rating} out of 5 stars">${stars}</div>
      <p>${escapeHtml(review.text)}</p>
      <div class="meta">#Wavefront #BeachStay #${escapeHtml(review.category)}</div>
    </article>`;
  }

  root.innerHTML = banner("Wavefront Beach Resort", "Guest Reviews", "Real stories, genuine experiences, and unforgettable memories from our guests.", "More Than a Stay<br>A Beach Experience") +
    `<section class="card review-summary" aria-label="Guest rating summary">
      <div class="rating"><strong id="average-rating">—</strong><span class="stars" id="average-stars" aria-hidden="true">☆☆☆☆☆</span><div class="muted" id="review-count">Loading reviews…</div></div>
      <div id="rating-breakdown" aria-label="Ratings breakdown"></div>
      <div class="quick">♧<small>Beautiful Beach</small></div><div class="quick">⌂<small>Clean Facilities</small></div><div class="quick">♨<small>Great Food</small></div><div class="quick">♙<small>Friendly Staff</small></div><div class="quick">🌊<small>Ocean Views</small></div>
    </section>
    <div class="tabs review-filters">
      <input class="search review-search" type="search" placeholder="Search reviews…" aria-label="Search reviews">
      <select class="search review-rating" aria-label="Filter by rating"><option value="all">All Ratings</option><option value="5">5 Stars</option><option value="4">4 Stars</option><option value="3">3 Stars</option><option value="2">2 Stars</option><option value="1">1 Star</option></select>
      <select class="search review-category" aria-label="Filter by category"><option value="all">All Categories</option>${Object.entries(categories).map(([key, label]) => `<option value="${key}">${label}</option>`).join("")}</select>
      <button class="tab active" type="button" data-sort="latest">Latest First</button>
      <button class="btn write-review" type="button">✎ Write a Review</button>
    </div>
    <div class="review-grid" id="review-grid" aria-live="polite"><section class="card review-message">Loading guest reviews…</section></div>
    <div class="review-list-actions"><p class="muted" id="review-list-status" aria-live="polite"></p><button class="btn light" id="load-more-reviews" type="button" hidden>Load More Reviews</button></div>
    <div class="modal-backdrop" id="review-modal">
      <section class="modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
        <button class="modal-close" type="button" aria-label="Close review form">×</button>
        <h2 id="review-title">Write a Review</h2>
        <p class="muted review-intro">Share your Wavefront experience with other travelers.</p>
        <p class="review-login-required" hidden>Please <a href="../../login.html">log in</a> with your customer account to post a review.</p>
        <form id="review-form" class="stack">
          <p class="muted review-posting-as"></p>
          <label class="field">Rating<select name="rating" required><option value="5">★★★★★ Excellent</option><option value="4">★★★★☆ Very Good</option><option value="3">★★★☆☆ Good</option><option value="2">★★☆☆☆ Fair</option><option value="1">★☆☆☆☆ Poor</option></select></label>
          <label class="field">Category<select name="category" required><option value="">Choose a category</option>${Object.entries(categories).map(([key, label]) => `<option value="${key}">${label}</option>`).join("")}</select></label>
          <label class="field">Your review<textarea name="text" required minlength="10" maxlength="2000" rows="4" placeholder="Tell us about your visit (10–2,000 characters)"></textarea></label>
          <p class="review-form-error" role="alert" hidden></p>
          <button class="btn full" type="submit">Submit Review</button>
        </form>
      </section>
    </div>`;

  const grid = root.querySelector("#review-grid");
  const modal = root.querySelector("#review-modal");
  const form = root.querySelector("#review-form");
  const submitButton = form.querySelector("[type=submit]");
  const loadMoreButton = root.querySelector("#load-more-reviews");

  function renderSummary(summary) {
    const average = Number(summary?.averageRating || 0);
    const total = Number(summary?.totalReviews || 0);
    root.querySelector("#average-rating").textContent = total ? average.toFixed(1) : "—";
    root.querySelector("#average-stars").textContent = total
      ? "★".repeat(Math.round(average)) + "☆".repeat(5 - Math.round(average))
      : "☆☆☆☆☆";
    root.querySelector("#review-count").textContent = total
      ? `Based on ${total.toLocaleString()} ${total === 1 ? "review" : "reviews"}`
      : "Be the first to leave a review.";
    const ratings = Array.isArray(summary?.ratings) ? summary.ratings : [];
    root.querySelector("#rating-breakdown").innerHTML = ratings.map(item =>
      `<div class="bar-row"><span>${item.rating} ★</span><div class="bar"><i style="width:${Math.max(0, Math.min(100, Number(item.percentage) || 0))}%"></i></div><span>${Number(item.percentage) || 0}% (${Number(item.count) || 0})</span></div>`
    ).join("");
  }

  function renderReviews() {
    if (!state.reviews.length) {
      const hasFilters = root.querySelector(".review-search").value.trim() ||
        root.querySelector(".review-rating").value !== "all" || root.querySelector(".review-category").value !== "all";
      grid.innerHTML = `<section class="card review-message">${hasFilters ? "No reviews match those filters." : "There are no guest reviews yet. Be the first to share your experience."}</section>`;
    } else {
      grid.innerHTML = state.reviews.map(reviewCard).join("");
    }
    const page = state.page;
    root.querySelector("#review-list-status").textContent = page?.total
      ? `Showing ${state.reviews.length} of ${Number(page.total).toLocaleString()} reviews`
      : "";
    loadMoreButton.hidden = !page?.hasMore;
    loadMoreButton.disabled = false;
    loadMoreButton.textContent = "Load More Reviews";
  }

  async function loadReviews({ append = false } = {}) {
    if (state.controller) state.controller.abort();
    state.controller = new AbortController();
    const query = new URLSearchParams({
      rating: root.querySelector(".review-rating").value,
      category: root.querySelector(".review-category").value,
      search: root.querySelector(".review-search").value.trim(),
      sort: root.querySelector("[data-sort]").dataset.sort,
      limit: "50",
      offset: append ? String(state.reviews.length) : "0"
    });
    if (!append) {
      state.reviews = [];
      state.page = null;
      grid.innerHTML = '<section class="card review-message">Loading guest reviews…</section>';
      loadMoreButton.hidden = true;
    } else {
      loadMoreButton.disabled = true;
      loadMoreButton.textContent = "Loading…";
    }
    try {
      const response = await fetch(`${API}/resorts/wavefront/reviews?${query}`, {
        cache: "no-store",
        signal: state.controller.signal
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load guest reviews.");
      renderSummary(data.summary);
      state.reviews = append ? state.reviews.concat(data.reviews || []) : (data.reviews || []);
      state.page = data.page || null;
      renderReviews();
    } catch (error) {
      if (error.name === "AbortError") return;
      grid.innerHTML = `<section class="card review-message" role="alert">${escapeHtml(error.message)} <button class="btn review-retry" type="button">Try Again</button></section>`;
      loadMoreButton.hidden = true;
    }
  }

  function closeModal() {
    modal.classList.remove("open");
    root.querySelector(".write-review").focus();
  }

  root.querySelectorAll(".review-search,.review-rating,.review-category").forEach(element => {
    element.addEventListener(element.matches("input") ? "input" : "change", () => {
      window.clearTimeout(state.debounce);
      state.debounce = window.setTimeout(() => loadReviews(), element.matches("input") ? 250 : 0);
    });
  });
  root.querySelector("[data-sort]").addEventListener("click", event => {
    const button = event.currentTarget;
    button.dataset.sort = button.dataset.sort === "latest" ? "oldest" : "latest";
    button.textContent = button.dataset.sort === "latest" ? "Latest First" : "Oldest First";
    loadReviews();
  });
  root.querySelector(".write-review").addEventListener("click", () => {
    const loggedIn = Boolean(getToken());
    root.querySelector(".review-login-required").hidden = loggedIn;
    form.hidden = !loggedIn;
    if (loggedIn) {
      let account = null;
      try { account = JSON.parse(localStorage.getItem("wf_user") || "null"); } catch { /* Session may be unavailable. */ }
      root.querySelector(".review-posting-as").textContent = account?.fullName
        ? `Posting as ${account.fullName}`
        : "Your review will be posted under your customer account.";
    }
    root.querySelector(".review-form-error").hidden = true;
    modal.classList.add("open");
    root.querySelector(".modal-close").focus();
  });
  modal.querySelector(".modal-close").addEventListener("click", closeModal);
  modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && modal.classList.contains("open")) closeModal();
  });
  loadMoreButton.addEventListener("click", () => loadReviews({ append: true }));
  grid.addEventListener("click", event => {
    if (event.target.closest(".review-retry")) loadReviews();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const token = getToken();
    if (!token) {
      root.querySelector(".review-login-required").hidden = false;
      form.hidden = true;
      return;
    }
    const formData = new FormData(form);
    submitButton.disabled = true;
    submitButton.textContent = "Submitting…";
    const errorNote = root.querySelector(".review-form-error");
    errorNote.hidden = true;
    try {
      const response = await fetch(`${API}/resorts/wavefront/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          rating: Number(formData.get("rating")),
          category: formData.get("category"),
          text: formData.get("text")
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not submit your review.");
      form.reset();
      closeModal();
      root.querySelector(".review-search").value = "";
      root.querySelector(".review-rating").value = "all";
      root.querySelector(".review-category").value = "all";
      const sort = root.querySelector("[data-sort]");
      sort.dataset.sort = "latest";
      sort.textContent = "Latest First";
      window.WavefrontUI.toast(data.message || "Your review was published.");
      await loadReviews();
    } catch (error) {
      errorNote.textContent = error.message;
      errorNote.hidden = false;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Submit Review";
    }
  });

  loadReviews();
})();
