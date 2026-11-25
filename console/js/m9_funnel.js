/* ===== Funnel (brief section 5.2) =====
   The case pack's cumulative funnel: Lead, Contacted, Needs assessed, Quote accepted, KYC complete,
   Activated. Filters recalculate everything; clicking a step lists the leads that stopped there. */
const FN = { seg: 'All', tier: 'All', city: 'All', src: 'All', lang: 'All', step: null, shown: 40 };
const fnOpts = k => [...new Set(HIST.map(l => l[k]))].sort();
function fnSet() { return HIST.filter(l => (FN.seg === 'All' || l.seg === FN.seg) && (FN.tier === 'All' || String(l.tier) === FN.tier) && (FN.city === 'All' || l.city === FN.city) && (FN.src === 'All' || l.ch === FN.src) && (FN.lang === 'All' || l.lang === FN.lang)); }
MODS.funnel = {
  head: () => ({ t: 'Funnel', s: 'Where the case pack’s leads fall off, from first lead to activation. Each step counts the leads that reached it; the red step is the biggest drop.' }),
  render() {
    const set = fnSet(), n = set.length;
    const cnt = FUNNEL.map(([k, nm]) => ({ k, nm, v: set.filter(l => l.stage >= k).length }));
    const lost = cnt.map((c, i) => i ? cnt[i - 1].v - c.v : 0), lossPct = cnt.map((c, i) => i && cnt[i - 1].v ? lost[i] / cnt[i - 1].v : 0);
    const big = lossPct.indexOf(Math.max(...lossPct.slice(1)));
    const sel = (k, label, opts, fmt) => `<label class="f" style="flex-direction:row;align-items:center;gap:6px">${label}<select class="sel" data-ch="fnSet" data-k="${k}"><option>All</option>${opts.map(o => `<option value="${esc(o)}" ${String(FN[k]) === String(o) ? 'selected' : ''}>${esc(fmt ? fmt(o) : o)}</option>`).join('')}</select></label>`;
    const filt = `<div class="row" style="margin-bottom:12px;gap:10px;flex-wrap:wrap">${sel('seg', 'Segment', SEGS)}${sel('tier', 'City tier', ['1', '2'], t => 'Tier ' + t)}${sel('city', 'City', fnOpts('city'))}${sel('src', 'Lead source', CHANNELS)}${sel('lang', 'Language', fnOpts('lang'))}<span class="sp"></span><button class="btn sm" data-act="fnClear">Clear filters</button></div>`;
    const maxv = Math.max(1, cnt[0].v);
    const bars = cnt.map((c, i) => `<div class="row" data-act="fnStep" data-k="${i}" style="cursor:pointer;gap:12px;margin:8px 0;flex-wrap:nowrap" title="Show the leads that stopped at ${esc(c.nm)}">
      <span style="width:130px;flex:none;font-weight:600">${esc(c.nm)}</span>
      <div style="flex:1;background:var(--surface2);border-radius:6px;height:30px;position:relative;overflow:hidden"><i style="display:block;height:100%;width:${c.v / maxv * 100}%;background:${i === big ? 'var(--accent)' : 'var(--grey-bar)'};border-radius:6px;${FN.step === i ? 'outline:2px solid var(--ink);' : ''}"></i><span class="mono" style="position:absolute;left:10px;top:6px;font-weight:600;color:${c.v / maxv > 0.15 && i === big ? 'var(--accent-ink)' : 'var(--ink)'}">${c.v.toLocaleString('en-IN')}</span></div>
      <span class="mono small" style="width:150px;flex:none;text-align:right">${i ? `<span class="${i === big ? 'bad' : 'muted'}">−${lost[i].toLocaleString('en-IN')} (${pct(lossPct[i], 0)} lost)</span>` : pct(1, 0)}</span></div>`).join('');
    const conv = n ? cnt[cnt.length - 1].v / n : 0;
    const sowhat = n ? `<p class="why" style="margin-top:10px"><b>So what:</b> ${lost[big].toLocaleString('en-IN')} leads were lost between ${esc(cnt[big - 1].nm.toLowerCase())} and ${esc(cnt[big].nm.toLowerCase())}, the biggest drop. ${pct(conv, 1)} of these ${n.toLocaleString('en-IN')} leads were activated.</p>` : '<p class="muted">No leads match these filters.</p>';
    let list = '<p class="small muted">Click a step to list the leads that stopped there.</p>';
    if (FN.step != null) {
      const c = cnt[FN.step], next = cnt[FN.step + 1];
      const stopped = set.filter(l => FN.step === cnt.length - 1 ? l.status === 'activated' : l.stage >= c.k && (!next || l.stage < next.k)).sort((a, b) => b.score - a.score);
      list = `<h3>${FN.step === cnt.length - 1 ? 'Activated' : 'Stopped at ' + esc(c.nm)} · ${stopped.length.toLocaleString('en-IN')} leads</h3><div class="scroll" style="margin-top:6px"><table><thead><tr><th>Lead</th><th>Segment</th><th>Source</th><th>${FN.step === cnt.length - 1 ? 'Monthly value' : 'Recorded reason'}</th><th class="r">Score</th></tr></thead><tbody>${stopped.slice(0, FN.shown).map(l => `<tr data-row data-act="fnLead" data-k="${l.id}" style="cursor:pointer"><td><b>${esc(l.name)}</b><div class="small muted"><span class="mono">${l.id}</span> · ${esc(l.city)}</div></td><td class="small">${esc(l.seg)}</td><td class="small">${esc(l.ch)}</td><td class="small">${l.status === 'activated' ? inr(l.mrr) : esc(l.why)}</td><td class="r mono">${pct(l.score, 0)}</td></tr>`).join('')}</tbody></table></div>${stopped.length > FN.shown ? `<button class="btn sm" data-act="fnMore" style="margin-top:8px">Show 40 more (${stopped.length - FN.shown} left)</button>` : ''}`;
    }
    const kp = `<div class="grid g4" style="margin-bottom:14px">
      <div class="card kpi hl"><span class="l">Leads in this view</span><span class="v">${n.toLocaleString('en-IN')}</span><span class="d">of ${HIST.length.toLocaleString('en-IN')} in the case pack</span></div>
      <div class="card kpi"><span class="l">Activated</span><span class="v">${cnt[cnt.length - 1].v.toLocaleString('en-IN')}</span><span class="d">${pct(conv, 1)} conversion</span></div>
      <div class="card kpi"><span class="l">Never contacted</span><span class="v">${n ? pct(1 - cnt[1].v / n, 0) : '–'}</span><span class="d">${(n - cnt[1].v).toLocaleString('en-IN')} leads stopped at the first step</span></div>
      <div class="card kpi"><span class="l">Biggest drop</span><span class="v" style="font-size:17px;line-height:1.3">${n ? esc(cnt[big - 1].nm) + ' → ' + esc(cnt[big].nm) : '–'}</span><span class="d">${n ? pct(lossPct[big], 0) + ' lost at this step' : ''}</span></div></div>`;
    return kp + `<div class="card">${filt}<h2>Leads reaching each step</h2>${bars}${sowhat}</div><div class="card" style="margin-top:14px">${list}</div>`;
  }
};
ACT.fnSet = (d, t) => { FN[d.k] = t.value; FN.shown = 40; render(); };
ACT.fnClear = () => { Object.assign(FN, { seg: 'All', tier: 'All', city: 'All', src: 'All', lang: 'All', step: null, shown: 40 }); render(); };
ACT.fnStep = d => { FN.step = +d.k; FN.shown = 40; render(); };
ACT.fnMore = () => { FN.shown += 40; render(); };
ACT.fnLead = d => { JR.sel = d.k; location.hash = 'journey'; };
