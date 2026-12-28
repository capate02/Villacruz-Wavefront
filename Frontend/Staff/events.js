(function () {
    const { $, esc, parse, iso, pill, resort, tile, staffPhoto, stats, listing, rowMenu, modal, toast, api } = UI;
    const TYPES = ['Party', 'Live Music', 'Wellness', 'Activity', 'Wedding', 'Corporate', 'Conference', 'Food & Dining', 'Cultural', 'Family Event', 'Private Party', 'Special Event'];
    const colors = { Party: 'purple', 'Live Music': 'green', Wellness: 'orange', Activity: 'blue', Wedding: 'purple', Corporate: 'blue', Conference: 'green', 'Food & Dining': 'orange', Cultural: 'green', 'Family Event': 'blue', 'Private Party': 'purple', 'Special Event': 'orange' };
    const icons = { Party: '🎉', 'Live Music': '🎵', Wellness: '🧘', Activity: '🏊', Wedding: '💍', Corporate: '👥', Conference: '🗓', 'Food & Dining': '🍽️', Cultural: '🎭', 'Family Event': '👨‍👩‍👧', 'Private Party': '🎂', 'Special Event': '✨' };
    const statusClass = { Upcoming: 'blue', Ongoing: 'green', Planned: 'purple', Completed: 'gray' };
    const eventResortNames = ['Wavefront Beach Resort', "Villa Cruz Nature's Resort", 'Wavefront & Villa Cruz'];
    let events = [], editId = null;
    const find = id => events.find(item => item.id === Number(id));
    const statusText = value => ({ upcoming: 'Upcoming', ongoing: 'Ongoing', planned: 'Planned', completed: 'Completed' }[String(value).toLowerCase()] || value);
    const statusCode = value => String(value || 'Planned').toLowerCase();
    const dateLabel = event => !event.date ? 'Date to be confirmed' : event.rec === 'Weekly' ? `Every ${parse(event.date).toLocaleDateString('en-US', { weekday: 'long' })}` : parse(event.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const timeLabel = event => event.startTime && event.endTime ? `${to12(event.startTime)} - ${to12(event.endTime)}` : 'Time to be confirmed';
    function to24(value) { const match = String(value || '').match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i); if (!match) return value || ''; return `${String((Number(match[1]) % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0)).padStart(2, '0')}:${match[2]}`; }
    function to12(value) { const [hour, minute] = String(value || '').split(':').map(Number); if (!Number.isFinite(hour) || !Number.isFinite(minute)) return '—'; return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`; }
    const eventType = item => item.details?.eventType || item.category || 'Activity';
    const resortCode = value => Number(value) === 0 ? 'wavefront' : Number(value) === 1 ? 'villa_cruz' : 'wavefront';
    const resortMarkup = item => item.res === 2 ? resort(2) : resort(item.res);

    $('#fTy').innerHTML = '<option value="all">All Types</option>' + TYPES.map(type => `<option value="${esc(type)}">${esc(type)}</option>`).join('');
    $('#eType').innerHTML = TYPES.map(type => `<option value="${esc(type)}">${esc(type)}</option>`).join('');

    function renderSide() {
        const count = status => events.filter(event => event.status === status).length;
        $('#stats').innerHTML = stats([
            ['🗓', 'green', 'Customer Events', events.length, 'Shared with both resort customer sites'],
            ['✔', 'blue', 'Upcoming', count('Upcoming'), 'Published upcoming events'],
            ['⏱', 'orange', 'Ongoing', count('Ongoing'), 'Currently active events'],
            ['📅', 'purple', 'Planned / Completed', count('Planned') + count('Completed'), 'All other event records']
        ]);
        $('#upcoming').innerHTML = events.filter(event => ['Upcoming', 'Ongoing', 'Planned'].includes(event.status)).sort((a, b) => (a.date || '9999-99-99').localeCompare(b.date || '9999-99-99')).slice(0, 4).map(event =>
            `<li>${tile(event.name, icons[event.type] || '🎉', staffPhoto(event.resortCode, event.image, event.name))}<div><b>${esc(event.name)}</b><small>${eventResortNames[event.res]}</small><small>📅 ${esc(event.label)}</small><small>◷ ${esc(event.time)}</small></div></li>`).join('') || '<li class="empty">No upcoming or planned events.</li>';
    }
    const inDate = (event, filter) => {
        if (filter === 'all') return true;
        if (!event.date) return false;
        const today = iso(UI.TODAY), nextWeek = new Date(UI.TODAY); nextWeek.setDate(nextWeek.getDate() + 7);
        if (filter === 'week') return event.date >= today && event.date <= iso(nextWeek);
        if (filter === 'month') return event.date.slice(0, 7) === today.slice(0, 7);
        if (filter === 'future') return event.date >= today;
        return true;
    };
    const filtered = () => {
        const q = $('#q').value.trim().toLowerCase(), r = $('#fRes').value, type = $('#fTy').value, status = $('#fSt').value, date = $('#fDt').value;
        return events.filter(event => (r === 'all' || r === '2' || String(event.res) === r) && (type === 'all' || event.type === type) && (status === 'all' || event.status === status) && inDate(event, date) &&
            (!q || `${event.name} ${event.type} ${event.category} ${eventResortNames[event.res]}`.toLowerCase().includes(q)));
    };
    const L = listing({
        tbody: '#rows', showing: '#showing', pager: '#pager', perSel: '#per', noun: 'events', cols: 9, data: filtered,
        row: event => `<tr><td><div class="en">${tile(event.name, icons[event.type] || '🎉', staffPhoto(event.resortCode, event.image, event.name))}<div><b>${esc(event.name)}</b><small>${esc(event.category || event.type)}</small></div></div></td><td>${resortMarkup(event)}</td><td>${pill(`${icons[event.type] || '🎉'} ${event.type}`, colors[event.type] || 'gray')}</td><td>${esc(event.label)}${event.date ? `<small>${event.rec === 'One-time' ? 'One-time' : `(${event.rec})`}</small>` : ''}</td><td>${esc(event.time)}</td><td>${pill(event.rec, event.rec === 'One-time' ? 'gray' : 'green')}</td><td>${pill(event.status, statusClass[event.status] || 'gray')}</td><td>${event.guests ? `${esc(event.guests)}<small>Guests</small>` : 'Not set'}</td><td><div class="acts"><button class="ab" data-v="${event.id}" aria-label="View ${esc(event.name)}">👁</button><button class="ab" data-e="${event.id}" aria-label="Edit ${esc(event.name)}">✎</button><button class="kb" data-id="${event.id}" aria-label="More">⋮</button></div></td></tr>`
    });
    async function saveStatus(id, status) {
        const event = find(id); if (!event) return;
        try { await api(`/staff/events/${id}`, { method: 'PATCH', body: JSON.stringify(toBody(event, { status })) }); await load(); toast('Event status saved on the customer site.'); }
        catch (error) { toast(error.message); }
    }
    rowMenu('#rows', () => [['Upcoming', '● Mark Upcoming'], ['Ongoing', '● Mark Ongoing'], ['Planned', '● Mark Planned'], ['Completed', '● Mark Completed'], ['del', '🗑 Delete Event']], async (key, id) => {
        if (key === 'del') { const event = find(id); if (!event || !confirm(`Delete ${event.name} from customer pages?`)) return; try { await api(`/staff/events/${id}`, { method: 'DELETE' }); await load(); toast('Event deleted.'); } catch (error) { toast(error.message); } return; }
        saveStatus(id, key);
    });
    ['#q'].forEach(selector => $(selector).addEventListener('input', L.reset)); ['#fRes', '#fTy', '#fSt', '#fDt'].forEach(selector => $(selector).addEventListener('change', L.reset));
    $('#reset').addEventListener('click', () => { $('#q').value = ''; ['#fRes', '#fTy', '#fSt', '#fDt'].forEach(selector => { $(selector).value = 'all'; }); L.reset(); });
    $('#rows').addEventListener('click', event => {
        const view = event.target.closest('[data-v]'), edit = event.target.closest('[data-e]');
        if (view) { const item = find(view.dataset.v); if (item) toast(`${item.name} · ${item.label} · ${item.time}`); }
        if (edit) openForm(find(edit.dataset.e));
    });
    $('#viewAll').addEventListener('click', event => { event.preventDefault(); $('#fSt').value = 'Upcoming'; L.reset(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('#qaCal').addEventListener('click', () => toast('Choose a date filter to review event dates.'));
    $('#qaTypes').addEventListener('click', () => toast('Event type is saved with each public event.'));
    $('#contact').addEventListener('click', () => { window.location.href = 'mailto:events@wavefrontvillacruz.com'; });

    const m = modal($('#fModal'));
    function openForm(event) {
        editId = event ? event.id : null; $('#fTitle').textContent = event ? 'Edit Event' : 'Add Event';
        $('#eName').value = event ? event.name : ''; $('#eRes').value = event ? String(event.res) : '0'; $('#eType').value = event ? event.type : TYPES[0];
        $('#eDate').value = event?.date || ''; $('#eEndDate').value = event?.endDate || event?.date || ''; $('#eDescription').value = event?.description || '';
        $('#eRec').value = event ? event.rec : 'One-time'; $('#eStatus').value = event ? event.status : 'Planned';
        $('#eStart').value = event?.startTime || '09:00'; $('#eEnd').value = event?.endTime || '17:00';
        $('#eMin').value = event?.minGuests || 0; $('#eMax').value = event?.maxGuests || 0;
        document.querySelectorAll('#form .invalid').forEach(node => node.classList.remove('invalid')); m.open(); setTimeout(() => $('#eName').focus(), 30);
    }
    $('#add').addEventListener('click', () => openForm(null)); $('#qaAdd').addEventListener('click', () => openForm(null)); $('#fCancel').addEventListener('click', m.close);
    const toBody = (event, overrides = {}) => ({
        name: overrides.name ?? event.name, category: overrides.category ?? event.category, resortCode: overrides.resortCode ?? resortCode(event.res),
        description: overrides.description ?? event.description ?? '', image: overrides.image ?? event.image ?? 'assets/gallery/48.jpg',
        status: statusCode(overrides.status ?? event.status), startDate: overrides.startDate ?? event.date ?? '', endDate: overrides.endDate ?? event.endDate ?? event.date ?? '',
        startTime: overrides.startTime ?? event.startTime ?? '', endTime: overrides.endTime ?? event.endTime ?? '', recurrence: overrides.recurrence ?? event.rec ?? 'One-time',
        minGuests: overrides.minGuests ?? event.minGuests ?? '', maxGuests: overrides.maxGuests ?? event.maxGuests ?? '', publicVisible: true,
        details: { ...(event.details || {}), eventType: overrides.type ?? event.type ?? 'Party' }
    });
    $('#form').addEventListener('submit', async event => {
        event.preventDefault();
        const name = $('#eName').value.trim(), minGuests = Number($('#eMin').value) || 0, maxGuests = Number($('#eMax').value) || 0;
        const bad = [name.length < 2 && 'eName', maxGuests > 0 && minGuests > maxGuests && 'eMax'].filter(Boolean);
        document.querySelectorAll('#form input').forEach(node => node.classList.toggle('invalid', bad.includes(node.id)));
        if (bad.length) { $('#' + bad[0]).focus(); return toast('Enter an event name and a valid guest range.'); }
        const savedEvent = editId ? events.find(item => item.id === editId) : null;
        const data = toBody({ name, res: Number($('#eRes').value), type: $('#eType').value, category: $('#eType').value, date: $('#eDate').value, endDate: $('#eEndDate').value || $('#eDate').value, description: $('#eDescription').value.trim(), startTime: $('#eStart').value, endTime: $('#eEnd').value, rec: $('#eRec').value, status: $('#eStatus').value, minGuests, maxGuests, guests: minGuests || maxGuests ? `${minGuests} - ${maxGuests}` : '', image: savedEvent?.image || 'assets/gallery/48.jpg', details: savedEvent?.details || {} });
        try {
            await api(editId ? `/staff/events/${editId}` : '/staff/events', { method: editId ? 'PATCH' : 'POST', body: JSON.stringify(data) });
            m.close(); await load(); toast(editId ? 'Event updated on the customer site.' : 'Event added to the customer site.');
        } catch (error) { toast(error.message); }
    });

    async function load() {
        try {
            const data = await api('/staff/events');
            events = (data.items || []).map(item => {
                const type = eventType(item), res = item.resortCode === 'villa_cruz' ? 1 : 0;
                const date = item.startDate || '', rec = item.recurrence || item.details?.recurrence || 'One-time';
                return { ...item, id: Number(item.id), name: item.name, res, type, category: item.category || type, status: statusText(item.status), date, endDate: item.endDate || date, rec,
                    label: dateLabel({ date, rec }), startTime: item.startTime || '', endTime: item.endTime || '', time: timeLabel(item),
                    minGuests: item.minGuests === '' ? 0 : Number(item.minGuests || 0), maxGuests: item.maxGuests === '' ? 0 : Number(item.maxGuests || 0),
                    guests: item.minGuests || item.maxGuests ? `${item.minGuests || 0} - ${item.maxGuests || 0}` : '', details: item.details || {} };
            });
            renderSide(); L.render();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="9" class="empty">${esc(error.message)}</td></tr>`; toast(error.message); }
    }
    load();
})();
