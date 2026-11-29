/* Accel Biz: the advisor's rules engine (Task 1). AI for language, rules for money.
   The AI (or the offline reader) only turns the owner's words into answers. This file turns the
   answers into a bundle and one monthly price, from the case catalogue (js/catalogue.js), and
   applies every catalogue rule: city tier, minimum staff, minimum sites, GST required, and
   "needs one of these connections in the bundle".

   Four bundle families, matching what activated customers of each segment bought (smb_leads.csv):
     Shop Starter     micro retail and services, one location   (median spend of buyers ₹2,480)
     Office Lite/Standard/Plus  professional offices            (₹6,580)
     Factory Connect  workshops and small manufacturers         (₹15,910)
     Multi-site Pro   3 or more locations, priced per location  (₹28,080)

   Answers (S.ans): 0 business type, 1 staff band, 2 phone numbers, 3 GST, 4 number of locations.
   Loaded right after the main script and before events.js / genai.js / i18n.js, which use
   plan(), tot(), days(), ADD and K. Replaces the old staff-only plan() in index.html. */

/* the fifth question: how many locations */
OPT.push(['o4a', 'o4b', 'o4c', 'o4d', 'o4e']);
var SITE_BAND = [[1, 1], [2, 2], [3, 5], [6, 10], [11, 999]];
function siteBand(n) { for (var i = 0; i < SITE_BAND.length; i++) if (n >= SITE_BAND[i][0] && n <= SITE_BAND[i][1]) return i; return 0; }

