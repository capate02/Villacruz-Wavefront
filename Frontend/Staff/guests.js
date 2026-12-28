(function () {
    const { $, num, esc, parse, dstr, resort, avatar, pill, stats, listing, toast, api } = UI;
    const statusClass = { 'In-house': 'green', Upcoming: 'blue', 'Checked-out': 'gray', Registered: 'gray' };
    const typeClass = { Regular: 'green', 'Walk-in': 'purple', Group: 'orange' };
    let guests = [], selectedId = null;
    const resortLabel = g => g.res >= 0 ? resort(g.res) : '<div class="rs"><span class="ri">—</span><span>No stays<br>recorded</span></div>';
    const showDate = value => value ? dstr(parse(String(value).slice(0, 10))) : 'No visits yet';
    const find = id => guests.find(g => g.id === Number(id));

    const filtered = () => {
        const q = $('#q').value.trim().toLowerCase(), r = $('#fRes').value, s = $('#fSt').value, t = $('#fTy').value;
        return guests.filter(g => (r === 'all' || String(g.res) === r) && (s === 'all' || g.status === s) && (t === 'all' || g.type === t) &&
            (!q || `${g.name} ${g.email} ${g.phone} ${g.recent.map(x => x.code).join(' ')}`.toLowerCase().includes(q)));
    };
    const L = listing({
        tbody: '#rows', showing: '#showing', pager: '#pager', perSel: '#per', noun: 'guest records', cols: 9, data: filtered,
        row: (g, i) => `<tr class="click ${g.id === selectedId ? 'sel' : ''}" data-id="${g.id}"><td>${i + 1}</td><td><div class="who">${avatar(g.name)}<div><b>${esc(g.name)}</b><small>${esc(g.email || 'No email')}</small></div></div></td><td>${esc(g.phone || '—')}</td><td>${resortLabel(g)}</td><td>${pill(g.type, typeClass[g.type] || 'gray')}</td><td>${pill(g.status, statusClass[g.status] || 'gray')}</td><td>${showDate(g.last)}</td><td class="c">${num(g.reservations)}</td><td class="c"><button class="ab" data-view="${g.id}" aria-label="View ${esc(g.name)}">👁</button></td></tr>`
    });

    function renderStats() {
        const active = guests.filter(g => g.status === 'In-house').length;
        const upcoming = guests.filter(g => g.status === 'Upcoming').length;
        const checkedOut = guests.filter(g => g.status === 'Checked-out').length;
        $('#stats').innerHTML = stats([
            ['👥', 'green', 'Guest Records', num(guests.length), 'Registered customers and walk-ins'],
            ['👤', 'blue', 'In-house', num(active), 'Currently checked in'],
            ['🛏️', 'orange', 'Upcoming Stays', num(upcoming), 'Active reservations'],
            ['🚪', 'purple', 'Checked-out', num(checkedOut), 'Completed stays']
        ]);
    }

    function details() {
        const g = find(selectedId);
        if (!g) { $('#details').innerHTML = '<h3>Guest Details</h3><p class="empty">Select a guest record to see its real reservation history.</p>'; return; }
        $('#details').innerHTML = `<div class="gd"><h3>Guest Details</h3><div class="top">${avatar(g.name, 'lg')}<div><b>${esc(g.name)}</b>${pill(g.status, statusClass[g.status] || 'gray')}<span class="ln">📞 ${esc(g.phone || '—')}</span><span class="ln">✉️ ${esc(g.email || '—')}</span><span class="ln">🏷 ${esc(g.type)} guest</span></div></div>
          <h4>Guest Information</h4><div class="info"><div><small>Resort</small>${g.res >= 0 ? esc(g.res === 0 ? 'Wavefront Beach Resort' : "Villa Cruz Nature's Resort") : 'No stays recorded'}</div><div><small>Last Visit</small>${showDate(g.last)}</div><div><small>Address</small>${esc(g.addr || 'Not provided')}</div><div><small>Date of Birth</small>${esc(g.dob || 'Not provided')}</div><div><small>Notes</small>${esc(g.notes || '—')}</div></div>
          <h4>Reservation Summary</h4><div class="sum"><div><span>Total Reservations</span><b>${num(g.reservations)}</b></div><div><span>Total Stay</span><b>${num(g.nights)} Nights</b></div><div><span>Payments Recorded</span><b>₱ ${num(g.totalSpent)}.00</b></div></div>
          <h4>Recent Reservations <a href="bookings.html" style="font-size:12px">View All</a></h4>${g.recent.length ? `<ul class="rb">${g.recent.map(x => `<li><span class="ri">▣</span><div><b>${esc(x.code)}</b><small>${esc(x.roomName)} · ${showDate(x.checkIn)} – ${showDate(x.checkOut)}</small></div>${pill(String(x.status).replaceAll('_', ' '), x.status === 'checked_in' ? 'green' : 'blue')}</li>`).join('')}</ul>` : '<p class="empty">No reservations recorded for this customer.</p>'}
          <div class="btns"><a class="btn solid sm" style="display:grid;place-items:center" href="bookings.html">📅 Reservations</a><a class="btn ghost sm" style="display:grid;place-items:center" href="walkin.html">＋ Walk-in booking</a></div></div>`;
    }

    ['#q'].forEach(selector => $(selector).addEventListener('input', L.reset));
    ['#fRes', '#fSt', '#fTy'].forEach(selector => $(selector).addEventListener('change', L.reset));
    $('#reset').addEventListener('click', () => { $('#q').value = ''; ['#fRes', '#fSt', '#fTy'].forEach(selector => { $(selector).value = 'all'; }); L.reset(); });
    $('#add').hidden = true;
    $('#rows').addEventListener('click', event => {
        const row = event.target.closest('tr[data-id]');
        if (!row) return;
        selectedId = Number(row.dataset.id);
        L.render();
        details();
    });

    async function load() {
        try {
            const data = await api('/staff/guests');
            guests = Array.isArray(data.guests) ? data.guests : [];
            selectedId = guests[0]?.id ?? null;
            renderStats(); L.render(); details();
        } catch (error) {
            $('#rows').innerHTML = `<tr><td colspan="9" class="empty">${esc(error.message)}</td></tr>`;
            toast(error.message);
        }
    }
    load();
})();
