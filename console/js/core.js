/* ===== Core: the case pack's 5,000 leads, live cases from the app, scoring model =====
   History: data/leads.js (built by tools/prepare_data.py from smb_leads.csv). Every lead is closed:
   368 activated, 4,632 dropped. Nothing here is generated or random.
   Live: cases from the customer app, read from localStorage "accel_events" (same browser, same
   address). They are the only "in progress" cases, and feed Live journeys, Next Best Action and Alerts.
   Time: the console's "today" is 15 Jul 2026, the same date the app uses. A live event that happened
   N minutes ago is shown N minutes before 15 Jul 2026 10:30, so history and live cases share one clock. */
const H = 3600e3, DAY = 24 * H;
const ASOF = Date.UTC(2026, 6, 15, 5, 0);              // 15 Jul 2026, 10:30 IST
const DAY0 = Date.UTC(2026, 3, 1, 4, 30);              // 1 Apr 2026, 10:00 IST: day 0 of the case data
const dayT = d => d < 0 ? null : DAY0 + d * DAY;
const WINDOW_START = DAY0, WINDOW_END = dayT(90);     // leads were created 1 Apr to 30 Jun 2026
const WEEKS = 13, WIN_DAYS = 91;
/* Steps of a journey. History uses the case pack's milestones: a lead's step is the one it was on
   when it stopped (Contacted -> Advice, Needs assessed -> Quote, Quote accepted -> Documents,
   KYC complete -> Payment & install). Today's process has no consent step; the app adds it. */
const STAGES = ['Lead created', 'Advice', 'Quote', 'Consent', 'Documents', 'Payment & install', 'Live'];
const FUNNEL = [[0, 'Lead'], [1, 'Contacted'], [2, 'Needs assessed'], [4, 'Quote accepted'], [5, 'KYC complete'], [6, 'Activated']];
const SEGS = ['Professional offices', 'Micro retail & services', 'Small manufacturers', 'Small multi-site businesses'];
const REASONS = [ // the brief's groups (section 5.3); counts come from the data
  { k: 'unreach', n: 'Can’t get hold of them', five: 1 },
  { k: 'novisit', n: 'No time for a visit', five: 1 },
  { k: 'price', n: 'Price or a cheaper rival', five: 0 },
  { k: 'slowq', n: 'Quote slow or confusing', five: 1 },
  { k: 'paper', n: 'Paperwork stalls', five: 1 },
  { k: 'instpay', n: 'Install or payment slips', five: 1 },
  { k: 'other', n: 'Everything else', five: 0 }
];
const REASON_BY = Object.fromEntries(REASONS.map(r => [r.k, r]));
/* reasons a win-back message cannot or should not go to (brief section 5.6) */
const NO_MSG = new Set(['Wrong or invalid number', 'Not interested on first call', 'Price too high', 'Locked in with current provider']);
const ISSUES = {
  gstBlur: 'GST certificate too blurry to read',
  gstMismatch: 'GSTIN on the certificate is not in the GST registry',
  gstCancelled: 'GSTIN shows as cancelled in the registry',
  udyam: 'Udyam certificate missing or blank',
  name: 'Name does not match the registry',
  bill: 'Address proof older than 90 days',
  sign: 'Authorised signatory not available',
  long: 'Owner found the paperwork too long'
};

/* ---------- helpers ---------- */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const sigmoid = x => 1 / (1 + Math.exp(-x));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function pick(R, arr) { return arr[Math.floor(R() * arr.length)]; }
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const pct = (x, d = 1) => (x * 100).toFixed(d) + '%';
const fmtDate = t => new Date(t + 5.5 * H).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const fmtDT = t => new Date(t + 5.5 * H).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' });
function fmtDur(ms) { const h = ms / H; if (h < 1) return Math.max(1, Math.round(h * 60)) + ' min'; if (h < 48) return Math.round(h) + ' h'; return (h / 24).toFixed(h < 240 ? 1 : 0) + ' d'; }
const lcf = s => s.length > 1 && s[1] === s[1].toUpperCase() && /[A-Z]/.test(s[1]) ? s : s.charAt(0).toLowerCase() + s.slice(1);
const maskId = s => s ? s.slice(0, 2) + '•'.repeat(Math.max(0, s.length - 5)) + s.slice(-3) : '';
/* the app's three bundles (catalogue prices), used to estimate a lost lead's monthly value */
function bundleFor(staff) { return staff <= 8 ? ['Office Lite', 2222] : staff <= 15 ? ['Office Standard', 4337] : ['Office Plus', 10775]; }

