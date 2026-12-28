(function () {
    const { $, esc, peso, num, toast, pagerHTML, statHTML, download, modal } = UI;
    let reports = [];
    let page = 1;
    let activeReport = null;
    const perPage = 10;
    const money = value => peso(Number(value || 0));
    const resortName = code => code === 'wavefront' ? 'Wavefront Beach Resort' : code === 'villa_cruz' ? "Villa Cruz Nature's Resort" : 'Both resorts';
    const shortDate = value => value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

    async function api(path, options = {}) {
        const token = localStorage.getItem('wf_token') || '';
        let account = null;
        try { account = JSON.parse(localStorage.getItem('wf_user') || 'null'); } catch { }
        if (!token || account?.role !== 'admin') {
            window.location.replace('../login.html');
            throw new Error('Please log in with an administrator account.');
        }
        const response = await fetch(`${window.WavefrontApi.base}${path}`, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || 'The report request could not be completed.');
        return data;
    }
    function filtered() {
        const q = $('#searchReports').value.trim().toLowerCase(), status = $('#statusFilter').value;
        return reports.filter(item => {
            const matchesStatus = status === 'all' || item.status === status;
            const text = [item.report_type, item.submitted_by_name, resortName(item.resort_code)].join(' ').toLowerCase();
            return matchesStatus && (!q || text.includes(q));
        });
    }
    function renderStats() {
        const pending = reports.filter(item => item.status === 'pending').length;
        const approved = reports.filter(item => item.status === 'approved').length;
        const returned = reports.filter(item => item.status === 'returned').length;
        $('#stats').innerHTML = statHTML([
            ['📨', 'blue', 'Submitted Reports', num(reports.length), 'From staff accounts'],
            ['⏳', 'orange', 'Pending Review', num(pending), 'Awaiting admin action'],
            ['✅', 'green', 'Approved', num(approved), 'Approved submissions'],
            ['↩️', 'purple', 'Returned to Staff', num(returned), 'Needs staff follow-up']
        ]);
    }
    function renderTable() {
        const items = filtered(), pages = Math.max(1, Math.ceil(items.length / perPage));
        page = Math.min(page, pages);
        const start = (page - 1) * perPage, current = items.slice(start, start + perPage);
        $('#rows').innerHTML = current.length ? current.map(item => `<tr>
            <td><b>${esc(item.report_type)}</b><small class="block-muted">#${item.report_id}</small></td>
            <td>${esc(item.date_from)} – ${esc(item.date_to)}</td><td>${esc(resortName(item.resort_code))}</td>
            <td>${esc(item.submitted_by_name || 'Staff account')}</td><td>${esc(new Date(item.submitted_at).toLocaleString())}</td>
            <td>${money(item.snapshot?.summary?.revenue)}</td><td><span class="report-status ${esc(item.status)}">${esc(item.status)}</span></td>
            <td><button type="button" class="btn ghost review-report" data-id="${item.report_id}">View / Review</button></td></tr>`).join('')
            : '<tr><td colspan="8" class="empty">No staff reports match these filters.</td></tr>';
        $('#showing').textContent = items.length ? `Showing ${start + 1} to ${start + current.length} of ${num(items.length)} reports` : 'Showing 0 reports';
        $('#pager').innerHTML = pagerHTML(page, pages);
    }
    async function refresh() {
        $('#refreshReports').disabled = true;
        try {
            reports = (await api('/admin/reports/submissions')).reports || [];
            renderStats(); renderTable();
        } catch (error) { toast(error.message); }
        finally { $('#refreshReports').disabled = false; }
    }
    const dialog = modal($('#modal'));
    function detailHTML(item) {
        const data = item.snapshot || {}, s = data.summary || {};
        const sourceRows = (data.revenueSources || []).map(source => `<li>${esc(source.name)} <b>${money(source.value)}</b></li>`).join('') || '<li>No revenue-source data.</li>';
        const unitRows = (data.topUnits || []).map(unit => `<li>${esc(unit.name)} · ${esc(unit.type)} · ${num(unit.nights)} nights <b>${money(unit.revenue)}</b></li>`).join('') || '<li>No room bookings in this period.</li>';
        const paymentRows = (data.recentTransactions || []).map(tx => `<li>${esc(tx.reference || 'Payment')} · ${esc(tx.guest_name || 'Guest')} · ${esc(tx.status)} <b>${money(tx.amount)}</b></li>`).join('') || '<li>No recent payment rows.</li>';
        return `<div class="snapshot-metrics"><div><small>Reservations</small><b>${num(s.reservations || 0)}</b></div><div><small>Guests</small><b>${num(s.guests || 0)}</b></div><div><small>Room nights</small><b>${num(s.roomNights || 0)}</b></div><div><small>Verified revenue</small><b>${money(s.revenue)}</b></div></div>
            <div class="snapshot-lists"><section><h4>Revenue sources</h4><ul>${sourceRows}</ul></section><section><h4>Top rooms &amp; cottages</h4><ul>${unitRows}</ul></section><section><h4>Recent payments</h4><ul>${paymentRows}</ul></section></div>`;
    }
    function openReport(item) {
        activeReport = item;
        $('#mTitle').textContent = `${item.report_type} · #${item.report_id}`;
        $('#mMeta').textContent = `${item.date_from} – ${item.date_to} · ${resortName(item.resort_code)} · Submitted by ${item.submitted_by_name || 'Staff'} on ${new Date(item.submitted_at).toLocaleString()} · Current status: ${item.status}`;
        $('#mSummary').innerHTML = detailHTML(item);
        $('#reviewNote').value = item.review_note || '';
        dialog.open();
    }
    function exportReport(item) {
        const data = item.snapshot || {}, s = data.summary || {};
        const rows = [['Report', item.report_type], ['Submitted by', item.submitted_by_name || 'Staff'], ['Period', `${item.date_from} – ${item.date_to}`], ['Resort', resortName(item.resort_code)], ['Status', item.status], [], ['Metric', 'Value'], ['Reservations', s.reservations || 0], ['Online reservations', s.onlineReservations || 0], ['Walk-ins', s.walkIns || 0], ['Guests', s.guests || 0], ['Room nights', s.roomNights || 0], ['Verified revenue', s.revenue || 0], ['Average revenue per night', s.averageRevenuePerNight || 0], [], ['Revenue source', 'Amount'], ...(data.revenueSources || []).map(x => [x.name, x.value]), [], ['Room / Cottage', 'Type', 'Nights', 'Booked revenue'], ...(data.topUnits || []).map(x => [x.name, x.type, x.nights, x.revenue])];
        download(`staff-report-${item.report_id}.csv`, rows);
    }
    $('#rows').addEventListener('click', event => {
        const button = event.target.closest('.review-report'); if (!button) return;
        const item = reports.find(report => report.report_id === Number(button.dataset.id)); if (item) openReport(item);
    });
    $('#mClose').addEventListener('click', dialog.close);
    $('#mDownload').addEventListener('click', () => { if (activeReport) exportReport(activeReport); });
    $('#modal').addEventListener('click', async event => {
        const button = event.target.closest('[data-save-status]'); if (!button || !activeReport) return;
        button.disabled = true;
        try {
            const status = button.dataset.saveStatus;
            const response = await api(`/admin/reports/submissions/${activeReport.report_id}`, { method: 'PATCH', body: JSON.stringify({ status, note: $('#reviewNote').value.trim() }) });
            toast(response.message || 'Review saved.'); dialog.close(); await refresh();
        } catch (error) { toast(error.message); }
        finally { button.disabled = false; }
    });
    $('#pager').addEventListener('click', event => { const button = event.target.closest('.pg'); if (!button || button.disabled) return; page = Number(button.dataset.p); renderTable(); });
    $('#searchReports').addEventListener('input', () => { page = 1; renderTable(); });
    $('#statusFilter').addEventListener('change', () => { page = 1; renderTable(); });
    $('#refreshReports').addEventListener('click', refresh);
    refresh();
})();
