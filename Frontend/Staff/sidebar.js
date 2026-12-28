(function () {
    const items = [
        ['dashboard', '🏠', 'Dashboard', 'dashboard.html'], ['reservations', '📅', 'Reservations', 'bookings.html'],
        ['walkin', '👤', 'Walk-in Guests', 'walkin.html'], ['guests', '👥', 'Guests', 'guests.html'],
        ['rooms', '🛏️', 'Rooms & Cottages', 'rooms.html'], ['amenities', '🎯', 'Amenities', 'amenities.html'],
        ['events', '🗓️', 'Events', 'events.html'], ['payments', '💳', 'Payments', 'payments.html'],
        ['reports', '📊', 'Reports', 'reports.html'], ['notifications', '🔔', 'Notifications', 'notifications.html'],
        ['settings', '⚙️', 'Settings', 'settings.html']
    ];
    const KEY = 'wvr_unread';
    const get = () => { try { const v = localStorage.getItem(KEY); return v === null ? 0 : +v; } catch (e) { return 0; } };
    function paint() {
        const n = get();
        document.querySelectorAll('.nbadge, #bellN').forEach(b => { b.textContent = n; b.hidden = n <= 0; });
    }
    function set(n) { try { localStorage.setItem(KEY, n); } catch (e) { } paint(); }
    window.WVR = { getUnread: get, setUnread: set, paint };

    const side = document.getElementById('sidebar');
    if (!side) return;
    const page = document.body.dataset.page;
    let accountUser = null;
    try { accountUser = JSON.parse(localStorage.getItem('wf_user') || 'null'); } catch { /* Use the staff fallback if browser storage is unavailable. */ }
    const accountName = typeof accountUser?.fullName === 'string' && accountUser.fullName.trim() ? accountUser.fullName.trim() : 'Staff member';
    const initials = accountName.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();

    side.innerHTML = `
    <div class="brand"><img src="../Images/logo.png" alt="Wavefront Beach Resort & Villa Cruz Nature's Resort"></div>
    <div class="user">
      <div class="ph" data-account-initials>ST</div>
      <div><b data-account-name>Staff member</b><small>Front Office Staff</small><em><i></i>Online</em></div>
    </div>
    <nav class="menu" id="menu">
      ${items.map(i => `<a href="${i[3]}" class="${i[0] === page ? 'active' : ''}"><span class="ic">${i[1]}</span><span class="tx">${i[2]}</span>${i[0] === 'notifications' ? '<span class="nbadge"></span>' : ''}</a>`).join('')}
      <a href="../login.html" data-staff-logout><span class="ic">⎋</span><span class="tx">Logout</span></a>
    </nav>
    <div class="promo">
      <img src="../Images/beach.png" alt="" onerror="this.remove()">
      <b>Deliver Memorable Experiences</b>
      <p>Provide excellent service and make every stay unforgettable.</p>
    </div>`;
    side.querySelector('[data-account-name]').textContent = accountName;
    side.querySelector('[data-account-initials]').textContent = initials;
    side.querySelector('[data-staff-logout]').addEventListener('click', () => {
        try { localStorage.removeItem('wf_token'); localStorage.removeItem('wf_user'); } catch (e) { }
    });
    paint();

    /* Burger (the top bar is built later by common.js, so listen on document) */
    document.addEventListener('click', e => {
        if (e.target.closest('#burger')) {
            if (window.innerWidth <= 900) side.classList.toggle('open');
            else document.body.classList.toggle('sidebar-collapsed');
        } else if (window.innerWidth <= 900 && !e.target.closest('#sidebar')) side.classList.remove('open');
    });
})();
