/* Others: shared helpers. Injects the top bar + footer, and exposes window.O
   (toast, copy, download, escape, tiny PDF writer, reveal). No dependencies. */
(function () {
  'use strict';
  var s = document.currentScript, root = (s && s.dataset.root) || '../../';
  var d = document;
  var O = window.O = {};
  O.root = root;
  O.esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  O.$ = function (q, c) { return (c || d).querySelector(q); };
  O.$$ = function (q, c) { return Array.prototype.slice.call((c || d).querySelectorAll(q)); };
  O.pad = function (n) { return n < 10 ? '0' + n : '' + n; };
  O.fmt = function (n, dp) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: dp || 0, maximumFractionDigits: dp || 0 }); };
  O.store = {
    get: function (k, def) { try { var v = localStorage.getItem('others:' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set: function (k, v) { try { localStorage.setItem('others:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  var tt;
  O.toast = function (msg) {
    var t = O.$('.o-toast'); if (!t) { t = d.createElement('div'); t.className = 'o-toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); d.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('show'); }, 2600);
  };
  O.copy = function (text, ok) {
    var done = function () { O.toast(ok || 'Copied!'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fb); else fb();
    function fb() { var a = d.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; d.body.appendChild(a); a.select(); try { d.execCommand('copy'); done(); } catch (e) { O.toast('Copy failed, select the text manually'); } a.remove(); }
  };
  O.download = function (blobOrText, name, type) {
    var b = blobOrText instanceof Blob ? blobOrText : new Blob([blobOrText], { type: type || 'text/plain' });
    var a = d.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; d.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  O.csv = function (rows) { return rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'); };
  O.debounce = function (f, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { f.apply(c, a); }, ms || 150); }; };

  /* ---- minimal PDF writer (Helvetica, ASCII). pages = [[op,...]] with top-left origin, A4 595x842.
     ops: {t:'text',x,y,s,size,bold,color:[r,g,b],align:'l|r|c',w} {t:'rect',x,y,w,h,fill:[r,g,b]} {t:'line',x1,y1,x2,y2,color,lw} */
  O.pdf = function (pages, filename) {
    var H = 842, W = 595, objs = [], enc = function (str) { return String(str).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/→/g, '->').replace(/₨/g, 'Rs').replace(/[^\x20-\x7e]/g, '?').replace(/([\\()])/g, '\\$1'); };
    var c3 = function (c) { return (c || [0, 0, 0]).map(function (v) { return (v / 255).toFixed(3); }).join(' '); };
    var hw = function (str, size, bold) { var f = bold ? 0.58 : 0.54; return str.length * size * f; };
    var content = pages.map(function (ops) {
      var o = '';
      ops.forEach(function (p) {
        if (p.t === 'rect') o += c3(p.fill) + ' rg ' + p.x + ' ' + (H - p.y - p.h) + ' ' + p.w + ' ' + p.h + ' re f\n';
        else if (p.t === 'line') o += c3(p.color) + ' RG ' + (p.lw || 0.6) + ' w ' + p.x1 + ' ' + (H - p.y1) + ' m ' + p.x2 + ' ' + (H - p.y2) + ' l S\n';
        else if (p.t === 'text') {
          var str = enc(p.s), x = p.x; if (p.align === 'r') x = p.x - hw(str, p.size || 10, p.bold); else if (p.align === 'c') x = p.x - hw(str, p.size || 10, p.bold) / 2;
          o += 'BT ' + c3(p.color) + ' rg /' + (p.bold ? 'F2' : 'F1') + ' ' + (p.size || 10) + ' Tf ' + x.toFixed(2) + ' ' + (H - p.y).toFixed(2) + ' Td (' + str + ') Tj ET\n';
        }
      });
      return o;
    });
    var n = pages.length; // objs: 1 catalog,2 pages,3 F1,4 F2, then page/content pairs
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    var kids = []; for (var i = 0; i < n; i++) kids.push((5 + i * 2) + ' 0 R');
    objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>';
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    for (i = 0; i < n; i++) {
      objs[5 + i * 2] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (6 + i * 2) + ' 0 R >>';
      objs[6 + i * 2] = '<< /Length ' + content[i].length + ' >>\nstream\n' + content[i] + 'endstream';
    }
    var out = '%PDF-1.4\n', off = [];
    for (i = 1; i < objs.length; i++) { off[i] = out.length; out += i + ' 0 obj\n' + objs[i] + '\nendobj\n'; }
    var xr = out.length; out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n';
    for (i = 1; i < objs.length; i++) out += ('0000000000' + off[i]).slice(-10) + ' 00000 n \n';
    out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + xr + '\n%%EOF';
    var bytes = new Uint8Array(out.length); for (i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    O.download(new Blob([bytes], { type: 'application/pdf' }), filename || 'report.pdf');
  };

  /* ---- chrome ---- */
  var title = (d.body.dataset.title || d.title.split('|')[0]).trim();
  var top = d.getElementById('o-top');
  if (top) {
    top.className = 'o-top'; top.setAttribute('role', 'banner');
    top.innerHTML = '<div class="o-top-in"><a class="o-back" href="' + root + 'index.html"><span aria-hidden="true">&larr;</span><span class="o-t">Back to Portfolio</span><span class="o-sr">Back to Portfolio</span></a>' +
      '<a class="o-brand" href="' + root + 'others/index.html"><i></i>' + O.esc(title) + ' <span>/ Others</span></a>' +
      '<div class="o-top-r"><a class="o-hub" href="' + root + 'others/index.html">All tools</a></div></div>';
  }
  var foot = d.getElementById('o-foot');
  if (foot) {
    foot.className = 'o-foot';
    foot.innerHTML = '<div class="o-foot-in"><div><a href="' + root + 'index.html">Portfolio</a><a href="' + root + 'others/index.html">Others hub</a></div><span>&copy; 2026 Usman Khan &middot; Made in Pakistan</span></div>';
  }
  if (!d.querySelector('.o-skip') && d.getElementById('main')) { var sk = d.createElement('a'); sk.className = 'o-skip'; sk.href = '#main'; sk.textContent = 'Skip to content'; d.body.insertBefore(sk, d.body.firstChild); }
  // reveal on scroll
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -6% 0px' });
    O.reveal = function (c) { O.$$('.o-rv:not(.in)', c).forEach(function (el) { io.observe(el); }); };
  } else O.reveal = function (c) { O.$$('.o-rv', c).forEach(function (el) { el.classList.add('in'); }); };
  d.addEventListener('DOMContentLoaded', function () { O.reveal(); });
})();
