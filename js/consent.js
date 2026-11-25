/* Accel Biz: withdraw consent (privacy note, sections 1 and 6) and cancel plan.
   Before payment, the documents and payment screens show "Withdraw consent and delete my
   documents". After payment that option is gone; the tracker shows "Cancel plan" instead, which
   asks why (pick one reason), then shows a thank-you. Withdrawing:
     - stops using the documents and deletes them from the app at once: the images, everything
       read from them, and the pipeline's cache;
     - records the withdrawal in the consent log (accel_consents) and the console (consent_withdrawn);
     - before payment: goes back to the consent screen; the owner can consent again and upload again;
     - after payment: not offered any more (billing and tax records follow Accel's legal retention);
       the owner can cancel the plan instead.
   Prototype: the documents only ever lived in this browser tab, so "delete" here is real for the
   demo; deleting server copies is a design commitment for a real rollout.
   Loaded after events.js. */
(function () {
  'use strict';
  var LN = { en: 'English', hi: 'Hindi', mr: 'Marathi', ta: 'Tamil', kn: 'Kannada', gu: 'Gujarati', te: 'Telugu', bn: 'Bengali', pa: 'Punjabi', ml: 'Malayalam' };

  window.consentLink = function () {
    var s = S.scr, h = '';
    if (s === 'consent' && S.wdNote) h += '<div class="card" style="border-color:var(--ok)"><span class="m" style="color:var(--ok)">' + x('wdd') + '</span></div>';
    /* before payment only: withdraw consent */
    if (S.rec.consent && !S.paid && ['kyc', 'pay'].indexOf(s) >= 0 && !S.reading) {
      h += '<button class="lnk" style="font-size:12px;color:var(--gr);text-decoration:underline" onclick="wdAsk()">' + x('wd') + '</button>';
    }
    /* after payment: cancel the plan */
    if (S.paid && s === 'track') {
      if (S.cancelled) h += '<div class="card" style="border-color:var(--red)"><b>' + x('cnd') + '</b><br><span class="m">' + x('cntb') + '</span></div>';
      else h += '<button class="lnk" style="font-size:12px;color:var(--gr);text-decoration:underline" onclick="cancelAsk()">' + x('cnl') + '</button>';
    }
    /* "Need a person? Talk to us" on every screen. Not where the footer already offers it
       (the tracker, and a failed document check), and not while documents are being read. */
    var kycFailed = s === 'kyc' && S.run > 0 && !S.reading && S.run >= checks().length && checks().some(function (c) { return c.s === 'no'; });
    if (['welcome', 'chat', 'price', 'consent', 'kyc', 'pay'].indexOf(s) >= 0 && !kycFailed && !S.reading)
      h += '<div style="text-align:center;margin:12px 0 2px"><button class="chip" style="border-color:var(--red);color:var(--red);font-weight:bold" onclick="help(\'ask\')">🙋 ' + x('need') + '</button></div>';
    return h;
  };

  window.wdAsk = function () {
    tap();
    $('sh').innerHTML = '<h2>' + x('wdt') + '</h2><p class="m">' + x('wdb') + '</p>' + (S.paid ? '<p class="m">' + x('wdo') + '</p>' : '') +
      '<button class="btn" onclick="wdDo()">' + x('wdy') + '</button><button class="lnk" onclick="$(\'sheet\').style.display=\'none\'">' + x('wdn') + '</button>';
    $('sheet').style.display = 'flex';
  };

  window.wdDo = function () {
    tap();
    var step = S.scr;
    /* delete the documents and everything read from them */
    Object.keys(S.view || {}).forEach(function (d) { try { URL.revokeObjectURL(S.view[d]); } catch (e) {} });
    S.src = { gst: null, udyam: null, id: null, bill: null };
    S.scanId = (S.scanId || 0) + 1; S.res = {}; S.resOf = {}; S.view = {}; S.run = 0; S.reading = 0; S.fails = 0; S.ver = false; S.pf = 0; S.again = null;
    try { KYC.forget(); } catch (e) {}
    S.rec.consent = 0; S.wd = 1; S.wdNote = 1;
    /* record it */
    try {
      var list = readAccelList('accel_consents');
      list.push({ caseId: S.a.id, action: 'withdrawn', purpose: window.CONSENT_PURPOSE, noticeVersion: window.NOTICE_VERSION, language: LN[S.lang] || 'English', ts: new Date().toISOString() });
      writeAccelList('accel_consents', list);
    } catch (e) {}
    try { logEvent('consent_withdrawn', { documentsDeleted: true, afterOrder: !!S.paid, lastStep: step }); } catch (e) {}
    $('sheet').style.display = 'none';
    if (!S.paid) S.scr = 'consent';
    render();
  };

  /* ---- cancel plan (after payment): ask why, then thank ---- */
  Object.assign(K, {
    cnl: 'Cancel plan',
    cnt: 'Why do you want to cancel?',
    cnb: 'Pick the one that fits best. It helps us improve.',
    cn1: 'It costs too much',
    cn2: 'I do not need it right now',
    cn3: 'Setup is taking too long',
    cn4: 'I found another provider',
    cn5: 'I ordered by mistake',
    cn6: 'Something else',
    cny: 'Cancel my plan',
    cnk: 'Keep my plan',
    cnh: 'Thank you',
    cntb: 'Your plan is cancelled. Thanks for telling us why; we will use it to improve.',
    cnd: 'Plan cancelled',
    cnc: 'Close'
  });
  var CN_REASONS = ['too_expensive', 'not_needed_now', 'setup_too_slow', 'found_other_provider', 'ordered_by_mistake', 'other'];

  function cnPaint() {
    var h = '<h2>' + x('cnt') + '</h2><p class="m">' + x('cnb') + '</p><div class="chips" style="flex-direction:column;align-items:stretch">';
    for (var i = 0; i < CN_REASONS.length; i++) {
      var on = S.cnWhy === i;
      h += '<span class="chip" style="text-align:left;' + (on ? 'border-color:var(--red);font-weight:bold' : '') + '" onclick="cancelPick(' + i + ')">' + (on ? '● ' : '○ ') + x('cn' + (i + 1)) + '</span>';
    }
    h += '</div><button class="btn" ' + (S.cnWhy == null ? 'disabled style="opacity:.5"' : '') + ' onclick="cancelDo()">' + x('cny') + '</button>' +
         '<button class="lnk" onclick="$(\'sheet\').style.display=\'none\'">' + x('cnk') + '</button>';
    $('sh').innerHTML = h;
  }

  window.cancelAsk = function () {
    tap();
    S.cnWhy = null;
    cnPaint();
    $('sheet').style.display = 'flex';
  };

  window.cancelPick = function (i) { S.cnWhy = i; cnPaint(); };

  window.cancelDo = function () {
    if (S.cnWhy == null) return;
    tap();
    var why = CN_REASONS[S.cnWhy];
    S.cancelled = 1; S.rec.cancelled = 1; S.rec.cancelWhy = why;
    try { logEvent('plan_cancelled', { reason: why, afterOrder: true, lastStep: S.scr }); } catch (e) {}
    $('sh').innerHTML = '<h2>' + x('cnh') + '</h2><p class="m">' + x('cntb') + '</p><button class="btn" onclick="$(\'sheet\').style.display=\'none\'">' + x('cnc') + '</button>';
    render();
  };

  /* consenting again: the sample flow "uploads" the applicant's specimen images again */
  var origGo = window.go;
  window.go = function (to) {
    var prev = S.scr;
    if (prev === 'consent' && to === 'kyc' && S.wd) { S.src = kycInit(S.a); S.wd = 0; S.wdNote = 0; }
    return origGo.apply(null, arguments);
  };
})();
