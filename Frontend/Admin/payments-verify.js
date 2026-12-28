(function () {
    const { $, peso, esc, cap, toast, methods } = PAY;
    const $$ = s => document.querySelectorAll(s);

    /* ---------- Data (would come from your Backend) ---------- */
    const p = { id: '', reservation: '', name: '', email: '', phone: '', amount: 0, method: 'other', date: '', time: '', ref: '', account: '', sender: '', note: '', created: '', createdTime: '', status: 'pending', room: '', checkin: '', checkout: '', nights: 0, guests: '', total: 0, paid: 0 };
    const history = [];

    const row = (k, v) => `<div class="irow"><span>${k}</span><b>${v}</b></div>`;
    const kv = (k, v, cls) => `<div class="kvr ${cls || ''}"><span>${k}</span><b ${cls === 'sep' ? '' : ''}>${v}</b></div>`;

    function receipt() {
        const method = methods[p.method] || { label: p.method || 'Unknown', icon: '' };
        return `<div class="rc"><div class="logo">${method.icon}${esc(method.label)}</div>
      <div class="paper">
        <b>Payment record</b><hr>
        <p>No proof image or receipt file is attached to this database record.</p>
        <small>Recorded amount</small><div class="amt">PHP ${p.amount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}</div>
        <p>Reference: ${esc(p.ref || 'Not provided')}</p><p>${esc(p.date)} ${esc(p.time)}</p><hr>
        <div class="r"><span>Guest</span><span>${esc(p.name)}</span></div>
        <div class="r"><span>Reservation</span><span>${esc(p.reservation || 'Walk-in')}</span></div>
        <div class="r"><span>Current status</span><span>${esc(cap(p.status))}</span></div><hr>
        <small>Confirm the transaction with the payment provider before approving it.</small>
      </div></div>`;
    }

    /* ---------- Render ---------- */
    function render() {
        const m = methods[p.method] || methods.other;
        $('#crumbId').textContent = p.id;

        $('#sum').innerHTML = `
      <div><span class="lbl">Payment ID</span><b class="val">${p.id}</b><button class="cp" data-copy="${p.id}" aria-label="Copy payment ID">⧉</button>
        <span class="lbl gap">Reservation ID</span><b class="val">${p.reservation}</b><button class="cp" data-copy="${p.reservation}" aria-label="Copy reservation ID">⧉</button></div>
      <div><span class="lbl">Guest Name</span><b class="val sm">${esc(p.name)}</b><small>${esc(p.email)}</small><small>${esc(p.phone)}</small></div>
      <div><span class="lbl">Amount to Verify</span><b class="val g">${peso(p.amount)}</b>
        <span class="lbl gap">Payment Method</span><div class="pm">${m.icon}${m.label}</div></div>
      <div><span class="lbl">Payment Date</span><b class="val sm">${p.date}</b><small>${p.time}</small>
        <span class="lbl gap">Reference No.</span><b class="val sm">${p.ref}</b></div>
      <div><span class="lbl">Status</span><span class="pill ${p.status}">${cap(p.status)}</span>
        <span class="lbl gap">Created At</span><b class="val sm">${p.created}</b><small>${p.createdTime}</small></div>`;

        $('#info').innerHTML =
            row('Payment Method', m.label) + row('Amount Paid', peso(p.amount)) + row('Transaction Date', `${p.date} ${p.time}`) +
            row('Reference Number', p.ref) + row('Account/Number Used', p.account) + row('Sender Name', esc(p.sender)) + row('Note from Guest', esc(p.note));

        $('#reservation').innerHTML =
            row('Reservation ID', p.reservation) + row('Room / Cottage', p.room) + row('Check-in', p.checkin) + row('Check-out', p.checkout) +
            row('Nights', p.nights) + row('Guests', p.guests) + row('Total Amount', peso(p.total));

        $('#psum').innerHTML =
            kv('Room / Cottage', p.room) + kv('Check-in', p.checkin) + kv('Check-out', p.checkout) + kv('Guests', p.guests) +
            kv('Total Amount', peso(p.total), 'sep') + kv('Amount Paid', peso(p.paid)) + kv('Balance', `<b class="g">${peso(p.total - p.paid)}</b>`.replace(/<\/?b[^>]*>/g, '')).replace('<b>', '<b class="g">');

        $('#receipt1').innerHTML = receipt();
        $('#receipt2').innerHTML = p.id ? receipt() : '<p>No payment record is selected.</p>';

        $('#history').innerHTML = history.map(h => `<li><b>${esc(h.t)}</b><small>${esc(h.by)}</small><small>${h.time}</small></li>`).join('');

        $('#btnDone').disabled = p.status !== 'pending';
        $('#btnPending').disabled = p.status !== 'pending';
    }

    /* ---------- Status actions ---------- */
    async function setStatus(s) {
        if (p.status === s) return;
        try {
            const next = s === 'completed' ? 'verified' : 'rejected';
            const result = await window.UI.api(`/admin/payments/${p.dbPaymentId}/status`, { method: 'PATCH', body: JSON.stringify({ status: next, source: p.source }) });
            p.status = s;
            history.unshift({ t: result.message, by: 'Administrator', time: new Date().toLocaleString() });
            render();
            toast(result.message);
        } catch (error) { toast(error.message); }
    }
    $('#btnDone').addEventListener('click', () => setStatus('completed'));
    $('#btnPending').addEventListener('click', () => setStatus('rejected'));

    /* ---------- Tabs ---------- */
    $('#tabs').addEventListener('click', e => {
        const b = e.target.closest('.tab'); if (!b) return;
        $$('.tab').forEach(t => t.classList.toggle('on', t === b));
        $$('.panel').forEach(pn => pn.classList.toggle('on', pn.id === 'tab-' + b.dataset.tab));
    });

    /* ---------- Notes counter ---------- */
    $('#notes').addEventListener('input', e => { $('#count').textContent = e.target.value.length + ' / 300 characters'; });

    /* ---------- Copy ---------- */
    document.addEventListener('click', e => {
        const b = e.target.closest('.cp'); if (!b) return;
        const text = b.dataset.copy;
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
            .then(() => toast('Copied ' + text)).catch(() => toast('Copy is not available in this browser'));
    });

    /* ---------- Zoom ---------- */
    const zoom = $('#zoom');
    $('#zoomBtn').addEventListener('click', () => { $('#receiptZoom').innerHTML = receipt(); zoom.hidden = false; });
    $('#zClose').addEventListener('click', () => { zoom.hidden = true; });
    zoom.addEventListener('click', e => { if (e.target === zoom) zoom.hidden = true; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') zoom.hidden = true; });

    $('#contact').addEventListener('click', e => { e.preventDefault(); window.location.href = 'mailto:' + p.email; });

    async function loadPayment() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const all = data.payments || [];
            const params = new URLSearchParams(window.location.search);
            const requested = params.get('id');
            const source = params.get('source');
            const item = (requested ? all.find(row => (String(row.id) === requested || String(row.reference) === requested) && (!source || row.source === source)) : null) || all.find(row => row.status === 'pending') || all[0];
            if (!item) { $('#sum').innerHTML = '<p class="empty">There are no payment submissions to review.</p>'; $('#info').innerHTML = ''; $('#reservation').innerHTML = ''; $('#receipt1').innerHTML = ''; $('#receipt2').innerHTML = ''; return; }
            const booking = (data.reservations || []).find(row => row.reference === item.reservationReference);
            const date = new Date(item.date);
            const method = ({ bank_transfer: 'bank', credit_card: 'visa', debit_card: 'visa', card: 'mc', onsite_cash: 'cash' })[String(item.paymentMethod || '').toLowerCase()] || String(item.paymentMethod || 'other').toLowerCase();
            Object.assign(p, {
                dbPaymentId: Number(item.id), source: item.source, id: `${item.source === 'walk-in' ? 'WALKIN-' : 'PAY-'}${item.id}`,
                reservation: item.reservationReference || '', name: item.guestName || 'Guest', email: item.email || '', phone: item.phone || '',
                amount: Number(item.amount || 0), method, date: Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
                time: Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), ref: item.referenceNumber || item.reference || '',
                account: '', sender: item.guestName || '', note: '', created: Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
                createdTime: Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
                status: ({ verified: 'completed', pending: 'pending', rejected: 'rejected', refunded: 'refunded' })[item.status] || item.status,
                room: booking?.roomName || item.room_name || '', checkin: booking?.checkIn || '', checkout: booking?.checkOut || '', nights: Number(booking?.nights || 0),
                guests: booking ? `${booking.adults} Adults, ${booking.children} Children` : '', total: Number(booking?.total || item.amount || 0), paid: Number(booking?.paid || item.amount || 0)
            });
            render();
        } catch (error) { $('#sum').innerHTML = `<p>${esc(error.message)}</p>`; }
    }
    loadPayment();
})();
