(function () {
    const { $, esc, peso, dstr, iso, parse, avatar, pill, stats, donut, listing, modal, toast, api } = UI;
    const PAYMENT_TYPES = ['Reservation Payment', 'Walk-in Payment', 'Full Payment', 'Partial Payment'];
    const statusLabel = value => ({ verified: 'Paid', pending: 'Pending', rejected: 'Rejected', refunded: 'Refunded' }[value] || value);
    const statusColor = { Paid: 'green', Pending: 'orange', Rejected: 'red', Refunded: 'gray' };
    const group = value => ({ cash: 'Cash', gcash: 'GCash', maya: 'Maya', bank_transfer: 'Bank Transfer', card: 'Card' }[String(value || '').toLowerCase()] || value || 'Other');
    const methodIcon = value => ({ Cash: '💵', GCash: '📲', Maya: '📱', 'Bank Transfer': '🏛️', Card: '💳' }[group(value)] || '💳');
    let data = [];
    let payable = [];

    function normalize(row) {
        const dateText = String(row.submitted_at || '').slice(0, 10);
        const date = /^\d{4}-\d{2}-\d{2}$/.test(dateText) ? parse(dateText) : new Date(row.submitted_at);
        const method = group(row.payment_method);
        const walkin = row.walkin_id !== null && row.walkin_id !== undefined;
        const type = walkin ? 'Walk-in Payment' : row.payment_type === 'full' ? 'Full Payment' : row.payment_type === 'deposit' ? 'Partial Payment' : 'Reservation Payment';
        return {
            ...row,
            ref: String(row.reference || `PAY-${row.id}`),
            guest: row.guest_name || 'Guest',
            reservation: row.reservation_code || '—',
            type,
            sub: [row.resort_name, row.room_name].filter(Boolean).join(' · ') || '—',
            amount: Number(row.amount || 0),
            method,
            status: statusLabel(row.status),
            date,
            time: Number.isNaN(new Date(row.submitted_at).valueOf()) ? '' : new Date(row.submitted_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            isWalkin: walkin
        };
    }

    $('#fTy').innerHTML = '<option value="all">All Types</option>' + PAYMENT_TYPES.map(type => `<option>${esc(type)}</option>`).join('');
    function inCurrentMonth(date) {
        const now = new Date();
        return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    }
    function renderStats() {
        const paid = data.filter(row => row.status === 'Paid');
        const pending = data.filter(row => row.status === 'Pending' && row.reservation_status === 'pending_verification');
        const refunded = data.filter(row => row.status === 'Refunded');
        const today = iso(new Date());
        const todayPaid = paid.filter(row => iso(row.date) === today).reduce((sum, row) => sum + row.amount, 0);
        $('#stats').innerHTML = stats([
            ['👛', 'green', 'Total Payments', peso(paid.reduce((sum, row) => sum + row.amount, 0), 2), `${paid.length} verified transactions`],
            ['💳', 'blue', "Today's Collections", peso(todayPaid, 2), `${paid.filter(row => iso(row.date) === today).length} transactions today`],
            ['⏱', 'orange', 'Pending Review', peso(pending.reduce((sum, row) => sum + row.amount, 0), 2), `${pending.length} transactions awaiting review`],
            ['✔', 'purple', 'Verified Payments', paid.length, 'Reservation and walk-in payments'],
            ['↩', 'green', 'Refunded', peso(refunded.reduce((sum, row) => sum + row.amount, 0), 2), `${refunded.length} transactions`]
        ]);
    }
    function renderSummary() {
        const scope = $('#sumSel').value;
        const rows = data.filter(row => scope === 't' ? iso(row.date) === iso(new Date()) : inCurrentMonth(row.date));
        const verified = rows.filter(row => row.status === 'Paid');
        const pending = rows.filter(row => row.status === 'Pending' && row.reservation_status === 'pending_verification');
        const refunds = rows.filter(row => row.status === 'Refunded');
        $('#sum').innerHTML = [
            ['Total Collections', peso(verified.reduce((sum, row) => sum + row.amount, 0), 2)],
            ['Pending Amount', peso(pending.reduce((sum, row) => sum + row.amount, 0), 2)],
            ['Refunds Issued', peso(refunds.reduce((sum, row) => sum + row.amount, 0), 2)],
            ['Transactions', rows.length]
        ].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
        const methods = new Map();
        verified.forEach(row => methods.set(row.method, (methods.get(row.method) || 0) + row.amount));
        const entries = [...methods.entries()].sort((a, b) => b[1] - a[1]);
        const colors = ['#0f5a32', '#2563eb', '#7c3aed', '#f59e0b', '#0d9488'];
        const total = entries.reduce((sum, item) => sum + item[1], 0);
        donut($('#donut'), entries.map((item, index) => [item[1], colors[index % colors.length]]));
        $('#legend').innerHTML = entries.length ? entries.map(([method, amount], index) => `<li><i style="background:${colors[index % colors.length]}"></i><span>${esc(method)}<br><b>${peso(amount)} (${total ? (amount / total * 100).toFixed(1) : '0.0'}%)</b></span></li>`).join('') : '<li>No verified payments in this period.</li>';
    }

    const filtered = () => {
        const query = $('#q').value.trim().toLowerCase();
        const status = $('#fSt').value;
        const method = $('#fMe').value;
        const type = $('#fTy').value;
        const range = $('#fDt').value;
        return data.filter(row => (status === 'all' || row.status === status) && (method === 'all' || row.method === method) &&
            (type === 'all' || row.type === type) && (range === 'all' || (range === 'today' ? iso(row.date) === iso(new Date()) : inCurrentMonth(row.date))) &&
            (!query || `${row.guest} ${row.reservation} ${row.ref} ${row.sub}`.toLowerCase().includes(query)));
    };
    const list = listing({
        tbody: '#rows', showing: '#showing', pager: '#pager', perSel: '#per', noun: 'payments', cols: 8, data: filtered,
        row: (row, index) => `<tr class="click" data-ref="${esc(row.ref)}"><td>${index + 1}</td><td><b>${esc(row.ref)}</b></td>
            <td><div class="who">${avatar(row.guest)}<div><b>${esc(row.guest)}</b><small>${esc(row.reservation)}</small></div></div></td>
            <td>${esc(row.type)}<small>${esc(row.sub)}</small></td><td><b>${peso(row.amount, 2)}</b></td>
            <td><div class="pm"><span class="mi">${methodIcon(row.method)}</span>${esc(row.method)}</div></td>
            <td>${pill(row.status, statusColor[row.status] || 'gray')}</td><td>${dstr(row.date)}<small>${esc(row.time)}</small></td></tr>`
    });
    ['#q', '#fSt', '#fMe', '#fTy', '#fDt'].forEach(selector => $(selector).addEventListener(selector === '#q' ? 'input' : 'change', list.reset));
    $('#sumSel').addEventListener('change', renderSummary);
    $('#reset').addEventListener('click', () => {
        $('#q').value = ''; ['#fSt', '#fMe', '#fTy'].forEach(selector => { $(selector).value = 'all'; });
        $('#fDt').value = 'month'; list.reset();
    });
    $('#qaAll').addEventListener('click', () => { $('#fDt').value = 'all'; list.reset(); window.scrollTo({ top: 0, behavior: 'smooth' }); });

    const details = modal($('#vModal'));
    $('#rows').addEventListener('click', event => {
        const tableRow = event.target.closest('tr[data-ref]');
        if (!tableRow) return;
        const row = data.find(item => item.ref === tableRow.dataset.ref);
        if (!row) return;
        $('#vTitle').textContent = row.ref;
        const fields = [['Guest', row.guest], ['Booking', row.reservation], ['Resort / Room', row.sub], ['Type', row.type],
            ['Amount', peso(row.amount, 2)], ['Method', row.method], ['Status', row.status],
            ['Payment reference', row.reference_number || '—'], ['Date & time', `${dstr(row.date)} ${row.time}`]];
        $('#vBody').innerHTML = fields.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('');
        $('#vBtns').innerHTML = '<button class="btn ghost" data-action="close">Close</button>' +
            (!row.isWalkin && row.status === 'Pending' && row.reservation_status === 'pending_verification' && row.reservation_id
                ? `<button class="btn solid" data-action="verify" data-id="${row.reservation_id}">Verify payment</button><button class="btn danger" data-action="reject" data-id="${row.reservation_id}">Reject payment</button>` : '');
        details.open();
    });
    $('#vBtns').addEventListener('click', async event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.action === 'close') return details.close();
        const decision = button.dataset.action;
        if (decision === 'reject' && !confirm('Reject this submitted payment?')) return;
        try {
            const result = await api(`/staff/reservations/${button.dataset.id}/payment-decision`, {
                method: 'POST', body: JSON.stringify({ decision })
            });
            details.close(); toast(result.message || 'Payment review updated.'); await load();
        } catch (error) { toast(error.message); }
    });

    const formModal = modal($('#fModal'));
    function fillPayables(reservations, walkins) {
        payable = [];
        const options = ['<option value="">Select a booking with a balance</option>'];
        (reservations || []).forEach(row => {
            if (Number(row.balance_due) <= 0 || ['cancelled', 'expired'].includes(row.status) || row.payment_status === 'pending') return;
            payable.push({ kind: 'reservation', id: Number(row.reservation_id), name: row.full_name, code: row.reservation_code, balance: Number(row.balance_due) });
        });
        (walkins || []).forEach(row => {
            if (Number(row.balance_due) <= 0) return;
            payable.push({ kind: 'walkin', id: Number(row.walkin_id), name: row.guest_name, code: `Walk-in #${row.walkin_id}`, balance: Number(row.balance_due) });
        });
        payable.forEach(item => options.push(`<option value="${item.kind}:${item.id}">${esc(item.name)} · ${esc(item.code)} · ${peso(item.balance)} due</option>`));
        $('#pBook').innerHTML = options.join('');
    }
    $('#pBook').addEventListener('change', () => {
        const item = payable.find(row => `${row.kind}:${row.id}` === $('#pBook').value);
        $('#pGuest').value = item?.name || '';
        $('#pAmt').max = item?.balance || '';
        $('#pAmt').placeholder = item ? `Up to ${item.balance.toFixed(2)}` : '';
    });
    const openForm = async () => {
        try {
            const [reservationData, walkinData] = await Promise.all([api('/staff/reservations'), api('/staff/walkins')]);
            fillPayables(reservationData.reservations, walkinData.walkins);
            $('#form').reset();
            $('#pBook').value = '';
            $('#pGuest').value = '';
            if (!payable.length) return toast('There are no unpaid reservation or walk-in balances to collect.');
            formModal.open(); setTimeout(() => $('#pBook').focus(), 30);
        } catch (error) { toast(error.message); }
    };
    $('#add').addEventListener('click', openForm);
    $('#qaAdd').addEventListener('click', openForm);
    $('#fCancel').addEventListener('click', formModal.close);
    $('#form').addEventListener('submit', async event => {
        event.preventDefault();
        const item = payable.find(row => `${row.kind}:${row.id}` === $('#pBook').value);
        const amount = Number($('#pAmt').value);
        if (!item || !Number.isFinite(amount) || amount <= 0 || amount > item.balance) return toast('Choose a booking and enter an amount within its balance.');
        const method = ({ Cash: 'cash', GCash: 'gcash', Maya: 'maya', 'Bank Transfer': 'bank_transfer', Card: 'card' })[$('#pMethod').value] || 'cash';
        const submitButton = $('#form [type="submit"]');
        submitButton.disabled = true;
        try {
            const payload = { amount, paymentMethod: method, referenceNumber: $('#pReference').value.trim() };
            if (item.kind === 'reservation') payload.reservationId = item.id;
            else payload.walkinId = item.id;
            const result = await api('/staff/payments', { method: 'POST', body: JSON.stringify(payload) });
            formModal.close(); toast(result.message || 'Payment recorded.'); await load();
        } catch (error) { toast(error.message); }
        finally { submitButton.disabled = false; }
    });

    async function load() {
        try {
            const result = await api('/staff/payments');
            data = (result.transactions || []).map(normalize);
            renderStats(); renderSummary(); list.reset();
        } catch (error) { toast(error.message); }
    }
    load();
})();
