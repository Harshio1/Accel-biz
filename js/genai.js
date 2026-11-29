/* Accel Biz: GenAI where language matters, rules where money and compliance matter.
   Four features, all using the AI key and provider already set in Settings (top bar):
     1. Fix explainer   - a failed document check, explained in the owner's language
     2. Agent brief     - what happened / what to say / next step, when a case reaches a person
     3. Ask about plan  - questions on the price screen, answered only from the catalogue
     4. Come-back message - a WhatsApp nudge with a resume link when an order stalls
   Rules that never change:
     - The AI never decides anything: pass/fail, prices and bundles come from the rules engine.
     - No document image, ID number, phone number or owner's name is sent. Names and other quoted
       values are replaced by tokens like {1} before sending and filled back in on this device.
     - Every feature has an offline fallback, used when there is no key or the call fails, and
       every answer is labelled as AI-written or not.
   Loaded after events.js and consent.js. */
(function () {
  'use strict';
  var LN = { en: 'English', hi: 'Hindi', mr: 'Marathi', ta: 'Tamil', kn: 'Kannada', gu: 'Gujarati', te: 'Telugu', bn: 'Bengali', pa: 'Punjabi', ml: 'Malayalam' };
  var DOCN = { gst: 'GST certificate', udyam: 'Udyam certificate', id: 'Signatory ID', bill: 'Electricity bill', '': 'All documents' };

  /* new on-screen text (English; x() falls back to English for hi/mr/ta) */
  Object.assign(K, {
    aiex: 'In plain words',
    aiexl: 'AI-written in your language. Only the check results are sent to the AI, never your documents, ID numbers or name.',
    aiexw: 'Writing a simple explanation…',
    qah: 'Ask about this plan',
    qaph: 'For example: Do I need a static IP?',
    qab: 'Ask',
    qal: 'AI answer. Prices, products and bundles come only from the Accel catalogue; the AI cannot change them.',
    qaoff: 'Offline catalogue lookup, not AI.',
    qaho: 'A person can answer this one.',
    qahint: 'Please do not type phone or ID numbers.'
  });

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function strip(s) { var d = document.createElement('div'); d.innerHTML = String(s || ''); return d.textContent; }
  function inEn(fn) { var l = S.lang; S.lang = 'en'; try { return fn(); } finally { S.lang = l; } }
  function ownKey() { return typeof KEY !== 'undefined' && !!KEY; }
  /* the server's AI (key kept on the server) counts too, unless the server has said its AI is off */
  function serverAI() { var A = window.AccelSync; return !!(A && A.api && A.serverAI !== false); }
  function hasKey() { return ownKey() || serverAI(); }
  function lang() { return LN[S.lang] || 'English'; }
  function scrub(s) { return String(s || '').replace(/\d[\d\s-]{5,}\d/g, '[number removed]').slice(0, 400); }

  /* ---------- one AI call: system + user text -> text. Throws on failure. ---------- */
  /* which fixed server task a prompt is (the server keeps its own copy of each prompt) */
  function taskOf(system) { return system === SYS_QA() ? 'qa' : system === SYS_FIX() ? 'fix' : system === SYS_BRIEF() ? 'brief' : system === SYS_NUDGE() ? 'nudge' : null; }
  async function llm(system, user, maxTokens, json) {
    var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, ownKey() ? 15000 : 28000);   /* the server may retry a slow answer once */
    try {
      if (!ownKey()) {   /* no key in this app: ask our server, which holds the key */
        var task = taskOf(system), A = window.AccelSync;
        if (!task || !A || !A.api) throw new Error('no AI available');
        var rs = await fetch(A.api + '/api/ai/write', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ task: task, text: String(user).slice(0, 20000), lang: S.lang }) });
        if (!rs.ok) throw new Error('server AI ' + rs.status);
        var js = await rs.json(); if (!js.text) throw new Error('empty answer'); return js.text;
      }
      if (PROV === 'gemini') {
        var ms = [MOD(), 'gemini-3.5-flash-lite', 'gemini-flash-latest'].filter(function (m, i, a) { return a.indexOf(m) === i; }), last;
        for (var i = 0; i < ms.length; i++) {
          var m = ms[i], cfg = { maxOutputTokens: maxTokens || 400 };
          if (json) cfg.responseMimeType = 'application/json';
          if (/gemini-2\.5-flash/.test(m)) cfg.thinkingConfig = { thinkingBudget: 0 };
          else if (/gemini-[3-9]/.test(m)) cfg.thinkingConfig = { thinkingLevel: 'minimal' };
          var r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(m) + ':generateContent', {
            method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
            body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: cfg })
          });
          if (r.ok) {
            var j = await r.json(), c = (j.candidates || [])[0], t = c && c.content && (c.content.parts || []).map(function (p) { return p.text || ''; }).join('');
            if (t) return t; last = new Error('empty answer'); continue;
          }
          last = new Error('Gemini ' + r.status);
          if ([404, 429, 500, 502, 503, 504].indexOf(r.status) < 0) throw last;
        }
        throw last || new Error('Gemini failed');
      }
      var rc = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: MOD(), max_tokens: maxTokens || 400, system: system, messages: [{ role: 'user', content: user }] })
      });
      if (!rc.ok) throw new Error('Claude ' + rc.status);
      var jc = await rc.json();
      return (jc.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('');
    } finally { clearTimeout(to); }
  }
  function parseJson(t) { var m = String(t || '').match(/\{[\s\S]*\}/); if (!m) throw new Error('not JSON'); return JSON.parse(m[0]); }
  window.genaiCall = llm;     /* exposed so tests can stand in a fake AI */

  /* the failed or warning checks, in English, with quoted values swapped for {1}, {2}... */
  function facts() {
    if (!(S.run > 0) || S.reading) return { rows: [], vals: [] };   /* no check has run yet */
    var vals = [], rows = inEn(checks).filter(function (c) { return c.s !== 'ok'; }).map(function (c) {
      var d = strip(c.d).replace(/“([^”]+)”/g, function (m, v) { vals.push(v); return '“{' + vals.length + '}”'; });
      return (c.s === 'no' ? 'FAILED' : 'WARNING') + ' | ' + DOCN[c.doc || ''] + ' | ' + strip(c.t) + (d ? ': ' + d : '');
    });
    return { rows: rows, vals: vals };
  }
  function fill(text, vals) { return esc(text).replace(/\{(\d+)\}/g, function (m, n) { return vals[n - 1] != null ? esc(vals[n - 1]) : m; }); }

  var memo = {};
  function once(key, make) {     /* run an async job once per key; re-render when it finishes */
    if (!memo[key]) {
      memo[key] = { state: 'wait' };
      make().then(function (v) { memo[key] = { state: 'ok', v: v }; }, function (e) { memo[key] = { state: 'err', e: String(e && e.message || e) }; })
        .then(function () { try { render(); } catch (e) {} });
    }
    return memo[key];
  }

  /* ---------- 1. Fix explainer ---------- */
  var SYS_FIX = function () {
    return 'You help a small-business owner in India fix a failed document check while signing up for Accel Biz (office broadband and phone lines). ' +
      'Write in ' + lang() + ', in simple everyday words a shop owner would use. Write 2 or 3 short sentences that say what went wrong, ' +
      'then one line that starts with the next step to take. Use only the facts given: do not invent rules, numbers, deadlines, fees or documents. ' +
      'Keep tokens like {1} exactly as written. Never ask for ID numbers, phone numbers or personal details. Plain text, no markdown. ' +
      'You are Accel speaking TO the owner: address them as "you" and "your" (in Hindi use "आप/आपका", in Marathi "तुम्ही/तुमचा", in Tamil "நீங்கள்/உங்கள்"). ' +
      'Never write as the owner: never use "I", "my", "me" or "we" for the owner. ' +
      'Example of the right tone: "Your electricity bill is 257 days old, and we can only accept one from the last 90 days. Next step: upload a bill from the last 3 months."';
  };
  function explainer() {
    if (!(S.scr === 'kyc' && S.run > 0 && !S.reading && S.run >= checks().length)) return '';
    var f = facts();
    if (!f.rows.some(function (r) { return /^FAILED/.test(r); })) return '';
    if (!hasKey()) return '<p class="m" style="font-size:11.5px">' + esc('AI explainer is off (no key). Add a Gemini key in Settings (⚙ at the top) to explain this in plain words.') + '</p>';
    var job = once('fix|' + S.lang + '|' + f.rows.join('/'), function () { return window.genaiCall(SYS_FIX(), 'Check results:\n' + f.rows.join('\n'), 300); });
    var body = job.state === 'wait' ? '<span class="m">' + x('aiexw') + '</span>'
      : job.state === 'ok' ? '<div style="font-size:13.5px;line-height:1.4;white-space:pre-line">' + fill(job.v.trim(), f.vals) + '</div>'
      : '<span class="m">' + esc('The AI explainer could not be reached, so only the check messages above are shown.') + '</span>';
    return '<div class="card t"><b>💬 ' + x('aiex') + '</b><div style="margin-top:4px">' + body + '</div><span class="lg">' + x('aiexl') + '</span></div>';
  }

  /* ---------- 3. Ask about this plan ---------- */
  function grounding() {
    var t = tot(), p = t.p;
    return JSON.stringify({
      chosen_bundle: { name: p.name, monthly_total_inr: t.m, setup_inr: t.s, contract: '12 months',
        items: p.it.map(function (i) { return { id: i.id, name: i.n, qty: i.q, inr_per_month_each: i.p }; }) },
      owner: { business_type: S.ans[0] != null ? K[OPT[0][S.ans[0]]].split('|')[0] : 'unknown', staff_band: ['1-8', '9-15', '16+'][p.n], has_gst: ['yes', 'no', 'not sure'][S.ans[3]] || 'unknown', city_tier: S.a.tier, locations: p.sites, segment: p.seg },
      add_ons: ADD.map(function (y) { return { id: y[0], name: K['a' + y[0]].split('|')[0], inr_per_month: y[1], setup_inr: y[2], needs_verified_gst: !!y[3], min_staff: y[4] }; }),
      catalogue: D.cat.map(function (c) { return { id: c.product_id, name: c.product_name, unit: c.unit, inr_per_month_from: +c.price_min_inr_per_month, setup_inr: +c.one_time_setup_inr, min_staff: +c.min_employees, needs_gst: c.requires_gstin === 'Y', install_days: +c.typical_install_days }; }),
      install_days_for_this_order: days()
    });
  }
  var SYS_QA = function () {
    return 'You are a helpful advisor answering a small-business owner\'s question about their Accel Biz plan. ' +
      'Answer in ' + lang() + ', in at most 3 short sentences, in simple words, and give a clear practical answer. ' +
      'You may explain what a product is generally used for, from common knowledge (for example, a static IP is mostly needed ' +
      'to view CCTV cameras from outside, run a server, or connect to a VPN or a remote billing system). ' +
      'If they ask whether they need something, say who usually needs it and whether that fits an office like theirs (owner in DATA). Do not refuse. ' +
      'Every price, setup fee, install time, eligibility rule and product name must come from DATA only. Name the products you mention. ' +
      'Never offer discounts, never change the bundle or any price, never promise dates beyond the install days given. ' +
      'Set handoff to true only if the answer depends on facts about their own site, contract or account that you cannot know. ' +
      'Return ONLY JSON: {"answer": string, "products": [product ids], "handoff": boolean}.';
  };
  function offlineQA(q) {
    var words = q.toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 3 && ['the', 'and', 'for', 'need', 'what', 'how', 'can', 'does', 'with', 'you', 'have', 'get', 'any'].indexOf(w) < 0; });
    var hits = D.cat.filter(function (c) { var n = c.product_name.toLowerCase(); return words.some(function (w) { return n.indexOf(w) >= 0; }); }).slice(0, 3);
    if (!hits.length) return null;
    return hits.map(function (c) {
      return c.product_name + ': from ' + R(+c.price_min_inr_per_month) + '/month' + (+c.one_time_setup_inr ? ', setup ' + R(+c.one_time_setup_inr) : '') +
        ', installed in about ' + c.typical_install_days + (+c.typical_install_days === 1 ? ' day' : ' days') + (c.requires_gstin === 'Y' ? ', needs a verified GST number' : '') + (+c.min_employees > 1 ? ', for offices with ' + c.min_employees + '+ staff' : '') + '.';
    }).join(' ');
  }
  /* the price screen redraws scrolled to the top; bring the question and answer back into view */
  function qaShow() {
    try {
      var b = $('body'), c = $('qa').closest('.card');
      var k = b.getBoundingClientRect().height / b.clientHeight || 1;   /* the phone is drawn scaled to fit the window */
      b.scrollTop += (c.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom) / k + 12;
    } catch (e) {}
  }
  window.qaAsk = function () {
    var el = $('qa'), q = (el && el.value || '').trim();
    if (!q) return;
    tap(); S.qaTxt = ''; var clean = scrub(q);   /* clear the box once asked */
    S.qa = { q: q, state: 'wait' }; render(); qaShow();
    var done = function (o) { S.qa = Object.assign({ q: q }, o); if (!qaHere()) return; render(); qaShow(); };
    if (!hasKey()) { var off = offlineQA(clean); return done(off ? { state: 'off', a: off } : { state: 'off', a: '', handoff: true }); }
    window.genaiCall(SYS_QA(), 'DATA:\n' + grounding() + '\n\nQUESTION: ' + clean, 350, true).then(function (t) {
      var o = parseJson(t); done({ state: 'ok', a: String(o.answer || '').slice(0, 600), handoff: !!o.handoff, products: o.products || [] });
    }).catch(function () { var off = offlineQA(clean); done(off ? { state: 'off', a: off } : { state: 'off', a: '', handoff: true }); });
    try { logEvent('plan_question', { mode: hasKey() ? 'ai' : 'offline' }); } catch (e) {}
  };
  /* on the price screen, and on the advisor screen once a bundle is recommended */
  function qaHere() { return S.scr === 'price' || (S.scr === 'chat' && S.ans && S.ans.length >= OPT.length); }
  function planQA() {
    if (!qaHere()) return '';
    var a = S.qa, out = '';
    if (a && a.state === 'wait') out = '<p class="m">' + x('aith') + '</p>';
    else if (a) {
      out = '<div class="b u" style="margin-left:auto">' + esc(a.q) + '</div>' +
        (a.a ? '<div class="b a">' + esc(a.a) + '</div>' : '') +
        (a.handoff ? '<div class="m" style="margin:4px 0">' + x('qaho') + ' <button class="chip" onclick="help(\'ask\')">' + x('talk') + '</button></div>' : '') +
        '<span class="lg">' + (a.state === 'ok' ? x('qal') : x('qaoff')) + '</span>';
    }
    return '<h2 style="margin-top:14px">💬 ' + x('qah') + '</h2><div class="card">' + out +
      '<div class="row" style="margin-top:6px"><input class="ai" id="qa" value="' + esc(S.qaTxt || '') + '" placeholder="' + esc(x('qaph')) + '" oninput="S.qaTxt=this.value" onkeydown="if(event.key==\'Enter\')qaAsk()"><button class="chip" onclick="qaAsk()">' + x('qab') + '</button></div>' +
      '<span class="lg">' + x('qahint') + '</span></div>';
  }

  /* hook into the screen: index.html appends aiExtra() to the body */
  window.aiExtra = function () { try { return explainer() + planQA(); } catch (e) { return ''; } };

  /* ---------- 2. Agent brief and 4. Come-back message (on the hand-off sheet) ---------- */
  var NEXT = {
    fail: 'Ask for the corrected document on WhatsApp, then re-run the check together.',
    gst: 'Explain which add-ons need a verified GST number, and finish the order without them if needed.',
    stall: 'Ask what stopped them, answer it, and send the resume link so they finish on their phone.',
    ask: 'Answer their question, then let them finish the order on their phone.',
    staff16: 'Confirm the installation plan for a larger office.'
  };
  function journeyEvents() {
    var start = S.t0 ? new Date(S.t0 - 1000).toISOString() : '';
    return readAccelList('accel_events').filter(function (e) { return e.caseId === S.a.id && e.ts >= start; }).map(function (e) {
      var d = Object.assign({}, e.data); delete d.business; delete d.city;      /* no names or places of the owner */
      return e.type + ' ' + JSON.stringify(d);
    }).slice(-30);
  }
  var SYS_BRIEF = function () {
    return 'You write a short brief for an Accel field agent or partner who is about to call a small-business owner whose sign-up needs a person. ' +
      'Use only the facts given. Keep tokens like {1} exactly as written. No ID numbers, no invented facts. ' +
      'Return ONLY JSON with English values: {"what": what happened, max 25 words; "say": the agent\'s first sentence on the call, warm, max 25 words; ' +
      '"next": the next step, max 20 words}.';
  };
  function briefCard(why) {
    var f = facts(), t = tot(), ls = window.leadScore ? leadScore(S.a) : null;
    /* quoted names inside the event log are swapped for tokens too, sharing f.vals */
    var ev = journeyEvents().map(function (line) {
      return line.replace(/“([^”]+)”/g, function (m, v) { var i = f.vals.indexOf(v); if (i < 0) { f.vals.push(v); i = f.vals.length - 1; } return '“{' + (i + 1) + '}”'; });
    });
    var user = 'Hand-off reason: ' + why + '\nOwner language: ' + lang() + '\nBundle: ' + t.p.name + ', ' + t.m + ' INR/month' +
      (ls ? '\nLead score: ' + ls.pct + '% (' + ls.tier + ')' : '') + '\nOpen check results:\n' + (f.rows.join('\n') || 'none') + '\nJourney events (oldest first):\n' + ev.join('\n');
    var id = 'gb' + Date.now();
    var show = function (o, src) {
      var el = document.getElementById(id); if (!el) return;
      el.innerHTML = '<b>🧾 Agent brief</b> <span class="pill">' + (src === 'ai' ? 'AI-written' : 'rule-based (AI not available)') + '</span>' +
        '<div class="row" style="align-items:flex-start"><span>What happened</span><b style="text-align:right;max-width:230px;font-size:12px">' + fill(o.what, f.vals) + '</b></div>' +
        '<div class="row" style="align-items:flex-start"><span>Say first</span><b style="text-align:right;max-width:230px;font-size:12px">' + fill(o.say, f.vals) + '</b></div>' +
        '<div class="row" style="align-items:flex-start"><span>Next step</span><b style="text-align:right;max-width:230px;font-size:12px">' + fill(o.next, f.vals) + '</b></div>';
      try { logEvent('agent_brief', { trigger: why, source: src, what: strip(fill(o.what, f.vals)), say: strip(fill(o.say, f.vals)), next: strip(fill(o.next, f.vals)) }); } catch (e) {}
    };
    var rules = function () {
      var first = f.rows.filter(function (r) { return /^FAILED/.test(r); })[0];
      show({ what: first ? first.replace(/^FAILED \| /, '').replace(/ \| /, ': ') : (why === 'stall' ? 'The order stopped moving at the ' + S.scr + ' step.' : why === 'ask' ? 'The owner asked to talk to a person.' : 'The owner needs help to finish.'),
        say: 'Hello, I am calling from Accel about your Accel Biz order. I can help you finish it in a few minutes.', next: NEXT[why] || NEXT.ask }, 'rules');
    };
    setTimeout(function () {
      if (!hasKey()) return rules();
      window.genaiCall(SYS_BRIEF(), user, 300, true).then(function (t) {
        var o = parseJson(t); if (!o.what || !o.say || !o.next) throw new Error('incomplete');
        show({ what: String(o.what).slice(0, 200), say: String(o.say).slice(0, 200), next: String(o.next).slice(0, 160) }, 'ai');
      }).catch(rules);
    }, 0);
    return '<div id="' + id + '" class="card" style="margin-top:8px"><b>🧾 Agent brief</b><p class="m">Writing the brief…</p></div>';
  }

  function resumeLink() {
    var step = ['price', 'consent'].indexOf(S.scr) >= 0 ? S.scr : ['kyc', 'pay'].indexOf(S.scr) >= 0 ? 'kyc' : 'chat';
    return location.origin + location.pathname + '?lead=' + encodeURIComponent(S.a.id) + '&step=' + step + (S.ans.length === OPT.length ? '&a=' + S.ans.join('') : '');
  }
  var SYS_NUDGE = function () {
    return 'Write a WhatsApp message from Accel to a small-business owner who started signing up for Accel Biz office broadband and stopped. ' +
      'Write in ' + lang() + '. At most 2 short, warm sentences. Start with the token {NAME}. Include the token {LINK} exactly once, where they tap to carry on. ' +
      'Say they do not need to start again. No prices, numbers, ID numbers or pressure. Plain text only.';
  };
  function nudgeCard() {
    var id = 'gn' + Date.now(), link = resumeLink(), first = String(S.a.contact || '').split(' ')[0];
    var show = function (msg, src) {
      var el = document.getElementById(id); if (!el) return;
      if (msg.indexOf('{LINK}') < 0) msg += ' {LINK}';
      var text = msg.replace(/\{NAME\}/g, first).replace(/\{LINK\}/g, link);
      el.innerHTML = '<b>📲 Come-back message</b> <span class="pill">' + (src === 'ai' ? 'AI-written' : 'template (AI not available)') + '</span>' +
        '<div class="wa" style="white-space:pre-wrap;word-break:break-word">' + esc(text) + '</div>' +
        '<div class="chips"><span class="chip" onclick="window.open(\'https://wa.me/?text=\'+encodeURIComponent(this.parentNode.previousSibling.textContent),\'_blank\')">Send on WhatsApp</span>' +
        '<span class="chip" onclick="try{navigator.clipboard.writeText(this.parentNode.previousSibling.textContent)}catch(e){}">Copy</span></div>' +
        '<span class="lg">The link reopens this journey where it stopped, with the answers kept. Documents are never kept in the link.</span>';
      try { logEvent('nudge_drafted', { step: S.scr, source: src, language: lang(), message: msg.slice(0, 300) }); } catch (e) {}
    };
    var tpl = function () { show('{NAME}, your Accel Biz order is waiting for you. You do not need to start again: tap {LINK} to carry on where you stopped.', 'rules'); };
    setTimeout(function () {
      if (!hasKey()) return tpl();
      window.genaiCall(SYS_NUDGE(), 'Step where they stopped: ' + S.scr + '. Bundle: ' + tot().p.name + '.', 200).then(function (t) {
        t = String(t || '').trim(); if (t.length < 10 || t.length > 500) throw new Error('bad'); show(t, 'ai');
      }).catch(tpl);
    }, 0);
    return '<div id="' + id + '" class="card" style="margin-top:8px"><b>📲 Come-back message</b><p class="m">Writing the message…</p></div>';
  }

  /* The agent brief and the come-back message are for the company, never the owner, so they go
     in a "Company side" box in the operator's right column (and to the console as events), not on
     the phone. Each new hand-off replaces the previous one. */
  window.closeCompanySide = function () { var b = document.getElementById('cside'); if (b) b.remove(); };
  function companySide(html, why) {
    closeCompanySide();
    var label = { fail: 'failed twice', gst: 'GST-only add-on, no GST', stall: 'stalled order', ask: 'owner asked' }[why] || why;
    var slot = document.getElementById('cs-slot');
    (slot ? { insertAdjacentHTML: function (w, h) { slot.insertAdjacentHTML('beforeend', h); } } : $('scs')).insertAdjacentHTML('beforebegin',
      '<div id="cside" style="background:#fff;border:1.5px solid var(--dk);border-radius:12px;padding:8px 10px;margin:4px 0 10px">' +
      '<div class="row" style="padding:0"><b style="font-size:13px">🏢 Company side</b><button class="sb" style="width:auto;margin:0;padding:2px 8px" onclick="closeCompanySide()">✕</button></div>' +
      '<p style="margin:2px 0 4px;font-size:11px">Hand-off for ' + esc(S.a.id + ' ' + S.a.name) + ' (' + esc(label) + '). For the agent only; the owner never sees this. Also sent to the console.</p>' +
      html + '</div>');
    try { $('cside').scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }

  var origHelp = window.help;
  window.help = function (why) {
    var r = origHelp.apply(null, arguments);
    try {
      why = why || 'ask';
      companySide(briefCard(why) + (why === 'stall' ? nudgeCard() : ''), why);
    } catch (e) {}
    return r;
  };
  var origFresh = window.fresh;
  window.fresh = function () { closeCompanySide(); return origFresh.apply(null, arguments); };
})();
