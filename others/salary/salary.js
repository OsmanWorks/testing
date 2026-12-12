(function () {
  'use strict';
  var $ = O.$, CFG = null, S = { type: 'salaried', mode: 'g2n', per: 'm' }, last = null;
  var rs = function (n) { return 'Rs ' + O.fmt(Math.round(n)); };
  var num = function (id) { var v = parseFloat(String($('#' + id).value).replace(/[^\d.]/g, '')); return isFinite(v) ? v : 0; };
  var pct = function (x, dp) { return (x * 100).toFixed(dp == null ? 1 : dp) + '%'; };

  fetch('tax-config.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { CFG = j; init(); }).catch(function () { $('#loadErr').hidden = false; });

  function slabsFor() {
    var set = CFG[S.type], sl = set.slabs.map(function (s) { return Object.assign({}, s); });
    if (S.type === 'nonSalaried' && $('#pro').checked) sl[sl.length - 1].rate = set.professionalFirmTopRate || sl[sl.length - 1].rate;
    return sl;
  }
  function taxOn(income) {
    var sl = slabsFor(), sc = CFG[S.type].surcharge, rows = [], tax = 0, marg = 0;
    sl.forEach(function (s) {
      var hi = s.to == null ? Infinity : s.to, part = Math.max(0, Math.min(income, hi) - s.from), t = part * s.rate;
      rows.push({ from: s.from, to: s.to, rate: s.rate, part: part, tax: t, hit: income > s.from && income <= hi });
      tax += t; if (income > s.from && income <= hi) marg = s.rate;
    });
    if (income <= 0) marg = sl[0].rate;
    var sur = sc.enabled && income > sc.threshold ? tax * sc.rate : 0;
    return { tax: tax, sur: sur, total: tax + sur, rows: rows, marg: marg };
  }
  function inputs() {
    var k = S.per === 'm' ? 12 : 1;
    return { allow: num('allow') * k, bonus: num('bonus'), pf: num('pf') / 100, eobi: num('eobi') * k, other: num('other') * k, ded: num('dedct'), k: k };
  }
  function run(baseAnnual, o) {
    var gross = baseAnnual + o.allow + o.bonus, taxable = Math.max(0, gross - o.ded), t = taxOn(taxable);
    var pf = baseAnnual * o.pf, net = gross - t.total - pf - o.eobi - o.other;
    return { base: baseAnnual, gross: gross, taxable: taxable, t: t, pf: pf, eobi: o.eobi, other: o.other, net: net };
  }
  function solveBase(targetNetAnnual, o) {
    var lo = 0, hi = 1e10;
    if (run(0, o).net >= targetNetAnnual) return 0;
    for (var i = 0; i < 80; i++) { var m = (lo + hi) / 2; run(m, o).net < targetNetAnnual ? lo = m : hi = m; }
    return (lo + hi) / 2;
  }

  function compute() {
    if (!CFG) return;
    var o = inputs(), amt = num('amt'), base;
    if (S.mode === 'g2n') base = amt * o.k; else base = solveBase(amt * o.k, o);
    var r = run(base, o); last = { r: r, o: o, type: S.type };
    render(r, o);
  }
  function render(r, o) {
    var mo = function (x) { return x / 12; };
    $('#takeM').textContent = rs(mo(r.net)); $('#takeY').textContent = rs(r.net) + ' per year after tax and deductions';
    $('#taxM').textContent = rs(mo(r.t.total)); $('#taxY').textContent = rs(r.t.total);
    $('#eff').textContent = r.gross > 0 ? pct(r.t.total / r.gross, 2) : '0%'; $('#marg').textContent = pct(r.t.marg, 0);
    var ded = r.pf + r.eobi + r.other, G = Math.max(r.gross, 1);
    var segs = [['Take-home', r.net, '#3ddc97'], ['Income tax', r.t.total, '#ff4a1c'], ['Other deductions', ded, '#ffc247']];
    $('#stack').innerHTML = segs.map(function (s) { return '<i style="width:' + Math.max(0, s[1] / G * 100).toFixed(2) + '%;background:' + s[2] + '"></i>'; }).join('');
    $('#leg').innerHTML = segs.map(function (s) { return '<span style="--c:' + s[2] + '">' + s[0] + ' ' + pct(Math.max(0, s[1]) / G, 0) + '</span>'; }).join('');
    $('#solved').innerHTML = S.mode === 'n2g' ? 'To take home this amount you need a gross salary of <b style="color:var(--pa)">' + rs(mo(r.base)) + '/month</b> (' + rs(r.base) + '/year).' : 'Gross income: <b>' + rs(mo(r.gross)) + '/month</b> (' + rs(r.gross) + '/year).';
    $('#slabBody').innerHTML = r.t.rows.map(function (x) {
      return '<tr class="' + (x.hit ? 'hit' : '') + '"><td>' + (x.to == null ? 'Above ' + O.fmt(x.from) : O.fmt(x.from + (x.from ? 1 : 0)) + ' - ' + O.fmt(x.to)) + '</td><td class="r">' + pct(x.rate, 0) + '</td><td class="r">' + O.fmt(x.part) + '</td><td class="r">' + O.fmt(x.tax) + '</td></tr>';
    }).join('');
    var sc = CFG[S.type].surcharge;
    $('#slabFoot').innerHTML = (r.t.sur ? '<tr><td colspan="3">Surcharge (' + pct(sc.rate, 0) + ' of tax, income above ' + O.fmt(sc.threshold) + ')</td><td class="r">' + O.fmt(r.t.sur) + '</td></tr>' : '') + '<tr><td colspan="3">Total yearly income tax on taxable income of ' + O.fmt(r.taxable) + '</td><td class="r">' + O.fmt(r.t.total) + '</td></tr>';
    drawCurve(r); raise(r, o);
  }
  function drawCurve(r) {
    var c = $('#curve'), b = c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2); c.width = Math.round(b.width * dpr); c.height = Math.round(b.width * 300 / 640 * dpr);
    var g = c.getContext('2d'), W = c.width, H = c.height, P = 36 * dpr, maxI = Math.max(10e6, r.taxable * 1.25);
    var save = last, pts = [], i; for (i = 0; i <= 120; i++) { var inc = maxI * i / 120, t = taxOn(inc); pts.push([inc, inc ? t.total / inc : 0]); }
    var X = function (v) { return P + (W - P - 10 * dpr) * v / maxI; }, Y = function (v) { return H - 24 * dpr - (H - 40 * dpr) * v / 0.5; };
    g.font = 10 * dpr + 'px Archivo,sans-serif'; g.strokeStyle = 'rgba(243,240,233,.08)'; g.fillStyle = 'rgba(243,240,233,.5)';
    for (i = 0; i <= 5; i++) { var yy = Y(i * 0.1); g.beginPath(); g.moveTo(P, yy); g.lineTo(W, yy); g.stroke(); g.fillText(i * 10 + '%', 2, yy - 3); }
    for (i = 0; i <= 4; i++) g.fillText((maxI * i / 4 / 1e6).toFixed(1) + 'M', X(maxI * i / 4) - 10 * dpr, H - 6 * dpr);
    g.beginPath(); pts.forEach(function (p, j) { j ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1])); }); g.strokeStyle = '#3ddc97'; g.lineWidth = 2.5 * dpr; g.stroke();
    var e = r.taxable ? r.t.total / r.taxable : 0; g.beginPath(); g.arc(X(r.taxable), Y(e), 6 * dpr, 0, 7); g.fillStyle = '#ff4a1c'; g.fill(); g.strokeStyle = '#0A0A0B'; g.lineWidth = 2 * dpr; g.stroke();
  }
  function raise(r, o) {
    var newG = num('newG'), p = num('raise'), nb;
    if (newG > 0) nb = newG * 12; else nb = r.base * (1 + p / 100);
    var r2 = run(nb, o), dG = r2.gross - r.gross, dT = r2.t.total - r.t.total, dN = r2.net - r.net;
    var row = function (a, b) { return '<div class="row"><span>' + a + '</span><b>' + b + '</b></div>'; };
    $('#raiseOut').innerHTML = row('Gross / month', rs(r.gross / 12) + ' &rarr; ' + rs(r2.gross / 12)) + row('Extra tax / month', '+' + rs(dT / 12)) + row('Take-home / month', rs(r.net / 12) + ' &rarr; ' + rs(r2.net / 12)) + row('Extra take-home / month', '<span style="color:var(--pa)">+' + rs(dN / 12) + '</span>') +
      '<p style="margin-top:6px;color:var(--mute)">' + (dG > 0 ? 'Of every Rs 100 raise you keep about <b>Rs ' + (dN / dG * 100).toFixed(0) + '</b>.' : 'Enter a raise above zero.') + '</p>';
  }

  function summary() {
    var r = last.r, c = CFG;
    return 'Pakistan salary calculation (tax year ' + c.taxYear + ', FY ' + c.financialYear + ')\n' + (S.type === 'salaried' ? 'Salaried' : 'Business/AOP') + ' | Gross ' + rs(r.gross / 12) + '/month | Tax ' + rs(r.t.total / 12) + '/month | Take-home ' + rs(r.net / 12) + '/month | Effective rate ' + pct(r.gross ? r.t.total / r.gross : 0, 2) + '\nEstimate only, not tax advice.';
  }
  function pdf() {
    var r = last.r, c = CFG, K = [10, 10, 11], W = [243, 240, 233], G = [110, 110, 115], A = [255, 74, 28], ops = [], y;
    ops.push({ t: 'rect', x: 0, y: 0, w: 595, h: 100, fill: K }, { t: 'text', x: 40, y: 50, s: 'Salary & Income Tax Statement', size: 22, bold: 1, color: W }, { t: 'text', x: 40, y: 74, s: 'Tax year ' + c.taxYear + ' (FY ' + c.financialYear + ') | ' + (S.type === 'salaried' ? 'Salaried individual' : 'Business individual / AOP') + ' | Generated ' + new Date().toLocaleDateString(), size: 9.5, color: [190, 190, 190] }, { t: 'rect', x: 40, y: 88, w: 40, h: 4, fill: A });
    var line = function (a, b, bold, mo) { ops.push({ t: 'text', x: 40, y: y, s: a, size: 10.5, bold: bold, color: K }, { t: 'text', x: 410, y: y, s: b, size: 10.5, bold: bold, color: K, align: 'r' }, { t: 'text', x: 555, y: y, s: mo || '', size: 10.5, bold: bold, color: K, align: 'r' }); y += 17; };
    y = 130; ops.push({ t: 'text', x: 40, y: y, s: 'EARNINGS', size: 9, bold: 1, color: A }, { t: 'text', x: 410, y: y, s: 'PER YEAR', size: 8, bold: 1, color: G, align: 'r' }, { t: 'text', x: 555, y: y, s: 'PER MONTH', size: 8, bold: 1, color: G, align: 'r' }); y += 18;
    var m = function (x) { return O.fmt(x / 12); }, yv = function (x) { return O.fmt(x); };
    line('Basic / base salary', yv(r.base), 0, m(r.base)); if (last.o.allow) line('Taxable allowances', yv(last.o.allow), 0, m(last.o.allow)); if (last.o.bonus) line('Bonus', yv(last.o.bonus), 0, m(last.o.bonus));
    line('Gross income', yv(r.gross), 1, m(r.gross)); y += 8;
    ops.push({ t: 'text', x: 40, y: y, s: 'DEDUCTIONS', size: 9, bold: 1, color: A }); y += 18;
    line('Income tax' + (r.t.sur ? ' (incl. surcharge)' : ''), yv(r.t.total), 0, m(r.t.total)); if (r.pf) line('Provident fund', yv(r.pf), 0, m(r.pf)); if (r.eobi) line('EOBI (employee)', yv(r.eobi), 0, m(r.eobi)); if (r.other) line('Other deductions', yv(r.other), 0, m(r.other));
    ops.push({ t: 'line', x1: 40, y1: y - 6, x2: 555, y2: y - 6, color: [200, 200, 200] }); y += 6;
    ops.push({ t: 'rect', x: 40, y: y - 14, w: 515, h: 34, fill: [61, 220, 151] }); ops.push({ t: 'text', x: 52, y: y + 8, s: 'NET TAKE-HOME', size: 12, bold: 1, color: K }, { t: 'text', x: 410, y: y + 8, s: yv(r.net), size: 12, bold: 1, color: K, align: 'r' }, { t: 'text', x: 548, y: y + 8, s: m(r.net), size: 12, bold: 1, color: K, align: 'r' }); y += 50;
    ops.push({ t: 'text', x: 40, y: y, s: 'TAX COMPUTATION (taxable income ' + O.fmt(r.taxable) + ')', size: 9, bold: 1, color: A }); y += 18;
    ops.push({ t: 'text', x: 40, y: y, s: 'Slab', size: 8, bold: 1, color: G }, { t: 'text', x: 330, y: y, s: 'Rate', size: 8, bold: 1, color: G, align: 'r' }, { t: 'text', x: 440, y: y, s: 'Income in slab', size: 8, bold: 1, color: G, align: 'r' }, { t: 'text', x: 555, y: y, s: 'Tax', size: 8, bold: 1, color: G, align: 'r' }); y += 15;
    r.t.rows.forEach(function (x) { ops.push({ t: 'text', x: 40, y: y, s: x.to == null ? 'Above ' + O.fmt(x.from) : O.fmt(x.from) + ' - ' + O.fmt(x.to), size: 9.5, color: x.part ? K : G }, { t: 'text', x: 330, y: y, s: pct(x.rate, 0), size: 9.5, color: x.part ? K : G, align: 'r' }, { t: 'text', x: 440, y: y, s: O.fmt(x.part), size: 9.5, color: x.part ? K : G, align: 'r' }, { t: 'text', x: 555, y: y, s: O.fmt(x.tax), size: 9.5, color: x.part ? K : G, align: 'r' }); y += 15; });
    if (r.t.sur) { ops.push({ t: 'text', x: 40, y: y, s: 'Surcharge', size: 9.5, color: K }, { t: 'text', x: 555, y: y, s: O.fmt(r.t.sur), size: 9.5, color: K, align: 'r' }); y += 15; }
    ops.push({ t: 'text', x: 40, y: y + 6, s: 'Effective rate ' + pct(r.gross ? r.t.total / r.gross : 0, 2) + '  |  Marginal rate ' + pct(r.t.marg, 0), size: 9.5, bold: 1, color: K });
    ops.push({ t: 'line', x1: 40, y1: 770, x2: 555, y2: 770, color: [200, 200, 200] });
    ['Estimate for information only. Not tax advice and not an official payslip. Verify with FBR / a registered tax advisor.', 'Slabs: ' + c.sources.slice(0, 3).map(function (s) { return s.title; }).join('; ').slice(0, 150), 'Config last updated ' + c.lastUpdated + '. Generated by Usman Khan Portfolio > Others > Salary Calculator.'].forEach(function (t, i) { ops.push({ t: 'text', x: 40, y: 786 + i * 12, s: t, size: 7.5, color: G }); });
    O.pdf([ops], 'salary-statement-' + c.taxYear + '.pdf');
  }

  function bindTabs(id, key, after) {
    var box = $(id); box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; O.$$('button', box).forEach(function (x) { x.setAttribute('aria-selected', x === b); }); S[key] = b.dataset.v; after(); compute(); });
  }
  function labels() {
    var m = S.per === 'm', unit = m ? 'Monthly' : 'Yearly', ln = S.type === 'salaried' ? 'salary' : 'income';
    $('#amtLbl').textContent = S.mode === 'g2n' ? unit + ' gross ' + ln + ' (Rs)' : 'Desired ' + unit.toLowerCase() + ' take-home (Rs)';
    $('#amtHint').textContent = S.mode === 'g2n' ? '' : 'We work backwards to find the gross salary that gives this take-home.';
    $('#alLbl').textContent = 'Taxable allowances / ' + (m ? 'month' : 'year'); $('#eoLbl').textContent = 'EOBI (employee) / ' + (m ? 'month' : 'year'); $('#odLbl').textContent = 'Other deductions / ' + (m ? 'month' : 'year');
    $('#proRow').hidden = S.type !== 'nonSalaried';
  }
  function init() {
    $('#tyLbl').textContent = CFG.taxYear; $('#upd').textContent = new Date(CFG.lastUpdated).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    $('#eobi').value = O.fmt(CFG.eobi.employeeMonthlyDefault);
    $('#srcList').innerHTML = CFG.sources.map(function (s) { return '<li><a href="' + O.esc(s.url) + '" target="_blank" rel="noopener">' + O.esc(s.title) + '</a></li>'; }).join('');
    $('#disc').innerHTML = '<b>Disclaimer.</b> This is an estimate for tax year ' + CFG.taxYear + ' (FY ' + CFG.financialYear + ', from ' + CFG.effectiveFrom + '), not tax advice. Slabs were checked against FBR-notified rates as reported by Pkrevenue and PwC; the official Finance Act text should be treated as final. Real payroll may differ because of exemptions, tax credits, pension rules, withholding timing and employer-specific allowances. <b>Not verified:</b> the non-salaried surcharge threshold/rate (' + O.esc(CFG.nonSalaried.surcharge.note.split('.')[0]) + '), and the EOBI amount for 2026-27. Provident fund tax treatment is not modelled.';
    bindTabs('#typeTabs', 'type', labels); bindTabs('#modeTabs', 'mode', labels); bindTabs('#perTabs', 'per', function () { var k = S.per === 'm' ? 1 / 12 : 12; ['amt', 'allow', 'eobi', 'other'].forEach(function (id) { var v = num(id); $('#' + id).value = O.fmt(Math.round(v * k)); }); labels(); });
    $('#f').addEventListener('input', compute); $('#f').addEventListener('submit', function (e) { e.preventDefault(); });
    ['amt', 'allow', 'bonus', 'eobi', 'other', 'dedct', 'newG'].forEach(function (id) { var e = $('#' + id); e.addEventListener('blur', function () { if (e.value !== '') e.value = O.fmt(num(id)); }); });
    $('#raise').addEventListener('input', compute); $('#newG').addEventListener('input', compute);
    $('#pdf').addEventListener('click', pdf); $('#print').addEventListener('click', function () { window.print(); });
    $('#cp').addEventListener('click', function () { O.copy(summary(), 'Summary copied!'); });
    window.addEventListener('resize', O.debounce(function () { if (last) drawCurve(last.r); }, 150));
    labels(); compute();
  }
})();
