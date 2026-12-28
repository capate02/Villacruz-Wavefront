const villaPages = {
  dashboard: {
    label: 'Dashboard',
    icon: '⌂',
    file: 'dashboard.html',
    subtitle: 'Welcome back to Villa Cruz Nature’s Resort.'
  },
  reservation: {
    label: 'Make a Reservation',
    icon: '▦',
    file: 'reservation.html',
    subtitle: 'Make a reservation at Villa Cruz Nature’s Resort.'
  },
  reservations: {
    label: 'My Reservations',
    icon: '▣',
    file: 'reservations.html',
    subtitle: 'Manage your reservations at Villa Cruz Nature’s Resort.'
  },
  information: {
    label: 'Resort Information',
    icon: 'ⓘ',
    file: 'information.html',
    subtitle: 'Explore everything about Villa Cruz Nature’s Resort.'
  },
  offers: {
    label: 'Special Offers',
    icon: '◇',
    file: 'offers.html',
    subtitle: 'Discover exclusive deals and special offers at Villa Cruz Nature’s Resort.'
  },
  gallery: {
    label: 'Gallery',
    icon: '▧',
    file: 'gallery.html',
    subtitle: 'Explore our beautiful moments at Villa Cruz Nature’s Resort.'
  },
  amenities: {
    label: 'Amenities',
    icon: '♧',
    file: 'amenities.html',
    subtitle: 'Discover the amazing amenities at Villa Cruz Nature’s Resort.'
  },
  activities: {
    label: 'Activities',
    icon: '♙',
    file: 'activities.html',
    subtitle: 'Discover exciting activities at Villa Cruz Nature’s Resort.'
  },
  reviews: {
    label: 'Reviews',
    icon: '▤',
    file: 'reviews.html',
    subtitle: 'See what our guests say about Villa Cruz Nature’s Resort.'
  },
  events: {
    label: 'Events',
    icon: '▦',
    file: 'events.html',
    subtitle: 'Discover events and celebrations at Villa Cruz Nature’s Resort.'
  },
  profile: {
    label: 'Profile Settings',
    icon: '◉',
    file: 'profile.html',
    subtitle: 'Manage your profile and keep your information up to date.'
  }
};

function renderVillaSidebar(pageName) {
  const activePage = villaPages[pageName] ? pageName : 'dashboard';
  let accountName = 'Customer';
  try {
    const customer = JSON.parse(localStorage.getItem('wf_user') || 'null');
    if (typeof customer?.fullName === 'string' && customer.fullName.trim()) accountName = customer.fullName.trim();
  } catch { /* Use the customer label if browser storage is unavailable. */ }
  const sidebar = document.getElementById('sidebar');
  const topbar = document.getElementById('topbar');

  sidebar.innerHTML = `
    <div class="brand">
      <img src="../../Images/Villa Cruz.png" alt="Villa Cruz Nature’s Resort"
        onerror="this.hidden=true;this.nextElementSibling.hidden=false">
      <div class="brand-fallback" hidden>VILLA CRUZ<br><small>Nature’s Resort</small></div>
    </div>
    <nav class="nav" aria-label="Customer navigation">
      ${Object.entries(villaPages).map(([key, page]) => `
        <a href="${page.file}" data-page="${key}" class="${key === activePage ? 'active' : ''}"
          ${key === activePage ? 'aria-current="page"' : ''}>
          <span class="icon">${page.icon}</span>${page.label}
        </a>`).join('')}
      <a href="../../login.html" class="logout-link">
        <span class="icon">⇥</span>Logout
      </a>
    </nav>
    <div class="rewards">
      <b>♛ Villa Cruz account</b>
      <div class="muted">Manage your reservations and saved rooms.</div>
      <a class="reward-button" href="profile.html" data-page="profile">View your account</a>
    </div>
    <div class="leaf-note">Nature<br>Relax<br>Reconnect</div>`;

  topbar.innerHTML = `
    <button class="mobile-menu" aria-label="Open navigation" aria-expanded="false">☰</button>
    <div class="welcome">
      <h2>Hello, <span data-account-name></span>! 👋</h2>
      <p>${villaPages[activePage].subtitle}</p>
    </div>
    <div class="user">
      <button class="notification" aria-label="Notifications">♧</button>
      <span class="avatar">♙</span><span class="name"><span data-account-name></span>　⌄</span>
    </div>`;

  topbar.querySelectorAll('[data-account-name]').forEach(element => {
    element.textContent = accountName;
  });

  topbar.querySelector('.mobile-menu').addEventListener('click', event => {
    const open = sidebar.classList.toggle('open');
    event.currentTarget.setAttribute('aria-expanded', String(open));
  });
}

