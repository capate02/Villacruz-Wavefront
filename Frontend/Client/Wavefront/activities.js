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
const activities = [
  {name:"Banana Boat",tag:"Water Activity",category:"water family",label:"Ride the waves",position:"left center",description:"Feel the thrill with family and friends.",features:"♙ Minimum 4　·　Ages 10+　·　15–20 min",price:"₱500 / person"},
  {name:"Jetski Rental",tag:"Water Activity",category:"water",label:"Jetski rental",position:"center center",description:"Experience the rush across clear waters.",features:"♙ 1–2 per unit　·　Ages 18+ with ID　·　30 min",price:"₱1,500 / 30 min"},
  {name:"Island Hopping",tag:"Adventure",category:"adventure",label:"Island hopping",position:"right center",description:"Explore nearby islands and pristine beaches.",features:"♙ Minimum 6　·　Half or whole day　·　Boat and guide",price:"₱3,000 / boat"},
  {name:"Kayaking",tag:"Water Activity",category:"water",label:"Kayaking",position:"center right",description:"Paddle along the calm beachfront waters.",features:"♙ 1–2 per kayak　·　All ages　·　30–60 min",price:"₱300 / kayak"},
  {name:"Snorkeling",tag:"Water Activity",category:"water",label:"Snorkeling",position:"right center",description:"Discover vibrant marine life just offshore.",features:"♙ Gear included　·　All ages　·　1–2 hours",price:"₱400 / person"},
  {name:"Beach Volleyball",tag:"Family Activity",category:"beach family",label:"Beach volleyball",position:"left center",description:"Enjoy a friendly game with family and friends.",features:"♙ Free use　·　Good for groups　·　Open daily",price:"Free"},
  {name:"Beach Bonfire",tag:"Group Activity",category:"group",label:"Beach bonfire",position:"center center",description:"Unwind with a cozy bonfire by the shore.",features:"♙ Minimum 10　·　Includes setup　·　2–3 hours",price:"₱2,500 / group"},
  {name:"Fishing Activity",tag:"Land Activity",category:"land adventure",label:"Sunset fishing",position:"right center",description:"Relax and enjoy a peaceful fishing experience.",features:"♙ 2–5 persons　·　Fishing gear　·　2–4 hours",price:"₱2,000 / boat"}
];
root.innerHTML = banner("Wavefront Beach Resort", "Resort Activities", "Create unforgettable memories with fun experiences for all ages.", "More Than a Stay<br>A Beach Experience", null) +
  '<div class="tabs activity-filters"><button class="tab active" data-filter="all">All Activities</button><button class="tab" data-filter="water">Water Activities</button><button class="tab" data-filter="land">Land Activities</button><button class="tab" data-filter="beach">Beach Activities</button><button class="tab" data-filter="family">Family Activities</button><button class="tab" data-filter="group">Group Activities</button><button class="tab" data-filter="adventure">Adventure</button></div>' +
  '<div class="grid activity-layout"><div class="item-grid activity-cards">' + activities.map(function(item){return tileCard(item,"Book Now");}).join("") + '</div><aside class="stack"><section class="card"><div class="section-head"><h3>Featured Activity</h3></div>' + photo("Snorkeling Adventure","right center") + '<h4>Snorkeling Adventure</h4><p class="muted">Explore the underwater beauty of Wavefront.</p></section><section class="card"><h3>Activity Highlights</h3><ul class="row-list"><li>🏝 Crystal clear waters</li><li>👨‍👩‍👧 Family friendly activities</li><li>🛟 Professional guides</li><li>♙ Group packages available</li></ul></section><section class="card"><h3>Ready for an Adventure?</h3><p class="muted">Plan your activities with your stay.</p><a class="btn full" href="reservation.html">Make a Reservation</a></section></aside></div>';
document.querySelectorAll(".activity-filters .tab").forEach(function(tab){tab.addEventListener("click",function(){document.querySelectorAll(".activity-filters .tab").forEach(function(t){t.classList.remove("active");});tab.classList.add("active");const filter=tab.dataset.filter;document.querySelectorAll(".activity-cards .item-card").forEach(function(card){card.hidden=filter!=="all"&&card.dataset.category.split(" ").indexOf(filter)===-1;});});});
