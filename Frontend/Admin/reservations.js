(function () {
    const $ = selector => document.querySelector(selector);
    const PER_PAGE = 8;
    let records = [];
    const resortNames = { wavefront: 'Wavefront Beach Resort', villa: "Villa Cruz Nature's Resort" };
    const filters = { query: '', status: 'all', resort: 'all', from: '', to: '' };
    let page = 1;

    const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
    const money = value => '₱ ' + Number(value).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const dateLabel = value => {
        const [year, month, day] = value.split('-').map(Number);
        return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };
    const statusLabel = status => status.replaceAll('-', ' ').replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase());
    const paymentLabel = item => item.paid === 0 ? 'Pending' : item.paid >= item.amount ? 'Paid' : 'Deposit Paid';

    function renderStats() {
        const confirmed = records.filter(item => item.status === 'confirmed').length;
        const pending = records.filter(item => item.status === 'pending').length;
        const revenue = records.filter(item => item.status !== 'cancelled').reduce((sum, item) => sum + item.amount, 0);
        const cards = [
            ['📅', 'blue', 'Total Reservations', records.length, 'Rooms and cottages held'],
            ['✔', 'green', 'Confirmed', confirmed, 'Ready for arrival'],
            ['⏳', 'orange', 'Pending', pending, 'Awaiting confirmation'],
            ['₱', 'purple', 'Reserved Value', money(revenue), 'Excludes cancelled reservations']
        ];
        $('#stats').innerHTML = cards.map(card => `<div class="card stat">
            <div class="ico ${card[1]}">${card[0]}</div>
            <div><small class="l">${card[2]}</small><b class="num">${card[3]}</b><small class="s">${card[4]}</small></div>
        </div>`).join('');
    }

    function filteredRecords() {
        return records.filter(item => {
            const haystack = `${item.id} ${item.name} ${item.email} ${item.phone} ${item.room}`.toLowerCase();
            return (!filters.query || haystack.includes(filters.query))
                && (filters.status === 'all' || item.status === filters.status)
                && (filters.resort === 'all' || item.resort === filters.resort)
                && (!filters.from || item.checkin >= filters.from)
                && (!filters.to || item.checkin <= filters.to);
        }).sort((a, b) => b.checkin.localeCompare(a.checkin));
    }

    function render() {
        const list = filteredRecords();
        const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
        page = Math.min(page, pages);
        const start = (page - 1) * PER_PAGE;
        const current = list.slice(start, start + PER_PAGE);

        $('#rows').innerHTML = current.length ? current.map(item => `<tr>
            <td><span class="reservation-id">${escapeHTML(item.id)}</span></td>
            <td><div class="guest-cell"><b>${escapeHTML(item.name)}</b><small>${escapeHTML(item.email)}</small></div></td>
            <td><span class="resort-label">${item.resort === 'wavefront' ? '🌊' : '🌿'} ${resortNames[item.resort]}</span></td>
            <td>${escapeHTML(item.room)}</td>
            <td>${dateLabel(item.checkin)}</td>
            <td>${dateLabel(item.checkout)}</td>
            <td class="c">${item.adults + item.children}<small>${item.adults} adults · ${item.children} children</small></td>
            <td class="reservation-amount">${money(item.amount)}</td>
            <td><span class="reservation-payment ${paymentLabel(item).toLowerCase().replace(' ', '-')}">${paymentLabel(item)}</span><small>${money(item.paid)} received</small></td>
            <td class="c"><span class="reservation-status ${item.status}">${statusLabel(item.status)}</span></td>
            <td class="c"><button type="button" class="reservation-view" data-id="${item.id}" aria-label="View reservation ${item.id}">👁</button></td>
        </tr>`).join('') : '<tr><td colspan="11" class="empty">No reservations match your filters.</td></tr>';

        $('#showing').textContent = list.length
            ? `Showing ${start + 1} to ${start + current.length} of ${list.length} reservations`
            : 'Showing 0 reservations';
        const pageItems = pages <= 5 ? Array.from({ length: pages }, (_, index) => index + 1)
            : page <= 3 ? [1, 2, 3, '…', pages]
                : page >= pages - 2 ? [1, '…', pages - 2, pages - 1, pages]
                    : [1, '…', page - 1, page, page + 1, '…', pages];
        $('#pager').innerHTML = `<button class="pg" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>`
            + pageItems.map(value => value === '…' ? '<span class="dots">…</span>' : `<button class="pg ${value === page ? 'on' : ''}" data-page="${value}">${value}</button>`).join('')
            + `<button class="pg" data-page="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next page">›</button>`;
    }

    function readFilters() {
        filters.query = $('#search').value.trim().toLowerCase();
        filters.status = $('#statusFilter').value;
        filters.resort = $('#resortFilter').value;
        filters.from = $('#fromDate').value;
        filters.to = $('#toDate').value;
        page = 1;
    }

    function openDetails(item) {
        $('#detailsTitle').textContent = `Reservation ${item.id}`;
        const details = [
            ['Guest', item.name],
            ['Email', item.email],
            ['Contact', item.phone],
            ['Resort', resortNames[item.resort]],
            ['Room / Cottage', item.room],
            ['Check-in', dateLabel(item.checkin)],
            ['Check-out', dateLabel(item.checkout)],
            ['Guests', `${item.adults} adults, ${item.children} children`],
            ['Reservation Total', money(item.amount)],
            ['Payment Status', paymentLabel(item)],
            ['Amount Received', money(item.paid)],
            ['Balance Due', money(item.amount - item.paid)],
            ['Status', statusLabel(item.status)]
        ];
        $('#detailsBody').innerHTML = details.map(([label, value]) =>
            `<div><dt>${label}</dt><dd>${escapeHTML(value)}</dd></div>`).join('');
        $('#detailsModal').hidden = false;
        $('#closeDetails').focus();
    }

    $('#search').addEventListener('input', () => { readFilters(); render(); });
    $('#statusFilter').addEventListener('change', () => { readFilters(); render(); });
    $('#resortFilter').addEventListener('change', () => { readFilters(); render(); });
    $('#fromDate').addEventListener('change', () => { readFilters(); render(); });
    $('#toDate').addEventListener('change', () => { readFilters(); render(); });
    $('#clearFilters').addEventListener('click', () => {
        $('#search').value = '';
        $('#statusFilter').value = 'all';
        $('#resortFilter').value = 'all';
        $('#fromDate').value = '';
        $('#toDate').value = '';
        readFilters();
        render();
    });
    $('#pager').addEventListener('click', event => {
        const button = event.target.closest('button[data-page]');
        if (!button || button.disabled) return;
        page = Number(button.dataset.page);
        render();
    });
    $('#rows').addEventListener('click', event => {
        const button = event.target.closest('.reservation-view');
        if (!button) return;
        const item = records.find(record => record.id === button.dataset.id);
        if (item) openDetails(item);
    });

    const modal = $('#detailsModal');
    const closeModal = () => { modal.hidden = true; };
    $('#closeDetails').addEventListener('click', closeModal);
    modal.addEventListener('click', event => { if (event.target === modal) closeModal(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !modal.hidden) closeModal(); });

    $('#exportBtn').addEventListener('click', () => {
        const list = filteredRecords();
        if (!list.length) {
            window.UI.toast('No reservations to export.');
            return;
        }
        const columns = ['Reservation ID', 'Guest Name', 'Email', 'Phone', 'Resort', 'Room / Cottage', 'Check-in', 'Check-out', 'Adults', 'Children', 'Reservation Total', 'Amount Received', 'Payment Status', 'Reservation Status'];
        const rows = list.map(item => [item.id, item.name, item.email, item.phone, resortNames[item.resort], item.room, item.checkin, item.checkout, item.adults, item.children, item.amount.toFixed(2), item.paid.toFixed(2), paymentLabel(item), statusLabel(item.status)]);
        const csv = [columns, ...rows].map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n');
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'reservations.csv';
        link.click();
        URL.revokeObjectURL(url);
        window.UI.toast(`Exported ${list.length} reservation${list.length === 1 ? '' : 's'}.`);
    });

    const now = new Date();
    $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });
    async function loadReservations() {
        try {
            const data = await window.UI.api('/admin/workspace');
            records = (data.reservations || []).map(item => ({
                id: item.reference, dbId: item.id, source: item.source,
                name: item.guestName || 'Guest', email: item.email || '', phone: item.phone || '',
                resort: item.resortCode === 'villa_cruz' ? 'villa' : 'wavefront', room: item.roomName || '',
                checkin: item.checkIn, checkout: item.checkOut, adults: Number(item.adults || 0), children: Number(item.children || 0),
                amount: Number(item.total || 0), paid: Number(item.paid || 0),
                status: ['pending_payment', 'pending_verification'].includes(item.status) ? 'pending'
                    : item.status === 'expired' ? 'cancelled' : item.status.replaceAll('_', '-')
            }));
            renderStats();
            render();
        } catch (error) {
            $('#rows').innerHTML = `<tr><td colspan="11" class="empty">${escapeHTML(error.message)}</td></tr>`;
            $('#stats').innerHTML = '';
        }
    }
    loadReservations();
})();
