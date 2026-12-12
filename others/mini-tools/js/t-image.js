/* ZIP (store only) writer shared by tools */
MT.zip = function (files) {
  var crcT = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  var crc = function (u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  var enc = new TextEncoder(), parts = [], cd = [], off = 0;
  return Promise.all(files.map(function (f) { return f.blob.arrayBuffer().then(function (ab) { return { name: f.name, data: new Uint8Array(ab) }; }); })).then(function (list) {
    list.forEach(function (f) {
      var nm = enc.encode(f.name), c = crc(f.data), h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, c, true); h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, nm.length, true);
      parts.push(h.buffer, nm, f.data);
      var d = new DataView(new ArrayBuffer(46)); d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x0800, true); d.setUint32(16, c, true); d.setUint32(20, f.data.length, true); d.setUint32(24, f.data.length, true); d.setUint16(28, nm.length, true); d.setUint32(42, off, true); cd.push(d.buffer, nm);
      off += 30 + nm.length + f.data.length;
    });
    var cdSize = cd.reduce(function (a, b) { return a + (b.byteLength || b.length); }, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, list.length, true); e.setUint16(10, list.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cd, [e.buffer]), { type: 'application/zip' });
  });
};

MT.register('image', {
  icon: '🖼️', title: 'Image compressor', desc: 'Compress, resize and convert JPG/PNG/WebP',
  long: 'Make photos smaller for WhatsApp, email or websites. Choose format, quality and maximum size. See before and after sizes. Many files at once.',
  init: function (el) {
    var items = [], err = MT.errBox(el);
    var ctl = MT.html('<div class="mt-ctl"><label class="o-field"><span class="o-lb">Output format</span><select class="o-sel" id="iF"><option value="image/jpeg">JPG (smallest for photos)</option><option value="image/webp">WebP (small, modern)</option><option value="image/png">PNG (lossless, transparent)</option></select></label><label class="o-field"><span class="o-lb">Quality <b id="iQV">80</b>%</span><input class="o-range" id="iQ" type="range" min="30" max="100" value="80"></label><label class="o-field"><span class="o-lb">Max width / height (px, 0 = keep)</span><input class="o-in" id="iM" type="number" min="0" max="12000" value="1920" inputmode="numeric"></label></div>');
    var dz = MT.drop({ accept: 'image/*', multiple: true, label: 'Drop images or tap to choose', hint: 'You can add many. Nothing is uploaded.', onFiles: add });
    var list = document.createElement('ul'); list.className = 'mt-list'; var act = MT.html('<div class="o-chips mt-out" hidden><button class="o-btn fill" id="iZ" type="button">Download all (ZIP)</button><button class="o-btn" id="iC" type="button">Clear</button></div>');
    el.appendChild(ctl); el.appendChild(dz); el.appendChild(list); el.appendChild(act);
    var q = function (i) { return el.querySelector('#' + i); };
    var rerun = O.debounce(function () { items.forEach(convert); }, 300);
    ['iF', 'iQ', 'iM'].forEach(function (i) { q(i).addEventListener('input', function () { q('iQV').textContent = q('iQ').value; rerun(); }); });
    q('iC').addEventListener('click', function () { items = []; list.innerHTML = ''; act.hidden = true; });
    q('iZ').addEventListener('click', function () { var ok = items.filter(function (i) { return i.blob; }); MT.zip(ok.map(function (i) { return { name: i.outName, blob: i.blob }; })).then(function (b) { O.download(b, 'compressed-images.zip'); }); });
    function add(files) { act.hidden = false; files.forEach(function (f) { var it = { file: f, li: document.createElement('li') }; items.push(it); list.appendChild(it.li); convert(it); }); }
    function convert(it) {
      var fmt = q('iF').value, qv = q('iQ').value / 100, mx = +q('iM').value || 0; it.li.innerHTML = '<span class="n">' + O.esc(it.file.name) + '</span><span class="o-badge">working</span>';
      createImageBitmap(it.file, { imageOrientation: 'from-image' }).then(function (bm) {
        var s = mx ? Math.min(1, mx / Math.max(bm.width, bm.height)) : 1, w = Math.max(1, Math.round(bm.width * s)), h = Math.max(1, Math.round(bm.height * s)), c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d');
        if (fmt === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } g.imageSmoothingQuality = 'high'; g.drawImage(bm, 0, 0, w, h);
        return new Promise(function (res) { c.toBlob(res, fmt, qv); }).then(function (b) { return { b: b, w: w, h: h, ow: bm.width, oh: bm.height }; });
      }).then(function (r) {
        if (!r.b) throw new Error('This browser cannot export that format'); var ext = fmt === 'image/jpeg' ? 'jpg' : fmt === 'image/webp' ? 'webp' : 'png';
        it.blob = r.b; it.outName = it.file.name.replace(/\.[^.]+$/, '') + '-min.' + ext; var save = Math.round((1 - r.b.size / it.file.size) * 100), url = URL.createObjectURL(r.b);
        it.li.innerHTML = '<img src="' + url + '" alt="" width="44" height="44" style="object-fit:cover;border-radius:8px"><span class="n">' + O.esc(it.file.name) + '<br><small style="color:var(--mute)">' + r.ow + 'x' + r.oh + ' &rarr; ' + r.w + 'x' + r.h + ' &middot; ' + MT.fmtSize(it.file.size) + ' &rarr; <b style="color:var(--fg)">' + MT.fmtSize(r.b.size) + '</b></small></span><span class="o-badge ' + (save > 0 ? 'ok' : 'warn') + '">' + (save > 0 ? '-' + save + '%' : 'larger') + '</span><a class="o-btn sm" href="' + url + '" download="' + O.esc(it.outName) + '">Save</a>';
      }).catch(function (e) { it.li.innerHTML = '<span class="n">' + O.esc(it.file.name) + '</span><span class="o-badge bad">' + O.esc(e.message || 'failed') + '</span>'; });
    }
  }
});

