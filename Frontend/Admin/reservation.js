(function () {
    const $ = s => document.querySelector(s);
    const $$ = s => document.querySelectorAll(s);
    const peso = n => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const TAX_RATE = 0.12;

    /* ---------- Data ---------- */
    let rooms = [];
    let customers = [];
    const selected = new Set();

    /* ---------- Helpers ---------- */
    function toast(msg) {
        const t = $('#toast'); t.textContent = msg; t.classList.add('show');
        clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3000);
    }
    const parse = v => { if (!v) return null; const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); };
    const fmt = v => { const d = parse(v); return d ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '—'; };
    const nights = () => {
        const a = parse($('#inDate').value), b = parse($('#outDate').value);
        return a && b ? Math.max(0, Math.round((b - a) / 86400000)) : 0;
    };

    /* ---------- Top bar date ---------- */
    const now = new Date();
    $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });
    const isoDate = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    $('#inDate').min = isoDate(now);
    $('#inDate').value = isoDate(tomorrow);
    const dayAfter = new Date(tomorrow);
    dayAfter.setDate(dayAfter.getDate() + 1);
    $('#outDate').min = isoDate(dayAfter);
    $('#outDate').value = isoDate(dayAfter);

    /* ---------- Static fills ---------- */
    $('#adults').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option ${n === 2 ? 'selected' : ''}>${n}</option>`).join('');
    $('#children').innerHTML = [0, 1, 2, 3, 4, 5].map(n => `<option ${n === 1 ? 'selected' : ''}>${n}</option>`).join('');
    $('#customers').innerHTML = '';

    /* ---------- Rooms table ---------- */
    function renderRooms() { $('#roomRows').innerHTML = rooms.map(r => `
    <tr>
      <td><div class="rt"><img src="../Images/rooms/${r.img}" alt="" onerror="this.style.visibility='hidden'">${r.type}</div></td>
      <td>${r.unit}</td>
      <td>👤 ${r.cap} Adults</td>
      <td>${peso(r.rate)}</td>
      <td><span class="pill ${r.avail ? 'confirmed' : 'checked-out'}">${r.avail ? 'Available' : 'Booked'}</span></td>
      <td class="c"><input type="checkbox" class="pick" data-id="${r.id}" ${selected.has(r.id) ? 'checked' : ''} ${r.avail ? '' : 'disabled'} aria-label="Select ${r.unit}"></td>
    </tr>`).join('') || '<tr><td colspan="6" class="none">No rooms or cottages are available. Refresh the room inventory and selected dates.</td></tr>'; }

    $('#roomRows').addEventListener('change', e => {
        const box = e.target.closest('.pick'); if (!box) return;
        box.checked ? selected.add(box.dataset.id) : selected.delete(box.dataset.id);
        update();
    });
    $('#chips').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        selected.delete(b.dataset.id);
        $(`.pick[data-id="${b.dataset.id}"]`).checked = false;
        update();
    });

    /* ---------- Recalculate everything ---------- */
    function update() {
        const n = nights();
        const list = rooms.filter(r => selected.has(r.id));
        const a = +$('#adults').value, c = +$('#children').value;

        $('#nights').value = n;
        $('#sIn').textContent = fmt($('#inDate').value);
        $('#sOut').textContent = fmt($('#outDate').value);
        $('#sNights').textContent = n;
        $('#sGuests').textContent = `${a} Adult${a > 1 ? 's' : ''}` + (c ? `, ${c} ${c === 1 ? 'Child' : 'Children'}` : '');

        $('#selCount').textContent = list.length;
        $('#chips').innerHTML = list.map(r => `<span class="chip">${r.unit}<button type="button" data-id="${r.id}" aria-label="Remove ${r.unit}">✕</button></span>`).join('');
        $('#unitTag').textContent = `${list.length} Unit${list.length === 1 ? '' : 's'}`;
        $('#unitList').innerHTML = list.length
            ? list.map(r => { const unitTotal = r.rate * n + r.feeAdult * a + r.feeChild * c; return `<li><div><b>${r.unit}</b><small>${n} night(s) + guest fees</small></div><span class="amt">${peso(unitTotal)}</span></li>`; }).join('')
            : '<li class="none">No units selected</li>';

        const sub = list.reduce((s, r) => s + r.rate * n + r.feeAdult * a + r.feeChild * c, 0);
        const disc = Math.min(Math.max(parseFloat($('#discount').value) || 0, 0), sub);
        const tax = (sub - disc) * TAX_RATE;
        $('#sSub').textContent = peso(sub);
        $('#sDisc').textContent = peso(disc);
        $('#sTax').textContent = peso(tax);
        $('#sTotal').textContent = '₱ ' + (sub - disc + tax).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        return { sub, disc, tax, total: sub - disc + tax, list, n, a, c };
    }

    ['#inDate', '#outDate', '#adults', '#children', '#discount'].forEach(s => $(s).addEventListener('input', () => {
        if (s === '#inDate') {
            const nextDay = parse($('#inDate').value);
            if (nextDay) {
                nextDay.setDate(nextDay.getDate() + 1);
                $('#outDate').min = isoDate(nextDay);
                if (!$('#outDate').value || $('#outDate').value <= $('#inDate').value) $('#outDate').value = isoDate(nextDay);
            }
        }
        update();
    }));

    /* ---------- Customers ---------- */
    $('#custSearch').addEventListener('change', e => {
        const c = customers.find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase());
        if (!c) return;
        $('#rName').value = c.name; $('#rEmail').value = c.email; $('#rPhone').value = c.phone; $('#rAddress').value = c.address;
        toast('Customer details loaded');
    });
    $('#addCust').addEventListener('click', () => {
        ['#rName', '#rEmail', '#rPhone', '#rAddress', '#custSearch'].forEach(s => $(s).value = '');
        $('#rName').focus();
    });

    /* ---------- Check availability ---------- */
    $('#checkAvail').addEventListener('click', () => {
        if (nights() <= 0) return toast('Please choose valid check-in and check-out dates');
        const free = rooms.filter(r => r.avail).length;
        toast(`${free} of ${rooms.length} units available for ${fmt($('#inDate').value)} – ${fmt($('#outDate').value)}`);
    });

    /* ---------- Validation & actions ---------- */
    const mark = (sel, bad) => { $(sel).classList.toggle('invalid', bad); return bad; };
    $$('input, select, textarea').forEach(el => el.addEventListener('input', () => el.classList.remove('invalid')));

    function validate() {
        const t = update(), errors = [];
        if (mark('#rName', !$('#rName').value.trim())) errors.push('Full name is required');
        if (mark('#rPhone', !$('#rPhone').value.trim())) errors.push('Phone number is required');
        const email = $('#rEmail').value.trim();
        if (mark('#rEmail', email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) errors.push('Enter a valid email address');
        if (mark('#inDate', !$('#inDate').value || $('#inDate').value < isoDate(new Date()))) errors.push('Check-in must be today or a future date');
        if (mark('#outDate', t.n <= 0)) errors.push('Check-out must be after check-in');
        if (!t.list.length) errors.push('Select at least one room or cottage');
        const overCapacity = t.list.find(room => t.a + t.c > room.cap);
        if (overCapacity) errors.push(`${overCapacity.unit} allows up to ${overCapacity.cap} guests`);
        const paid = parseFloat($('#paid').value) || 0;
        if (mark('#payMethod', paid > 0 && !$('#payMethod').value)) errors.push('Select a payment method for the deposit or payment');
        const paidInvalid = paid < 0 || paid > t.total;
        if (mark('#paid', paidInvalid)) errors.push(paid < 0 ? 'Amount received cannot be negative' : 'Amount paid is more than the total');
        return errors.length ? errors[0] : null;
    }

    function collect() {
        const t = update();
        return {
            guest: { type: $('#guestType').value, name: $('#rName').value.trim(), email: $('#rEmail').value.trim(), phone: $('#rPhone').value.trim(), address: $('#rAddress').value.trim() },
            stay: { checkIn: $('#inDate').value, checkOut: $('#outDate').value, nights: t.n, adults: t.a, children: t.c, purpose: $('#purpose').value, requests: $('#requests').value.trim() },
            units: t.list,
            totals: { subtotal: t.sub, discount: t.disc, tax: t.tax, total: t.total },
            payment: { method: $('#payMethod').value, paid: parseFloat($('#paid').value) || 0, reference: $('#ref').value.trim() }
        };
    }

    async function saveReservation() {
        const err = validate();
        if (err) return toast(err);
        if ($('#guestType').value !== 'Walk-in') return toast('Choose Walk-in. Online customer reservations appear here automatically after they submit on the customer site.');
        const data = collect();
        const method = ({ cash: 'cash', gcash: 'gcash', maya: 'maya', 'bank transfer': 'bank_transfer', 'credit / debit card': 'card' })[$('#payMethod').value.trim().toLowerCase()] || 'pending';
        try {
            const result = await window.UI.api('/admin/walkins', { method: 'POST', body: JSON.stringify({
                guestName: data.guest.name, email: data.guest.email, phone: data.guest.phone,
                checkIn: data.stay.checkIn, checkOut: data.stay.checkOut, adults: data.stay.adults, children: data.stay.children,
                units: data.units.map(room => ({ roomId: room.roomId, roomTypeId: room.roomTypeId })),
                discount: data.totals.discount, amountPaid: data.payment.paid, paymentMethod: method, referenceNumber: data.payment.reference
            }) });
            toast(result.message || 'Walk-in reservation saved.');
            setTimeout(() => { window.location.href = 'reservations.html'; }, 700);
        } catch (error) { toast(error.message); }
    }
    $('#confirm').addEventListener('click', saveReservation);
    $('#draft').addEventListener('click', saveReservation);
    $('#cancel').addEventListener('click', () => {
        if (confirm('Discard this reservation?')) window.location.href = 'admin.html';
    });

    $('#rName').value = ''; $('#rEmail').value = ''; $('#rPhone').value = ''; $('#rAddress').value = '';
    $('#requests').value = ''; $('#paid').value = ''; $('#ref').value = '';
    async function loadFormData() {
        try {
            const data = await window.UI.api('/admin/workspace');
            rooms = (data.rooms || []).filter(room => room.status === 'Available').map(room => ({
                id: String(room.id), roomId: Number(room.id), roomTypeId: Number(room.roomTypeId),
                resortCode: room.resortCode, type: room.category || room.name, unit: room.name,
                cap: Number(room.max || 0), rate: Number(room.rate || 0), img: room.image || '',
                feeAdult: Number(room.entranceFeeAdult || 0), feeChild: Number(room.entranceFeeChild || 0), img: '', avail: true
            }));
            customers = [...new Map((data.guests || []).filter(guest => guest.userId).map(guest => [guest.userId, guest])).values()].map(guest => ({
                name: guest.name, email: guest.email, phone: guest.phone, address: guest.addr || ''
            }));
            $('#customers').innerHTML = customers.map(customer => `<option value="${customer.name}"></option>`).join('');
            renderRooms(); update();
        } catch (error) { $('#roomRows').innerHTML = `<tr><td colspan="6" class="none">${window.UI.esc(error.message)}</td></tr>`; }
    }
    loadFormData();
})();
