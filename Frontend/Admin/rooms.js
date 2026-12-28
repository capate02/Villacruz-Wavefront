(function () {
    const $ = s => document.querySelector(s);
    const peso = n => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const PER_PAGE = 8;

    /* ---------- Data ---------- */
    const types = {};
    let rooms = [];

    /* ---------- State ---------- */
    const f = { status: 'all', type: 'all', cap: 'all', min: null, max: null, q: '' };
    let page = 1;

    function toast(msg) {
        const t = $('#toast'); t.textContent = msg; t.classList.add('show');
        clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800);
    }

    /* ---------- Top bar date ---------- */
    const now = new Date();
    $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });

    /* ---------- Type dropdowns ---------- */
    const updateTypeOptions = () => {
        const typeOptions = '<option value="all">All Types</option>' + Object.keys(types).map(k => `<option value="${k}">${types[k].label}</option>`).join('');
        $('#typeTop').innerHTML = typeOptions;
        $('#fType').innerHTML = typeOptions;
    };
    updateTypeOptions();

    /* ---------- Filtering ---------- */
    const capOk = r => f.cap === 'all' || (f.cap === '2' && r.cap <= 2) || (f.cap === '4' && r.cap >= 3 && r.cap <= 4) || (f.cap === '5' && r.cap >= 5);
    function filtered() {
        return rooms.filter(r =>
            (f.status === 'all' || r.status === f.status) &&
            (f.type === 'all' || r.type === f.type) &&
            capOk(r) &&
            (f.min == null || r.rate >= f.min) &&
            (f.max == null || r.rate <= f.max) &&
            (!f.q || (r.name + ' ' + r.code + ' ' + (types[r.type]?.label || '')).toLowerCase().includes(f.q)));
    }

    /* ---------- Render: stats & types ---------- */
    const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
    function renderStats() {
        const total = rooms.length;
        const n = s => rooms.filter(r => r.status === s).length;
        const pct = v => total ? Math.round(v / total * 100) + '% of total' : '0% of total';
        const cards = [
            ['🛏️', 'green', 'Total Rooms/Cottages', total, 'Active'],
            ['👥', 'blue', 'Available', n('available'), pct(n('available'))],
            ['🛎️', 'orange', 'Occupied', n('occupied'), pct(n('occupied'))],
            ['🛠️', 'purple', 'Maintenance', n('maintenance'), pct(n('maintenance'))],
            ['🗑️', 'teal', 'Inactive', n('inactive'), pct(n('inactive'))]
        ];
        $('#stats').innerHTML = cards.map(c => `
      <div class="card stat"><div class="ico ${c[1]}">${c[0]}</div>
      <div><small class="l">${c[2]}</small><b class="num">${c[3]}</b><small class="s">${c[4]}</small></div></div>`).join('');

        $('#typeList').innerHTML = Object.keys(types).map(k =>
            `<li><i style="background:${types[k].dot}"></i><span>${types[k].label}</span><b>${rooms.filter(r => r.type === k).length}</b></li>`).join('');
    }

    /* ---------- Render: table & pager ---------- */
    function pageList(total, cur) {
        const out = [];
        for (let i = 1; i <= total; i++) {
            if (i === 1 || i === total || Math.abs(i - cur) <= 1) out.push(i);
            else if (out[out.length - 1] !== '…') out.push('…');
        }
        return out;
    }

    function renderTable() {
        const list = filtered();
        const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
        page = Math.min(page, pages);
        const start = (page - 1) * PER_PAGE;
        const slice = list.slice(start, start + PER_PAGE);

        $('#rows').innerHTML = slice.length ? slice.map(r => {
            const t = types[r.type] || { label: r.type, img: '', dot: '#bfe3c8' };
            const av = r.status === 'inactive' || !r.range ? '<span class="av inactive">-</span>' : `<span class="av ${r.status}">📅 ${r.range}</span>`;
            return `<tr>
        <td><div class="rm"><img src="../Images/rooms/${t.img}" alt="" onerror="this.style.visibility='hidden'"><div><b>${r.name}</b><small>${t.label}</small></div></div></td>
        <td><span class="tp ${r.type}">${t.label}</span></td>
        <td>${r.code}</td>
        <td>👤 ${r.cap} Adults</td>
        <td>${peso(r.rate)}</td>
        <td class="c"><span class="pill ${r.status}">${cap1(r.status)}</span></td>
        <td>${av}</td>
        <td><div class="acts">
          <button class="ab view" data-act="view" data-id="${r.id}" aria-label="View ${r.name}">👁</button>
          <button class="ab edit" data-act="edit" data-id="${r.id}" aria-label="Edit ${r.name}">✎</button>
          <button class="ab del" data-act="del" data-id="${r.id}" aria-label="Delete ${r.name}">🗑</button>
        </div></td></tr>`;
        }).join('') : '<tr><td colspan="8" class="empty">No rooms or cottages match your filters.</td></tr>';

        $('#showing').textContent = list.length
            ? `Showing ${start + 1} to ${start + slice.length} of ${list.length} entries`
            : 'Showing 0 entries';

        $('#pager').innerHTML =
            `<button class="pg" data-p="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous">‹</button>` +
            pageList(pages, page).map(p => p === '…' ? '<span class="dots">…</span>' : `<button class="pg ${p === page ? 'on' : ''}" data-p="${p}">${p}</button>`).join('') +
            `<button class="pg" data-p="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next">›</button>`;
    }

    const renderAll = () => { renderStats(); renderTable(); };

    /* ---------- Events ---------- */
    $('#pager').addEventListener('click', e => {
        const b = e.target.closest('.pg'); if (!b || b.disabled) return;
        page = +b.dataset.p; renderTable();
    });

    $('#rows').addEventListener('click', async e => {
        const b = e.target.closest('.ab'); if (!b) return;
        const r = rooms.find(x => x.id === +b.dataset.id); if (!r) return;
        if (b.dataset.act === 'view') toast(`${r.name} (${r.code}) – ${cap1(r.status)} – ${peso(r.rate)} / night`);
        if (b.dataset.act === 'edit') {
            const next = prompt(`Set ${r.name} status to available, maintenance, or unavailable:`, r.status === 'maintenance' ? 'available' : r.status);
            if (!next) return;
            const status = next.trim().toLowerCase();
            if (!['available', 'maintenance', 'unavailable'].includes(status)) return toast('Choose available, maintenance, or unavailable.');
            try {
                await window.UI.api(`/staff/rooms/${r.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
                await loadRooms(); toast(`${r.name} availability updated.`);
            } catch (error) { toast(error.message); }
        }
        if (b.dataset.act === 'del' && confirm(`Mark ${r.name} unavailable?`)) {
            try {
                await window.UI.api(`/staff/rooms/${r.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'unavailable', note: 'Set unavailable by administrator' }) });
                await loadRooms(); toast(`${r.name} marked unavailable.`);
            } catch (error) { toast(error.message); }
        }
    });

    // Top bar controls apply instantly
    $('#typeTop').addEventListener('change', e => { f.type = e.target.value; $('#fType').value = f.type; page = 1; renderTable(); });
    $('#search').addEventListener('input', e => { f.q = e.target.value.trim().toLowerCase(); page = 1; renderTable(); });

    // Filter panel applies on button
    $('#apply').addEventListener('click', () => {
        f.status = $('#fStatus').value;
        f.type = $('#fType').value; $('#typeTop').value = f.type;
        f.cap = $('#fCap').value;
        f.min = $('#fMin').value === '' ? null : +$('#fMin').value;
        f.max = $('#fMax').value === '' ? null : +$('#fMax').value;
        page = 1; renderTable();
        toast('Filters applied');
    });

    $('#reset').addEventListener('click', () => {
        Object.assign(f, { status: 'all', type: 'all', cap: 'all', min: null, max: null, q: '' });
        ['#fStatus', '#fType', '#fCap', '#typeTop'].forEach(s => $(s).value = 'all');
        ['#fMin', '#fMax', '#search'].forEach(s => $(s).value = '');
        page = 1; renderTable();
    });

    $('#addRoom').addEventListener('click', () => { window.location.href = 'room-add.html'; });

    async function loadRooms() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const typeById = new Map((data.roomTypes || []).map(type => [Number(type.roomTypeId), type]));
            Object.keys(types).forEach(key => delete types[key]);
            for (const type of data.roomTypes || []) {
                types[`rt-${type.roomTypeId}`] = { label: type.name, cap: Number(type.maxGuests || 0), rate: Number(type.rate || 0), img: type.image || '', dot: '#bfe3c8' };
            }
            rooms = (data.rooms || []).map(unit => ({
                id: Number(unit.id), type: `rt-${unit.roomTypeId}`, name: unit.name,
                code: unit.code, status: ({ Available: 'available', Occupied: 'occupied', Reserved: 'reserved', Maintenance: 'maintenance', Unavailable: 'inactive' })[unit.status] || 'inactive',
                range: '', cap: Number(unit.max || 0), rate: Number(unit.rate || 0), resort: unit.resort
            }));
            updateTypeOptions();
            renderAll();
        } catch (error) {
            $('#rows').innerHTML = `<tr><td colspan="8" class="empty">${window.UI.esc(error.message)}</td></tr>`;
            $('#stats').innerHTML = '';
        }
    }
    loadRooms();
})();
