/* Accel Biz: lead-propensity score in the demo.
   Uses the "app" model from analysis/propensity.py (js/propensity_model.js): logistic regression
   trained on April-May 2026 leads using only the fields the sample applicants have in data.js,
   tested once on June leads (AUC in PROPENSITY.test.auc).
   The score is for the company side only: it shows in the operator's left panel and goes to the
   console in the journey_started event. The owner never sees it, and it does not change the
   owner's journey. Routing (who gets a person first) is a decision for the console. */
(function () {
  'use strict';
  var P = window.PROPENSITY;
  if (!P) return;
  var TIER = { high: 'High: person first', medium: 'Medium: self-serve', low: 'Low: self-serve + referral' };

  function row(a) {             /* map a sample applicant to the CSV's field names */
    return {
      business_type: a.type, segment: a.seg, city_tier: String(a.tier), preferred_language: a.lang,
      has_gstin: a.gstin ? 'Y' : 'N', has_udyam: /UDYAM/i.test(a.udyam || '') ? 'Y' : 'N',
      employee_count: a.emp, num_sites: a.sites, monthly_telecom_spend_inr: a.spend
    };
  }
  window.leadScore = function (a) {
    var r = row(a), z = P.w.bias || 0;
    P.cats.forEach(function (c) { z += P.w[c + '=' + r[c]] || 0; });
    P.nums.forEach(function (c) { z += (P.w[c] || 0) * (Math.log1p(+r[c] || 0) - P.mu[c]) / P.sd[c]; });
    var p = 1 / (1 + Math.exp(-z)), tier = p >= P.high ? 'high' : p >= P.low ? 'medium' : 'low';
    return { p: p, pct: Math.round(p * 1000) / 10, tier: tier, label: TIER[tier] };
  };

  /* left panel: a score on each sample applicant, and one line on how it was tested */
  try {
    document.querySelectorAll('#scs .sc').forEach(function (b) {
      var a = D.apps.find(function (y) { return y.id === b.dataset.k; }), s = leadScore(a);
      var col = s.tier === 'high' ? 'var(--ok)' : s.tier === 'low' ? 'var(--gr)' : '#b45309';
      b.querySelector('span').insertAdjacentHTML('beforeend', '<br><span style="color:' + col + ';font-size:11px">Lead score ' + s.pct + '% · ' + s.label + '</span>');
    });
    document.getElementById('scs').insertAdjacentHTML('afterend',
      '<p style="margin:2px 0 8px;font-size:11px">Lead score: chance this lead becomes a customer. Model trained on April–May leads, tested on June leads it never saw (AUC ' +
      P.test.auc + '). Company side only; the owner never sees it. Details in analysis/PROPENSITY.md.</p>');
  } catch (e) {}
})();
