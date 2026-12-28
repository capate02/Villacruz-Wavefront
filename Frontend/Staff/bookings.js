(function () {
    const { $, num, esc, peso, dstr, iso, parse, pill, resort, stats, listing, rowMenu, modal, toast, api } = UI;
    const statusLabel = value => ({ pending_payment: 'Pending', pending_verification: 'Pending', confirmed: 'Confirmed', checked_in: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', expired: 'Cancelled' }[value] || value);
    const stayLabel = value => value === 'checked_in' ? 'Checked-in' : value === 'completed' ? 'Checked-out' : 'Not Arrived';
    const paymentLabel = value => ({ verified: 'Paid', pending: 'Pending', rejected: 'Rejected', refunded: 'Refunded' }[value] || 'Unpaid');
    const SC = { Confirmed: 'green', Pending: 'orange', Cancelled: 'red', Completed: 'gray' };
    const PC = { Paid: 'green', Pending: 'orange', Refunded: 'gray', Rejected: 'red', Unpaid: 'gray' };
    let data = [];

    function normalize(row) {
        const status = statusLabel(row.status);
        const paid = Number(row.amount_paid || 0);
        const lastPaymentStatus = paymentLabel(row.payment_status);
        return {
            ...row,
            rawStatus: row.status,
            id: String(row.reservation_id),
            code: row.reservation_code,
            name: row.full_name,
            phone: row.phone_number || '',
            res: row.resort_code === 'villa_cruz' ? 1 : 0,
            in: parse(String(row.check_in).slice(0, 10)),
            out: parse(String(row.check_out).slice(0, 10)),
            adults: Number(row.adults),
            kids: Number(row.children),
            room: row.room_name,
            amount: Number(row.total_amount),
            received: paid,
            balance: Number(row.balance_due),
            status,
            stay: stayLabel(row.status),
            pay: paid >= Number(row.total_amount) && Number(row.total_amount) > 0 ? 'Paid' : lastPaymentStatus
        };
    }

    function renderStats() {
        const total = data.length;
        const count = value => data.filter(row => row.status === value).length;
        const received = data.reduce((sum, row) => sum + row.received, 0);
        $('#stats').innerHTML = stats([
            ['📅', 'green', 'All Reservations', total, 'Online bookings from both resorts'],
            ['✔', 'blue', 'Confirmed / Checked-in', data.filter(row => ['Confirmed', 'Completed'].includes(row.status)).length, 'Active guest reservations'],
            ['⏱', 'orange', 'Awaiting Payment Review', data.filter(row => row.rawStatus === 'pending_verification' && row.payment_status === 'pending').length, 'Review submitted payments'],
            ['✖', 'purple', 'Cancelled / Expired', count('Cancelled'), 'Reservations no longer active'],
            ['₱', 'green', 'Payments Received', peso(received), 'Verified reservation payments']
        ]);
    }

    const filtered = () => {
        const query = $('#q').value.trim().toLowerCase();
        const resortFilter = $('#fRes').value;
        const statusFilter = $('#fSt').value;
        const checkInFilter = $('#fIn').value;
        const checkOutFilter = $('#fOut').value;
        return data.filter(row =>
            (resortFilter === 'all' || String(row.res) === resortFilter) &&
            (statusFilter === 'all' || row.status === statusFilter) &&
            (!checkInFilter || iso(row.in) === checkInFilter) &&
            (!checkOutFilter || iso(row.out) === checkOutFilter) &&
            (!query || `${row.code} ${row.name} ${row.phone} ${row.email || ''}`.toLowerCase().includes(query))
        );
    };

    const list = listing({
        tbody: '#rows', showing: '#showing', pager: '#pager', perSel: '#per', noun: 'reservations', cols: 12, data: filtered,
        row: row => `<tr><td><b>${esc(row.code)}</b></td><td><b>${esc(row.name)}</b><small>${esc(row.phone || row.email || '')}</small></td><td>${resort(row.res)}</td>
            <td>${dstr(row.in)}</td><td>${dstr(row.out)}</td><td class="g">${row.adults + row.kids}<small>Adults: ${row.adults}<br>Children: ${row.kids}</small></td>
            <td>${esc(row.room)}</td><td>${peso(row.amount)}</td><td>${pill(row.status, SC[row.status] || 'gray')}</td>
            <td>${pill(row.stay, row.stay === 'Checked-in' ? 'blue' : 'gray')}</td><td>${pill(row.pay, PC[row.pay] || 'gray')}<small>${peso(row.received)} received · ${peso(row.balance)} due</small></td>
            <td class="c"><button class="kb" data-id="${row.id}" aria-label="Actions for ${esc(row.code)}">⋮</button></td></tr>`
    });

    const details = modal($('#vModal'));
    $('#vClose').addEventListener('click', details.close);
    $('#q').addEventListener('input', list.reset);
    ['#fRes', '#fSt', '#fIn', '#fOut'].forEach(selector => $(selector).addEventListener('change', list.reset));
    $('#reset').addEventListener('click', () => {
        $('#q').value = ''; $('#fIn').value = ''; $('#fOut').value = '';
        $('#fRes').value = 'all'; $('#fSt').value = 'all'; list.reset();
    });
    $('#add').addEventListener('click', () => { window.location.href = 'walkin.html'; });
    $('#guide').addEventListener('click', () => toast('Use this list to review online bookings from Wavefront and Villa Cruz. Walk-in stays are recorded on the Walk-in Guests page.'));

    function showDetails(row) {
        $('#vTitle').textContent = row.code;
        const fields = [
            ['Guest', row.name], ['Email', row.email || '—'], ['Contact', row.phone || '—'],
            ['Resort', row.resort_name], ['Check-in', dstr(row.in)], ['Check-out', dstr(row.out)],
            ['Guests', `${row.adults} adults, ${row.kids} children`], ['Room / Cottage', row.room],
            ['Reservation total', peso(row.amount)], ['Received', peso(row.received)], ['Balance due', peso(row.balance)],
            ['Reservation status', row.status], ['Payment status', row.pay], ['Payment method', row.payment_method || '—'],
            ['Payment reference', row.payment_reference || '—']
        ];
        $('#vBody').innerHTML = fields.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('');
        details.open();
    }

    rowMenu('#rows', id => {
        const row = data.find(item => item.id === id);
        if (!row) return [];
        const actions = [['view', '👁 View Details']];
        if (row.rawStatus === 'pending_verification' && row.payment_status === 'pending') actions.push(['verify', '✔ Verify payment']);
        if (row.status === 'Confirmed' && row.stay === 'Not Arrived') actions.push(['checkin', '⇥ Check-in guest']);
        if (row.stay === 'Checked-in') actions.push(['checkout', '⇤ Check-out guest']);
        if (!['Cancelled', 'Completed'].includes(row.status)) actions.push(['cancel', '✖ Cancel reservation']);
        return actions;
    }, async (action, id) => {
        const row = data.find(item => item.id === id);
        if (!row) return;
        if (action === 'view') return showDetails(row);
        if (action === 'cancel' && !confirm(`Cancel reservation ${row.code}?`)) return;
        try {
            if (action === 'verify') {
                await api(`/staff/reservations/${row.reservation_id}/payment-decision`, {
                    method: 'POST', body: JSON.stringify({ decision: 'verify' })
                });
            } else {
                const status = { checkin: 'checked_in', checkout: 'completed', cancel: 'cancelled' }[action];
                await api(`/staff/reservations/${row.reservation_id}/status`, {
                    method: 'PATCH', body: JSON.stringify({ status })
                });
            }
            toast('Reservation updated.');
            await load();
        } catch (error) { toast(error.message); }
    });

    async function load() {
        try {
            const response = await api('/staff/reservations');
            data = (response.reservations || []).map(normalize);
            renderStats(); list.reset();
        } catch (error) { toast(error.message); }
    }
    load();
})();