Object.assign(K, {
  hi: 'Hi! Five quick questions and you get your plan and price.|नमस्ते! 5 छोटे सवाल, फिर आपका सही प्लान और कीमत।|नमस्कार! ५ छोटे प्रश्न, मग तुमचा योग्य प्लॅन आणि किंमत.|வணக்கம்! 5 சிறிய கேள்விகள், பிறகு உங்கள் திட்டமும் விலையும்.',
  q4: 'How many locations do you run (shops, branches, sites)?|आपकी कितनी जगहें हैं (दुकानें, ब्रांच, साइट)?|तुमच्या किती जागा आहेत (दुकाने, शाखा, साइट)?|உங்களுக்கு எத்தனை இடங்கள் உள்ளன (கடைகள், கிளைகள், தளங்கள்)?',
  o4a: '1', o4b: '2', o4c: '3–5', o4d: '6–10', o4e: '11+',
  wS1: 'Fibre 100 at the shop: enough for billing, UPI and Wi-Fi|दुकान पर फ़ाइबर 100: बिलिंग, UPI और Wi-Fi के लिए काफ़ी|दुकानात फायबर 100: बिलिंग, UPI आणि Wi-Fi साठी पुरेसे|கடையில் ஃபைபர் 100: பில்லிங், UPI, Wi-Fi-க்கு போதும்',
  wS2: 'Fibre 300 for a busy shop floor|व्यस्त दुकान के लिए फ़ाइबर 300|गर्दीच्या दुकानासाठी फायबर 300|பரபரப்பான கடைக்கு ஃபைபர் 300',
  wPOS: 'Billing and UPI at the counter, GST-ready bills|काउंटर पर बिलिंग और UPI, GST वाले बिल|काउंटरवर बिलिंग आणि UPI, GST बिले|கவுண்டரில் பில்லிங் மற்றும் UPI, GST பில்கள்',
  wM1: 'Leased line: guaranteed speed for machines and orders|लीज़्ड लाइन: मशीनों और ऑर्डर के लिए पक्की स्पीड|लीज्ड लाइन: मशीन आणि ऑर्डरसाठी हमखास वेग|லீஸ்டு லைன்: இயந்திரங்கள், ஆர்டர்களுக்கு உறுதியான வேகம்',
  wM1f: 'Fibre 300 for the workshop (a leased line needs GST and 10+ staff)|वर्कशॉप के लिए फ़ाइबर 300 (लीज़्ड लाइन के लिए GST और 10+ लोग चाहिए)|वर्कशॉपसाठी फायबर 300 (लीज्ड लाइनसाठी GST आणि १०+ लोक हवेत)|பட்டறைக்கு ஃபைபர் 300 (லீஸ்டு லைனுக்கு GST, 10+ பேர் தேவை)',
  wFW: 'Managed firewall to keep the plant network safe|प्लांट नेटवर्क की सुरक्षा के लिए मैनेज्ड फ़ायरवॉल|प्लांट नेटवर्क सुरक्षित ठेवण्यासाठी मॅनेज्ड फायरवॉल|ஆலை நெட்வொர்க் பாதுகாப்புக்கு நிர்வகிக்கப்பட்ட ஃபயர்வால்',
  wSite: 'Fibre at each of your {0} locations|आपकी सभी {0} जगहों पर फ़ाइबर|तुमच्या सर्व {0} जागांवर फायबर|உங்கள் {0} இடங்களிலும் ஃபைபர்',
  wFo: 'Backup 4G/5G at every location, so billing never stops|हर जगह बैकअप 4G/5G, ताकि बिलिंग कभी न रुके|प्रत्येक जागी बॅकअप 4G/5G, बिलिंग कधीच थांबत नाही|ஒவ்வொரு இடத்திலும் பேக்கப் 4G/5G, பில்லிங் நிற்காது',
  wMl: 'One business line per location manager|हर जगह के मैनेजर के लिए एक बिज़नेस लाइन|प्रत्येक जागेच्या व्यवस्थापकासाठी एक बिझनेस लाइन|ஒவ்வொரு இட மேலாளருக்கும் ஒரு பிசினஸ் லைன்',
  wPOSm: 'Billing at every counter, one dashboard for all locations|हर काउंटर पर बिलिंग, सभी जगहों के लिए एक डैशबोर्ड|प्रत्येक काउंटरवर बिलिंग, सर्व जागांसाठी एक डॅशबोर्ड|ஒவ்வொரு கவுண்டரிலும் பில்லிங், எல்லா இடங்களுக்கும் ஒரு டாஷ்போர்டு',
  aP23: 'Cloud CCTV cameras|क्लाउड CCTV कैमरे|क्लाउड CCTV कॅमेरे|கிளவுட் CCTV கேமராக்கள்',
  aP24: 'Machine monitoring sensors|मशीन मॉनिटरिंग सेंसर|मशीन मॉनिटरिंग सेन्सर|இயந்திர கண்காணிப்பு சென்சார்கள்',
  aP10: 'Managed SD-WAN (all locations as one network)|मैनेज्ड SD-WAN (सभी जगहें एक नेटवर्क में)|मॅनेज्ड SD-WAN (सर्व जागा एका नेटवर्कमध्ये)|நிர்வகிக்கப்பட்ட SD-WAN (எல்லா இடங்களும் ஒரே நெட்வொர்க்)',
  aP25: 'Fleet tracker for delivery vehicles|डिलीवरी वाहनों के लिए फ़्लीट ट्रैकर|डिलिव्हरी वाहनांसाठी फ्लीट ट्रॅकर|டெலிவரி வாகனங்களுக்கு ஃப்ளீட் டிராக்கர்'
});

