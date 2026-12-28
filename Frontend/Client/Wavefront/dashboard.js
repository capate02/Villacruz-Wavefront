const root = document.getElementById("page-content");
function banner(kicker, title, copy, note, cta) {
  return '<section class="hero"><div class="hero-copy"><div class="eyebrow">' + kicker +
    '</div><h2>' + title + '</h2><p>' + copy + '</p>' +
    (cta ? '<div class="hero-actions"><a class="btn light" href="' + cta[1] + '">' + cta[0] + ' →</a></div>' : '') +
    '</div><div class="hero-note">' + note + '</div></section>';
}
function photo(label, position, photoKey) {
  return '<div class="photo" data-photo-label="' + (photoKey || label).toLowerCase() + '" style="background-position:center, ' + (position || 'center') + '"><span class="photo-label">' + label + '</span></div>';
}
function actionButton(text, href, cls) {
  return '<a class="btn ' + (cls || '') + '" href="' + (href || 'reservation.html') + '">' + text + '</a>';
}
function tileCard(item, buttonText) {
  return '<article class="card item-card" data-category="' + (item.category || 'all') + '">' +
    photo(item.label || item.name, item.position, item.name) +
    (item.tag ? '<span class="tag">' + item.tag + '</span>' : '') +
    '<h4>' + item.name + '</h4><p>' + item.description + '</p>' +
    '<div class="meta">' + item.features + '</div>' +
    (item.price ? '<div class="section-head"><strong class="price">' + item.price + '</strong></div>' : '') +
    (buttonText ? actionButton(buttonText, item.href || 'reservation.html', 'full') : '') + '</article>';
}
function toastOn(selector, message) {
  document.querySelectorAll(selector).forEach(function (button) {
    button.addEventListener("click", function (event) {
      if (button.tagName === "BUTTON") event.preventDefault();
      window.WavefrontUI.toast(message || button.textContent.trim() + " selected.");
    });
  });
}
const rooms = [
  { name:"Deluxe Sea Villa", description:"Wake up to wide ocean views in a bright, modern villa.", features:"🛏 1 King Bed　·　♙ 2 Guests　·　🌊 Sea View", price:"₱7,500", label:"Most popular", position:"left center" },
  { name:"Gazebo Cottage", description:"An open-air cottage for guests to relax together by the shore.", features:"♙ Up to 15–20 guests　·　Open-air gazebo", price:"₱1,800 / day", label:"Gazebo cottage", position:"center center" },
  { name:"Oceanfront Family Room", description:"Room for the family with a private balcony.", features:"🛏 2 Queen Beds　·　♙ 4 Guests　·　🌴 Balcony", price:"₱9,500", label:"Family stay", position:"right center" }
];
root.innerHTML =
  banner("Wavefront Beach Resort", "Escape to the Perfect Getaway", "Sun, sea, and unforgettable memories. Relax in a modern beachfront resort in San Roque, Northern Samar.", "Sun. Sea.<br>Sand. Memories.", ["Make a Reservation","reservation.html"]) +
  '<section class="stats"><div class="stat"><span class="stat-icon">▦</span><div><strong>1</strong><small>Upcoming reservation</small></div></div><div class="stat"><span class="stat-icon">✓</span><div><strong>3</strong><small>Past reservations</small></div></div><div class="stat"><span class="stat-icon">×</span><div><strong>1</strong><small>Cancelled reservation</small></div></div><div class="stat"><span class="stat-icon">♡</span><div><strong>2</strong><small>Saved rooms</small></div></div></section>' +
  '<div class="grid two-col"><div class="stack">' +
  '<section class="card"><div class="section-head"><h3>▦ Upcoming Reservation</h3><a href="reservations.html">View all →</a></div>' +
  '<div class="reservation-row"><div class="photo" data-photo-label="deluxe sea villa" style="background-position:center, left center"><span class="photo-label">CONFIRMED</span></div><div><span class="tag">Confirmed</span><h3>Deluxe Sea Villa</h3><p class="muted">Wavefront Beach Resort</p><div class="meta">📅 Dec 20 – 21, 2026　·　1 night</div><div class="meta">♙ 2 adults　·　🛏 1 king bed　·　🍽 Breakfast included</div></div><div class="stack"><strong>₱7,500</strong><a class="btn" href="reservations.html">View Reservation</a></div></div></section>' +
  '<section class="card"><div class="section-head"><h3>⌂ Featured Rooms & Villas</h3><a href="reservation.html">View all rooms →</a></div><div class="item-grid">' + rooms.map(function (room) { return tileCard(room, "View Details"); }).join("") + '</div></section></div>' +
  '<aside class="stack"><section class="card"><div class="section-head"><h3>Quick Actions</h3></div><div class="quick-grid"><a class="quick" href="reservation.html"><span>▦</span>Make a Reservation</a><a class="quick" href="reservations.html"><span>▣</span>My Reservations</a><a class="quick" href="offers.html"><span>◇</span>Special Offers</a><a class="quick" href="events.html"><span>▦</span>Events</a><a class="quick" href="information.html"><span>ⓘ</span>Resort Information</a><a class="quick" href="gallery.html"><span>▧</span>Gallery</a><a class="quick" href="amenities.html"><span>≋</span>Amenities</a><a class="quick" href="reviews.html"><span>▤</span>Reviews</a></div></section>' +
  '<section class="card"><div class="section-head"><h3>Popular Amenities</h3><a href="amenities.html">View all →</a></div><div class="quick-grid"><a class="quick" href="amenities.html"><span>⌂</span>Gazebo Cottage</a><a class="quick" href="amenities.html"><span>♧</span>Beachfront</a><a class="quick" href="activities.html"><span>♧</span>Water Activities</a><a class="quick" href="amenities.html"><span>⌂</span>Rooms & Villas</a></div></section>' +
  '<section class="card"><span class="tag">Special Offer</span><h3>Get 15% OFF</h3><p class="muted">On selected room and villa reservations.</p><a class="btn full" href="offers.html">Explore the offer</a></section></aside></div>';
