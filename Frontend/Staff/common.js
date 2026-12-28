window.UI = (function () {
    const $ = s => document.querySelector(s);
    const num = n => Number(n).toLocaleString('en-US');
    const peso = (n, d = 0) => '₱ ' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: d, maximumFractionDigits: d });
    const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const pad = (n, l = 2) => String(n).padStart(l, '0');

    const TODAY = new Date();
    const dstr = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
    const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    async function api(path, options = {}) {
        let token = '';
        let user = null;
        try {
            token = localStorage.getItem('wf_token') || '';
            user = JSON.parse(localStorage.getItem('wf_user') || 'null');
        } catch { /* The API will return a useful authentication error. */ }
        if (!token || !['staff', 'admin'].includes(user?.role)) {
            window.location.replace('../login.html');
            throw new Error('Please log in with a staff or admin account.');
        }

        const response = await fetch(`${window.WavefrontApi.base}${path}`, {
            ...options,
            headers: {
                ...(options.body ? { 'Content-Type': 'application/json' } : {}),
                Authorization: `Bearer ${token}`,
                ...(options.headers || {})
            }
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            if (response.status === 401) {
                try { localStorage.removeItem('wf_token'); localStorage.removeItem('wf_user'); } catch { }
                window.location.replace('../login.html');
            }
            throw new Error(data.message || 'The staff request could not be completed.');
        }
        return data;
    }

    const NAMES = ['Elena Cruz', 'Paolo Bautista', 'Grace Ramos', 'Dennis Uy', 'Carla Soriano', 'Miguel Torres', 'Jasmine Co', 'Noel Aquino', 'Rhea Padilla', 'Victor Lee', 'Hannah Go', 'Ramon Diaz', 'Sofia Navarro', 'Luis Flores', 'Bianca Castro', 'Gabriel Mendoza'];
    const tints = [['#efe9fd', '#7c3aed'], ['#e6eefe', '#2563eb'], ['#e3f3e8', '#14803f'], ['#fdf0d9', '#d97706'], ['#fdeaea', '#dc2626'], ['#dff4f1', '#0d9488']];
    const hash = s => [...s].reduce((a, c) => a + c.charCodeAt(0), 0);
    const initials = n => n.split(/[\s&-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const avatar = (n, c) => { const t = tints[hash(n) % tints.length]; return `<span class="av ${c || ''}" style="background:${t[0]};color:${t[1]}">${esc(initials(n))}</span>`; };
    const pill = (t, c) => `<span class="pill pl-${c}">${esc(t)}</span>`;
    const RES = [['Wavefront', 'Beach Resort', '🌴'], ['Villa Cruz', "Nature's Resort", '🍃'], ['Wavefront &', 'Villa Cruz', '🌴']];
    const resort = i => `<div class="rs"><span class="ri">${RES[i][2]}</span><span>${RES[i][0]}<br>${RES[i][1]}</span></div>`;
    const grads = [['#f59e0b', '#7c3aed'], ['#2563eb', '#0d9488'], ['#14803f', '#0f5a32'], ['#dc2626', '#f59e0b'], ['#7c3aed', '#2563eb'], ['#0d9488', '#14803f']];
    const staffPhoto = (resortCode, imagePath, label = '') => {
        const path = String(imagePath || '').replace(/\\/g, '/').replace(/^\/+/, '');
        if (resortCode === 'villa_cruz') {
            if (/^assets\/gallery\/[a-z0-9_.-]+$/i.test(path)) return `../Client/Villacruz/${path}`;
            const name = String(label || '').toLowerCase();
            const photo = name.includes('function hall') || name.includes('conference') || name.includes('meeting') ? '57.jpg'
                : name.includes('nipa') ? '52.jpg'
                    : name.includes('day rent') && name.includes('big') ? '11.jpg'
                        : name.includes('day rent') && name.includes('small') ? '42.jpg'
                            : name.includes('spa') ? '33.jpg'
                                : name.includes('eco house') ? '43.jpg'
                                    : name.includes('overnight cottage') ? '1.jpg'
                                        : name.includes('family room') ? '42.jpg'
                                            : name.includes('villa') ? '34.jpg'
                                                : name.includes('pool') || name.includes('swimming') ? '50.jpg'
                                                    : name.includes('pavilion') || name.includes('gathering') ? '52.jpg'
                                                        : name.includes('dining') ? '51.jpg'
                                                            : name.includes('garden') || name.includes('grounds') ? '47.jpg'
                                                                : name.includes('wedding') ? '47.jpg'
                                                                    : name.includes('night') ? '49.jpg'
                                                                        : name.includes('birthday') ? '55.jpg'
                                                                            : '42.jpg';
            return `../Client/Villacruz/assets/gallery/${photo}`;
        }
        if (resortCode !== 'wavefront') return '';
        const name = String(label || '').toLowerCase();
        const photo = name.includes('wedding') ? 'weeding ven.jpg'
            : name.includes('night') ? 'party night.jpg'
                : name.includes('party') || name.includes('birthday') || name.includes('team building') ? 'beach party.jpg'
                    : name.includes('function') || name.includes('conference') || name.includes('hall') ? 'hall.jpg'
                        : name.includes('activity') || name.includes('rides') ? 'rides.jpg'
                            : name.includes('gazebo') ? 'gazebo cottage.jpg'
                                : name.includes('small cottage') ? 'small cottages.jpg'
                                    : name.includes('cottage') || name.includes('family') ? 'big cottages.jpg'
                                        : name.includes('room') || name.includes('villa') ? 'front view.jpg'
                                            : name.includes('beach') || name.includes('pool') || name.includes('dining') ? 'sea side.jpg' : '4.jpg';
        return `../Images/Wavefront/${encodeURIComponent(photo)}`;
    };
    const tile = (name, emoji, photoUrl = '') => {
        if (photoUrl) return `<span class="tile photo-tile"><img src="${esc(photoUrl)}" alt="" loading="lazy"></span>`;
        const g = grads[hash(name) % 6];
        return `<span class="tile" style="background:linear-gradient(135deg,${g[0]},${g[1]})">${emoji}</span>`;
    };

    /* Evenly spread a fixed mix of values: mix([['A',70],['B',16]]) -> i => value */
    const mix = spec => {
        const a = []; spec.forEach(([v, c]) => { for (let i = 0; i < c; i++) a.push(v); });
        const g = (x, y) => (y ? g(y, x % y) : x); let m = 7; while (g(m, a.length) !== 1) m++;
        return i => a[(i * m) % a.length];
    };
    const nice = m => { const p = Math.pow(10, Math.floor(Math.log10(m || 1))); const x = [0.2, 0.25, 0.5, 1, 2, 2.5, 5].find(k => m / (k * p) <= 5); const s = x * p; return { step: s, max: Math.ceil(m / s) * s }; };

    function toast(msg) {
        const t = $('#toast'); if (!t) return;
        t.textContent = msg; t.classList.add('show');
        clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800);
    }
    const stats = a => a.map(c => `<div class="card stat t-${c[1]}"><div class="ico">${c[0]}</div><div><small class="l">${c[2]}</small><b class="num">${c[3]}</b><small class="s">${c[4]}</small></div></div>`).join('');

    function pagerHTML(page, pages) {
        const list = pages <= 5 ? Array.from({ length: pages }, (_, i) => i + 1)
            : page <= 3 ? [1, 2, 3, 4, '…', pages] : page >= pages - 2 ? [1, '…', pages - 3, pages - 2, pages - 1, pages]
                : [1, '…', page - 1, page, page + 1, '…', pages];
        return `<button class="pg" data-p="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous">‹</button>` +
            list.map(p => p === '…' ? '<span class="dots">…</span>' : `<button class="pg ${p === page ? 'on' : ''}" data-p="${p}">${p}</button>`).join('') +
            `<button class="pg" data-p="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next">›</button>`;
    }

    /* Paged list: table body (or any container) + "Showing…" + pager + per-page select */
    function listing(c) {
        let page = 1, per = c.per || 10;
        const sel = c.perSel && $(c.perSel);
        if (sel) {
            sel.innerHTML = [5, 10, 20, 50].map(n => `<option value="${n}" ${n === per ? 'selected' : ''}>${n} / page</option>`).join('');
            sel.onchange = () => { per = +sel.value; page = 1; render(); };
        }
        function render() {
            const list = c.data(), pages = Math.max(1, Math.ceil(list.length / per));
            page = Math.min(page, pages);
            const s = (page - 1) * per, part = list.slice(s, s + per);
            $(c.tbody).innerHTML = part.length ? part.map((x, i) => c.row(x, s + i)).join('')
                : (c.empty || `<tr><td colspan="${c.cols}" class="empty">No ${c.noun} found.</td></tr>`);
            $(c.showing).textContent = list.length ? `Showing ${s + 1} to ${s + part.length} of ${num(list.length)} ${c.noun}` : `Showing 0 ${c.noun}`;
            $(c.pager).innerHTML = pagerHTML(page, pages);
            if (c.after) c.after(list);
        }
        $(c.pager).addEventListener('click', e => { const b = e.target.closest('.pg'); if (!b || b.disabled) return; page = +b.dataset.p; render(); });
        return { render, reset: () => { page = 1; render(); } };
    }

    /* ⋮ row menu */
    function rowMenu(root, getItems, onPick) {
        let pop = document.querySelector('.pop');
        if (!pop) { pop = document.createElement('ul'); pop.className = 'pop'; pop.hidden = true; document.body.appendChild(pop); }
        $(root).addEventListener('click', e => {
            const b = e.target.closest('.kb'); if (!b) return;
            e.stopPropagation();
            const id = b.dataset.id;
            pop.innerHTML = getItems(id).map(i => `<li data-k="${i[0]}">${i[1]}</li>`).join('');
            const r = b.getBoundingClientRect();
            pop.style.top = (r.bottom + window.scrollY + 4) + 'px';
            pop.style.left = Math.max(8, r.right + window.scrollX - 190) + 'px';
            pop.hidden = false;
            pop.onclick = ev => { const li = ev.target.closest('li'); if (li) { pop.hidden = true; onPick(li.dataset.k, id); } };
        });
        document.addEventListener('click', () => { pop.hidden = true; });
    }

    function modal(el) {
        const close = () => { el.hidden = true; };
        el.addEventListener('click', e => { if (e.target === el) close(); });
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !el.hidden) close(); });
        return { open: () => { el.hidden = false; }, close };
    }

    function donut(el, parts) {
        const t = parts.reduce((s, p) => s + p[0], 0) || 1; let a = 0;
        el.style.background = 'conic-gradient(' + parts.filter(p => p[0]).map(p => { const s = a; a += p[0] / t * 100; return `${p[1]} ${s}% ${a}%`; }).join(',') + ')';
    }

    function download(name, rows) {
        const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = name; a.click(); URL.revokeObjectURL(a.href);
    }

    /* SVG line chart. box must contain <div class="tip"></div> */
    function line(box, o) {
        const W = 560, H = o.h || 230, L = 48, B = 30, T = 10, R = 12, pw = W - L - R, ph = H - B - T, n = o.labels.length;
        const x = i => L + (n === 1 ? 0 : i / (n - 1) * pw), y = v => T + ph - v / o.max * ph;
        const path = a => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
        let s = `<svg viewBox="0 0 ${W} ${H}">`;
        for (let v = 0; v <= o.max + 1e-9; v += o.step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#eef0f3"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="#4b5563">${o.yfmt ? o.yfmt(v) : v}</text>`;
        (o.ticks || o.labels.map((_, i) => i)).forEach(i => { s += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="#4b5563">${o.labels[i]}</text>`; });
        o.series.forEach((se, k) => {
            if (se.fill) s += `<defs><linearGradient id="${o.id}${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${se.color}" stop-opacity=".22"/><stop offset="1" stop-color="${se.color}" stop-opacity="0"/></linearGradient></defs><path d="${path(se.data)} L${x(n - 1)},${y(0)} L${x(0)},${y(0)}Z" fill="url(#${o.id}${k})"/>`;
            s += `<path d="${path(se.data)}" fill="none" stroke="${se.color}" stroke-width="2" ${se.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
            if (!se.dash) se.data.forEach((v, i) => { s += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${se.color}"/>`; });
        });
        o.labels.forEach((_, i) => { s += `<rect class="hit" data-i="${i}" x="${x(i) - pw / n / 2}" y="0" width="${pw / n}" height="${H}" fill="transparent"/>`; });
        const old = box.querySelector('svg'); if (old) old.remove();
        box.insertAdjacentHTML('afterbegin', s + '</svg>');
        const tip = box.querySelector('.tip');
        box.querySelectorAll('.hit').forEach(r => r.addEventListener('mouseenter', () => {
            const i = +r.dataset.i;
            tip.innerHTML = `<b>${o.tipTitle(i)}</b>` + o.series.map(se => `<div><i style="background:${se.color}"></i>${se.name}: <b>${o.vfmt ? o.vfmt(se.data[i]) : se.data[i]}</b></div>`).join('');
            tip.style.left = Math.min(x(i) / W * box.clientWidth + 10, box.clientWidth - 175) + 'px';
            tip.style.top = '4px'; tip.style.opacity = 1;
        }));
        box.onmouseleave = () => { tip.style.opacity = 0; };
    }

    /* Top bar */
    const tb = $('#topbar');
    if (tb) {
        let accountUser = null;
        try { accountUser = JSON.parse(localStorage.getItem('wf_user') || 'null'); } catch { /* Use the staff fallback if browser storage is unavailable. */ }
        const accountName = typeof accountUser?.fullName === 'string' && accountUser.fullName.trim() ? accountUser.fullName.trim() : 'Staff member';
        const title = String(tb.dataset.title || '').replace(/\bJuan\b/g, () => accountName);
        tb.innerHTML = `<button class="burger" id="burger" aria-label="Toggle menu">☰</button>
      ${tb.dataset.icon ? `<span class="tic">${tb.dataset.icon}</span>` : ''}
      <div class="tt"><h1>${esc(title)}</h1><p>${tb.dataset.sub}</p></div>
      <div class="date-box">📅<div><b>${dstr(TODAY)}</b><small>${TODAY.toLocaleDateString('en-US', { weekday: 'long' })}</small></div></div>
      <a href="notifications.html" class="bell" aria-label="Notifications">🔔<span id="bellN"></span></a>
      <div class="usr"><i>👤</i><span data-account-name></span><em>⌄</em></div>`;
        tb.querySelector('[data-account-name]').textContent = accountName;
        if (window.WVR) WVR.paint();
    }

    if (window.WVR) {
        api('/staff/notifications').then(data => window.WVR.setUnread(Number(data.summary?.unread || 0))).catch(() => { /* Keep the saved badge value while the notification service is unavailable. */ });
    }

    return { $, num, peso, esc, pad, TODAY, dstr, iso, parse, addD, clock, api, NAMES, avatar, pill, resort, tile, staffPhoto, mix, nice, toast, stats, pagerHTML, listing, rowMenu, modal, donut, download, line };
})();
