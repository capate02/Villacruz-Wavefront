(function () {
    const { $, esc, num, toast, fmt, pagerHTML, statHTML, download, modal } = UI;
    const PER = 8;

    let groups = [];
    let editId = null, page = 1, customersCount = 0;
    const f = { q: '', status: 'all' };
    const m = modal($('#modal'));

    function renderStats() {
        const act = groups.filter(g => g.status === 'active').length, t = groups.length, p = v => (t ? v / t * 100 : 0).toFixed(1) + '% of total';
        $('#stats').innerHTML = statHTML([
            ['👥', 'green', 'Total Groups', t, 'All time'],
            ['👤', 'blue', 'Active Groups', act, `<span style="color:var(--green)">${p(act)}</span>`],
            ['⏸', 'orange', 'Inactive Groups', t - act, `<span style="color:#d97706">${p(t - act)}</span>`],
            ['👥', 'purple', 'Customer Accounts', num(customersCount), 'From the account database']
        ]);
    }

    const filtered = () => groups.filter(g => (f.status === 'all' || g.status === f.status) && (!f.q || (g.name + ' ' + g.desc).toLowerCase().includes(f.q)));

    function renderTable() {
        const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER));
        page = Math.min(page, pages);
        const start = (page - 1) * PER, slice = list.slice(start, start + PER);
        $('#rows').innerHTML = slice.length ? slice.map(g => `
      <tr><td><div class="gn"><div class="ico ${g.c}">${g.icon}</div>${esc(g.name)}</div></td>
        <td class="desc">${esc(g.desc)}</td><td class="c"><b>${g.members || '-'}</b></td><td>${esc(g.benefit)}</td>
        <td class="c"><span class="pill ${g.status}">${g.status === 'active' ? 'Active' : 'Inactive'}</span></td><td>${fmt(g.date, 'pad')}</td>
        <td><span class="computed">Calculated</span></td></tr>`).join('')
            : '<tr><td colspan="7" class="empty">No groups match your search.</td></tr>';
        $('#showing').textContent = list.length ? `Showing ${start + 1} to ${start + slice.length} of ${list.length} groups` : 'Showing 0 groups';
        $('#pager').innerHTML = pagerHTML(page, pages);
    }

    function renderSummary() {
        const sum = groups.reduce((s, g) => s + g.members, 0);
        let acc = 0;
        $('#donut').style.background = sum ? 'conic-gradient(' + groups.filter(g => g.members).map(g => { const a = acc; acc += g.members / sum * 100; return `${g.dot} ${a}% ${acc}%`; }).join(',') + ')' : '#e5e8ed';
        $('#legend').innerHTML = groups.map(g => `<li><i style="background:${g.dot}"></i><span>${esc(g.name)}</span><b>${g.members ? `${g.members} (${(g.members / Math.max(1, customersCount) * 100).toFixed(1)}%)` : '- (0%)'}</b></li>`).join('');
    }
    const renderAll = () => { renderStats(); renderTable(); renderSummary(); };

    /* filters */
    $('#search').addEventListener('input', e => { f.q = e.target.value.trim().toLowerCase(); page = 1; renderTable(); });
    $('#statusFilter').addEventListener('change', e => { f.status = e.target.value; page = 1; renderTable(); });
    $('#filterBtn').addEventListener('click', () => { page = 1; renderTable(); toast(`${filtered().length} group(s) found`); });
    $('#pager').addEventListener('click', e => { const b = e.target.closest('.pg'); if (!b || b.disabled) return; page = +b.dataset.p; renderTable(); });

    /* row actions */
    $('#rows').addEventListener('click', e => {
        const b = e.target.closest('.ab'); if (!b) return;
        const g = groups.find(x => x.id === +b.dataset.id);
        if (b.dataset.act === 'edit') return openForm(g);
        if (g.members > 0) return toast(`Can't delete "${g.name}" – it still has ${g.members} member(s)`);
        if (confirm(`Delete group "${g.name}"?`)) { groups = groups.filter(x => x.id !== g.id); renderAll(); toast('Group deleted'); }   // TODO: DELETE
    });

    /* add / edit */
    function openForm(g) {
        editId = g ? g.id : null;
        $('#fTitle').textContent = g ? 'Edit Group' : 'Add Group';
        $('#gName').value = g ? g.name : ''; $('#gDesc').value = g ? g.desc : ''; $('#gBen').value = g ? g.benefit : ''; $('#gStatus').value = g ? g.status : 'active';
        $('#gName').classList.remove('invalid'); m.open(); setTimeout(() => $('#gName').focus(), 30);
    }
    $('#addBtn').addEventListener('click', () => toast('Groups are calculated from live customer and reservation records.'));
    $('#qaAdd').addEventListener('click', e => { e.preventDefault(); toast('Groups are calculated from live customer and reservation records.'); });
    $('#qaBenefits').addEventListener('click', e => { e.preventDefault(); toast('Click ✎ on a group to edit its discount / benefits'); });
    $('#fCancel').addEventListener('click', m.close);
    $('#gName').addEventListener('input', e => e.target.classList.remove('invalid'));

    $('#form').addEventListener('submit', e => {
        e.preventDefault();
        const name = $('#gName').value.trim(), dup = groups.some(g => g.name.toLowerCase() === name.toLowerCase() && g.id !== editId);
        if (!name || dup) { $('#gName').classList.add('invalid'); $('#gName').focus(); return toast(dup ? 'A group with that name already exists' : 'Group name is required'); }
        const data = { name, desc: $('#gDesc').value.trim() || 'No description.', benefit: $('#gBen').value.trim() || 'No benefits', status: $('#gStatus').value };
        if (editId) { Object.assign(groups.find(g => g.id === editId), data); toast('Group updated'); }                  // TODO: PUT
        else return toast('Customer groups are calculated from live reservation history.');
        m.close(); renderAll();
    });

    $('#qaReport').addEventListener('click', e => {
        e.preventDefault();
        download('customer-groups.csv', [['Group', 'Description', 'Members', 'Benefits', 'Status', 'Date Created']].concat(groups.map(g => [g.name, g.desc, g.members, g.benefit, g.status, g.date])));
        toast('Group report downloaded');
    });

    async function loadGroups() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const customers = data.customers || [];
            customersCount = customers.length;
            const buckets = [
                ['Loyal Customers', '👑', 'green', '#0f5a32', customers.filter(customer => Number(customer.spent) >= 50000), 'At least ₱50,000 in recorded reservation payments.'],
                ['Returning Customers', '⭐', 'blue', '#3b82f6', customers.filter(customer => Number(customer.reservations) > 1 && Number(customer.spent) < 50000), 'More than one recorded reservation.'],
                ['One-time Customers', '👤', 'purple', '#a855f7', customers.filter(customer => Number(customer.reservations) === 1), 'One recorded reservation.'],
                ['No Reservations Yet', '🆕', 'orange', '#f59e0b', customers.filter(customer => Number(customer.reservations) === 0), 'Customer account with no reservation yet.']
            ];
            const today = new Date().toISOString().slice(0, 10);
            groups = buckets.map((bucket, index) => ({ id: index + 1, name: bucket[0], icon: bucket[1], c: bucket[2], dot: bucket[3], members: bucket[4].length, status: 'active', date: today, desc: bucket[5], benefit: 'Automatically calculated from live records' }));
            renderAll();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="7" class="empty">${esc(error.message)}</td></tr>`; }
    }
    loadGroups();
})();
