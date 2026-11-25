/* ===== 2. What-If Business Simulator ===== */
const WB = (() => {
  const n = STAGE_COUNTS, r = []; for (let k = 0; k < 6; k++) r.push(n[k + 1] / n[k]);
  /* reply speed: among leads that were contacted, first contact within a day (dates from the case data) */
  const reached = MATURE.filter(l => l.stage >= 1), resp = reached.filter(l => l.resp24), slow = reached.filter(l => !l.resp24);
  const cv = a => a.length ? a.filter(l => l.status === 'activated').length / a.length : 0;
  const s0 = resp.length / reached.length;
  const chConv = {}, chMix = {}; CHANNELS.forEach(c => { const a = MATURE.filter(l => l.ch === c); chConv[c] = cv(a); chMix[c] = a.length / MATURE.length; });
  const act = MATURE.filter(l => l.status === 'activated');
  return {
    r, s0, a: cv(resp), b: cv(slow), chConv, chMix, ref0: chMix['Referral'], pass0: r[4],
    arpu: act.reduce((s, l) => s + l.mrr, 0) / act.length, V0: Math.round(SYN.length / (WIN_DAYS / 30)), conv0: cv(MATURE)
  };
})();
const WI = {};
function wiReset() { Object.assign(WI, { resp: WB.s0, quote: 0, pass: WB.pass0, pay: WB.r[5], ref: WB.ref0, vol: WB.V0 }); }
wiReset();
function wiSim(p) {
  const F_r = (p.resp * WB.a + (1 - p.resp) * WB.b) / (WB.s0 * WB.a + (1 - WB.s0) * WB.b);
  let num = 0, den = 0; CHANNELS.forEach(c => { const m0 = WB.chMix[c], m1 = c === 'Referral' ? p.ref : m0 * (1 - p.ref) / (1 - WB.ref0); num += m1 * WB.chConv[c]; den += m0 * WB.chConv[c]; });
  const F_c = num / den;
  const r = WB.r.slice();
  r[0] = Math.min(0.98, r[0] * F_c);                 // channel mix: more leads that get as far as contact
  r[1] = Math.min(0.98, r[1] * F_r);                 // reply speed: contacted leads that get assessed
  r[2] = clamp(r[2] + p.quote, 0, 0.99);             // needs assessed -> quote accepted
  r[4] = clamp(p.pass, 0, 0.99);                     // quote accepted -> KYC complete
  r[5] = clamp(p.pay, 0, 0.99);
  const st = [p.vol]; for (let k = 0; k < 6; k++) st.push(st[k] * r[k]);
  const act = st[6];
  return { st, r, act, conv: act / p.vol, mrr: act * WB.arpu, cv12: act * WB.arpu * 12 };
}
const WI_BASE = () => wiSim({ resp: WB.s0, quote: 0, pass: WB.pass0, pay: WB.r[5], ref: WB.ref0, vol: WB.V0 });
const WI_LEVERS = [
  { k: 'resp', label: 'Contacted within a day', min: () => 0.2, max: () => 0.99, step: 0.01, f: v => pct(v, 0), help: 'Share of contacted leads reached within a day of arriving (today ' + pct(WB.s0, 0) + '). They convert at ' + pct(WB.a, 1) + ' against ' + pct(WB.b, 1) + '.' },
  { k: 'quote', label: 'Quote acceptance', min: () => -0.1, max: () => 0.3, step: 0.01, f: v => (v >= 0 ? '+' : '') + (v * 100).toFixed(0) + ' pts', help: 'Change in the share of assessed leads who accept the quote (today ' + pct(WB.r[2], 0) + '), from a clearer, faster price.' },
  { k: 'pass', label: 'Paperwork finished after the quote', min: () => 0.3, max: () => 0.98, step: 0.01, f: v => pct(v, 0), help: 'Share of leads who complete KYC after accepting the quote. Today ' + pct(WB.r[4], 0) + '.' },
  { k: 'pay', label: 'Payment and install completion', min: () => 0.4, max: () => 0.99, step: 0.01, f: v => pct(v, 0), help: 'Share of leads with KYC complete who go live. Today ' + pct(WB.r[5], 0) + '.' },
  { k: 'ref', label: 'Leads from referrals', min: () => 0.03, max: () => 0.45, step: 0.01, f: v => pct(v, 0), help: 'Channel mix. Referrals convert at ' + pct(WB.chConv['Referral'], 1) + ' against ' + pct(BASE_CONV, 1) + ' overall.' },
  { k: 'vol', label: 'Leads per month', min: () => 500, max: () => 4000, step: 50, f: v => Math.round(v), help: 'Lead volume entering the funnel (today about ' + WB.V0 + ').' }
];
const WI_PRESETS = {
  'Faster follow-up': { resp: 0.95 }, 'Fix paperwork': { pass: 0.9, pay: 0.9 }, 'Clearer quote': { quote: 0.12 }, 'Referral push': { ref: 0.2 },
  'All four': { resp: 0.95, pass: 0.9, pay: 0.9, quote: 0.12, ref: 0.2 }
};
function wiOut() {
  const b = WI_BASE(), s = wiSim(WI), dlt = (x, y, f, good = 1) => { const d = y - x; return `<span class="${d * good > 0.0005 ? 'good' : d * good < -0.0005 ? 'bad' : 'muted'}">${d >= 0 ? '+' : ''}${f(d)}</span>`; };
  const kp = `<div class="grid g4">
    <div class="card kpi hl"><span class="l">Conversion to live</span><span class="v">${pct(s.conv)}</span><span class="d">now ${pct(b.conv)} · ${dlt(b.conv * 100, s.conv * 100, d => d.toFixed(1) + ' pts')}</span></div>
    <div class="card kpi"><span class="l">Activations per month</span><span class="v">${s.act.toFixed(0)}</span><span class="d">now ${b.act.toFixed(0)} · ${dlt(b.act, s.act, d => d.toFixed(0))}</span></div>
    <div class="card kpi"><span class="l">New monthly recurring revenue</span><span class="v">${inr(s.mrr)}</span><span class="d">now ${inr(b.mrr)} · ${dlt(b.mrr, s.mrr, d => inr(Math.abs(d)).replace('₹', d < 0 ? '−₹' : '₹'))}</span></div>
    <div class="card kpi"><span class="l">12-month contract value</span><span class="v">₹${(s.cv12 / 1e5).toFixed(1)}<small style="font-size:13px"> lakh</small></span><span class="d">now ${(b.cv12 / 1e5).toFixed(1)} lakh · ${dlt(b.cv12 / 1e5, s.cv12 / 1e5, d => d.toFixed(1) + ' lakh')}</span></div></div>`;
  const maxv = Math.max(s.st[0], b.st[0]);
  const fun = `<div class="funnel">${FUNNEL.map(([k, nm]) => `<div class="fn"><span>${k === 0 ? 'Leads' : nm}</span><span class="t"><i style="width:${b.st[k] / maxv * 100}%"></i><b style="width:${s.st[k] / maxv * 100}%;opacity:${s.st[k] >= b.st[k] ? .92 : .5}"></b></span><span class="v">${b.st[k].toFixed(0)} → <b>${s.st[k].toFixed(0)}</b></span></div>`).join('')}</div><div class="legend"><span class="g">Current</span><span>Simulated</span></div>`;
  const solo = WI_LEVERS.filter(l => l.k !== 'vol').map(l => { const p = Object.assign({}, { resp: WB.s0, quote: 0, pass: WB.pass0, pay: WB.r[5], ref: WB.ref0, vol: WB.V0 }); p[l.k] = WI[l.k]; return { label: l.label, v: wiSim(p).act - b.act }; }).filter(x => Math.abs(x.v) > 0.01);
  const lev = solo.length ? barsHTML(solo.map(x => ({ label: x.label, v: Math.abs(x.v), text: (x.v >= 0 ? '+' : '−') + Math.abs(x.v).toFixed(1) + ' / mo', grey: x.v < 0 }))) : '<p class="muted small">Move a slider to see which lever contributes most.</p>';
  return kp + `<div class="grid g2" style="margin-top:14px"><div class="card"><h2>Current vs simulated funnel</h2><p class="sub">Leads per month reaching each step.</p>${fun}</div><div class="card"><h2>What moves the needle</h2><p class="sub">Extra activations per month from each lever on its own.</p>${lev}<div class="divider"></div><p class="small muted">Rates come from the case pack’s ${MATURE.length.toLocaleString('en-IN')} leads, all of them closed. Levers are treated as independent, so combined effects are a first-order estimate, not a forecast.</p></div></div>`;
}
MODS.whatif = {
  head: () => ({ t: 'What-If Business Simulator', s: 'Change follow-up speed, quote conversion, document success or channel mix and see the effect on activations and revenue against today’s funnel.' }),
  render() {
    return `<div class="grid gside2"><div class="card" style="align-self:start"><h2>Levers</h2><p class="sub">Starting values are today’s measured rates.</p>
      <div class="row" style="margin-bottom:12px">${Object.keys(WI_PRESETS).map(k => `<button class="chip" data-act="wiPreset" data-k="${k}">${k}</button>`).join('')}<button class="chip" data-act="wiReset">Reset</button></div>
      ${WI_LEVERS.map(l => `<div class="slider"><label for="wi_${l.k}">${l.label}</label><span class="val" id="wiv_${l.k}">${l.f(WI[l.k])}</span><input type="range" id="wi_${l.k}" data-in="wiSet" data-k="${l.k}" min="${l.min()}" max="${l.max()}" step="${l.step}" value="${WI[l.k]}"><small>${l.help}</small></div>`).join('')}</div>
      <div id="wiOut">${wiOut()}</div></div>`;
  }
};
ACT.wiSet = (d, t) => { WI[d.k] = parseFloat(t.value); const lv = WI_LEVERS.find(l => l.k === d.k); $('#wiv_' + d.k).textContent = lv.f(WI[d.k]); $('#wiOut').innerHTML = wiOut(); };
ACT.wiReset = () => { wiReset(); render(); };
ACT.wiPreset = d => { wiReset(); Object.assign(WI, WI_PRESETS[d.k]); render(); };
