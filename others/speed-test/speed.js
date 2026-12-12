(function () {
  'use strict';
  var $ = O.$, BASE = 'https://speed.cloudflare.com/';
  var WARM = 3, MEASURE = 10, DL_STREAMS = 6, UL_STREAMS = 4, CHUNK = 4 * 1024 * 1024;
  var el = { go: $('#go'), stop: $('#stop'), live: $('#live'), phase: $('#phase'), sub: $('#sub'), prog: $('#prog'), err: $('#err'), chart: $('#chart') };
  var state = { running: false, abort: null, points: [], log: [], res: null, server: '' };
  var uploadBuf = (function () { var b = new Uint8Array(CHUNK); for (var i = 0; i < CHUNK; i += 65536) crypto.getRandomValues(b.subarray(i, Math.min(i + 65536, CHUNK))); return b; })();
  var uploadBlob = new Blob([uploadBuf]);

  /* ---------- device info ---------- */
  var nc = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  function browserName() {
    var u = navigator.userAgent, m;
    if ((m = u.match(/Edg\/([\d.]+)/))) return 'Edge ' + m[1].split('.')[0];
    if ((m = u.match(/OPR\/([\d.]+)/))) return 'Opera ' + m[1].split('.')[0];
    if ((m = u.match(/Firefox\/([\d.]+)/))) return 'Firefox ' + m[1].split('.')[0];
    if ((m = u.match(/Chrome\/([\d.]+)/))) return 'Chrome ' + m[1].split('.')[0];
    if ((m = u.match(/Version\/([\d.]+).*Safari/))) return 'Safari ' + m[1].split('.')[0];
    return 'Unknown browser';
  }
  function deviceName() {
    var u = navigator.userAgent, p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    var mob = /Android|iPhone|iPad|Mobile/i.test(u) ? 'Mobile' : 'Desktop';
    var os = /Windows/i.test(u) ? 'Windows' : /Android/i.test(u) ? 'Android' : /iPhone|iPad|iPod/i.test(u) ? 'iOS' : /Mac/i.test(u) ? 'macOS' : /Linux/i.test(u) ? 'Linux' : p;
    return os + ' ' + mob + ' (' + screen.width + 'x' + screen.height + ')';
  }
  function netInfo() {
    if (!nc) return { txt: 'Not supported by this browser', type: '' };
    var parts = [];
    if (nc.type) parts.push(nc.type);
    if (nc.effectiveType) parts.push(nc.effectiveType);
    if (nc.downlink) parts.push('~' + nc.downlink + ' Mbps est.');
    if (nc.rtt != null) parts.push('rtt ' + nc.rtt + ' ms');
    if (nc.saveData) parts.push('data saver on');
    return { txt: parts.join(' / ') || 'Available, no details', type: nc.type || nc.effectiveType || '' };
  }
  var ni = netInfo();
  $('#rConn').textContent = ni.type ? ni.type : 'Unknown';
  $('#rConnS').textContent = ni.txt;

  /* ---------- chart ---------- */
  function fit(c) { var r = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2); var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return { w: c.width, h: c.height, dpr: dpr }; }
  function drawChart() {
    var c = el.chart, f = fit(c), g = c.getContext('2d'), W = f.w, H = f.h, P = 28 * f.dpr, pts = state.points;
    g.clearRect(0, 0, W, H);
    var max = 10; pts.forEach(function (p) { if (p.v > max) max = p.v; }); max = niceMax(max * 1.1);
    var total = (WARM + MEASURE) * 2, tx = function (t) { return P + (W - P - 8 * f.dpr) * Math.min(t / total, 1); }, ty = function (v) { return H - 22 * f.dpr - (H - 36 * f.dpr) * (v / max); };
    g.font = (10 * f.dpr) + 'px Archivo,sans-serif'; g.fillStyle = 'rgba(243,240,233,.5)'; g.strokeStyle = 'rgba(243,240,233,.08)'; g.lineWidth = 1;
    for (var i = 0; i <= 4; i++) { var v = max * i / 4, y = ty(v); g.beginPath(); g.moveTo(P, y); g.lineTo(W, y); g.stroke(); g.fillText(Math.round(v), 2, y - 3 * f.dpr); }
    g.fillText('seconds ->', W - 66 * f.dpr, H - 6 * f.dpr);
    var phases = ['Download', 'Upload'], cols = ['#19d3ff', '#ff4a1c'];
    phases.forEach(function (ph, k) {
      var s = pts.filter(function (p) { return p.phase === ph; }); if (s.length < 2) return;
      g.beginPath(); s.forEach(function (p, j) { var x = tx(p.t), y = ty(p.v); j ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.strokeStyle = cols[k]; g.lineWidth = 2.5 * f.dpr; g.lineJoin = 'round'; g.stroke();
      g.lineTo(tx(s[s.length - 1].t), ty(0)); g.lineTo(tx(s[0].t), ty(0)); g.closePath();
      var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, cols[k] + '55'); gr.addColorStop(1, cols[k] + '00'); g.fillStyle = gr; g.fill();
      g.fillStyle = 'rgba(243,240,233,.5)';
    });
  }
  function niceMax(v) { var p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }

  /* ---------- helpers ---------- */
  function sleep(ms, sig) { return new Promise(function (res) { var t = setTimeout(res, ms); if (sig) sig.addEventListener('abort', function () { clearTimeout(t); res(); }); }); }
  function setPhase(p, s) { el.phase.textContent = p; if (s != null) el.sub.textContent = s; }
  function showErr(m) { el.err.hidden = false; el.err.innerHTML = m; }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; }
  function rnd() { return Math.random().toString(36).slice(2); }

  /* ---------- ping / jitter / loss ---------- */
  async function pingTest(sig) {
    var N = 30, times = [], fail = 0;
    for (var i = 0; i < N; i++) {
      if (sig.aborted) break;
      var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 2500), t0 = performance.now();
      sig.addEventListener('abort', function () { ctl.abort(); }, { once: true });
      try {
        var r = await fetch(BASE + '__down?bytes=0&r=' + rnd(), { cache: 'no-store', signal: ctl.signal });
        if (i === 0 && !state.server) {
          var colo = r.headers.get('cf-meta-colo'), city = r.headers.get('cf-meta-city'), cc = r.headers.get('cf-meta-country');
          state.server = [city, cc].filter(Boolean).join(', ') + (colo ? ' (' + colo + ')' : '');
        }
        await r.arrayBuffer();
        if (i > 0) times.push(performance.now() - t0); // first request pays connection setup
      } catch (e) { if (sig.aborted) break; if (i === 0 && !times.length) { clearTimeout(to); throw e; } fail++; }
      clearTimeout(to);
      el.prog.style.width = (i + 1) / N * 100 + '%'; setPhase('Ping', 'Checking latency ' + (i + 1) + '/' + N);
      await sleep(50, sig);
    }
    var ms = median(times), j = 0;
    for (i = 1; i < times.length; i++) j += Math.abs(times[i] - times[i - 1]);
    return { ping: ms, jitter: times.length > 1 ? j / (times.length - 1) : 0, loss: (fail / Math.max(1, times.length + fail)) * 100, samples: times.length };
  }

  /* ---------- generic throughput runner ---------- */
  function runThroughput(phase, startStreams, sig) {
    return new Promise(function (resolve) {
      var counter = { bytes: 0 }, t0 = performance.now(), last = 0, lastSec = 0, win = [], rows = [], tick;
      var stop = startStreams(counter, sig);
      var total = WARM + MEASURE;
      tick = setInterval(function () {
        var now = performance.now(), t = (now - t0) / 1000;
        win.push([now, counter.bytes]); while (win.length > 5) win.shift();
        var a = win[0], b = win[win.length - 1], inst = b[0] > a[0] ? (b[1] - a[1]) * 8 / ((b[0] - a[0]) / 1000) / 1e6 : 0;
        el.live.textContent = inst.toFixed(inst >= 100 ? 0 : 1);
        state.points.push({ t: (phase === 'Upload' ? WARM + MEASURE : 0) + t, v: inst, phase: phase });
        el.prog.style.width = Math.min(t / total, 1) * 100 + '%';
        setPhase(phase + (t < WARM ? ' (warm-up)' : ''), t < WARM ? 'Warming up connections, not counted' : 'Measuring ' + Math.ceil(t - WARM) + '/' + MEASURE + ' s');
        if (Math.floor(t) > lastSec && lastSec < total) {
          var sec = lastSec + 1, mbps = (counter.bytes - last) * 8 / 1e6; last = counter.bytes; lastSec = sec;
          rows.push({ sec: sec, phase: phase, warm: sec <= WARM, mbps: mbps });
        }
        drawChart();
        if (t >= total || sig.aborted) { clearInterval(tick); stop(); finish(); }
      }, 250);
      function finish() {
        var m = rows.filter(function (r) { return !r.warm; }).map(function (r) { return r.mbps; });
        resolve({ rows: rows, avg: m.length ? m.reduce(function (a, b) { return a + b; }, 0) / m.length : 0, peak: m.length ? Math.max.apply(null, m) : 0, bytes: counter.bytes });
      }
    });
  }

  function downloadStreams(counter, sig) {
    var ctls = [];
    for (var i = 0; i < DL_STREAMS; i++) (function loop() {
      var ctl = new AbortController(); ctls.push(ctl);
      fetch(BASE + '__down?bytes=100000000&r=' + rnd(), { cache: 'no-store', signal: ctl.signal }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var rd = r.body.getReader();
        return (function pump() { return rd.read().then(function (x) { if (x.done) return; counter.bytes += x.value.length; return pump(); }); })();
      }).then(function () { if (!sig.aborted && !ctl.signal.aborted) loop(); }).catch(function () { /* aborted at end, or blocked */ });
    })();
    return function () { ctls.forEach(function (c) { try { c.abort(); } catch (e) { } }); };
  }
  function uploadStreams(counter, sig) {
    var xs = [], dead = false, fails = 0;
    function loop() {
      if (dead || sig.aborted) return;
      var x = new XMLHttpRequest(), prev = 0; xs.push(x);
      x.open('POST', BASE + '__up?r=' + rnd());
      x.upload.onprogress = function (e) { counter.bytes += e.loaded - prev; prev = e.loaded; };
      x.onload = function () { counter.bytes += CHUNK - prev; loop(); };
      x.onerror = x.ontimeout = function () { if (dead) return; if (++fails < 6) setTimeout(loop, 200); };
      x.send(uploadBlob);
    }
    for (var i = 0; i < UL_STREAMS; i++) loop();
    return function () { dead = true; xs.forEach(function (x) { try { x.abort(); } catch (e) { } }); };
  }

  /* ---------- main flow ---------- */
  async function start() {
    if (state.running) return;
    if (!navigator.onLine) { showErr('<b>You look offline.</b> Wi-Fi ya mobile data check karein, phir dobara try karein.'); return; }
    state.running = true; state.points = []; state.log = []; state.server = ''; state.res = null; el.err.hidden = true;
    var ac = new AbortController(); state.abort = ac; var sig = ac.signal;
    el.go.disabled = true; el.stop.disabled = false; $('#report').hidden = true;
    ['rDown', 'rUp', 'rPing', 'rJit', 'rLoss', 'rSrv'].forEach(function (i) { $('#' + i).textContent = '–'; });
    var res = { down: null, up: null, ping: null, jitter: null, loss: null, ts: Date.now(), partial: false };
    try {
      setPhase('Ping', 'Connecting to test server'); el.live.textContent = '0.0';
      var p;
      try { p = await pingTest(sig); } catch (e) {
        throw new Error('blocked');
      }
      if (sig.aborted) throw new Error('stopped');
      if (!p.samples) throw new Error('blocked');
      res.ping = p.ping; res.jitter = p.jitter; res.loss = p.loss;
      $('#rPing').textContent = p.ping.toFixed(0); $('#rJit').textContent = p.jitter.toFixed(1); $('#rLoss').textContent = p.loss.toFixed(p.loss ? 1 : 0); $('#rSrv').textContent = state.server || 'Cloudflare';
      el.live.textContent = '0.0';
      var dl = await runThroughput('Download', downloadStreams, sig);
      state.log = state.log.concat(dl.rows);
      if (!sig.aborted && dl.bytes < 50000) throw new Error('blocked');
      res.down = dl.avg; res.downPeak = dl.peak; $('#rDown').textContent = dl.avg.toFixed(dl.avg >= 100 ? 0 : 1);
      if (sig.aborted) throw new Error('stopped');
      el.live.textContent = '0.0'; setPhase('Upload', 'Starting upload'); await sleep(400, sig);
      var ul = await runThroughput('Upload', uploadStreams, sig);
      state.log = state.log.concat(ul.rows);
      if (!sig.aborted && ul.bytes < 20000) { res.up = null; showErr('<b>Upload test could not run.</b> Download and ping are valid. An ad-blocker, VPN or firewall may block uploads to speed.cloudflare.com.'); }
      else { res.up = ul.avg; res.upPeak = ul.peak; $('#rUp').textContent = ul.avg.toFixed(ul.avg >= 100 ? 0 : 1); }
      if (sig.aborted) throw new Error('stopped');
      finishOk(res);
    } catch (e) {
      if (e.message === 'stopped') { res.partial = true; setPhase('Stopped', 'Test stopped. Partial results are shown below.'); if (res.down != null) finishOk(res, true); }
      else if (e.message === 'blocked') { setPhase('Failed', 'Could not reach the test server'); showErr('<b>Test server unreachable.</b> This usually means: no internet, a VPN or proxy that blocks speed.cloudflare.com, a strict ad-blocker/DNS filter, or a firewall. Try disabling VPN/ad-block for this page and run again.'); }
      else { setPhase('Failed', 'Something went wrong'); showErr('<b>Unexpected error:</b> ' + O.esc(e.message || e)); }
    }
    state.running = false; el.go.disabled = false; el.stop.disabled = true; el.go.textContent = 'Test again';
  }

  function rate(r) {
    var d = r.down || 0, u = r.up, p = r.ping, j = r.jitter, out = [];
    var st = d >= 25 ? ['4K / Ultra HD', 'ok'] : d >= 5 ? ['HD video', 'ok'] : d >= 3 ? ['SD video only', 'warn'] : ['Struggles with video', 'bad'];
    out.push(['Streaming (YouTube, Netflix)', st]);
    var gm = p <= 50 && j <= 15 && r.loss < 2 ? ['Great for gaming', 'ok'] : p <= 100 && j <= 30 ? ['Playable', 'warn'] : ['Laggy for gaming', 'bad'];
    out.push(['Online gaming', gm]);
    var vc = d >= 3 && (u == null || u >= 3) && p <= 150 && j <= 40 ? ['Good for calls', 'ok'] : d >= 1.5 && (u == null || u >= 1.5) ? ['Audio OK, video shaky', 'warn'] : ['Poor for calls', 'bad'];
    out.push(['Video calls (Zoom, Meet, WhatsApp)', vc]);
    var bw = d >= 10 ? ['Fast downloads', 'ok'] : d >= 3 ? ['Fine for browsing', 'warn'] : ['Slow', 'bad'];
    out.push(['Browsing and downloads', bw]);
    return out;
  }
  function finishOk(res, partial) {
    state.res = res; if (!partial) setPhase('Done', 'Test complete');
    el.live.textContent = (res.down || 0).toFixed(1); el.prog.style.width = '100%';
    var info = { dev: deviceName(), br: browserName(), net: netInfo(), time: new Date(res.ts) };
    $('#report').hidden = false;
    $('#dDev').textContent = info.dev; $('#dBr').textContent = info.br; $('#dNet').textContent = info.net.txt;
    $('#dTime').textContent = info.time.toLocaleString() + ' (' + Intl.DateTimeFormat().resolvedOptions().timeZone + ')';
    $('#rating').innerHTML = rate(res).map(function (r) { return '<li><span>' + r[0] + '</span><span class="o-badge ' + r[1][1] + '">' + r[1][0] + '</span></li>'; }).join('');
    $('#logBody').innerHTML = state.log.map(function (r) { return '<tr><td>' + r.sec + ' s</td><td>' + r.phase + (r.warm ? ' <span class="o-badge">warm-up</span>' : '') + '</td><td class="r">' + r.mbps.toFixed(2) + '</td></tr>'; }).join('');
    planCalc();
    var h = O.store.get('speedhist', []); h.unshift({ ts: res.ts, down: res.down, up: res.up, ping: res.ping, jitter: res.jitter, loss: res.loss }); O.store.set('speedhist', h.slice(0, 40)); renderHist();
    setTimeout(function () { $('#report').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }, 300);
  }

  /* ---------- plan compare ---------- */
  var planIn = $('#plan'); planIn.value = O.store.get('plan', '') || '';
  function planCalc() {
    var v = parseFloat(planIn.value), out = $('#planOut'); if (v > 0) O.store.set('plan', v);
    if (!(v > 0) || !state.res || state.res.down == null) { out.textContent = 'Enter your plan speed to see how much you actually get.'; return; }
    var pct = state.res.down / v * 100, tag = pct >= 80 ? 'Healthy: you get most of what you pay for.' : pct >= 50 ? 'Lower than expected. Try near the router, or on a wired connection.' : 'Far below plan. Restart the router, pause other devices, then retest. If it stays low, contact your ISP.';
    out.innerHTML = '<b>' + pct.toFixed(0) + '%</b> of your ' + v + ' Mbps plan<br><span style="color:var(--mute);font-size:.9rem">' + tag + ' (Plans advertise "up to" speed; Wi-Fi often loses 20-40%.)</span>';
  }
  planIn.addEventListener('input', planCalc);

  /* ---------- history ---------- */
  function renderHist() {
    var h = O.store.get('speedhist', []);
    $('#histBody').innerHTML = h.length ? h.map(function (r) { return '<tr><td>' + new Date(r.ts).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</td><td class="r">' + (r.down == null ? '-' : r.down.toFixed(1)) + '</td><td class="r">' + (r.up == null ? '-' : r.up.toFixed(1)) + '</td><td class="r">' + (r.ping == null ? '-' : r.ping.toFixed(0)) + '</td></tr>'; }).join('') : '<tr><td colspan="4" style="color:var(--mute)">No tests yet. Run one and it will be saved here (this browser only).</td></tr>';
    var c = $('#trend'), f = fit(c), g = c.getContext('2d'), W = f.w, H = f.h, P = 28 * f.dpr; g.clearRect(0, 0, W, H);
    var d = h.slice().reverse(); if (d.length < 2) { g.fillStyle = 'rgba(243,240,233,.5)'; g.font = 13 * f.dpr + 'px Archivo,sans-serif'; g.fillText('Run at least 2 tests to see a trend', 16 * f.dpr, H / 2); return; }
    var max = 1; d.forEach(function (r) { max = Math.max(max, r.down || 0, r.up || 0); }); max = niceMax(max * 1.1);
    var x = function (i) { return P + (W - P - 10 * f.dpr) * i / (d.length - 1); }, y = function (v) { return H - 18 * f.dpr - (H - 30 * f.dpr) * v / max; };
    g.strokeStyle = 'rgba(243,240,233,.08)'; g.fillStyle = 'rgba(243,240,233,.5)'; g.font = 10 * f.dpr + 'px Archivo,sans-serif';
    for (var i = 0; i <= 4; i++) { var yy = y(max * i / 4); g.beginPath(); g.moveTo(P, yy); g.lineTo(W, yy); g.stroke(); g.fillText(Math.round(max * i / 4), 2, yy - 3); }
    [['down', '#19d3ff'], ['up', '#ff4a1c']].forEach(function (s) {
      g.beginPath(); var started = false; d.forEach(function (r, i) { if (r[s[0]] == null) return; started ? g.lineTo(x(i), y(r[s[0]])) : g.moveTo(x(i), y(r[s[0]])); started = true; });
      g.strokeStyle = s[1]; g.lineWidth = 2.5 * f.dpr; g.stroke(); g.fillStyle = s[1];
      d.forEach(function (r, i) { if (r[s[0]] == null) return; g.beginPath(); g.arc(x(i), y(r[s[0]]), 3.5 * f.dpr, 0, 7); g.fill(); });
    });
  }
  $('#clrHist').addEventListener('click', function () { if (confirm('Delete all saved speed tests from this browser?')) { O.store.set('speedhist', []); renderHist(); O.toast('History cleared'); } });

  /* ---------- exports ---------- */
  function textReport() {
    var r = state.res; if (!r) return '';
    var info = netInfo(), L = [];
    L.push('INTERNET SPEED TEST REPORT', 'Usman Khan Portfolio - Others / Speed Test', '');
    L.push('Date/time : ' + new Date(r.ts).toLocaleString() + ' (' + Intl.DateTimeFormat().resolvedOptions().timeZone + ')');
    L.push('Device    : ' + deviceName(), 'Browser   : ' + browserName(), 'Connection: ' + info.txt, 'Server    : ' + (state.server || 'Cloudflare'), '');
    L.push('Download  : ' + fx(r.down) + ' Mbps (peak ' + fx(r.downPeak) + ')', 'Upload    : ' + fx(r.up) + ' Mbps (peak ' + fx(r.upPeak) + ')', 'Ping      : ' + fx(r.ping, 0) + ' ms', 'Jitter    : ' + fx(r.jitter, 1) + ' ms', 'Pkt loss  : ' + fx(r.loss, 1) + ' % (estimate from failed HTTPS probes)', '');
    L.push('RATING'); rate(r).forEach(function (x) { L.push(' - ' + x[0] + ': ' + x[1][0]); });
    L.push('', 'PER-SECOND LOG (Mbps)'); state.log.forEach(function (x) { L.push(pad(x.phase, 9) + ' ' + pad(x.sec + 's', 4) + ' ' + x.mbps.toFixed(2) + (x.warm ? '  (warm-up, not counted)' : '')); });
    L.push('', 'Method: parallel streams to speed.cloudflare.com, 3 s warm-up + 10 s measured per direction.');
    return L.join('\n');
  }
  function fx(v, dp) { return v == null ? 'n/a' : v.toFixed(dp == null ? 2 : dp); }
  function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
  function stamp() { var t = new Date(state.res.ts); return t.getFullYear() + O.pad(t.getMonth() + 1) + O.pad(t.getDate()) + '-' + O.pad(t.getHours()) + O.pad(t.getMinutes()); }
  $('#dlTxt').addEventListener('click', function () { if (state.res) O.download(textReport(), 'speedtest-' + stamp() + '.txt'); });
  $('#dlCsv').addEventListener('click', function () {
    if (!state.res) return; var r = state.res, rows = [['section', 'key', 'value']];
    rows.push(['summary', 'timestamp', new Date(r.ts).toISOString()], ['summary', 'download_mbps', fx(r.down)], ['summary', 'upload_mbps', fx(r.up)], ['summary', 'ping_ms', fx(r.ping, 1)], ['summary', 'jitter_ms', fx(r.jitter, 1)], ['summary', 'packet_loss_pct_est', fx(r.loss, 1)], ['device', 'device', deviceName()], ['device', 'browser', browserName()], ['device', 'connection', netInfo().txt]);
    state.log.forEach(function (x) { rows.push(['per_second', x.phase + '_' + x.sec + 's' + (x.warm ? '_warmup' : ''), x.mbps.toFixed(2)]); });
    O.download(O.csv(rows), 'speedtest-' + stamp() + '.csv', 'text/csv');
  });
  $('#dlPdf').addEventListener('click', function () {
    if (!state.res) return; var r = state.res, W = [243, 240, 233], K = [10, 10, 11], G = [110, 110, 115], A = [255, 74, 28], ops = [];
    ops.push({ t: 'rect', x: 0, y: 0, w: 595, h: 120, fill: K });
    ops.push({ t: 'text', x: 40, y: 56, s: 'Internet Speed Test Report', size: 24, bold: 1, color: W });
    ops.push({ t: 'text', x: 40, y: 82, s: new Date(r.ts).toLocaleString() + '  |  ' + Intl.DateTimeFormat().resolvedOptions().timeZone, size: 10, color: [190, 190, 190] });
    ops.push({ t: 'rect', x: 40, y: 104, w: 40, h: 4, fill: A });
    var tiles = [['DOWNLOAD', fx(r.down, 1), 'Mbps'], ['UPLOAD', fx(r.up, 1), 'Mbps'], ['PING', fx(r.ping, 0), 'ms'], ['JITTER', fx(r.jitter, 1), 'ms'], ['LOSS (EST.)', fx(r.loss, 1), '%']];
    tiles.forEach(function (t, i) { var x = 40 + i * 104; ops.push({ t: 'rect', x: x, y: 140, w: 96, h: 70, fill: [243, 240, 233] }, { t: 'text', x: x + 10, y: 158, s: t[0], size: 7.5, bold: 1, color: G }, { t: 'text', x: x + 10, y: 188, s: t[1], size: 22, bold: 1, color: K }, { t: 'text', x: x + 10, y: 202, s: t[2], size: 8, color: G }); });
    var y = 240; ops.push({ t: 'text', x: 40, y: y, s: 'RATING', size: 9, bold: 1, color: A }); y += 18;
    rate(r).forEach(function (x) { ops.push({ t: 'text', x: 40, y: y, s: x[0], size: 10.5, color: K }, { t: 'text', x: 555, y: y, s: x[1][0], size: 10.5, bold: 1, color: K, align: 'r' }); y += 17; });
    y += 12; ops.push({ t: 'text', x: 40, y: y, s: 'DEVICE AND CONNECTION', size: 9, bold: 1, color: A }); y += 18;
    [['Device', deviceName()], ['Browser', browserName()], ['Connection', netInfo().txt], ['Server', state.server || 'Cloudflare']].forEach(function (x) { ops.push({ t: 'text', x: 40, y: y, s: x[0], size: 10, color: G }, { t: 'text', x: 130, y: y, s: x[1], size: 10, color: K }); y += 16; });
    y += 12; ops.push({ t: 'text', x: 40, y: y, s: 'PER-SECOND LOG (Mbps)', size: 9, bold: 1, color: A }); y += 8;
    var half = Math.ceil(state.log.length / 2);
    for (var i = 0; i < half; i++) { y += 15; [0, 1].forEach(function (c) { var x = state.log[i + c * half]; if (!x) return; var ox = 40 + c * 270; ops.push({ t: 'text', x: ox, y: y, s: x.phase + ' ' + x.sec + 's' + (x.warm ? ' (warm-up)' : ''), size: 9.5, color: x.warm ? G : K }, { t: 'text', x: ox + 230, y: y, s: x.mbps.toFixed(2), size: 9.5, bold: 1, color: x.warm ? G : K, align: 'r' }); }); }
    ops.push({ t: 'line', x1: 40, y1: 800, x2: 555, y2: 800, color: [200, 200, 200] }, { t: 'text', x: 40, y: 816, s: 'Generated in your browser. Packet loss is an estimate from failed HTTPS probes. Source: speed.cloudflare.com', size: 8, color: G });
    O.pdf([ops], 'speedtest-' + stamp() + '.pdf');
  });
  $('#cpShare').addEventListener('click', function () {
    if (!state.res) return; var r = state.res;
    O.copy('My internet speed: Download ' + fx(r.down, 1) + ' Mbps, Upload ' + fx(r.up, 1) + ' Mbps, Ping ' + fx(r.ping, 0) + ' ms, Jitter ' + fx(r.jitter, 1) + ' ms (' + new Date(r.ts).toLocaleDateString() + '). Test yours: ' + location.href.split('#')[0], 'Share text copied!');
  });

  el.go.addEventListener('click', start);
  el.stop.addEventListener('click', function () { if (state.abort) state.abort.abort(); });
  window.addEventListener('resize', O.debounce(function () { drawChart(); renderHist(); }, 150));
  window.addEventListener('offline', function () { if (state.running) { state.abort.abort(); showErr('<b>Connection lost</b> during the test.'); } });
  drawChart(); renderHist();
})();
