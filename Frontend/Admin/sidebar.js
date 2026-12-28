(function () {
    const body = document.body;
    let sidebar = document.getElementById('sidebar');
    const burger = document.getElementById('burger');

    if (!sidebar) {
        sidebar = document.createElement('aside');
        sidebar.className = 'sidebar';
        sidebar.id = 'sidebar';
        sidebar.innerHTML = `
            <div class="brand">
                <img src="../Images/logo.png" alt="Wavefront Beach Resort & Villacruz Nature's Resort">
            </div>
            <div class="user">
                <div class="avatar">AD</div>
                <div><b>Administrator</b><small>Administrator</small><em><i></i>Online</em></div>
            </div>
            <nav class="menu" id="menu"></nav>
            <a href="../login.html" class="logout"><span class="ic">⎋</span><span class="tx">Log Out</span></a>
            <div class="promo">
                <img src="../Images/sunset.png" alt="">
                <b>Wavefront and Villacruz Resort</b>
                <p>Delivering unforgettable experiences.</p>
            </div>`;
        const shell = body.querySelector('.shell');
        if (shell) body.insertBefore(sidebar, shell);
        else body.prepend(sidebar);
    }

    let accountUser = null;
    try { accountUser = JSON.parse(localStorage.getItem('wf_user') || 'null'); } catch { /* Use the panel fallback if browser storage is unavailable. */ }
    const accountName = typeof accountUser?.fullName === 'string' && accountUser.fullName.trim()
        ? accountUser.fullName.trim()
        : 'Administrator';
    const accountRole = accountUser?.role === 'staff' ? 'Staff' : accountUser?.role === 'customer' ? 'Customer' : 'Administrator';
    const initials = accountName.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    document.querySelectorAll('.sidebar .user b, .topbar .profile b').forEach(element => { element.textContent = accountName; });
    document.querySelectorAll('.sidebar .user small, .topbar .profile small').forEach(element => { element.textContent = accountRole; });
    document.querySelectorAll('.sidebar .user .avatar, .topbar .profile .avatar').forEach(element => { element.textContent = initials; });

    const menu = sidebar.querySelector('#menu');
    if (!menu) return;

    const items = [
        { icon: '🏠', label: 'Dashboard', page: 'dashboard', href: 'dashboard.html' },
        {
            icon: '📅',
            label: 'Reservations',
            children: [
                { label: 'All Reservations', page: 'reservations', href: 'reservations.html' },
                { label: 'New Reservation', page: 'new-reservation', href: 'reservation.html' },
                { label: 'Calendar View', page: 'calendar', href: 'calendar.html' }
            ]
        },
        {
            icon: '🛏️',
            label: 'Rooms &amp; Cottages',
            children: [
                { label: 'All Rooms &amp; Cottages', page: 'rooms', href: 'rooms.html' },
                { label: 'Add Room / Cottage', page: 'rooms-add', href: 'room-add.html' },
                { label: 'Room Categories', page: 'rooms-categories', href: 'rooms-categories.html' }
            ]
        },
        {
            icon: '💳',
            label: 'Payments',
            children: [
                { label: 'All Payments', page: 'payments', href: 'payments.html' },
                { label: 'Verify Payments', page: 'payments-verify', href: 'payments-verify.html' },
                { label: 'Payment Methods', page: 'payment-methods', href: 'payment-methods.html' },
                { label: 'Refunds', page: 'refunds', href: 'refunds.html' }
            ]
        },
        {
            icon: '👥',
            label: 'Customers',
            children: [
                { label: 'All Customers', page: 'customers', href: 'customers.html' },
                { label: 'Add Customer', page: 'customers-add', href: 'customers.html?add=1' },
                { label: 'Customer Groups', page: 'customer-groups', href: 'customer-groups.html' }
            ]
        },
        { icon: '🧑‍💼', label: 'Staff Accounts', page: 'staff', href: 'staff.html' },
        { icon: '📊', label: 'Reports', page: 'reports', href: 'reports.html' },
        { icon: '⚙️', label: 'System Settings', page: 'settings', href: 'settings.html' },
        { icon: '📋', label: 'Audit Logs', page: 'audit', href: 'audit.html' }
    ];

    function renderLink(item, submenu) {
        const className = submenu ? 'sub-item' : 'item';
        const content = submenu
            ? `<i></i>${item.label}`
            : `<span class="ic">${item.icon}</span><span class="tx">${item.label}</span>${item.arrow ? '<span class="chev arrow">›</span>' : ''}`;
        return `<a href="${item.href}" class="${className}" data-page="${item.page}">${content}</a>`;
    }

    menu.innerHTML = items.map(function (item) {
        if (!item.children) return renderLink(item, false);
        return `<div class="group">
            <button type="button" class="item toggle" aria-expanded="false">
                <span class="ic">${item.icon}</span><span class="tx">${item.label}</span><span class="chev">⌄</span>
            </button>
            <div class="submenu">${item.children.map(function (child) {
                return renderLink(child, true);
            }).join('')}</div>
        </div>`;
    }).join('');

    const overlay = document.createElement('button');
    overlay.type = 'button';
    overlay.className = 'sidebar-overlay';
    overlay.setAttribute('aria-label', 'Close sidebar');
    sidebar.before(overlay);

    function setMobileOpen(open) {
        sidebar.classList.toggle('open', open);
        overlay.classList.toggle('open', open);
        if (burger) burger.setAttribute('aria-expanded', String(open));
    }

    function setOpen(group, open) {
        group.classList.toggle('open', open);
        const btn = group.querySelector('.toggle');
        if (btn) btn.setAttribute('aria-expanded', open);
    }

    /* Highlight the current page and open its group */
    const page = body.dataset.page;
    if (page) {
        const link = menu.querySelector('[data-page="' + page + '"]');
        if (link) {
            link.classList.add('active');
            const group = link.closest('.group');
            if (group) setOpen(group, true);
        }
    }

    /* Open / close groups, ignore placeholder links */
    menu.addEventListener('click', function (e) {
        const toggle = e.target.closest('.toggle');
        if (toggle) {
            const group = toggle.closest('.group');
            setOpen(group, !group.classList.contains('open'));
            return;
        }
        const a = e.target.closest('a');
        if (!a) return;
        menu.querySelectorAll('.active').forEach(function (item) {
            item.classList.remove('active');
        });
        a.classList.add('active');
        const group = a.closest('.group');
        if (group) setOpen(group, true);
        if (a.getAttribute('href') === '#') e.preventDefault();
        if (window.innerWidth <= 900) setMobileOpen(false);
    });

    overlay.addEventListener('click', function () {
        setMobileOpen(false);
    });

    /* Hamburger: slide in on mobile, collapse on desktop */
    if (burger) {
        burger.addEventListener('click', function () {
            if (window.innerWidth <= 900) setMobileOpen(!sidebar.classList.contains('open'));
            else {
                body.classList.toggle('sidebar-collapsed');
                burger.setAttribute('aria-expanded', String(!body.classList.contains('sidebar-collapsed')));
            }
        });
    }
})();

