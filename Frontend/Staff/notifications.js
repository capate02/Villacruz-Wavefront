(function () {
    const { $, esc, peso, num, pill, stats, listing, toast, api } = UI;
    const TC = { Reservation: 'green', 'Walk-in Guest': 'blue', Payment: 'orange', Event: 'purple', Maintenance: 'green', 'Rooms & Cottages': 'blue', Review: 'yellow' };
    const TI = { Reservation: '📅', 'Walk-in Guest': '👥', Payment: '$', Event: '🎉', Maintenance: '🔧', 'Rooms & Cottages': '🛏️', Review: '⭐' };
    let items = [];
    let summary = { total: 0, unread: 0, read: 0, updates: 0 };
    let selectedId = null;
    let saving = false;
    const typeOptions = Object.keys(TC);
    const formatTime = value => {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? { time: '—', date: '—' } : {
            time: date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
            date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        };
    };
    const showInfo = (label, value) => {
        if (typeof value === 'number' && /amount/i.test(label)) return peso(value, 2);
        return value == null || value === '' ? '—' : String(value);
    };

    $('#fTy').innerHTML = '<option value="all">All Types</option>' + typeOptions.map(type => `<option value="${esc(type)}">${esc(type)}</option>`).join('');
    const selected = () => items.find(item => item.id === selectedId) || null;
    const filtered = () => {
        const type = $('#fTy').value, priority = $('#fPr').value;
        return items.filter(item => (type === 'all' || item.type === type) && (priority === 'all' || item.priority === priority));
    };
    function renderStats() {
        $('#stats').innerHTML = stats([
            ['🔔', 'green', 'All Notifications', num(summary.total), 'Current activity and updates'],
            ['✉️', 'blue', 'Unread', num(summary.unread), 'Need your attention'],
            ['➤', 'orange', 'Updates', num(summary.updates), 'Events, maintenance and reviews'],
            ['✔', 'purple', 'Read', num(summary.read), 'Already viewed']
        ]);
        if (window.WVR) WVR.setUnread(summary.unread);
    }
    const L = listing({
        tbody: '#list', showing: '#showing', pager: '#pager', perSel: '#per', noun: 'notifications', per: 10,
        data: filtered,
        empty: '<li class="empty" style="display:block">No notifications match this filter.</li>',
        row: item => {
            const when = formatTime(item.createdAt);
            return `<li class="${item.isRead ? '' : 'unread'} ${item.id === selectedId ? 'sel' : ''}" data-id="${esc(item.id)}">
                <span class="dot"></span><span class="ib ${TC[item.type] || 'blue'}">${TI[item.type] || '🔔'}</span>
                <div><b>${esc(item.title)}</b><p>${esc(item.message)}</p>${pill(item.type, TC[item.type] || 'blue')}</div>
                <time>${esc(when.time)}<small>${esc(when.date)}</small></time><span class="go">›</span></li>`;
        }
    });
    function renderDetail() {
        const item = selected();
        if (!item) {
            $('#detail').innerHTML = '<h3>Notification Details</h3><p class="empty">Select a notification to view its details.</p>';
            return;
        }
        const when = formatTime(item.createdAt);
        const info = Array.isArray(item.info) ? item.info : [];
        $('#detail').innerHTML = `<div class="dh"><h3>Notification Details</h3><button class="x" id="close" aria-label="Close">✕</button></div>
            <div class="hd"><span class="ib ${TC[item.type] || 'blue'}">${TI[item.type] || '🔔'}</span><div><b>${esc(item.title)}</b>${pill(item.type, TC[item.type] || 'blue')}<p>${esc(item.message)}</p></div></div>
            <dl class="kv">${info.map(row => `<div><dt>${esc(row[0])}</dt><dd>${esc(showInfo(row[0], row[1]))}</dd></div>`).join('')}</dl>
            <div class="when">📅 &nbsp;${esc(when.date)} at ${esc(when.time)}</div>
            <h4>Actions</h4><div class="acts2"><a class="btn solid" href="${esc(item.link || 'dashboard.html')}">${esc(item.action || 'View Details')} <span>→</span></a>
            <button class="btn ghost" id="markOne" ${item.isRead ? 'disabled' : ''}>${item.isRead ? 'Already Read' : 'Mark as Read'} <span>✓</span></button></div>`;
        $('#close').onclick = () => { selectedId = null; L.render(); renderDetail(); };
        $('#markOne').onclick = () => markOne(item);
    }
    function render() {
        renderStats();
        L.render();
        renderDetail();
    }
    async function load(showToast = false) {
        $('#refresh').disabled = true;
        try {
            const data = await api('/staff/notifications');
            items = Array.isArray(data.notifications) ? data.notifications : [];
            summary = data.summary || { total: items.length, unread: items.filter(item => !item.isRead).length, read: items.filter(item => item.isRead).length, updates: 0 };
            if (!items.some(item => item.id === selectedId)) selectedId = items[0]?.id || null;
            render();
            if (showToast) toast('Notifications refreshed');
        } catch (error) { toast(error.message); }
        finally { $('#refresh').disabled = false; }
    }
    async function markOne(item) {
        if (saving || item.isRead) return;
        saving = true;
        try {
            await api(`/staff/notifications/${encodeURIComponent(item.id)}/read`, { method: 'PATCH' });
            await load();
            toast('Marked as read');
        } catch (error) { toast(error.message); }
        finally { saving = false; }
    }
    $('#list').addEventListener('click', event => {
        const row = event.target.closest('li[data-id]');
        if (!row) return;
        selectedId = row.dataset.id;
        L.render(); renderDetail();
    });
    const applyFilter = () => {
        if (selectedId && !filtered().some(item => item.id === selectedId)) selectedId = null;
        L.reset(); renderDetail();
    };
    $('#fTy').addEventListener('change', applyFilter);
    $('#fPr').addEventListener('change', applyFilter);
    $('#markAll').addEventListener('click', async () => {
        if (saving || !summary.unread) return;
        saving = true; $('#markAll').disabled = true;
        try {
            await api('/staff/notifications/read-all', { method: 'PATCH' });
            await load();
            toast('All notifications marked as read');
        } catch (error) { toast(error.message); }
        finally { saving = false; $('#markAll').disabled = false; }
    });
    $('#refresh').addEventListener('click', () => load(true));
    load();
})();
