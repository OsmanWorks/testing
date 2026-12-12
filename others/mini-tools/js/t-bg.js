MT.register('bg', {
  icon: '✂️', title: 'Background remover', desc: 'AI cutout in your browser, PNG download',
  long: 'Remove the background from a photo using an AI model that runs on your device (WebAssembly). Then keep it transparent or replace it with a color or another image.',
  init: function (el) {
    var st = { cut: null, file: null, bgImg: null }, err = MT.errBox(el), prog = MT.progress(el), lib = null;
    var dz = MT.drop({ accept: 'image/png,image/jpeg,image/webp', label: 'Drop a photo or tap to choose', hint: 'JPG, PNG or WebP. First run downloads the AI model (about 40 MB), then it is cached.', onFiles: go });
    el.appendChild(dz);
    var out = document.createElement('div'); out.hidden = true; out.className = 'mt-out';
    out.innerHTML = '<div class="mt-cmp"><figure><img id="bgO" alt="Original photo"><figcaption><span>Original</span></figcaption></figure><figure><canvas id="bgC" aria-label="Result"></canvas><figcaption><span>Result</span><span id="bgT"></span></figcaption></figure></div>' +
      '<div class="mt-ctl"><div class="o-field"><span class="o-lb">Background</span><div class="mt-bgsel"><button class="o-chip on" data-m="none" type="button">Transparent</button><button class="o-chip" data-m="color" type="button">Color</button><button class="o-chip" data-m="image" type="button">Image</button><input type="color" id="bgCol" value="#ffffff" aria-label="Background color"><label class="o-btn sm" style="cursor:pointer">Pick image<input type="file" id="bgImg" accept="image/*" hidden></label></div></div></div>' +
      '<div class="o-chips"><button class="o-btn fill" id="bgDl" type="button">Download PNG</button></div>';
    el.appendChild(out); var q = function (i) { return out.querySelector('#' + i); }, mode = 'none';
    function draw() {
      if (!st.cut) return; var c = q('bgC'), g = c.getContext('2d'); c.width = st.cut.width; c.height = st.cut.height; g.clearRect(0, 0, c.width, c.height);
      if (mode === 'color') { g.fillStyle = q('bgCol').value; g.fillRect(0, 0, c.width, c.height); }
      else if (mode === 'image' && st.bgImg) { var s = Math.max(c.width / st.bgImg.width, c.height / st.bgImg.height), w = st.bgImg.width * s, h = st.bgImg.height * s; g.drawImage(st.bgImg, (c.width - w) / 2, (c.height - h) / 2, w, h); }
      g.drawImage(st.cut, 0, 0);
    }
    out.addEventListener('click', function (e) { var b = e.target.closest('[data-m]'); if (!b) return; mode = b.dataset.m; O.$$('[data-m]', out).forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); });
    q('bgCol').addEventListener('input', function () { mode = 'color'; O.$$('[data-m]', out).forEach(function (x) { x.classList.toggle('on', x.dataset.m === 'color'); }); draw(); });
    q('bgImg').addEventListener('change', function (e) { var f = e.target.files[0]; if (!f) return; MT.loadImage(f).then(function (i) { st.bgImg = i; mode = 'image'; O.$$('[data-m]', out).forEach(function (x) { x.classList.toggle('on', x.dataset.m === 'image'); }); draw(); }).catch(function (x) { err(x.message); }); });
    q('bgDl').addEventListener('click', function () { q('bgC').toBlob(function (b) { O.download(b, (st.file.name.replace(/\.[^.]+$/, '') || 'image') + '-no-bg.png'); }, 'image/png'); });
    function go(files) {
      var f = files[0]; st.file = f; err(''); if (f.size > 25 * 1048576) { err('Image is larger than 25 MB. Please use a smaller photo.'); return; }
      prog.show(3, 'Loading AI library'); var t0 = performance.now();
      (lib || (lib = MT.esm('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm'))).then(function (m) {
        var fn = m.removeBackground || (m.default && m.default.removeBackground) || m.default; if (!fn) throw new Error('Library did not load correctly');
        return fn(f, { output: { format: 'image/png' }, progress: function (key, cur, tot) { var p = tot ? cur / tot * 100 : 0; prog.show(8 + p * .85, (/fetch/.test(key) ? 'Downloading model: ' : 'Working: ') + key.replace(/^fetch:/, '').split('/').pop() + ' ' + Math.round(p) + '%'); } });
      }).then(function (blob) { return createImageBitmap(blob); }).then(function (bm) {
        st.cut = bm; out.hidden = false; q('bgO').src = URL.createObjectURL(f); q('bgT').textContent = ((performance.now() - t0) / 1000).toFixed(1) + ' s'; draw(); prog.hide();
      }).catch(function (e) { lib = null; prog.hide(); err('Could not remove the background: ' + (e && e.message ? e.message : e) + ' (Needs internet for the first run; ad-blockers can block the model download.)'); });
    }
  }
});
