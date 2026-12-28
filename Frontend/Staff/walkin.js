(function () {
    const { $, esc, peso, dstr, iso, parse, addD, avatar, pill, stats, listing, rowMenu, toast, api } = UI;
    const resortCode = () => $('#res').value === '0' ? 'wavefront' : $('#res').value === '1' ? 'villa_cruz' : '';
    const statusName = value => ({ checked_in: 'Checked-in', pending_payment: 'Pending Payment', pending: 'Pending', checked_out: 'Checked-out' }[value] || value);
    const statusColor = value => ({ checked_in: 'green', pending_payment: 'orange', pending: 'orange', checked_out: 'gray' }[value] || 'gray');
    let data = [];
    let roomTypes = [];
    let loadingAvailability = false;

    function optionsFor(select, count, start, label) {
        select.innerHTML = Array.from({ length: count }, (_, index) => {
            const value = index + start;
            return `<option value="${value}">${value} ${label}</option>`;
        }).join('');
    }
    optionsFor($('#adults'), 20, 1, 'adult' );
    optionsFor($('#children'), 21, 0, 'child');

    function chosenType() {
        return roomTypes.find(type => String(type.roomTypeId) === $('#type').value) || null;
    }
    function updateEstimate() {
        const type = chosenType();
        const checkIn = $('#inD').value;
        const checkOut = $('#outD').value;
        const nights = checkIn && checkOut && checkOut > checkIn
            ? Math.round((parse(checkOut) - parse(checkIn)) / 86400000) : 0;
        const adults = Number($('#adults').value || 1);
        const children = Number($('#children').value || 0);
        const total = type ? Number(type.rate || 0) * nights + type.entranceFeeAdult * adults + type.entranceFeeChild * children : 0;
        $('#rate').value = type ? Number(type.rate || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00';
        $('#total').value = total.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        $('#amountPaid').max = total.toFixed(2);
        return total;
    }

    async function loadAvailability() {
        const resort = resortCode();
        const checkIn = $('#inD').value;
        const checkOut = $('#outD').value;
        $('#type').innerHTML = '<option value="">Select Room / Cottage Type</option>';
        $('#unit').innerHTML = '<option value="">Select Available Room / Cottage</option>';
        roomTypes = [];
        updateEstimate();
        if (!resort || !checkIn || !checkOut || checkOut <= checkIn || loadingAvailability) return;
        loadingAvailability = true;
        try {
            const query = new URLSearchParams({ resortCode: resort, checkIn, checkOut });
            const result = await api(`/staff/availability?${query}`);
            roomTypes = result.roomTypes || [];
            $('#type').innerHTML = '<option value="">Select Room / Cottage Type</option>' +
                roomTypes.map(type => `<option value="${type.roomTypeId}">${esc(type.roomName)} · ${type.units.length} available</option>`).join('');
            if (!roomTypes.length) toast('No rooms or cottages are available for those dates.');
        } catch (error) {
            toast(error.message);
        } finally {
            loadingAvailability = false;
            updateEstimate();
        }
    }

    function fillUnits() {
        const type = chosenType();
        $('#unit').innerHTML = '<option value="">Select Available Room / Cottage</option>' +
            (type ? type.units.map(unit => `<option value="${unit.roomId}">${esc(unit.label)}</option>`).join('') : '');
        updateEstimate();
    }

    function renderStats() {
        const today = iso(new Date());
        const todayRows = data.filter(row => String(row.check_in).slice(0, 10) === today);
        const checkedIn = data.filter(row => row.status === 'checked_in').length;
        const pending = data.filter(row => row.status === 'pending_payment' || row.status === 'pending').length;
        const paidToday = data.filter(row => String(row.created_at).slice(0, 10) === today)
            .reduce((sum, row) => sum + Number(row.amount_paid || 0), 0);
        $('#stats').innerHTML = stats([
            ['👥', 'green', "Today's Arrivals", todayRows.length, 'Bookings checking in today'],
            ['🛏️', 'blue', 'Checked-in', checkedIn, 'Walk-in guests currently staying'],
            ['⏱', 'orange', 'Payment Due', pending, 'Walk-in bookings with balance due'],
            ['₱', 'purple', "Today's Collections", peso(paidToday, 2), 'Verified walk-in payments']
        ]);
    }

    const filtered = () => {
        const query = $('#q').value.trim().toLowerCase();
        const status = $('#fSt').value;
        return data.filter(row => (status === 'all' || statusName(row.status) === status) &&
            (!query || `${row.guest_name} ${row.phone} ${row.email || ''} ${row.room_name}`.toLowerCase().includes(query)));
    };
    const list = listing({
        tbody: '#rows', showing: '#showing', pager: '#pager', perSel: '#per', noun: 'walk-in bookings', cols: 10,
        data: filtered,
        row: (row, index) => `<tr><td>${index + 1}</td><td><div class="who">${avatar(row.guest_name)}<div><b>${esc(row.guest_name)}</b><small>${esc(row.phone)}${row.email ? `<br>${esc(row.email)}` : ''}</small></div></div></td>
            <td>${row.resort_code === 'villa_cruz' ? '🍃 Villa Cruz' : '🌴 Wavefront'}</td><td>${dstr(parse(String(row.check_in).slice(0, 10)))}</td>
            <td>${dstr(parse(String(row.check_out).slice(0, 10)))}</td><td>${Number(row.adults) + Number(row.children)}<small>Adults: ${row.adults}<br>Children: ${row.children}</small></td>
            <td>${esc(row.room_name)}<small>Unit ${row.room_id || '—'}</small></td><td>${peso(row.amount)}<small>${peso(row.amount_paid)} received · ${peso(row.balance_due)} due</small></td>
            <td>${pill(statusName(row.status), statusColor(row.status))}</td><td class="c"><button class="kb" data-id="${row.walkin_id}" aria-label="Actions for ${esc(row.guest_name)}">⋮</button></td></tr>`
    });

    $('#q').addEventListener('input', list.reset);
    $('#fSt').addEventListener('change', list.reset);
    $('#res').addEventListener('change', loadAvailability);
    ['#inD', '#outD'].forEach(selector => $(selector).addEventListener('change', loadAvailability));
    $('#type').addEventListener('change', fillUnits);
    ['#adults', '#children'].forEach(selector => $(selector).addEventListener('change', updateEstimate));
    $('#form').addEventListener('reset', () => setTimeout(defaults, 0));
    $('#newBtn').addEventListener('click', () => { $('#name').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#name').focus(); });

    rowMenu('#rows', id => {
        const row = data.find(item => String(item.walkin_id) === id);
        if (!row) return [];
        const actions = [['view', '👁 View booking']];
        if (row.status === 'pending_payment' || row.status === 'pending') actions.push(['checkin', '✔ Check in guest']);
        if (row.status === 'checked_in') actions.push(['checkout', '⇤ Check out guest']);
        return actions;
    }, async (action, id) => {
        const row = data.find(item => String(item.walkin_id) === id);
        if (!row) return;
        if (action === 'view') {
            toast(`${row.guest_name} · ${row.resort_name} · ${row.room_name} · ${peso(row.balance_due)} balance due`);
            return;
        }
        try {
            const status = action === 'checkin' ? 'checked_in' : 'checked_out';
            await api(`/staff/walkins/${row.walkin_id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
            toast('Walk-in booking updated.');
            await load();
        } catch (error) { toast(error.message); }
    });

    $('#form').addEventListener('submit', async event => {
        event.preventDefault();
        const total = updateEstimate();
        const adultCount = Number($('#adults').value || 0);
        const childCount = Number($('#children').value || 0);
        const amountPaid = Number($('#amountPaid').value || 0);
        const bad = [
            $('#name').value.trim().length < 2 && 'name', !$('#phone').value.trim() && 'phone',
            !resortCode() && 'res', !$('#inD').value && 'inD', !$('#outD').value && 'outD',
            $('#outD').value <= $('#inD').value && 'outD', !$('#type').value && 'type', !$('#unit').value && 'unit',
            adultCount < 1 && 'adults', childCount < 0 && 'children', !(total > 0) && 'type',
            !Number.isFinite(amountPaid) || amountPaid < 0 || amountPaid > total ? 'amountPaid' : false,
            amountPaid > 0 && $('#pay').value === 'pending' ? 'pay' : false
        ].filter(Boolean);
        document.querySelectorAll('#form input, #form select').forEach(element => element.classList.toggle('invalid', bad.includes(element.id)));
        if (bad.length) { $('#' + bad[0]).focus(); return toast('Complete the guest, stay, room and payment fields correctly.'); }

        const button = $('#form [type="submit"]');
        button.disabled = true;
        try {
            const result = await api('/staff/walkins', {
                method: 'POST',
                body: JSON.stringify({
                    guestName: $('#name').value.trim(), phone: $('#phone').value.trim(), email: $('#email').value.trim(),
                    resortCode: resortCode(), roomTypeId: Number($('#type').value), roomId: Number($('#unit').value),
                    checkIn: $('#inD').value, checkOut: $('#outD').value, adults: adultCount, children: childCount,
                    amountPaid, paymentMethod: $('#pay').value, referenceNumber: $('#referenceNumber').value.trim()
                })
            });
            toast(`${result.message} Total ${peso(result.totalAmount)}; balance ${peso(result.balanceDue)}.`);
            $('#form').reset();
            await load();
            await loadAvailability();
        } catch (error) { toast(error.message); }
        finally { button.disabled = false; }
    });

    function defaults() {
        const today = new Date();
        $('#inD').value = iso(today);
        $('#outD').value = iso(addD(today, 1));
        $('#adults').value = '1';
        $('#children').value = '0';
        $('#pay').value = 'pending';
        $('#amountPaid').value = '0';
        $('#rate').value = '0.00';
        $('#total').value = '0.00';
        void loadAvailability();
    }

    async function load() {
        try {
            const response = await api('/staff/walkins');
            data = response.walkins || [];
            renderStats(); list.reset();
        } catch (error) { toast(error.message); }
    }

    defaults();
    load();
})();
