(function () {
  'use strict';
  var $ = O.$, PK = 'Asia/Karachi', DEF = ['Karachi', 'London', 'New York', 'Dubai'];
  var curated = WT_CITIES.map(function (c) { return { name: c[0], tz: c[1], lat: c[2], lng: c[3], cc: c[4] }; });
  var tzList = []; try { tzList = Intl.supportedValuesOf('timeZone'); } catch (e) { tzList = curated.map(function (c) { return c.tz; }); }
  var seenTz = {}; curated.forEach(function (c) { seenTz[c.tz] = 1; });
  var index = curated.slice(); tzList.forEach(function (z) { if (z === 'UTC' || seenTz[z]) return; var p = z.split('/'); index.push({ name: p[p.length - 1].replace(/_/g, ' '), tz: z, cc: p[0].replace(/_/g, ' ') }); });
  function findKey(k) { var l = k.toLowerCase(); return index.filter(function (c) { return c.name.toLowerCase() === l || c.tz.toLowerCase() === l; })[0] || null; }

  var st = { list: [], h24: O.store.get('h24', true), shift: 0, ws: 9, we: 17, date: '', slide: 600 };
  var dtfs = {};
  function dtf(tz) { return dtfs[tz] || (dtfs[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' })); }
  function parts(tz, ms) { var o = {}; dtf(tz).formatToParts(new Date(ms)).forEach(function (p) { o[p.type] = p.value; }); o.hour = +o.hour % 24; return { y: +o.year, mo: +o.month, d: +o.day, h: o.hour, mi: +o.minute, s: +o.second, wd: o.weekday }; }
  function off(tz, ms) { var p = parts(tz, ms); return (Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000) / 60000; }
  function fmtOff(m) { var s = m < 0 ? '-' : '+', a = Math.abs(m); return 'UTC' + s + Math.floor(a / 60) + (a % 60 ? ':' + O.pad(a % 60) : ''); }
  function hm(p, sec) { if (st.h24) return O.pad(p.h) + ':' + O.pad(p.mi) + (sec ? ':' + O.pad(p.s) : ''); var h = p.h % 12 || 12; return h + ':' + O.pad(p.mi) + (sec ? ':' + O.pad(p.s) : '') + ' ' + (p.h < 12 ? 'AM' : 'PM'); }
  function dstInfo(tz, ms) { var y = new Date(ms).getUTCFullYear(), a = off(tz, Date.UTC(y, 0, 1)), b = off(tz, Date.UTC(y, 6, 1)); if (a === b) return 'No DST'; return off(tz, ms) > Math.min(a, b) ? 'DST on' : 'Standard time (DST exists)'; }
  function pkDiff(tz, ms) { var d = off(tz, ms) - off(PK, ms); if (!d) return 'Same as Pakistan'; var a = Math.abs(d), t = Math.floor(a / 60) + 'h' + (a % 60 ? ' ' + a % 60 + 'm' : ''); return d < 0 ? t + ' behind Pakistan' : t + ' ahead of Pakistan'; }

  /* sunrise / sunset (NOAA-style approximate), returns UT hours or null */
  function sunUT(lat, lng, ms, rising) {
    var d = new Date(ms), N = Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5), R = Math.PI / 180, lh = lng / 15;
    var t = N + ((rising ? 6 : 18) - lh) / 24, M = 0.9856 * t - 3.289, L = (M + 1.916 * Math.sin(M * R) + 0.020 * Math.sin(2 * M * R) + 282.634) % 360; if (L < 0) L += 360;
    var RA = Math.atan(0.91764 * Math.tan(L * R)) / R; RA = (RA + 360) % 360; RA += Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90; RA /= 15;
    var sd = 0.39782 * Math.sin(L * R), cd = Math.cos(Math.asin(sd)), ch = (Math.cos(90.833 * R) - sd * Math.sin(lat * R)) / (cd * Math.cos(lat * R));
    if (ch > 1) return 'none'; if (ch < -1) return 'always';
    var H = rising ? 360 - Math.acos(ch) / R : Math.acos(ch) / R; H /= 15; var T = H + RA - 0.06571 * t - 6.622, UT = (T - lh) % 24; return UT < 0 ? UT + 24 : UT;
  }
  function sunInfo(c, ms) {
    if (c.lat == null) { var h = parts(c.tz, ms).h; return { day: h >= 6 && h < 18, txt: '', approx: true }; }
    var r = sunUT(c.lat, c.lng, ms, true), s = sunUT(c.lat, c.lng, ms, false);
    if (r === 'none') return { day: false, txt: 'Polar night' }; if (r === 'always') return { day: true, txt: 'Midnight sun' };
    var d = new Date(ms), base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), nowUT = (ms - base) / 36e5;
    var day = r < s ? (nowUT >= r && nowUT < s) : (nowUT >= r || nowUT < s);
    var f = function (u) { return hm(parts(c.tz, base + u * 36e5), false); };
    return { day: day, txt: '☀ ' + f(r) + '  ☾ ' + f(s) };
  }

  /* ---------- state / url ---------- */
  function save() {
    O.store.set('wt', { l: st.list.map(function (c) { return c.key; }), ws: st.ws, we: st.we });
    var h = '#c=' + st.list.map(function (c) { return encodeURIComponent(c.key); }).join(',') + '&h=' + st.ws + '-' + st.we + '&d=' + st.date + '&t=' + st.slide + (st.h24 ? '' : '&f=12');
    try { history.replaceState(null, '', h); } catch (e) { }
  }
  function mk(key) { var c = findKey(key); if (!c) return null; return { key: curated.indexOf(c) > -1 ? c.name : c.tz, name: c.name, tz: c.tz, lat: c.lat, lng: c.lng, cc: c.cc }; }
  function load() {
    var keys = null, hp = {}; location.hash.replace(/^#/, '').split('&').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) hp[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
    if (hp.c) keys = hp.c.split(',').map(function (x) { return decodeURIComponent(x); });
    var s = O.store.get('wt', null); if (!keys && s && s.l) keys = s.l;
    if (!keys || !keys.length) keys = DEF;
    st.list = keys.map(mk).filter(Boolean).slice(0, 12);
    if (hp.h && /^\d+-\d+$/.test(hp.h)) { var a = hp.h.split('-'); st.ws = +a[0]; st.we = +a[1]; } else if (s && s.ws != null) { st.ws = s.ws; st.we = s.we; }
    if (hp.f === '12') st.h24 = false;
    var n = new Date(), p = parts(st.list[0] ? st.list[0].tz : PK, n.getTime());
    st.date = hp.d && /^\d{4}-\d\d-\d\d$/.test(hp.d) ? hp.d : p.y + '-' + O.pad(p.mo) + '-' + O.pad(p.d);
    st.slide = hp.t ? Math.max(0, Math.min(1425, +hp.t || 0)) : Math.round((p.h * 60 + p.mi) / 15) * 15;
  }

  /* ---------- cards ---------- */
  function nowMs() { return Date.now() + st.shift * 60000; }
  function renderCards() {
    var box = $('#cards'); $('#empty').hidden = st.list.length > 0;
    box.innerHTML = st.list.map(function (c, i) {
      return '<article class="wt-c" data-i="' + i + '"><div class="wt-h"><div><div class="wt-n">' + O.esc(c.name) + (i === 0 ? ' <span class="o-badge">Base</span>' : '') + '</div><div class="wt-z">' + O.esc(c.tz) + (c.cc ? ' &middot; ' + O.esc(c.cc) : '') + '</div></div><span class="wt-ic" data-r="ic" aria-hidden="true"></span></div>' +
        '<div class="wt-t" data-r="t"></div><div class="wt-d" data-r="d"></div><div class="wt-m"><span class="o-badge" data-r="pk"></span><span class="o-badge" data-r="off"></span><span class="o-badge" data-r="dst"></span></div><div class="wt-sun" data-r="sun"></div>' +
        '<div class="wt-act"><button type="button" data-a="up" aria-label="Move ' + O.esc(c.name) + ' up"' + (i === 0 ? ' disabled' : '') + '>&uarr;</button><button type="button" data-a="dn" aria-label="Move ' + O.esc(c.name) + ' down"' + (i === st.list.length - 1 ? ' disabled' : '') + '>&darr;</button><button type="button" data-a="base"' + (i === 0 ? ' disabled' : '') + '>Make base</button><button type="button" data-a="rm" style="margin-left:auto" aria-label="Remove ' + O.esc(c.name) + '">Remove</button></div></article>';
    }).join('');
    tick(true); renderPlanner(); save();
  }
  var lastMin = -1;
  function tick(force) {
    var ms = nowMs(), cards = O.$$('.wt-c');
    cards.forEach(function (el, i) {
      var c = st.list[i], p = parts(c.tz, ms), sun = sunInfo(c, ms), q = function (r) { return el.querySelector('[data-r=' + r + ']'); };
      var tm = hm(p, false), secs = O.pad(p.s);
      q('t').innerHTML = tm.replace(/ (AM|PM)$/, '') + '<span class="s">:' + secs + '</span>' + (st.h24 ? '' : '<small>' + (p.h < 12 ? 'AM' : 'PM') + '</small>');
      if (force || p.s === 0 || lastMin !== p.mi) {
        q('d').textContent = new Date(Date.UTC(p.y, p.mo - 1, p.d)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
        q('pk').textContent = pkDiff(c.tz, ms); q('off').textContent = fmtOff(off(c.tz, ms)); q('dst').textContent = dstInfo(c.tz, ms);
        q('ic').textContent = sun.day ? '☀️' : '🌙'; q('ic').title = sun.day ? 'Daytime' : 'Night';
        q('sun').textContent = sun.txt || (sun.approx ? 'Day/night estimated (6:00-18:00)' : '');
        el.classList.toggle('day', sun.day); el.classList.toggle('night', !sun.day); el.classList.toggle('home', i === 0);
      }
      if (i === 0) lastMin = p.mi;
    });
    var s = st.shift; $('#scrubTxt').textContent = s === 0 ? 'Live' : (s > 0 ? '+' : '-') + Math.floor(Math.abs(s) / 60) + 'h ' + (Math.abs(s) % 60 ? Math.abs(s) % 60 + 'm' : '').trim() + ' from now';
  }
  $('#scrub').addEventListener('input', function (e) { st.shift = +e.target.value; tick(true); });
  $('#now').addEventListener('click', function () { st.shift = 0; $('#scrub').value = 0; tick(true); });
  setInterval(function () { if (!document.hidden) tick(false); }, 1000);

  $('#cards').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-a]'); if (!b) return; var i = +b.closest('.wt-c').dataset.i, a = b.dataset.a, l = st.list;
    if (a === 'rm') l.splice(i, 1); else if (a === 'up' && i > 0) l.splice(i - 1, 0, l.splice(i, 1)[0]); else if (a === 'dn' && i < l.length - 1) l.splice(i + 1, 0, l.splice(i, 1)[0]); else if (a === 'base') l.unshift(l.splice(i, 1)[0]);
    renderCards();
  });

  /* ---------- search ---------- */
  var q = $('#q'), res = $('#res'), sel = -1, shown = [];
  function search(v) {
    v = v.trim().toLowerCase(); if (!v) return [];
    var sc = function (c) { var n = c.name.toLowerCase(), z = c.tz.toLowerCase(), cc = (c.cc || '').toLowerCase(); return n.indexOf(v) === 0 ? 0 : z.indexOf(v) === 0 ? 1 : n.indexOf(v) > -1 ? 2 : z.replace(/_/g, ' ').indexOf(v) > -1 ? 3 : cc.indexOf(v) === 0 ? 4 : 9; };
    return index.map(function (c) { return [sc(c), c]; }).filter(function (x) { return x[0] < 9; }).sort(function (a, b) { return a[0] - b[0] || a[1].name.length - b[1].name.length; }).slice(0, 12).map(function (x) { return x[1]; });
  }
  function drawRes() {
    shown = search(q.value); res.hidden = !shown.length; q.setAttribute('aria-expanded', String(!!shown.length)); sel = shown.length ? 0 : -1;
    res.innerHTML = shown.map(function (c, i) { return '<li role="option" id="o' + i + '" data-i="' + i + '" aria-selected="' + (i === sel) + '"><span>' + O.esc(c.name) + '</span><small>' + O.esc(c.tz) + '</small></li>'; }).join('');
  }
  function add(c) {
    var key = curated.indexOf(c) > -1 ? c.name : c.tz;
    if (st.list.some(function (x) { return x.key === key; })) { O.toast(c.name + ' is already added'); return; }
    if (st.list.length >= 12) { O.toast('Maximum 12 clocks'); return; }
    st.list.push(mk(key)); q.value = ''; res.hidden = true; renderCards(); O.toast(c.name + ' added');
  }
  q.addEventListener('input', drawRes);
  q.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!shown.length) return; sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; O.$$('li', res).forEach(function (li, i) { li.setAttribute('aria-selected', i === sel); }); q.setAttribute('aria-activedescendant', 'o' + sel); }
    else if (e.key === 'Enter' && sel > -1) { e.preventDefault(); add(shown[sel]); } else if (e.key === 'Escape') { res.hidden = true; }
  });
  res.addEventListener('mousedown', function (e) { var li = e.target.closest('li'); if (li) { e.preventDefault(); add(shown[+li.dataset.i]); } });
  document.addEventListener('click', function (e) { if (!e.target.closest('.wt-search')) res.hidden = true; });
  $('#quick').innerHTML = ['Karachi', 'Dubai', 'Riyadh', 'London', 'New York', 'Toronto', 'Sydney', 'Tokyo', 'Istanbul', 'Singapore'].map(function (n) { return '<button type="button" class="o-chip" data-n="' + n + '">+ ' + n + '</button>'; }).join('');
  $('#quick').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) add(findKey(b.dataset.n)); });
  $('#fmt').textContent = st.h24 ? '24-hour' : '12-hour';
  $('#fmt').addEventListener('click', function () { st.h24 = !st.h24; O.store.set('h24', st.h24); this.textContent = st.h24 ? '24-hour' : '12-hour'; renderCards(); });
  $('#share').addEventListener('click', function () { save(); O.copy(location.href, 'Link copied! It opens with your clocks.'); });
  $('#reset').addEventListener('click', function () { st.list = DEF.map(mk); renderCards(); });

  /* ---------- planner ---------- */
  var opts = ''; for (var h = 0; h <= 24; h++) opts += '<option value="' + h + '">' + O.pad(h % 24) + ':00' + (h === 24 ? ' (end of day)' : '') + '</option>';
  $('#ws').innerHTML = opts; $('#we').innerHTML = opts;
  function startOf(dateStr, tz) { var a = dateStr.split('-').map(Number), g = Date.UTC(a[0], a[1] - 1, a[2]); for (var i = 0; i < 3; i++) g = Date.UTC(a[0], a[1] - 1, a[2]) - off(tz, g) * 60000; return g; }
  function status(lh) { return lh >= st.ws && lh < st.we ? 'w' : (lh >= 7 && lh < 22 ? 'e' : 'n'); }
  function renderPlanner() {
    if (!st.list.length) { $('#tl').innerHTML = ''; $('#pickRow').innerHTML = ''; $('#best').textContent = ''; return; }
    $('#ws').value = st.ws; $('#we').value = st.we; $('#pdate').value = st.date; $('#tslider').value = st.slide;
    var base = st.list[0], t0 = startOf(st.date, base.tz); $('#baseName').textContent = base.name + ' (' + fmtOff(off(base.tz, t0)) + ')';
    var N = 48, all = []; for (var k = 0; k < N; k++) all.push(true);
    var rows = st.list.map(function (c) {
      var cells = []; for (var k = 0; k < N; k++) { var ms = t0 + k * 18e5, p = parts(c.tz, ms), lh = p.h + p.mi / 60, s = status(lh + 0.01); if (s !== 'w') all[k] = false; cells.push({ s: s, p: p, k: k }); }
      return { c: c, cells: cells };
    });
    var cursor = '<div class="wt-cur" style="left:' + (st.slide / 1440 * 100).toFixed(2) + '%"></div>';
    var html = '<div class="wt-row"><div class="wt-rn">Everyone free<small>overlap</small></div><div class="wt-bar">' + all.map(function (a, k) { return '<i class="' + (a ? 'w' : 'n') + '" style="' + (a ? 'background:#b79cff' : 'opacity:.35') + '"></i>'; }).join('') + cursor + '</div></div>';
    html += rows.map(function (r) {
      return '<div class="wt-row"><div class="wt-rn">' + O.esc(r.c.name) + '<small>' + fmtOff(off(r.c.tz, t0)) + '</small></div><div class="wt-bar">' + r.cells.map(function (x) { var lab = x.k % 4 === 0 ? (st.h24 ? O.pad(x.p.h) : (x.p.h % 12 || 12)) : ''; return '<i class="' + x.s + '" title="' + hm(x.p) + '">' + lab + '</i>'; }).join('') + cursor + '</div></div>';
    }).join('');
    $('#tl').innerHTML = html;
    pickRender(t0, rows);
    // windows
    var wins = [], s = -1; for (k = 0; k <= N; k++) { if (k < N && all[k]) { if (s < 0) s = k; } else if (s >= 0) { wins.push([s, k]); s = -1; } }
    var bestEl = $('#best');
    if (wins.length) {
      bestEl.innerHTML = '<b>Best time to meet:</b> everyone is within working hours (' + O.pad(st.ws) + ':00-' + O.pad(st.we % 24) + ':00 local) during:<ul>' + wins.map(function (w) {
        return '<li>' + rows.map(function (r) { return '<b style="color:var(--fg)">' + O.esc(r.c.name) + '</b> ' + hm(r.cells[w[0]].p) + ' - ' + hm(parts(r.c.tz, t0 + w[1] * 18e5)); }).join(' &middot; ') + '</li>';
      }).join('') + '</ul>';
    } else {
      var best = -1, bi = 0, cnt = []; for (k = 0; k < N; k++) { var n = rows.filter(function (r) { return r.cells[k].s === 'w'; }).length; cnt.push(n); if (n > best) { best = n; bi = k; } }
      bestEl.innerHTML = '<b>No time works for everyone</b> with ' + O.pad(st.ws) + ':00-' + O.pad(st.we % 24) + ':00 working hours. Closest option: <b>' + best + ' of ' + rows.length + '</b> cities in working hours at ' + rows.map(function (r) { return O.esc(r.c.name) + ' ' + hm(r.cells[bi].p); }).join(', ') + '. Try wider working hours or move one person to an early/late slot.';
    }
    save();
  }
  function pickRender(t0, rows) {
    var ms = t0 + st.slide * 60000;
    $('#pickRow').innerHTML = st.list.map(function (c) {
      var p = parts(c.tz, ms), s = status(p.h + p.mi / 60 + 0.01);
      return '<div class="' + (s === 'w' ? 'ok' : s === 'e' ? 'bad' : '') + '"><span class="o-lb" style="margin:0 0 4px">' + O.esc(c.name) + '</span><b>' + hm(p) + '</b>' + new Date(Date.UTC(p.y, p.mo - 1, p.d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) + ' &middot; ' + (s === 'w' ? 'working' : s === 'e' ? 'early/late' : 'night') + '</div>';
    }).join('');
    O.$$('.wt-cur').forEach(function (c) { c.style.left = (st.slide / 1440 * 100).toFixed(2) + '%'; });
  }
  $('#tslider').addEventListener('input', function (e) { st.slide = +e.target.value; var base = st.list[0]; if (base) pickRender(startOf(st.date, base.tz)); });
  $('#tslider').addEventListener('change', save);
  $('#pdate').addEventListener('change', function (e) { if (e.target.value) { st.date = e.target.value; renderPlanner(); } });
  $('#ws').addEventListener('change', function (e) { st.ws = +e.target.value; renderPlanner(); });
  $('#we').addEventListener('change', function (e) { st.we = +e.target.value; renderPlanner(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(true); });

  load(); renderCards();
})();
