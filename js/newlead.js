/* Accel Biz: a new customer who arrives WITHOUT a lead link.
   The 12 sample applicants arrive through a personal link that already carries their lead record.
   Someone who just finds the app has no record, so the phone first asks a few questions
   (name, mobile, business, type, staff, city, current spend), builds the lead from the answers,
   and starts the normal journey. Their documents are their own uploads: there are no sample
   images for them, so every document tile starts empty and each upload is read with the same
   on-device pipeline.
   Privacy: only what the advice step needs is asked (the privacy note lists name and mobile before
   consent). The mobile number stays in this browser tab, is shown masked, and is never logged or
   sent to the AI. No ID numbers are asked here.
   Open it with "+ New customer" in the applicant list, or index.html?new=1. Loaded last. */
(function () {
  'use strict';
  var TYPES = [   /* the advisor's five business types, with a type label the rules engine understands */
    ['Clinic / health', 'Clinic', 'Professional offices'],
    ['CA / law / consulting', 'CA / legal office', 'Professional offices'],
    ['Realty / insurance / travel', 'Real estate / insurance / travel', 'Professional offices'],
    ['Shop / retail', 'Shop', 'Micro retail & services'],
    ['Factory / workshop', 'Factory / workshop', 'Small manufacturers']
  ];
  var TIER1 = /^(mumbai|delhi|new delhi|bengaluru|bangalore|chennai|kolkata|hyderabad|pune|ahmedabad)$/i;
  var n = 0, form = {}, err = '';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- the form, drawn on the phone ---------- */
  function field(id, label, type, ph, extra) {
    return '<label style="display:block;font-size:12.5px;font-weight:bold;margin:9px 0 3px">' + label + '</label>' +
      '<input id="nl-' + id + '" type="' + type + '" value="' + esc(form[id] || '') + '" placeholder="' + esc(ph) + '" ' + (extra || '') +
      ' oninput="nlSet(\'' + id + '\',this.value)" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--ln);border-radius:10px;font-size:14px">';
  }
  function drawForm() {
    $('top').innerHTML = '<div class="r"><span><b style="color:var(--red)">accel</b> Biz</span><span>' + x('nlh') + '</span></div><div id="bar"><i style="width:0%"></i></div>';
    /* all text goes through x(), so the form follows the language picked at its top (js/lang/form.js) */
    $('body').innerHTML =
      '<div class="chips" style="margin:0 0 6px">' + LANGS.map(function (l) {
        return '<span class="chip" style="padding:4px 9px;font-size:12px;' + (S.lang == l[0] ? 'border-color:var(--red);font-weight:bold' : '') + '" onclick="nlLang(\'' + l[0] + '\')">' + l[1] + '</span>';
      }).join('') + '</div>' +
      '<h2 style="margin-top:6px">' + x('nlt') + '</h2>' +
      '<p class="m" style="margin:0 0 4px">' + x('nls') + '</p>' +
      field('name', x('nln'), 'text', x('nlnp'), 'autocomplete="name"') +
      field('mobile', x('nlm'), 'tel', x('nlmp'), 'inputmode="numeric" maxlength="10" autocomplete="tel"') +
      field('biz', x('nlb'), 'text', x('nlbp'), 'autocomplete="organization"') +
      '<label style="display:block;font-size:12.5px;font-weight:bold;margin:9px 0 3px">' + x('nlty') + '</label>' +
      '<div class="chips" style="margin:2px 0">' + TYPES.map(function (t, i) {
        return '<span class="chip" style="' + (form.type == i ? 'border-color:var(--red);font-weight:bold' : '') + '" onclick="nlSet(\'type\',' + i + ');nlDraw()">' + x('o0' + 'abcde'[i]) + '</span>';
      }).join('') + '</div>' +
      '<div style="display:flex;gap:8px"><div style="flex:1">' + field('emp', x('nle'), 'number', x('nlep'), 'min="1" max="999"') + '</div>' +
      '<div style="flex:1">' + field('city', x('nlc'), 'text', x('nlcp'), 'autocomplete="address-level2"') + '</div></div>' +
      field('spend', x('nlsp') + ' <span style="font-weight:normal;color:var(--gr)">' + x('nlop') + '</span>', 'number', x('nlspp'), 'min="0"') +
      (err ? '<p class="m" style="color:var(--bad);margin:8px 0 0">' + esc(x(err)) + '</p>' : '') +
      '<p class="m" style="font-size:11.5px;margin:10px 0 0">' + x('nlpv') + '</p>';
    $('foot').innerHTML = '<button class="btn" onclick="nlGo()">' + x('cont') + '</button><button class="lnk" onclick="nlCancel()">' + x('nlx') + '</button>';
  }
  window.nlSet = function (k, v) { form[k] = v; };
  window.nlDraw = function () { drawForm(); };
  window.nlLang = function (l) { S.lang = l; drawForm(); };

  window.nlOpen = function () {
    form = {}; err = '';
    try { $('sheet').style.display = 'none'; } catch (e) {}
    S.scr = 'newlead'; drawForm();
    document.querySelectorAll('.sc').forEach(function (b) { b.classList.remove('on'); });
  };
  window.nlCancel = function () { fresh(D.apps.find(function (a) { return a.id === 'K03'; })); };

  /* ---------- validate, build the lead, start the journey ---------- */
  window.nlGo = function () {
    var f = {
      name: String(form.name || '').trim(), mobile: String(form.mobile || '').replace(/\D/g, ''), biz: String(form.biz || '').trim(),
      type: form.type, emp: parseInt(form.emp, 10), city: String(form.city || '').trim(), spend: String(form.spend || '').trim() === '' ? null : parseInt(form.spend, 10)
    };
    /* err holds a text key, so the message follows a language change */
    err = !f.name ? 'nle1' : !/^[6-9]\d{9}$/.test(f.mobile) ? 'nle2'
      : !f.biz ? 'nle3' : f.type == null ? 'nle4'
      : !(f.emp >= 1 && f.emp <= 999) ? 'nle5' : !f.city ? 'nle6'
      : f.spend !== null && !(f.spend >= 0) ? 'nle7' : '';
    if (err) return drawForm();
    var t = TYPES[f.type], lang = S.lang || 'en';
    n++;
    var a = {
      id: 'N' + String(n).padStart(2, '0'), name: f.biz, legal: f.biz, contact: f.name, city: f.city.replace(/\b\w/g, function (c) { return c.toUpperCase(); }),
      tier: TIER1.test(f.city) ? 1 : 2, emp: f.emp, sites: 1, type: t[1], seg: t[2], lang: (typeof LNAME !== 'undefined' && LNAME[lang]) || 'English', spend: f.spend === null ? 0 : f.spend, noSpend: f.spend === null,
      addr: '', gstin: '', certGstin: '', certLegal: '', udyam: '', bill: '', hasUdyamDoc: false, udyamBlank: false,
      mobileMasked: f.mobile.slice(0, 2) + '******' + f.mobile.slice(-2), isNew: true
    };
    /* the full mobile number is kept only in memory for this tab, never in a log or an AI call */
    Object.defineProperty(a, 'mobile', { value: f.mobile, enumerable: false });
    D.apps.push(a);
    addCard(a);
    fresh(a);
    S.lang = lang;        /* fresh() starts in English; keep the language chosen on the form */
    go('chat');           /* straight to the advisor: the walk-in has already said who they are */
  };

  /* ---------- a card for the new customer in the applicant list ---------- */
  function addCard(a) {
    var list = document.getElementById('scs'); if (!list) return;
    var s = window.leadScore ? leadScore(a) : null;
    var b = document.createElement('button');
    b.className = 'sc'; b.dataset.k = a.id; b.dataset.kind = 'new';
    b.title = a.name + ': ' + a.emp + ' staff, ' + a.city + '. New customer from the form (no lead link). Mobile ' + a.mobileMasked + '.';
    b.setAttribute('onclick', "fresh(D.apps.find(function(y){return y.id=='" + a.id + "'}))");
    b.innerHTML = '<div class="r1"><span class="sc-id">' + a.id + '</span><span class="sc-name">' + esc(a.name) + '</span>' +
      (s ? '<span class="score ' + s.tier + '">' + s.pct + '%</span>' : '') + '</div>' +
      '<div class="r2"><span class="tag clean" style="background:#e8eefc;color:#1d4ed8">New customer</span><span class="sc-meta">' + a.emp + ' staff · ' + esc(a.city) + '</span></div>';
    list.insertBefore(b, list.firstChild);
  }

  /* ---------- the entry button in the applicant list ---------- */
  var head = document.querySelector('.dc-left .dc-h') || document.getElementById('scs');
  if (head) {
    var btn = document.createElement('button');
    btn.textContent = '+ New customer';
    btn.title = 'Someone who opens the app without a lead link: the phone asks a few questions first';
    btn.setAttribute('onclick', 'nlOpen()');
    btn.style.cssText = 'border:0;background:#c40000;color:#fff;border-radius:8px;height:24px;padding:0 9px;font:700 11.5px "Segoe UI",Arial,sans-serif;cursor:pointer;white-space:nowrap';
    var meta = head.querySelector && head.querySelector('.meta');
    if (meta) head.insertBefore(btn, meta); else head.parentNode.insertBefore(btn, head);
  }
  /* "With issues" / "Clean" filters: a new customer shows under All only */

  /* the new customer's details on the agent's hand-off sheet: mobile masked */
  var origHelp = window.help;
  window.help = function () {
    var r = origHelp.apply(null, arguments);
    try {
      if (S.a && S.a.isNew) {
        var rows = $('sh').querySelectorAll('.card.t .row');
        if (rows[1]) rows[1].insertAdjacentHTML('afterend', '<div class="row"><span>' + x('nlmo') + '</span><b>' + esc(S.a.mobileMasked) + ' ' + x('nlnew') + '</b></div>');
      }
    } catch (e) {}
    return r;
  };

  /* spend left blank: the price screen skips the "you spend about … today" comparison line */
  var origRender = window.render;
  window.render = function () {
    var r = origRender.apply(null, arguments);
    try {
      if (S.scr === 'price' && S.a && S.a.noSpend) {
        var start = x('spend', R(0)).slice(0, 12);
        Array.prototype.forEach.call($('body').querySelectorAll('p.m'), function (p) { if (p.textContent.indexOf(start) === 0) p.remove(); });
      }
    } catch (e) {}
    return r;
  };

  /* index.html?new=1 opens the form straight away (someone arriving with no lead link) */
  try { if (new URLSearchParams(location.search).get('new') === '1') nlOpen(); } catch (e) {}
})();