/* ---------- history: the 5,000 case-pack leads ---------- */
const RAW = window.ACCEL_LEADS || { cols: [], dicts: {}, rows: [] };
const CHANNELS = (RAW.dicts.src || []).slice().sort();
const PAPER_ISSUE = { 'Missing GST or Udyam document': 'udyam', 'Document details did not match': 'name', 'Authorised signatory not available': 'sign', 'Found paperwork too long': 'long' };
function fromRow(r) {
  const o = {}; RAW.cols.forEach((c, i) => o[c] = r[i]);
  const dc = k => RAW.dicts[k][o[k]];
  const T = [dayT(o.created), dayT(o.contacted), dayT(o.needs), dayT(o.quote), dayT(o.quote), dayT(o.kyc), dayT(o.activated)];
  const lastAct = Math.max(...T.filter(t => t != null));
  const won = !!o.won, why = won ? '' : dc('reason'), [bn, base] = bundleFor(o.staff);
  const attempts = PAPER_ISSUE[why] ? [[PAPER_ISSUE[why]]] : [];
  return {
    id: o.id, name: o.name, contact: dc('role'), role: dc('role'), seg: dc('seg'), city: dc('city'), tier: o.tier, lang: dc('lang'), ch: dc('src'),
    staff: o.staff, sites: o.sites, type: dc('type'), turn: o.turn, gst: !!o.gst, udyam: !!o.udyam, internet: dc('internet'), provider: dc('provider'),
    spend: o.spend, nprod: o.nprod, gstOnlyAddon: !!o.gstOnly, status: won ? 'activated' : 'lost', stage: o.stage, T, created: T[0], lastAct,
    reason: won ? null : o.group, why, note: why, lostAt: won ? null : lastAct, noMsg: NO_MSG.has(why),
    resp24: o.contacted >= 0 && o.contacted - o.created <= 1, firstResp: o.contacted >= 0 ? (o.contacted - o.created) * 24 : null,
    bundle: bn, mrr: won ? o.mrr : base, mrrEst: !won, setup: o.setup, churn: o.churn, nps: o.nps, cost: o.cost,
    attempts, docFails: attempts.length, calls: o.calls, payFailed: why === 'First payment failed', paid: won,
    asksHuman: false, needsGst: !!o.gstOnly && !o.gst && o.stage >= 2, specialist: o.staff >= 16, idleH: (ASOF - lastAct) / H
  };
}
const HIST = RAW.rows.map(fromRow);

