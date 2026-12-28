(function () {
    const { $, toast } = UI;
    const now = new Date();

    const menu = [['⚙️', 'General Settings'], ['⚠️', 'Resort Information'], ['📅', 'Reservation Settings'], ['💳', 'Payment Settings'], ['✉️', 'Email Settings'],
    ['🛡️', 'Security Settings'], ['🔔', 'Notification Settings'], ['🔄', 'Backup & Restore'], ['🛠️', 'System Maintenance'], ['📋', 'Audit Trail Settings']];
    $('#smenu').innerHTML = menu.map((m, i) => `<li class="${i === 0 ? 'on' : ''}"><span>${m[0]}</span>${m[1]}</li>`).join('');
    $('#smenu').addEventListener('click', e => { const li = e.target.closest('li'); if (li && !li.classList.contains('on')) toast(li.textContent.trim() + ' page coming soon'); });

    /* ---------- Option lists ---------- */
    const tzs = [['Asia/Manila', '(GMT+08:00) Asia/Manila'], ['Asia/Singapore', '(GMT+08:00) Asia/Singapore'], ['Asia/Tokyo', '(GMT+09:00) Asia/Tokyo'], ['UTC', '(GMT+00:00) UTC'], ['America/New_York', '(GMT-05:00) America/New_York']];
    $('#tz').innerHTML = tzs.map(t => `<option value="${t[0]}">${t[1]}</option>`).join('');

    const fmtDate = (code, d) => {
        const dd = String(d.getDate()).padStart(2, '0'), mm = String(d.getMonth() + 1).padStart(2, '0'), y = d.getFullYear();
        return code === 'MMM DD, YYYY' ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : code === 'DD/MM/YYYY' ? `${dd}/${mm}/${y}` : code === 'MM/DD/YYYY' ? `${mm}/${dd}/${y}` : `${y}-${mm}-${dd}`;
    };
    $('#dateFmt').innerHTML = ['MMM DD, YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'].map(c => `<option value="${c}">${fmtDate(c, now)} (${c.replace('MMM', 'MMM')})</option>`).join('');
    $('#timeFmt').innerHTML = '<option value="12">12-Hour (hh:mm AM/PM)</option><option value="24">24-Hour (HH:mm)</option>';

    const cur = { PHP: ['₱', 'Philippine Peso (PHP)', 'Pesos'], USD: ['$', 'US Dollar (USD)', 'Dollars'], EUR: ['€', 'Euro (EUR)', 'Euros'], JPY: ['¥', 'Japanese Yen (JPY)', 'Yen'] };
    $('#cur').innerHTML = Object.keys(cur).map(k => `<option value="${k}">${cur[k][1]}</option>`).join('');

    /* ---------- Defaults & saved values ---------- */
    const defaults = {
        sysName: 'Online Reservation and Management System', sysShort: 'WVR & VCR', tz: 'Asia/Manila', dateFmt: 'MMM DD, YYYY', timeFmt: '12',
        pColor: '#1B5E20', sColor: '#E8F5E9', sbTheme: 'Dark Green', layout: 'Light', timeout: '60', remember: '7',
        cur: 'PHP', sym: '₱', pos: 'before', tMaint: false, tReg: true, tEmail: true, tSms: false, logo: true
    };
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('wvr_settings') || '{}'); } catch (e) { }
    const s = Object.assign({}, defaults, saved);

    const ids = ['sysName', 'sysShort', 'tz', 'dateFmt', 'timeFmt', 'pColor', 'sColor', 'sbTheme', 'layout', 'timeout', 'remember', 'cur', 'sym'];
    const checks = ['tMaint', 'tReg', 'tEmail', 'tSms'];
    const hex = v => /^#[0-9a-f]{6}$/i.test(v);

    function posOptions() {
        const sym = $('#sym').value || '', keep = $('#pos').value || s.pos;
        $('#pos').innerHTML = `<option value="before">Before amount (${sym}1,000.00)</option><option value="after">After amount (1,000.00${sym})</option>`;
        $('#pos').value = keep;
    }

    function preview() {
        const p = hex($('#pColor').value) ? $('#pColor').value : defaults.pColor, sc = hex($('#sColor').value) ? $('#sColor').value : defaults.sColor;
        if (hex($('#pColor').value)) $('#pPick').value = p.toLowerCase();
        if (hex($('#sColor').value)) $('#sPick').value = sc.toLowerCase();
        const sb = $('#sbTheme').value, light = sb === 'Light';
        const side = document.querySelector('.pv-s');
        side.style.background = light ? '#fff' : sb === 'Dark' ? '#111827' : p;
        side.style.borderRight = light ? '1px solid #e5e7eb' : '0';
        side.querySelectorAll('i').forEach(i => { i.style.background = light ? p : 'rgba(255,255,255,.85)'; });
        document.querySelector('.pv-m').style.background = $('#layout').value === 'Dark' ? '#1f2937' : '#fff';
        document.querySelector('.pv-acc').style.background = $('#layout').value === 'Dark' ? p : sc === '#E8F5E9' ? p : sc;
    }

    function currency() {
        const sym = $('#sym').value || '', amt = '1,000.00';
        $('#curPrev').textContent = $('#pos').value === 'before' ? `${sym} ${amt}` : `${amt} ${sym}`;
        $('#curWords').textContent = `One Thousand ${cur[$('#cur').value][2]} Only`;
    }

    function maint() {
        const on = $('#tMaint').checked;
        $('#maintText').innerHTML = on ? 'The system is currently<br>in maintenance mode.' : 'The system is currently<br>in normal mode.';
        $('#maintBtn').textContent = on ? 'Disable Maintenance Mode' : 'Enable Maintenance Mode';
        document.querySelector('.mc').classList.toggle('on', on);
    }

    function showLogo(on) { $('#logoImg').hidden = !on; $('#noLogo').hidden = on; }

    /* populate */
    ids.forEach(id => { $('#' + id).value = s[id]; });
    checks.forEach(id => { $('#' + id).checked = !!s[id]; });
    posOptions(); $('#pos').value = s.pos; showLogo(s.logo); preview(); currency(); maint();

    /* live updates */
    ['pColor', 'sColor', 'sbTheme', 'layout'].forEach(id => $('#' + id).addEventListener('input', preview));
    $('#pPick').addEventListener('input', e => { $('#pColor').value = e.target.value.toUpperCase(); preview(); });
    $('#sPick').addEventListener('input', e => { $('#sColor').value = e.target.value.toUpperCase(); preview(); });
    $('#cur').addEventListener('change', e => { $('#sym').value = cur[e.target.value][0]; posOptions(); currency(); });
    $('#sym').addEventListener('input', () => { posOptions(); currency(); });
    $('#pos').addEventListener('change', currency);
    $('#tMaint').addEventListener('change', maint);
    $('#maintBtn').addEventListener('click', () => { $('#tMaint').checked = !$('#tMaint').checked; maint(); toast($('#tMaint').checked ? 'Maintenance mode will turn on when you save' : 'Maintenance mode will turn off when you save'); });
    document.querySelectorAll('input, select').forEach(el => el.addEventListener('input', () => el.classList.remove('invalid')));

    /* logo */
    $('#logoChange').addEventListener('click', () => $('#logoFile').click());
    $('#logoFile').addEventListener('change', e => {
        const f = e.target.files[0]; if (!f) return;
        if (!/^image\/(png|jpe?g)$/.test(f.type) || f.size > 2 * 1024 * 1024) return toast('PNG or JPG only, max 2MB');
        $('#logoImg').src = URL.createObjectURL(f); showLogo(true); s.logo = true; toast('Logo preview updated – click Save Changes');
    });
    $('#logoRemove').addEventListener('click', () => { showLogo(false); s.logo = false; });

    /* save */
    $('#save').addEventListener('click', async () => {
        const bad = [];
        if (!$('#sysName').value.trim()) bad.push('sysName');
        if (!$('#sysShort').value.trim()) bad.push('sysShort');
        if (!hex($('#pColor').value)) bad.push('pColor');
        if (!hex($('#sColor').value)) bad.push('sColor');
        const t = +$('#timeout').value, r = +$('#remember').value;
        if (!(t >= 5 && t <= 1440)) bad.push('timeout');
        if (!(r >= 1 && r <= 90)) bad.push('remember');
        if (!$('#sym').value.trim()) bad.push('sym');
        ids.forEach(id => $('#' + id).classList.toggle('invalid', bad.includes(id)));
        if (bad.length) { $('#' + bad[0]).focus(); return toast('Please fix the highlighted fields'); }

        const data = {}; ids.forEach(id => { data[id] = $('#' + id).value.trim(); }); data.pos = $('#pos').value;
        checks.forEach(id => { data[id] = $('#' + id).checked; }); data.logo = s.logo;
        data.pColor = data.pColor.toUpperCase(); data.sColor = data.sColor.toUpperCase();
        try {
            await window.UI.api('/admin/settings', { method: 'PATCH', body: JSON.stringify({ settings: data }) });
            try { localStorage.setItem('wvr_theme', JSON.stringify({ primary: data.pColor })); } catch { }
            ['--green', '--btn', '--side'].forEach(v => document.documentElement.style.setProperty(v, data.pColor));
            toast('Settings saved to the shared database.');
        } catch (error) { toast(error.message); }
    });

    async function loadSettings() {
        try {
            const response = await window.UI.api('/admin/settings');
            const values = Object.assign({}, defaults, response.settings || {});
            ids.forEach(id => { if ($('#' + id)) $('#' + id).value = values[id]; });
            checks.forEach(id => { $('#' + id).checked = !!values[id]; });
            s.pos = values.pos || 'before'; s.logo = values.logo !== false;
            posOptions(); $('#pos').value = s.pos; showLogo(s.logo); preview(); currency(); maint();
        } catch (error) { toast(error.message); }
    }
    loadSettings();
})();
