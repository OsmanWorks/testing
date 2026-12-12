(function () {
  'use strict';
  var $ = O.$, cv = $('#cv'), g = cv.getContext('2d'), stage = $('#stage');
  var W = 360, H = 640, HZ, BASE, DPR = 1, LANE = 92;
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var G = { state: 'menu', t: 0, dist: 0, coins: 0, score: 0, mult: 1, bestMult: 1, streak: 0, lastCoin: 0, speed: 14, shield: 0, lane: 1, px: 0, tilt: 0, objs: [], parts: [], spawnAcc: 0, prevFree: 1, shake: 0, flash: 0, over: 0, saved: false };
  var best = O.store.get('rr_best', 0), muted = O.store.get('rr_mute', false);
  $('#bestStart').textContent = best;

  /* ---------- sizing ---------- */
  function resize() {
    var r = stage.getBoundingClientRect(); DPR = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * DPR); cv.height = Math.round(r.height * DPR);
    H = Math.max(520, Math.round(W * r.height / r.width)); HZ = H * 0.3; BASE = H * 0.84;
  }
  window.addEventListener('resize', O.debounce(resize, 100)); resize();
  var sc = function (d) { return 1 / (1 + d / 9); }, Y = function (d) { return HZ + (BASE - HZ) * sc(d); }, LX = function (lane, d) { return W / 2 + (lane - 1) * LANE * sc(d); };

  /* ---------- audio (generated, no files) ---------- */
  var AC = null, master, hum, humG;
  function audio() {
    if (AC || muted) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .5; master.connect(AC.destination);
      hum = AC.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 55; humG = AC.createGain(); humG.gain.value = 0; var f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; hum.connect(f); f.connect(humG); humG.connect(master); hum.start();
    } catch (e) { AC = null; }
  }
  function tone(f1, f2, dur, type, vol) { if (!AC || muted) return; var o = AC.createOscillator(), v = AC.createGain(), t = AC.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); v.gain.setValueAtTime(vol || .25, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v); v.connect(master); o.start(t); o.stop(t + dur + .02); }
  function noise(dur, vol, freq) { if (!AC || muted) return; var n = AC.sampleRate * dur, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n); var s = AC.createBufferSource(), v = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 1200; s.buffer = b; v.gain.value = vol || .3; s.connect(f); f.connect(v); v.connect(master); s.start(); }
  var sfx = { coin: function () { tone(880, 1320, .12, 'sine', .22); }, lane: function () { noise(.1, .08, 900); }, crash: function () { noise(.6, .5, 700); tone(160, 40, .5, 'sawtooth', .3); }, shield: function () { tone(400, 1200, .3, 'triangle', .25); }, block: function () { tone(600, 200, .25, 'square', .2); noise(.2, .2, 2000); } };
  function setMute(m) { muted = m; O.store.set('rr_mute', m); var b = $('#sndBtn'); b.innerHTML = m ? '&#128263;' : '&#128266;'; b.setAttribute('aria-label', m ? 'Sound off' : 'Sound on'); b.setAttribute('aria-pressed', String(!m)); if (humG) humG.gain.value = 0; if (!m) audio(); }
  setMute(muted);

  /* ---------- helpers ---------- */
  var rnd = function (a, b) { return a + Math.random() * (b - a); }, pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var TRUCK = [['#e8423a', '#ffd23f'], ['#1f9d8a', '#ffe9a8'], ['#3a6fe8', '#ff9ec7'], ['#8a3fe8', '#7ff0a1'], ['#e88a3a', '#fff']];
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  /* ---------- game flow ---------- */
  function startGame() {
    audio(); if (AC && AC.state === 'suspended') AC.resume();
    Object.assign(G, { state: 'play', t: 0, dist: 0, coins: 0, score: 0, mult: 1, bestMult: 1, streak: 0, lastCoin: 0, speed: 14, shield: 0, lane: 1, px: 0, tilt: 0, objs: [], parts: [], spawnAcc: 6, prevFree: 1, shake: 0, flash: 0, over: 0, saved: false });
    ['ovStart', 'ovOver', 'ovPause', 'ovLb'].forEach(function (i) { $('#' + i).hidden = true; }); $('#pauseBtn').hidden = false; stage.focus && 0;
  }
  function pause(p) {
    if (G.state === 'play' && p) { G.state = 'pause'; $('#ovPause').hidden = false; if (humG) humG.gain.value = 0; $('#resumeBtn').focus(); }
    else if (G.state === 'pause' && !p) { G.state = 'play'; $('#ovPause').hidden = true; last = performance.now(); }
  }
  function gameOver() {
    G.state = 'over'; sfx.crash(); G.shake = reduce ? 0 : 14; G.flash = 1; burst(LX(G.px, 0), BASE - 30, '#ff5d3a', 30); if (humG) humG.gain.value = 0;
    var s = Math.floor(G.score); var isBest = s > best; if (isBest) { best = s; O.store.set('rr_best', best); }
    setTimeout(function () {
      $('#pauseBtn').hidden = true; $('#finalScore').textContent = s; $('#fDist').textContent = Math.floor(G.dist); $('#fCoins').textContent = G.coins; $('#fMult').textContent = 'x' + G.bestMult;
      $('#newBest').textContent = isBest && s > 0 ? 'New best!' : 'Game over'; $('#bestStart').textContent = best; $('#nm').value = O.store.get('rr_name', ''); $('#nameForm').hidden = s < 1; G.saved = false;
      $('#ovOver').hidden = false; $('#againBtn').focus();
    }, 650);
  }

  /* ---------- spawning ---------- */
  function spawnRow() {
    var lvl = Math.min(1, G.t / 70), free = G.prevFree + pick([-1, 0, 0, 1]); free = Math.max(0, Math.min(2, free));
    var blocked = [0, 1, 2].filter(function (l) { return l !== free; });
    if (Math.random() > 0.35 + lvl * 0.6) blocked.splice(Math.floor(Math.random() * 2), 1); // sometimes only one blocker
    blocked.forEach(function (l) { var r = Math.random(), type = r < .42 ? 'truck' : r < .62 ? 'rick' : r < .82 ? 'cone' : 'barrier'; G.objs.push({ k: type, lane: l, d: 64, c: pick(TRUCK), w: rnd(0, 1) }); });
    G.prevFree = free;
    if (Math.random() < .015) G.objs.push({ k: 'shield', lane: free, d: 64 });
    else if (Math.random() < .7) { var n = 3 + Math.floor(Math.random() * 3); for (var i = 0; i < n; i++) G.objs.push({ k: 'coin', lane: free, d: 64 + 5 + i * 3.6 }); }
  }

  /* ---------- particles ---------- */
  function burst(x, y, col, n) { for (var i = 0; i < n; i++) G.parts.push({ x: x, y: y, vx: rnd(-140, 140), vy: rnd(-220, 40), life: rnd(.4, .9), t: 0, c: col, r: rnd(2, 5) }); }

  /* ---------- update ---------- */
  function update(dt) {
    if (G.state !== 'play') { if (G.state === 'over') { G.over += dt; } updateParts(dt); G.shake *= .9; G.flash *= .9; return; }
    G.t += dt; var lvlSpeed = 14 + Math.min(27, G.t * 0.46); G.speed += (lvlSpeed - G.speed) * Math.min(1, dt * 2);
    var adv = G.speed * dt; G.dist += adv * .5; G.score += adv * .5 + 0;
    G.px += (G.lane - G.px) * Math.min(1, dt * 14); G.tilt = (G.lane - G.px) * .35;
    G.spawnAcc += adv; var gap = G.speed * Math.max(.6, .88 - G.t * .003); if (G.spawnAcc >= gap) { G.spawnAcc = 0; spawnRow(); }
    if (G.shield > 0) G.shield -= dt; if (G.mult > 1 && G.t - G.lastCoin > 6) { G.mult = 1; G.streak = 0; }
    for (var i = G.objs.length - 1; i >= 0; i--) {
      var o = G.objs[i]; o.d -= adv; if (o.d < -6) { G.objs.splice(i, 1); continue; }
      if (o.done) continue;
      var hit = Math.abs(o.lane - G.px) < (o.k === 'coin' || o.k === 'shield' ? .75 : .62) && o.d < (o.k === 'truck' ? 1.4 : 1) && o.d > -1.1;
      if (!hit) continue;
      if (o.k === 'coin') { o.done = true; G.coins++; G.streak++; G.lastCoin = G.t; var nm = Math.min(5, 1 + Math.floor(G.streak / 5)); if (nm > G.mult) { G.mult = nm; G.bestMult = Math.max(G.bestMult, nm); tone(660, 990, .2, 'triangle', .2); } G.score += 10 * G.mult; sfx.coin(); burst(LX(o.lane, 0), Y(0) - 30, '#ffd23f', 6); G.objs.splice(i, 1); }
      else if (o.k === 'shield') { G.shield = 8; sfx.shield(); G.objs.splice(i, 1); burst(G.px * 0 + LX(G.px, 0), Y(0) - 30, '#5ad7ff', 14); }
      else if (G.shield > 0) { G.shield = 0; sfx.block(); o.done = true; burst(LX(o.lane, 0), Y(0) - 30, '#5ad7ff', 20); G.objs.splice(i, 1); G.flash = .6; }
      else { gameOver(); return; }
    }
    if (humG && !muted) humG.gain.value = .035; if (hum && AC) hum.frequency.value = 50 + G.speed * 1.6;
    updateParts(dt); G.shake *= .9; G.flash *= .9;
  }
  function updateParts(dt) { for (var i = G.parts.length - 1; i >= 0; i--) { var p = G.parts[i]; p.t += dt; if (p.t > p.life) { G.parts.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; } }

  /* ---------- drawing ---------- */
  var stars = []; for (var si = 0; si < 40; si++) stars.push([Math.random(), Math.random() * .6, Math.random()]);
  function drawScene() {
    var sx = G.shake ? rnd(-G.shake, G.shake) : 0, sy = G.shake ? rnd(-G.shake, G.shake) : 0, k = cv.width / W;
    g.setTransform(k, 0, 0, k, sx * k, sy * k);
    var sky = g.createLinearGradient(0, 0, 0, HZ + 10); sky.addColorStop(0, '#1a0f3a'); sky.addColorStop(.55, '#7a2a6d'); sky.addColorStop(1, '#ff7a3a'); g.fillStyle = sky; g.fillRect(-20, -20, W + 40, HZ + 40);
    stars.forEach(function (s) { g.globalAlpha = .3 + .5 * s[2]; g.fillStyle = '#fff'; g.fillRect(s[0] * W, s[1] * HZ * .9, 1.4, 1.4); }); g.globalAlpha = 1;
    g.fillStyle = '#ffd37a'; g.beginPath(); g.arc(W * .72, HZ - 8, 34, 0, 7); g.fill();
    g.fillStyle = '#3a1747'; g.beginPath(); g.moveTo(-10, HZ + 2); var xs = [0, .12, .22, .34, .5, .63, .78, .9, 1], ys = [14, 40, 22, 58, 30, 66, 26, 44, 18]; xs.forEach(function (x, i) { g.lineTo(x * W, HZ - ys[i]); }); g.lineTo(W + 10, HZ + 2); g.closePath(); g.fill();
    g.fillStyle = '#1b1124'; g.fillRect(-20, HZ, W + 40, H - HZ + 20);
    // road
    var bottom = (H - HZ) / (BASE - HZ), half = 1.5 * LANE + 16;
    g.fillStyle = '#26262d'; g.beginPath(); g.moveTo(W / 2, HZ); g.lineTo(W / 2 + half * bottom, H + 4); g.lineTo(W / 2 - half * bottom, H + 4); g.closePath(); g.fill();
    var gr = g.createLinearGradient(0, HZ, 0, HZ + 80); gr.addColorStop(0, 'rgba(255,122,58,.55)'); gr.addColorStop(1, 'rgba(255,122,58,0)'); g.fillStyle = gr; g.fillRect(0, HZ, W, 80);
    // edges
    g.fillStyle = '#ffb02e'; [-1, 1].forEach(function (s) { quad(s * (half - 6), s * half, -4, 70); });
    // dashes
    var off = G.dist * 2 % 6; g.fillStyle = 'rgba(255,255,255,.75)';
    for (var d = -off - 6; d < 70; d += 6) { [-.5, .5].forEach(function (l) { quadX(l * LANE - 1.6, l * LANE + 1.6, d, d + 2.6); }); }
    // poles
    var poff = G.dist * 2 % 12; for (d = -poff; d < 70; d += 12) { [-1, 1].forEach(function (s) { if (d < -2) return; var p = sc(d), x = W / 2 + s * (half + 40) * p, y = Y(d); g.fillStyle = '#0d0a14'; g.fillRect(x - 2 * p, y - 90 * p, 4 * p, 90 * p); g.fillRect(x - 14 * p, y - 90 * p, 28 * p, 3 * p); }); }
    // objects far->near
    var list = G.objs.slice().sort(function (a, b) { return b.d - a.d; }), playerDrawn = false;
    list.forEach(function (o) { if (!playerDrawn && o.d < 0) { drawPlayer(); playerDrawn = true; } drawObj(o); });
    if (!playerDrawn) drawPlayer();
    // particles
    G.parts.forEach(function (p) { g.globalAlpha = 1 - p.t / p.life; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }); g.globalAlpha = 1;
    // fog at horizon
    // HUD
    g.fillStyle = '#fff'; g.font = '900 30px Archivo,sans-serif'; g.textAlign = 'left'; g.fillText(Math.floor(G.score), 14, 40);
    g.font = '600 11px Archivo,sans-serif'; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('BEST ' + best + '  |  ' + G.coins + ' COINS', 14, 58);
    if (G.mult > 1) { g.fillStyle = '#ffb02e'; g.font = '900 20px Archivo,sans-serif'; g.fillText('x' + G.mult + ' COMBO', 14, 84); var f = Math.max(0, 1 - (G.t - G.lastCoin) / 6); g.fillRect(14, 90, 70 * f, 3); }
    if (G.shield > 0) { g.fillStyle = '#5ad7ff'; g.font = '700 11px Archivo,sans-serif'; g.fillText('SHIELD ' + Math.ceil(G.shield) + 's', 14, G.mult > 1 ? 112 : 80); }
    if (G.flash > .02) { g.fillStyle = 'rgba(255,255,255,' + G.flash * .5 + ')'; g.fillRect(0, 0, W, H); }
    if (G.state === 'play' && G.t < 3.2) { g.fillStyle = 'rgba(255,255,255,' + Math.min(1, 3.2 - G.t) * .8 + ')'; g.font = '600 13px Archivo,sans-serif'; g.textAlign = 'center'; g.fillText('Swipe or tap left / right', W / 2, H * .62); g.textAlign = 'left'; }
  }
  function quad(x1, x2, d1, d2) { var a = sc(d1), b = sc(d2), cx = W / 2; g.beginPath(); g.moveTo(cx + x1 * a, Y(d1)); g.lineTo(cx + x2 * a, Y(d1)); g.lineTo(cx + x2 * b, Y(d2)); g.lineTo(cx + x1 * b, Y(d2)); g.closePath(); g.fill(); }
  function quadX(x1, x2, d1, d2) { if (d2 < -3) return; d1 = Math.max(d1, -3); quad(x1, x2, d1, d2); }
  function shadow(x, y, w) { g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(x, y, w * .55, w * .1, 0, 0, 7); g.fill(); }
  function drawObj(o) {
    var s = sc(o.d), x = LX(o.lane, o.d), y = Y(o.d); if (s > 1.9) return; g.save(); g.translate(x, y); g.scale(s, s);
    var fade = Math.min(1, (64 - o.d) / 10); g.globalAlpha = Math.max(0, fade);
    if (o.k === 'truck') { shadow(0, 0, 90); var c = o.c; g.fillStyle = '#1a1a20'; rr(-38, -4, 76, 10, 3); g.fill(); g.fillStyle = c[0]; rr(-39, -96, 78, 92, 8); g.fill(); g.fillStyle = c[1]; g.fillRect(-39, -70, 78, 8); g.fillRect(-39, -52, 78, 5); for (var i = -30; i < 36; i += 14) { g.beginPath(); g.arc(i + 4, -82, 4, 0, 7); g.fill(); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-39, -30, 78, 26); g.fillStyle = '#ff3b3b'; g.fillRect(-35, -24, 12, 8); g.fillRect(23, -24, 12, 8); g.fillStyle = '#ffeaa0'; g.fillRect(-12, -22, 24, 10); }
    else if (o.k === 'rick') { shadow(0, 0, 60); g.fillStyle = '#ffcf2e'; rr(-26, -52, 52, 48, 10); g.fill(); g.fillStyle = '#111'; rr(-28, -62, 56, 14, 7); g.fill(); g.fillStyle = '#2a8f4b'; g.fillRect(-26, -30, 52, 6); g.fillStyle = '#ff3b3b'; g.fillRect(-22, -22, 9, 7); g.fillRect(13, -22, 9, 7); g.fillStyle = '#111'; g.fillRect(-24, -6, 10, 6); g.fillRect(14, -6, 10, 6); }
    else if (o.k === 'cone') { shadow(0, 0, 70); [-18, 0, 18].forEach(function (cx) { g.fillStyle = '#ff6a1a'; g.beginPath(); g.moveTo(cx - 9, 0); g.lineTo(cx + 9, 0); g.lineTo(cx + 3, -34); g.lineTo(cx - 3, -34); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 6, -20, 12, 5); }); }
    else if (o.k === 'barrier') { shadow(0, 0, 90); g.fillStyle = '#fff'; rr(-42, -30, 84, 18, 3); g.fill(); g.fillStyle = '#e8322a'; for (var j = -42; j < 36; j += 24) { g.beginPath(); g.moveTo(j, -30); g.lineTo(j + 12, -30); g.lineTo(j + 4, -12); g.lineTo(j - 8, -12); g.fill(); } g.fillStyle = '#444'; g.fillRect(-36, -12, 6, 12); g.fillRect(30, -12, 6, 12); }
    else if (o.k === 'coin') { var b = Math.sin(G.t * 8 + o.d) * 2; g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(0, -22 + b, 13, 13, 0, 0, 7); g.fill(); g.fillStyle = '#e8a800'; g.beginPath(); g.ellipse(0, -22 + b, 8.5, 8.5, 0, 0, 7); g.fill(); g.fillStyle = '#fff3b0'; g.fillRect(-1.5, -28 + b, 3, 12); }
    else if (o.k === 'shield') { g.strokeStyle = '#5ad7ff'; g.lineWidth = 4; g.fillStyle = 'rgba(90,215,255,.25)'; g.beginPath(); g.arc(0, -26, 16 + Math.sin(G.t * 6) * 2, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#5ad7ff'; g.font = '900 16px Archivo'; g.textAlign = 'center'; g.fillText('S', 0, -20); }
    g.restore();
  }
  function drawPlayer() {
    if (G.state === 'over' && G.over > 0.05) return;
    var x = LX(G.px, 0), y = Y(0); g.save(); g.translate(x, y); g.rotate(G.tilt * .5); shadow(0, 2, 72);
    var bob = G.state === 'play' ? Math.sin(G.t * 28) * 1 : 0; g.translate(0, bob);
    g.fillStyle = '#15171c'; rr(-25, -6, 12, 10, 3); g.fill(); rr(13, -6, 12, 10, 3); g.fill();
    g.fillStyle = '#1db36a'; rr(-30, -64, 60, 58, 12); g.fill(); g.fillStyle = '#fff'; g.fillRect(-30, -40, 60, 6);
    g.fillStyle = '#0f2a1d'; rr(-34, -76, 68, 16, 8); g.fill(); g.fillStyle = '#ffcf2e'; g.fillRect(-26, -74, 52, 3);
    g.fillStyle = '#1b2b3a'; rr(-20, -58, 40, 16, 4); g.fill();
    g.fillStyle = '#ff3b3b'; g.fillRect(-26, -26, 11, 8); g.fillRect(15, -26, 11, 8);
    g.fillStyle = '#ffb02e'; g.fillRect(-9, -26, 18, 8);
    if (G.shield > 0) { g.strokeStyle = 'rgba(90,215,255,' + (G.shield < 2 ? .4 + .4 * Math.sin(G.t * 20) : .9) + ')'; g.lineWidth = 3; g.fillStyle = 'rgba(90,215,255,.18)'; g.beginPath(); g.ellipse(0, -38, 46, 50, 0, 0, 7); g.fill(); g.stroke(); }
    g.restore();
  }

  /* ---------- loop ---------- */
  var last = performance.now(), acc = 0;
  function frame(now) { var dt = Math.min(.05, (now - last) / 1000); last = now; if (G.state !== 'pause') update(dt); drawScene(); requestAnimationFrame(frame); }
  requestAnimationFrame(frame);

  /* ---------- input ---------- */
  function move(dir) { if (G.state !== 'play') return; var n = Math.max(0, Math.min(2, G.lane + dir)); if (n !== G.lane) { G.lane = n; sfx.lane(); } }
  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { move(-1); if (G.state === 'play') e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { move(1); if (G.state === 'play') e.preventDefault(); }
    else if (k === 'p' || k === 'P' || k === 'Escape') { if (G.state === 'play') pause(true); else if (G.state === 'pause') pause(false); }
    else if (k === 'm' || k === 'M') setMute(!muted);
    else if ((k === ' ' || k === 'Enter') && G.state === 'menu' && !$('#ovStart').hidden && document.activeElement === document.body) { e.preventDefault(); startGame(); }
  });
  var tx = 0, ty = 0, tid = null;
  stage.addEventListener('pointerdown', function (e) { if (G.state !== 'play' || e.target.closest('button')) return; tx = e.clientX; ty = e.clientY; tid = e.pointerId; });
  stage.addEventListener('pointerup', function (e) {
    if (tid !== e.pointerId || G.state !== 'play') return; tid = null; var dx = e.clientX - tx, r = stage.getBoundingClientRect();
    if (Math.abs(dx) > 24) move(dx > 0 ? 1 : -1); else { var rel = (e.clientX - r.left) / r.width; if (rel < .4) move(-1); else if (rel > .6) move(1); }
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden && G.state === 'play') pause(true); });
  window.addEventListener('blur', function () { if (G.state === 'play') pause(true); });

  /* ---------- UI wiring ---------- */
  $('#playBtn').addEventListener('click', startGame); $('#againBtn').addEventListener('click', startGame);
  $('#pauseBtn').addEventListener('click', function () { pause(true); }); $('#resumeBtn').addEventListener('click', function () { pause(false); });
  $('#quitBtn').addEventListener('click', function () { G.state = 'menu'; $('#ovPause').hidden = true; $('#ovStart').hidden = false; $('#pauseBtn').hidden = true; $('#bestStart').textContent = best; });
  $('#sndBtn').addEventListener('click', function () { setMute(!muted); });
  function lb() { return O.store.get('rr_lb', []); }
  function drawLb() { var l = lb(); $('#lbList').innerHTML = l.length ? l.map(function (r) { return '<li><span>' + O.esc(r.n) + '</span><b>' + r.s + '</b></li>'; }).join('') : '<li style="justify-content:center">No scores yet. Be the first!</li>'; }
  var lbBack = 'ovStart';
  function showLb(from) { lbBack = from; drawLb(); $('#' + from).hidden = true; $('#ovLb').hidden = false; $('#lbClose').focus(); }
  $('#lbBtn').addEventListener('click', function () { showLb('ovStart'); });
  $('#lbClose').addEventListener('click', function () { $('#ovLb').hidden = true; $('#' + lbBack).hidden = false; });
  $('#nameForm').addEventListener('submit', function (e) {
    e.preventDefault(); if (G.saved) return; var n = $('#nm').value.trim() || 'Player', sc0 = Math.floor(G.score); O.store.set('rr_name', n);
    var l = lb(), entry = { n: n, s: sc0, t: Date.now() }; l.push(entry); l.sort(function (a, b) { return b.s - a.s; }); var rank = l.indexOf(entry) + 1; O.store.set('rr_lb', l.slice(0, 10)); G.saved = true;
    O.toast(rank <= 10 ? 'Saved! You are #' + rank + ' on this device' : 'Saved'); $('#nameForm').hidden = true; showLb('ovOver');
  });

  /* ---------- share card ---------- */
  $('#shareBtn').addEventListener('click', function () {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1350; var x = c.getContext('2d'), s = Math.floor(G.score);
    var gr = x.createLinearGradient(0, 0, 0, 1350); gr.addColorStop(0, '#1a0f3a'); gr.addColorStop(.6, '#7a2a6d'); gr.addColorStop(1, '#ff7a3a'); x.fillStyle = gr; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = '#ffd37a'; x.beginPath(); x.arc(780, 720, 150, 0, 7); x.fill(); x.fillStyle = 'rgba(10,10,11,.92)'; x.fillRect(0, 760, 1080, 590);
    x.textAlign = 'center'; x.fillStyle = '#F3F0E9'; x.font = '900 110px Archivo,Arial,sans-serif'; x.fillText('RICKSHAW', 540, 230); x.fillStyle = '#ffb02e'; x.font = 'italic 150px "Instrument Serif",Georgia,serif'; x.fillText('Rush', 540, 360);
    x.fillStyle = '#F3F0E9'; x.font = '900 300px Archivo,Arial,sans-serif'; x.fillText(String(s), 540, 1050); x.font = '600 38px Archivo,Arial,sans-serif'; x.fillStyle = 'rgba(243,240,233,.7)'; x.fillText(Math.floor(G.dist) + ' m  |  ' + G.coins + ' chai coins  |  best combo x' + G.bestMult, 540, 1130);
    x.fillStyle = '#ffb02e'; x.font = '700 40px Archivo,Arial,sans-serif'; x.fillText('Can you beat me?', 540, 1230); x.fillStyle = 'rgba(243,240,233,.6)'; x.font = '500 30px Archivo,Arial,sans-serif'; x.fillText(location.host + location.pathname.replace(/index\.html$/, ''), 540, 1290);
    c.toBlob(function (b) {
      var f = new File([b], 'rickshaw-rush-' + s + '.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Rickshaw Rush', text: 'I scored ' + s + ' in Rickshaw Rush! Can you beat me? ' + location.href.split('#')[0] }).catch(function () { });
      else { O.download(b, f.name); O.copy('I scored ' + s + ' in Rickshaw Rush! Can you beat me? ' + location.href.split('#')[0], 'Score card downloaded, text copied!'); }
    }, 'image/png');
  });
  window.__rr = { G: G, startGame: startGame, step: update };
})();
