MT.register('audio', {
  icon: '🎙️', title: 'Audio enhancer', desc: 'Noise reduction, EQ, voice boost, WAV/MP3',
  long: 'Clean up voice notes, podcasts and recordings. Noise gate, normalizer, EQ presets, voice boost and compressor. Compare before and after, then export WAV or MP3.',
  init: function (el) {
    var st = { buf: null, out: null, name: '', url: null }, err = MT.errBox(el), prog = MT.progress(el);
    var body = document.createElement('div'); el.appendChild(body);
    var dz = MT.drop({ accept: 'audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac,.opus,.webm', label: 'Drop an audio file or tap to choose', hint: 'MP3, WAV, M4A, OGG, FLAC... (processed on this device)', onFiles: load });
    el.insertBefore(dz, body);
    body.innerHTML = '<div hidden id="aWork"><div class="mt-ctl">' +
      '<label class="o-field"><span class="o-lb">EQ preset</span><select class="o-sel" id="aEq"><option value="flat">Flat (no EQ)</option><option value="voice">Voice clarity</option><option value="podcast">Podcast warmth</option><option value="bass">Bass boost</option><option value="bright">Bright / airy</option><option value="phone">Telephone (narrow)</option></select></label>' +
      '<label class="o-field"><span class="o-lb">Noise reduction <b id="aNrV">40</b>%</span><input class="o-range" id="aNr" type="range" min="0" max="100" value="40"></label>' +
      '<label class="o-field"><span class="o-lb">Compressor <b id="aCoV">30</b>%</span><input class="o-range" id="aCo" type="range" min="0" max="100" value="30"></label>' +
      '<div class="o-field"><span class="o-lb">Options</span><label style="display:flex;gap:8px;align-items:center;font-size:.9rem"><input type="checkbox" id="aVb" checked style="accent-color:var(--pa)"> Voice boost</label><label style="display:flex;gap:8px;align-items:center;font-size:.9rem;margin-top:6px"><input type="checkbox" id="aNm" checked style="accent-color:var(--pa)"> Normalize loudness</label></div></div>' +
      '<div class="mt-split"><div><span class="o-lb">Before</span><canvas class="mt-wave" id="aW0"></canvas><audio id="aP0" controls style="width:100%;margin-top:8px"></audio></div><div><span class="o-lb">After <span id="aBusy" class="o-badge" hidden>processing</span></span><canvas class="mt-wave" id="aW1"></canvas><audio id="aP1" controls style="width:100%;margin-top:8px"></audio></div></div>' +
      '<div class="o-chips mt-out"><button class="o-btn fill" id="aWav" type="button">Download WAV</button><button class="o-btn" id="aMp3" type="button">Download MP3</button><span id="aInfo" style="color:var(--mute);font-size:.84rem;align-self:center"></span></div></div>';
    var q = function (i) { return body.querySelector('#' + i); };
    var run = O.debounce(process, 350);
    ['aEq', 'aNr', 'aCo', 'aVb', 'aNm'].forEach(function (i) { q(i).addEventListener('input', function () { q('aNrV').textContent = q('aNr').value; q('aCoV').textContent = q('aCo').value; run(); }); });

    function load(files) {
      var f = files[0]; err(''); prog.show(10, 'Reading file'); st.name = f.name.replace(/\.[^.]+$/, '');
      f.arrayBuffer().then(function (ab) {
        prog.show(40, 'Decoding audio'); var C = window.AudioContext || window.webkitAudioContext, ctx = new C();
        return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, function () { rej(new Error('This file could not be decoded. Try MP3, WAV or M4A.')); }); }).then(function (b) { ctx.close && ctx.close(); return b; });
      }).then(function (b) {
        if (b.duration > 1800) throw new Error('File is longer than 30 minutes. Trim it first to keep the browser responsive.');
        st.buf = b; if (st.url) URL.revokeObjectURL(st.url); st.url = URL.createObjectURL(f); q('aP0').src = st.url; wave(q('aW0'), b); body.querySelector('#aWork').hidden = false; process();
      }).catch(function (e) { prog.hide(); err(e.message); });
    }
    function wave(c, b) {
      var r = c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); var g = c.getContext('2d'), W = c.width, H = c.height, d = b.getChannelData(0), step = Math.max(1, Math.floor(d.length / W));
      g.clearRect(0, 0, W, H); g.fillStyle = getComputedStyle(document.body).getPropertyValue('--pa') || '#ff6bd6'; g.fillStyle = '#ff6bd6';
      for (var x = 0; x < W; x++) { var mn = 1, mx = -1; for (var i = 0; i < step; i += Math.max(1, step >> 4)) { var v = d[x * step + i] || 0; if (v < mn) mn = v; if (v > mx) mx = v; } g.fillRect(x, (1 - mx) * H / 2, 1, Math.max(1, (mx - mn) * H / 2)); }
    }
    var PRE = { flat: [], voice: [['lowshelf', 200, -2], ['peaking', 3000, 3, 1], ['highshelf', 8000, 1.5]], podcast: [['peaking', 120, 2, 1], ['peaking', 300, -2, 1], ['peaking', 4000, 3, 1], ['highshelf', 10000, 2]], bass: [['lowshelf', 120, 6]], bright: [['highshelf', 6000, 5]], phone: [['highpass', 300], ['lowpass', 3400]] };
    function gate(buf, amt) {
      var ch = buf.numberOfChannels, n = buf.length, sr = buf.sampleRate, hop = Math.round(sr * .01), frames = Math.ceil(n / hop), rms = new Float32Array(frames);
      for (var f = 0; f < frames; f++) { var s = 0, c = 0; for (var k = f * hop; k < Math.min(n, (f + 1) * hop); k++) { var m = 0; for (var h = 0; h < ch; h++) m += buf.getChannelData(h)[k]; m /= ch; s += m * m; c++; } rms[f] = Math.sqrt(s / Math.max(1, c)); }
      var sorted = Array.prototype.slice.call(rms).sort(function (a, b) { return a - b; }), floor = sorted[Math.floor(sorted.length * .1)] || 1e-5, thr = Math.max(floor, 1e-4) * (1.5 + amt * 4), minG = Math.pow(10, -(amt * 24) / 20);
      var out = new AudioBuffer({ length: n, numberOfChannels: ch, sampleRate: sr }), gain = 1, att = 1 - Math.exp(-1 / (sr * .004)), rel = 1 - Math.exp(-1 / (sr * .12));
      // hold: open if any of +-3 frames is above threshold (avoids chopping word ends)
      var open = new Uint8Array(frames); for (f = 0; f < frames; f++) { for (var j = Math.max(0, f - 3); j <= Math.min(frames - 1, f + 6); j++) if (rms[j] > thr) { open[f] = 1; break; } }
      for (h = 0; h < ch; h++) { var src = buf.getChannelData(h), dst = out.getChannelData(h); gain = 1; for (var i = 0; i < n; i++) { var tgt = open[(i / hop) | 0] ? 1 : minG; gain += (tgt - gain) * (tgt > gain ? att : rel); dst[i] = src[i] * gain; } }
      return out;
    }
    var token = 0;
    function process() {
      if (!st.buf) return; var my = ++token; q('aBusy').hidden = false; prog.show(60, 'Enhancing');
      setTimeout(function () {
        try {
          var nr = q('aNr').value / 100, co = q('aCo').value / 100, src = nr > 0 ? gate(st.buf, nr) : st.buf;
          var ctx = new OfflineAudioContext(src.numberOfChannels, src.length, src.sampleRate), node = ctx.createBufferSource(); node.buffer = src; var last = node;
          var add = function (n) { last.connect(n); last = n; };
          var bq = function (t, f, gn, Q) { var b = ctx.createBiquadFilter(); b.type = t; b.frequency.value = f; if (gn != null) b.gain.value = gn; if (Q) b.Q.value = Q; add(b); };
          if (q('aVb').checked) { bq('highpass', 80, 0, .7); bq('peaking', 2800, 4, 1); bq('peaking', 200, -1.5, 1); }
          PRE[q('aEq').value].forEach(function (f) { bq(f[0], f[1], f[2], f[3]); });
          if (co > 0 || q('aVb').checked) { var c = ctx.createDynamicsCompressor(); c.threshold.value = -12 - Math.max(co, q('aVb').checked ? .25 : 0) * 30; c.ratio.value = 2 + co * 8; c.knee.value = 12; c.attack.value = .01; c.release.value = .2; add(c); }
          last.connect(ctx.destination); node.start();
          ctx.startRendering().then(function (r) {
            if (my !== token) return; if (q('aNm').checked) { var pk = 0, ch; for (ch = 0; ch < r.numberOfChannels; ch++) { var d = r.getChannelData(ch); for (var i = 0; i < d.length; i++) { var a = Math.abs(d[i]); if (a > pk) pk = a; } } var gn = pk > 0 ? Math.pow(10, -1 / 20) / pk : 1; for (ch = 0; ch < r.numberOfChannels; ch++) { var dd = r.getChannelData(ch); for (i = 0; i < dd.length; i++) dd[i] *= gn; } }
            st.out = r; var wav = enc(r); if (q('aP1').dataset.u) URL.revokeObjectURL(q('aP1').dataset.u); var u = URL.createObjectURL(wav); q('aP1').dataset.u = u; q('aP1').src = u; wave(q('aW1'), r);
            q('aInfo').textContent = Math.round(r.duration) + ' s, ' + r.sampleRate + ' Hz, ' + (r.numberOfChannels === 1 ? 'mono' : 'stereo') + ', WAV ' + MT.fmtSize(wav.size); q('aBusy').hidden = true; prog.hide();
          }).catch(function (e) { err(e.message); prog.hide(); q('aBusy').hidden = true; });
        } catch (e) { err('Processing failed: ' + e.message); prog.hide(); }
      }, 30);
    }
    function enc(b) {
      var ch = b.numberOfChannels, n = b.length, sr = b.sampleRate, ab = new ArrayBuffer(44 + n * ch * 2), v = new DataView(ab), w = function (o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * ch * 2, true);
      var chs = []; for (var c = 0; c < ch; c++) chs.push(b.getChannelData(c)); var o = 44;
      for (var i = 0; i < n; i++) for (c = 0; c < ch; c++) { var s = Math.max(-1, Math.min(1, chs[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true); o += 2; }
      return new Blob([ab], { type: 'audio/wav' });
    }
    q('aWav').addEventListener('click', function () { if (st.out) O.download(enc(st.out), st.name + '-enhanced.wav'); });
    q('aMp3').addEventListener('click', function () {
      if (!st.out) return; err(''); prog.show(5, 'Loading MP3 encoder');
      MT.script('https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js').then(function () {
        var b = st.out, ch = Math.min(2, b.numberOfChannels), enc = new lamejs.Mp3Encoder(ch, b.sampleRate, 128), conv = function (d) { var o = new Int16Array(d.length); for (var i = 0; i < d.length; i++) { var s = Math.max(-1, Math.min(1, d[i])); o[i] = s < 0 ? s * 0x8000 : s * 0x7FFF; } return o; }, L = conv(b.getChannelData(0)), R = ch > 1 ? conv(b.getChannelData(1)) : null, out = [], bs = 1152 * 20, i = 0;
        (function step() { var t0 = performance.now(); while (i < L.length && performance.now() - t0 < 30) { var a = ch > 1 ? enc.encodeBuffer(L.subarray(i, i + bs), R.subarray(i, i + bs)) : enc.encodeBuffer(L.subarray(i, i + bs)); if (a.length) out.push(new Uint8Array(a)); i += bs; } prog.show(10 + 90 * i / L.length, 'Encoding MP3 ' + Math.min(100, Math.round(100 * i / L.length)) + '%'); if (i < L.length) setTimeout(step, 0); else { var e = enc.flush(); if (e.length) out.push(new Uint8Array(e)); prog.hide(); O.download(new Blob(out, { type: 'audio/mpeg' }), st.name + '-enhanced.mp3'); } })();
      }).catch(function (e) { prog.hide(); err(e.message + ' You can still download WAV.'); });
    });
  }
});
