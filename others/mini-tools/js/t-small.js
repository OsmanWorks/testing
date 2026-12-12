MT.register('qr', {
  icon: '▦', title: 'QR code', desc: 'Links, WiFi, WhatsApp, text',
  long: 'Create a QR code for a link, text, WhatsApp message or WiFi login. Download as PNG or SVG.',
  init: function (el) {
    var err = MT.errBox(el);
    el.insertBefore(MT.html('<div class="mt-split"><div><div class="o-tabs" id="qT" role="tablist" aria-label="QR type"><button role="tab" aria-selected="true" data-t="text">Text / link</button><button role="tab" aria-selected="false" data-t="wa">WhatsApp</button><button role="tab" aria-selected="false" data-t="wifi">WiFi</button></div><div id="qF" style="margin-top:14px;display:grid;gap:12px"></div><div class="mt-ctl"><label class="o-field"><span class="o-lb">Dark color</span><input type="color" id="qD" value="#000000" class="o-in" style="padding:4px"></label><label class="o-field"><span class="o-lb">Light color</span><input type="color" id="qL" value="#ffffff" class="o-in" style="padding:4px"></label><label class="o-field"><span class="o-lb">Error correction</span><select class="o-sel" id="qE"><option value="L">Low</option><option value="M" selected>Medium</option><option value="Q">Quartile</option><option value="H">High</option></select></label></div></div><div><div class="mt-qr" id="qB"><canvas id="qC" width="300" height="300" aria-label="QR code"></canvas></div><div class="o-chips mt-out"><button class="o-btn fill" id="qP" type="button">PNG</button><button class="o-btn" id="qS" type="button">SVG</button></div></div></div>'), el.firstChild);
    var q = function (i) { return el.querySelector('#' + i); }, type = 'text', cur = '';
    var forms = { text: '<label class="o-field"><span class="o-lb">Text or URL</span><textarea class="o-in" id="f1" rows="3" style="padding:12px;min-height:90px">https://</textarea></label>', wa: '<label class="o-field"><span class="o-lb">Phone with country code</span><input class="o-in" id="f1" inputmode="tel" placeholder="923001234567"></label><label class="o-field"><span class="o-lb">Message (optional)</span><input class="o-in" id="f2" placeholder="Hi, I want to order..."></label>', wifi: '<label class="o-field"><span class="o-lb">Network name (SSID)</span><input class="o-in" id="f1"></label><label class="o-field"><span class="o-lb">Password</span><input class="o-in" id="f2"></label><label class="o-field"><span class="o-lb">Security</span><select class="o-sel" id="f3"><option value="WPA">WPA/WPA2/WPA3</option><option value="WEP">WEP</option><option value="nopass">None</option></select></label>' };
    function setT(t) { type = t; q('qF').innerHTML = forms[t]; O.$$('#qF input,#qF textarea,#qF select', el).forEach(function (i) { i.addEventListener('input', render); }); render(); }
    q('qT').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; O.$$('button', q('qT')).forEach(function (x) { x.setAttribute('aria-selected', x === b); }); setT(b.dataset.t); });
    ['qD', 'qL', 'qE'].forEach(function (i) { q(i).addEventListener('input', render); });
    var wifi = function (s) { return String(s).replace(/([\\;,:"])/g, '\\$1'); };
    function data() { var a = (q('f1') || {}).value || '', b = (q('f2') || {}).value || ''; if (type === 'wa') { var p = a.replace(/\D/g, ''); return p ? 'https://wa.me/' + p + (b ? '?text=' + encodeURIComponent(b) : '') : ''; } if (type === 'wifi') return a ? 'WIFI:T:' + q('f3').value + ';S:' + wifi(a) + ';P:' + wifi(b) + ';;' : ''; return a; }
    var qrObj = null;
    function render() {
      err(''); var d = data(), c = q('qC'), g = c.getContext('2d'); cur = d; if (!d) { g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 300); return; }
      MT.script('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js').then(function () {
        try { var qr = qrcode(0, q('qE').value); qr.addData(d); qr.make(); qrObj = qr; var n = qr.getModuleCount(), S = 12, pad = 2, size = (n + pad * 2) * S; c.width = c.height = size; g.fillStyle = q('qL').value; g.fillRect(0, 0, size, size); g.fillStyle = q('qD').value; for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect((k + pad) * S, (r + pad) * S, S, S); q('qB').style.background = q('qL').value; }
        catch (e) { err('Text is too long for a QR code. Shorten it or lower the error correction.'); }
      }).catch(function (e) { err(e.message); });
    }
    q('qP').addEventListener('click', function () { if (cur) q('qC').toBlob(function (b) { O.download(b, 'qr-code.png'); }); });
    q('qS').addEventListener('click', function () { if (!cur || !qrObj) return; var n = qrObj.getModuleCount(), pad = 2, t = n + pad * 2, s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" shape-rendering="crispEdges"><rect width="' + t + '" height="' + t + '" fill="' + q('qL').value + '"/>'; for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (qrObj.isDark(r, k)) s += '<rect x="' + (k + pad) + '" y="' + (r + pad) + '" width="1" height="1" fill="' + q('qD').value + '"/>'; O.download(s + '</svg>', 'qr-code.svg', 'image/svg+xml'); });
    setT('text');
  }
});

MT.register('words', {
  icon: '🔢', title: 'Word counter', desc: 'Words, characters, reading time',
  long: 'Paste or type text to count words, characters, sentences and paragraphs, and estimate reading time. Works with English and Urdu.',
  init: function (el) {
    el.innerHTML = '<textarea class="mt-txt" id="wT" placeholder="Paste your text here..." aria-label="Text to count"></textarea><div class="mt-stat" id="wS"></div><div class="o-chips mt-out"><button class="o-btn sm" id="wU" type="button">UPPERCASE</button><button class="o-btn sm" id="wL" type="button">lowercase</button><button class="o-btn sm" id="wC" type="button">Capitalize Words</button><button class="o-btn sm" id="wX" type="button">Clean extra spaces</button><button class="o-btn sm" id="wCp" type="button">Copy</button></div>';
    var t = el.querySelector('#wT'), S = el.querySelector('#wS');
    function calc() { var v = t.value, words = (v.match(/[^\s]+/g) || []).length, chars = v.length, nos = v.replace(/\s/g, '').length, sent = (v.match(/[^.!?۔؟]+[.!?۔؟]+/g) || (v.trim() ? [v] : [])).length, para = v.split(/\n\s*\n/).filter(function (x) { return x.trim(); }).length, mins = words / 200, speak = words / 130, rt = function (m) { return m < 1 ? (words ? Math.max(1, Math.round(m * 60)) + ' sec' : '0') : Math.round(m) + ' min'; };
      S.innerHTML = [['Words', words], ['Characters', chars], ['No spaces', nos], ['Sentences', sent], ['Paragraphs', para], ['Reading time', rt(mins)], ['Speaking time', rt(speak)]].map(function (x) { return '<div><b>' + x[1] + '</b><small>' + x[0] + '</small></div>'; }).join(''); }
    t.addEventListener('input', calc); calc();
    el.querySelector('#wU').onclick = function () { t.value = t.value.toUpperCase(); calc(); }; el.querySelector('#wL').onclick = function () { t.value = t.value.toLowerCase(); calc(); };
    el.querySelector('#wC').onclick = function () { t.value = t.value.toLowerCase().replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }); calc(); };
    el.querySelector('#wX').onclick = function () { t.value = t.value.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); calc(); }; el.querySelector('#wCp').onclick = function () { O.copy(t.value, 'Text copied'); };
  }
});

