(function () {
    const $ = s => document.querySelector(s);

    /* ---------- Demo "today" (matches your design). Use new Date() in production. ---------- */
    const TODAY = new Date();

    /* ---------- Data ---------- */
    const types = {};
    let units = [], events = [], upcoming = [];

    /* ---------- State ---------- */
    const state = { anchor: new Date(TODAY), view: 'month', unit: 'all' };

    /* ---------- Helpers ---------- */
    const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const same = (a, b) => key(a) === key(b);
    const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    function toast(msg) {
        const t = $('#toast'); t.textContent = msg; t.classList.add('show');
        clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3000);
    }

    /* ---------- Static pieces ---------- */
    $('#dDate').textContent = TODAY.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = TODAY.toLocaleDateString('en-US', { weekday: 'long' });
    $('#dow').innerHTML = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div>${d}</div>`).join('');

    const legendItems = Object.keys(types).map(k => ({ k, label: types[k].label }));
    $('#legend').innerHTML = legendItems.map(l => `<li><i class="t-${l.k}"></i>${l.label}</li>`).join('');
    $('#footLegend').innerHTML = legendItems.map(l => `<span><i class="d-${l.k}"></i>${l.label}</span>`).join('');

    $('#unitFilter').innerHTML = '<option value="all">All Units</option>' + units.map(u => `<option>${u[0]}</option>`).join('');

    $('#upcoming').innerHTML = upcoming.map(u => `
    <li data-unit="${u.unit}">
      <div class="dt"><small>${u.m}</small><b>${u.d}</b></div>
      <div class="info"><b>${u.unit}</b><span>${u.guests}<br>${u.range}</span></div>
      <span class="st ${u.s}">${u.sl}</span>
    </li>`).join('');
    $('#upcoming').addEventListener('click', e => {
        const li = e.target.closest('li'); if (!li) return;
        toast(li.querySelector('.info b').textContent + ' – ' + li.querySelector('.st').textContent);
    });

    /* ---------- Calendar render ---------- */
    function visibleEvents() {
        return events.filter(e => state.unit === 'all' || e.unit === state.unit);
    }

    function range() {
        const a = state.anchor;
        if (state.view === 'week') {
            const start = addDays(a, -a.getDay());
            return { start, count: 7, label: `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${addDays(start, 6).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` };
        }
        const first = new Date(a.getFullYear(), a.getMonth(), 1);
        const dim = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate();
        const start = addDays(first, -first.getDay());
        return { start, count: Math.ceil((first.getDay() + dim) / 7) * 7, label: a.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
    }

    function render() {
        const r = range();
        const byDate = {};
        visibleEvents().forEach(e => (byDate[e.date] = byDate[e.date] || []).push(e));

        $('#period').textContent = r.label;
        $('#days').classList.toggle('week', state.view === 'week');
        $('.cal').classList.toggle('week', state.view === 'week');

        let html = '';
        for (let i = 0; i < r.count; i++) {
            const d = addDays(r.start, i);
            const out = state.view === 'month' && d.getMonth() !== state.anchor.getMonth();
            const evs = out ? [] : (byDate[key(d)] || []);
            html += `<div class="day ${out ? 'out' : ''} ${same(d, TODAY) ? 'today' : ''}" data-date="${key(d)}">
        <span class="n">${d.getDate()}</span>
        <div class="evs">${evs.map(e => `<div class="ev t-${e.type}" data-unit="${e.unit}" data-date="${e.date}"><b>${e.unit}</b><small>${e.adults} Adults</small></div>`).join('')}</div>
      </div>`;
        }
        $('#days').innerHTML = html;

        $('#sIn').textContent = upcoming.filter(item => item.checkIn === key(TODAY)).length;
        $('#sOut').textContent = upcoming.filter(item => item.checkOut === key(TODAY)).length;
    }

    /* ---------- Interactions ---------- */
    function step(dir) {
        const a = state.anchor;
        state.anchor = state.view === 'week' ? addDays(a, dir * 7) : new Date(a.getFullYear(), a.getMonth() + dir, 1);
        render();
    }
    $('#prev').addEventListener('click', () => step(-1));
    $('#next').addEventListener('click', () => step(1));
    $('#today').addEventListener('click', () => { state.anchor = new Date(TODAY); render(); });
    $('#viewMode').addEventListener('change', e => { state.view = e.target.value; render(); });
    $('#unitFilter').addEventListener('change', e => { state.unit = e.target.value; render(); });

    $('#days').addEventListener('click', e => {
        const ev = e.target.closest('.ev');
        if (ev) {
            const d = new Date(ev.dataset.date + 'T00:00');
            return toast(`${ev.dataset.unit} – ${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`);
        }
        const day = e.target.closest('.day');
        if (day && !day.classList.contains('out')) {
            window.location.href = 'reservation.html?checkin=' + day.dataset.date;   // pre-fill the New Reservation page if you read this param
        }
    });

    $('#export').addEventListener('click', () => {
        const rows = [['Date', 'Unit', 'Type', 'Guests']].concat(
            visibleEvents().map(e => [e.date, e.unit, types[e.type].label, e.adults + ' Adults']));
        const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = 'reservations-calendar.csv';
        a.click();
        URL.revokeObjectURL(a.href);
        toast('Calendar exported as CSV');
    });

    render();
    async function loadCalendar() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const roomMap = new Map((data.rooms || []).map(room => [`${room.resortCode}:${room.name}`, room]));
            const typeMap = new Map();
            units = (data.rooms || []).map(room => {
                const type = `rt${room.roomTypeId}`;
                typeMap.set(type, room.category || room.name);
                return [room.name, type];
            });
            Object.keys(types).forEach(keyName => delete types[keyName]);
            typeMap.forEach((label, type) => { types[type] = { label }; });
            const palette = ['#e0edff', '#dcf1e2', '#fff0cc', '#ffe2d1', '#eee2ff', '#d9f4f2'];
            const style = document.createElement('style');
            style.textContent = [...typeMap.keys()].map((type, index) => `.t-${type}{background:${palette[index % palette.length]}!important}.d-${type}{background:${palette[index % palette.length]}!important}`).join('');
            document.head.appendChild(style);
            const eligible = (data.reservations || []).filter(item => !['cancelled', 'expired', 'completed', 'checked_out'].includes(item.status));
            events = [];
            upcoming = eligible.map(item => {
                const room = roomMap.get(`${item.resortCode}:${item.roomName}`);
                const type = room ? `rt${room.roomTypeId}` : 'rt0';
                if (!types[type]) types[type] = { label: item.roomName };
                let cursor = new Date(`${item.checkIn}T00:00:00`), end = new Date(`${item.checkOut}T00:00:00`);
                while (cursor < end) { events.push({ date: key(cursor), unit: item.roomName, type, adults: Number(item.adults || 0), children: Number(item.children || 0), guest: item.guestName, status: item.status }); cursor = addDays(cursor, 1); }
                const start = new Date(`${item.checkIn}T00:00:00`), month = start.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
                return { m: month, d: start.getDate(), unit: item.roomName, guest: item.guestName, guests: `${item.adults} Adults${item.children ? `, ${item.children} Children` : ''}`, range: `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, s: item.status === 'checked_in' ? 'in' : 'conf', sl: String(item.status).replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase()), checkIn: item.checkIn, checkOut: item.checkOut };
            }).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
            $('#unitFilter').innerHTML = '<option value="all">All Units</option>' + units.map(unit => `<option>${unit[0]}</option>`).join('');
            const legend = Object.keys(types).map(type => ({ k: type, label: types[type].label }));
            $('#legend').innerHTML = legend.map(item => `<li><i class="d-${item.k}"></i>${item.label}</li>`).join('');
            $('#footLegend').innerHTML = legend.map(item => `<span><i class="d-${item.k}"></i>${item.label}</span>`).join('');
            $('#upcoming').innerHTML = upcoming.slice(0, 8).map(item => `<li data-unit="${item.unit}"><div class="dt"><small>${item.m}</small><b>${item.d}</b></div><div class="info"><b>${item.unit}</b><span>${item.guest}<br>${item.guests}<br>${item.range}</span></div><span class="st ${item.s}">${item.sl}</span></li>`).join('') || '<li>No upcoming reservations are recorded.</li>';
            const today = key(TODAY);
            $('#sIn').textContent = upcoming.filter(item => item.checkIn === today).length;
            $('#sOut').textContent = upcoming.filter(item => item.checkOut === today).length;
            render();
        } catch (error) { $('#upcoming').innerHTML = `<li>${window.UI.esc(error.message)}</li>`; $('#days').innerHTML = ''; }
    }
    loadCalendar();
})();
