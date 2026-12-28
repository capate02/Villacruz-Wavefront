(function () {
    const { $, num, esc, peso, pill, resort, tile, staffPhoto, stats, donut, listing, rowMenu, modal, toast, api } = UI;
    const statusStyle = { Occupied: 'red', Available: 'green', Reserved: 'purple', Maintenance: 'orange', Unavailable: 'gray' };
    const colors = { Occupied: '#ef4444', Available: '#14803f', Reserved: '#7c3aed', Maintenance: '#f59e0b', Unavailable: '#6b7280' };
    let units = [], tab = 'all';
    const find = id => units.find(u => u.id === Number(id));
    const filtered = () => {
        const q = $('#q').value.trim().toLowerCase(), r = $('#fRes').value, t = $('#fTy').value, s = $('#fSt').value;
        return units.filter(u => (tab === 'all' || u.type === tab) && (r === 'all' || String(u.res) === r) && (t === 'all' || u.type === t) && (s === 'all' || u.status === s) &&
            (!q || `${u.code} ${u.name} ${u.category} ${u.type}`.toLowerCase().includes(q)));
    };
    const L = listing({
        tbody: '#rows', showing: '#showing', pager: '#pager', perSel: '#per', noun: 'physical units', cols: 8, per: 8, data: filtered,
        row: u => `<tr><td><div class="un">${tile(u.name, u.type === 'Room' ? '🛏️' : '🏡', staffPhoto(u.resortCode, u.image, u.name))}${esc(u.code)}</div></td><td><b>${esc(u.name)}</b><small>${esc(u.category)}</small></td><td><div class="ty">${u.type === 'Room' ? '🛏️' : '🏠'} ${u.type}</div></td><td>${resort(u.res)}</td><td>👤 1 - ${num(u.max)} pax</td><td>${peso(u.rate)} <small>/ ${u.rateUnit}</small></td><td>${pill(u.status, statusStyle[u.status] || 'gray')}</td><td><div class="acts"><button class="ab" data-v="${u.id}" aria-label="View ${esc(u.name)}">👁</button><button class="kb" data-id="${u.id}" aria-label="Change availability" ${u.editable ? '' : 'title="A current reservation controls this status"'}>⋮</button></div></td></tr>`
    });
    const stateItems = id => {
        const u = find(id);
        return u?.editable ? [['available', '● Set Available'], ['maintenance', '● Set Under Maintenance'], ['unavailable', '● Set Unavailable']] : [['locked', '🔒 Reservation controls status']];
    };
    async function update(id, status) {
        const unit = find(id);
        if (!unit || !unit.editable) return toast('A current reservation controls this unit status.');
        try {
            await api(`/staff/rooms/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
            await load();
            toast('Unit availability saved.');
        } catch (error) { toast(error.message); }
    }
    rowMenu('#rows', stateItems, (status, id) => { if (status !== 'locked') update(id, status); });
    function renderStats() {
        const count = status => units.filter(u => u.status === status).length;
        const total = units.length || 1;
        const parts = ['Occupied', 'Available', 'Reserved', 'Maintenance', 'Unavailable'].map(status => [count(status), colors[status], status]);
        $('#stats').innerHTML = stats([
            ['🏠', 'green', 'Physical Units', num(units.length), 'Every room and cottage unit'],
            ['🛏️', 'blue', 'Available', num(count('Available')), `${(count('Available') / total * 100).toFixed(1)}% of units`],
            ['👤', 'orange', 'Occupied', num(count('Occupied')), 'Currently checked in'],
            ['⏱', 'purple', 'Reserved', num(count('Reserved')), 'Future reservations']
        ]);
        donut($('#donut'), parts.map(([value, color]) => [value, color]));
        $('#legend').innerHTML = parts.filter(item => item[0] > 0).map(item => `<li><i style="background:${item[1]}"></i><b>${num(item[0])}</b><span>${item[2]}</span></li>`).join('') || '<li>No room units are in the database.</li>';
        $('#mCount').textContent = `${count('Maintenance') + count('Unavailable')} unavailable units`;
    }
    function markQuickFilters() { document.querySelectorAll('#qf button').forEach(button => button.classList.toggle('on', button.dataset.s === $('#fSt').value)); }

    ['#q'].forEach(selector => $(selector).addEventListener('input', L.reset));
    ['#fRes', '#fTy', '#fSt'].forEach(selector => $(selector).addEventListener('change', () => { markQuickFilters(); L.reset(); }));
    $('#reset').addEventListener('click', () => { $('#q').value = ''; ['#fRes', '#fTy', '#fSt'].forEach(selector => { $(selector).value = 'all'; }); markQuickFilters(); L.reset(); });
    $('#tabs').addEventListener('click', event => { const button = event.target.closest('.tab'); if (!button) return; tab = button.dataset.t; document.querySelectorAll('.tab').forEach(item => item.classList.toggle('on', item === button)); L.reset(); });
    $('#qf').addEventListener('click', event => { const button = event.target.closest('button'); if (!button) return; $('#fSt').value = $('#fSt').value === button.dataset.s ? 'all' : button.dataset.s; markQuickFilters(); L.reset(); });
    $('#logs').addEventListener('click', () => toast('Maintenance status is stored with each room or cottage unit.'));
    $('#rows').addEventListener('click', event => {
        const button = event.target.closest('[data-v]');
        if (!button) return;
        const unit = find(button.dataset.v);
        if (unit) toast(`${unit.name} · ${unit.code} · ${unit.status} · ${peso(unit.rate)} per ${unit.rateUnit}`);
    });

    const m = modal($('#fModal'));
    $('#add').addEventListener('click', async () => {
        try {
            const data = await api('/staff/room-types');
            $('#uType').innerHTML = (data.roomTypes || []).map(type => `<option value="${type.roomTypeId}">${esc(type.resort)} · ${esc(type.name)} · ${num(type.unitCount)} units · ${peso(type.rate || 0)} per ${esc(type.rateUnit)}</option>`).join('') || '<option value="">No active room types</option>';
            $('#uCount').value = '1';
            m.open();
        } catch (error) { toast(error.message); }
    });
    $('#fCancel').addEventListener('click', m.close);
    $('#form').addEventListener('submit', async event => {
        event.preventDefault();
        const roomTypeId = Number($('#uType').value), quantity = Number($('#uCount').value);
        if (!roomTypeId || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) return toast('Choose a room type and enter 1 to 100 units.');
        try {
            const result = await api('/staff/rooms', { method: 'POST', body: JSON.stringify({ roomTypeId, quantity }) });
            m.close(); await load(); toast(result.message || 'Physical units added.');
        } catch (error) { toast(error.message); }
    });

    async function load() {
        try {
            const data = await api('/staff/rooms');
            units = (data.units || []).map(unit => ({ ...unit, res: unit.resortCode === 'wavefront' ? 0 : 1, category: unit.category || unit.name }));
            renderStats(); L.render();
        } catch (error) {
            $('#rows').innerHTML = `<tr><td colspan="8" class="empty">${esc(error.message)}</td></tr>`;
            toast(error.message);
        }
    }
    load();
})();
