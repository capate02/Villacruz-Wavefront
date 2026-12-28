const wavefrontPages = {
  dashboard: { label: "Dashboard", icon: "⌂", file: "dashboard.html", subtitle: "Welcome back to Wavefront Beach Resort." },
  reservation: { label: "Make a Reservation", icon: "▦", file: "reservation.html", subtitle: "Plan a memorable stay by the sea." },
  reservations: { label: "My Reservations", icon: "▣", file: "reservations.html", subtitle: "Manage your Wavefront reservations." },
  information: { label: "Resort Information", icon: "♧", file: "information.html", subtitle: "Discover everything about Wavefront Beach Resort." },
  offers: { label: "Special Offers", icon: "◇", file: "offers.html", subtitle: "Find exclusive Wavefront deals and packages." },
  gallery: { label: "Gallery", icon: "▧", file: "gallery.html", subtitle: "Explore the beauty and moments at Wavefront." },
  amenities: { label: "Amenities", icon: "≋", file: "amenities.html", subtitle: "Explore the amenities at Wavefront Beach Resort." },
  activities: { label: "Activities", icon: "♧", file: "activities.html", subtitle: "Discover activities for all ages." },
  reviews: { label: "Reviews", icon: "▤", file: "reviews.html", subtitle: "Read guest stories and share your experience." },
  events: { label: "Events", icon: "▦", file: "events.html", subtitle: "Discover celebrations and events by the beach." },
  profile: { label: "Profile Settings", icon: "◉", file: "profile.html", subtitle: "Manage your profile and account preferences." }
};

function renderWavefrontShell(pageName) {
  const active = wavefrontPages[pageName] ? pageName : "dashboard";
  let accountName = "Customer";
  try {
    const customer = JSON.parse(localStorage.getItem("wf_user") || "null");
    if (typeof customer?.fullName === "string" && customer.fullName.trim()) accountName = customer.fullName.trim();
  } catch { /* Use the customer label if browser storage is unavailable. */ }
  const sidebar = document.getElementById("sidebar");
  const topbar = document.getElementById("topbar");
  sidebar.innerHTML =
    '<div class="brand"><img src="../../Images/Wavefront.png" alt="Wavefront Beach Resort logo"><div class="brand-fallback">WAVEFRONT<br>BEACH RESORT</div></div>' +
    '<nav class="nav" aria-label="Customer navigation">' +
    Object.keys(wavefrontPages).map(function (key) {
      const page = wavefrontPages[key];
      return '<a href="' + page.file + '" data-page="' + key + '" class="' + (key === active ? "active" : "") + '"' +
        (key === active ? ' aria-current="page"' : "") + '><span class="nav-icon">' + page.icon + '</span>' + page.label + '</a>';
    }).join("") +
    '<a href="../../login.html" class="logout-link"><span class="nav-icon">⇥</span>Logout</a></nav>' +
    '<section class="rewards"><strong>♛ Wavefront Rewards</strong><div class="muted">Book more. Earn more.</div>' +
    '<div class="reward-points">1,250 <small>Points</small></div><div class="muted">750 points to Silver Member</div>' +
    '<div class="reward-track"><i></i></div><a class="reward-button" href="offers.html" data-page="offers">View Rewards</a></section>' +
    '<div class="sidebar-motto">Sun. Sea.<br>Sand. Memories.</div>';

  topbar.innerHTML =
    '<button class="mobile-menu" type="button" aria-label="Open navigation" aria-expanded="false">☰</button>' +
    '<div class="welcome"><h1>Hello, <span data-account-name></span>! 👋</h1><p>' + wavefrontPages[active].subtitle + '</p></div>' +
    '<div class="user-tools"><button class="notification" type="button" aria-label="Notifications">♧</button>' +
    '<span class="avatar">♙</span><span class="user-name"><span data-account-name></span>　⌄</span></div>';

  topbar.querySelectorAll("[data-account-name]").forEach(function (element) {
    element.textContent = accountName;
  });

  const menu = topbar.querySelector(".mobile-menu");
  menu.addEventListener("click", function () {
    const open = sidebar.classList.toggle("open");
    menu.setAttribute("aria-expanded", String(open));
  });
  topbar.querySelector(".notification").addEventListener("click", function () {
    window.WavefrontUI.toast("You are all caught up.");
  });
  const logo = sidebar.querySelector(".brand img");
  logo.addEventListener("error", function () {
    logo.hidden = true;
    sidebar.querySelector(".brand-fallback").style.display = "block";
  });
}

