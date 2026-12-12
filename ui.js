/* UK v6 engine: header/footer, smooth scroll, theme morphing, split text, reveals,
   odometers, cursor, magnetic + tilt, velocity marquee, auto-playing video hosts and
   a lightbox with next/prev. Page scripts use the window.UK helpers. */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement, body = d.body;
  var mq = function (q) { return w.matchMedia(q).matches; };
  var reduced = mq('(prefers-reduced-motion: reduce)');
  var fine = mq('(hover:hover) and (pointer:fine)');
  var WA = 'https://wa.me/923072969303?text=' + encodeURIComponent('Hi Usman, I saw your portfolio and would like to discuss a project.');
  var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  var key = /^(index)?(\.html)?$/.test(page) ? 'home'
    : /all-projects/.test(page) ? 'work'
    : /showcase/.test(page) ? 'showcase'
    : /journey/.test(page) ? 'journey'
    : /packages/.test(page) ? 'packages'
    : /shop|weather|nearby|store|live-earth/.test(page) ? 'more' : '';
  var legacy = key === 'more';
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var each = function (sel, fn, root) { Array.prototype.forEach.call((root || d).querySelectorAll(sel), fn); };
  var UK = w.UK = { reduced: reduced, fine: fine, WA: WA, clamp: clamp, key: key };

  /* ---------- scroll + frame loops ---------- */
  var subs = [], queued = false;
  function run() { queued = false; var y = w.scrollY, vh = w.innerHeight; for (var i = 0; i < subs.length; i++) subs[i](y, vh); }
  var req = function () { if (!queued) { queued = true; requestAnimationFrame(run); } };
  UK.onScroll = function (fn) { subs.push(fn); fn(w.scrollY, w.innerHeight); };
  UK.update = req;
  w.addEventListener('scroll', req, { passive: true });
  w.addEventListener('resize', req);
  w.addEventListener('load', req);

  var loops = [], lastT = 0, lastSY = w.scrollY, vel = 0;
  function frame(t) {
    var dt = lastT ? Math.min(t - lastT, 64) : 16; lastT = t;
    var y = w.scrollY; vel += (((y - lastSY) / dt) - vel) * 0.2; lastSY = y;
    for (var i = 0; i < loops.length; i++) loops[i](dt, vel, t);
    requestAnimationFrame(frame);
  }
  UK.loop = function (fn) { loops.push(fn); if (loops.length === 1) requestAnimationFrame(frame); };

  /* ---------- smooth scroll (Lenis, desktop only, falls back to native) ---------- */
  /* reference counted, so a lightbox opened over another overlay doesn't unlock the page */
  var locks = 0;
  UK.lock = function (on) {
    locks = Math.max(0, locks + (on ? 1 : -1));
    var l = locks > 0;
    html.classList.toggle('u-locked', l);
    if (UK.lenis) { if (l) UK.lenis.stop(); else UK.lenis.start(); }
  };
  UK.scrollTo = function (target, opt) {
    opt = opt || {};
    if (UK.lenis) { UK.lenis.scrollTo(target, { offset: opt.offset || 0, immediate: !!opt.immediate, duration: opt.duration || 1.4, force: true }); return; }
    var y = typeof target === 'number' ? target : target.getBoundingClientRect().top + w.scrollY + (opt.offset || 0);
    w.scrollTo({ top: y, behavior: reduced || opt.immediate ? 'auto' : 'smooth' });
  };
  if (!legacy && !reduced && fine) {
    var ls = d.createElement('script');
    ls.src = 'https://cdn.jsdelivr.net/npm/lenis@1.1.18/dist/lenis.min.js'; ls.async = true;
    ls.onload = function () {
      if (!w.Lenis) return;
      var L = UK.lenis = new w.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1,
        prevent: function (n) { return !!(n && n.closest && n.closest('.u-lb,.u-ov,[data-lenis-prevent]')); } });
      (function raf(t) { L.raf(t); requestAnimationFrame(raf); })(performance.now());
      if (html.classList.contains('u-locked')) L.stop();
    };
    d.head.appendChild(ls);
  }
  d.addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    var id = a.getAttribute('href'); if (id.length < 2) return;
    var t = d.getElementById(id.slice(1)); if (!t) return;
    e.preventDefault(); UK.scrollTo(t, { offset: -10 });
  });

  /* ---------- header ---------- */
  var roll = function (t) { return '<span class="roll"><span data-t="' + t + '">' + t + '</span></span>'; };
  var links = [['index.html', 'Home', 'home'], ['all-projects.html', 'Work', 'work'], ['showcase.html', 'Showcase', 'showcase'], ['journey.html', 'Journey', 'journey'], ['packages.html', 'Packages', 'packages']];
  var more = [['shop.html', 'Shop'], ['weather.html', 'Weather'], ['nearby.html', 'Nearby'], ['live-earth.html', 'Live Earth'], ['others/index.html', 'Others']];
  var h = d.getElementById('u-header');
  if (h) {
    h.className = 'u-nav';
    h.innerHTML = '<div class="u-nav-in">' +
      '<a class="u-logo" href="index.html" aria-label="Usman Khan, home"><b>UK<i></i></b><small>Usman Khan<br>Video editor</small></a>' +
      '<nav class="u-links" aria-label="Main">' +
      links.map(function (l) { return '<a href="' + l[0] + '"' + (key === l[2] ? ' class="on" aria-current="page"' : '') + '>' + roll(l[1]) + '</a>'; }).join('') +
      '<div class="u-more"><button type="button" aria-haspopup="true" aria-expanded="false">' + roll('More') + '</button><div class="u-menu">' +
      more.map(function (m) { return '<a href="' + m[0] + '">' + m[1] + '</a>'; }).join('') + '</div></div></nav>' +
      '<a class="u-cta" href="' + WA + '" target="_blank" rel="noopener">' + roll('Hire me') + '<i>&rarr;</i></a>' +
      '<button class="u-burger" type="button" aria-label="Open menu" aria-expanded="false"><span></span><span></span></button></div>';
    var ov = d.createElement('div');
    ov.className = 'u-ov'; ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = '<nav class="u-ov-links" aria-label="Mobile">' +
      links.map(function (l, i) { return '<a href="' + l[0] + '"' + (key === l[2] ? ' class="on"' : '') + '><small>0' + (i + 1) + '</small><span>' + l[1] + '</span></a>'; }).join('') + '</nav>' +
      '<div class="u-ov-more">' + more.map(function (m) { return '<a href="' + m[0] + '">' + m[1] + '</a>'; }).join('') + '</div>' +
      '<div class="u-ov-foot"><div><a href="mailto:osman.chaajao@gmail.com">osman.chaajao@gmail.com</a><a href="https://www.linkedin.com/in/usmankhan07/" target="_blank" rel="noopener">LinkedIn</a></div>' +
      '<a class="u-cta" href="' + WA + '" target="_blank" rel="noopener">WhatsApp<i>&rarr;</i></a></div>';
    body.appendChild(ov);
    var burger = h.querySelector('.u-burger');
    var setMenu = function (o) {
      h.classList.toggle('open', o); ov.classList.toggle('open', o);
      ov.setAttribute('aria-hidden', String(!o)); burger.setAttribute('aria-expanded', String(o));
      burger.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
      if (o) h.classList.remove('hide');
      UK.lock(o);
    };
    burger.addEventListener('click', function () { setMenu(!h.classList.contains('open')); });
    ov.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    var moreBox = h.querySelector('.u-more'), moreBtn = moreBox.querySelector('button');
    moreBtn.addEventListener('click', function () { var o = moreBox.classList.toggle('open'); moreBtn.setAttribute('aria-expanded', String(o)); });
    d.addEventListener('click', function (e) { if (!e.target.closest('.u-more')) { moreBox.classList.remove('open'); moreBtn.setAttribute('aria-expanded', 'false'); } });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && h.classList.contains('open')) setMenu(false); });
    var navY = w.scrollY;
    UK.onScroll(function (y) {
      h.classList.toggle('scrolled', y > 10);
      if (Math.abs(y - navY) < 6) return;
      var hide = y > navY && y > 260 && !h.classList.contains('open') && !html.classList.contains('u-locked');
      h.classList.toggle('hide', hide); body.classList.toggle('nav-hidden', hide);
      navY = y;
    });
  }

  /* ---------- footer ---------- */
  var f = d.getElementById('u-footer');
  if (f) {
    f.className = 'u-foot'; f.setAttribute('data-theme', 'dark');
    f.innerHTML = '<div class="u-foot-in">' +
      '<div class="u-foot-cta"><div><span class="u-foot-k">Have a project?</span><div class="u-foot-big">Let&rsquo;s make it<br><em>worth watching.</em></div></div>' +
      '<a class="u-foot-circle mag" href="' + WA + '" target="_blank" rel="noopener"><i>&#8599;</i>Start a<br>project</a></div>' +
      '<div class="u-foot-grid">' +
      '<div><h4>Usman Khan</h4><p>Video editor and visual artist. Reels, YouTube, podcasts and motion graphics.</p></div>' +
      '<div><h4>Pages</h4>' + links.map(function (l) { return '<a href="' + l[0] + '">' + l[1] + '</a>'; }).join('') + '</div>' +
      '<div><h4>More</h4>' + more.map(function (m) { return '<a href="' + m[0] + '">' + m[1] + '</a>'; }).join('') + '</div>' +
      '<div><h4>Contact</h4><a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a><a href="mailto:osman.chaajao@gmail.com">Email</a><a href="https://www.linkedin.com/in/usmankhan07/" target="_blank" rel="noopener">LinkedIn</a></div>' +
      '</div>' +
      '<div class="u-foot-bot"><span>&copy; 2026 Usman Khan</span><span>Pakistan &middot; <b class="u-clock"></b> PKT</span><button type="button" class="u-totop">Back to top &uarr;</button></div>' +
      '</div><div class="u-foot-word" aria-hidden="true"><span>Usman Khan<em>.</em></span></div>';
    var fw = f.querySelector('.u-foot-word'), fws = fw.firstChild;
    var fit = function () { fw.style.fontSize = '100px'; var wd = fws.getBoundingClientRect().width; if (wd) fw.style.fontSize = (100 * fw.clientWidth * 0.97 / wd).toFixed(2) + 'px'; };
    fit(); w.addEventListener('resize', fit); w.addEventListener('load', fit);
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(fit);
    UK.onScroll(function (y, vh) {
      var r = fw.getBoundingClientRect(); if (r.top > vh + 50) return;
      fw.style.setProperty('--fy', ((1 - clamp((vh - r.top) / r.height, 0, 1)) * 60).toFixed(1) + '%');
    });
  }
  var clocks = d.querySelectorAll('.u-clock,[data-clock]');
  if (clocks.length) {
    var tf = null; try { tf = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Karachi', hour: 'numeric', minute: '2-digit' }); } catch (x) {}
    var tick = function () { var s = tf ? tf.format(new Date()) : ''; clocks.forEach(function (c) { c.textContent = s; }); };
    tick(); setInterval(tick, 15000);
  }

  /* ---------- back to top with progress ring ---------- */
  var top = d.createElement('button');
  top.className = 'u-top'; top.type = 'button'; top.setAttribute('aria-label', 'Back to top');
  top.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22"/></svg>&uarr;';
  body.appendChild(top);
  d.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.u-top,.u-totop')) UK.scrollTo(0); });
  UK.onScroll(function (y, vh) {
    var max = html.scrollHeight - vh;
    top.style.setProperty('--p', max > 0 ? clamp(y / max, 0, 1).toFixed(3) : 0);
    top.classList.toggle('show', y > 700);
  });

  /* ---------- theme morph: the section under the middle of the screen sets dark/light ---------- */
  var themed = d.querySelectorAll('[data-theme]');
  if (themed.length && !legacy && 'IntersectionObserver' in w) {
    var tio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) body.classList.toggle('dk', e.target.getAttribute('data-theme') !== 'light'); });
    }, { rootMargin: '-49% 0px -50% 0px' });
    themed.forEach(function (s) { tio.observe(s); });
  }

  /* ---------- split text ---------- */
  function splitInto(el, chars) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var txt = n.textContent; if (!txt.trim()) return;
          var frag = d.createDocumentFragment();
          txt.split(/(\s+)/).forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(' ')); return; }
            var o = d.createElement('span'); o.className = 'sw';
            (chars ? p.split('') : [p]).forEach(function (c) {
              var s = d.createElement('span'); s.className = 'si'; s.style.setProperty('--i', i++); s.textContent = c; o.appendChild(s);
            });
            frag.appendChild(o);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') {
          if (n.hasAttribute('data-l')) i = 0;
          walk(n);
        }
      });
    })(el);
    el.classList.add('split');
  }
  var io = function (cb, opt) { return 'IntersectionObserver' in w ? new IntersectionObserver(cb, opt) : null; };
  var inOnce = function (es, o) { es.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.bottom < 0) { e.target.classList.add('in'); o.unobserve(e.target); } }); };
  var loadQ = [];
  var splitIO = io(inOnce, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  /* UK.split(root) also handles content a page renders later */
  UK.split = function (root) {
    if (reduced) return;
    each('[data-split]:not(.split)', function (el) {
      splitInto(el, el.hasAttribute('data-chars'));
      if (el.getAttribute('data-split') === 'load') { if (isReady) setTimeout(function () { el.classList.add('in'); }, 60); else loadQ.push(el); }
      else if (splitIO) splitIO.observe(el); else el.classList.add('in');
    }, root);
  };
  UK.split();

  /* ---------- reveal ---------- */
  var rvIO = io(inOnce, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });
  UK.observe = function (root) {
    each('.rv:not(.in),.rv-clip:not(.in),[data-odo]:not(.in)', function (e) {
      if (reduced || !rvIO) e.classList.add('in'); else rvIO.observe(e);
    }, root);
  };
  w.ukObserve = UK.observe;

  /* ---------- odometer numbers ---------- */
  each('[data-odo]', function (el) {
    var v = el.getAttribute('data-odo'); el.setAttribute('aria-label', v);
    if (reduced) { el.textContent = v; return; }
    var col = ''; for (var n = 0; n < 20; n++) col += '<span>' + (n % 10) + '</span>';
    el.innerHTML = v.split('').map(function (ch, k) {
      return /\d/.test(ch) ? '<span class="odo" aria-hidden="true"><span class="odo-c" style="--k:' + k + ';--n:' + ch + '">' + col + '</span></span>'
        : '<span aria-hidden="true">' + ch + '</span>';
    }).join('');
  });
  UK.observe();

  /* ---------- parallax: [data-par] moves against scroll, measured on its parent ---------- */
  var pars = d.querySelectorAll('[data-par]');
  if (pars.length && !reduced) UK.onScroll(function (y, vh) {
    pars.forEach(function (el) {
      var r = el.parentElement.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return;
      el.style.transform = 'translate3d(0,' + (((r.top + r.height / 2 - vh / 2) / vh) * (+el.getAttribute('data-par') || 40)).toFixed(1) + 'px,0)';
    });
  });

  /* ---------- word-by-word scroll reveal (with inline .pill media) ---------- */
  each('[data-words]', function (el) {
    var toks = [];
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          if (!n.textContent.trim()) return;
          var frag = d.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(d.createTextNode(' ')); return; }
            var s = d.createElement('span'); s.className = 'wd'; s.textContent = p; frag.appendChild(s); toks.push(s);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) { if (n.classList.contains('pill')) toks.push(n); else walk(n); }
      });
    })(el);
    UK.onScroll(function (y, vh) {
      var r = el.getBoundingClientRect();
      var n = reduced ? toks.length : Math.round(clamp((vh * 0.86 - r.top) / (vh * 0.42 + r.height * 0.55), 0, 1) * toks.length);
      for (var i = 0; i < toks.length; i++) toks[i].classList.toggle('on', i < n);
    });
  });

  /* ---------- velocity marquee ---------- */
  each('[data-marq]', function (m) {
    var t = m.querySelector('.mq-track'); if (!t) return;
    t.innerHTML = t.innerHTML + t.innerHTML + t.innerHTML;
    var x = 0, dir = -1, unit = 0, base = +m.getAttribute('data-marq') || 0.07;
    var measure = function () { unit = t.scrollWidth / 3; };
    measure(); w.addEventListener('resize', measure); if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);
    if (reduced) return;
    UK.loop(function (dt, v) {
      if (v > 0.03) dir = -1; else if (v < -0.03) dir = 1;
      x += dir * (base + Math.min(Math.abs(v) * 0.35, 1.4)) * dt;
      if (unit) { if (x <= -unit) x += unit; if (x > 0) x -= unit; }
      t.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0)';
    });
  });

  /* ---------- cursor, magnetic, spotlight, tilt (mouse only) ---------- */
  function bindMag(el) {
    if (el._mag) return; el._mag = 1;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      el.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.28).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.38).toFixed(1) + 'px)';
    });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
  }
  function bindTilt(el) {
    if (el._tilt) return; el._tilt = 1;
    var m = +el.getAttribute('data-tilt') || 6;
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = 'perspective(1000px) rotateX(' + (-y * m).toFixed(2) + 'deg) rotateY(' + (x * m).toFixed(2) + 'deg)';
    });
    el.addEventListener('pointerleave', function () { el.style.transform = ''; });
  }
  UK.bind = function (root) {
    if (!fine || reduced) return;
    each('.mag', bindMag, root); each('[data-tilt]', bindTilt, root);
  };
  UK.bind();
  if (fine && !reduced) {
    d.addEventListener('pointermove', function (e) {
      var s = e.target.closest && e.target.closest('.spot'); if (!s) return;
      var r = s.getBoundingClientRect();
      s.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px'); s.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
    }, { passive: true });
  }
  if (fine && !reduced && !legacy) {
    var cur = d.createElement('div'), dot = d.createElement('div');
    cur.className = 'u-cur'; cur.innerHTML = '<i></i><b></b>'; dot.className = 'u-dot';
    body.appendChild(cur); body.appendChild(dot);
    var lab = cur.querySelector('b'), mx = -100, my = -100, cx = -100, cy = -100;
    d.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
      if (!cur.classList.contains('show')) { cx = mx; cy = my; cur.classList.add('show'); dot.classList.add('show'); }
    }, { passive: true });
    d.addEventListener('pointerover', function (e) {
      var t = e.target; if (!t.closest) return;
      var c = t.closest('[data-cursor],[data-yt]'), label = c ? (c.getAttribute('data-cursor') || 'Play') : '';
      if (label) { lab.textContent = label; cur.classList.add('lab'); cur.classList.remove('hov'); }
      else { cur.classList.remove('lab'); cur.classList.toggle('hov', !!t.closest('a,button,summary,label,select,[role=button],[data-hover]')); }
    });
    html.addEventListener('mouseleave', function () { cur.classList.remove('show'); dot.classList.remove('show'); });
    UK.loop(function () {
      cx += (mx - cx) * 0.2; cy += (my - cy) * 0.2;
      cur.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    });
  }

  /* ---------- film grain ---------- */
  if (!legacy) { var gr = d.createElement('div'); gr.className = 'u-grain'; gr.setAttribute('aria-hidden', 'true'); body.appendChild(gr); }

  /* ---------- auto-playing YouTube hosts: [data-auto="ID"] mounts while visible ----------
     Muted previews use YouTube's IFrame Player API, so they loop without a playlist (no
     prev/next arrows), drop captions, never reach the end screen, and stay hidden behind the
     thumbnail until YouTube's own title/controls overlay has faded. Plain embed as fallback. */
  var ORIGIN = encodeURIComponent(location.origin);
  UK.embed = function (id, bg) {
    return 'https://www.youtube-nocookie.com/embed/' + id + '?' +
      (bg ? 'autoplay=1&mute=1&controls=0&loop=1&playlist=' + id + '&disablekb=1&fs=0&cc_load_policy=0&enablejsapi=1&origin=' + ORIGIN : 'autoplay=1') +
      '&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3';
  };
  var yt = { s: 0, q: [] }; /* 0 idle, 1 loading, 2 ready, 3 unavailable */
  var ytFlush = function (state) { yt.s = state; var q = yt.q; yt.q = []; q.forEach(function (f) { f(); }); };
  function ytLoad(cb) {
    if (yt.s >= 2) return cb();
    yt.q.push(cb); if (yt.s === 1) return;
    yt.s = 1;
    var prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = function () { if (typeof prev === 'function') try { prev(); } catch (x) {} ytFlush(2); };
    var s = d.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
    s.onerror = function () { if (yt.s === 1) ytFlush(3); };
    d.head.appendChild(s);
    setTimeout(function () { if (yt.s === 1) ytFlush(3); }, 9000);
  }
  var REVEAL = 3000; /* YouTube fades its title bar and controls about this long after playback starts */
  function legacyMount(host, id) {
    var fr = d.createElement('iframe');
    fr.className = 'yt-bg yt-legacy'; fr.src = UK.embed(id, true);
    fr.allow = 'autoplay; encrypted-media; picture-in-picture'; fr.tabIndex = -1; fr.title = 'Video preview'; fr.setAttribute('aria-hidden', 'true');
    fr.addEventListener('load', function () {
      try { fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (x) {}
    });
    fr._t = setTimeout(function () { fr.classList.add('ready'); }, 4500);
    host.appendChild(fr); host._f = fr;
  }
  UK.mount = function (host, id) {
    id = id || host.getAttribute('data-auto'); if (!id || reduced) return;
    if (host._f && host._yid === id) return;
    UK.unmount(host);
    host._yid = id;
    var slot = d.createElement('div'); slot.className = 'yt-slot';
    host.appendChild(slot); host._f = slot;
    ytLoad(function () {
      if (host._f !== slot) return; /* unmounted or swapped while the API was loading */
      if (yt.s !== 2 || !w.YT || !w.YT.Player) { slot.remove(); host._f = null; legacyMount(host, id); return; }
      var shown = false, rt = 0, poll = 0, looping = false, p;
      var reveal = function () { shown = true; rt = 0; var f = host.querySelector('iframe'); if (f) f.classList.add('ready'); };
      /* on every loop YouTube may flash its Shorts overlay again, so fade to the thumbnail first,
         jump back to the start, and fade the video in again once that overlay is gone */
      var restart = function () {
        if (looping) return; looping = true;
        var f = host.querySelector('iframe'); if (f) f.classList.remove('ready');
        shown = false; clearTimeout(rt);
        rt = setTimeout(function () {
          try { p.seekTo(0, true); p.playVideo(); } catch (x) {}
          looping = false; rt = setTimeout(reveal, REVEAL);
        }, 450);
      };
      try {
        p = new w.YT.Player(slot, {
          host: 'https://www.youtube-nocookie.com', videoId: id, width: 360, height: 640,
          playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, modestbranding: 1, playsinline: 1, rel: 0, cc_load_policy: 0, origin: location.origin },
          events: {
            onReady: function (e) { try { e.target.mute(); e.target.playVideo(); } catch (x) {} },
            onStateChange: function (e) {
              if (e.data === 1) {
                try { e.target.unloadModule('captions'); e.target.unloadModule('cc'); } catch (x) {}
                if (!shown && !rt) rt = setTimeout(reveal, REVEAL);
              } else if (e.data === 0) restart();
            }
          }
        });
      } catch (x) { if (slot.parentNode) slot.remove(); host._f = null; legacyMount(host, id); return; }
      var f = host.querySelector('iframe');
      if (f) { f.classList.add('yt-bg'); f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.title = 'Video preview'; }
      host._p = p; host._f = f || slot;
      /* loop a moment before the end so YouTube's end screen never appears */
      poll = setInterval(function () { try { var du = p.getDuration(), t = p.getCurrentTime(); if (du > 2 && t > du - 1.2) restart(); } catch (x) {} }, 400);
      host._clean = function () { clearTimeout(rt); clearInterval(poll); };
    });
  };
  UK.unmount = function (host) {
    if (host._clean) { host._clean(); host._clean = null; }
    if (host._p) { try { host._p.destroy(); } catch (x) {} host._p = null; }
    if (host._f) { clearTimeout(host._f._t); if (host._f.parentNode) host._f.parentNode.removeChild(host._f); host._f = null; }
    host._yid = null;
  };
  var hostIO = io(function (es) { es.forEach(function (e) { if (e.isIntersecting) UK.mount(e.target); else UK.unmount(e.target); }); }, { rootMargin: '150px 60px' });
  UK.auto = function (root) { if (reduced) return; each('[data-auto]', function (hst) { if (hostIO) hostIO.observe(hst); else UK.mount(hst); }, root); };
  UK.unauto = function (hst) { if (hostIO) hostIO.unobserve(hst); UK.unmount(hst); };
  w.addEventListener('message', function (e) {
    if (typeof e.data !== 'string' || String(e.origin).indexOf('youtube') < 0) return;
    var m; try { m = JSON.parse(e.data); } catch (x) { return; }
    var st = m.event === 'onStateChange' ? m.info : (m.event === 'infoDelivery' && m.info ? m.info.playerState : null);
    if (st !== 1) return;
    var frs = d.querySelectorAll('iframe.yt-legacy:not(.ready)');
    for (var i = 0; i < frs.length; i++) if (frs[i].contentWindow === e.source) { frs[i].classList.add('ready'); clearTimeout(frs[i]._t); }
  });
  UK.auto();
  /* hover previews: any [data-prev="ID"] card with a .vhost inside plays muted on hover */
  if (fine && !reduced) {
    var pvT = null, pvEl = null;
    d.addEventListener('pointerover', function (e) {
      var c = e.target.closest ? e.target.closest('[data-prev]') : null;
      if (c === pvEl) return;
      clearTimeout(pvT);
      if (pvEl) { var old = pvEl.querySelector('.vhost'); if (old) UK.unmount(old); }
      pvEl = c; if (!c) return;
      pvT = setTimeout(function () { var hh = c.querySelector('.vhost'); if (hh) UK.mount(hh, c.getAttribute('data-prev')); }, 260);
    });
  }

  /* ---------- lightbox with next / previous ---------- */
  var lb = d.createElement('div');
  lb.className = 'u-lb single'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Video player');
  lb.innerHTML = '<button class="u-lb-x" type="button" aria-label="Close">&#10005;</button>' +
    '<button class="u-lb-p" type="button" aria-label="Previous video">&larr;</button><button class="u-lb-n" type="button" aria-label="Next video">&rarr;</button>' +
    '<div class="u-lb-box"></div><div class="u-lb-bar"><span class="u-lb-c"></span><b class="u-lb-t"></b></div>';
  body.appendChild(lb);
  var box = lb.querySelector('.u-lb-box'), lbT = lb.querySelector('.u-lb-t'), lbC = lb.querySelector('.u-lb-c'), list = [], li = 0, lastFocus = null;
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function show(i) {
    li = (i + list.length) % list.length; var it = list[li];
    var ttl = (it.t || 'Video').replace(/"/g, '');
    if (it.li) { /* a LinkedIn post (urn:li:...) plays in LinkedIn's own compact player */
      box.className = 'u-lb-box li';
      box.innerHTML = '<iframe src="https://www.linkedin.com/embed/feed/update/' + it.li + '?compact=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="' + ttl + '"></iframe>';
    } else {
      box.className = 'u-lb-box' + (it.v ? ' v' : '');
      box.innerHTML = '<iframe src="' + UK.embed(it.id) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="' + ttl + '"></iframe>';
    }
    lbT.textContent = it.t || ''; lbC.textContent = pad(li + 1) + ' / ' + pad(list.length);
  }
  UK.play = function (items, i) {
    var was = lb.classList.contains('open');
    list = items; lb.classList.toggle('single', items.length < 2);
    if (!was) lastFocus = d.activeElement;
    show(i || 0);
    lb.classList.add('open'); body.classList.add('lb-open');
    if (!was) { UK.lock(true); d.dispatchEvent(new CustomEvent('uk:lightbox', { detail: { open: true } })); }
    if (cur) cur.classList.add('hide');
    try { lb.querySelector('.u-lb-x').focus({ preventScroll: true }); } catch (x) {}
  };
  function closeLb() {
    if (!lb.classList.contains('open')) return;
    lb.classList.remove('open'); body.classList.remove('lb-open'); UK.lock(false);
    d.dispatchEvent(new CustomEvent('uk:lightbox', { detail: { open: false } }));
    if (cur) cur.classList.remove('hide');
    setTimeout(function () { if (!lb.classList.contains('open')) box.innerHTML = ''; }, 460);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (x) {}
  }
  w.ukPlay = function (id, v) { UK.play([{ id: id, v: !!v }], 0); };
  d.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-yt]'); if (!t || e.defaultPrevented) return;
    e.preventDefault();
    var g = t.closest('[data-group]'), els = g ? g.querySelectorAll('[data-yt]') : [t], items = [], seen = {}, idx = 0;
    Array.prototype.forEach.call(els, function (el) {
      if (el !== t && !el.getClientRects().length) return;
      var id = el.getAttribute('data-yt');
      if (seen[id] === undefined) {
        seen[id] = items.length;
        items.push({ id: id, v: el.getAttribute('data-v') === '1', t: el.getAttribute('data-title') || '' });
      }
      if (el === t) idx = seen[id];
    });
    UK.play(items, idx);
  });
  lb.addEventListener('click', function (e) {
    if (e.target === lb || e.target.closest('.u-lb-x')) closeLb();
    else if (e.target.closest('.u-lb-p')) show(li - 1);
    else if (e.target.closest('.u-lb-n')) show(li + 1);
  });
  d.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') closeLb();
    else if (e.key === 'ArrowLeft' && list.length > 1) show(li - 1);
    else if (e.key === 'ArrowRight' && list.length > 1) show(li + 1);
  });

  /* ---------- preloader (home, once per session) then intro ---------- */
  var readyFns = [], isReady = false;
  UK.whenReady = function (fn) { if (isReady) fn(); else readyFns.push(fn); };
  function ready() {
    if (isReady) return; isReady = true;
    html.classList.add('ready');
    loadQ.forEach(function (el, k) { setTimeout(function () { el.classList.add('in'); }, 90 * k); });
    readyFns.forEach(function (fn) { fn(); });
  }
  var pre = d.getElementById('uPre');
  if (pre && !reduced && !html.classList.contains('seen')) {
    try { sessionStorage.setItem('uk-seen', '1'); } catch (x) {}
    UK.lock(true);
    var pn = pre.querySelector('[data-n]'), pb = pre.querySelector('[data-bar]'), t0 = 0, dur = 2000;
    requestAnimationFrame(function step(t) {
      if (!t0) t0 = t; /* start counting at the first painted frame, not at script time */
      var p = clamp((t - t0) / dur, 0, 1), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      if (pn) pn.textContent = Math.round(e * 100);
      if (pb) pb.style.transform = 'scaleX(' + e.toFixed(3) + ')';
      if (p < 1) { requestAnimationFrame(step); return; }
      pre.classList.add('done');
      setTimeout(function () { UK.lock(false); ready(); }, 420);
      setTimeout(function () { pre.remove(); }, 1600);
    });
  } else {
    if (pre) pre.remove();
    setTimeout(ready, 30);
  }
})();
