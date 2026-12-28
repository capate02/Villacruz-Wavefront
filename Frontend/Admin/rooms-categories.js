(function () {
    const $ = s => document.querySelector(s);
    const PER_PAGE = 6;

    /* ---------- Data ---------- */
    let categories = [];
    let activity = [];
    const actIcon = { add: ['＋', 'green'], edit: ['✎', 'blue'], del: ['🗑', 'orange'] };

    const f = { q: '', status: 'all' };
    let page = 1, editingId = null;

    function toast(msg) {
        const t = $('#toast'); t.textContent = msg; t.classList.add('show');
        clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800);
    }
    const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const logAct = (k, n) => {
        activity.unshift({ k, t: k === 'add' ? 'New category added' : k === 'edit' ? 'Category updated' : 'Category deleted', n, time: clock() });
        activity = activity.slice(0, 5);
    };
    const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

    /* ---------- Top bar date ---------- */
    const now = new Date();
    $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });

    /* ---------- Render: stats ---------- */
    function renderStats() {
        const total = categories.length;
        const act = categories.filter(c => c.status === 'active').length;
        const pct = v => (total ? Math.round(v / total * 100) : 0) + '% of total';
        const cards = [
            ['▦', 'green', 'Total Categories', total, 'All time'],
            ['✔', 'blue', 'Active Categories', act, pct(act)],
            ['📦', 'orange', 'Inactive Categories', total - act, pct(total - act)]
        ];
        $('#stats').innerHTML = cards.map(c => `
      <div class="card stat"><div class="ico ${c[1]}">${c[0]}</div>
      <div><small class="l">${c[2]}</small><b class="num">${c[3]}</b><small class="s">${c[4]}</small></div></div>`).join('');
    }

    /* ---------- Render: table ---------- */
    function filtered() {
        return categories.filter(c =>
            (f.status === 'all' || c.status === f.status) &&
            (!f.q || (c.name + ' ' + c.desc).toLowerCase().includes(f.q)));
    }

    function renderTable() {
        const list = filtered();
        const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
        page = Math.min(page, pages);
        const start = (page - 1) * PER_PAGE;
        const slice = list.slice(start, start + PER_PAGE);

        $('#rows').innerHTML = slice.length ? slice.map(c => `
      <tr>
        <td><div class="cn"><div class="ico ${c.c}">${c.icon}</div>${esc(c.name)}</div></td>
        <td class="desc">${esc(c.desc)}</td>
        <td class="c">${c.rooms}</td>
        <td class="c"><span class="pill ${c.status}">${c.status === 'active' ? 'Active' : 'Inactive'}</span></td>
        <td><div class="acts">
          <button class="ab edit" data-act="edit" data-id="${c.id}" aria-label="Edit ${esc(c.name)}">✎</button>
          <button class="ab del" data-act="del" data-id="${c.id}" aria-label="Delete ${esc(c.name)}">🗑</button>
        </div></td>
      </tr>`).join('') : '<tr><td colspan="5" class="empty">No categories match your search.</td></tr>';

        $('#showing').textContent = list.length
            ? `Showing ${start + 1} to ${start + slice.length} of ${list.length} categories`
            : 'Showing 0 categories';

        let pg = `<button class="pg" data-p="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous">‹</button>`;
        for (let i = 1; i <= pages; i++) pg += `<button class="pg ${i === page ? 'on' : ''}" data-p="${i}">${i}</button>`;
        pg += `<button class="pg" data-p="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next">›</button>`;
        $('#pager').innerHTML = pg;
    }

    /* ---------- Render: overview & activity ---------- */
    function renderOverview() {
        const total = categories.reduce((s, c) => s + c.rooms, 0);
        let acc = 0;
        const stops = categories.filter(c => c.rooms > 0).map(c => {
            const a = acc; acc += c.rooms / total * 100;
            return `${c.dot} ${a}% ${acc}%`;
        });
        $('#donut').style.background = total ? `conic-gradient(${stops.join(',')})` : '#e5e8ed';
        $('#legend').innerHTML = categories.map(c => {
            const p = total ? (c.rooms / total * 100).toFixed(1).replace(/\.0$/, '') : 0;
            return `<li><i style="background:${c.dot}"></i><span>${esc(c.name)}</span><b>${c.rooms} (${p}%)</b></li>`;
        }).join('');
    }

    function renderActivity() {
        $('#activity').innerHTML = activity.map(a => `
      <li><div class="ico ${actIcon[a.k][1]}">${actIcon[a.k][0]}</div>
      <div><b>${a.t}</b><span>${esc(a.n)}</span></div><time>${a.time}</time></li>`).join('');
    }

    const renderAll = () => { renderStats(); renderTable(); renderOverview(); renderActivity(); };

    /* ---------- Search / filter / pager ---------- */
    $('#search').addEventListener('input', e => { f.q = e.target.value.trim().toLowerCase(); page = 1; renderTable(); });
    $('#statusFilter').addEventListener('change', e => { f.status = e.target.value; page = 1; renderTable(); });
    $('#filterBtn').addEventListener('click', () => { page = 1; renderTable(); toast(`${filtered().length} categor${filtered().length === 1 ? 'y' : 'ies'} found`); });
    $('#pager').addEventListener('click', e => {
        const b = e.target.closest('.pg'); if (!b || b.disabled) return;
        page = +b.dataset.p; renderTable();
    });
    $('#viewAll').addEventListener('click', e => { e.preventDefault(); toast('Full activity log coming soon'); });

    /* ---------- Row actions ---------- */
    $('#rows').addEventListener('click', async e => {
        const b = e.target.closest('.ab'); if (!b) return;
        const c = categories.find(x => x.id === +b.dataset.id); if (!c) return;
        if (b.dataset.act === 'edit') return openModal(c);
        if (c.rooms > 0) return toast(`Can't delete "${c.name}" – it still has ${c.rooms} room(s)/cottage(s)`);
        if (confirm(`Deactivate category "${c.name}" on both customer sites?`)) {
            try {
                await window.UI.api(`/admin/room-types/${c.id}`, { method: 'PATCH', body: JSON.stringify({ name: c.name, description: c.desc, resortCode: c.resortCode, maxGuests: c.maxGuests, rate: c.rate, rateUnit: c.rateUnit, active: false }) });
                await loadCategories(); toast(`"${c.name}" deactivated.`);
            } catch (error) { toast(error.message); }
        }
    });

    /* ---------- Add / edit modal ---------- */
    const modal = $('#modal');
    function openModal(c) {
        editingId = c ? c.id : null;
        $('#modalTitle').textContent = c ? 'Edit Category' : 'Add Category';
        $('#cName').value = c ? c.name : '';
        $('#cDesc').value = c ? c.desc : '';
        $('#cStatus').value = c ? c.status : 'active';
        $('#cName').classList.remove('invalid');
        modal.hidden = false;
        setTimeout(() => $('#cName').focus(), 30);
    }
    const closeModal = () => { modal.hidden = true; };

    $('#addCat').addEventListener('click', () => { window.location.href = 'room-add.html'; });
    $('#cCancel').addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });
    $('#cName').addEventListener('input', e => e.target.classList.remove('invalid'));

    $('#catForm').addEventListener('submit', async e => {
        e.preventDefault();
        const name = $('#cName').value.trim();
        const dup = categories.some(c => c.name.toLowerCase() === name.toLowerCase() && c.id !== editingId);
        if (!name || dup) {
            $('#cName').classList.add('invalid'); $('#cName').focus();
            return toast(dup ? 'A category with that name already exists' : 'Category name is required');
        }
        const data = { name, desc: $('#cDesc').value.trim() || 'No description.', status: $('#cStatus').value };
        if (!editingId) { closeModal(); window.location.href = 'room-add.html'; return; }
        const category = categories.find(c => c.id === editingId);
        try {
            await window.UI.api(`/admin/room-types/${editingId}`, { method: 'PATCH', body: JSON.stringify({ ...category, name, description: data.desc, active: data.status === 'active' }) });
            closeModal(); await loadCategories(); toast('Customer-facing room type updated.');
        } catch (error) { toast(error.message); }
    });

    async function loadCategories() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const palette = [['🛏️', 'green', '#2f9e5b'], ['🏠', 'blue', '#3b9cf5'], ['🌴', 'purple', '#a58bef'], ['🏡', 'orange', '#f7b84a']];
            categories = (data.roomTypes || []).map((type, index) => ({ id: Number(type.roomTypeId), name: type.name, icon: palette[index % palette.length][0], c: palette[index % palette.length][1], dot: palette[index % palette.length][2], rooms: Number(type.unitCount || 0), status: type.active ? 'active' : 'inactive', desc: type.description || '', resortCode: type.resortCode, maxGuests: type.maxGuests, rate: type.rate, rateUnit: type.rateUnit }));
            activity = [];
            renderAll();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="5" class="empty">${esc(error.message)}</td></tr>`; }
    }
    loadCategories();
})();
