/* Package pages: one template, three data sets. */
(function () {
  'use strict';
  var WA = '923072969303';
  var DATA = {
    video: {
      title: 'Video<br>Editing', kicker: 'Video editing', sub: 'Reels and YouTube. Edited, colour graded, delivered fast.',
      notes: [['Starting prices', 'Final cost depends on footage length.'], ['You bring footage', 'Cutting, colour and sound are on me.'], ['50% to start', 'Balance on final delivery.'], ['Rush available', '24 to 48 hours for a small extra fee.'], ['Flexible revisions', 'Need more? We agree a fair rate.']],
      plans: [
        { name: 'Starter', tag: 'Simple cuts for creators just starting', n: 10,
          f: { Editing: { 'Cuts & trim': 1, '1 transition style': 1, 'Royalty-free music': 1, 'Text overlay / caption': 1, 'Colour correction': 0, 'Dynamic transitions': 0 }, Visuals: { 'Motion graphics': 0, VFX: 0, 'Intro / outro': 0 }, Extras: { 'Source files': 0, 'Priority support': 0 } } },
        { name: 'Growth', tag: 'Polished reels for regular posters', n: 10,
          f: { Editing: { 'Cuts & trim': 1, '1 transition style': 1, 'Royalty-free music': 1, 'Text overlay / caption': 1, 'Colour correction': 1, 'Dynamic transitions': 1 }, Visuals: { 'Motion graphics': 0, VFX: 0, 'Intro / outro': 0 }, Extras: { 'Source files': 0, 'Priority support': 0 } } },
        { name: 'Pro', tag: 'Cinematic, branded content', popular: 1, n: 10,
          f: { Editing: { 'Cuts & trim': 1, '1 transition style': 1, 'Royalty-free music': 1, 'Text overlay / caption': 1, 'Colour correction': 1, 'Dynamic transitions': 1 }, Visuals: { 'Motion graphics': 1, VFX: 'Basic', 'Intro / outro': 'Template' }, Extras: { 'Source files': 0, 'Priority support': 0 } } },
        { name: 'Agency', tag: 'Full production, priority support', n: 10,
          f: { Editing: { 'Cuts & trim': 1, '1 transition style': 1, 'Royalty-free music': 1, 'Text overlay / caption': 1, 'Colour correction': 1, 'Dynamic transitions': 1 }, Visuals: { 'Motion graphics': 1, VFX: 'Advanced', 'Intro / outro': 'Custom' }, Extras: { 'Source files': 1, 'Priority support': 1 } } }
      ]
    },
    social: {
      title: 'Social<br>Media', kicker: 'Social media', sub: 'Content, captions and posting. Handled every month.',
      steps: ['Onboarding call', 'Content calendar', 'Create & schedule', 'Post & report'],
      notes: [['Billed monthly', 'In PKR, no hidden charges.'], ['Share access', 'Account access and brand assets.'], ['50% to onboard', 'Balance mid-month.'], ['Ad spend separate', 'Boosting is billed apart.'], ['1-month minimum', 'So content can build momentum.']],
      plans: [
        { name: 'Essentials', tag: 'A steady presence for new businesses', line: '12 posts/mo · 1 platform',
          f: { Content: { 'Graphic design posts': '8 / mo', 'Reels / short videos': '4 / mo', 'Hashtag research': 1, 'Caption copywriting': 1 }, Planning: { 'Monthly content calendar': 1, 'Calendar review call': 0, 'Competitor research': 0 }, Management: { 'Scheduling & posting': 1, 'Comment / DM replies': 0, 'Performance report': 0 } } },
        { name: 'Growth', tag: 'More content and light community care', line: '20 posts/mo · 2 platforms',
          f: { Content: { 'Graphic design posts': '14 / mo', 'Reels / short videos': '6 / mo', 'Hashtag research': 1, 'Caption copywriting': 1 }, Planning: { 'Monthly content calendar': 1, 'Calendar review call': 1, 'Competitor research': 0 }, Management: { 'Scheduling & posting': 1, 'Comment / DM replies': 'Basic', 'Performance report': 'Monthly' } } },
        { name: 'Premium', tag: 'Full content and community, 3 platforms', popular: 1, line: '30 posts/mo · 3 platforms',
          f: { Content: { 'Graphic design posts': '20 / mo', 'Reels / short videos': '10 / mo', 'Hashtag research': 1, 'Caption copywriting': 1 }, Planning: { 'Monthly content calendar': 1, 'Calendar review call': 1, 'Competitor research': 1 }, Management: { 'Scheduling & posting': 1, 'Comment / DM replies': 'Full', 'Performance report': 'Monthly' } } },
        { name: 'Agency', tag: 'A full team running every platform', line: '40+ posts/mo · Unlimited',
          f: { Content: { 'Graphic design posts': 'Custom', 'Reels / short videos': 'Custom', 'Hashtag research': 1, 'Caption copywriting': 1 }, Planning: { 'Monthly content calendar': 1, 'Calendar review call': 'Weekly', 'Competitor research': 1 }, Management: { 'Scheduling & posting': 1, 'Comment / DM replies': 'Full', 'Performance report': 'Bi-weekly' } } }
      ]
    },
    graphic: {
      title: 'Graphic<br>Design', kicker: 'Graphic design', sub: 'Posts, carousels and branding. Clean and on-brand.',
      notes: [['Billed monthly', 'In PKR, no hidden charges.'], ['Share your brand', 'Logo, fonts and colours if you have them.'], ['50% to start', 'Balance mid-month.'], ['Print quoted apart', 'Packaging and print priced per project.'], ['Flexible revisions', 'Need more? We agree a fair rate.']],
      plans: [
        { name: 'Starter', tag: 'Clean posts, a few times a week', line: '8 designs/mo · 1 revision each',
          f: { 'Design types': { 'Social media posts': 1, 'Story templates': 0, 'Carousel posts': 0, 'Custom illustration': 0 }, Branding: { 'Follows brand colours/fonts': 1, 'Brand kit / guideline': 0, 'Print / packaging': 0 }, Delivery: { 'Source files (AI / PSD)': 0, 'Turnaround': '3–4 days' } } },
        { name: 'Growth', tag: 'More formats for a growing account', line: '15 designs/mo · 2 revisions each',
          f: { 'Design types': { 'Social media posts': 1, 'Story templates': 1, 'Carousel posts': 1, 'Custom illustration': 0 }, Branding: { 'Follows brand colours/fonts': 1, 'Brand kit / guideline': 0, 'Print / packaging': 0 }, Delivery: { 'Source files (AI / PSD)': 0, 'Turnaround': '2–3 days' } } },
        { name: 'Premium', tag: 'Full coverage with source files', popular: 1, line: '25 designs/mo · Unlimited revisions',
          f: { 'Design types': { 'Social media posts': 1, 'Story templates': 1, 'Carousel posts': 1, 'Custom illustration': 'Basic' }, Branding: { 'Follows brand colours/fonts': 1, 'Brand kit / guideline': 1, 'Print / packaging': 0 }, Delivery: { 'Source files (AI / PSD)': 1, 'Turnaround': '1–2 days' } } },
        { name: 'Agency', tag: 'A dedicated designer, print included', line: '40+ designs/mo · Unlimited revisions',
          f: { 'Design types': { 'Social media posts': 1, 'Story templates': 1, 'Carousel posts': 1, 'Custom illustration': 1 }, Branding: { 'Follows brand colours/fonts': 1, 'Brand kit / guideline': 1, 'Print / packaging': 1 }, Delivery: { 'Source files (AI / PSD)': 1, 'Turnaround': 'Same–1 day' } } }
      ]
    }
  };

  var d = DATA[window.PK]; if (!d) return;
  var val = function (v) { return v === 1 ? '<i class="fas fa-check ok"></i>' : v === 0 ? '<i class="fas fa-minus no"></i>' : '<span>' + v + '</span>'; };

  function plan(p, i) {
    var line = p.n != null ? '<b>' + p.n + ' videos/mo</b>' : p.line;
    var feats = Object.keys(p.f).map(function (g) {
      return '<div class="fg"><h4>' + g + '</h4>' + Object.keys(p.f[g]).map(function (k) {
        var v = p.f[g][k];
        return '<div class="fr' + (v === 0 ? ' off' : '') + '"><span>' + k + '</span>' + val(v) + '</div>';
      }).join('') + '</div>';
    }).join('');
    var msg = encodeURIComponent('Hi Usman, I am interested in the ' + p.name + ' plan (' + d.kicker + '). Can we discuss?');
    return '<article class="plan spot rv d' + (i % 4) + (p.popular ? ' pop' : '') + '">' +
      (p.popular ? '<span class="badge">Most popular</span>' : '') +
      '<div class="pn">0' + (i + 1) + '</div><h3 class="h3">' + p.name + '</h3><p class="tag">' + p.tag + '</p>' +
      '<p class="pl">' + line + '</p>' +
      '<a class="u-btn ' + (p.popular ? 'fill' : 'ink') + '" href="https://wa.me/' + WA + '?text=' + msg + '" target="_blank" rel="noopener">Choose ' + p.name + ' <i class="fas fa-arrow-right"></i></a>' +
      '<details class="inc"><summary>What\'s included</summary>' + feats + '</details></article>';
  }

  var steps = d.steps ? '<div class="pstep rv">' + d.steps.map(function (s, i) { return '<div><b>0' + (i + 1) + '</b><span>' + s + '</span></div>'; }).join('') + '</div>' : '';
  var notes = d.notes.map(function (n, i) { return '<div class="rv d' + (i % 4) + '"><b>' + n[0] + '</b><span>' + n[1] + '</span></div>'; }).join('');
  var parts = d.title.split('<br>');

  document.getElementById('pk').innerHTML =
    '<section class="ph" data-theme="dark"><div class="ph-glow" aria-hidden="true"></div><div class="w">' +
    '<div class="ph-top"><a class="back" href="packages.html"><i class="fas fa-arrow-left"></i> All packages</a><span class="hero-meta">' + d.kicker + '</span></div>' +
    '<h1 class="ph-title" data-split="load">' + parts[0] + ' <em class="it">' + (parts[1] || '').toLowerCase() + '</em></h1>' +
    '<div class="ph-foot"><p class="ph-lead rv">' + d.sub + '</p></div></div></section>' +
    '<section data-theme="dark"><div class="w" style="padding-bottom:clamp(70px,9vw,120px)">' + steps +
    '<div class="plans">' + d.plans.map(plan).join('') + '</div></div></section>' +
    '<section class="sec" data-theme="light"><div class="w"><div class="sec-head"><div><span class="lab">Good to know</span><h2 class="h2">The <em class="it">details</em></h2></div></div>' +
    '<div class="notes5">' + notes + '</div></div></section>';

  // Floating back button (always reachable on long pages)
  var fb = document.createElement('a');
  fb.className = 'float-back'; fb.href = 'packages.html'; fb.setAttribute('aria-label', 'Back to all packages');
  fb.innerHTML = '<i class="fas fa-arrow-left"></i><span>All packages</span>';
  document.body.appendChild(fb);
  var onS = function () { fb.classList.toggle('show', window.scrollY > 300); };
  window.addEventListener('scroll', onS, { passive: true }); onS();

  // Open feature lists by default on wide screens
  if (window.innerWidth > 1000) document.querySelectorAll('.inc').forEach(function (e) { e.open = true; });
})();
    
