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
const photos = [
  ["Front Entrance","rooms","center center","1.jpg"],["Resort Entrance","rooms","center center","2.jpg"],
  ["Main Resort Gate","rooms","center center","3.jpg"],["Aerial Beachfront","beach","center center","4.jpg"],
  ["Beachfront Cottages","rooms","center center","big cottages.jpg"],["Small Cottages","rooms","center center","small cottages.jpg"],
  ["Gazebo Cottage","rooms","center center","gazebo cottage.jpg"],["Function Hall","events","center center","hall.jpg"],
  ["Wedding Venue","events","center center","weeding ven.jpg"],["Wedding Celebration","events","center center","weeding v.jpg"],
  ["Beach Party","activities","center center","beach party.jpg"],["Beach Party Dance","activities","center center","beach party1.jpg"],
  ["Party Night","events","center center","party night.jpg"],["Seaside Bonfire","beach","center center","sea side.jpg"],
  ["Resort Building","rooms","center center","front view.jpg"],["Main Front Hall","events","center center","main front hal.jpg"],
  ["Resort at Night","beach","center center","night view.jpg"],["Drone Night View","beach","center center","drone view night view.jpg"],
  ["Night Front Gate","rooms","center center","night front gate view.jpg"],
  ["Gazebo Room Interior","rooms","center center","gazebo room.jpg"],["Guests Relaxing by the Shore","beach","center center","tambay.jpg"],
  ["Big Cottage Interior","rooms","center center","big coattage.jpg"],["Small Cottage Interior","rooms","center center","small cottage.jpg"],
  ["Banana Boat Ride","activities","center center","banana boat.jpg"],["Beach Party Lights","events","center center","beachparty.jpg"],
  ["Wavefront Pageant Night","events","center center","mutya1.jpg"],["Mutya Celebration","events","center center","mutya.jpg"],
  ["Wavefront Main Entrance","rooms","center center","12.jpg"],["Water Rides","activities","center center","rides.jpg"]
];
root.innerHTML = banner("Wavefront Beach Resort", "Gallery", "Discover the beauty, charm, and unforgettable moments at Wavefront.", "Sun. Sea. Sand.<br>Unforgettable Memories.", null) +
  '<div class="grid two-col"><section class="card"><div class="tabs gallery-filters"><button class="tab active" data-filter="all">All Photos</button><button class="tab" data-filter="beach">Beach Area</button><button class="tab" data-filter="rooms">Rooms & Villas</button><button class="tab" data-filter="events">Function Hall</button><button class="tab" data-filter="activities">Activities</button><button class="tab" data-filter="dining">Food & Dining</button></div><div class="section-head"><h3>▧ Photo Gallery</h3><input class="search gallery-search" placeholder="Search photos..." aria-label="Search photos"></div><div class="gallery-grid">' + photos.map(function(item,index){return '<div class="gallery-tile" tabindex="0" data-category="' + item[1] + '" data-name="' + item[0].toLowerCase() + '" data-photo-label="' + item[0].toLowerCase() + '" style="background-image:linear-gradient(0deg,#0009,transparent 55%),url(../../Images/Wavefront/' + encodeURIComponent(item[3]).replace(/%2F/gi,"/") + ');background-position:center, ' + item[2] + '"><span>' + item[0] + '</span></div>';}).join("") + '</div></section><aside class="stack"><section class="card"><h3>Featured Video</h3>' + photo("Wavefront Beach Resort Tour","center center") + '<button class="btn full action">▶ Play Resort Tour</button></section><section class="card"><h3>Gallery Highlights</h3><ul class="row-list"><li>Beachfront and resort views <span class="muted">Photos from Wavefront</span></li><li>Cottages and hall <span class="muted">Resort facilities</span></li><li>Activities and gatherings <span class="muted">Day and night scenes</span></li><li>Special celebrations <span class="muted">Wedding and party photos</span></li></ul></section><section class="card"><h3>Share Your Moments</h3><p class="muted">Tag us with #WavefrontBeachResort</p><div class="quick-grid"><span class="quick">f<br>Facebook</span><span class="quick">◎<br>Instagram</span><span class="quick">▶<br>YouTube</span></div></section></aside></div><div class="lightbox" id="gallery-lightbox"><div class="modal"><button class="modal-close" type="button" aria-label="Close">×</button><div class="photo" style="min-height:330px"></div><p class="lightbox-caption"></p></div></div>';
document.querySelectorAll(".gallery-filters .tab").forEach(function(tab){tab.addEventListener("click",function(){document.querySelectorAll(".gallery-filters .tab").forEach(function(t){t.classList.remove("active");});tab.classList.add("active");filterGallery();});});
function filterGallery(){const filter=document.querySelector(".gallery-filters .active").dataset.filter;const query=document.querySelector(".gallery-search").value.toLowerCase();document.querySelectorAll(".gallery-tile").forEach(function(tile){tile.hidden=(filter!=="all"&&tile.dataset.category!==filter)||!tile.dataset.name.includes(query);});}
document.querySelector(".gallery-search").addEventListener("input",filterGallery);
document.querySelectorAll(".gallery-tile").forEach(function(tile){tile.addEventListener("click",function(){const box=document.getElementById("gallery-lightbox");const preview=box.querySelector(".photo");box.classList.add("open");preview.style.backgroundImage=getComputedStyle(tile).backgroundImage;preview.style.backgroundPosition=tile.style.backgroundPosition;box.querySelector(".lightbox-caption").textContent=tile.querySelector("span").textContent;});tile.addEventListener("keydown",function(e){if(e.key==="Enter")tile.click();});});
document.querySelector("#gallery-lightbox .modal-close").addEventListener("click",function(){document.getElementById("gallery-lightbox").classList.remove("open");});
document.getElementById("gallery-lightbox").addEventListener("click",function(e){if(e.target.id==="gallery-lightbox")e.currentTarget.classList.remove("open");});
toastOn(".action","The Wavefront resort tour is ready to view.");
