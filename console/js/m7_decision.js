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
  head: () => ({ t: 'Overview', s: 'Where the business stands against the pilot targets, measured on the case pack’s 5,000 leads, and what is happening in the app right now.' }),
  render() {
    const d = decData(), top = d.chan[0], bot = d.chan[d.chan.length - 1];
    const wr = REASONS.filter(r => r.five).map(r => ({ r, n: LOST.filter(l => l.reason === r.k).length })).sort((a, b) => b.n - a.n);
    const five = LOST.filter(l => REASON_BY[l.reason].five).length / LOST.length;
    const gap = (v, t, down, u) => { const g = down ? v - t : t - v; return g > 0 ? `<span class="bad">${Math.abs(v - t).toFixed(1)}${u} ${down ? 'over' : 'short of'} target</span>` : '<span class="good">on target</span>'; };
    const exec = `<ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:7px">
      <li>Professional offices convert at <b>${pct(d.conv)}</b>, <b>${((0.157 - d.conv) * 100).toFixed(1)} points</b> short of the 15.7% pilot target and ${d.conv >= 0.142 ? 'above' : 'below'} the 14.2% go line.</li>
      <li>They take <b>${d.days.toFixed(1)} days</b> and <b>${d.calls.toFixed(1)} chase calls</b> to go live, against targets of 7 days and 1 call.</li>
      <li>${pct(five, 0)} of dropped leads left at one of the five “not now” moments, led by <b>${esc(wr[0].r.n.toLowerCase())}</b> (${wr[0].n.toLocaleString('en-IN')} leads). Only ${pct(LOST.filter(l => l.reason === 'price').length / LOST.length, 0)} left over price.</li>
      <li><b>${esc(top.c)}</b> converts at ${pct(top.conv, 1)}; <b>${esc(bot.c)}</b> at ${pct(bot.conv, 1)}. ${pct(d.never, 0)} of leads were never contacted at all.</li>
      <li>In the app now: <b>${d.activeN}</b> case${d.activeN === 1 ? '' : 's'} in progress and <b>${d.ordered}</b> ordered (demo runs, kept apart from the history).</li></ul>`;
    const kp = `<div class="grid g3" style="margin-bottom:14px">
      <div class="card kpi hl"><span class="l">Conversion (professional offices)</span><span class="v">${pct(d.conv)}</span><span class="d">pilot target 15.7% · ${gap(d.conv * 100, 15.7, false, ' pts')}</span></div>
      <div class="card kpi"><span class="l">Days from first contact to live</span><span class="v">${d.days.toFixed(1)}</span><span class="d">professional offices · target 7 or fewer · ${gap(d.days, 7, true, ' d')}</span></div>
      <div class="card kpi"><span class="l">Chase calls per customer</span><span class="v">${d.calls.toFixed(1)}</span><span class="d">professional offices · target 1 or fewer · ${gap(d.calls, 1, true, '')}</span></div>
      <div class="card kpi"><span class="l">Leads</span><span class="v">${SYN.length.toLocaleString('en-IN')}</span><span class="d">1 Apr to 30 Jun 2026, all segments</span></div>
      <div class="card kpi"><span class="l">Customers activated</span><span class="v">${d.act.length}</span><span class="d">${pct(d.act.length / SYN.length)} of all leads · avg ${(d.act.reduce((s, l) => s + (l.T[6] - l.T[0]), 0) / d.act.length / DAY).toFixed(1)} days</span></div>
      <div class="card kpi"><span class="l">Cost per customer won (professional offices)</span><span class="v" style="font-size:19px">${['Referral', 'Field sales', 'Channel partner'].map(c => inr(d.offCost(c))).join(' · ')}</span><span class="d">referral · field sales · channel partner (average per won customer)</span></div></div>
      <div class="card" style="margin-bottom:14px;display:flex;gap:18px;align-items:center;flex-wrap:wrap"><span class="pill p-neutral">Demo run</span><b>From the app today:</b><span>${d.activeN} in progress</span><span>${d.ordered} ordered</span><span>${LIVE.filter(l => l.handoff && !l.handoff.soft && !l.resolved).length} need a person</span><span class="sp" style="flex:1"></span><a class="btn sm" href="#live">Open Live journeys</a></div>`;
    const wl = Array.from({ length: d.nW }, (_, i) => 'W' + (i + 1));
    const chart = `<div class="grid g2"><div class="card"><h2>Leads created and activations per week</h2><p class="sub">Weeks from 1 Apr. Leads stop at 30 Jun; activations continue into July.</p>${lineSVG([{ name: 'Leads created', vals: d.created, area: 1 }, { name: 'Activated', vals: d.live, color: 'var(--good)' }], { xl: wl, step: 2, label: 'Weekly leads created and activations', max: Math.ceil(Math.max(...d.created) / 50) * 50 })}<div class="legend"><span>Leads created</span><span class="k">Activated</span></div></div>
      <div class="card"><h2>Conversion of each weekly cohort</h2><p class="sub">Every lead in the case data is closed, so every cohort is final.</p>${lineSVG([{ name: 'Conversion', vals: d.coh, area: 1 }], { xl: wl.slice(0, WEEKS), step: 2, label: 'Weekly cohort conversion', fmt: v => (v * 100).toFixed(0) + '%', max: Math.max(0.12, Math.ceil(Math.max(...d.coh) * 50) / 50) })}<div class="legend"><span>Cohort conversion</span></div></div></div>`;
    const chTab = `<table><thead><tr><th>Channel</th><th class="r">Leads</th><th>Converts</th><th class="r">Avg monthly value</th><th class="r">Days to live</th><th class="r">Avg cost per won customer</th><th class="r">All costs ÷ customers won</th></tr></thead><tbody>${d.chan.map((c, i) => `<tr><td><b>${esc(c.c)}</b>${i === 0 ? ' <span class="pill p-good">Best</span>' : ''}</td><td class="r mono">${c.n.toLocaleString('en-IN')}</td><td style="min-width:130px"><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="meter" style="width:80px"><i style="width:${c.conv / d.chan[0].conv * 100}%"></i></div><span class="mono">${pct(c.conv, 1)}</span></div></td><td class="r mono">${inr(c.arpu)}</td><td class="r mono">${c.days.toFixed(1)}</td><td class="r mono">${inr(c.costWon)}</td><td class="r mono">${inr(c.costAll)}</td></tr>`).join('')}</tbody></table>`;
    const prob = `<table><tbody>${d.prob.map(p => `<tr><td>${p.t}</td><td class="r mono"><b>${p.n}</b></td><td class="r mono muted">${inr(p.v)}/mo</td><td class="r"><a class="btn sm" href="#${p.to}">Open</a></td></tr>`).join('')}</tbody></table>`;
    const recs = d.lev.map((r, i) => `<div class="card" style="border-left:3px solid ${i === 0 ? 'var(--accent)' : 'var(--line)'}"><div class="small muted">${i + 1}. ${r.k}</div><h3 style="margin:2px 0 6px">${r.t}</h3><div class="row"><div class="kpi"><span class="v" style="font-size:19px">+${r.dAct.toFixed(1)}</span><span class="d">activations a month</span></div><div class="kpi"><span class="v" style="font-size:19px">+${inr(r.dMrr)}</span><span class="d">monthly revenue</span></div></div><div class="small muted" style="margin-top:6px">Conversion would reach ${pct(r.conv)}. <a href="#whatif">Adjust in the simulator</a></div></div>`).join('');
    return kp + `<div class="grid gside"><div class="card"><h2>Executive summary</h2>${exec}</div><div class="card"><h2>Against the pilot targets</h2><p class="sub">Professional offices, the pilot’s segment. Targets from the 8-week Delhi pilot proposal.</p>
      ${barsHTML([{ label: 'Conversion (target 15.7%)', v: d.conv / 0.157, text: pct(d.conv, 1) }, { label: 'Go-live speed (target 7 d)', v: Math.min(1, 7 / d.days), text: d.days.toFixed(1) + ' d' }, { label: 'Fewer chase calls (target 1)', v: Math.min(1, 1 / d.calls), text: d.calls.toFixed(1) }], { max: 1 })}<p class="small muted" style="margin-top:8px">Bars show progress to target; full means target met. Go or no-go rule: conversion at least 14.2% and days to go live at most 10.</p></div></div>
      <div style="height:14px"></div>${chart}
      <div class="grid gside" style="margin-top:14px"><div class="card"><h2>Acquisition channels</h2><p class="sub">All 5,000 leads. Cost per customer is shown two ways: the average acquisition cost of each won customer (the deck’s figures), and every lead’s cost, including dropped leads, divided by the customers won.</p>${chTab}
      <div class="divider"></div><h3>By segment</h3>${barsHTML(d.seg.map(s => ({ label: s.s, v: s.conv, text: pct(s.conv, 1) + ' of ' + s.n.toLocaleString('en-IN') })), { max: Math.max(...d.seg.map(s => s.conv)) })}</div>
      <div class="card" style="align-self:start"><h2>Needs attention in the app</h2><p class="sub">Live counts from cases run in the app (demo runs).</p>${prob}</div></div>
      <h2 style="margin:18px 0 8px">Recommended decisions, ranked by value</h2><p class="small muted" style="margin-bottom:8px">Each estimate changes one lever in the What-If Simulator and holds the rest at today’s rates.</p><div class="grid g4">${recs}</div>`;
  }
};
