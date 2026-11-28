/* Accel Biz: live events for the company console.
   Writes to localStorage key "accel_events" (JSON array, newest last, capped at 500).
   Loaded after the main script in index.html. It wraps existing app functions, so the
   app code changes very little. No full GSTIN, Udyam or ID number is ever stored. */
(function () {
  'use strict';
  var KEY_E = 'accel_events', KEY_C = 'accel_consents', CAP = 500;
  window.NOTICE_VERSION = 'v1';
  window.CONSENT_PURPOSE = 'Verify this business with its GST and Udyam documents, and create the order';
  var LN = { en: 'English', hi: 'Hindi', mr: 'Marathi', ta: 'Tamil', kn: 'Kannada', gu: 'Gujarati', te: 'Telugu', bn: 'Bengali', pa: 'Punjabi', ml: 'Malayalam' };
  var TRIGGER = { fail: 'failed_twice', gst: 'gst_only_without_gst', stall: 'stalled', ask: 'owner_asked' };
  var SESSION = 's_' + Math.random().toString(16).slice(2, 8), seq = 0, J = newJourney();

  function newJourney() { return { mode: 'tap', adv: 0, attempt: 0, ver: 0, ho: {}, ordered: 0 }; }

  /* ---------- storage helpers (every read and write is guarded) ---------- */
  function read(key) {
    try { var v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  }
  function write(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr.slice(-CAP))); return true; } catch (e) { return false; }
  }
  window.readAccelList = read;      /* used by the consent log view (Task 2) */
  window.writeAccelList = write;

  /* ---------- privacy: mask anything that looks like a full identifier ---------- */
  function maskStr(s) {
    function m(v) { return v.slice(0, 2) + new Array(v.length - 4).join('*') + v.slice(-3); }
    return s.replace(/\b\d{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]\b/g, m)          /* GSTIN */
            .replace(/UDYAM-[A-Z]{2}-\d{2}-\d{7}/gi, m);                    /* Udyam number */
  }
  function clean(v) {
    if (typeof v === 'string') return maskStr(v);
    if (Array.isArray(v)) return v.map(clean);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = clean(v[k]); }); return o; }
    return v;
  }

  function count() { var el = document.getElementById('evn'); if (el) el.textContent = read(KEY_E).length; }

  /* ---------- the one public logging function ---------- */
  window.logEvent = function (type, data) {
    try {
      var a = (typeof S !== 'undefined' && S && S.a) || {};
      var now = Date.now();
      var evt = {
        id: 'evt_' + now + '_' + (++seq),
        ts: new Date(now).toISOString(),
        caseId: a.id || '',
        sessionId: SESSION,
        type: type,
        lang: LN[(typeof S !== 'undefined' && S && S.lang) || 'en'] || 'English',
        advisorMode: J.mode,
        data: clean(data || {})
      };
      var list = read(KEY_E); list.push(evt); write(KEY_E, list); count();
      if (window.AccelSync) AccelSync.send(evt);   /* to the backend, when there is one (js/backend.js) */
      return evt;
    } catch (e) { return null; }
  };

  /* Reset demo: clears the event log, the consent log and the pilot-metrics record M, then
     restarts the current applicant. Choosing another applicant never deletes anything. */
  window.resetDemo = function () {
    try { localStorage.removeItem(KEY_E); localStorage.removeItem(KEY_C); } catch (e) {}
    if (window.AccelSync) AccelSync.reset();
    try { Object.keys(M).forEach(function (k) { delete M[k]; }); } catch (e) {}
    try { if (typeof S !== 'undefined' && S && S.a) fresh(S.a); } catch (e) {}
    count();
  };

  /* ---------- Task 2: consent record ---------- */
  function saveConsent() {
    var rec = { caseId: (S.a && S.a.id) || '', action: 'given', purpose: CONSENT_PURPOSE, noticeVersion: NOTICE_VERSION,
                language: LN[S.lang] || 'English', ts: new Date().toISOString() };
    var list = read(KEY_C); list.push(rec); write(KEY_C, list);
    return rec;
  }
  /* "Consent log" view, opened from the top bar (opens in the same pop-up as Pilot metrics) */
  window.showConsents = function () {
    var L = read(KEY_C).slice().reverse(), e = function (v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    document.getElementById('mxb').innerHTML =
      '<div class="row"><h2 style="margin:0">Consent log</h2><button class="sb" style="width:auto;margin:0;padding:6px 12px" onclick="$(\'mx\').style.display=\'none\'">Close</button></div>' +
      '<p class="m">' + L.length + ' consent record' + (L.length === 1 ? '' : 's') + ', newest first. Simulated: this log is kept only in this browser (localStorage), as a stand-in for the audit log a real rollout would have.</p>' +
      '<table><tr><th>Time</th><th>Case</th><th>Action</th><th>Language</th><th>Notice</th><th>Purpose</th></tr>' +
      (L.map(function (r) { return '<tr><td>' + e(new Date(r.ts).toLocaleString('en-IN')) + '</td><td>' + e(r.caseId) + '</td><td>' + e(r.action || 'given') + '</td><td>' + e(r.language) + '</td><td>' + e(r.noticeVersion) + '</td><td>' + e(r.purpose) + '</td></tr>'; }).join('') ||
       '<tr><td colspan="6" class="m">No consent given yet in this browser.</td></tr>') + '</table>';
    document.getElementById('mx').style.display = 'flex';
  };

  /* ---------- helpers that reuse the app's own functions ---------- */
  function inEnglish(fn) {            /* so the console always gets English reasons */
    var l = S.lang; S.lang = 'en';
    try { return fn(); } finally { S.lang = l; }
  }
  function enKey(k) { return K[k].split('|')[0]; }
  function wrap(name, fn) {
    var orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () { return fn(orig, arguments); };
  }

  function advisorDone() {
    if (J.adv || !S.ans || S.ans.length !== OPT.length) return;
    J.adv = 1;
    J.mode = S.rec && S.rec.ai == 1 ? 'ai' : S.rec && S.rec.ai == 2 ? 'offline' : J.mode;
    var e = S.ans.map(function (v, i) { return enKey(OPT[i][v]); });
    logEvent('advisor_answered', { businessType: e[0], staff: e[1], phoneNumbers: e[2], gst: e[3], locations: e[4], mode: J.mode });
  }

  function logDocs() {
    J.attempt++;
    var L = inEnglish(checks);
    /* every check row names its document (js/kyc_flow.js); a document's result is its worst row,
       and rows about all documents (doc '') count for every document */
    var docs = [['gst', 'GST certificate'], ['udyam', 'Udyam certificate'], ['id', 'Signatory ID'], ['bill', 'Address proof']];
    var allOk = true;
    docs.forEach(function (d) {
      var items = L.filter(function (c) { return c.doc === d[0]; });
      var bad = items.filter(function (c) { return c.s === 'no'; })[0];
      var warn = items.filter(function (c) { return c.s === 'wn'; })[0];
      var res = bad ? 'fail' : warn ? 'warn' : 'pass';
      if (bad) allOk = false;
      var ev = { doc: d[1], result: res, reason: strip(bad ? (bad.d || bad.t) : warn ? (warn.d || warn.t) : ''), attempt: J.attempt };
      if (S.res && S.res[d[0]] && S.res[d[0]].reader === 'cloud') ev.cloudRead = true;   /* read by the backup cloud reader */
      logEvent('doc_checked', ev);
    });
    if (L.some(function (c) { return c.s === 'no'; })) allOk = false;
    if (allOk && !J.ver) { J.ver = 1; logEvent('verified', {}); }
  }
  function strip(s) { var d = document.createElement('div'); d.innerHTML = String(s); return d.textContent; }

  /* ---------- hooks ---------- */
  wrap('fresh', function (o, args) { J = newJourney(); return o.apply(null, args); });

  wrap('tap', function (o, args) {
    var first = !S.t0, r = o.apply(null, args);
    if (first && S.t0) { var ls = window.leadScore ? leadScore(S.a) : null;
      logEvent('journey_started', { business: S.a.name, city: S.a.city, staff: S.a.emp,
        leadScore: ls ? ls.pct : null, leadTier: ls ? ls.tier : null }); }
    advisorDone();
    return r;
  });

  wrap('applyAns', function (o, args) {
    var r = o.apply(null, args);
    if (r) { J.mode = args[2] ? 'offline' : 'ai'; advisorDone(); }
    return r;
  });

  wrap('go', function (o, args) {
    var prev = S.scr, to = args[0], r = o.apply(null, args);
    if (to === 'price') {
      var t = tot();
      logEvent('bundle_priced', { bundle: t.p.name, monthlyPrice: t.m,
        addons: ADD.filter(function (y) { return S.add[y[0]]; }).map(function (y) { return enKey('a' + y[0]); }) });
      /* Task 5: 16+ staff (Office Plus) is a soft hand-off: a specialist call is added to the
         case and logged, but the order carries on in the app */
      if (t.p.n === 2 && !J.ho.staff_16_plus) {
        J.ho.staff_16_plus = 1;
        if (S.rec.ho.indexOf('staff16') < 0) { S.rec.ho.push('staff16'); upd(); }
        logEvent('handoff_requested', { trigger: 'staff_16_plus', soft: true, reason: enKey('big16') });
      }
    }
    if (prev === 'consent' && to === 'kyc') {
      saveConsent();
      logEvent('consent_given', { purpose: CONSENT_PURPOSE, noticeVersion: NOTICE_VERSION, language: LN[S.lang] });
    }
    return r;
  });

  wrap('scan', function (o, args) {
    var r = o.apply(null, args);   /* resolves once the documents are read (true) */
    Promise.resolve(r).then(function (ran) { if (ran) try { logDocs(); } catch (e) {} });
    return r;
  });

  wrap('help', function (o, args) {
    var why = args[0] || 'ask', ex = args[1];
    if (why === 'stall')
      logEvent('stalled', { secondsIdle: Math.round((Date.now() - S.last) / 1000), lastStep: S.scr, simulated: !S.stalled });
    var r = o.apply(null, args), trig = TRIGGER[why] || 'owner_asked';
    if (!J.ho[trig]) {
      J.ho[trig] = 1;
      logEvent('handoff_requested', { trigger: trig, reason: inEnglish(function () {
        return why === 'fail' ? why_() : why === 'gst' ? x('hrgst', x('a' + ex)) : why === 'stall' ? x('hrst') : x('ask'); }) });
    }
    return r;
  });
  function why_() { return window.why(); }

  wrap('render', function (o, args) {
    var r = o.apply(null, args);
    if (S && S.paid && S.scr === 'track' && !J.ordered) {
      J.ordered = 1; var t = tot();
      logEvent('order_placed', { bundle: t.p.name, monthlyPrice: t.m, installSlot: new Date(TODAY.getTime() + (days() + S.slot) * 864e5).toISOString().slice(0, 10), secondsFromStart: S.done });
    }
    return r;
  });

  count();
})();
