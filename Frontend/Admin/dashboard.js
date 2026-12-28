(function () {
  const $ = s => document.querySelector(s);
  const peso = n => '₱ ' + n.toLocaleString('en-PH', { minimumFractionDigits: 2 });

  /* ---------- Data ---------- */
  const stats = [], occ = [], src = [], rows = [], activity = [];

  const quick = [
    ['📅➕', 'green',  'Make Reservation',  'Book a room or cottage'],
    ['🛏️', 'blue',   'Manage Rooms',      'View and update room details'],
    ['💳', 'orange', 'Manage Payments',   'View and verify payments'],
    ['📊', 'purple', 'Generate Reports',  'View sales and reservation reports'],
    ['👥', 'teal',   'Manage Users',      'Staff & customer management'],
    ['⚙️', 'gray',   'System Settings',   'Manage system preferences']
  ];

  /* ---------- Render ---------- */
  $('#stats').innerHTML = stats.map(s => `
    <div class="card stat">
      <div class="ico ${s.c}">${s.i}</div>
      <div><small>${s.l}</small><b class="num">${s.n}</b>
      ${s.split ? `<div class="split"><span>${s.split[0]}</span><span>${s.split[1]}</span></div>` : `<span class="up">▲ ${s.t} <em>vs last month</em></span>`}</div>
    </div>`).join('');

  $('#occList').innerHTML = occ.map(o =>
    `<li><i style="background:${o[3]}"></i><span class="nm">${o[0]}</span><b>${o[1]}</b><span class="sb">(${o[2]})</span></li>`).join('');
  $('#occDonut').style.background = 'conic-gradient(#15803d 0 72.6%, #facc15 72.6% 88%, #9ca3af 88% 100%)';

  let acc = 0;
  $('#srcDonut').style.background = 'conic-gradient(' + src.map(s => { const a = acc; acc += s[1]; return `${s[3]} ${a}% ${acc}%`; }).join(',') + ')';
  $('#srcList').innerHTML = src.map(s =>
    `<li><i style="background:${s[3]}"></i><span class="nm">${s[0]}</span><b>${s[1]}%</b><span class="sb"></span><small>(${s[2]})</small></li>`).join('');

  $('#rows').innerHTML = rows.map(r => `
    <tr><td>${r[0]}</td><td>${r[1]}<small>${r[2]}</small></td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td>
    <td class="r">${peso(r[6])}</td><td><span class="pill ${r[7].toLowerCase().replace(' ', '-')}">${r[7]}</span></td></tr>`).join('');

  $('#activity').innerHTML = activity.map(a =>
    `<li><div class="ico ${a[1]}">${a[0]}</div><div><b>${a[2]}</b><span>${a[3]}</span></div><time>${a[4]}</time></li>`).join('');

  $('#quick').innerHTML = quick.map(q =>
    `<button class="card qa"><div class="ico ${q[1]}">${q[0]}</div><div><b>${q[2]}</b><small>${q[3]}</small></div></button>`).join('');

  /* ---------- Live date ---------- */
  const now = new Date();
  $('#dDate').textContent = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  $('#dDay').textContent = now.toLocaleDateString('en-US', { weekday: 'long' });

  const chartContainer = document.querySelector('#chart');
  if (chartContainer) chartContainer.innerHTML = '<div class="live-chart-note">Loading live payment records…</div>';

  async function loadDashboard() {
    try {
      const data = await window.UI.api('/admin/workspace');
      const d = data.dashboard || {};
      const money = n => peso(Number(n || 0));
      const statusLabel = value => String(value || '').replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
      const reservations = data.reservations || [];
      const today = new Date().toISOString().slice(0, 10);
      const checkIns = reservations.filter(item => item.checkIn === today && ['confirmed', 'checked_in'].includes(item.status));
      const paidToday = (data.payments || []).filter(item => item.status === 'verified' && String(item.date || '').slice(0, 10) === today).reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const total = Number(d.totalUnits || 0);
      const occupancy = total ? Math.round(Number(d.occupied || 0) / total * 100) : 0;
      $('#stats').innerHTML = [
        ['📅', 'green', 'Total Reservations', reservations.length, 'Online and walk-in bookings'],
        ['👤', 'blue', 'Total Guests', Number(d.totalGuests || 0), 'Customer and walk-in guest records'],
        ['💰', 'orange', 'Verified Revenue', money(Number(d.verifiedRevenue || 0)), 'Recorded payments'],
        ['🛏️', 'purple', 'Occupancy Rate', `${occupancy}%`, `${d.occupied || 0} occupied of ${total} units`],
        ['📈', 'teal', "Today's Check-ins", checkIns.length, 'Based on active reservations']
      ].map(s => `<div class="card stat"><div class="ico ${s[1]}">${s[0]}</div><div><small>${s[2]}</small><b class="num">${s[3]}</b><span class="up">${s[4]}</span></div></div>`).join('');
      const parts = [['Occupied', Number(d.occupied || 0), '#15803d'], ['Reserved', Number(d.reserved || 0), '#facc15'], ['Available', Number(d.available || 0), '#9ca3af']];
      $('#occList').innerHTML = parts.map(p => `<li><i style="background:${p[2]}"></i><span class="nm">${p[0]}</span><b>${total ? Math.round(p[1] / total * 100) : 0}%</b><span class="sb">(${p[1]} units)</span></li>`).join('');
      let offset = 0;
      $('#occDonut').style.background = 'conic-gradient(' + parts.map(p => { const start = offset; offset += total ? p[1] / total * 100 : 0; return `${p[2]} ${start}% ${offset}%`; }).join(',') + ')';
      const sourceParts = [['Online Reservations', reservations.filter(x => x.source === 'online').length, '#2563eb'], ['Walk-in', reservations.filter(x => x.source === 'walk-in').length, '#15803d']];
      const sourceTotal = sourceParts.reduce((sum, item) => sum + item[1], 0) || 1;
      offset = 0;
      $('#srcDonut').style.background = 'conic-gradient(' + sourceParts.map(p => { const start = offset; offset += p[1] / sourceTotal * 100; return `${p[2]} ${start}% ${offset}%`; }).join(',') + ')';
      $('#srcList').innerHTML = sourceParts.map(p => `<li><i style="background:${p[2]}"></i><span class="nm">${p[0]}</span><b>${Math.round(p[1] / sourceTotal * 100)}%</b><small>(${p[1]})</small></li>`).join('');
      const fmt = value => value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
      $('#rows').innerHTML = reservations.slice(0, 5).map(item => `<tr><td>${window.UI.esc(item.reference)}</td><td>${window.UI.esc(item.guestName)}<small>${window.UI.esc(item.phone || '')}</small></td><td>${fmt(item.checkIn)}</td><td>${fmt(item.checkOut)}</td><td>${window.UI.esc(item.roomName)}</td><td class="r">${money(item.total)}</td><td><span class="pill ${String(item.status).replaceAll('_', '-')}">${statusLabel(item.status)}</span></td></tr>`).join('') || '<tr><td colspan="7">No reservations have been recorded.</td></tr>';
      $('#activity').innerHTML = (d.activity || []).slice(0, 5).map(item => `<li><div class="ico green">${item.type === 'payment' ? '💰' : item.type === 'walk-in' ? '👤' : '📅'}</div><div><b>${window.UI.esc(item.title)}</b><span>${window.UI.esc(item.detail)}</span></div><time>${item.at ? new Date(item.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ''}</time></li>`).join('') || '<li>No recent activity is recorded.</li>';
      const chart = $('#chart');
      if (chart) { chart.querySelector('svg')?.remove(); chart.insertAdjacentHTML('afterbegin', `<div class="live-chart-note">Verified payments today: <b>${money(paidToday)}</b><br><small>Chart values are now sourced from recorded payments.</small></div>`); }
      const tip = $('#tip'); if (tip) tip.style.display = 'none';
    } catch (error) {
      $('#stats').innerHTML = `<div class="card">${window.UI.esc(error.message)}</div>`;
      $('#rows').innerHTML = '<tr><td colspan="7">Live dashboard data is unavailable. Check administrator login and API connection.</td></tr>';
    }
  }
  loadDashboard();

})();