MT.register('pw', {
  icon: '🔐', title: 'Password generator', desc: 'Strong random passwords',
  long: 'Generate strong passwords using your browser\'s secure random generator (crypto.getRandomValues). Nothing is stored or sent anywhere.',
  init: function (el) {
    el.innerHTML = '<div class="mt-ph" id="pO" aria-live="polite"></div><div class="mt-ctl"><label class="o-field"><span class="o-lb">Length <b id="pLV">16</b></span><input class="o-range" id="pL" type="range" min="8" max="64" value="16"></label><div class="o-field"><span class="o-lb">Characters</span><div class="o-chips" id="pC"><button class="o-chip on" data-k="a" type="button" aria-pressed="true">a-z</button><button class="o-chip on" data-k="A" type="button" aria-pressed="true">A-Z</button><button class="o-chip on" data-k="0" type="button" aria-pressed="true">0-9</button><button class="o-chip on" data-k="s" type="button" aria-pressed="true">!@#$</button></div></div></div><div id="pStr"></div><div class="o-chips mt-out"><button class="o-btn fill" id="pG" type="button">Generate</button><button class="o-btn" id="pCp" type="button">Copy</button></div>';
    var sets = { a: 'abcdefghijkmnopqrstuvwxyz', A: 'ABCDEFGHJKLMNPQRSTUVWXYZ', 0: '23456789', s: '!@#$%^&*()-_=+[]{};:,.?' }, on = { a: 1, A: 1, 0: 1, s: 1 }, q = function (i) { return el.querySelector('#' + i); };
    function rnd(n) { var a = new Uint32Array(1), lim = 4294967296 - (4294967296 % n); do { crypto.getRandomValues(a); } while (a[0] >= lim); return a[0] % n; }
    function gen() { var keys = Object.keys(on).filter(function (k) { return on[k]; }); if (!keys.length) { q('pO').textContent = 'Select at least one set'; return; } var L = +q('pL').value, pool = keys.map(function (k) { return sets[k]; }).join(''), out = keys.map(function (k) { return sets[k][rnd(sets[k].length)]; }); while (out.length < L) out.push(pool[rnd(pool.length)]); for (var i = out.length - 1; i > 0; i--) { var j = rnd(i + 1), t = out[i]; out[i] = out[j]; out[j] = t; } var pw = out.slice(0, L).join(''); q('pO').textContent = pw; var bits = Math.round(L * Math.log2(pool.length)), lab = bits < 60 ? ['Weak', 'bad'] : bits < 80 ? ['Okay', 'warn'] : bits < 110 ? ['Strong', 'ok'] : ['Very strong', 'ok']; q('pStr').innerHTML = '<span class="o-badge ' + lab[1] + '">' + lab[0] + '</span> <span style="color:var(--mute);font-size:.84rem">about ' + bits + ' bits of entropy</span>'; }
    q('pL').addEventListener('input', function () { q('pLV').textContent = q('pL').value; gen(); }); q('pG').addEventListener('click', gen); q('pCp').addEventListener('click', function () { O.copy(q('pO').textContent, 'Password copied'); });
    q('pC').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; on[b.dataset.k] = !on[b.dataset.k]; b.classList.toggle('on', !!on[b.dataset.k]); b.setAttribute('aria-pressed', String(!!on[b.dataset.k])); gen(); }); gen();
  }
});

