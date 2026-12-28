(function () {
    const { $, esc, peso, num, pad, toast, avatar, fmt, pagerHTML, statHTML, modal } = UI;
    const PER = 8;

    let customers = [];
    let reservations = [];

    const f = { q: '', status: 'all', group: 'all' };
    let page = 1, sel = null, editId = null, nextId = 1, newCount = 0;
    const code = c => 'CUS-' + pad(c.id, 4);
    const m = modal($('#modal'));

    function renderStats() {
        $('#stats').innerHTML = statHTML([
            ['👥', 'green', 'Total Customers', num(customers.length), 'All time'],
            ['👤', 'blue', 'New Customers', num(newCount), 'Joined this month'],
            ['🗓', 'purple', 'Returning Customers', num(customers.filter(customer => customer.reservations > 1).length), 'More than one reservation'],
            ['👑', 'orange', 'Loyal Customers', num(customers.filter(customer => customer.spent >= 50000).length), '₱50,000+ recorded payments']
        ]);
    }

    const filtered = () => customers.filter(c =>
        (f.status === 'all' || c.status === f.status) && (f.group === 'all' || c.group === f.group) &&
        (!f.q || (c.name + ' ' + c.email + ' ' + c.phone).toLowerCase().includes(f.q)));

    function renderTable() {
        const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER));
        page = Math.min(page, pages);
        const start = (page - 1) * PER, slice = list.slice(start, start + PER);
        $('#rows').innerHTML = slice.length ? slice.map(c => `
      <tr class="row ${c.id === sel ? 'sel' : ''}" data-id="${c.id}">
        <td><div class="who">${avatar(c.name, 'lg')}<div><b>${esc(c.name)}</b><small>Joined: ${fmt(c.joined)}</small></div></div></td>
        <td><span class="p1">${esc(c.email)}</span><span class="p2">${esc(c.phone)}</span></td>
        <td><span class="tg ${c.group.toLowerCase()}">${c.group}</span></td>
        <td class="c">${c.reservations}</td><td class="amt">${peso(c.spent)}</td>
        <td class="c"><span class="pill ${c.status}">${c.status === 'active' ? 'Active' : c.status === 'pending' ? 'Pending verification' : 'Inactive'}</span></td>
        <td><div class="acts">
          <button class="ab view" data-act="view" aria-label="View ${esc(c.name)}">👁</button>
          <button class="ab edit" data-act="edit" aria-label="Edit ${esc(c.name)}">✎</button>
          <button class="ab del" data-act="del" aria-label="Delete ${esc(c.name)}">🗑</button></div></td>
      </tr>`).join('') : '<tr><td colspan="7" class="empty">No customers match your filters.</td></tr>';
        $('#showing').textContent = list.length ? `Showing ${start + 1} to ${start + slice.length} of ${num(list.length)} customers` : 'Showing 0 customers';
        $('#pager').innerHTML = pagerHTML(page, pages);
    }

    function renderDetails() {
        const c = customers.find(x => x.id === sel);
        if (!c) { $('#details').innerHTML = '<h3>Customer Details</h3><p class="empty">No customer selected</p>'; $('#reservations').innerHTML = ''; return; }
        $('#details').innerHTML = `<h3>Customer Details</h3>
      <div class="dp-head">${avatar(c.name, 'xl')}<div><b>${esc(c.name)}</b><span class="tg ${c.group.toLowerCase()}">${c.group}</span>
        <small>${esc(c.email)}</small><small>${esc(c.phone)}</small></div></div>
      <p class="dp-join">Joined: ${fmt(c.joined, 'long')}</p>
      <dl class="dl bd"><div><dt>Customer ID</dt><dd>${code(c)}</dd></div><div><dt>Customer Group</dt><dd>${c.group}</dd></div>
        <div><dt>Total Reservations</dt><dd>${c.reservations}</dd></div><div><dt>Total Spent</dt><dd>${peso(c.spent)}</dd></div>
        <div><dt>Last Reservation</dt><dd>${c.lastReservation ? fmt(c.lastReservation, 'long') : 'None'}</dd></div>
        <div><dt>Status</dt><dd><span class="pill sm ${c.status}">${c.status === 'active' ? 'Active' : c.status === 'pending' ? 'Pending verification' : 'Inactive'}</span></dd></div></dl>`;
        $('#reservations').innerHTML = (c.recent || []).map(b => `<li><span class="bt"></span><div><b>${esc(b.roomName)}</b><small>${fmt(b.checkIn)} – ${fmt(b.checkOut)}</small></div><span class="pill sm ${String(b.status).replaceAll('_', '-')}">${esc(b.status.replaceAll('_', ' '))}</span></li>`).join('') || '<li class="empty">No reservations are recorded for this customer.</li>';
    }
    const renderAll = () => { renderStats(); renderTable(); renderDetails(); };

    /* filters / pager */
    const read = () => { f.q = $('#search').value.trim().toLowerCase(); f.status = $('#statusFilter').value; f.group = $('#groupFilter').value; page = 1; };
    $('#search').addEventListener('input', () => { read(); renderTable(); });
    $('#statusFilter').addEventListener('change', () => { read(); renderTable(); });
    $('#groupFilter').addEventListener('change', () => { read(); renderTable(); });
    $('#filterBtn').addEventListener('click', () => { read(); renderTable(); toast(`${num(filtered().length)} customers found`); });
    $('#pager').addEventListener('click', e => { const b = e.target.closest('.pg'); if (!b || b.disabled) return; page = +b.dataset.p; renderTable(); });

    /* row actions */
    $('#rows').addEventListener('click', e => {
        const tr = e.target.closest('tr.row'); if (!tr) return;
        const c = customers.find(x => x.id === +tr.dataset.id), btn = e.target.closest('.ab');
        if (btn && btn.dataset.act === 'edit') return openForm(c);
        if (btn && btn.dataset.act === 'del') {
            if (confirm(`Deactivate customer account "${c.name}"?`)) updateCustomer(c, { ...c, status: 'inactive' });
            return;
        }
        sel = c.id; renderTable(); renderDetails();
    });

    /* add / edit */
    function openForm(c) {
        editId = c ? c.id : null;
        $('#fTitle').textContent = c ? 'Edit Customer' : 'Add Customer';
        $('#cName').value = c ? c.name : ''; $('#cEmail').value = c ? c.email : ''; $('#cPhone').value = c ? c.phone : '';
        $('#cGroup').value = c ? c.group : 'Regular'; $('#cStatus').value = c ? (c.status === 'active' ? 'active' : 'inactive') : 'active';
        $('#createFields').hidden = Boolean(c); $('#editFields').hidden = !c;
        $('#cPassword').value = ''; $('#cConfirmPassword').value = ''; $('#cTerms').checked = false;
        document.querySelectorAll('#form .invalid').forEach(x => x.classList.remove('invalid'));
        m.open(); setTimeout(() => $('#cName').focus(), 30);
    }
    $('#addBtn').addEventListener('click', () => openForm(null));
    $('#qaEdit').addEventListener('click', e => { e.preventDefault(); const c = customers.find(x => x.id === sel); c ? openForm(c) : toast('Select a customer first'); });
    $('#qaBook').addEventListener('click', e => { e.preventDefault(); toast('Reservation history is displayed in the customer details panel'); });
    $('#fCancel').addEventListener('click', m.close);
    document.querySelectorAll('#form input, #form select').forEach(i => i.addEventListener('input', () => i.classList.remove('invalid')));
    $('#cTerms').addEventListener('change', () => $('#cTerms').classList.remove('invalid'));

    $('#form').addEventListener('submit', async e => {
        e.preventDefault();
        const name = $('#cName').value.trim(), email = $('#cEmail').value.trim(), phone = $('#cPhone').value.trim();
        const bad = [!name && '#cName', !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && '#cEmail'].filter(Boolean);
        if (!editId) {
            const password = $('#cPassword').value, confirmPassword = $('#cConfirmPassword').value;
            if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) bad.push('#cPassword');
            if (password !== confirmPassword) bad.push('#cConfirmPassword');
            if (!$('#cTerms').checked) bad.push('#cTerms');
        }
        document.querySelectorAll('#form input, #form select').forEach(i => i.classList.toggle('invalid', bad.includes('#' + i.id)));
        if (bad.length) { $(bad[0]).focus(); return toast(bad[0] === '#cTerms' ? 'Confirm that the customer agreed to the terms.' : 'Please complete the required fields correctly'); }
        const data = { name, email, phone, group: $('#cGroup').value, status: $('#cStatus').value };
        if (!editId) return createCustomer({
            fullName: name, email, phone, password: $('#cPassword').value,
            confirmPassword: $('#cConfirmPassword').value, termsAccepted: $('#cTerms').checked
        });
        await updateCustomer(customers.find(c => c.id === editId), data);
    });

    async function createCustomer(data) {
        try {
            const result = await window.UI.api('/admin/customers', { method: 'POST', body: JSON.stringify(data) });
            m.close(); await loadCustomers();
            toast(result.message || 'Customer account created. Email verification is required.');
        } catch (error) { toast(error.message); }
    }

    async function updateCustomer(customer, data) {
        try {
            await window.UI.api(`/admin/accounts/${customer.id}`, { method: 'PATCH', body: JSON.stringify({ name: data.name, email: data.email, phone: data.phone, role: 'customer', status: data.status }) });
            m.close(); await loadCustomers(); toast('Customer account updated.');
        } catch (error) { toast(error.message); }
    }
    async function loadCustomers() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const bookings = data.reservations || [];
            customers = (data.customers || []).map(customer => ({
                id: Number(customer.id), name: customer.name, joined: String(customer.joined || '').slice(0, 10), email: customer.email, phone: customer.phone,
                group: Number(customer.spent) >= 50000 ? 'VIP' : Number(customer.reservations) > 1 ? 'Regular' : 'New',
                reservations: Number(customer.reservations || 0), spent: Number(customer.spent || 0), status: customer.status,
                lastReservation: String(customer.lastReservation || '').slice(0, 10),
                recent: bookings.filter(booking => Number(booking.userId) === Number(customer.id)).slice(0, 5)
            }));
            newCount = customers.filter(customer => String(customer.joined).slice(0, 7) === new Date().toISOString().slice(0, 7)).length;
            sel = customers[0]?.id ?? null; page = 1; renderAll();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="7" class="empty">${esc(error.message)}</td></tr>`; }
    }
    loadCustomers();
    if (new URLSearchParams(window.location.search).get('add') === '1') openForm(null);
})();
