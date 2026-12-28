(function () {
    const { $, esc, pill, toast, parse, dstr, TODAY } = UI;
    const KEY = 'wvr_staff_settings';
    let signedInUser = null;
    try { signedInUser = JSON.parse(localStorage.getItem('wf_user') || 'null'); } catch (e) { }
    const signedInName = typeof signedInUser?.fullName === 'string' && signedInUser.fullName.trim() ? signedInUser.fullName.trim() : 'Staff member';
    const signedInEmail = typeof signedInUser?.email === 'string' ? signedInUser.email : '';
    const defaults = {
        fn: signedInName, eid: 'STF-2025-014', pos: 'Front Office Staff', dep: 'Front Office', em: signedInEmail, ph: '0917 123 4567', hd: '2024-03-15',
        n: { bookings: true, walkin: true, payments: true, events: true, system: true, promo: false }, tfa: true, rec: signedInEmail,
        lang: 'English', dfmt: 'MMM DD, YYYY', tfmt: '12', tz: '(GMT+08:00) Asia/Manila', photo: ''
    };
    let s = defaults;
    try { s = Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
    if (s.fn === 'Juan Dela Cruz' || !s.fn) s.fn = signedInName;
    if (s.em === 'juan.delacruz@wavefront.com' || !s.em) s.em = signedInEmail;
    if (s.rec === 'juan.delacruz@wavefront.com' || !s.rec) s.rec = signedInEmail;
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } };   // TODO: PUT to your Backend

    /* ---------- Tabs ---------- */
    $('#tabs').addEventListener('click', e => {
        const t = e.target.closest('.tab'); if (!t) return;
        document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === t));
        const profile = t.textContent === 'Profile';
        $('#profileView').hidden = !profile; $('#soon').hidden = profile; $('#soonTitle').textContent = t.textContent;
    });

    /* ---------- Profile ---------- */
    ['fn', 'eid', 'pos', 'dep', 'em', 'ph', 'hd'].forEach(id => { $('#' + id).value = s[id]; });
    function photo() { const has = !!s.photo; $('#pImg').hidden = !has; if (has) $('#pImg').src = s.photo; $('#pInit').hidden = has; $('#pInit').textContent = s.fn.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase(); }
    photo();
    $('#chPhoto').addEventListener('click', () => $('#pFile').click());
    $('#pFile').addEventListener('change', e => {
        const f = e.target.files[0]; if (!f) return;
        if (!/^image\/(png|jpe?g|gif)$/.test(f.type) || f.size > 2 * 1024 * 1024) return toast('JPG, PNG or GIF only, max 2MB');
        const r = new FileReader(); r.onload = () => { s.photo = r.result; photo(); toast('Photo updated – click Save Changes'); }; r.readAsDataURL(f);
    });
    document.querySelectorAll('input, select').forEach(el => el.addEventListener('input', () => el.classList.remove('invalid')));
    $('#pForm').addEventListener('submit', e => {
        e.preventDefault();
        const bad = [$('#fn').value.trim().length < 2 && 'fn', !$('#pos').value.trim() && 'pos', !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#em').value.trim()) && 'em', !$('#ph').value.trim() && 'ph'].filter(Boolean);
        ['fn', 'pos', 'em', 'ph'].forEach(id => $('#' + id).classList.toggle('invalid', bad.includes(id)));
        if (bad.length) { $('#' + bad[0]).focus(); return toast('Please fix the highlighted fields'); }
        ['fn', 'pos', 'dep', 'em', 'ph'].forEach(id => { s[id] = $('#' + id).value.trim(); }); photo(); save(); toast('Profile saved');
    });

    /* ---------- Notification preferences ---------- */
    const np = [['bookings', '🛎', 'New Reservations', 'Receive alerts for new room and cottage reservations'], ['walkin', '👥', 'Walk-in Guests', 'Receive alerts for new walk-in guests'], ['payments', '💳', 'Payments', 'Receive alerts for payment updates'],
    ['events', '🗓', 'Events', 'Receive alerts for event updates'], ['system', '⚙', 'System Updates', 'Important system and security updates'], ['promo', '📣', 'Promotions & Announcements', 'Receive promotional and announcement updates']];
    $('#np').innerHTML = np.map(n => `<li><span class="ni">${n[1]}</span><div><b>${n[2]}</b><small>${n[3]}</small></div><label class="sw"><input type="checkbox" data-k="${n[0]}" ${s.n[n[0]] ? 'checked' : ''}><span></span></label></li>`).join('');
    $('#np').addEventListener('change', e => { const c = e.target.closest('input'); if (!c) return; s.n[c.dataset.k] = c.checked; save(); toast('Notification preference saved'); });

    /* ---------- Password ---------- */
    document.querySelectorAll('[data-eye]').forEach(b => b.addEventListener('click', () => { const i = $('#' + b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; }));
    $('#pwForm').addEventListener('submit', e => {
        e.preventDefault();
        const c = $('#cp').value, a = $('#np1').value, b = $('#np2').value, strong = a.length >= 8 && /[A-Za-z]/.test(a) && /\d/.test(a);
        const bad = [!c && 'cp', !strong && 'np1', (b !== a || !b) && 'np2'].filter(Boolean);
        ['cp', 'np1', 'np2'].forEach(id => $('#' + id).classList.toggle('invalid', bad.includes(id)));
        if (bad.length) { $('#' + bad[0]).focus(); return toast(bad[0] === 'cp' ? 'Enter your current password' : bad[0] === 'np1' ? 'Use 8+ characters with letters and numbers' : 'Passwords do not match'); }
        e.target.reset(); toast('Password updated');   // TODO: send to your Backend
    });

    /* ---------- Two-factor ---------- */
    function tfa() {
        $('#tfa').className = 'tfa' + (s.tfa ? '' : ' off');
        $('#tfa').innerHTML = `<span class="sh">🛡️</span><div><b>2FA is ${s.tfa ? 'Enabled' : 'Disabled'}</b><small>${s.tfa ? 'Your account is protected' : 'Turn on 2FA to protect your account'}</small></div><button type="button" class="btn ghost sm" id="mTfa">${s.tfa ? 'Manage 2FA' : 'Enable 2FA'}</button>`;
        $('#mTfa').onclick = () => {
            if (s.tfa && !confirm('Turn off two-factor authentication?')) return;
            s.tfa = !s.tfa; save(); tfa(); toast('2FA ' + (s.tfa ? 'enabled' : 'disabled'));
        };
        $('#recEmail').textContent = s.rec;
    }
    tfa();
    $('#recEdit').addEventListener('click', () => {
        const v = prompt('Recovery email', s.rec);
        if (v === null) return;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())) return toast('Enter a valid email address');
        s.rec = v.trim(); save(); tfa(); toast('Recovery email updated');
    });

    /* ---------- Regional ---------- */
    const fmtD = c => { const d = TODAY, dd = String(d.getDate()).padStart(2, '0'), mm = String(d.getMonth() + 1).padStart(2, '0'); return c === 'MMM DD, YYYY' ? `May ${d.getDate()}, ${d.getFullYear()}` : c === 'DD/MM/YYYY' ? `${dd}/${mm}/${d.getFullYear()}` : `${mm}/${dd}/${d.getFullYear()}`; };
    $('#dfmt').innerHTML = ['MMM DD, YYYY', 'DD/MM/YYYY', 'MM/DD/YYYY'].map(c => `<option value="${c}">${fmtD(c)} (${c.replace('MMM', 'MMM').replace('YYYY', 'YYYY')})</option>`).join('');
    ['lang', 'dfmt', 'tfmt', 'tz'].forEach(id => { $('#' + id).value = s[id]; });
    $('#savePref').addEventListener('click', () => { ['lang', 'dfmt', 'tfmt', 'tz'].forEach(id => { s[id] = $('#' + id).value; }); save(); toast('Preferences saved'); });

    /* ---------- Sessions ---------- */
    let sessions = [['🖥', 'Windows • Chrome 124.0', '192.168.1.10', 'May 17, 2025 10:35 AM', true], ['📱', 'Android • Chrome 123.0', '192.168.1.15', 'May 16, 2025 08:22 PM', false], ['🖥', 'Windows • Edge 122.0', '192.168.1.20', 'May 15, 2025 03:10 PM', false]];
    function drawSess() {
        $('#sess').innerHTML = sessions.map((x, i) => `<tr><td>${x[0]} &nbsp;${x[1]}</td><td>${x[2]}</td><td>Tacloban City, Philippines</td><td>${x[3]}</td>
      <td>${pill(x[4] ? 'Current Session' : 'Active', 'green')}</td><td class="c">${x[4] ? '—' : `<button class="btn danger sm" data-i="${i}">Log Out</button>`}</td></tr>`).join('');
        $('#logAll').disabled = sessions.length <= 1;
    }
    drawSess();
    $('#sess').addEventListener('click', e => {
        const b = e.target.closest('button[data-i]');
        if (!b) return;
        sessions.splice(+b.dataset.i, 1);
        drawSess();
        toast('Session logged out');
    });
    $('#logAll').addEventListener('click', () => {
        if (sessions.length <= 1 || !confirm('Log out all other sessions?')) return;
        sessions = sessions.filter(session => session[4]);
        drawSess();
        toast('All other sessions logged out');
    });
})();