let villaNavigationId = 0;
let villaPageController = null;

function loadVillaPage(pageName, pageUrl, addHistory = true) {
  if (!villaPages[pageName]) return;
  const navigationId = ++villaNavigationId;
  if (villaPageController) villaPageController.abort();
  villaPageController = new AbortController();
  const targetUrl = new URL(pageUrl, window.location.href);
  targetUrl.searchParams.set('_page', String(Date.now()));

  fetch(targetUrl.href, { cache: 'no-store', signal: villaPageController.signal })
    .then(response => {
      if (!response.ok) throw new Error('Page could not be loaded.');
      return response.text();
    })
    .then(markup => {
      if (navigationId !== villaNavigationId) return;
      const previousPage = document.body.dataset.page;
      const nextDocument = new DOMParser().parseFromString(markup, 'text/html');
      const nextMain = nextDocument.querySelector('main.content');
      const currentMain = document.querySelector('main.content');
      const pageStylesheet = [...document.querySelectorAll('link[rel="stylesheet"]')]
        .find(link => link.getAttribute('href')?.includes('.css') && !link.getAttribute('href').includes('sidebar.css'));

      if (!nextMain || !pageStylesheet) throw new Error('Page markup is incomplete.');

      if (addHistory) history.pushState({ pageName }, '', pageUrl);
      currentMain.innerHTML = nextMain.innerHTML;
      document.body.dataset.page = pageName;
      document.title = nextDocument.title;
      const stylesheetUrl = new URL(`${pageName}.css`, targetUrl);
      stylesheetUrl.searchParams.set('_asset', String(Date.now()));
      pageStylesheet.href = stylesheetUrl.href;
      renderVillaSidebar(pageName);

      document.querySelectorAll('script[data-villa-page-script]').forEach(script => script.remove());
      document.querySelectorAll('script[src]').forEach(script => {
        try {
          if (new URL(script.src, window.location.href).pathname.endsWith(`/${previousPage}.js`)) script.remove();
        } catch { /* Ignore inline or malformed script URLs. */ }
      });
      const pageScript = document.createElement('script');
      pageScript.type = 'module';
      const sharedContentPages = new Set(['information', 'amenities', 'activities', 'events']);
      const scriptName = sharedContentPages.has(pageName) ? 'content-page.js' : `${pageName}.js`;
      const scriptUrl = new URL(scriptName, targetUrl);
      scriptUrl.searchParams.set('_asset', String(Date.now()));
      pageScript.src = scriptUrl.href;
      pageScript.async = false;
      pageScript.dataset.villaPageScript = '';
      pageScript.addEventListener('load', () => {
        if (navigationId !== villaNavigationId) return;
        document.getElementById('sidebar').classList.remove('open');
        window.scrollTo(0, 0);
        window.dispatchEvent(new CustomEvent('resort:page-loaded', { detail: { resort: 'villa_cruz', page: pageName } }));
      }, { once: true });
      pageScript.addEventListener('error', () => {
        if (navigationId === villaNavigationId) window.location.href = pageUrl;
      }, { once: true });
      document.body.append(pageScript);
    })
    .catch(error => {
      if (error.name === 'AbortError' || navigationId !== villaNavigationId) return;
      window.location.href = pageUrl;
    });
}

renderVillaSidebar(document.body.dataset.page);
document.addEventListener('click', event => {
  const logoutLink = event.target.closest('.logout-link');
  if (logoutLink) {
    event.preventDefault();
    try { localStorage.removeItem('wf_token'); localStorage.removeItem('wf_user'); } catch { /* Continue to login if storage is unavailable. */ }
    window.location.href = logoutLink.href;
    return;
  }
  const pageLink = event.target.closest('.nav a[data-page], .reward-button[data-page]');
  if (!pageLink) return;

  event.preventDefault();
  if (pageLink.dataset.page === document.body.dataset.page) {
    document.getElementById('sidebar').classList.remove('open');
    return;
  }
  loadVillaPage(pageLink.dataset.page, pageLink.getAttribute('href'));
});

window.addEventListener('popstate', () => {
  const pageName = window.location.pathname.split('/').pop().replace(/\.html$/, '');
  loadVillaPage(pageName, `${pageName}.html`, false);
});
