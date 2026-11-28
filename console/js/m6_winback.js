/* ===== 6. Smart Win-back Campaigns ===== */
const WBK = { reason: 'all', seg: 'All', sel: new Set(), prev: null, lang: 'auto', chan: 'WhatsApp', camps: [], seq: 1, shown: 25 };
const LANGS = ['English', 'Hindi', 'Marathi', 'Tamil'];
const MSG = {
  unreach: ['Hi {name}, this is Accel Biz. We could not reach you about internet for {biz}. Reply with a good time and we will call, or finish in about 10 minutes on your phone: {link}',
    'नमस्ते {name}, मैं Accel Biz से हूँ। {biz} के इंटरनेट के बारे में हम आपसे बात नहीं कर पाए। अपना समय बताइए, हम कॉल करेंगे, या फ़ोन पर लगभग 10 मिनट में पूरा करें: {link}',
    'नमस्कार {name}, Accel Biz कडून. {biz} च्या इंटरनेटबद्दल आम्ही तुमच्याशी संपर्क करू शकलो नाही. सोयीची वेळ कळवा, आम्ही फोन करू, किंवा फोनवर सुमारे १० मिनिटांत पूर्ण करा: {link}',
    'வணக்கம் {name}, Accel Biz-இலிருந்து. {biz} இணைய இணைப்பு பற்றி உங்களை அடைய முடியவில்லை. வசதியான நேரத்தைச் சொல்லுங்கள், அழைக்கிறோம்; அல்லது போனில் சுமார் 10 நிமிடத்தில் முடிக்கலாம்: {link}'],
  novisit: ['Hi {name}, no visit is needed any more. You can pick your Accel Biz plan for {biz} on your phone in about 10 minutes, and a person helps only if you want: {link}',
    'नमस्ते {name}, अब विज़िट की ज़रूरत नहीं। {biz} के लिए Accel Biz प्लान फ़ोन पर लगभग 10 मिनट में चुनें; ज़रूरत हो तो ही कोई व्यक्ति मदद करेगा: {link}',
    'नमस्कार {name}, आता भेटीची गरज नाही. {biz} साठी Accel Biz प्लॅन फोनवर सुमारे १० मिनिटांत निवडा; हवे असेल तेव्हाच व्यक्ती मदत करेल: {link}',
    'வணக்கம் {name}, இனி நேரில் வருகை தேவையில்லை. {biz}க்கான Accel Biz திட்டத்தை போனில் சுமார் 10 நிமிடத்தில் தேர்வு செய்யுங்கள்; தேவைப்பட்டால் மட்டுமே ஒருவர் உதவுவார்: {link}'],
  price: ['Hi {name}, your plan for {biz} is {price} a month with ₹0 setup and one clear bill. Shall we re-check the add-ons so you pay only for what you use? {link}',
    'नमस्ते {name}, {biz} के लिए आपका प्लान {price}/माह है, सेटअप ₹0 और एक साफ़ बिल। ऐड-ऑन दोबारा देखें ताकि आप सिर्फ़ ज़रूरी चीज़ों का भुगतान करें? {link}',
    'नमस्कार {name}, {biz} साठी तुमचा प्लॅन {price}/महिना आहे, सेटअप ₹0 आणि एकच स्पष्ट बिल. अॅड-ऑन पुन्हा पाहूया का, म्हणजे फक्त गरजेच्या गोष्टींचे पैसे द्याल? {link}',
    'வணக்கம் {name}, {biz}க்கான உங்கள் திட்டம் மாதம் {price}, அமைப்புக் கட்டணம் ₹0, தெளிவான ஒரே பில். தேவையானவற்றுக்கு மட்டும் செலுத்த கூடுதல் வசதிகளை மீண்டும் பார்க்கலாமா? {link}'],
  slowq: ['Hi {name}, sorry for the wait on your quote. Your price for {biz} is ready: {price} a month, no hidden charges. See it here: {link}',
    'नमस्ते {name}, कोटेशन में देरी के लिए क्षमा करें। {biz} का आपका मूल्य तैयार है: {price}/माह, कोई छिपा शुल्क नहीं। यहाँ देखें: {link}',
    'नमस्कार {name}, कोटेशनला उशीर झाल्याबद्दल क्षमस्व. {biz} साठी तुमची किंमत तयार आहे: {price}/महिना, कोणतेही छुपे शुल्क नाही. येथे पाहा: {link}',
    'வணக்கம் {name}, விலைப்புள்ளி தாமதமானதற்கு வருந்துகிறோம். {biz}க்கான உங்கள் விலை தயார்: மாதம் {price}, மறைமுகக் கட்டணம் இல்லை. இங்கே பாருங்கள்: {link}'],
  paper: ['Hi {name}, your documents for {biz} are almost done. One fix is left: {fix}. Do it here: {link}',
    'नमस्ते {name}, {biz} के आपके दस्तावेज़ लगभग पूरे हैं। बस एक सुधार बाकी है: {fix}। यहाँ करें: {link}',
    'नमस्कार {name}, {biz} ची तुमची कागदपत्रे जवळजवळ पूर्ण आहेत. फक्त एक दुरुस्ती बाकी आहे: {fix}. येथे करा: {link}',
    'வணக்கம் {name}, {biz}க்கான உங்கள் ஆவணங்கள் கிட்டத்தட்ட முடிந்தன. ஒரு திருத்தம் மட்டுமே மீதம்: {fix}. இங்கே செய்யுங்கள்: {link}'],
  instpay: ['Hi {name}, your Accel Biz order for {biz} is nearly complete. Pay in one step and choose your install slot: {link}',
    'नमस्ते {name}, {biz} का आपका Accel Biz ऑर्डर लगभग पूरा है। एक ही चरण में भुगतान करें और इंस्टॉल का समय चुनें: {link}',
    'नमस्कार {name}, {biz} ची तुमची Accel Biz ऑर्डर जवळजवळ पूर्ण आहे. एकाच पायरीत पेमेंट करा आणि इन्स्टॉलची वेळ निवडा: {link}',
    'வணக்கம் {name}, {biz}க்கான உங்கள் Accel Biz ஆர்டர் கிட்டத்தட்ட முடிந்தது. ஒரே படியில் பணம் செலுத்தி, நிறுவல் நேரத்தைத் தேர்வு செய்யுங்கள்: {link}'],
  other: ['Hi {name}, we would still like to help {biz} with a better connection. Is there anything we can change? Reply here and we will help.',
    'नमस्ते {name}, हम {biz} के लिए बेहतर कनेक्शन देकर मदद करना चाहेंगे। क्या हम कुछ बदल सकते हैं? यहीं जवाब दें, हम मदद करेंगे।',
    'नमस्कार {name}, {biz} साठी चांगले कनेक्शन देऊन मदत करायला आम्हाला आवडेल. काही बदलता येईल का? इथेच उत्तर द्या, आम्ही मदत करू.',
    'வணக்கம் {name}, {biz}க்கு சிறந்த இணைப்பை வழங்க விரும்புகிறோம். நாங்கள் ஏதாவது மாற்ற வேண்டுமா? இங்கே பதிலளியுங்கள், உதவுகிறோம்.']
};
const FIXTXT = {
  gstBlur: ['retake the GST certificate photo in good light', 'GST प्रमाणपत्र की फ़ोटो अच्छी रोशनी में दोबारा लें', 'GST प्रमाणपत्राचा फोटो चांगल्या प्रकाशात पुन्हा घ्या', 'GST சான்றிதழை நல்ல வெளிச்சத்தில் மீண்டும் படம் எடுக்கவும்'],
  gstMismatch: ['upload the GST certificate that matches your GSTIN', 'अपने GSTIN से मेल खाने वाला GST प्रमाणपत्र अपलोड करें', 'तुमच्या GSTIN शी जुळणारे GST प्रमाणपत्र अपलोड करा', 'உங்கள் GSTIN-க்கு பொருந்தும் GST சான்றிதழை பதிவேற்றவும்'],
  gstCancelled: ['share an active GSTIN, as yours shows as cancelled', 'सक्रिय GSTIN साझा करें, आपका GSTIN रद्द दिख रहा है', 'सक्रिय GSTIN द्या, तुमचा GSTIN रद्द दिसत आहे', 'செயலில் உள்ள GSTIN-ஐ வழங்கவும், உங்கள் GSTIN ரத்து செய்யப்பட்டதாகக் காட்டுகிறது'],
  udyam: ['add your Udyam certificate', 'अपना उद्यम प्रमाणपत्र जोड़ें', 'तुमचे उद्यम प्रमाणपत्र जोडा', 'உங்கள் உத்யம் சான்றிதழைச் சேர்க்கவும்'],
  name: ['upload an ID whose name matches the GST certificate', 'GST प्रमाणपत्र के नाम से मेल खाता पहचान पत्र अपलोड करें', 'GST प्रमाणपत्रावरील नावाशी जुळणारे ओळखपत्र अपलोड करा', 'GST சான்றிதழில் உள்ள பெயருக்கு பொருந்தும் அடையாள அட்டையை பதிவேற்றவும்'],
  sign: ['forward this link to your authorised signatory so they can finish it', 'यह लिंक अपने अधिकृत हस्ताक्षरकर्ता को भेजें ताकि वे इसे पूरा कर सकें', 'ही लिंक तुमच्या अधिकृत स्वाक्षरीकर्त्याला पाठवा, म्हणजे ते पूर्ण करू शकतील', 'இந்த இணைப்பை உங்கள் அங்கீகரிக்கப்பட்ட கையொப்பமிடுபவருக்கு அனுப்புங்கள், அவர் முடிக்கலாம்'],
  long: ['pick up where you left off; it takes about 5 minutes on your phone', 'जहाँ छोड़ा था वहीं से शुरू करें; फ़ोन पर लगभग 5 मिनट लगेंगे', 'जिथे थांबलात तिथूनच सुरू करा; फोनवर सुमारे ५ मिनिटे लागतील', 'நிறுத்திய இடத்திலிருந்தே தொடருங்கள்; போனில் சுமார் 5 நிமிடம் ஆகும்'],
  bill: ['upload an address proof from the last 90 days', 'पिछले 90 दिनों का पते का प्रमाण अपलोड करें', 'गेल्या ९० दिवसांतील पत्त्याचा पुरावा अपलोड करा', 'கடந்த 90 நாட்களுக்குள் உள்ள முகவரிச் சான்றை பதிவேற்றவும்']
};
function langIdx(l) { const sel = WBK.lang === 'auto' ? l.lang : WBK.lang; const i = LANGS.indexOf(sel); return i; }
function buildMsg(l) {
  const i = langIdx(l), idx = i < 0 ? 0 : i, fell = i < 0;
  const fixKey = l.attempts && l.attempts.length ? l.attempts[l.attempts.length - 1][0] : 'long';
  /* no contact names in the console's data, so the greeting has no name */
  const raw = MSG[l.reason || 'other'][idx].replace(/ ?\{name\}/, '').replace('{biz}', l.name).replace('{price}', inr(l.mrr)).replace('{fix}', FIXTXT[fixKey][idx]).replace('{link}', 'accelbiz.example/r/' + l.id);
  return { text: raw, lang: LANGS[idx], fell, want: WBK.lang === 'auto' ? l.lang : WBK.lang };
}
function recPotential(l) {
  const rec = RECOVER[l.reason] / 0.30, d = (ASOF - l.lostAt) / DAY, recency = clamp(1 - d / 60, 0.1, 1);
  return 100 * (0.35 * rec + 0.25 * l.pctile + 0.2 * l.stage / 5 + 0.1 * recency + 0.1 * Math.min(1, l.mrr / 12000));
}
LOST.forEach(l => { l.pot = recPotential(l); });
const POT_T = (() => { const a = LOST.filter(l => !l.noMsg).map(l => l.pot).sort((x, y) => x - y); return { h: a[Math.floor(a.length * 0.75)], m: a[Math.floor(a.length * 0.35)] }; })();
const potBand = p => p >= POT_T.h ? 'High' : p >= POT_T.m ? 'Medium' : 'Low';
function wbPool() { return LOST.filter(l => !l.noMsg && !l.inCamp && (WBK.reason === 'all' || l.reason === WBK.reason) && (WBK.seg === 'All' || l.seg === WBK.seg)).sort((a, b) => b.pot - a.pot); }
const CSTAGES = ['Scheduled', 'Sending', 'Delivered', 'Replied', 'Recovered'];
function campCard(c) {
  const sh = c.stage;
  const cnt = [c.n, sh >= 1 ? c.n : 0, sh >= 2 ? c.delivered : 0, sh >= 3 ? c.replied : 0, sh >= 4 ? c.recovered : 0];
  return `<div class="card"><div class="row"><div><h3>${esc(c.name)}</h3><div class="small muted">${c.chan} · ${c.n} leads · ${esc(c.mix)}</div></div><span class="sp"></span>${sh >= 4 ? '<span class="pill p-good">Complete (simulated)</span>' : '<span class="pill p-info">' + CSTAGES[sh] + '</span>'}</div>
  <div class="stepper">${CSTAGES.map((s, i) => `<div class="${i < sh ? 'done' : i === sh ? 'cur' : ''}">${s}<br><b class="mono">${cnt[i] || (i <= sh ? 0 : '–')}</b></div>`).join('')}</div>
  ${sh >= 4 ? `<div class="small">Simulated recovery: <b>${c.recovered}</b> of ${c.n} leads (${pct(c.recovered / c.n, 0)}), about <b>${inr(c.rev)}</b> a month in recurring revenue. This is a model of how the campaign could go, not a forecast.</div>` : '<div class="small muted">Running the simulation…</div>'}</div>`;
}
function wbCamps() { return WBK.camps.length ? `<div class="grid g2">${WBK.camps.slice().reverse().map(campCard).join('')}</div>` : '<div class="empty">No campaigns yet. Select leads above and create one.</div>'; }
MODS.winback = {
  head: () => ({ t: 'Smart Win-back Campaigns', s: 'Lost leads ranked by how recoverable they are, with a personalised message for each drop-off reason in the owner’s language. Nothing is sent: delivery and recovery are simulated.' }),
  render() {
    const pool = wbPool(), opt = LOST.filter(l => l.noMsg).length;
    if (!WBK.prev || !LEAD_BY[WBK.prev]) WBK.prev = pool.length ? pool[0].id : null;
    const pl = WBK.prev ? LEAD_BY[WBK.prev] : null, m = pl ? buildMsg(pl) : null;
    const kp = `<div class="grid g4" style="margin-bottom:14px">
      <div class="card kpi hl"><span class="l">Recoverable pool</span><span class="v">${pool.length}</span><span class="d">dropped with a fixable reason, not yet in a campaign</span></div>
      <div class="card kpi"><span class="l">High potential</span><span class="v">${pool.filter(l => potBand(l.pot) === 'High').length}</span><span class="d">${inr(pool.filter(l => potBand(l.pot) === 'High').reduce((s, l) => s + l.mrr, 0))} monthly value</span></div>
      <div class="card kpi"><span class="l">Excluded from messages</span><span class="v">${opt.toLocaleString('en-IN')}</span><span class="d">wrong number, not interested, price too high, locked in</span></div>
      <div class="card kpi"><span class="l">Selected</span><span class="v" id="wbSelN">${WBK.sel.size}</span><span class="d" id="wbSelV">${inr([...WBK.sel].reduce((s, id) => s + LEAD_BY[id].mrr, 0))} monthly value</span></div></div>`;
    const filt = `<div class="row" style="margin-bottom:10px"><label class="f" style="flex-direction:row;align-items:center;gap:6px">Drop-off reason<select class="sel" data-ch="wbRsn"><option value="all">All reasons</option>${REASONS.map(r => `<option value="${r.k}" ${WBK.reason === r.k ? 'selected' : ''}>${r.n}</option>`).join('')}</select></label>
      <label class="f" style="flex-direction:row;align-items:center;gap:6px">Segment<select class="sel" data-ch="wbSeg"><option>All</option>${SEGS.map(s => `<option ${WBK.seg === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <span class="sp"></span><button class="btn sm" data-act="wbAll">Select all ${pool.length.toLocaleString('en-IN')}</button><button class="btn sm" data-act="wbTop">Select top 25</button><button class="btn sm" data-act="wbClear">Clear</button></div>`;
    const table = `<div class="scroll"><table><thead><tr><th><input type="checkbox" aria-label="Select every lead in this list" data-ch="wbAllBox" ${pool.length && pool.every(l => WBK.sel.has(l.id)) ? 'checked' : ''}></th><th>Lead</th><th>Dropped off because</th><th>Got as far as</th><th class="r">Lost</th><th>Recovery potential</th></tr></thead><tbody>${pool.slice(0, WBK.shown).map(l => `<tr data-row data-act="wbPrev" data-k="${l.id}" class="${l.id === WBK.prev ? 'sel-row' : ''}"><td><input type="checkbox" aria-label="Select ${esc(l.name)}" data-ch="wbTick" data-k="${l.id}" ${WBK.sel.has(l.id) ? 'checked' : ''}></td><td>${leadCell(l)}</td><td class="small">${esc(REASON_BY[l.reason].n)}</td><td class="small">${STAGES[l.stage]}</td><td class="r mono small">${fmtDur(ASOF - l.lostAt)} ago</td><td><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="meter" style="width:70px"><i style="width:${l.pot}%"></i></div><span class="pill ${potBand(l.pot) === 'High' ? 'p-good' : potBand(l.pot) === 'Medium' ? 'p-info' : 'p-low'}">${potBand(l.pot)}</span></div></td></tr>`).join('') || '<tr><td colspan="6" class="empty">No leads match.</td></tr>'}</tbody></table></div>${pool.length > WBK.shown ? '<div class="row" style="margin-top:8px"><button class="btn sm" data-act="wbMore">Show 25 more</button></div>' : ''}`;
    const prev = pl ? `<h2>Message preview</h2><p class="sub">${esc(pl.name)} · ${esc(REASON_BY[pl.reason].n)}</p>
      <div class="row" style="margin-bottom:10px"><label class="f" style="flex-direction:row;align-items:center;gap:6px">Language<select class="sel" data-ch="wbLang"><option value="auto" ${WBK.lang === 'auto' ? 'selected' : ''}>Owner’s preferred (${esc(pl.lang)})</option>${LANGS.map(x => `<option ${WBK.lang === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
      <div class="phone"><div class="bubble" lang="${['en', 'hi', 'mr', 'ta'][LANGS.indexOf(m.lang)]}">${esc(m.text)}</div><div class="tiny muted" style="margin-top:6px">${WBK.chan} · preview only</div></div>
      ${m.fell ? `<p class="small warn" style="margin-top:8px">No reviewed ${esc(m.want)} win-back message yet, so the preview is in English. (The app itself runs in ${esc(m.want)}.)</p>` : ''}
      <p class="small muted" style="margin-top:8px">Built from the recorded reason (“${esc(pl.why)}”)${pl.reason === 'paper' ? ' and the matching fix' : ''}, the business name and an estimated price. No names or ID numbers. Hindi, Marathi and Tamil need a native speaker’s review before real use.</p>
      <div class="divider"></div><h3>Create campaign</h3>
      <div class="row" style="margin:8px 0"><label class="f" style="flex-direction:row;align-items:center;gap:6px">Channel<select class="sel" data-ch="wbChan"><option ${WBK.chan === 'WhatsApp' ? 'selected' : ''}>WhatsApp</option><option ${WBK.chan === 'SMS' ? 'selected' : ''}>SMS</option></select></label><span class="sp"></span><button class="btn pri" id="wbGo" data-act="wbLaunch" ${WBK.sel.size ? '' : 'disabled'}>Launch simulated campaign (${WBK.sel.size})</button></div>` : '<div class="empty">No lead to preview.</div>';
    return kp + `<div class="grid gside"><div class="card"><h2>Lost leads ranked by recovery potential</h2><p class="sub">Potential blends how fixable the reason is, the lead score, how far it got, how recently it was lost and its value.</p>${filt}${table}</div><div class="card" style="align-self:start;position:sticky;top:12px">${prev}</div></div>
      <h2 style="margin:18px 0 8px">Campaign status</h2><div id="wbCamps">${wbCamps()}</div>`;
  }
};
ACT.wbRsn = (d, t) => { WBK.reason = t.value; WBK.shown = 25; render(); };
ACT.wbSeg = (d, t) => { WBK.seg = t.value; WBK.shown = 25; render(); };
ACT.wbLang = (d, t) => { WBK.lang = t.value; render(); };
ACT.wbChan = (d, t) => { WBK.chan = t.value; render(); };
ACT.wbPrev = (d, t, e) => { if (e.target.matches('input')) return; WBK.prev = d.k; render(); };
function wbSelUpdate() { $('#wbSelN').textContent = WBK.sel.size; $('#wbSelV').textContent = inr([...WBK.sel].reduce((s, id) => s + LEAD_BY[id].mrr, 0)) + ' monthly value'; const g = $('#wbGo'); g.textContent = 'Launch simulated campaign (' + WBK.sel.size + ')'; g.disabled = !WBK.sel.size; }
ACT.wbTick = (d, t) => { t.checked ? WBK.sel.add(d.k) : WBK.sel.delete(d.k); wbSelUpdate(); };
ACT.wbAll = () => { wbPool().forEach(l => WBK.sel.add(l.id)); toast(WBK.sel.size.toLocaleString('en-IN') + ' leads selected'); render(); };
ACT.wbAllBox = (d, t) => { const p = wbPool(); if (t.checked) p.forEach(l => WBK.sel.add(l.id)); else p.forEach(l => WBK.sel.delete(l.id)); render(); };
ACT.wbTop = () => { wbPool().slice(0, 25).forEach(l => WBK.sel.add(l.id)); render(); };
ACT.wbClear = () => { WBK.sel.clear(); render(); };
ACT.wbMore = () => { WBK.shown += 25; render(); };
ACT.wbLaunch = () => {
  const ids = [...WBK.sel], ls = ids.map(id => LEAD_BY[id]), wa = WBK.chan === 'WhatsApp';
  let delivered = 0, replied = 0, recovered = 0, rev = 0;
  ls.forEach(l => { l.inCamp = true; if (uiR() < (wa ? 0.94 : 0.88)) { delivered++; if (uiR() < (0.12 + 0.3 * l.pot / 100) * (wa ? 1 : 0.6)) { replied++; if (uiR() < clamp(RECOVER[l.reason] * 2.2, 0.1, 0.8)) { recovered++; rev += l.mrr; } } } });
  const rs = [...new Set(ls.map(l => SHORT[l.reason]))];
  const c = { id: WBK.seq++, name: 'Win-back ' + WBK.seq + ': ' + (rs.length === 1 ? rs[0] : 'mixed reasons'), chan: WBK.chan, n: ls.length, delivered, replied, recovered, rev, stage: 0, mix: rs.slice(0, 3).join(', ') + (rs.length > 3 ? '…' : '') };
  WBK.camps.push(c); WBK.sel.clear(); toast('Campaign created. Delivery is simulated, nothing is sent.'); render();
  const iv = setInterval(() => { c.stage++; if ($('#wbCamps')) $('#wbCamps').innerHTML = wbCamps(); if (c.stage >= 4) clearInterval(iv); }, 1300);
};