MT.register('json', {
  icon: '{ }', title: 'JSON formatter', desc: 'Format, validate and minify JSON',
  long: 'Paste JSON to prettify, minify and validate it. Errors show the position of the problem.',
  init: function (el) {
    el.innerHTML = '<textarea class="mt-txt mt-code" id="jT" spellcheck="false" aria-label="JSON input" placeholder=\'{"name":"Usman","skills":["video","design"]}\'></textarea><div id="jM" style="margin-top:10px;font-size:.88rem" role="status"></div><div class="o-chips mt-out"><button class="o-btn fill sm" id="jP" type="button">Format</button><button class="o-btn sm" id="jMin" type="button">Minify</button><button class="o-btn sm" id="jS" type="button">Sort keys</button><button class="o-btn sm" id="jCp" type="button">Copy</button><button class="o-btn sm" id="jDl" type="button">Download .json</button></div>';
    var t = el.querySelector('#jT'), m = el.querySelector('#jM');
    function parse() { try { var v = JSON.parse(t.value); m.innerHTML = '<span class="o-badge ok">Valid JSON</span>'; return { v: v }; } catch (e) { var pos = (/position (\d+)/.exec(e.message) || [])[1], line = ''; if (pos != null && !/line \d+/.test(e.message)) { var pre = t.value.slice(0, +pos).split('\n'); line = ' (line ' + pre.length + ', column ' + (pre[pre.length - 1].length + 1) + ')'; } m.innerHTML = '<span class="o-badge bad">Invalid</span> <span style="color:var(--mute)">' + O.esc(e.message) + O.esc(line) + '</span>'; return null; } }
    var sortK = function (o) { return Array.isArray(o) ? o.map(sortK) : o && typeof o === 'object' ? Object.keys(o).sort().reduce(function (a, k) { a[k] = sortK(o[k]); return a; }, {}) : o; };
    el.querySelector('#jP').onclick = function () { var r = parse(); if (r) t.value = JSON.stringify(r.v, null, 2); }; el.querySelector('#jMin').onclick = function () { var r = parse(); if (r) t.value = JSON.stringify(r.v); };
    el.querySelector('#jS').onclick = function () { var r = parse(); if (r) t.value = JSON.stringify(sortK(r.v), null, 2); }; el.querySelector('#jCp').onclick = function () { O.copy(t.value, 'JSON copied'); };
    el.querySelector('#jDl').onclick = function () { if (parse()) O.download(t.value, 'data.json', 'application/json'); };
    t.addEventListener('input', O.debounce(function () { if (t.value.trim()) parse(); else m.textContent = ''; }, 250));
  }
});
