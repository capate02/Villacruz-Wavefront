(function () {
    const { $, esc, pad, num, toast, avatar, pagerHTML, statHTML, download, modal } = UI;
    const PER = 10;
    const TODAY = new Date();

    const users = [['System', 'Live resort activity']];
    const mods = ['Authentication', 'Reservations', 'Payments', 'Rooms & Cottages', 'Customers', 'Staff Accounts'];
    const acts = ['LOGIN', 'CREATE', 'UPDATE', 'DELETE'];
    const icon = { LOGIN: '⇥', CREATE: '＋', UPDATE: '✎', DELETE: '🗑' };

    const logs = [];

    $('#userF').innerHTML = '<option value="all">All Users</option>' + users.map((u, i) => `<option value="${i}">${u[0]}</option>`).join('');
    $('#actF').innerHTML = '<option value="all">All Actions</option>' + acts.map(a => `<option>${a}</option>`).join('');
    $('#modF').innerHTML = '<option value="all">All Modules</option>' + mods.map(x => `<option>${x}</option>`).join('');

    const f = { range: 'week', user: 'all', action: 'all', module: 'all', q: '' };
    const sort = { k: 'ts', dir: -1 };
    let page = 1;
    const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const dFmt = d => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const tFmt = d => d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    function inRange(l) {
        const d = day(l.ts), end = day(TODAY);
        return f.range === 'all' || (f.range === 'today' && d === end) || (f.range === 'week' && d >= end - 7 * 864e5 && d <= end) || (f.range === 'month' && d >= end - 30 * 864e5 && d <= end);
    }
    function filtered() {
        const list = logs.filter(l => inRange(l) && (f.user === 'all' || l.u === +f.user) && (f.action === 'all' || l.action === f.action) &&
            (f.module === 'all' || l.module === f.module) && (!f.q || (l.desc + ' ' + users[l.u][0] + ' ' + l.module + ' ' + l.ip + ' ' + l.action).toLowerCase().includes(f.q)));
        const key = { ts: l => l.ts.getTime(), user: l => users[l.u][0], action: l => l.action, module: l => l.module }[sort.k];
        return list.sort((a, b) => (key(a) > key(b) ? 1 : key(a) < key(b) ? -1 : 0) * sort.dir);
    }

    function render() {
        const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER));
        page = Math.min(page, pages);
        const start = (page - 1) * PER, slice = list.slice(start, start + PER);
        $('#rows').innerHTML = slice.length ? slice.map((l, i) => `
      <tr><td class="c">${start + i + 1}</td>
        <td><div class="dt"><b>${dFmt(l.ts)}</b><small>${tFmt(l.ts)}</small></div></td>
        <td><div class="who">${avatar(users[l.u][0])}<div><b>${users[l.u][0]}</b><small>${users[l.u][1]}</small></div></div></td>
        <td><span class="tg act ${l.action.toLowerCase()}">${icon[l.action]} ${l.action}</span></td>
        <td>${l.module}</td><td class="desc">${esc(l.desc)}</td><td>${l.ip}</td>
        <td class="c"><button class="vbtn" data-i="${logs.indexOf(l)}">👁 View</button></td></tr>`).join('')
            : '<tr><td colspan="8" class="empty">No logs match your filters.</td></tr>';
        $('#showing').textContent = list.length ? `Showing ${start + 1} to ${start + slice.length} of ${num(list.length)} logs` : 'Showing 0 logs';
        $('#pager').innerHTML = pagerHTML(page, pages, true);
        document.querySelectorAll('th.sort').forEach(th => {
            th.classList.toggle('on', th.dataset.k === sort.k);
            th.querySelector('i').textContent = th.dataset.k === sort.k ? (sort.dir === 1 ? '↑' : '↓') : '⇅';
        });
    }

    /* filters, sorting, pager */
    const read = () => { f.range = $('#range').value; f.user = $('#userF').value; f.action = $('#actF').value; f.module = $('#modF').value; f.q = $('#search').value.trim().toLowerCase(); page = 1; };
    ['range', 'userF', 'actF', 'modF'].forEach(id => $('#' + id).addEventListener('change', () => { read(); render(); }));
    $('#search').addEventListener('input', () => { read(); render(); });
    $('#filterBtn').addEventListener('click', () => { read(); render(); toast(`${num(filtered().length)} logs found`); });
    $('#pager').addEventListener('click', e => { const b = e.target.closest('.pg'); if (!b || b.disabled) return; page = +b.dataset.p; render(); });
    document.querySelector('thead').addEventListener('click', e => {
        const th = e.target.closest('th.sort'); if (!th) return;
        sort.dir = sort.k === th.dataset.k ? -sort.dir : (th.dataset.k === 'ts' ? -1 : 1); sort.k = th.dataset.k; page = 1; render();
    });

    /* view & export */
    const m = modal($('#modal'));
    $('#rows').addEventListener('click', e => {
        const b = e.target.closest('.vbtn'); if (!b) return;
        const l = logs[+b.dataset.i];
        $('#mBody').innerHTML = [['Date & Time', dFmt(l.ts) + ' ' + tFmt(l.ts)], ['User', users[l.u][0]], ['Role', users[l.u][1]], ['Action', l.action], ['Module', l.module], ['Description', l.desc], ['IP Address', l.ip]]
            .map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('');
        m.open();
    });
    $('#mClose').addEventListener('click', m.close);
    $('#export').addEventListener('click', () => {
        const list = filtered(); if (!list.length) return toast('Nothing to export');
        download('audit-logs.csv', [['Date & Time', 'User', 'Role', 'Action', 'Module', 'Description', 'IP Address']]
            .concat(list.map(l => [dFmt(l.ts) + ' ' + tFmt(l.ts), users[l.u][0], users[l.u][1], l.action, l.module, l.desc, l.ip])));
        toast(`Exported ${num(list.length)} logs`);
    });

    async function loadAudit() {
        try {
            const data = await window.UI.api('/admin/audit-logs');
            const rows = data.logs || [];
            const actors = [...new Map(rows.map(item => [`${item.userName}:${item.userRole}`, [item.userName, item.userRole]])).values()];
            users.splice(0, users.length, ...actors);
            const actorIndex = new Map(users.map((actor, index) => [`${actor[0]}:${actor[1]}`, index]));
            logs.splice(0, logs.length, ...rows.map(item => ({
                ts: new Date(item.at), u: actorIndex.get(`${item.userName}:${item.userRole}`) ?? 0,
                action: String(item.action || 'UPDATE').toUpperCase(), module: item.module || 'System',
                desc: item.description || '', ip: item.ip || '—'
            })).filter(item => !Number.isNaN(item.ts.getTime())));
            $('#userF').innerHTML = '<option value="all">All Users</option>' + users.map((actor, index) => `<option value="${index}">${esc(actor[0])}</option>`).join('');
            $('#modF').innerHTML = '<option value="all">All Modules</option>' + [...new Set(logs.map(item => item.module))].map(module => `<option>${esc(module)}</option>`).join('');
            const todayLogs = logs.filter(item => day(item.ts) === day(TODAY)).length;
            const todayLogins = logs.filter(item => day(item.ts) === day(TODAY) && item.action === 'LOGIN').length;
            const accountChanges = logs.filter(item => item.module === 'Accounts').length;
            $('#stats').innerHTML = statHTML([
                ['📄', 'green', 'Audit Records', num(logs.length), 'Persisted administrator and staff actions'],
                ['🗓', 'blue', "Today's Activity", num(todayLogs), TODAY.toLocaleDateString('en-US')],
                ['👤', 'purple', 'User Logins', num(todayLogins), 'Successful staff and admin logins'],
                ['🛡️', 'orange', 'Account Changes', num(accountChanges), 'Recorded account updates']
            ]);
            render();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="8" class="empty">${esc(error.message)}</td></tr>`; }
    }
    loadAudit();
})();