/* ---------- live: cases from the customer app (localStorage "accel_events") ---------- */
const EV_KEY = 'accel_events';
let STORAGE_OK = true;
const SYNC = () => window.AccelSync && AccelSync.online;   // true when the server and database are reachable
function readEvents() { if (SYNC()) { STORAGE_OK = true; return AccelSync.cache; } try { const v = JSON.parse(localStorage.getItem(EV_KEY) || '[]'); STORAGE_OK = true; return Array.isArray(v) ? v : []; } catch (e) { STORAGE_OK = false; return []; } }
function writeEvent(ev) {                       // only case_assigned and case_resolved (and demo events)
  if (SYNC()) { AccelSync.push(ev); AccelSync.addLocal(ev); liveRefresh(); return; }   // saved to the database
  const list = readEvents(); list.push(ev);
  try { localStorage.setItem(EV_KEY, JSON.stringify(list.slice(-500))); } catch (e) { STORAGE_OK = false; toast('Browser storage is unavailable, so this was not saved.'); }
  liveRefresh();                                 // the storage event does not fire in the tab that wrote
}
const CASE_INFO = Object.fromEntries((window.ACCEL_CASES || []).map(c => [c.id, c]));
const liveT = ts => ASOF - Math.max(0, Date.now() - Date.parse(ts));   // real time ago -> console clock
function issueOf(doc, reason) {
  const r = String(reason || '');
  if (/blurry|sharpness/i.test(r)) return 'gstBlur';
  if (/cancel|suspend/i.test(r)) return 'gstCancelled';
  if (/registry|character|digit|GSTIN/i.test(r) && /GST/i.test(doc)) return 'gstMismatch';
  if (/udyam/i.test(r) || /udyam/i.test(doc)) return 'udyam';
  if (/days old|90 days|bill/i.test(r) || /address/i.test(doc)) return 'bill';
  if (/name|match/i.test(r) || /ID/i.test(doc)) return 'name';
  return 'gstMismatch';
}
function caseFromEvents(id, evs) {
  const info = CASE_INFO[id], js = evs.find(e => e.type === 'journey_started') || evs[0], jd = js.data || {};
  const staff = (info && info.staff) || jd.staff || 1, [bn, base] = bundleFor(staff);
  const l = {
    id, live: true, real: true, demo: evs.some(e => e.data && e.data.demo), name: (info && info.name) || jd.business || id, contact: 'Owner',
    seg: (info && info.seg) || null, city: (info && info.city) || jd.city || '', tier: info ? info.tier : null, lang: evs[evs.length - 1].lang || (info && info.lang) || 'English',
    ch: /^K\d/.test(id) ? 'Referral' : 'Website form', staff, sites: (info && info.sites) || 1, type: (info && info.type) || '', turn: null,
    gst: info ? !!info.gst : null, udyam: info ? !!info.udyam : null, internet: null, provider: null, spend: info ? info.spend : null, nprod: null,
    gstin: info ? info.gstin : '', udyamNo: info ? info.udyamNo : '', status: 'active', stage: 1, T: [liveT(js.ts)], created: liveT(js.ts),
    bundle: bn, mrr: base, mrrEst: true, attempts: [], docFails: 0, calls: 0, payFailed: false, paid: false, asksHuman: false,
    needsGst: false, specialist: staff >= 16, events: evs, docs: {}, mode: 'tap', handoff: null, consent: null, assigned: null, resolved: null,
    stalled: false, withdrawn: false, resp24: true, firstResp: 0, quoteViewed: true
  };
  const at = (k, e) => { if (l.stage < k) { for (let i = l.stage + 1; i <= k; i++) l.T[i] = liveT(e.ts); l.stage = k; } };
  let attempt = {};
  evs.forEach(e => {
    const d = e.data || {};
    if (e.advisorMode) l.mode = e.advisorMode;
    switch (e.type) {
      case 'advisor_answered': at(2, e); if (d.mode) l.mode = d.mode; break;
      case 'bundle_priced': at(2, e); if (d.bundle) l.bundle = d.bundle; if (d.monthlyPrice) { l.mrr = d.monthlyPrice; l.mrrEst = false; } l.addons = d.addons || []; break;
      case 'consent_given': at(4, e); l.consent = { purpose: d.purpose, noticeVersion: d.noticeVersion, language: d.language, t: liveT(e.ts) }; l.withdrawn = false; break;
      case 'consent_withdrawn': l.withdrawn = true; l.docs = {}; l.consent = null; if (!d.afterOrder) { l.stage = 3; } break;
      case 'doc_checked': {
        l.docs[d.doc] = { result: d.result, reason: d.reason, attempt: d.attempt, t: liveT(e.ts) };
        if (d.result === 'fail') { (attempt[d.attempt] = attempt[d.attempt] || []).push(issueOf(d.doc, d.reason)); }
        break;
      }
      case 'verified': at(5, e); break;
      case 'handoff_requested':
        if (d.trigger === 'owner_asked') l.asksHuman = true;
        if (d.trigger === 'gst_only_without_gst') l.needsGst = true;
        if (d.trigger === 'staff_16_plus') l.specialist = true;
        if (d.trigger === 'stalled') l.stalled = true;
        if (!d.soft || !l.handoff) l.handoff = { trigger: d.trigger, reason: d.reason, soft: !!d.soft, t: liveT(e.ts) };
        l.resolved = null; break;
      case 'stalled': l.stalled = true; break;
      case 'payment_started': at(5, e); l.payStarted = true; if (d.amount) l.payAmount = d.amount; break;
      case 'payment_confirmed': at(5, e); l.paid = true; l.payVia = d.via || ''; break;
      case 'plan_cancelled': l.status = 'cancelled'; l.cancel = { reason: d.reason || '', t: liveT(e.ts), afterOrder: !!d.afterOrder }; break;
      case 'order_placed': at(6, e); l.status = 'activated'; l.paid = true; if (d.bundle) l.bundle = d.bundle; if (d.monthlyPrice) { l.mrr = d.monthlyPrice; l.mrrEst = false; } l.installSlot = d.installSlot; l.secondsFromStart = d.secondsFromStart; break;
      case 'case_assigned': l.assigned = { agent: d.agent, t: liveT(e.ts) }; break;
      case 'case_resolved': l.resolved = { note: d.note, t: liveT(e.ts) }; l.asksHuman = false; l.stalled = false; break;
    }
    if (!/^case_/.test(e.type) && !['agent_brief', 'nudge_drafted'].includes(e.type)) l.lastAct = liveT(e.ts);
  });
  l.attempts = Object.keys(attempt).sort((a, b) => a - b).map(k => attempt[k]);
  l.docFails = l.attempts.length;
  if (l.handoff && l.handoff.trigger === 'failed_twice') l.docFails = Math.max(2, l.docFails);
  l.lastAct = l.lastAct || l.created; l.idleH = (ASOF - l.lastAct) / H;
  return l;
}
/* one case per id: the events from its latest journey (from the last journey_started on) */
function liveFromEvents(list) {
  const by = {};
  list.forEach(e => { if (e && e.caseId) (by[e.caseId] = by[e.caseId] || []).push(e); });
  return Object.keys(by).map(id => {
    const evs = by[id].slice().sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
    let i = -1; evs.forEach((e, j) => { if (e.type === 'journey_started') i = j; });
    const mine = i >= 0 ? evs.slice(i) : evs;
    return mine.some(e => !/^case_/.test(e.type)) ? caseFromEvents(id, mine) : null;
  }).filter(Boolean);
}

