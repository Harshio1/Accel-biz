/* ===== 4. Explainable AI-Based Lead Scoring ===== */
const SC = { sel: null, f: 'all', page: 25 };
function scRows() {
  let r = LEADS.filter(l => SC.f === 'all' || l.status === SC.f).slice().sort((a, b) => b.score - a.score);
  return r;
}
function contribBars(l, n) {
  const ex = MODEL.explain(l).sort((a, b) => Math.abs(b.c) - Math.abs(a.c)).slice(0, n);
  const mx = Math.max(...ex.map(e => Math.abs(e.c)), 0.05);
  return ex.map(e => `<div class="contrib"><span>${esc(e.text)}</span><span class="zero"><i class="${e.c >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(e.c) / mx * 50}%"></i></span><span class="mono small" style="text-align:right;color:var(${e.c >= 0 ? '--good' : '--bad'})">${e.c >= 0 ? '+' : '−'}${Math.abs(e.c).toFixed(2)}</span></div>`).join('');
}
MODS.scoring = {
  head: () => ({ t: 'Explainable Lead Scoring', s: 'Every lead gets a win chance from a model trained on the case pack’s past outcomes. Each score shows which facts pushed it up or down. Trained on synthetic data, indicative only.' }),
  render() {
    const rows = scRows(); if (!rows.length) { SC.f = 'all'; return MODS.scoring.render(); } if (!SC.sel || !LEAD_BY[SC.sel]) SC.sel = rows[0].id;
    const l = LEAD_BY[SC.sel], ex = MODEL.explain(l);
    const pos = ex.filter(e => e.c > 0.08).sort((a, b) => b.c - a.c), neg = ex.filter(e => e.c < -0.08).sort((a, b) => a.c - b.c);
    const m = MODEL;
    const kp = `<div class="grid g4" style="margin-bottom:14px">
      <div class="card kpi hl"><span class="l">Ranking quality (AUC)</span><span class="v">${m.auc.toFixed(2)}</span><span class="d">1.00 perfect · 0.50 coin flip · on ${m.nTest} unseen leads</span></div>
      <div class="card kpi"><span class="l">Top 10% of scores convert at</span><span class="v">${pct(m.top10.prec, 1)}</span><span class="d">vs ${pct(m.baseTest, 1)} in the test leads · ${m.top10.lift.toFixed(1)}× lift</span></div>
      <div class="card kpi"><span class="l">Top 20% of leads capture</span><span class="v">${pct(m.recallTop, 0)}</span><span class="d">of the test leads that went live</span></div>
      <div class="card kpi"><span class="l">Trained on</span><span class="v">${m.nTrain.toLocaleString('en-IN')}</span><span class="d">earliest 70% by date, ${FEATS.length} facts; tested on the latest ${m.nTest.toLocaleString('en-IN')}</span></div></div>`;
    const list = `<div class="row" style="margin-bottom:8px">${[['all', 'All'], ['active', 'In the app now'], ['lost', 'Dropped'], ['activated', 'Went live']].map(([k, t]) => `<button class="chip" aria-pressed="${SC.f === k}" data-act="scF" data-k="${k}">${t}</button>`).join('')}</div>
      <div class="scroll"><table><thead><tr><th>#</th><th>Lead</th><th>Segment</th><th>Step</th><th class="r">Win chance</th><th style="width:90px"></th></tr></thead><tbody>${rows.slice(0, SC.page).map((x, i) => `<tr data-row data-act="scSel" data-k="${x.id}" class="${x.id === SC.sel ? 'sel-row' : ''}"><td class="mono muted">${i + 1}</td><td>${leadCell(x)}</td><td class="small">${esc(x.seg)}</td><td>${stageTag(x)}</td><td class="r mono"><b>${pct(x.score, 0)}</b></td><td><div class="meter"><i style="width:${Math.min(100, x.score * 100 * 2)}%"></i></div></td></tr>`).join('')}</tbody></table></div>${rows.length > SC.page ? `<div class="row" style="margin-top:8px"><button class="btn sm" data-act="scMore">Show 25 more</button></div>` : ''}`;
    const det = `<div class="row"><div><h2>${esc(l.name)}</h2><div class="small muted"><span class="mono">${l.id}</span> · ${esc(l.seg)} · ${esc(l.city)}</div></div><span class="sp"></span><div style="text-align:right"><div class="kpi"><span class="v">${pct(l.score, 0)}</span><span class="d">top ${Math.max(1, Math.round((1 - l.pctile) * 100))}% of leads</span></div></div></div>
      <div class="divider"></div>
      <div class="grid g2"><div><h3 class="good">Pushing the score up</h3>${pos.length ? pos.map(e => `<div class="small" style="padding:3px 0">${esc(e.text)}</div>`).join('') : '<p class="small muted">Nothing notable.</p>'}</div>
      <div><h3 class="bad">Pulling the score down</h3>${neg.length ? neg.map(e => `<div class="small" style="padding:3px 0">${esc(e.text)}</div>`).join('') : '<p class="small muted">Nothing notable.</p>'}</div></div>
      <div class="divider"></div><h3>How each fact moved the score</h3><p class="sub" style="margin-bottom:4px">Change in log-odds against an average lead. Right of the line raises the win chance.</p>${contribBars(l, 8)}
      <div class="divider"></div><div class="small"><b>Suggested use:</b> ${l.status === 'active' ? (l.score >= 0.2 ? 'High priority for the sales team. Check the Next Best Action queue for the move to make.' : 'Lower odds. Keep automated follow-up running and spend agent time on higher-ranked leads first.') : l.status === 'activated' ? 'Went live. Compare this score with the facts above to see what the model got right.' : 'Lost. See Win-back Campaigns for recovery potential.'}</div>`;
    const imp = FEATS.map((f, j) => ({ label: f.label, w: m.w[j] })).sort((a, b) => Math.abs(b.w) - Math.abs(a.w));
    const mxw = Math.max(...imp.map(x => Math.abs(x.w)));
    const perf = `<div class="grid g2" style="margin-top:14px"><div class="card"><h2>What the model has learned</h2><p class="sub">Overall weight of each fact. Green raises the win chance, red lowers it.</p>${imp.map(x => `<div class="contrib"><span>${esc(x.label)}</span><span class="zero"><i class="${x.w >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(x.w) / mxw * 50}%"></i></span><span class="mono small" style="text-align:right">${x.w >= 0 ? '+' : '−'}${Math.abs(x.w).toFixed(2)}</span></div>`).join('')}</div>
      <div class="card"><h2>Model performance</h2><p class="sub">Test leads sorted by score into five equal groups. Predicted and actual conversion should rise and fall together.</p>
      <table><thead><tr><th>Score group</th><th class="r">Leads</th><th class="r">Predicted</th><th class="r">Actually went live</th></tr></thead><tbody>${m.bands.map(b => `<tr><td>${b.q === 1 ? 'Highest scores' : b.q === 5 ? 'Lowest scores' : 'Group ' + b.q}</td><td class="r mono">${b.n}</td><td class="r mono">${pct(b.pred, 0)}</td><td class="r mono"><b>${pct(b.act, 0)}</b></td></tr>`).join('')}</tbody></table>
      <p class="small muted" style="margin-top:10px">Method: logistic regression on facts known when a lead arrives (source, segment, team size, turnover, GST and Udyam status, city tier, current provider and connection, telecom spend, products asked about, contact role), trained in this page on the case pack’s ${HIST.length.toLocaleString('en-IN')} leads: ${esc(m.split)}. Nothing from later in the journey is used (no stages, dates, calls or outcome), so it cannot peek at the answer. AUC ${m.auc.toFixed(2)} is a modest result; the data is synthetic, so treat the score as indicative only. Live cases lack some facts; a missing fact counts as average.</p></div></div>`;
    return kp + `<div class="grid gside"><div class="card"><h2>Ranked leads</h2>${list}</div><div class="card" style="align-self:start;position:sticky;top:12px">${det}</div></div>` + perf;
  }
};
ACT.scF = d => { SC.f = d.k; SC.page = 25; SC.sel = null; render(); };
ACT.scSel = d => { SC.sel = d.k; render(); };
ACT.scMore = () => { SC.page += 25; render(); };