window.UI = (function () {
  const $ = s => document.querySelector(s);
  const peso = n => '₱ ' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = n => Number(n).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const pad = (n, l = 2) => String(n).padStart(l, '0');
  const initials = n => n.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const pal = ['#0f5a32', '#2563eb', '#7c3aed', '#d97706', '#dc2626', '#0d9488', '#db2777', '#475569'];
  const colorOf = n => pal[[...n].reduce((s, c) => s + c.charCodeAt(0), 0) % pal.length];
  const avatar = (n, cls) => `<span class="pa ${cls || ''}" style="background:${colorOf(n)}">${esc(initials(n))}</span>`;

  const fmt = (iso, style) => {
    const [y, m, d] = iso.split('-').map(Number);
    const o = style === 'long' ? { month: 'long', day: 'numeric', year: 'numeric' }
      : style === 'pad' ? { month: 'short', day: '2-digit', year: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' };
    return new Date(y, m - 1, d).toLocaleDateString('en-US', o);
  };

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800);
  }

  const statHTML = arr => arr.map(c => `<div class="card stat"><div class="ico ${c[1]}">${c[0]}</div>
    <div><small class="l">${c[2]}</small><b class="num">${c[3]}</b><small class="s">${c[4]}</small></div></div>`).join('');

  function pagerHTML(page, pages, edges) {
    const list = pages <= 5 ? Array.from({ length: pages }, (_, i) => i + 1)
      : page <= 3 ? [1, 2, 3, '…', pages] : page >= pages - 2 ? [1, '…', pages - 2, pages - 1, pages]
      : [1, '…', page - 1, page, page + 1, '…', pages];
    const b = (p, label, dis) => `<button class="pg" data-p="${p}" ${dis ? 'disabled' : ''} aria-label="Page ${p}">${label}</button>`;
    return (edges ? b(1, '«', page === 1) : '') + b(page - 1, '‹', page === 1) +
      list.map(p => p === '…' ? '<span class="dots">…</span>' : `<button class="pg ${p === page ? 'on' : ''}" data-p="${p}">${p}</button>`).join('') +
      b(page + 1, '›', page === pages) + (edges ? b(pages, '»', page === pages) : '');
  }

  function download(name, rows) {
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
  }

  function modal(el) {
    const close = () => { el.hidden = true; };
    el.addEventListener('click', e => { if (e.target === el) close(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) close(); });
    return { open: () => { el.hidden = false; }, close };
  }

  const now = new Date();
  if ($('#dDate')) {
    $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });
  }

  try {
    const t = JSON.parse(localStorage.getItem('wvr_theme') || 'null');
    if (t && t.primary) ['--green', '--btn', '--side'].forEach(v => document.documentElement.style.setProperty(v, t.primary));
  } catch (e) {
    console.warn('Unable to load the saved theme.', e);
  }

  async function api(path, options = {}) {
    const token = localStorage.getItem('wf_token') || '';
    let account = null;
    try { account = JSON.parse(localStorage.getItem('wf_user') || 'null'); } catch { }
    if (!token || account?.role !== 'admin') throw new Error('Sign in with an administrator account to open this data.');
    const response = await fetch(window.WavefrontApi.base + path, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`, ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status}).`);
    return data;
  }
  return { $, peso, num, esc, cap, pad, initials, avatar, fmt, toast, statHTML, pagerHTML, download, modal, api };
})();