/* ---------- lead scoring model: logistic regression (brief section 6) ----------
   Only facts known when a lead arrives. Train on the earliest 70% of leads by created date,
   test on the latest 30%. A missing fact (live cases lack some) counts as the average lead. */
const ON = (k, label, y, n, f) => ({ k, label, y, n, f });
const FEATS = [
  ON('ref', 'Came from a referral', 'Came from a referral', 'Did not come from a referral', l => l.ch == null ? null : +(l.ch === 'Referral')),
  ON('inb', 'Called in themselves', 'Called in themselves', 'Did not call in', l => l.ch == null ? null : +(l.ch === 'Inbound call')),
  ON('part', 'Came through a channel partner', 'Came through a channel partner', 'Not via a channel partner', l => l.ch == null ? null : +(l.ch === 'Channel partner')),
  ON('field', 'Came through field sales', 'Came through field sales', 'Not via field sales', l => l.ch == null ? null : +(l.ch === 'Field sales')),
  ON('wa', 'Came from a WhatsApp campaign', 'Came from a WhatsApp campaign', 'Not from a WhatsApp campaign', l => l.ch == null ? null : +(l.ch === 'WhatsApp campaign')),
  ON('off', 'Professional office', 'Is a professional office', 'Is not a professional office', l => l.seg == null ? null : +(l.seg === 'Professional offices')),
  ON('micro', 'Micro retail or service shop', 'Is a micro shop', 'Is not a micro shop', l => l.seg == null ? null : +(l.seg === 'Micro retail & services')),
  ON('multi', 'Multi-site business', 'Is a multi-site business', 'Is not a multi-site business', l => l.seg == null ? null : +(l.seg === 'Small multi-site businesses')),
  ON('gst', 'Has a GST number', 'Has a GST number', 'Has no GST number', l => l.gst == null ? null : +l.gst),
  ON('udy', 'Has Udyam registration', 'Has Udyam registration', 'Has no Udyam registration', l => l.udyam == null ? null : +l.udyam),
  ON('tier', 'Tier-1 city', 'Is in a tier-1 city', 'Is not in a tier-1 city', l => l.tier == null ? null : +(l.tier === 1)),
  ON('size', 'Team size', '', '', l => l.staff ? Math.log(l.staff) : null),
  ON('turn', 'Annual turnover', '', '', l => l.turn),
  ON('acc', 'Already an Accel customer', 'Already uses Accel', 'Not an Accel customer yet', l => l.provider == null ? null : +/^Accel/.test(l.provider)),
  ON('hot', 'Runs on a mobile hotspot or nothing', 'Runs on a mobile hotspot or nothing', 'Has a fixed connection', l => l.internet == null ? null : +/hotspot|None/.test(l.internet)),
  ON('spend', 'Telecom spend today', '', '', l => l.spend == null ? null : Math.log(1 + l.spend)),
  ON('prods', 'Products asked about', '', '', l => l.nprod),
  ON('owner', 'Owner is the contact', 'The owner is the contact', 'The contact is not the owner', l => l.role == null ? null : +(l.role === 'Owner'))
];
function featText(f, l) {
  if (f.k === 'size') return 'Team of ' + l.staff + ' staff';
  if (f.k === 'turn') return 'Turnover band ' + ['under ₹40 lakh', '₹40 lakh to 1.5 cr', '₹1.5 to 5 cr', '₹5 to 25 cr', '₹25 to 100 cr'][l.turn];
  if (f.k === 'spend') return 'Spends ' + inr(l.spend) + ' a month on telecom';
  if (f.k === 'prods') return 'Asked about ' + l.nprod + ' product' + (l.nprod === 1 ? '' : 's');
  return f.f(l) > 0 ? f.y : f.n;
}
function auc(scores, labels) {
  const idx = scores.map((s, i) => i).sort((a, b) => scores[a] - scores[b]);
  let rank = 1, sumPos = 0, nPos = 0, nNeg = 0;
  for (let i = 0; i < idx.length;) {
    let j = i; while (j + 1 < idx.length && scores[idx[j + 1]] === scores[idx[i]]) j++;
    const r = (rank + rank + (j - i)) / 2;
    for (let k = i; k <= j; k++) { if (labels[idx[k]]) { sumPos += r; nPos++; } else nNeg++; }
    rank += j - i + 1; i = j + 1;
  }
  return (sumPos - nPos * (nPos + 1) / 2) / (nPos * nNeg);
}
function trainModel(leads) {
  const sorted = leads.slice().sort((a, b) => a.created - b.created || (a.id < b.id ? -1 : 1));
  const cut = Math.round(sorted.length * 0.7), train = sorted.slice(0, cut), test = sorted.slice(cut);
  const d = FEATS.length, raw = l => FEATS.map(f => f.f(l));
  const X = train.map(raw);
  const mu = Array(d).fill(0), sd = Array(d).fill(0);
  X.forEach(r => r.forEach((v, j) => mu[j] += v / X.length));
  X.forEach(r => r.forEach((v, j) => sd[j] += (v - mu[j]) ** 2 / X.length));
  for (let j = 0; j < d; j++) sd[j] = Math.sqrt(sd[j]) || 1;
  const z = x => x.map((v, j) => v == null ? 0 : (v - mu[j]) / sd[j]);
  const Z = X.map(z), y = train.map(l => l.status === 'activated' ? 1 : 0);
  const base = y.reduce((a, b) => a + b, 0) / y.length;
  let w = Array(d).fill(0), b = Math.log(base / (1 - base));
  for (let it = 0; it < 400; it++) {
    const gw = Array(d).fill(0); let gb = 0;
    for (let i = 0; i < Z.length; i++) { let s = b; for (let j = 0; j < d; j++) s += Z[i][j] * w[j]; const e = sigmoid(s) - y[i]; gb += e; for (let j = 0; j < d; j++) gw[j] += e * Z[i][j]; }
    for (let j = 0; j < d; j++) w[j] -= 0.5 * (gw[j] / Z.length + 0.01 * w[j]);
    b -= 0.5 * gb / Z.length;
  }
  const predict = l => { const zz = z(raw(l)); return sigmoid(b + zz.reduce((s, v, j) => s + v * w[j], 0)); };
  const explain = l => { const zz = z(raw(l)); return FEATS.map((f, j) => ({ k: f.k, label: f.label, text: f.f(l) == null ? f.label + ': not known' : featText(f, l), c: w[j] * zz[j], w: w[j] })); };
  const ts = test.map(predict), tl = test.map(l => l.status === 'activated' ? 1 : 0);
  const order = ts.map((s, i) => i).sort((a, b) => ts[b] - ts[a]);
  const totPos = tl.reduce((a, c) => a + c, 0), baseTest = totPos / test.length;
  const topK = f => { const n = Math.round(test.length * f), p = order.slice(0, n).reduce((s, i) => s + tl[i], 0); return { n, prec: p / n, recall: p / totPos, lift: (p / n) / baseTest }; };
  const t10 = topK(0.1), t20 = topK(0.2);
  const dec = [], per = Math.floor(test.length / 5);
  for (let q = 0; q < 5; q++) { const ids = order.slice(q * per, q === 4 ? undefined : (q + 1) * per); dec.push({ q: q + 1, n: ids.length, pred: ids.reduce((s, i) => s + ts[i], 0) / ids.length, act: ids.reduce((s, i) => s + tl[i], 0) / ids.length }); }
  const fmtD = t => new Date(t + 5.5 * H).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return { w, b, mu, sd, predict, explain, nTrain: train.length, nTest: test.length, base, baseTest, auc: auc(ts, tl),
    precTop: t20.prec, recallTop: t20.recall, liftTop: t20.lift, top10: t10, bands: dec,
    split: fmtD(train[0].created) + ' to ' + fmtD(train[train.length - 1].created) + ' train, ' + fmtD(test[0].created) + ' to ' + fmtD(test[test.length - 1].created) + ' test' };
}