MT.register('palette', {
  icon: '🎨', title: 'Color palette', desc: 'Pull the main colors out of any image',
  long: 'Upload a picture and get its dominant colors with HEX and RGB values. Tap a swatch to copy it.',
  init: function (el) {
    var err = MT.errBox(el), out = document.createElement('div');
    el.appendChild(MT.drop({ accept: 'image/*', label: 'Drop an image or tap to choose', hint: 'Colors are found on your device', onFiles: function (f) { run(f[0]); } })); var ctl = MT.html('<div class="mt-ctl"><label class="o-field"><span class="o-lb">Number of colors <b id="pN">6</b></span><input class="o-range" id="pR" type="range" min="3" max="12" value="6"></label></div>'); el.appendChild(ctl); el.appendChild(out); var last = null;
    ctl.querySelector('input').addEventListener('input', function (e) { ctl.querySelector('#pN').textContent = e.target.value; if (last) calc(); });
    function run(f) { err(''); createImageBitmap(f, { imageOrientation: 'from-image' }).then(function (bm) { var s = Math.min(1, 100 / Math.max(bm.width, bm.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * s)); c.height = Math.max(1, Math.round(bm.height * s)); var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bm, 0, 0, c.width, c.height); last = { px: g.getImageData(0, 0, c.width, c.height).data, url: URL.createObjectURL(f) }; calc(); }).catch(function () { err('This image could not be read'); }); }
    function calc() {
      var k = +ctl.querySelector('#pR').value, d = last.px, pts = []; for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 200) pts.push([d[i], d[i + 1], d[i + 2]]);
      if (!pts.length) { err('The image is fully transparent'); return; }
      var cen = []; for (i = 0; i < k; i++) cen.push(pts[Math.floor((i + .5) * pts.length / k)].slice()); var asg = new Int16Array(pts.length), cnt;
      for (var it = 0; it < 12; it++) { var sum = cen.map(function () { return [0, 0, 0, 0]; }); pts.forEach(function (p, j) { var b = 0, bd = 1e9; cen.forEach(function (c, ci) { var dd = (p[0] - c[0]) * (p[0] - c[0]) + (p[1] - c[1]) * (p[1] - c[1]) + (p[2] - c[2]) * (p[2] - c[2]); if (dd < bd) { bd = dd; b = ci; } }); asg[j] = b; var s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }); cen = cen.map(function (c, ci) { var s = sum[ci]; return s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : c; }); cnt = sum.map(function (s) { return s[3]; }); }
      var res = cen.map(function (c, i) { return { c: c.map(Math.round), n: cnt[i] }; }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; });
      var hex = function (c) { return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('').toUpperCase(); };
      out.innerHTML = '<div class="mt-out mt-split" style="grid-template-columns:minmax(0,260px) 1fr;align-items:start"><img src="' + last.url + '" alt="Uploaded image" style="border-radius:14px;max-height:260px;width:100%;object-fit:cover"><div><div class="mt-swatches" style="margin-top:0">' + res.map(function (r) { var h = hex(r.c); return '<button type="button" class="mt-sw" data-h="' + h + '" aria-label="Copy ' + h + '"><i style="background:' + h + '"></i><span>' + h + '<br><small style="color:var(--mute);font-weight:400">rgb(' + r.c.join(', ') + ') &middot; ' + Math.round(r.n / pts.length * 100) + '%</small></span></button>'; }).join('') + '</div><div class="o-chips" style="margin-top:12px"><button class="o-btn sm" id="pAll" type="button">Copy all HEX</button><button class="o-btn sm" id="pCss" type="button">Copy CSS variables</button></div></div></div>';
      out.onclick = function (e) { var b = e.target.closest('.mt-sw'); if (b) O.copy(b.dataset.h, b.dataset.h + ' copied'); };
      out.querySelector('#pAll').onclick = function () { O.copy(res.map(function (r) { return hex(r.c); }).join(', '), 'All colors copied'); };
      out.querySelector('#pCss').onclick = function () { O.copy(':root{\n' + res.map(function (r, i) { return '  --color-' + (i + 1) + ': ' + hex(r.c) + ';'; }).join('\n') + '\n}', 'CSS copied'); };
    }
  }
});
