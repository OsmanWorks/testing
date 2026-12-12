MT.register('gif', {
  icon: '🎞️', title: 'Video to GIF', desc: 'Make a looping GIF from a clip',
  long: 'Pick a video, choose the start and length, and get a GIF. Keep clips short (under 10 seconds) for small files.',
  init: function (el) {
    var err = MT.errBox(el), prog = MT.progress(el), st = { file: null, url: null };
    el.appendChild(MT.drop({ accept: 'video/*', label: 'Drop a video or tap to choose', hint: 'MP4, MOV, WebM. Stays on your device.', onFiles: function (f) { load(f[0]); } }));
    var box = MT.html('<div hidden class="mt-out"><video id="gV" controls playsinline muted style="width:100%;max-height:340px;border-radius:14px;background:#000"></video><div class="mt-ctl"><label class="o-field"><span class="o-lb">Start (s): <b id="gSV">0</b></span><input class="o-range" id="gS" type="range" min="0" max="10" step="0.1" value="0"></label><label class="o-field"><span class="o-lb">Length (s): <b id="gLV">3</b></span><input class="o-range" id="gL" type="range" min="0.5" max="10" step="0.5" value="3"></label><label class="o-field"><span class="o-lb">Width (px)</span><select class="o-sel" id="gW"><option>320</option><option selected>480</option><option>640</option></select></label><label class="o-field"><span class="o-lb">Frames per second</span><select class="o-sel" id="gF"><option>8</option><option selected>12</option><option>15</option></select></label></div><div class="o-chips"><button class="o-btn fill" id="gGo" type="button">Create GIF</button></div><div id="gOut"></div></div>');
    el.appendChild(box); var q = function (i) { return box.querySelector('#' + i); }, v = q('gV');
    function load(f) { err(''); if (st.url) URL.revokeObjectURL(st.url); st.url = URL.createObjectURL(f); st.file = f; v.src = st.url; v.onloadedmetadata = function () { var d = v.duration || 10; q('gS').max = Math.max(0, d - .5).toFixed(1); q('gS').value = 0; q('gL').max = Math.min(10, d).toFixed(1); q('gL').value = Math.min(3, d); q('gSV').textContent = '0'; q('gLV').textContent = q('gL').value; box.hidden = false; }; v.onerror = function () { err('This video format is not supported by your browser.'); }; }
    q('gS').addEventListener('input', function () { q('gSV').textContent = q('gS').value; v.currentTime = +q('gS').value; });
    q('gL').addEventListener('input', function () { q('gLV').textContent = q('gL').value; });
    q('gGo').addEventListener('click', function () {
      err(''); prog.show(3, 'Loading GIF encoder'); var btn = q('gGo'); btn.disabled = true;
      MT.esm('https://cdn.jsdelivr.net/npm/gifenc@1.0.3/dist/gifenc.esm.js').then(function (G) {
        var start = +q('gS').value, len = +q('gL').value, fps = +q('gF').value, w = +q('gW').value, h = Math.round(w * v.videoHeight / v.videoWidth / 2) * 2, n = Math.max(1, Math.round(len * fps)), c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d', { willReadFrequently: true }), enc = G.GIFEncoder(), i = 0; v.pause();
        function seek(t) { return new Promise(function (res) { var done = function () { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); v.currentTime = Math.min(t, (v.duration || t) - .01); setTimeout(done, 1500); }); }
        function next() {
          if (i >= n) { enc.finish(); var blob = new Blob([enc.bytes()], { type: 'image/gif' }), u = URL.createObjectURL(blob); prog.hide(); btn.disabled = false; q('gOut').innerHTML = '<div class="mt-out"><img src="' + u + '" alt="Your GIF" style="max-width:100%;border-radius:14px"><p style="color:var(--mute);margin:8px 0">' + w + 'x' + h + ', ' + n + ' frames, ' + MT.fmtSize(blob.size) + '</p><a class="o-btn fill" href="' + u + '" download="clip.gif">Download GIF</a></div>'; return; }
          prog.show(8 + 90 * i / n, 'Frame ' + (i + 1) + ' of ' + n);
          seek(start + i / fps).then(function () { g.drawImage(v, 0, 0, w, h); var d = g.getImageData(0, 0, w, h).data, pal = G.quantize(d, 256), idx = G.applyPalette(d, pal); enc.writeFrame(idx, w, h, { palette: pal, delay: Math.round(1000 / fps) }); i++; setTimeout(next, 0); });
        }
        next();
      }).catch(function (e) { prog.hide(); btn.disabled = false; err(e.message); });
    });
  }
});
