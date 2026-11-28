/* ===== 7. Overview (Management Decision Centre) =====
   The brief's headline numbers (section 5.1), computed from the case pack's 5,000 leads, plus what
   is happening in the app right now (demo runs). One demo order never changes the history. */
function decData() {
  const act = SYN.filter(l => l.status === 'activated'), offA = OFFICES.filter(l => l.status === 'activated');
  const avg = (a, f) => a.reduce((s, l) => s + f(l), 0) / Math.max(1, a.length);
  const days = avg(offA, l => (l.T[6] - l.T[0]) / DAY), calls = avg(offA, l => l.calls), conv = offA.length / OFFICES.length;
  const nW = Math.ceil((ASOF - WINDOW_START) / (7 * DAY)), wk = n => Array(n).fill(0);
  const created = wk(nW), live = wk(nW), cohN = wk(WEEKS), cohA = wk(WEEKS);
  SYN.forEach(l => { const w = clamp(Math.floor((l.created - WINDOW_START) / (7 * DAY)), 0, WEEKS - 1); created[w]++; cohN[w]++; if (l.status === 'activated') cohA[w]++; });
  act.forEach(l => { const w = Math.floor((l.T[6] - WINDOW_START) / (7 * DAY)); if (w >= 0 && w < nW) live[w]++; });
  const coh = cohN.map((n, w) => n ? cohA[w] / n : 0);
  const chan = CHANNELS.map(c => { const a = SYN.filter(l => l.ch === c), w = a.filter(l => l.status === 'activated'), cost = a.reduce((s, l) => s + l.cost, 0); return { c, n: a.length, conv: w.length / a.length, arpu: avg(w, l => l.mrr), days: avg(w, l => (l.T[6] - l.T[0]) / DAY), costWon: avg(w, l => l.cost), costAll: cost / Math.max(1, w.length) }; }).sort((a, b) => b.conv - a.conv);
  const offCost = c => { const w = OFFICES.filter(l => l.ch === c && l.status === 'activated'); return avg(w, l => l.cost); };
  const seg = SEGS.map(s => { const a = SYN.filter(l => l.seg === s); return { s, conv: a.filter(l => l.status === 'activated').length / a.length, n: a.length }; });
  const mrr4 = act.filter(l => l.T[6] > ASOF - 28 * DAY).reduce((s, l) => s + l.mrr, 0);
  const A = LIVE.filter(l => l.status === 'active' && !l.withdrawn);
  const prob = [
    { t: 'Documents failed twice', n: A.filter(l => l.docFails >= 2).length, to: 'live', v: A.filter(l => l.docFails >= 2).reduce((s, l) => s + l.mrr, 0) },
    { t: 'Owner asked for a person', n: A.filter(l => l.asksHuman).length, to: 'live', v: A.filter(l => l.asksHuman).reduce((s, l) => s + l.mrr, 0) },
    { t: 'Order stalled', n: A.filter(l => l.stalled).length, to: 'live', v: A.filter(l => l.stalled).reduce((s, l) => s + l.mrr, 0) },
    { t: 'GST-only add-on chosen without GST', n: A.filter(l => l.needsGst).length, to: 'live', v: A.filter(l => l.needsGst).reduce((s, l) => s + l.mrr, 0) },
    { t: '16+ staff: specialist call', n: A.filter(l => l.specialist).length, to: 'live', v: A.filter(l => l.specialist).reduce((s, l) => s + l.mrr, 0) }
  ];
  const never = SYN.filter(l => l.stage === 0).length / SYN.length;
  const b = WI_BASE();
  const lev = [
    ['Contact 95% of reached leads within a day', { resp: 0.95 }, 'Reply speed'], ['Raise paperwork completion to 90%', { pass: 0.9 }, 'Paperwork'],
    ['Lift quote acceptance by 12 points', { quote: 0.12 }, 'Quote clarity'], ['Grow the referral share of leads to 20%', { ref: 0.2 }, 'Channel mix']
  ].map(([t, o, k]) => { const p = { resp: WB.s0, quote: 0, pass: WB.pass0, pay: WB.r[5], ref: WB.ref0, vol: WB.V0 }; Object.assign(p, o); const s = wiSim(p); return { t, k, dAct: s.act - b.act, dMrr: s.mrr - b.mrr, conv: s.conv }; }).sort((a, b) => b.dAct - a.dAct);
  return { days, calls, conv, created, live, coh, nW, chan, offCost, seg, mrr4, prob, never, lev, act, activeN: A.length, ordered: LIVE.filter(l => l.status === 'activated').length, pipe: A.reduce((s, l) => s + l.mrr, 0) };
}
MODS.decision = {
  head: () => ({ t: 'Overview', s: 'How the business is doing against the pilot targets, and what needs attention right now.' }),
  render() {
    const d = decData(), C = allCases();
    const five = LOST.filter(l => REASON_BY[l.reason].five).length / LOST.length;
    const wr = REASONS.filter(r => r.five).map(r => ({ r, n: LOST.filter(l => l.reason === r.k).length })).sort((a, b) => b.n - a.n)[0];
    const tgt = (ok, txt) => `<span class="${ok ? 'good' : 'bad'}">${txt}</span>`;
    const kp = `<div class="strip">
      <div><span class="l">Conversion · professional offices</span><span class="v">${pct(d.conv)}</span><span class="d">${tgt(d.conv >= 0.157, 'target 15.7%')}</span></div>
      <div><span class="l">Days to go live</span><span class="v">${d.days.toFixed(1)}</span><span class="d">${tgt(d.days <= 7, 'target 7 or fewer')}</span></div>
      <div><span class="l">Chase calls per customer</span><span class="v">${d.calls.toFixed(1)}</span><span class="d">${tgt(d.calls <= 1, 'target 1 or fewer')}</span></div>
      <div><span class="l">Activated</span><span class="v">${d.act.length}</span><span class="d">of ${SYN.length.toLocaleString('en-IN')} leads (${pct(d.act.length / SYN.length)})</span></div></div>`;
    const n = f => C.filter(f).length;
    const now = [
      ['breached', 'SLA breached', n(c => c.sla && c.sla.state === 'breached'), true],
      ['person', 'Waiting for a person', n(c => c.needsPerson), true],
      ['ordered', 'Ordered', n(c => c.l.status === 'activated'), false],
      ['cancelled', 'Cancelled after ordering', n(c => c.l.status === 'cancelled'), true]
    ];
    const nowCard = `<div class="card"><div class="row"><h2>Right now in the app</h2><span class="sp"></span><a class="btn sm" href="#cases">Open Cases</a></div>
      <div class="nowgrid">${now.map(([k, t, v, hot]) => `<button class="nowtile ${hot && v ? 'hot' : ''}" data-act="goCases" data-k="${k}"><b>${v}</b><span>${t}</span></button>`).join('')}</div>
      ${C.length ? '' : '<p class="small muted" style="margin-top:8px">No cases yet. Run the app in this browser, or load demo cases from the Cases screen.</p>'}</div>`;
    const take = `<div class="card"><h2>Key takeaways</h2><ul class="takeaways">
      <li>${pct(five, 0)} of lost leads dropped at a fixable “not now” moment, led by <b>${esc(wr.r.n.toLowerCase())}</b>. Only ${pct(LOST.filter(l => l.reason === 'price').length / LOST.length, 0)} left over price. <a href="#lost/dropoff">See why</a></li>
      <li><b>${esc(d.chan[0].c)}</b> converts at ${pct(d.chan[0].conv, 1)}, <b>${esc(d.chan[d.chan.length - 1].c)}</b> at ${pct(d.chan[d.chan.length - 1].conv, 1)}. ${pct(d.never, 0)} of leads were never contacted.</li>
      <li>Best single lever: <b>${esc(d.lev[0].t.toLowerCase())}</b>, worth about +${d.lev[0].dAct.toFixed(0)} activations a month. <a href="#whatif">Try it in the simulator</a></li></ul></div>`;
    const wl = Array.from({ length: d.nW }, (_, i) => 'W' + (i + 1));
    const chart = `<div class="card"><h2>Leads and activations per week</h2><p class="sub">Weeks from 1 Apr. Leads stop at 30 Jun; activations continue into July.</p>${lineSVG([{ name: 'Leads created', vals: d.created, area: 1 }, { name: 'Activated', vals: d.live, color: 'var(--good)' }], { xl: wl, step: 2, label: 'Weekly leads created and activations', max: Math.ceil(Math.max(...d.created) / 50) * 50 })}<div class="legend"><span>Leads created</span><span class="k">Activated</span></div></div>`;
    const chTab = `<table><thead><tr><th>Channel</th><th>Converts</th><th class="r">Days to live</th><th class="r">Cost per customer won</th></tr></thead><tbody>${d.chan.map((c, i) => `<tr><td><b>${esc(c.c)}</b></td><td style="min-width:130px"><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="meter" style="width:70px"><i style="width:${c.conv / d.chan[0].conv * 100}%"></i></div><span class="mono">${pct(c.conv, 1)}</span></div></td><td class="r mono">${c.days.toFixed(1)}</td><td class="r mono">${inr(c.costWon)}</td></tr>`).join('')}</tbody></table>
      <p class="tiny muted" style="margin-top:6px">Cost per customer won = average acquisition cost of each won customer. Counting every dropped lead’s cost too gives higher figures (brief’s formula).</p>`;
    return kp + `<div class="grid g2">${nowCard}${take}</div>
      <div class="grid g2" style="margin-top:14px">${chart}<div class="card"><h2>Acquisition channels</h2>${chTab}</div></div>
      <div class="card" style="margin-top:14px"><h2>Conversion by segment</h2>${barsHTML(d.seg.map(x => ({ label: x.s, v: x.conv, text: pct(x.conv, 1) + ' of ' + x.n.toLocaleString('en-IN') })), { max: Math.max(...d.seg.map(x => x.conv)) })}</div>`;
  }
};
