(function () {
    const { $, esc, toast, methods, pagerHTML } = PAY;
    const PER_PAGE = 8;

    /* Methods are loaded from the API's supported payment types. */
    let list = [];
    let selId = null, editId = null, page = 1;
    const f = { q: '', status: 'all' };

    const types = ['E-Wallet', 'Card', 'Bank', 'Cash', 'Online'];
    const typeClass = { 'E-Wallet': 'ewallet', Card: 'card', Bank: 'bank', Cash: 'cash', Online: 'online' };
    const typeColor = { 'E-Wallet': '#3b82f6', Card: '#a855f7', Bank: '#5cb87a', Cash: '#fbbf24', Online: '#fb7c5c' };
    const isOnline = t => ['E-Wallet', 'Card', 'Online'].includes(t);
    const feeText = m => m.feeType === 'percent' ? m.fee.toFixed(2) + '%' : 'PHP ' + m.fee.toFixed(2);
    const icon = m => (methods[m.key] || methods.other).icon;

    /* ---------- Stats ---------- */
    function renderStats() {
        const total = list.length, act = list.filter(m => m.status === 'active').length, onl = list.filter(m => isOnline(m.type)).length;
        const pct = v => (total ? Math.round(v / total * 100) : 0) + '% of total';
        $('#stats').innerHTML = [
            ['💳', 'green', 'Total Methods', total, 'All payment methods'],
            ['✔', 'blue', 'Active Methods', act, pct(act)],
            ['⏸', 'orange', 'Inactive Methods', total - act, pct(total - act)],
            ['🧾', 'purple', 'Online Methods', onl, pct(onl)]
        ].map(c => `<div class="card stat"><div class="ico ${c[1]}">${c[0]}</div>
      <div><small class="l">${c[2]}</small><b class="num">${c[3]}</b><small class="s">${c[4]}</small></div></div>`).join('');
    }

    /* ---------- Table ---------- */
    function filtered() {
        return list.filter(m => (f.status === 'all' || m.status === f.status) &&
            (!f.q || (m.name + ' ' + m.provider + ' ' + m.detail + ' ' + m.type).toLowerCase().includes(f.q)));
    }
    function renderTable() {
        const items = filtered(), pages = Math.max(1, Math.ceil(items.length / PER_PAGE));
        page = Math.min(page, pages);
        const start = (page - 1) * PER_PAGE, slice = items.slice(start, start + PER_PAGE);

        $('#rows').innerHTML = slice.length ? slice.map(m => `
      <tr data-id="${m.id}" class="${m.id === selId ? 'sel' : ''}">
        <td><div class="pmn">${icon(m)}${esc(m.name)}</div></td>
        <td><span class="tg ${typeClass[m.type]}">${m.type}</span></td>
        <td><span class="p1">${esc(m.provider)}</span><span class="p2">${esc(m.detail)}</span></td>
        <td class="c"><span class="pill ${m.status}">${m.status === 'active' ? 'Active' : 'Inactive'}</span></td>
        <td class="c">${feeText(m)}</td>
        <td class="c">${m.transactions} records</td>
      </tr>`).join('') : '<tr><td colspan="6" class="empty">No payment methods found.</td></tr>';

        $('#showing').textContent = items.length ? `Showing ${start + 1} to ${start + slice.length} of ${items.length} payment methods` : 'Showing 0 payment methods';
        $('#pager').innerHTML = pagerHTML(page, pages);
    }

    /* ---------- Details panel ---------- */
    function renderDetails() {
        const m = list.find(x => x.id === selId);
        if (!m) {
            $('#details').innerHTML = `<p class="hint" style="margin-top:-8px">Select a payment method to view details.</p>
        <div class="empty-det"><div class="circle">💳</div>No payment method selected</div>`;
            return;
        }
        $('#details').innerHTML = `
      <div class="dh">${icon(m)}<div><b>${esc(m.name)}</b><span class="tg ${typeClass[m.type]}">${m.type}</span></div></div>
      <dl class="dl">
        <div><dt>Status</dt><dd><span class="pill ${m.status}">${m.status === 'active' ? 'Active' : 'Inactive'}</span></dd></div>
        <div><dt>Provider</dt><dd>${esc(m.provider)}</dd></div>
        <div><dt>Details</dt><dd>${esc(m.detail)}</dd></div>
        <div><dt>Transaction Fee</dt><dd>${feeText(m)}</dd></div>
        <div><dt>Visible to Guests</dt><dd>${m.status === 'active' ? 'Yes' : 'No'}</dd></div>
      </dl>
      <div class="dbtn"><small>Method availability is controlled by the payment integration.</small></div>`;
    }

    /* ---------- Types donut ---------- */
    function renderTypes() {
        const total = list.length;
        const counts = types.map(t => [t, list.filter(m => m.type === t).length]);
        let acc = 0;
        const stops = counts.filter(c => c[1]).map(c => { const a = acc; acc += c[1] / total * 100; return `${typeColor[c[0]]} ${a}% ${acc}%`; });
        $('#donut').style.background = total ? `conic-gradient(${stops.join(',')})` : '#e5e8ed';
        $('#typeList').innerHTML = counts.map(c =>
            `<li><i style="background:${typeColor[c[0]]}"></i><span>${c[0]}</span><b>${c[1]} (${total ? (c[1] / total * 100).toFixed(1) : 0}%)</b></li>`).join('');
    }

    const renderAll = () => { renderStats(); renderTable(); renderDetails(); renderTypes(); };

    /* ---------- Events ---------- */
    $('#search').addEventListener('input', e => { f.q = e.target.value.trim().toLowerCase(); page = 1; renderTable(); });
    $('#statusFilter').addEventListener('change', e => { f.status = e.target.value; page = 1; renderTable(); });
    $('#filterBtn').addEventListener('click', () => { page = 1; renderTable(); const n = filtered().length; toast(`${n} payment method${n === 1 ? '' : 's'} found`); });
    $('#pager').addEventListener('click', e => { const b = e.target.closest('.pg'); if (!b || b.disabled) return; page = +b.dataset.p; renderTable(); });

    $('#rows').addEventListener('click', e => {
        const btn = e.target.closest('.ab');
        const id = btn ? +btn.dataset.id : +(e.target.closest('tr') || {}).dataset?.id;
        const m = list.find(x => x.id === id); if (!m) return;
        if (btn && btn.dataset.act === 'edit') return toast('Payment provider settings are managed by the payment integration.');
        if (btn && btn.dataset.act === 'del') {
            return toast('Payment methods are configured in the payment integration.');
        }
        selId = m.id; renderTable(); renderDetails();
    });

    $('#details').addEventListener('click', e => {
        const b = e.target.closest('[data-d]'); if (!b) return;
        const m = list.find(x => x.id === selId); if (!m) return;
        return toast('Payment method availability is controlled by the payment integration.');
    });

    /* ---------- Add / edit modal ---------- */
    const modal = $('#modal');
    function openModal(m) {
        editId = m ? m.id : null;
        $('#fTitle').textContent = m ? 'Edit Payment Method' : 'Add Payment Method';
        $('#mName').value = m ? m.name : ''; $('#mType').value = m ? m.type : 'E-Wallet';
        $('#mStatus').value = m ? m.status : 'active'; $('#mProvider').value = m ? m.provider : '';
        $('#mDetail').value = m ? m.detail : ''; $('#mFee').value = m ? m.fee : '';
        $('#mFeeType').value = m ? m.feeType : 'percent';
        $('#mName').classList.remove('invalid');
        modal.hidden = false; setTimeout(() => $('#mName').focus(), 30);
    }
    const closeModal = () => { modal.hidden = true; };
    $('#addBtn').addEventListener('click', () => toast('Payment methods are controlled by the configured payment integration.'));
    $('#fCancel').addEventListener('click', closeModal);
    modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });
    $('#mName').addEventListener('input', e => e.target.classList.remove('invalid'));

    $('#form').addEventListener('submit', e => {
        e.preventDefault();
        closeModal();
        toast('Payment method setup is managed by the payment integration.');
    });

    async function loadMethods() {
        try {
            const data = await window.UI.api('/admin/workspace');
            const labels = { gcash: ['GCash', 'E-Wallet', 'Mobile Wallet'], maya: ['Maya', 'E-Wallet', 'Mobile Wallet'], bank_transfer: ['Bank Transfer', 'Bank', 'Bank payment'], card: ['Credit / Debit Card', 'Card', 'Card payment'], cash: ['Cash (On-site)', 'Cash', 'Front desk'] };
            const counts = new Map();
            (data.payments || []).forEach(payment => { const key = ({ credit_card: 'card', debit_card: 'card', onsite_cash: 'cash' })[String(payment.paymentMethod || '').toLowerCase()] || String(payment.paymentMethod || '').toLowerCase(); counts.set(key, (counts.get(key) || 0) + 1); });
            list = (data.paymentMethods || []).map((key, index) => { const info = labels[key] || [key, 'Online', 'Recorded payment']; return { id: index + 1, key: ({ bank_transfer: 'bank', card: 'visa' })[key] || key, name: info[0], type: info[1], provider: info[0], detail: info[2], status: 'active', fee: 0, feeType: 'flat', transactions: counts.get(key) || 0 }; });
            selId = list[0]?.id || null; renderAll();
        } catch (error) { $('#rows').innerHTML = `<tr><td colspan="6" class="empty">${esc(error.message)}</td></tr>`; }
    }
    loadMethods();
})();
