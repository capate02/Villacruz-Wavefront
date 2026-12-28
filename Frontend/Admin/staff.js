(function () {
    const { $, esc, pad, toast, avatar, pagerHTML, statHTML, modal } = UI;
    const PER = 8;

    const cls = { 'Administrator': 'r-admin', 'Front Office Staff': 'r-fom' };
    const dept = { 'Administrator': 'Management', 'Front Office Staff': 'Front Office' };
    let staff = [];

    let page = 1, editId = null, newCount = 0, showFilters = false;
    const f = { q: '', role: 'all', status: 'all' };
    const code = s => 'STAFF-' + pad(s.id, 3);
    const m = modal($('#modal')), vm = modal($('#vModal'));

    $('#roleFilter').innerHTML = '<option value="all">All Roles</option>' + Object.keys(cls).map(r => `<option>${r}</option>`).join('');
    $('#sRole').innerHTML = Object.keys(cls).map(r => `<option>${r}</option>`).join('');

    function renderStats() {
        const act = staff.filter(s => s.status === 'active').length;
        $('#stats').innerHTML = statHTML([
            ['👥', 'green', 'Total Staff', staff.length, 'Active staff accounts'],
            ['🛡️', 'blue', 'Active Accounts', act, 'Currently active'],
            ['👤', 'orange', 'New This Month', newCount, 'New staff added'],
            ['🚫', 'red', 'Inactive Accounts', staff.length - act, 'Deactivated accounts']
        ]);
    }

    const filtered = () => staff.filter(s => (f.role === 'all' || s.role === f.role) && (f.status === 'all' || s.status === f.status) &&
        (!f.q || (s.name + ' ' + s.email + ' ' + s.role + ' ' + dept[s.role] + ' ' + code(s)).toLowerCase().includes(f.q)));

    function renderTable() {
        const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER));
        page = Math.min(page, pages);
        const start = (page - 1) * PER, slice = list.slice(start, start + PER);
        $('#rows').innerHTML = slice.length ? slice.map(s => `
      <tr><td>${code(s)}</td><td><div class="who">${avatar(s.name)}<span>${esc(s.name)}</span></div></td><td>${esc(s.email)}</td>
        <td><span class="rt ${cls[s.role]}">${s.role}</span></td><td>${dept[s.role]}</td>
        <td><span class="sp ${s.status}">${s.status === 'active' ? 'Active' : 'Inactive'}</span></td><td>${s.login}</td>
        <td><div class="acts"><button class="ab view" data-act="view" data-id="${s.id}" aria-label="View ${esc(s.name)}">👁</button>
          <button class="ab edit" data-act="edit" data-id="${s.id}" aria-label="Edit ${esc(s.name)}">✎</button>
          <button class="ab del" data-act="del" data-id="${s.id}" aria-label="Delete ${esc(s.name)}">🗑</button></div></td></tr>`).join('')
            : '<tr><td colspan="8" class="empty">No staff accounts match your filters.</td></tr>';
        $('#showing').textContent = list.length ? `Showing ${start + 1} to ${start + slice.length} of ${list.length} staff accounts` : 'Showing 0 staff accounts';
        $('#pager').innerHTML = pagerHTML(page, pages);
    }

    function renderRoles() {
        const c = r => staff.filter(s => s.role === r).length;
        const cards = [
            ['🛡️', 'green', 'Administrator', 'Full access to all system features and settings.', c('Administrator')],
            ['🛎️', 'blue', 'Front Office Manager', 'Manage front office operations, guests and reservations.', c('Front Office Manager')],
            ['🗓', 'purple', 'Reservation Officer', 'Manage room and cottage reservations and guest inquiries.', c('Reservation Officer')],
            ['💳', 'orange', 'Cashier', 'Manage invoicing, payments and financial transactions.', c('Cashier')],
            ['👥', 'gray', 'Other Staff Roles', 'Housekeeping, Maintenance, Lifeguard, Marketing, etc.', staff.filter(s => !main.includes(s.role)).length]
        ];
        $('#roles').innerHTML = cards.map(r => `<div class="role"><div class="ico ${r[1]}">${r[0]}</div><div><b>${r[2]}</b><p>${r[3]}</p><span class="cnt ${r[1] === 'gray' ? 'g' : ''}">${r[4]} Staff</span></div></div>`).join('');
    }
    const renderAll = () => { renderStats(); renderTable(); renderRoles(); };

    /* filters */
    $('#search').addEventListener('input', e => { f.q = e.target.value.trim().toLowerCase(); page = 1; renderTable(); });
    $('#filterBtn').addEventListener('click', () => { showFilters = !showFilters; $('#frow').hidden = !showFilters; });
    $('#roleFilter').addEventListener('change', e => { f.role = e.target.value; page = 1; renderTable(); });
    $('#statusFilter').addEventListener('change', e => { f.status = e.target.value; page = 1; renderTable(); });
    $('#clearBtn').addEventListener('click', () => { f.role = f.status = 'all'; $('#roleFilter').value = $('#statusFilter').value = 'all'; page = 1; renderTable(); });
    $('#pager').addEventListener('click', e => { const b = e.target.closest('.pg'); if (!b || b.disabled) return; page = +b.dataset.p; renderTable(); });

    /* row actions */
    $('#rows').addEventListener('click', e => {
        const b = e.target.closest('.ab'); if (!b) return;
        const s = staff.find(x => x.id === +b.dataset.id);
        if (b.dataset.act === 'edit') return openForm(s);
        if (b.dataset.act === 'view') {
            $('#vTitle').textContent = s.name;
            $('#vBody').innerHTML = [['Staff ID', code(s)], ['Email', s.email], ['Role', s.role], ['Department', dept[s.role]], ['Status', s.status === 'active' ? 'Active' : 'Inactive'], ['Last Login', s.login]]
                .map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('');
            return vm.open();
        }
        if (s.role === 'Administrator') return toast("The administrator account can't be deactivated here.");
        if (confirm(`Deactivate staff account "${s.name}"?`)) updateStaff(s, { ...s, status: 'inactive' });
    });
    $('#vClose').addEventListener('click', vm.close);

    /* add / edit */
    function openForm(s) {
        editId = s ? s.id : null;
        $('#fTitle').textContent = s ? 'Edit Staff' : 'Add New Staff';
        $('#sName').value = s ? s.name : ''; $('#sEmail').value = s ? s.email : ''; $('#sRole').value = s ? s.role : 'Front Office Staff'; $('#sStatus').value = s ? s.status : 'active';
        document.querySelectorAll('#form .invalid').forEach(x => x.classList.remove('invalid'));
        m.open(); setTimeout(() => $('#sName').focus(), 30);
    }
    $('#addBtn').addEventListener('click', () => toast('Staff account registration is managed through the secure account sign-up flow.'));
    $('#fCancel').addEventListener('click', m.close);
    document.querySelectorAll('#form input').forEach(i => i.addEventListener('input', () => i.classList.remove('invalid')));

    $('#form').addEventListener('submit', async e => {
        e.preventDefault();
        const name = $('#sName').value.trim(), email = $('#sEmail').value.trim();
        const dup = staff.some(s => s.email.toLowerCase() === email.toLowerCase() && s.id !== editId);
        const bad = [name.length < 2 && 'sName', (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || dup) && 'sEmail'].filter(Boolean);
        document.querySelectorAll('#form input').forEach(i => i.classList.toggle('invalid', bad.includes(i.id)));
        if (bad.length) { $('#' + bad[0]).focus(); return toast(dup ? 'That email is already used' : 'Please enter a valid name and email'); }
        const data = { name, email, role: $('#sRole').value, status: $('#sStatus').value };
        if (!editId) return toast('Staff account registration is managed through the secure account sign-up flow.');
        const current = staff.find(s => s.id === editId);
        await updateStaff(current, data);
    });

    async function updateStaff(account, data) {
        try {
            await window.UI.api(`/admin/accounts/${account.id}`, { method: 'PATCH', body: JSON.stringify({ name: data.name, email: data.email, phone: account.phone || '', role: data.role === 'Administrator' ? 'admin' : 'staff', status: data.status }) });
            m.close(); await loadStaff(); toast('Account updated.');
        } catch (error) { toast(error.message); }
    }
    async function loadStaff() {
        try {
            const data = await window.UI.api('/admin/workspace');
            staff = (data.staff || []).map(account => ({ id: Number(account.id), name: account.name, email: account.email, phone: account.phone, role: account.role === 'admin' ? 'Administrator' : 'Front Office Staff', status: account.status, login: account.joined ? new Date(account.joined).toLocaleDateString() : '—', joined: String(account.joined || '').slice(0, 10) }));
            newCount = staff.filter(account => account.joined.slice(0, 7) === new Date().toISOString().slice(0, 7)).length;
            renderAll();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="8" class="empty">${esc(error.message)}</td></tr>`; }
    }
    loadStaff();
})();
