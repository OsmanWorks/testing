/* Mini Tools core: registry, hash router, dropzone, lazy library loader, shared helpers. */
window.MT = (function () {
  'use strict';
  var tools = {}, order = [], $ = O.$, inited = {};
  var MT = {
    register: function (id, def) { def.id = id; tools[id] = def; order.push(id); },
    fmtSize: function (b) { return b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(2) + ' MB'; },
    libs: {},
    script: function (url) { return MT.libs[url] || (MT.libs[url] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = url; s.onload = res; s.onerror = function () { delete MT.libs[url]; rej(new Error('Could not load ' + url.split('/').slice(-1)[0] + '. Check your internet connection or ad-blocker.')); }; document.head.appendChild(s); })); },
    esm: function (url) { return import(url).catch(function () { throw new Error('Could not load a required library from the CDN. Check your internet connection or ad-blocker.'); }); },
    /* dropzone: returns element. opts {accept, multiple, label, hint, onFiles} */
    drop: function (opts) {
      var z = document.createElement('label'); z.className = 'mt-drop'; z.tabIndex = 0; z.setAttribute('role', 'button');
      z.innerHTML = '<input type="file"' + (opts.accept ? ' accept="' + opts.accept + '"' : '') + (opts.multiple ? ' multiple' : '') + '><b>' + (opts.label || 'Drop files here or tap to choose') + '</b><span>' + (opts.hint || '') + '</span>';
      var inp = z.querySelector('input');
      var give = function (fl) { fl = Array.prototype.slice.call(fl); if (opts.accept) { var rx = opts.accept.split(',').map(function (a) { a = a.trim(); return a.charAt(0) === '.' ? function (f) { return f.name.toLowerCase().slice(-a.length) === a; } : function (f) { return a.slice(-2) === '/*' ? f.type.indexOf(a.slice(0, -1)) === 0 : f.type === a; }; }); fl = fl.filter(function (f) { return rx.some(function (t) { return t(f); }); }); } if (!fl.length) { O.toast('That file type is not supported here'); return; } opts.onFiles(opts.multiple ? fl : [fl[0]]); };
      inp.addEventListener('change', function () { if (inp.files.length) give(inp.files); inp.value = ''; });
      z.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } });
      ['dragenter', 'dragover'].forEach(function (ev) { z.addEventListener(ev, function (e) { e.preventDefault(); z.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { z.addEventListener(ev, function (e) { e.preventDefault(); z.classList.remove('over'); }); });
      z.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) give(e.dataTransfer.files); });
      return z;
    },
    progress: function (host) {
      var p = document.createElement('div'); p.className = 'mt-prog'; p.innerHTML = '<div class="o-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><small></small>'; host.appendChild(p);
      return { show: function (pct, msg) { p.classList.add('on'); p.querySelector('i').style.width = Math.max(2, Math.min(100, pct)) + '%'; p.firstChild.setAttribute('aria-valuenow', Math.round(pct)); p.querySelector('small').textContent = msg || ''; }, hide: function () { p.classList.remove('on'); } };
    },
    loadImage: function (file) { return new Promise(function (res, rej) { var u = URL.createObjectURL(file), i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('This image could not be opened')); }; i.src = u; }); },
    html: function (s) { var d = document.createElement('div'); d.innerHTML = s.trim(); return d.firstChild; },
    errBox: function (host) { var e = document.createElement('div'); e.className = 'mt-err'; e.setAttribute('role', 'alert'); host.appendChild(e); return function (m) { e.textContent = m || ''; }; },
    sleep: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
    boot: function () {
      var pick = $('#pick'), panels = $('#panels');
      order.forEach(function (id) {
        var t = tools[id], b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.setAttribute('aria-pressed', 'false');
        b.innerHTML = '<span class="i" aria-hidden="true">' + t.icon + '</span><b>' + t.title + '</b><small>' + t.desc + '</small>'; pick.appendChild(b);
        var p = document.createElement('div'); p.className = 'mt-panel'; p.id = 'panel-' + id; p.setAttribute('role', 'region'); p.setAttribute('aria-label', t.title); panels.appendChild(p);
      });
      function show(id, scroll) {
        if (!tools[id]) id = order[0];
        O.$$('.mt-panel').forEach(function (p) { p.classList.toggle('on', p.id === 'panel-' + id); });
        O.$$('button', pick).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === id)); });
        var p = $('#panel-' + id);
        if (!inited[id]) { inited[id] = 1; p.innerHTML = '<div class="o-card"><div class="mt-head"><div><h2 class="o-h2">' + tools[id].title + '</h2><p class="o-lead" style="margin-top:8px">' + (tools[id].long || tools[id].desc) + '</p></div></div><div class="mt-body"></div></div>'; try { tools[id].init(p.querySelector('.mt-body')); } catch (e) { p.querySelector('.mt-body').innerHTML = '<div class="mt-err">This tool failed to start: ' + O.esc(e.message) + '</div>'; } }
        if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
        if (scroll) p.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
      pick.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(b.dataset.id, window.innerWidth < 900); });
      window.addEventListener('hashchange', function () { show(location.hash.slice(1)); });
      show(location.hash.slice(1) || order[0]);
    }
  };
  return MT;
})();
