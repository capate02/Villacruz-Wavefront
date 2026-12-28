(function () {
    const { $, esc, peso, num, stats, donut, line, nice, download, toast, api } = UI;
    const fromInput = $('#fromDate'), toInput = $('#toDate'), resortInput = $('#resortFilter');
    const today = new Date();
    const localIso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    fromInput.value = localIso(new Date(today.getFullYear(), today.getMonth(), 1));
    toInput.value = localIso(today);
    let report = null;
    let busy = false;

    function periodText(from, to) {
        const f = new Date(`${from}T00:00:00`), t = new Date(`${to}T00:00:00`);
        const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        return `${fmt(f)} – ${fmt(t)}`;
    }
    function resortName(code) {
        return code === 'wavefront' ? 'Wavefront Beach Resort' : code === 'villa_cruz' ? "Villa Cruz Nature's Resort" : 'Both resorts';
    }
    function dayLabel(iso) {
        const d = new Date(`${iso}T00:00:00`);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    function renderChart(items) {
        const bucketSize = Math.max(1, Math.ceil(items.length / 14));
        const buckets = [];
        for (let index = 0; index < items.length; index += bucketSize) {
            const chunk = items.slice(index, index + bucketSize);
            buckets.push({ label: chunk.length === 1 ? dayLabel(chunk[0].day) : `${dayLabel(chunk[0].day)}–${dayLabel(chunk[chunk.length - 1].day)}`, amount: chunk.reduce((sum, item) => sum + item.amount, 0) });
        }
        const values = buckets.map(item => item.amount);
        const scale = nice(Math.max(...values, 1));
        line($('#chart'), { id: 'staff-report-revenue', labels: buckets.map(item => item.label), max: scale.max, step: scale.step,
            yfmt: value => '₱ ' + num(value), vfmt: peso, tipTitle: index => buckets[index].label,
            series: [{ name: 'Verified payments', color: '#0f5a32', data: values, fill: true }] });
    }
    function renderTables(data) {
        $('#top').innerHTML = data.topUnits.length ? data.topUnits.map(unit => `<tr><td>${esc(unit.name)}</td><td>${esc(unit.type)}</td><td>${num(unit.nights)}</td><td>${peso(unit.revenue, 2)}</td></tr>`).join('') : '<tr><td colspan="4" class="empty">No room or cottage bookings in this period.</td></tr>';
        $('#src').innerHTML = data.reservationSources.length ? data.reservationSources.map(source => `<tr><td>${esc(source.name)}</td><td>${num(source.count)}</td><td>${source.percentage.toFixed(1)}%</td></tr>`).join('') : '<tr><td colspan="3" class="empty">No reservations in this period.</td></tr>';
        $('#tx').innerHTML = data.recentTransactions.length ? data.recentTransactions.map(tx => `<tr><td>${esc(tx.reference || '—')}</td><td>${esc(tx.guest_name || 'Guest')}</td><td>${peso(tx.amount, 2)}</td><td><span class="report-status ${tx.status === 'verified' ? 'approved' : tx.status === 'pending' ? 'pending' : 'returned'}">${esc(tx.status)}</span></td></tr>`).join('') : '<tr><td colspan="4" class="empty">No payment transactions in this period.</td></tr>';
    }
    function render(data) {
        report = data;
        const summary = data.summary;
        $('#periodLabel').textContent = `${periodText(data.filters.from, data.filters.to)} · ${resortName(data.filters.resortCode)}`;
        $('#stats').innerHTML = stats([
            ['📅', 'green', 'Reservations', num(summary.reservations), `${num(summary.onlineReservations)} online · ${num(summary.walkIns)} walk-in`],
            ['👥', 'blue', 'Guests', num(summary.guests), 'Adults and children recorded'],
            ['💳', 'orange', 'Verified Revenue', peso(summary.revenue, 2), 'Confirmed payments received in period'],
            ['🛏️', 'purple', 'Room Nights', num(summary.roomNights), `Avg. collected per night ${peso(summary.averageRevenuePerNight, 2)}`]
        ]);
        renderChart(data.trend);
        donut($('#donut'), data.revenueSources.map(source => [source.value, source.color]));
        const total = data.summary.revenue || 0;
        $('#legend').innerHTML = data.revenueSources.map(source => `<li><i style="background:${source.color}"></i><span>${esc(source.name)}</span><b>${peso(source.value, 2)} (${total ? (source.value / total * 100).toFixed(1) : '0.0'}%)</b></li>`).join('');
        $('#revenueTotal').textContent = peso(total, 2);
        renderTables(data);
    }
    async function loadReport() {
        if (busy) return;
        if (!fromInput.value || !toInput.value || fromInput.value > toInput.value) return toast('Choose a valid report date range.');
        busy = true;
        $('#applyFilters').disabled = true;
        try {
            const q = new URLSearchParams({ from: fromInput.value, to: toInput.value, resort: resortInput.value });
            render(await api(`/staff/reports/overview?${q}`));
        } catch (error) { toast(error.message); }
        finally { busy = false; $('#applyFilters').disabled = false; }
    }
    function renderSubmissions(reports) {
        $('#submissions').innerHTML = reports.length ? reports.map(item => `<tr>
            <td>${esc(item.report_type)}</td><td>${esc(item.date_from)} – ${esc(item.date_to)}</td>
            <td>${esc(resortName(item.resort_code))}</td><td>${esc(new Date(item.submitted_at).toLocaleString())}</td>
            <td><span class="report-status ${esc(item.status)}">${esc(item.status)}</span></td><td>${esc(item.review_note || '—')}</td></tr>`).join('')
            : '<tr><td colspan="6" class="empty">No reports submitted yet.</td></tr>';
    }
    async function loadSubmissions() {
        try { renderSubmissions((await api('/staff/reports/submissions')).reports || []); }
        catch (error) { toast(error.message); }
    }

    $('#applyFilters').addEventListener('click', loadReport);
    $('#submitReport').addEventListener('click', async () => {
        if (!report) return toast('Load report data before submitting it.');
        const button = $('#submitReport'); button.disabled = true;
        try {
            const response = await api('/staff/reports/submissions', { method: 'POST', body: JSON.stringify({ reportType: $('#reportType').value, from: report.filters.from, to: report.filters.to, resortCode: report.filters.resortCode }) });
            toast(response.message || 'Report sent to admin.');
            await loadSubmissions();
        } catch (error) { toast(error.message); }
        finally { button.disabled = false; }
    });
    $('#refreshSubmissions').addEventListener('click', loadSubmissions);
    $('#exportReport').addEventListener('click', () => {
        if (!report) return toast('There is no report data to export.');
        const rows = [['Report period', periodText(report.filters.from, report.filters.to)], ['Resort', resortName(report.filters.resortCode)], [], ['Metric', 'Value'],
            ['Reservations', report.summary.reservations], ['Online reservations', report.summary.onlineReservations], ['Walk-ins', report.summary.walkIns], ['Guests', report.summary.guests], ['Room nights', report.summary.roomNights], ['Verified revenue', report.summary.revenue], ['Average revenue per room night', report.summary.averageRevenuePerNight],
            [], ['Revenue source', 'Verified amount'], ...report.revenueSources.map(item => [item.name, item.value]), [], ['Unit', 'Type', 'Nights', 'Booked revenue'], ...report.topUnits.map(item => [item.name, item.type, item.nights, item.revenue])];
        download(`resort-report-${report.filters.from}-${report.filters.to}.csv`, rows);
    });
    loadReport();
    loadSubmissions();
})();
