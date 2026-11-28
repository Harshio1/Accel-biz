/* ===== Merged screens =====
   Leads            = Lead Scoring + Customer Journey Replay (one list, one detail panel)
   Funnel & drop-off = Funnel + Why we lose them + Win-back (three tabs over the same lost leads)
   openLead()       = the single way to open any lead from any screen: live cases go to Cases,
                      case-pack leads go to Leads. */
function go(hash) { if (location.hash === '#' + hash) render(); else location.hash = '#' + hash; }
ACT.openLead = d => { const l = LEAD_BY[d.k]; if (!l) return; if (l.live) { CS.sel = d.k; CS.f = 'all'; go('cases'); } else { LD.sel = d.k; go('leads'); } };
ACT.goCases = d => { CS.f = d.k || 'open'; CS.sel = null; go('cases'); };

/* ---------- Leads ---------- */
const LD = { sel: null, f: 'all', q: '', shown: 25 };
function ldRows() {
  const q = LD.q.trim().toLowerCase();
  return LEADS.filter(l => (LD.f === 'all' || l.status === LD.f) && (!q || (l.name + ' ' + l.id + ' ' + l.city).toLowerCase().includes(q))).sort((a, b) => b.score - a.score);
}
function ldListHTML() {
  const rows = ldRows();
  return `<table><thead><tr><th>Lead</th><th>Outcome</th><th class="r">Win chance</th></tr></thead><tbody>${rows.slice(0, LD.shown).map(l => `<tr data-row data-act="ldSel" data-k="${l.id}" class="${l.id === LD.sel ? 'sel-row' : ''}"><td>${leadCell(l)}</td><td>${jrPill(l)}</td><td class="r mono"><b>${pct(l.score, 0)}</b></td></tr>`).join('') || '<tr><td colspan="3" class="empty">No leads match.</td></tr>'}</tbody></table>${rows.length > LD.shown ? `<button class="btn sm" data-act="ldMore" style="margin-top:8px">Show 25 more (${(rows.length - LD.shown).toLocaleString('en-IN')} left)</button>` : ''}`;
}
function scoreWhy(l) {
  const ex = MODEL.explain(l), pos = ex.filter(e => e.c > 0.08).sort((a, b) => b.c - a.c), neg = ex.filter(e => e.c < -0.08).sort((a, b) => a.c - b.c);
  return `<div class="grid g2"><div><h3 class="good">Raises the win chance</h3>${pos.map(e => `<div class="small" style="padding:2px 0">${esc(e.text)}</div>`).join('') || '<p class="small muted">Nothing notable.</p>'}</div>
    <div><h3 class="bad">Lowers it</h3>${neg.map(e => `<div class="small" style="padding:2px 0">${esc(e.text)}</div>`).join('') || '<p class="small muted">Nothing notable.</p>'}</div></div>
    <details class="fold"><summary>Weight of each fact for this lead</summary>${contribBars(l, 8)}</details>`;
}
function modelCard() {
  const m = MODEL, imp = FEATS.map((f, j) => ({ label: f.label, w: m.w[j] })).sort((a, b) => Math.abs(b.w) - Math.abs(a.w)), mx = Math.max(...imp.map(x => Math.abs(x.w)));
  return `<details class="fold card" style="margin-top:14px"><summary><b>How the win chance is calculated</b> <span class="muted small">· AUC ${m.auc.toFixed(2)} · top 10% of scores convert at ${pct(m.top10.prec, 0)} vs ${pct(m.baseTest, 0)} (${m.top10.lift.toFixed(1)}× lift)</span></summary>
    <div class="grid g2" style="margin-top:10px"><div><h3>What the model learned</h3>${imp.map(x => `<div class="contrib"><span>${esc(x.label)}</span><span class="zero"><i class="${x.w >= 0 ? 'pos' : 'neg'}" style="width:${Math.abs(x.w) / mx * 50}%"></i></span><span class="mono small" style="text-align:right">${x.w >= 0 ? '+' : '−'}${Math.abs(x.w).toFixed(2)}</span></div>`).join('')}</div>
    <div><h3>Does it rank well?</h3><table><thead><tr><th>Score group</th><th class="r">Predicted</th><th class="r">Actual</th></tr></thead><tbody>${m.bands.map(b => `<tr><td>${b.q === 1 ? 'Highest scores' : b.q === 5 ? 'Lowest scores' : 'Group ' + b.q}</td><td class="r mono">${pct(b.pred, 0)}</td><td class="r mono"><b>${pct(b.act, 0)}</b></td></tr>`).join('')}</tbody></table>
    <p class="small muted" style="margin-top:8px">Logistic regression on facts known when a lead arrives, trained in the page: ${esc(m.split)}. Nothing from later in the journey is used. Synthetic data, so indicative only.</p></div></div></details>`;
}
MODS.leads = {
  head: () => ({ t: 'Leads', s: 'Every lead ranked by its chance to convert. Open one to see why it scored that way and replay its journey.' }),
  render() {
    if (!LD.sel || !LEAD_BY[LD.sel]) LD.sel = (ldRows()[0] || HIST[0]).id;
    const l = LEAD_BY[LD.sel];
    const chips = [['all', 'All'], ['lost', 'Dropped'], ['activated', 'Went live'], ['active', 'In the app']].map(([k, t]) => `<button class="chip" aria-pressed="${LD.f === k}" data-act="ldF" data-k="${k}">${t}</button>`).join('');
    return `<div class="grid gside2"><div class="card" style="align-self:start"><input class="inp" id="ldq" placeholder="Search name, ID or city" value="${esc(LD.q)}" data-in="ldQ" style="width:100%;margin-bottom:8px" aria-label="Search leads"><div class="row" style="margin-bottom:8px">${chips}</div><div class="scroll" style="max-height:680px" id="ldList">${ldListHTML()}</div></div>
      <div class="card" id="ldDet">${jrDetail(l)}${l.live ? `<div class="row" style="margin-top:10px"><button class="btn" data-act="openLead" data-k="${l.id}">Open in Cases</button></div>` : ''}<div class="divider"></div><h2 style="margin-bottom:6px">Why ${pct(l.score, 0)} win chance</h2>${scoreWhy(l)}</div></div>${modelCard()}`;
  }
};
ACT.ldSel = d => { LD.sel = d.k; render(); };
ACT.ldF = d => { LD.f = d.k; LD.shown = 25; LD.sel = null; render(); };
ACT.ldMore = () => { LD.shown += 25; $('#ldList').innerHTML = ldListHTML(); };
ACT.ldQ = (d, t) => { LD.q = t.value; LD.shown = 25; $('#ldList').innerHTML = ldListHTML(); };

/* ---------- Funnel & drop-off ---------- */
const LOST_TABS = [['funnel', 'Funnel'], ['dropoff', 'Why we lose them'], ['winback', 'Win them back']];
MODS.lost = {
  head: () => ({ t: 'Funnel & drop-off', s: 'Where the 5,000 case-pack leads fall off, why, and which lost leads are worth winning back.' }),
  render() {
    const sub = LOST_TABS.some(t => t[0] === SUB) ? SUB : 'funnel';
    return `<nav class="tabs" aria-label="Sections">${LOST_TABS.map(([k, t]) => `<a href="#lost/${k}" ${k === sub ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav>` + MODS[sub].render();
  },
  after() { const sub = LOST_TABS.some(t => t[0] === SUB) ? SUB : 'funnel'; if (MODS[sub].after) MODS[sub].after(); }
};
ACT.doWin = d => { WBK.reason = d.k; WBK.shown = 25; go('lost/winback'); };
