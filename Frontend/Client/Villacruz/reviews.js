(() => {
  const api = window.villaCustomerApi;
  const layout = document.querySelector("main .grid.cols-main");
  if (!api || !layout) return;
  layout.innerHTML = `<div class="stack"><section class="card review-summary"></section><div class="tabs review-filters"><input class="search" id="review-search" placeholder="Search reviews…"><select id="review-rating" aria-label="Filter by star rating"><option value="all">All ratings</option><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select><select id="review-category" aria-label="Filter by review category"><option value="all">All topics</option><option value="rooms">Rooms</option><option value="activities">Activities</option><option value="staff">Staff</option><option value="events">Events</option></select><select id="review-sort" aria-label="Sort reviews"><option value="latest">Latest first</option><option value="oldest">Oldest first</option></select></div><div class="grid cols-3" id="review-list" aria-live="polite"><section class="card">Loading reviews…</section></div></div><aside class="stack"><section class="card review-write"><h2>✎ Write a Review</h2><p class="muted">Share your experience at Villa Cruz Nature’s Resort.</p></section><section class="card"><h2>Share useful details</h2><p class="muted">Reviews are linked to your verified customer account and are shown with your first name and last initial.</p></section></aside>`;
  const summary = layout.querySelector(".review-summary");
  const list = document.getElementById("review-list");
  const search = document.getElementById("review-search");
  const rating = document.getElementById("review-rating");
  const category = document.getElementById("review-category");
  const sort = document.getElementById("review-sort");
  const writeArea = layout.querySelector(".review-write");
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  let requestId = 0;

  function renderSummary(data) {
    const average = Number(data.averageRating || 0).toFixed(1);
    const ratings = (data.ratings || []).map(item => `<li><span>${item.rating} ★</span><div class="progress"><i style="width:${item.percentage}%"></i></div><span>${item.percentage}%</span></li>`).join("");
    summary.innerHTML = `<div class="review-summary-grid"><div><b class="review-average">${average}</b><div class="review-stars">${"★".repeat(Math.round(Number(average))) || "☆☆☆☆☆"}</div><small>Based on ${Number(data.totalReviews || 0)} review${Number(data.totalReviews) === 1 ? "" : "s"}</small></div><ul class="list review-rating-breakdown">${ratings || "<li>No ratings yet</li>"}</ul></div>`;
  }

  async function load() {
    const request = ++requestId;
    list.innerHTML = '<section class="card">Loading reviews…</section>';
    const query = new URLSearchParams({ rating: rating.value, category: category.value, search: search.value.trim(), sort: sort.value, limit: "50" });
    try {
      const data = await api.request(`/resorts/villa_cruz/reviews?${query}`);
      if (request !== requestId) return;
      renderSummary(data.summary || {});
      list.innerHTML = (data.reviews || []).map(review => `<article class="card review"><div class="review-top"><b>${escapeHtml(review.authorName)}</b><span class="muted">${escapeHtml(new Date(`${review.date}T00:00:00`).toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" }))}</span></div><div class="review-stars" aria-label="${review.rating} out of 5 stars">${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}</div><p>${escapeHtml(review.text)}</p><span class="badge">${escapeHtml(review.category)}</span></article>`).join("") || '<section class="card">No reviews match these filters yet.</section>';
    } catch (error) {
      if (request !== requestId) return;
      list.innerHTML = `<section class="card">${escapeHtml(error.message)}</section>`;
    }
  }

  function showForm() {
    if (!api.token()) {
      writeArea.innerHTML = '<h2>✎ Write a Review</h2><p class="muted">Log in with a verified customer account to post a review.</p><a class="btn gold full" href="../../login.html">Log in</a>';
      return;
    }
    writeArea.innerHTML = `<h2>✎ Write a Review</h2><form id="villa-review-form"><label class="field">Rating<select name="rating" required><option value="">Choose a rating</option><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select></label><label class="field">Topic<select name="category" required><option value="rooms">Rooms</option><option value="activities">Activities</option><option value="staff">Staff</option><option value="events">Events</option></select></label><label class="field">Your review<textarea name="text" minlength="10" maxlength="2000" rows="5" placeholder="Tell other guests about your visit" required></textarea></label><button class="btn gold full" type="submit">Publish Review</button></form>`;
    writeArea.querySelector("form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector("button[type=submit]");
      button.disabled = true;
      try {
        const data = await api.request("/resorts/villa_cruz/reviews", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        api.notify(data.message || "Review published.");
        writeArea.innerHTML = '<h2>Thank you</h2><p class="muted">Your review has been published.</p>';
        await load();
      } catch (error) { api.notify(error.message); button.disabled = false; }
    });
  }

  [search, rating, category, sort].forEach(input => input.addEventListener(input === search ? "input" : "change", load));
  showForm();
  load();
})();
