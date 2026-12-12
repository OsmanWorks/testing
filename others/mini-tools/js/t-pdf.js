(function () {
  var PDFLIB = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
  function reorderList(items, ul, render) {
    ul.innerHTML = ''; items.forEach(function (it, i) {
      var li = document.createElement('li'); li.innerHTML = '<span class="n">' + O.esc(it.name) + ' <small style="color:var(--mute)">' + (it.info || '') + '</small></span><span style="display:flex;gap:6px"><button class="o-ico" type="button" data-a="up" aria-label="Move up"' + (i ? '' : ' disabled') + '>&uarr;</button><button class="o-ico" type="button" data-a="dn" aria-label="Move down"' + (i < items.length - 1 ? '' : ' disabled') + '>&darr;</button><button class="o-ico" type="button" data-a="rm" aria-label="Remove">&times;</button></span>'; li.dataset.i = i; ul.appendChild(li);
    });
    ul.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var i = +b.closest('li').dataset.i, a = b.dataset.a; if (a === 'rm') items.splice(i, 1); else if (a === 'up' && i > 0) items.splice(i - 1, 0, items.splice(i, 1)[0]); else if (a === 'dn' && i < items.length - 1) items.splice(i + 1, 0, items.splice(i, 1)[0]); render(); };
  }
  function parseRanges(s, n) { var out = [], ok = true; s.split(',').forEach(function (p) { p = p.trim(); if (!p) return; var m = p.match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (!m) { ok = false; return; } var a = +m[1], b = m[2] ? +m[2] : a; if (a < 1 || b < a || b > n) { ok = false; return; } for (var i = a; i <= b; i++) out.push(i - 1); }); return ok && out.length ? out : null; }

  MT.register('pdf', {
    icon: '📑', title: 'PDF merge & split', desc: 'Combine PDFs or extract pages',
    long: 'Merge several PDFs into one (reorder them first), or extract page ranges like 1-3, 5, 8-10 from a single PDF. Works offline after the first load.',
    init: function (el) {
      var err = MT.errBox(el), prog = MT.progress(el), files = [];
      var tabs = MT.html('<div class="o-tabs" role="tablist" aria-label="PDF mode"><button type="button" role="tab" aria-selected="true" data-m="merge">Merge</button><button type="button" role="tab" aria-selected="false" data-m="split">Split / extract</button></div>');
      var mergeBox = document.createElement('div'), splitBox = document.createElement('div'); splitBox.hidden = true; mergeBox.style.marginTop = splitBox.style.marginTop = '14px';
      el.appendChild(tabs); el.appendChild(mergeBox); el.appendChild(splitBox);
      tabs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; O.$$('button', tabs).forEach(function (x) { x.setAttribute('aria-selected', x === b); }); mergeBox.hidden = b.dataset.m !== 'merge'; splitBox.hidden = b.dataset.m !== 'split'; err(''); });
      /* merge */
      var ul = document.createElement('ul'); ul.className = 'mt-list';
      mergeBox.appendChild(MT.drop({ accept: 'application/pdf,.pdf', multiple: true, label: 'Drop PDFs to merge', hint: 'Add 2 or more, then reorder', onFiles: function (fl) { fl.forEach(function (f) { files.push({ name: f.name, file: f, info: MT.fmtSize(f.size) }); }); drawM(); } }));
      mergeBox.appendChild(ul); var mb = MT.html('<div class="o-chips mt-out"><button class="o-btn fill" type="button" id="mGo" disabled>Merge PDFs</button></div>'); mergeBox.appendChild(mb);
      function drawM() { reorderList(files, ul, drawM); mb.querySelector('#mGo').disabled = files.length < 2; }
      mb.querySelector('#mGo').addEventListener('click', function () {
        err(''); prog.show(5, 'Loading PDF engine');
        MT.script(PDFLIB).then(function () { var out; return PDFLib.PDFDocument.create().then(function (o) { out = o; var p = Promise.resolve(); files.forEach(function (f, i) { p = p.then(function () { prog.show(10 + 80 * i / files.length, 'Adding ' + f.name); return f.file.arrayBuffer().then(function (ab) { return PDFLib.PDFDocument.load(ab, { ignoreEncryption: false }); }).then(function (d) { return out.copyPages(d, d.getPageIndices()); }).then(function (pg) { pg.forEach(function (x) { out.addPage(x); }); }); }); }); return p; }).then(function () { return out.save(); }); })
          .then(function (bytes) { prog.hide(); O.download(new Blob([bytes], { type: 'application/pdf' }), 'merged.pdf'); O.toast('Merged ' + files.length + ' PDFs'); })
          .catch(function (e) { prog.hide(); err(/encrypt/i.test(e.message) ? 'One of the PDFs is password-protected. Remove the password first.' : 'Could not merge: ' + e.message); });
      });
      /* split */
      var sp = { doc: null, name: '', n: 0, ab: null };
      splitBox.appendChild(MT.drop({ accept: 'application/pdf,.pdf', label: 'Drop one PDF', hint: 'Then choose pages to extract', onFiles: function (fl) {
        err(''); var f = fl[0]; prog.show(10, 'Reading PDF'); MT.script(PDFLIB).then(function () { return f.arrayBuffer(); }).then(function (ab) { sp.ab = ab; return PDFLib.PDFDocument.load(ab); }).then(function (d) { sp.n = d.getPageCount(); sp.name = f.name.replace(/\.pdf$/i, ''); prog.hide(); info.innerHTML = '<b>' + O.esc(f.name) + '</b> has <b>' + sp.n + '</b> pages.'; form.hidden = false; }).catch(function (e) { prog.hide(); err(/encrypt/i.test(e.message) ? 'This PDF is password-protected.' : 'Could not read this PDF: ' + e.message); });
      } }));
      var info = MT.html('<p style="margin-top:14px"></p>'), form = MT.html('<div hidden><div class="mt-ctl"><label class="o-field"><span class="o-lb">Pages to extract (e.g. 1-3, 5, 8-10)</span><input class="o-in" id="sR" placeholder="1-3, 5"></label></div><div class="o-chips"><button class="o-btn fill" id="sGo" type="button">Extract pages</button><button class="o-btn" id="sEach" type="button">Split every page (ZIP)</button></div></div>');
      splitBox.appendChild(info); splitBox.appendChild(form);
      function extract(idx) { return PDFLib.PDFDocument.load(sp.ab).then(function (src) { return PDFLib.PDFDocument.create().then(function (o) { return o.copyPages(src, idx).then(function (pg) { pg.forEach(function (p) { o.addPage(p); }); return o.save(); }); }); }); }
      form.querySelector('#sGo').addEventListener('click', function () { err(''); var idx = parseRanges(form.querySelector('#sR').value, sp.n); if (!idx) { err('Enter valid pages between 1 and ' + sp.n + ', like 1-3, 5'); return; } prog.show(40, 'Extracting'); extract(idx).then(function (b) { prog.hide(); O.download(new Blob([b], { type: 'application/pdf' }), sp.name + '-pages.pdf'); }).catch(function (e) { prog.hide(); err(e.message); }); });
      form.querySelector('#sEach').addEventListener('click', function () { err(''); if (sp.n > 200) { err('Too many pages for one ZIP (max 200).'); return; } var outs = [], p = Promise.resolve(); for (var i = 0; i < sp.n; i++) (function (i) { p = p.then(function () { prog.show(5 + 85 * i / sp.n, 'Page ' + (i + 1) + ' of ' + sp.n); return extract([i]).then(function (b) { outs.push({ name: sp.name + '-page-' + (i + 1) + '.pdf', blob: new Blob([b], { type: 'application/pdf' }) }); }); }); })(i); p.then(function () { return MT.zip(outs); }).then(function (z) { prog.hide(); O.download(z, sp.name + '-pages.zip'); }).catch(function (e) { prog.hide(); err(e.message); }); });
    }
  });

  MT.register('img2pdf', {
    icon: '📄', title: 'Image to PDF', desc: 'Turn photos into one PDF',
    long: 'Combine JPG, PNG or WebP photos into a single PDF. Reorder pages, pick page size and margin. Great for scans, CNIC copies and assignments.',
    init: function (el) {
      var err = MT.errBox(el), prog = MT.progress(el), items = [];
      var ctl = MT.html('<div class="mt-ctl"><label class="o-field"><span class="o-lb">Page size</span><select class="o-sel" id="gS"><option value="a4">A4</option><option value="letter">US Letter</option><option value="fit">Fit to image</option></select></label><label class="o-field"><span class="o-lb">Margin</span><select class="o-sel" id="gM"><option value="0">None</option><option value="18" selected>Small</option><option value="36">Large</option></select></label></div>'); el.appendChild(ctl);
      el.appendChild(MT.drop({ accept: 'image/*', multiple: true, label: 'Drop images or tap to choose', hint: 'Order here = page order', onFiles: function (fl) { fl.forEach(function (f) { items.push({ name: f.name, file: f, info: MT.fmtSize(f.size) }); }); draw(); } }));
      var ul = document.createElement('ul'); ul.className = 'mt-list'; el.appendChild(ul); var b = MT.html('<div class="o-chips mt-out"><button class="o-btn fill" id="gGo" type="button" disabled>Create PDF</button></div>'); el.appendChild(b);
      function draw() { reorderList(items, ul, draw); b.querySelector('#gGo').disabled = !items.length; }
      b.querySelector('#gGo').addEventListener('click', function () {
        err(''); prog.show(5, 'Loading PDF engine'); var sz = el.querySelector('#gS').value, mg = +el.querySelector('#gM').value, PS = { a4: [595.28, 841.89], letter: [612, 792] };
        MT.script(PDFLIB).then(function () { return PDFLib.PDFDocument.create(); }).then(function (doc) { var p = Promise.resolve(); items.forEach(function (it, i) { p = p.then(function () { prog.show(10 + 85 * i / items.length, 'Page ' + (i + 1) + ' of ' + items.length); return createImageBitmap(it.file, { imageOrientation: 'from-image' }).then(function (bm) { var c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); return new Promise(function (r) { c.toBlob(r, 'image/jpeg', .92); }).then(function (jb) { return jb.arrayBuffer(); }).then(function (ab) { return doc.embedJpg(ab); }).then(function (img) { var iw = img.width, ih = img.height, pw, ph; if (sz === 'fit') { pw = iw + mg * 2; ph = ih + mg * 2; } else { pw = PS[sz][0]; ph = PS[sz][1]; if (iw > ih) { var t = pw; pw = ph; ph = t; } } var page = doc.addPage([pw, ph]), s = Math.min((pw - mg * 2) / iw, (ph - mg * 2) / ih), w = iw * s, h = ih * s; page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h }); }); }); }); }); return p.then(function () { return doc.save(); }); })
          .then(function (bytes) { prog.hide(); O.download(new Blob([bytes], { type: 'application/pdf' }), 'images.pdf'); O.toast('PDF created'); }).catch(function (e) { prog.hide(); err('Could not create PDF: ' + e.message); });
      });
    }
  });
})();