/* ---------- derived state ---------- */
const MODEL = trainModel(HIST);
HIST.forEach(l => { l.score = MODEL.predict(l); });
const HIST_SCORES = HIST.map(l => l.score).sort((a, b) => a - b);
function pctileOf(s) { let lo = 0, hi = HIST_SCORES.length; while (lo < hi) { const m = (lo + hi) >> 1; if (HIST_SCORES[m] <= s) lo = m + 1; else hi = m; } return lo / HIST_SCORES.length; }
HIST.forEach(l => { l.pctile = pctileOf(l.score); });
let LIVE = [];
const LEADS = HIST.slice();
const LEAD_BY = Object.fromEntries(LEADS.map(l => [l.id, l]));
/* rebuild the live cases from the event log; called on load, on the storage event and on a timer */
function loadLive() {
  LIVE.forEach(l => { delete LEAD_BY[l.id]; const i = LEADS.indexOf(l); if (i >= 0) LEADS.splice(i, 1); });
  LIVE = liveFromEvents(readEvents());
  LIVE.forEach(l => { l.score = MODEL.predict(l); l.pctile = pctileOf(l.score); LEADS.push(l); LEAD_BY[l.id] = l; });
}
loadLive();

/* ---------- timeline events for Journey Replay and the detail panels ---------- */
const EV_TITLE = {
  journey_started: ['Journey started in the app', 'info'], advisor_answered: ['Advisor answered', 'ok'], bundle_priced: ['Price shown', 'info'],
  plan_question: ['Owner asked about the plan', 'info'], consent_given: ['Consent recorded', 'ok'], consent_withdrawn: ['Consent withdrawn, documents deleted', 'bad'],
  doc_checked: ['Document checked', 'info'], verified: ['All documents verified', 'ok'], handoff_requested: ['Hand-off to a person', 'bad'],
  agent_brief: ['Agent brief written', 'info'], nudge_drafted: ['Come-back message drafted', 'info'], stalled: ['Order stalled', 'warn'],
  order_placed: ['Order placed', 'ok'], payment_started: ['Payment started in a UPI app', 'info'], payment_confirmed: ['Owner confirmed the UPI payment', 'ok'], plan_cancelled: ['Plan cancelled by the owner', 'bad'], case_assigned: ['Assigned to an agent (console)', 'info'], case_resolved: ['Marked resolved (console)', 'ok']
};
function buildEvents(l) {
  const ev = [], add = (t, type, title, detail, tone) => { if (t != null) ev.push({ t, type, title, detail: detail || '', tone: tone || 'info' }); };
  if (l.live) {
    l.events.forEach(e => {
      const d = e.data || {}, m = EV_TITLE[e.type] || [e.type, 'info'];
      let title = m[0], tone = m[1], det = '';
      if (e.type === 'journey_started') det = [d.city, d.staff ? d.staff + ' staff' : '', e.lang].filter(Boolean).join(' · ');
      if (e.type === 'advisor_answered') det = [d.businessType, d.staff, 'GST: ' + (d.gst || '–'), 'mode: ' + (d.mode || e.advisorMode)].join(' · ');
      if (e.type === 'bundle_priced') det = d.bundle + ' at ' + inr(d.monthlyPrice || 0) + ' a month';
      if (e.type === 'consent_given') det = 'Notice ' + d.noticeVersion + ' in ' + d.language;
      if (e.type === 'doc_checked') { title = d.doc + ': ' + (d.result === 'pass' ? 'passed' : d.result === 'warn' ? 'warning' : 'failed'); tone = d.result === 'pass' ? 'ok' : d.result === 'warn' ? 'warn' : 'bad'; det = (d.reason || '') + (d.attempt ? ' (attempt ' + d.attempt + ')' : '') + (d.cloudRead ? ' · read by Azure Document Intelligence (backup)' : ''); }
      if (e.type === 'handoff_requested') { title = 'Hand-off: ' + (TRIGGER_TXT[d.trigger] || d.trigger); tone = d.soft ? 'warn' : 'bad'; det = d.reason || ''; }
      if (e.type === 'order_placed') det = d.bundle + ' · install ' + d.installSlot;
      if (e.type === 'payment_started') det = d.amount ? inr(d.amount) + ' (first month + setup)' : '';
      if (e.type === 'payment_confirmed') det = d.via === 'simulated' ? 'Simulated hand-off (computer)' : 'Owner tapped “I have paid” (not yet confirmed by a payment gateway)';
      if (e.type === 'plan_cancelled') det = 'Reason: ' + (d.reason || 'not given');
      if (e.type === 'stalled') det = 'at ' + (d.lastStep || '');
      if (e.type === 'case_assigned') det = d.agent;
      if (e.type === 'case_resolved') det = d.note || '';
      add(liveT(e.ts), e.type, title, det, tone);
    });
    if (l.status === 'active') add(ASOF, 'now', 'Now', 'Idle for ' + fmtDur(ASOF - l.lastAct) + ' since the last step', 'now');
  } else {
    add(l.T[0], 'lead', 'Lead created', 'Came in through ' + l.ch + ' · ' + l.city + ' · ' + l.lang, 'info');
    add(l.T[1], 'contact', 'Contacted', 'First contact after ' + fmtDur(l.T[1] - l.T[0]), l.resp24 ? 'ok' : 'warn');
    add(l.T[2], 'advice', 'Needs assessed', l.type + ', ' + l.staff + ' staff, GST ' + (l.gst ? 'yes' : 'no'), 'ok');
    add(l.T[3], 'quote', 'Quote accepted', l.bundle + ' (estimate)', 'ok');
    add(l.T[5], 'doc', 'KYC complete', 'Documents verified', 'ok');
    add(l.T[6], 'live', 'Activated', inr(l.mrr) + ' a month', 'ok');
    if (l.calls) add(l.lastAct, 'call', l.calls + ' follow-up call' + (l.calls === 1 ? '' : 's') + ' in total', 'From the case data; individual call times are not recorded', 'warn');
    if (l.status === 'lost') add(l.lostAt, 'lost', 'Dropped: ' + REASON_BY[l.reason].n, l.why, 'bad');
  }
  ev.sort((a, b) => a.t - b.t);
  return ev;
}
const TRIGGER_TXT = { failed_twice: 'document failed twice', gst_only_without_gst: 'GST-only add-on without GST', stalled: 'order stalled', owner_asked: 'owner asked for a person', staff_16_plus: '16+ staff: specialist call' };
/* the latest document issue of a lead (safe when no attempt is recorded) */
const lastIssue = l => l.attempts && l.attempts.length ? l.attempts[l.attempts.length - 1][0] : 'gstMismatch';