/* the same new text in the six other languages (js/i18n.js merges them; English shows if one is missing) */
(function () {
  var T = window.I18N = window.I18N || {}, add = function (c, o) { T[c] = T[c] || {}; Object.keys(o).forEach(function (k) { if (T[c][k] == null || k === 'hi') T[c][k] = o[k]; }); };
  add('kn', { hi: 'ನಮಸ್ಕಾರ! ಐದು ಸಣ್ಣ ಪ್ರಶ್ನೆಗಳು, ನಂತರ ನಿಮ್ಮ ಪ್ಲಾನ್ ಮತ್ತು ಬೆಲೆ.', q4: 'ನಿಮಗೆ ಎಷ್ಟು ಸ್ಥಳಗಳಿವೆ (ಅಂಗಡಿಗಳು, ಶಾಖೆಗಳು, ಸೈಟ್‌ಗಳು)?', aP23: 'ಕ್ಲೌಡ್ CCTV ಕ್ಯಾಮೆರಾಗಳು', wSite: 'ನಿಮ್ಮ ಎಲ್ಲಾ {0} ಸ್ಥಳಗಳಲ್ಲಿ ಫೈಬರ್' });
  add('gu', { hi: 'નમસ્તે! પાંચ ઝડપી પ્રશ્નો, પછી તમારો પ્લાન અને કિંમત.', q4: 'તમારી કેટલી જગ્યાઓ છે (દુકાનો, શાખાઓ, સાઇટ)?', aP23: 'ક્લાઉડ CCTV કેમેરા', wSite: 'તમારી બધી {0} જગ્યાઓ પર ફાઇબર' });
  add('te', { hi: 'నమస్తే! ఐదు చిన్న ప్రశ్నలు, తర్వాత మీ ప్లాన్ మరియు ధర.', q4: 'మీకు ఎన్ని చోట్ల వ్యాపారం ఉంది (షాపులు, బ్రాంచ్‌లు, సైట్‌లు)?', aP23: 'క్లౌడ్ CCTV కెమెరాలు', wSite: 'మీ అన్ని {0} చోట్లా ఫైబర్' });
  add('bn', { hi: 'নমস্কার! পাঁচটি ছোট প্রশ্ন, তারপর আপনার প্ল্যান আর দাম।', q4: 'আপনার কতগুলো জায়গা আছে (দোকান, শাখা, সাইট)?', aP23: 'ক্লাউড CCTV ক্যামেরা', wSite: 'আপনার সব {0}টি জায়গায় ফাইবার' });
  add('pa', { hi: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਪੰਜ ਛੋਟੇ ਸਵਾਲ, ਫਿਰ ਤੁਹਾਡਾ ਪਲਾਨ ਅਤੇ ਕੀਮਤ।', q4: 'ਤੁਹਾਡੀਆਂ ਕਿੰਨੀਆਂ ਥਾਵਾਂ ਹਨ (ਦੁਕਾਨਾਂ, ਬ੍ਰਾਂਚਾਂ, ਸਾਈਟਾਂ)?', aP23: 'ਕਲਾਉਡ CCTV ਕੈਮਰੇ', wSite: 'ਤੁਹਾਡੀਆਂ ਸਾਰੀਆਂ {0} ਥਾਵਾਂ ਤੇ ਫਾਈਬਰ' });
  add('ml', { hi: 'നമസ്കാരം! അഞ്ച് ചെറിയ ചോദ്യങ്ങൾ, പിന്നെ നിങ്ങളുടെ പ്ലാനും വിലയും.', q4: 'നിങ്ങൾക്ക് എത്ര സ്ഥലങ്ങളുണ്ട് (കടകൾ, ശാഖകൾ, സൈറ്റുകൾ)?', aP23: 'ക്ലൗഡ് CCTV ക്യാമറകൾ', wSite: 'നിങ്ങളുടെ എല്ലാ {0} സ്ഥലങ്ങളിലും ഫൈബർ' });
})();

var ADD = [];   /* this plan's add-ons, [id, monthly, setup, needsVerifiedGst, minStaff, qty]; read by events.js and genai.js */

var ADV = (function () {
  var C = {};
  (window.CATALOGUE || []).forEach(function (c) { C[c.id] = c; });
  /* why a product cannot be in this bundle, or '' when every catalogue rule passes */
  function rule(id, ctx, have, ignoreGst) {
    var c = C[id];
    if (!c) return 'not in catalogue';
    if (c.tiers.indexOf(ctx.tier) < 0) return 'not sold in Tier ' + ctx.tier + ' cities';
    if (ctx.emp < c.minEmp) return 'needs ' + c.minEmp + '+ staff';
    if (ctx.sites < c.minSites) return 'needs ' + c.minSites + '+ locations';
    if (!ignoreGst && c.gst && !ctx.gst) return 'needs a GST number';
    if (c.oneOf.length && !c.oneOf.some(function (p) { return have.indexOf(p) >= 0; })) return 'needs a fixed connection in the bundle';
    return '';
  }
  return { C: C, rule: rule };
})();

/* the business in numbers: from the owner's answers, or the lead record when the answer agrees with it */
function advCtx() {
  var a = S.a, n = S.ans[1] == null ? (a.emp <= 8 ? 0 : a.emp <= 15 ? 1 : 2) : S.ans[1];
  var band = [[1, 8], [9, 15], [16, 9999]][n], inBand = function (v) { return v >= band[0] && v <= band[1]; };
  var emp = S.nemp && inBand(S.nemp) ? S.nemp : inBand(a.emp) ? a.emp : [5, 12, 20][n];   /* the owner's own number first */
  var sb = S.ans[4] == null ? siteBand(a.sites || 1) : S.ans[4], sr = SITE_BAND[sb];
  var known = S.nsites || a.sites || 1, sites = known >= sr[0] && known <= sr[1] ? known : sr[0];
  var kind = S.ans[0] == null ? sug(0) : S.ans[0];
  return { n: n, emp: emp, sites: sites, tier: a.tier || 2, gst: S.ans[3] == 0, kind: kind,
           ln: S.ans[2] == null ? 2 : S.ans[2] + 1,
           seg: sites >= 3 ? 'multi' : kind == 4 ? 'mfg' : kind == 3 ? 'micro' : 'office' };
}

function plan() {
  var c = advCtx(), n = c.n, it = [], have = [], skipped = [];
  function P(id, q, why, wa) {
    var r = ADV.rule(id, c, have);
    if (r) { skipped.push(id + ': ' + r); return false; }
    var p = ADV.C[id];
    it.push({ n: p.name, q: q, p: p.min, id: id, why: why, wa: wa }); have.push(id); return true;
  }
  var name;
  if (c.seg === 'micro') {
    name = 'Shop Starter';
    P(n ? 'P02' : 'P01', c.sites, n ? 'wS2' : 'wS1');
    P('P07', c.ln, 'w4');
    P('P19', [1, 2, 3][n], 'wPOS');
  } else if (c.seg === 'mfg') {
    name = 'Factory Connect';
    if (!P('P05', 1, 'wM1')) P('P02', c.sites, 'wM1f');
    P('P08', c.ln, 'w2p');
    P('P16', [5, 10, 20][n], 'w5', [5, 10, 20][n]);
    P('P20', [5, 10, 20][n], 'w6');
    P('P21', 1, 'wFW');
  } else if (c.seg === 'multi') {
    name = 'Multi-site Pro';
    P(c.emp / c.sites > 8 ? 'P02' : 'P01', c.sites, 'wSite', c.sites);
    P('P09', c.sites, 'wFo');
    P('P08', Math.max(c.ln, c.sites), 'wMl');
    P('P16', [5, 10, 20][n], 'w5', [5, 10, 20][n]);
    /* billing counters for shops and hospitality, even when the AI files a hotel under "travel" */
    if (c.kind == 3 || /hotel|restaurant|cafe|bakery|retail|store|outlet|supermarket|pharmacy/i.test((S.a.type || '') + ' ' + (S.aiTxt || ''))) P('P19', c.sites, 'wPOSm');
  } else {
    /* professional offices: the original three tiers, now with one connection per office */
    name = ['Office Lite', 'Office Standard', 'Office Plus'][n];
    if (n == 2) { if (!(c.gst && P('P03', c.sites, 'w1g'))) P('P02', c.sites, c.tier == 2 ? 'w1t' : 'w1h'); P('P08', c.ln, 'w2p'); }
    else { P(n ? 'P02' : 'P01', c.sites, c.sites > 1 ? 'wSite' : n ? 'w3a' : 'w3b', c.sites); P('P07', c.ln, 'w4'); }
    var u = [5, 10, 20][n]; P('P16', u, 'w5', u); if (n) P('P20', [0, 10, 20][n], 'w6'); if (n == 2) P('P17', 1, 'w7');
  }

  /* add-ons for this kind of business, each checked against the catalogue rules (GST ones lock until verified) */
  var N = c.sites, list = {
    micro: [['P23', 4], ['P22', 1], ['P15', 1], ['P18', 1], ['P09', 1], ['P14', 1]],
    office: [['P17', 1], ['P11', 1], ['P09', N], ['P22', N], ['P18', 1], ['P15', 1], ['P14', 1], ['P13', 1], ['P21', 1]],
    mfg: [['P23', 4], ['P24', 5], ['P17', 1], ['P09', 1], ['P11', 1], ['P25', 2], ['P15', 1]],
    multi: [['P10', N], ['P23', 2 * N], ['P22', N], ['P21', N], ['P15', 1], ['P13', 1], ['P17', 1], ['P25', 2]]
  }[c.seg];
  ADD.length = 0;
  list.forEach(function (y) {
    var id = y[0], p = ADV.C[id];
    if (have.indexOf(id) >= 0 || ADV.rule(id, c, have, true) || !K['a' + id]) return;
    ADD.push([id, p.min * y[1], setupFor(id, y[1]), p.gst ? 1 : 0, p.minEmp, y[1]]);
  });
  return { n: n, name: name, seg: c.seg, sites: c.sites, it: it, base: it.reduce(function (s, i) { return s + i.p * i.q; }, 0), gst: c.gst, skipped: skipped };
}

function addons() {
  plan();
  return ADD.map(function (y) {
    var lk = y[3] && !S.ver, on = S.add[y[0]] && !lk;
    var why = window.addonWhy ? addonWhy(y) : '';
    return '<div class="tg"><span>' + (y[5] > 1 ? y[5] + ' × ' : '') + x('a' + y[0]) + ' <small class="m">' + R(y[1]) + x('mo') + (y[2] ? ' + ' + R(y[2]) + ' ' + x('su') : '') + '</small>' +
      (why ? '<br><small class="m" style="display:block;margin-top:3px">💡 ' + why + '</small>' : '') +
      (lk ? '<br><small class="m">' + x('lock') + '</small>' + (noGst() ? '<br><small class="m" style="color:var(--red)">' + x('lockp') + '</small>' : '') : '') +
      '</span><div class="sw ' + (on ? 'on' : '') + ' ' + (lk ? 'lk' : '') + '" onclick="' + (lk ? "lk('" + y[0] + "')" : "tg('" + y[0] + "')") + '"></div></div>';
  }).join('');
}

/* one-time setup: charged per location or counter for those products, otherwise once */
function setupFor(id, q) { var c = ADV.C[id]; return (c.setup || 0) * (/per (site|counter)/.test(c.unit) ? q : 1); }

function tot() {
  var p = plan(), m = p.base, s = p.it.reduce(function (t, i) { return t + setupFor(i.id, i.q); }, 0);
  ADD.forEach(function (y) { if (S.add[y[0]] && !(y[3] && !S.ver)) { m += y[1]; s += y[2]; } });
  return { m: m, s: s, p: p };
}

function days() {
  var p = plan();
  return Math.max.apply(null, p.it.map(function (i) { return ADV.C[i.id].days; })
    .concat(ADD.filter(function (y) { return S.add[y[0]]; }).map(function (y) { return ADV.C[y[0]].days; })));
}

/* what the owner said they need, turned into add-ons switched on for them (they can switch them off) */
function advNeeds(tx) {
  tx = String(tx || '').toLowerCase(); var o = [];
  if (/cctv|camera|security cam|surveillance/.test(tx)) o.push('P23');
  if (/whatsapp/.test(tx)) o.push('P15');
  if (/wi-?fi|guest/.test(tx)) o.push('P22');
  if (/website|domain|online presence/.test(tx)) o.push('P18');
  if (/power cut|never (go )?down|backup internet|failover|always on/.test(tx)) o.push('P09');
  if (/sd-?wan|one network|connect (all|every)/.test(tx)) o.push('P10');
  if (/toll.?free/.test(tx)) o.push('P13');
  if (/machine|sensor|iot/.test(tx)) o.push('P24');
  if (/fleet|vehicle|van|truck|delivery bike/.test(tx)) o.push('P25');
  if (/firewall/.test(tx)) o.push('P21');
  if (/static ip/.test(tx)) o.push('P11');
  if (/sms/.test(tx)) o.push('P14');
  return o;
}

/* the first screen is drawn before this file loads; draw it again so it shows the five-question greeting */
try { if (typeof S !== 'undefined' && S) render(); } catch (e) {}
