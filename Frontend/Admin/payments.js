(function () {
    const $ = s => document.querySelector(s);
    const PER_PAGE = 8;
    const peso = n => '₱ ' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    const methodLabel = key => (methods[key] || { label: key || 'Unknown' }).label;

    /* ---------- Method icons ---------- */
    const methods = {
        gcash: { label: 'GCash', icon: '<span class="mi gcash">G</span>' },
        maya: { label: 'Maya', icon: '<span class="mi maya">maya</span>' },
        visa: { label: 'Credit Card', icon: '<span class="mi visa">VISA</span>' },
        mc: { label: 'Credit Card', icon: '<span class="mi mc"><i></i><i></i></span>' },
        bank: { label: 'Bank Transfer', icon: '<span class="mi bank">🏛️</span>' },
        cash: { label: 'Cash (On-site)', icon: '<span class="mi cash">👛</span>' }
    };

    /* ---------- Summary figures (would come from your Backend) ---------- */
    const summary = { total: 0, success: 0, pending: 0, refunded: 0, methods: [] };

    /* ---------- Payments data ---------- */
    const payments = [];

    /* ---------- State ---------- */
    const f = { q: '', status: 'all', from: '', to: '' };
    let page = 1;

    function toast(msg) {
        const t = $('#toast'); t.textContent = msg; t.classList.add('show');
        clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800);
    }
    const fmtDate = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };

    /* ---------- Top bar date ---------- */
    const now = new Date();
    $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });

    /* ---------- Stats, donut, methods ---------- */
    const pct = v => summary.total ? Math.round(v / summary.total * 100) : 0;
    $('#stats').innerHTML = [
        ['👛', 'green', 'Total Payments', peso(summary.total), 'This Month'],
        ['✔', 'blue', 'Successful Payments', peso(summary.success), pct(summary.success) + '% of total'],
        ['⏳', 'purple', 'Pending Payments', peso(summary.pending), pct(summary.pending) + '% of total'],
        ['🔄', 'orange', 'Refunded Payments', peso(summary.refunded), pct(summary.refunded) + '% of total']
    ].map(c => `<div class="card stat"><div class="ico ${c[1]}">${c[0]}</div>
    <div><small class="l">${c[2]}</small><b class="num">${c[3]}</b><small class="s">${c[4]}</small></div></div>`).join('');

    const parts = [['Completed', summary.success, '#0f5a32'], ['Pending', summary.pending, '#f59e0b'], ['Refunded', summary.refunded, '#f472b6']];
    let acc = 0;
    $('#donut').style.background = 'conic-gradient(' + parts.map(p => { const a = acc; acc += p[1] / summary.total * 100; return `${p[2]} ${a}% ${acc}%`; }).join(',') + ')';
    $('#legend').innerHTML = parts.map(p => `<li><i style="background:${p[2]}"></i><b>${p[0]}</b><small>${pct(p[1])}% (${peso(p[1])})</small></li>`).join('');

    $('#methodList').innerHTML = summary.methods.map(m =>
        `<li>${m.icon}<span class="nm">${m.label}</span><span class="am">${peso(m.amount)} <small>(${m.pct}%)</small></span></li>`).join('');

    /* ---------- Filtering & table ---------- */
    function filtered() {
        return payments.filter(p =>
            (f.status === 'all' || p.status === f.status) &&
            (!f.from || p.date >= f.from) && (!f.to || p.date <= f.to) &&
            (!f.q || (p.id + ' ' + p.reservation + ' ' + p.name + ' ' + p.email + ' ' + p.ref).toLowerCase().includes(f.q)));
    }

    function pageList(total, cur) {
        if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
        if (cur <= 3) return [1, 2, 3, '…', total];
        if (cur >= total - 2) return [1, '…', total - 2, total - 1, total];
        return [1, '…', cur - 1, cur, cur + 1, '…', total];
    }

    function render() {
        const list = filtered();
        const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
        page = Math.min(page, pages);
        const start = (page - 1) * PER_PAGE;
        const slice = list.slice(start, start + PER_PAGE);

        $('#rows').innerHTML = slice.length ? slice.map(p => `
      <tr>
        <td>${p.id}</td>
        <td>${p.reservation}</td>
        <td><span class="gn">${esc(p.name)}</span><span class="ge">${esc(p.email)}</span></td>
        <td><div class="pm">${(methods[p.method] || { icon: '', label: p.method }).icon}${(methods[p.method] || { label: p.method }).label}</div></td>
        <td class="amt">${peso(p.amount)}</td>
        <td><div class="dt">${fmtDate(p.date)}<small>${p.time}</small></div></td>
        <td class="c"><span class="pill ${p.status}">${cap(p.status)}</span></td>
        <td class="ref">${esc(p.ref)}</td>
        <td><div class="acts">
          <button class="ab" data-act="view" data-id="${p.id}" aria-label="View ${p.id}">👁</button>
          ${p.status === 'pending' ? `<button class="ab" data-act="verify" data-id="${p.id}" aria-label="Review payment ${p.id}">✓</button>` : ''}
          ${p.status === 'refunded' ? `<button class="ab refund" data-act="refund" data-id="${p.id}" aria-label="Refund details ${p.id}">⟳</button>` : ''}
        </div></td>
      </tr>`).join('') : '<tr><td colspan="9" class="empty">No payments match your filters.</td></tr>';

        $('#showing').textContent = list.length ? `Showing ${start + 1} to ${start + slice.length} of ${list.length} payments` : 'Showing 0 payments';

        $('#pager').innerHTML =
            `<button class="pg" data-p="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous">‹</button>` +
            pageList(pages, page).map(p => p === '…' ? '<span class="dots">…</span>' : `<button class="pg ${p === page ? 'on' : ''}" data-p="${p}">${p}</button>`).join('') +
            `<button class="pg" data-p="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next">›</button>`;
    }

    /* ---------- Filter controls ---------- */
    function readFilters() {
        f.q = $('#search').value.trim().toLowerCase();
        f.status = $('#statusFilter').value;
        f.from = $('#from').value; f.to = $('#to').value;
        page = 1;
    }
    $('#search').addEventListener('input', () => { readFilters(); render(); });
    $('#statusFilter').addEventListener('change', () => { readFilters(); render(); });
    $('#filterBtn').addEventListener('click', () => {
        if ($('#from').value && $('#to').value && $('#from').value > $('#to').value) return toast('"From" date must be before "To" date');
        readFilters(); render();
        const n = filtered().length; toast(`${n} payment${n === 1 ? '' : 's'} found`);
    });
    $('#pager').addEventListener('click', e => {
        const b = e.target.closest('.pg'); if (!b || b.disabled) return;
        page = +b.dataset.p; render();
    });

    /* ---------- Row actions & details modal ---------- */
    const modal = $('#modal');
    $('#rows').addEventListener('click', e => {
        const b = e.target.closest('.ab'); if (!b) return;
        const p = payments.find(x => x.id === b.dataset.id); if (!p) return;
        if (b.dataset.act === 'verify') return window.location.href = `payments-verify.html?id=${encodeURIComponent(p.dbReference)}&source=${encodeURIComponent(p.source)}`;
        if (b.dataset.act === 'refund') return toast('Refund processing is not configured for this payment integration.');
        $('#mTitle').textContent = 'Payment ' + p.id;
        $('#mBody').innerHTML = [
            ['Reservation ID', p.reservation], ['Guest', p.name], ['Email', p.email], ['Method', methodLabel(p.method)],
            ['Amount', peso(p.amount)], ['Paid Date', fmtDate(p.date) + ', ' + p.time], ['Status', cap(p.status)], ['Reference No.', p.ref]
        ].map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('');
        modal.hidden = false;
    });
    const closeModal = () => { modal.hidden = true; };
    $('#mClose').addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

    /* ---------- Export (CSV of the filtered list) ---------- */
    $('#export').addEventListener('click', () => {
        const list = filtered();
        if (!list.length) return toast('Nothing to export');
        const header = ['Payment ID', 'Reservation ID', 'Guest Name', 'Email', 'Payment Method', 'Amount', 'Paid Date', 'Status', 'Reference No.'];
        const csv = [header].concat(list.map(p => [p.id, p.reservation, p.name, p.email, methodLabel(p.method), p.amount.toFixed(2), p.date + ' ' + p.time, cap(p.status), p.ref]))
            .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = 'payments.csv'; a.click(); URL.revokeObjectURL(a.href);
        toast(`Exported ${list.length} payment${list.length === 1 ? '' : 's'}`);
    });

    render();
    async function loadPayments() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const raw = data.payments || [];
            const methodKey = value => ({ bank_transfer: 'bank', credit_card: 'visa', debit_card: 'visa', mastercard: 'mc', onsite_cash: 'cash' })[String(value || '').toLowerCase()] || String(value || 'cash').toLowerCase();
            payments.splice(0, payments.length, ...raw.map(item => {
                const dateValue = String(item.date || '').slice(0, 10);
                const date = /^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? dateValue : '';
                const d = item.date ? new Date(item.date) : null;
                return { id: `${item.source === 'walk-in' ? 'WALKIN-' : 'PAY-'}${item.id}`, dbReference: item.reference, reservation: item.reservationReference || '', name: item.guestName || 'Guest', email: item.email || '', method: methodKey(item.paymentMethod), amount: Number(item.amount || 0), date, time: d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '', status: ({ verified: 'completed', pending: 'pending', rejected: 'rejected', refunded: 'refunded' })[item.status] || item.status, ref: item.referenceNumber || '', source: item.source };
            }));
            summary.total = payments.reduce((sum, row) => sum + row.amount, 0);
            summary.success = payments.filter(row => row.status === 'completed').reduce((sum, row) => sum + row.amount, 0);
            summary.pending = payments.filter(row => row.status === 'pending').reduce((sum, row) => sum + row.amount, 0);
            summary.refunded = payments.filter(row => row.status === 'refunded').reduce((sum, row) => sum + row.amount, 0);
            const methodTotals = new Map();
            for (const row of payments) methodTotals.set(row.method, (methodTotals.get(row.method) || 0) + row.amount);
            summary.methods = [...methodTotals].map(([key, amount]) => ({ icon: (methods[key] || { icon: '' }).icon, label: (methods[key] || { label: key }).label, amount, pct: summary.total ? amount / summary.total * 100 : 0 }));
            $('#stats').innerHTML = [
                ['👛', 'green', 'Total Payments', peso(summary.total), 'All recorded transactions'],
                ['✔', 'blue', 'Successful Payments', peso(summary.success), `${pct(summary.success)}% of total`],
                ['⏳', 'purple', 'Pending Payments', peso(summary.pending), `${pct(summary.pending)}% of total`],
                ['🔄', 'orange', 'Refunded Payments', peso(summary.refunded), `${pct(summary.refunded)}% of total`]
            ].map(c => `<div class="card stat"><div class="ico ${c[1]}">${c[0]}</div><div><small class="l">${c[2]}</small><b class="num">${c[3]}</b><small class="s">${c[4]}</small></div></div>`).join('');
            const parts = [['Completed', summary.success, '#0f5a32'], ['Pending', summary.pending, '#f59e0b'], ['Refunded', summary.refunded, '#f472b6']];
            let acc = 0;
            $('#donut').style.background = summary.total ? 'conic-gradient(' + parts.map(p => { const start = acc; acc += p[1] / summary.total * 100; return `${p[2]} ${start}% ${acc}%`; }).join(',') + ')' : '#e5e7eb';
            $('#legend').innerHTML = parts.map(p => `<li><i style="background:${p[2]}"></i><b>${p[0]}</b><small>${pct(p[1])}% (${peso(p[1])})</small></li>`).join('');
            $('#methodList').innerHTML = summary.methods.map(m => `<li>${m.icon}<span class="nm">${esc(m.label)}</span><span class="am">${peso(m.amount)} <small>(${m.pct.toFixed(1)}%)</small></span></li>`).join('') || '<li>No payment methods recorded.</li>';
            $('#from').value = ''; $('#to').value = ''; f.from = ''; f.to = '';
            render();
        } catch (error) {
            $('#rows').innerHTML = `<tr><td colspan="9" class="empty">${esc(error.message)}</td></tr>`;
            $('#stats').innerHTML = '';
        }
    }
    loadPayments();
})();
