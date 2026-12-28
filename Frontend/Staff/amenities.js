(function () {
    const { $, num, esc, peso, pill, resort, tile, staffPhoto, stats, donut, listing, rowMenu, modal, toast, api } = UI;
    const defaultCats = ['Aquatic', 'Recreation', 'Indoor', 'Outdoor', 'Other Services'];
    const colors = { Aquatic: 'blue', Recreation: 'purple', Indoor: 'orange', Outdoor: 'green', 'Other Services': 'gray', Beachfront: 'blue', Rooms: 'green' };
    const icons = { Aquatic: '💧', Recreation: '🎵', Indoor: '✏️', Outdoor: '⛺', 'Other Services': '🛎️', Beachfront: '🏖️', Rooms: '🛏️' };
    const statusClass = { Available: 'green', 'Under Maintenance': 'orange', Unavailable: 'red' };
    let items = [], activeCat = 'all', editId = null;
    const find = id => items.find(item => item.id === Number(id));
    const toStatus = value => ({ available: 'Available', maintenance: 'Under Maintenance', unavailable: 'Unavailable' }[value] || value);
    const fromStatus = value => ({ Available: 'available', 'Under Maintenance': 'maintenance', Unavailable: 'unavailable' }[value] || 'available');
    const cats = () => [...new Set([...defaultCats, ...items.map(item => item.cat)])];
    const catIcon = category => icons[category] || '🔹';
    const catColor = category => colors[category] || 'gray';

    function renderSide() {
        const count = status => items.filter(item => item.status === status).length;
        const groups = cats();
        $('#stats').innerHTML = stats([
            ['📦', 'green', 'Customer Amenities', num(items.length), 'Shared with both resort customer sites'],
            ['✔', 'blue', 'Available', num(count('Available')), 'Open to resort guests'],
            ['🔧', 'orange', 'Under Maintenance', num(count('Under Maintenance')), 'Temporarily unavailable'],
            ['⏱', 'purple', 'Unavailable', num(count('Unavailable')), 'Not currently offered']
        ]);
        $('#fCat').innerHTML = '<option value="all">All Categories</option>' + groups.map(category => `<option value="${esc(category)}">${esc(category)}</option>`).join('');
        $('#aCat').innerHTML = groups.map(category => `<option value="${esc(category)}">${esc(category)}</option>`).join('');
        $('#fCat').value = activeCat;
        $('#cats').innerHTML = `<li class="${activeCat === 'all' ? 'on' : ''}" data-c="all"><span class="ci" style="background:var(--bbg)">🏠</span><span>All Categories</span><b>${items.length}</b><span>›</span></li>` +
            groups.map(category => `<li class="${activeCat === category ? 'on' : ''}" data-c="${esc(category)}"><span class="ci">${catIcon(category)}</span><span>${esc(category)}</span><b>${items.filter(item => item.cat === category).length}</b><span>›</span></li>`).join('');
        const byCategory = groups.map((category, index) => [items.filter(item => item.cat === category).length, ['#2563eb', '#7c3aed', '#f59e0b', '#14803f', '#6b7280'][index % 5], category]);
        donut($('#donut'), byCategory.map(([value, color]) => [value, color]));
        $('#usage').innerHTML = byCategory.map(([value, color, category]) => `<li><i style="background:${color}"></i><span>${esc(category)}</span><b>${value}</b></li>`).join('') || '<li>No customer amenities have been added.</li>';
        if ($('#amenityTotal')) $('#amenityTotal').textContent = String(items.length);
    }

    const filtered = () => {
        const q = $('#q').value.trim().toLowerCase(), status = $('#fSt').value, res = $('#fRes').value;
        return items.filter(item => (activeCat === 'all' || item.cat === activeCat) && (status === 'all' || item.status === status) && (res === 'all' || String(item.res) === res) &&
            (!q || `${item.name} ${item.cat} ${item.description} ${item.hours}`.toLowerCase().includes(q)));
    };
    const L = listing({
        tbody: '#rows', showing: '#showing', pager: '#pager', perSel: '#per', noun: 'amenities', cols: 7, per: 8, data: filtered,
        row: item => `<tr><td><div class="an">${tile(item.name, catIcon(item.cat), staffPhoto(item.resortCode, item.image, item.name))}${esc(item.name)}</div></td><td>${pill(`${catIcon(item.cat)} ${item.cat}`, catColor(item.cat))}</td><td>${resort(item.res)}</td><td>${pill(item.status, statusClass[item.status])}</td><td><b>${item.status === 'Available' ? 'Open' : item.status === 'Unavailable' ? 'Not Available' : 'Maintenance'}</b><small>${esc(item.hours || 'Contact the resort')}</small></td><td><b>${peso(item.fee)}</b><small>${esc(item.feeUnit)}</small></td><td><div class="acts"><button class="ab" data-v="${item.id}" aria-label="View ${esc(item.name)}">👁</button><button class="ab" data-e="${item.id}" aria-label="Edit ${esc(item.name)}">✎</button><button class="kb" data-id="${item.id}" aria-label="More">⋮</button></div></td></tr>`
    });
    function refresh() { renderSide(); L.reset(); }
    async function updateStatus(id, value) {
        try {
            await api(`/staff/amenities/${id}`, { method: 'PATCH', body: JSON.stringify({ ...find(id).raw, name: find(id).name, category: find(id).cat, resortCode: find(id).resortCode, description: find(id).description, status: fromStatus(value), fee: find(id).fee, feeUnit: find(id).feeUnit, details: find(id).details, publicVisible: true }) });
            await load(); toast('Amenity status saved.');
        } catch (error) { toast(error.message); }
    }
    rowMenu('#rows', () => [['Available', '● Set Available'], ['Under Maintenance', '● Set Under Maintenance'], ['Unavailable', '● Set Unavailable'], ['del', '🗑 Delete Amenity']], async (key, id) => {
        if (key === 'del') {
            const item = find(id); if (!item || !confirm(`Delete ${item.name} from customer pages?`)) return;
            try { await api(`/staff/amenities/${id}`, { method: 'DELETE' }); await load(); toast('Amenity deleted.'); } catch (error) { toast(error.message); }
            return;
        }
        updateStatus(id, key);
    });
    $('#q').addEventListener('input', L.reset); ['#fSt', '#fRes'].forEach(selector => $(selector).addEventListener('change', L.reset));
    $('#fCat').addEventListener('change', event => { activeCat = event.target.value; refresh(); });
    $('#cats').addEventListener('click', event => { const li = event.target.closest('li[data-c]'); if (li) { activeCat = li.dataset.c; refresh(); } });
    $('#reset').addEventListener('click', () => { $('#q').value = ''; $('#fSt').value = $('#fRes').value = 'all'; activeCat = 'all'; refresh(); });
    $('#rows').addEventListener('click', event => {
        const view = event.target.closest('[data-v]'), edit = event.target.closest('[data-e]');
        if (view) { const item = find(view.dataset.v); if (item) toast(`${item.name} · ${item.status} · ${item.hours || 'Contact the resort'}`); }
        if (edit) openForm(find(edit.dataset.e));
    });
    $('#qaLogs').addEventListener('click', () => toast('Maintenance status is recorded on each customer amenity.'));
    $('#contact').addEventListener('click', () => { window.location.href = 'mailto:facilities@wavefrontvillacruz.com'; });

    const m = modal($('#fModal'));
    function openForm(item) {
        editId = item ? item.id : null; $('#fTitle').textContent = item ? 'Edit Amenity' : 'Add Amenity';
        $('#aName').value = item ? item.name : ''; $('#aCat').value = item ? item.cat : cats()[0]; $('#aRes').value = item ? item.res : 0;
        $('#aStatus').value = item ? item.status : 'Available'; $('#aHours').value = item ? item.hours : '';
        $('#aFee').value = item ? item.fee : 0; $('#aUnit').value = item ? item.feeUnit : 'Complimentary';
        if ($('#aDescription')) $('#aDescription').value = item ? item.description : '';
        $('#aName').classList.remove('invalid'); m.open(); setTimeout(() => $('#aName').focus(), 30);
    }
    $('#add').addEventListener('click', () => openForm(null)); $('#qaAdd').addEventListener('click', () => openForm(null));
    $('#fCancel').addEventListener('click', m.close); $('#aName').addEventListener('input', event => event.target.classList.remove('invalid'));
    $('#form').addEventListener('submit', async event => {
        event.preventDefault();
        const name = $('#aName').value.trim(), old = editId ? find(editId) : null;
        if (!name) { $('#aName').classList.add('invalid'); $('#aName').focus(); return toast('Amenity name is required.'); }
        const fee = Math.max(0, Number($('#aFee').value) || 0), status = $('#aStatus').value;
        const category = $('#aCat').value, description = $('#aDescription')?.value.trim() || old?.description || '';
        const data = {
            name, category, resortCode: Number($('#aRes').value) === 0 ? 'wavefront' : 'villa_cruz', description,
            image: old?.image || 'assets/gallery/43.jpg', status: fromStatus(status), fee, feeUnit: fee ? $('#aUnit').value : 'Complimentary',
            publicVisible: true, details: { ...(old?.details || {}), label: old?.details?.label || name, features: old?.details?.features || description, hours: $('#aHours').value.trim() }
        };
        try {
            await api(editId ? `/staff/amenities/${editId}` : '/staff/amenities', { method: editId ? 'PATCH' : 'POST', body: JSON.stringify(data) });
            m.close(); await load(); toast(editId ? 'Amenity updated on the customer site.' : 'Amenity added to the customer site.');
        } catch (error) { toast(error.message); }
    });

    async function load() {
        try {
            const data = await api('/staff/amenities');
            items = (data.items || []).map(raw => ({
                id: Number(raw.id), name: raw.name, cat: raw.category || 'Other Services', res: raw.resortCode === 'wavefront' ? 0 : 1,
                resortCode: raw.resortCode, status: toStatus(raw.status), description: raw.description || '', image: raw.image || '',
                fee: Number(raw.fee || 0), feeUnit: raw.feeUnit || 'Complimentary', details: raw.details || {},
                hours: raw.details?.hours || raw.details?.features || 'Contact the resort for current hours.', raw
            }));
            renderSide(); L.render();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="7" class="empty">${esc(error.message)}</td></tr>`; toast(error.message); }
    }
    load();
})();
