(function () {
    const { $, esc, avatar, pill, line, stats, peso, api, iso, addD, nice, staffPhoto } = UI;

    function recentStatus(value) {
        return ({ pending_payment: 'Pending payment', pending_verification: 'Payment review', confirmed: 'Confirmed', checked_in: 'Checked-in', completed: 'Completed', cancelled: 'Cancelled', expired: 'Expired' }[value] || value);
    }
    function statusColor(value) {
        return ({ pending_payment: 'orange', pending_verification: 'orange', confirmed: 'green', checked_in: 'blue', completed: 'gray', cancelled: 'red', expired: 'gray' }[value] || 'gray');
    }

    function friendlyDate(value) {
        if (!value) return 'Date to be confirmed';
        const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    function friendlyTime(value) {
        if (!value) return '';
        const parts = String(value).split(':').map(Number);
        const date = new Date(2000, 0, 1, parts[0] || 0, parts[1] || 0);
        return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }
    function paintGreeting() {
        let user = null;
        try { user = JSON.parse(localStorage.getItem('wf_user') || 'null'); } catch { }
        const hour = new Date().getHours();
        const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
        const name = String(user?.fullName || 'Staff member').trim().split(/\s+/)[0];
        const heading = $('#topbar .tt h1');
        if (heading) heading.textContent = `${greeting}, ${name}! 👋`;
    }

    async function load() {
        try {
            const response = await api('/staff/dashboard');
            paintGreeting();
            const counts = response.counts || {};
            const totalRooms = Number(counts.rooms || 0);
            const occupied = Number(counts.occupiedRooms || 0);
            const occupancy = totalRooms ? Math.round(occupied / totalRooms * 100) : 0;
            $('#stats').innerHTML = stats([
                ['📅', 'green', "Today's Reservations", Number(counts.todayReservations || 0), 'Bookings created today across both resorts'],
                ['👥', 'blue', 'Checked-in Guests', Number(counts.checkedInGuests || 0), 'Current online and walk-in stays'],
                ['🛏️', 'orange', 'Occupied Rooms', `${occupied} / ${totalRooms}`, `${occupancy}% of active rooms occupied`],
                ['₱', 'purple', "Today's Revenue", peso(counts.todayRevenue || 0), 'Verified collections today']
            ]);

            $('#sched').innerHTML = [
                ['Now', '⏱', 'orange', `${Number(counts.pendingPayments || 0)} payment reviews`, 'Online and walk-in payments awaiting staff review', 'Payments', 'orange'],
                ['Today', '👥', 'blue', `${Number(counts.checkedInGuests || 0)} guests checked in`, 'Reservations and walk-in stays', 'Front desk', 'blue'],
                ['Today', '📅', 'green', `${Number(counts.todayReservations || 0)} new reservations`, 'Bookings received by both resorts', 'Bookings', 'green']
            ].map(item => `<li><time>${item[0]}</time><span class="ib ${item[2]}">${item[1]}</span><div><b>${esc(item[3])}</b><small>${esc(item[4])}</small></div><a class="pill pl-${item[6]}" href="${item[5] === 'Payments' ? 'payments.html' : item[5] === 'Front desk' ? 'walkin.html' : 'bookings.html'}">${item[5]}</a></li>`).join('');

            const reservations = response.recentReservations || [];
            $('#recent').innerHTML = reservations.length ? reservations.slice(0, 5).map(row => {
                const dates = `${String(row.check_in).slice(0, 10)} – ${String(row.check_out).slice(0, 10)}`;
                return `<li>${avatar(row.full_name)}<div><b>${esc(row.full_name)}</b><small>${esc(row.resort_name)}<br>${esc(dates)} · ${esc(row.reservation_code)}</small></div><div class="r">${pill(recentStatus(row.status), statusColor(row.status))}<b>${peso(row.total_amount)}</b></div></li>`;
            }).join('') : '<li class="empty">No reservations have been recorded yet.</li>';

            const events = response.upcomingEvents || [];
            $('#events').innerHTML = events.length ? events.map(event => {
                const image = staffPhoto(event.resortCode, event.image, event.name);
                const date = event.startDate ? `${friendlyDate(event.startDate)}${event.endDate && event.endDate !== event.startDate ? ` – ${friendlyDate(event.endDate)}` : ''}` : 'Date to be confirmed';
                const time = event.startTime ? `${friendlyTime(event.startTime)}${event.endTime ? ` – ${friendlyTime(event.endTime)}` : ''}` : '';
                return `<li><div class="poster"><span aria-hidden="true">🎉</span>${image ? `<img src="${esc(image)}" alt="${esc(event.name)}" loading="lazy" onerror="this.remove()">` : ''}</div>
                    <div><span class="rl">${esc(event.category || 'Event')} · ${esc(event.resortName)}</span><h4>${esc(event.name)}</h4>
                    <p>${esc(event.description || `Event status: ${event.status}`)}</p>
                    <span class="dt">📅 ${esc(date)}${time ? ` · ${esc(time)}` : ''}</span></div></li>`;
            }).join('') : '<li class="empty">No upcoming events are currently scheduled. See <a href="events.html">Events</a> to manage resort events.</li>';

            const today = new Date();
            const startOffset = $('#week').value === 'last' ? -13 : -6;
            const days = Array.from({ length: 7 }, (_, index) => addD(today, startOffset + index));
            const weekRows = response.weeklyReservations || [];
            const byCode = code => days.map(day => {
                const key = iso(day);
                return weekRows.filter(row => row.resort_code === code && row.date === key).reduce((sum, row) => sum + Number(row.count), 0);
            });
            const wavefront = byCode('wavefront');
            const villa = byCode('villa_cruz');
            const maxValue = Math.max(1, ...wavefront, ...villa);
            const scale = nice(maxValue);
            line($('#chart'), {
                id: 'dc', labels: days.map(day => day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
                max: Math.max(scale.step, scale.max), step: scale.step,
                tipTitle: index => days[index].toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                series: [
                    { name: 'Wavefront', color: '#0f5a32', data: wavefront, fill: true },
                    { name: 'Villa Cruz', color: '#2563eb', data: villa, fill: true }
                ]
            });

            const resorts = response.resorts || [];
            $('#status').innerHTML = resorts.map(resort => `<div class="sr"><span>${resort.resort_code === 'villa_cruz' ? '🍃' : '🌴'}</span><span>${esc(resort.resort_name)}</span>${pill(resort.is_active ? 'Open' : 'Closed', resort.is_active ? 'green' : 'gray')}<small>${resort.is_active ? 'Accepting bookings' : 'Unavailable'}</small></div>`).join('') +
                `<div class="sr ok"><span style="color:var(--g2)">●</span><div style="flex:1">Staff API and database connected<small>Live dashboard data</small></div><span class="tick">✓</span></div>`;
            $('#nTitle').textContent = Number(counts.pendingPayments || 0)
                ? `${Number(counts.pendingPayments)} payment${Number(counts.pendingPayments) === 1 ? '' : 's'} need review`
                : 'No payments are waiting for review';
        } catch (error) {
            toast(error.message);
            $('#stats').innerHTML = `<div class="card">Unable to load live staff data. ${esc(error.message)}</div>`;
        }
    }
    $('#week').addEventListener('change', load);
    load();
})();
