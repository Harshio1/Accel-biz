/* Accel Biz: all ten languages on the welcome screen work.
   The app keeps its text in K as "English|Hindi|Marathi|Tamil". This file:
     - adds Kannada, Gujarati, Telugu, Bengali, Punjabi and Malayalam (js/lang/<code>.js) as positions 4 to 9;
     - fills in Hindi, Marathi and Tamil for the text added later in English only (js/lang/extra.js);
     - registers each language for dates (LOC), the AI advisor (LNAME) and the language index (LI).
   A translation that loses a {0}-style placeholder is skipped (English is shown), so a slip can
   never break a sentence. Loaded after genai.js and voice.js, which add their own keys to K. */
(function () {
  'use strict';
  var T = window.I18N || {};
  var ADD = [['kn', 'kn-IN', 'Kannada'], ['gu', 'gu-IN', 'Gujarati'], ['te', 'te-IN', 'Telugu'],
             ['bn', 'bn-IN', 'Bengali'], ['pa', 'pa-IN', 'Punjabi'], ['ml', 'ml-IN', 'Malayalam']];
  /* a browser without month names for a language prints "M07"; then show dates in English */
  var canDate = function (loc) { try { return !/M\d/.test(new Date(2026, 6, 20).toLocaleDateString(loc, { month: 'short' })); } catch (e) { return false; } };
  ADD.forEach(function (l, i) { LI[l[0]] = 4 + i; LOC[4 + i] = canDate(l[1]) ? l[1] : 'en-IN'; LNAME[l[0]] = l[2]; });
  var ORDER = ['en', 'hi', 'mr', 'ta'].concat(ADD.map(function (l) { return l[0]; }));

  var holes = function (s) { return (String(s).match(/\{\d\}/g) || []).sort().join(); };
  var bad = [];
  Object.keys(K).forEach(function (k) {
    var p = K[k].split('|'), en = p[0];
    var out = ORDER.map(function (code, i) {
      if (i === 0) return en;
      if (i < 4 && p.length >= 4) return p[i];            /* Hindi, Marathi, Tamil already in index.html */
      var t = T[code] && T[code][k];
      if (t != null && holes(t) === holes(en)) return t;
      if (t != null) bad.push(code + '.' + k);
      return en;
    });
    K[k] = out.join('|');
  });
  if (bad.length) console.warn('Accel i18n: kept English where a placeholder was missing:', bad.join(', '));

  /* which keys still show English in each language (for checking): accelI18nGaps() in the console */
  window.accelI18nGaps = function () {
    var r = {};
    ORDER.slice(1).forEach(function (code, j) {
      r[code] = Object.keys(K).filter(function (k) { var p = K[k].split('|'); return p[j + 1] === p[0] && !/^[\d+\-–\s]*$/.test(p[0]) && !/^(WhatsApp|WhatsApp Business)$/.test(p[0]); });
    });
    return r;
  };
})();
