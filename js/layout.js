/* Accel Biz: the demo console layout around the phone (styles in css/demo.css), red and white.
   One screen, no page scrolling on a laptop:
     top bar  - brand, status pills, and the tools (pilot metrics, consent log, simulate stall,
                settings, reset)
     left     - the 12 sample applicants, with a filter
     centre   - the phone (untouched)
     right    - live journey stats, and the company side (agent brief, come-back message)
   AI settings and the stall timer live in a Settings pop-up.
   The ORIGINAL controls are moved, not copied, so every id and handler keeps working. Loaded last. */
(function () {
  'use strict';
  var side = document.getElementById('side'), wrap = document.getElementById('wrap');
  if (!side || !wrap) return;
  var q = function (sel) { return side.querySelector(sel); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  /* the original controls */
  var scs = document.getElementById('scs');
  var prv = document.getElementById('prv'), key = document.getElementById('key'), mdl = document.getElementById('mdl');
  var stl = document.getElementById('stl'), evn = document.getElementById('evn');
  var bMetrics = q('button[onclick="showM()"]'), bConsents = q('button[onclick="showConsents()"]');
  var bStall = stl ? stl.nextElementSibling : null;

  document.body.classList.add('dc');

  /* ---------- top bar ---------- */
  var top = document.createElement('header');
  top.className = 'dc-top';
  /* only what the presenter needs: brand, the three demo tools, AI status (opens Settings), reset */
  top.innerHTML =
    '<div class="dc-brand"><span class="logo">accel <span>Biz</span></span><span class="sub">Demo console · synthetic data</span></div>' +
    '<div class="grow"></div>' +
    '<nav class="dc-seg" id="dc-tools"></nav>' +
    '<div class="grow"></div>' +
    '<button class="pill" id="dc-ai" onclick="dcSettings(true)" title="AI key and model (Settings)"><span class="dot"></span><span>AI off</span></button>' +
    '<a class="tbtn" href="console/" target="accel_console" title="The company console: case-pack analysis and these journeys live (same browser)">Company console ↗</a>' +
    '<button class="tbtn icon" onclick="dcSettings(true)" title="Settings: AI key, model, stall timer">⚙</button>' +
    '<button class="tbtn solid" onclick="resetDemo()" title="Clears the event log, consent log and pilot metrics">↺<span class="t"> Reset</span></button>';
  var tools = top.querySelector('#dc-tools');
  function toolBtn(b, label, title) { if (!b) return; b.removeAttribute('style'); b.className = 'seg'; b.title = title; b.textContent = label; tools.appendChild(b); }
  toolBtn(bMetrics, 'Pilot metrics', 'Conversion, time to order, hand-offs and cost, measured from this demo');
  toolBtn(bConsents, 'Consent log', 'Every consent given or withdrawn in this browser');
  toolBtn(bStall, 'Simulate stall', 'Pretend the owner stopped: shows the hand-off and the come-back message');

  /* ---------- left: applicants ---------- */
  var left = document.createElement('aside');
  left.className = 'dc-col dc-left';
  left.innerHTML =
    '<div class="dc-card fill"><div class="dc-h"><h4>Sample applicants</h4><span class="meta" hidden></span></div>' +
    '<div class="dc-filter" id="dc-filter"><button class="on" data-f="all">All 12</button><button data-f="issue">With issues</button><button data-f="clean">Clean</button></div>' +
    '<div class="sc-head"><span>Applicant</span><span>Scenario · staff · city</span><span class="sh-score" title="Lead score: the chance this lead becomes a customer. Model trained on April–May leads, tested on June leads it never saw' +
    (window.PROPENSITY ? ' (AUC ' + PROPENSITY.test.auc + ')' : '') + '. Company side only; the owner never sees it.">Lead score ⓘ</span></div>' +
    '<div class="scroll" id="dc-scs"></div></div>';
  left.querySelector('#dc-scs').appendChild(scs);
  Array.prototype.forEach.call(scs.querySelectorAll('.sc'), function (b) {
    var a = D.apps.find(function (y) { return y.id === b.dataset.k; }); if (!a) return;
    var tag = (typeof TAGS !== 'undefined' && TAGS[a.id]) || '', clean = /^(Clean|Happy path)$/.test(tag);
    var s = window.leadScore ? leadScore(a) : null;
    b.dataset.kind = clean ? 'clean' : 'issue';
    b.title = a.name + ': ' + a.emp + ' staff, ' + a.city + ', ' + a.lang + (s ? '. Lead score ' + s.pct + '% (' + s.label + ')' : '');
    b.innerHTML =
      '<div class="r1"><span class="sc-id">' + a.id + '</span><span class="sc-name">' + esc(a.name) + '</span>' +
      (s ? '<span class="score ' + s.tier + '">' + s.pct + '%</span>' : '') + '</div>' +
      '<div class="r2"><span class="tag ' + (clean ? 'clean' : 'issue') + '">' + esc(tag) + '</span><span class="sc-meta">' + a.emp + ' staff · ' + esc(a.city) + '</span></div>';
  });
  left.querySelector('#dc-filter').addEventListener('click', function (e) {
    var f = e.target.dataset && e.target.dataset.f; if (!f) return;
    Array.prototype.forEach.call(this.children, function (x) { x.classList.toggle('on', x === e.target); });
    Array.prototype.forEach.call(scs.querySelectorAll('.sc'), function (b) { b.classList.toggle('hide', f !== 'all' && b.dataset.kind !== f); });
  });

  /* ---------- centre: the phone ---------- */
  var center = document.createElement('section');
  center.className = 'dc-center';
  center.appendChild(wrap);

  /* ---------- right: live journey + company side ---------- */
  var right = document.createElement('aside');
  right.className = 'dc-col dc-right';
  right.innerHTML =
    '<div class="dc-card"><div class="dc-h"><h4>Live journey</h4><span class="meta">Events logged: <b id="dc-evn"></b></span></div>' +
      '<div class="dc-cur" id="dc-cur"></div><div class="steps" id="dc-steps"></div><div class="kpis">' +
      '<div class="kpi"><div class="l">Time in app</div><div class="v" id="tm">00:00</div><div class="b">today: 17.6 days</div></div>' +
      '<div class="kpi"><div class="l">Taps</div><div class="v" id="tp">0</div><div class="b">every tap counted</div></div>' +
      '<div class="kpi"><div class="l">Chase calls</div><div class="v"><span id="cc">0</span></div><div class="b">today: about 3</div></div>' +
      '<div class="kpi"><div class="l">Days to order</div><div class="v"><span id="dy">–</span></div><div class="b">today: 17.6</div></div>' +
    '</div></div>' +
    '<div class="dc-card fill dc-tabs" id="dc-tabs" data-tab="act"><div class="tabbar">' +
      '<button data-t="act" onclick="dcTab(\'act\')">Activity <span class="cnt" id="dc-actn">0</span></button>' +
      '<button data-t="cs" onclick="dcTab(\'cs\')">Company side <span class="dotn"></span></button>' +
      '<button class="dc-clear" onclick="closeCompanySide();dcTab(\'act\')" title="Clear the hand-off">Clear ✕</button></div>' +
      '<div class="pane act" id="dc-act"></div>' +
      '<div class="pane cs">' +
      '<div id="cs-slot"><div class="cs-empty"><b>No hand-off yet</b>The agent brief and the come-back message appear here when a document fails twice, an order stalls or the owner asks for a person.</div></div></div></div>';

  /* ---------- settings pop-up: AI key, provider, model, stall timer ---------- */
  var set = document.createElement('div');
  set.id = 'dc-set';
  set.innerHTML = '<div class="panel"><div class="dc-h"><h4>Settings</h4><button class="close" onclick="dcSettings(false)">Done</button></div>' +
    '<p class="dc-note" style="margin:0">Optional AI key: turns on the AI advisor, fix explanations, plan answers and agent briefs. Without it, every feature uses its offline fallback. The key stays in this browser tab only; names and ID numbers are never sent.</p>' +
    '<label for="prv">AI provider</label><div id="dc-prv"></div><label for="key">API key (Gemini keys are free from aistudio.google.com)</label><div id="dc-key"></div>' +
    '<label for="mdl">Model</label><div id="dc-mdl"></div><label for="stl">Stalled-order timer (seconds)</label><div id="dc-stl"></div>' +
    '<p class="dc-note">All data is synthetic. Registries, payment and billing are simulated. Red dots on the phone’s answer chips are demo hints.</p></div>';
  set.addEventListener('click', function (e) { if (e.target === set) dcSettings(false); });
  window.dcSettings = function (open) { set.classList.toggle('open', !!open); if (open && key && !key.value) key.focus(); };
  addEventListener('keydown', function (e) { if (e.key === 'Escape') dcSettings(false); });

  /* move the original controls (they keep their ids and handlers) */
  var put = function (host, sel, el) { var h = host.querySelector(sel); if (h && el) h.appendChild(el); };
  ['tm', 'tp', 'cc', 'dy'].forEach(function (id) { var old = document.getElementById(id); if (old && !right.contains(old)) old.removeAttribute('id'); });
  put(set, '#dc-prv', prv); put(set, '#dc-key', key); put(set, '#dc-mdl', mdl); put(set, '#dc-stl', stl);
  if (mdl) mdl.removeAttribute('style');
  if (evn) right.querySelector('#dc-evn').appendChild(evn);

  /* ---------- assemble ---------- */
  var main = document.createElement('main');
  main.className = 'dc-main';
  main.appendChild(left); main.appendChild(center); main.appendChild(right);
  side.remove();
  document.body.insertBefore(main, document.body.firstChild);
  document.body.insertBefore(top, main);
  document.body.appendChild(set);

  /* current applicant and step; AI status */
  var STEPN = { welcome: 'Welcome', chat: 'Advisor', price: 'Price', consent: 'Consent', kyc: 'Documents', pay: 'Pay', track: 'Tracker' };
  var ORDER = ['welcome', 'chat', 'price', 'consent', 'kyc', 'pay', 'track'];

  /* tabs: Activity (live feed) and Company side (agent brief); a hand-off switches to Company side */
  window.dcTab = function (t) { var el = document.getElementById('dc-tabs'); if (el) el.dataset.tab = t; };
  new MutationObserver(function () { if (document.getElementById('cside')) dcTab('cs'); })
    .observe(right.querySelector('#cs-slot'), { childList: true });

  /* the live activity feed: this journey's console events, newest first, in plain words */
  var ICON = { journey_started: '🚀', advisor_answered: '💬', bundle_priced: '💰', plan_question: '❓', consent_given: '✅', consent_withdrawn: '↩️',
    doc_checked: '📄', verified: '🛡️', handoff_requested: '🙋', agent_brief: '🧾', nudge_drafted: '📲', stalled: '⏸️', order_placed: '🎉' };
  var TRIG = { failed_twice: 'document failed twice', gst_only_without_gst: 'GST-only add-on without GST', stalled: 'order stalled', owner_asked: 'owner asked for a person', staff_16_plus: '16+ staff: specialist call (soft)' };
  function line(e) {
    var d = e.data || {}, t = '', sub = '', cls = '';
    switch (e.type) {
      case 'journey_started': t = 'Journey started'; sub = d.staff + ' staff'; break;
      case 'advisor_answered': t = 'Advisor answered'; sub = [d.businessType, d.staff, 'mode: ' + d.mode].join(' · '); break;
      case 'bundle_priced': t = 'Priced ' + d.bundle; sub = '₹' + Number(d.monthlyPrice).toLocaleString('en-IN') + ' a month'; break;
      case 'plan_question': t = 'Owner asked about the plan'; sub = d.mode === 'ai' ? 'answered by AI' : 'offline lookup'; break;
      case 'consent_given': t = 'Consent given'; sub = d.language + ' · notice ' + d.noticeVersion; cls = 'ok'; break;
      case 'consent_withdrawn': t = 'Consent withdrawn'; sub = 'documents deleted'; cls = 'bad'; break;
      case 'doc_checked': t = d.doc + ': ' + (d.result === 'pass' ? 'passed' : d.result === 'warn' ? 'warning' : 'failed'); sub = d.reason || ('attempt ' + d.attempt); cls = d.result === 'pass' ? 'ok' : d.result === 'warn' ? 'warn' : 'bad'; break;
      case 'verified': t = 'All documents verified'; cls = 'ok'; break;
      case 'handoff_requested': t = 'Hand-off: ' + (TRIG[d.trigger] || d.trigger); sub = d.soft ? 'order continues' : ''; cls = d.soft ? 'warn' : 'bad'; break;
      case 'agent_brief': t = 'Agent brief written'; sub = d.source === 'ai' ? 'AI-written' : 'rule-based'; break;
      case 'nudge_drafted': t = 'Come-back message drafted'; sub = d.source === 'ai' ? 'AI-written' : 'template'; break;
      case 'stalled': t = 'Order stalled'; sub = 'at ' + (STEPN[d.lastStep] || d.lastStep); cls = 'warn'; break;
      case 'order_placed': t = 'Order placed: ' + d.bundle; sub = 'install ' + d.installSlot + ' · ' + Math.floor(d.secondsFromStart / 60) + ' min ' + (d.secondsFromStart % 60) + ' s'; cls = 'ok'; break;
      default: t = e.type;
    }
    /* time since the journey started (the owner's first tap), not the clock time */
    var secs = Math.max(0, Math.round((Date.parse(e.ts) - (S.t0 || Date.parse(e.ts))) / 1000));
    var tm = '+' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
    return '<div class="ev ' + cls + '"><span class="ic">' + (ICON[e.type] || '•') + '</span><div class="tx"><b>' + esc(t) + '</b>' +
      (sub ? '<small>' + esc(String(sub).slice(0, 140)) + '</small>' : '') + '</div><span class="tm">' + tm + '</span></div>';
  }
  var lastKey = '';
  function feed() {
    var box = document.getElementById('dc-act'); if (!box || !S || !S.a) return;
    var start = S.t0 ? new Date(S.t0 - 1000).toISOString() : 'z';
    var list = (window.readAccelList ? readAccelList('accel_events') : []).filter(function (e) { return e.caseId === S.a.id && e.ts >= start; });
    var k = S.a.id + '|' + start + '|' + list.length;
    if (k === lastKey) return; lastKey = k;
    document.getElementById('dc-actn').textContent = list.length;
    /* oldest at the top, newest at the bottom, with an arrow between steps; keep the newest in view */
    box.innerHTML = list.length ? list.map(line).join('<div class="ev-arrow">↓</div>')
      : '<div class="cs-empty"><b>Waiting for the owner</b>Every step of this journey appears here as it happens: advice, price, consent, each document check, hand-offs and the order.</div>';
    box.scrollTop = box.scrollHeight;
  }

  function status() {
    try {
      var cur = document.getElementById('dc-cur');
      if (cur && S && S.a) cur.innerHTML = esc(S.a.id + ' ' + S.a.name) + '<span>' + (STEPN[S.scr] || S.scr) + '</span>';
      var st = document.getElementById('dc-steps'), at = ORDER.indexOf(S.scr);
      if (st) st.innerHTML = ORDER.map(function (s, i) { return '<i class="' + (i < at ? 'done' : i === at ? 'now' : '') + '" title="' + STEPN[s] + '"></i>'; }).join('') +
        '<em>' + (at + 1) + ' of ' + ORDER.length + '</em>';
      feed();
      var ai = document.getElementById('dc-ai'), on = typeof KEY !== 'undefined' && !!KEY;
      if (ai) { ai.className = 'pill' + (on ? ' ok' : ''); ai.lastChild.textContent = on ? 'AI on · ' + (PROV === 'claude' ? 'Claude' : 'Gemini') : 'AI off · offline'; }
    } catch (e) {}
  }
  status(); setInterval(status, 600);

  /* scale the phone to the height left under the top bar, so nothing scrolls */
  function fit2() {
    var avail = innerHeight - 54 - 28, k = Math.min(1, avail / 864);
    if (innerWidth <= 760) k = Math.min(1, (innerWidth - 32) / 410, (innerHeight - 70) / 864);
    var ph = document.getElementById('phone');
    ph.style.transform = 'scale(' + k + ')'; wrap.style.height = 864 * k + 'px'; wrap.style.width = 410 * k + 'px';
  }
  window.fit = fit2; addEventListener('resize', fit2); fit2();
  try { upd(); } catch (e) {}
})();
