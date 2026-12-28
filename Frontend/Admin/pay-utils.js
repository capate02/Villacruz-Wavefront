window.PAY = (function () {
    const $ = s => document.querySelector(s);
    const peso = n => '₱ ' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    const pad = (n, l) => String(n).padStart(l, '0');
    const fmtDate = iso => {
        const [y, m, d] = iso.split('-').map(Number);
        return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    };

    function toast(msg) {
        const t = $('#toast'); t.textContent = msg; t.classList.add('show');
        clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800);
    }

    const methods = {
        gcash: { label: 'GCash', icon: '<span class="mi gcash">G</span>' },
        maya: { label: 'Maya', icon: '<span class="mi maya">maya</span>' },
        visa: { label: 'Visa', icon: '<span class="mi visa">VISA</span>' },
        mc: { label: 'Credit Card', icon: '<span class="mi mc"><i></i><i></i></span>' },
        bank: { label: 'Bank Transfer', icon: '<span class="mi bank">🏛️</span>' },
        cash: { label: 'Cash (On-site)', icon: '<span class="mi cash">👛</span>' },
        other: { label: 'Other', icon: '<span class="mi gen">💳</span>' }
    };

    function pagerHTML(page, pages) {
        const list = pages <= 5 ? Array.from({ length: pages }, (_, i) => i + 1)
            : page <= 3 ? [1, 2, 3, '…', pages]
                : page >= pages - 2 ? [1, '…', pages - 2, pages - 1, pages]
                    : [1, '…', page - 1, page, page + 1, '…', pages];
        return `<button class="pg" data-p="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous">‹</button>` +
            list.map(p => p === '…' ? '<span class="dots">…</span>' : `<button class="pg ${p === page ? 'on' : ''}" data-p="${p}">${p}</button>`).join('') +
            `<button class="pg" data-p="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next">›</button>`;
    }

    function download(name, rows) {
        const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = name; a.click(); URL.revokeObjectURL(a.href);
    }

    // Top bar date
    const now = new Date();
    $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });

    return { $, peso, esc, cap, pad, fmtDate, toast, methods, pagerHTML, download };
})();