const wavefrontImagesStylesheet = document.createElement("link");
wavefrontImagesStylesheet.rel = "stylesheet";
wavefrontImagesStylesheet.href = "resort-images.css";
wavefrontImagesStylesheet.dataset.wavefrontImageStyles = "";
document.head.appendChild(wavefrontImagesStylesheet);

let wavefrontNavigationId = 0;
let wavefrontPageController = null;

function loadWavefrontPage(pageName, url, pushHistory) {
  if (!wavefrontPages[pageName]) return;
  const navigationId = ++wavefrontNavigationId;
  if (wavefrontPageController) wavefrontPageController.abort();
  wavefrontPageController = new AbortController();
  const targetUrl = new URL(url, window.location.href);
  targetUrl.searchParams.set("_page", String(Date.now()));

  fetch(targetUrl.href, { cache: "no-store", signal: wavefrontPageController.signal }).then(function (response) {
    if (!response.ok) throw new Error("Page load failed");
    return response.text();
  }).then(function (markup) {
    if (navigationId !== wavefrontNavigationId) return;
    const parsed = new DOMParser().parseFromString(markup, "text/html");
    const nextMain = parsed.getElementById("page-content");
    if (!nextMain) throw new Error("Missing page content");
    if (pushHistory) history.pushState({ pageName: pageName }, "", url);
    document.getElementById("page-content").innerHTML = nextMain.innerHTML;
    document.body.dataset.page = pageName;
    document.title = parsed.title;
    const stylesheet = document.querySelector("[data-page-stylesheet]");
    const stylesheetUrl = new URL(pageName + ".css", targetUrl);
    stylesheetUrl.searchParams.set("_asset", String(Date.now()));
    stylesheet.href = stylesheetUrl.href;
    renderWavefrontShell(pageName);
    document.querySelectorAll("[data-wavefront-page-script]").forEach(function (script) { script.remove(); });
    const pageScript = document.createElement("script");
    pageScript.type = "module";
    const scriptUrl = new URL(pageName + ".js", targetUrl);
    scriptUrl.searchParams.set("_asset", String(Date.now()));
    pageScript.src = scriptUrl.href;
    pageScript.async = false;
    pageScript.setAttribute("data-wavefront-page-script", "");
    pageScript.addEventListener("load", function () {
      if (navigationId !== wavefrontNavigationId) return;
      document.getElementById("sidebar").classList.remove("open");
      window.scrollTo(0, 0);
      window.dispatchEvent(new CustomEvent("resort:page-loaded", { detail: { resort: "wavefront", page: pageName } }));
    }, { once: true });
    pageScript.addEventListener("error", function () {
      if (navigationId === wavefrontNavigationId) window.location.href = url;
    }, { once: true });
    document.body.appendChild(pageScript);
  }).catch(function (error) {
    if (error.name === "AbortError" || navigationId !== wavefrontNavigationId) return;
    window.location.href = url;
  });
}

window.WavefrontUI = {
  toast: function (message) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(window.wavefrontToastTimer);
    window.wavefrontToastTimer = window.setTimeout(function () { toast.classList.remove("show"); }, 2600);
  },
  go: function (page) {
    if (wavefrontPages[page]) loadWavefrontPage(page, wavefrontPages[page].file, true);
  }
};
renderWavefrontShell(document.body.dataset.page || "dashboard");
document.addEventListener("click", function (event) {
  const link = event.target.closest(".nav a[data-page], .reward-button[data-page]");
  if (!link) return;
  event.preventDefault();
  const page = link.dataset.page;
  if (page === document.body.dataset.page) {
    document.getElementById("sidebar").classList.remove("open");
    return;
  }
  loadWavefrontPage(page, link.getAttribute("href"), true);
});
window.addEventListener("popstate", function () {
  const name = window.location.pathname.split("/").pop().replace(/\.html$/, "");
  loadWavefrontPage(name, wavefrontPages[name] ? wavefrontPages[name].file : "dashboard.html", false);
});
