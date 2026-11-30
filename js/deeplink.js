/* Accel Biz: deep link (Task 8).  index.html?lead=K07&step=kyc  opens that applicant at that step.
   Steps: welcome, chat, price, consent, kyc. The advisor answers come from a=XXXX (the owner's
   own answers, from a come-back link) or else the suggested answers (the red-dot chips).
   Consent always comes first (privacy note, section 1), so step=kyc (or pay/track) opens the
   consent screen: one tick and "I agree" and the owner is on the documents screen.
   Loaded last, after the main script and events.js. */
(function () {
  'use strict';
  try {
    var q = new URLSearchParams(location.search), id = (q.get('lead') || '').toUpperCase(), step = (q.get('step') || 'welcome').toLowerCase();
    var a = D.apps.find(function (y) { return y.id === id; });
    if (!a) return;
    fresh(a);
    var order = ['welcome', 'chat', 'price', 'consent'], target = order.indexOf(step);
    if (target < 0) target = ['kyc', 'pay', 'track'].indexOf(step) >= 0 ? 3 : 0;
    if (target >= 1) go('chat');
    if (target >= 2) {
      /* a=0110: the owner's own four answers (from a resume link); otherwise the suggested ones */
      var ans = (q.get('a') || '').split('').map(Number), lim = OPT.map(function (r) { return r.length; }), N = OPT.length;
      if (ans.length === 4) ans.push(sug(4));   /* a link made before the locations question */
      for (var i = 0; i < N; i++) S.ans[i] = ans.length === N && ans[i] >= 0 && ans[i] < lim[i] ? ans[i] : sug(i);
      tap(); go('price');
    }
    if (target >= 3) go('consent');
  } catch (e) { console.warn('deep link:', e); }
})();
