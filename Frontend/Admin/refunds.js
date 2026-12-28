(function () {
    const { $, peso, esc, cap, pad, toast, fmtDate, methods, pagerHTML, download } = PAY;
    const PER_PAGE = 8;
    const methodInfo = key => methods[key] || { label: key || 'Unknown', icon: '' };

    /* ---------- Data (would come from your Backend) ---------- */
    const summary = { completed: 0, pending: 0, rejected: 0 };
    const refunds = [];

    const f = { q: '', status: 'all', from: '', to: '' };
    let page = 1, current = null;

    /* ---------- Stats & side cards ---------- */
    const total = () => summary.completed + summary.pending + summary.rejected;
    const pct = v => total() ? Math.round(v / total() * 100) : 0;

    function renderStats() {
        $('#stats').innerHTML = [
            ['🔄', 'green', 'Total Refunds', total(), 'This Month'],
            ['✔', 'blue', 'Completed Refunds', summary.completed, pct(summary.completed) + '% of total'],
            ['⏳', 'orange', 'Pending Refunds', summary.pending, pct(summary.pending) + '% of total'],
            ['✖', 'red', 'Rejected Refunds', summary.rejected, pct(summary.rejected) + '% of total']
        ].map(c => `<div class="card stat"><div class="ico ${c[1]}">${c[0]}</div>
      <div><small class="l">${c[2]}</small><b class="num">${peso(c[3])}</b><small class="s">${c[4]}</small></div></div>`).join('');

        const parts = [['Completed', summary.completed, '#0f5a32'], ['Pending', summary.pending, '#f59e0b'], ['Rejected', summary.rejected, '#f25c5c']];
        let acc = 0;
        $('#donut').style.background = total() ? 'conic-gradient(' + parts.map(p => { const a = acc; acc += p[1] / total() * 100; return `${p[2]} ${a}% ${acc}%`; }).join(',') + ')' : '#e5e8ed';
        $('#legend').innerHTML = parts.map(p => `<li><i style="background:${p[2]}"></i><b>${p[0]}</b><small>${peso(p[1])} (${pct(p[1])}%)</small></li>`).join('');
    }

    const reasonTotal = reasons.reduce((s, r) => s + r[2], 0);
    $('#reasonList').innerHTML = reasons.map(r =>
        `<li><span class="ri">${r[1]}</span><span class="nm">${r[0]}</span><span class="am">${r[2]} <small>(${(r[2] / reasonTotal * 100).toFixed(1)}%)</small></span></li>`).join('');

    /* ---------- Table ---------- */
    function filtered() {
        return refunds.filter(r =>
            (f.status === 'all' || r.status === f.status) &&
            (!f.from || r.date >= f.from) && (!f.to || r.date <= f.to) &&
            (!f.q || (r.id + ' ' + r.reservation + ' ' + r.name + ' ' + r.email).toLowerCase().includes(f.q)));
    }

    function renderTable() {
        const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
        page = Math.min(page, pages);
        const start = (page - 1) * PER_PAGE, slice = list.slice(start, start + PER_PAGE);

        $('#rows').innerHTML = slice.length ? slice.map(r => `
      <tr>
        <td>${r.id}</td><td>${r.reservation}</td>
        <td><span class="gn">${esc(r.name)}</span><span class="ge">${esc(r.email)}</span></td>
        <td class="amt">${peso(r.amount)}</td>
        <td><div class="pm">${methodInfo(r.method).icon}${methodInfo(r.method).label}</div></td>
        <td class="c"><span class="pill ${r.status}">${cap(r.status)}</span></td>
        <td><div class="dt">${fmtDate(r.date)}<small>${r.time}</small></div></td>
        <td class="reason">${esc(r.reason)}</td>
        <td><div class="acts">
          <button class="ab" data-id="${r.id}" aria-label="View ${r.id}">👁</button>
          ${r.status === 'pending' ? `<button class="ab" data-id="${r.id}" style="color:var(--blue)" aria-label="Process ${r.id}">✎</button>` : ''}
        </div></td>
      </tr>`).join('') : '<tr><td colspan="9" class="empty">No refunds match your filters.</td></tr>';

        $('#showing').textContent = list.length ? `Showing ${start + 1} to ${start + slice.length} of ${list.length} refunds` : 'Showing 0 refunds';
        $('#pager').innerHTML = pagerHTML(page, pages);
    }

    const renderAll = () => { renderStats(); renderTable(); };

    /* ---------- Filters ---------- */
    function read() {
        f.q = $('#search').value.trim().toLowerCase(); f.status = $('#statusFilter').value;
        f.from = $('#from').value; f.to = $('#to').value; page = 1;
    }
    $('#search').addEventListener('input', () => { read(); renderTable(); });
    $('#statusFilter').addEventListener('change', () => { read(); renderTable(); });
    $('#filterBtn').addEventListener('click', () => {
        if ($('#from').value && $('#to').value && $('#from').value > $('#to').value) return toast('"From" date must be before "To" date');
        read(); renderTable(); const n = filtered().length; toast(`${n} refund${n === 1 ? '' : 's'} found`);
    });
    $('#pager').addEventListener('click', e => { const b = e.target.closest('.pg'); if (!b || b.disabled) return; page = +b.dataset.p; renderTable(); });

    /* ---------- Details / process modal ---------- */
    const modal = $('#modal');
    const closeModal = () => { modal.hidden = true; };

    $('#rows').addEventListener('click', e => {
        const b = e.target.closest('.ab'); if (!b) return;
        current = refunds.find(r => r.id === b.dataset.id); if (!current) return;
        $('#mTitle').textContent = 'Refund ' + current.id;
        $('#mBody').innerHTML = [
            ['Reservation ID', current.reservation], ['Guest', current.name], ['Email', current.email], ['Refund Amount', peso(current.amount)],
            ['Refund Method', methodInfo(current.method).label], ['Status', cap(current.status)],
            ['Refund Date', fmtDate(current.date) + ', ' + current.time], ['Reason', current.reason]
        ].map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('');
        $('#mBtns').innerHTML = `<button class="btn ghost" data-do="close">Close</button>` +
            (current.status === 'pending' ? `<button class="btn danger" data-do="rejected">Reject</button><button class="btn solid" data-do="completed">Approve</button>` : '');
        modal.hidden = false;
    });

    $('#mBtns').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const d = b.dataset.do;
        if (d === 'close') return closeModal();
        toast('Refund approval requires a configured payment-provider refund flow.');
    });
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

    /* ---------- Export & quick actions ---------- */
    function exportCsv() {
        const list = filtered();
        if (!list.length) return toast('Nothing to export');
        download('refunds.csv', [['Refund ID', 'Reservation ID', 'Guest Name', 'Email', 'Amount', 'Method', 'Status', 'Date', 'Reason']]
            .concat(list.map(r => [r.id, r.reservation, r.name, r.email, r.amount.toFixed(2), methodInfo(r.method).label, cap(r.status), r.date + ' ' + r.time, r.reason])));
        toast(`Exported ${list.length} refund${list.length === 1 ? '' : 's'}`);
    }
    $('#export').addEventListener('click', exportCsv);
    $('#qaReport').addEventListener('click', e => { e.preventDefault(); exportCsv(); });
    $('#qaPolicy').addEventListener('click', e => { e.preventDefault(); toast('Refund policy page coming soon'); });
    $('#qaProcess').addEventListener('click', e => {
        e.preventDefault(); $('#statusFilter').value = 'pending'; read(); renderTable(); toast('Showing pending refunds – click ✎ to approve or reject');
    });

    async function loadRefunds() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const rows = (data.payments || []).filter(payment => payment.status === 'refunded');
            refunds.splice(0, refunds.length, ...rows.map(payment => {
                const timestamp = new Date(payment.date);
                const method = ({ bank_transfer: 'bank', credit_card: 'visa', debit_card: 'visa', card: 'mc', onsite_cash: 'cash' })[String(payment.paymentMethod || '').toLowerCase()] || String(payment.paymentMethod || 'other').toLowerCase();
                return { id: payment.reference || `${payment.source}-${payment.id}`, reservation: payment.reservationReference || '', name: payment.guestName || 'Guest', email: payment.email || '', method, amount: Number(payment.amount || 0), status: 'completed', date: Number.isNaN(timestamp.getTime()) ? '' : timestamp.toISOString().slice(0, 10), time: Number.isNaN(timestamp.getTime()) ? '' : timestamp.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), reason: 'Reason was not stored with this payment record.', source: payment.source };
            }));
            summary.completed = refunds.reduce((sum, item) => sum + item.amount, 0); summary.pending = 0; summary.rejected = 0;
            $('#reasonList').innerHTML = refunds.length ? `<li><span class="ri">ℹ</span><span class="nm">Reason not recorded</span><span class="am">${refunds.length}</span></li>` : '<li>No refunded payments are recorded.</li>';
            renderAll();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="9" class="empty">${esc(error.message)}</td></tr>`; }
    }
    loadRefunds();
})();
