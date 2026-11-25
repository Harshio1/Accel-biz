/* ===== 1. AI-Powered Next Best Action ===== */
const AX = {
  human: { n: 'Hand to a field agent now', rate: 0.74 }, docCall: { n: 'Field agent calls to fix the documents', rate: 0.62 },
  docMsg: { n: 'Send the exact document fix on WhatsApp', rate: 0.55 }, docPrompt: { n: 'Prompt the owner to upload the 4 documents', rate: 0.5 },
  gst: { n: 'Agent helps the owner get a GST number', rate: 0.45 }, payRetry: { n: 'Resend the payment link and offer a UPI retry', rate: 0.58 },
  install: { n: 'Chase the install team for a slot', rate: 0.66 }, specialist: { n: 'Book the specialist call', rate: 0.5 },
  quoteCall: { n: 'Call to walk through the quote', rate: 0.38 }, quoteMsg: { n: 'Resend the quote on WhatsApp in the owner’s language', rate: 0.31 },
  reach: { n: 'Message first, then call in the 6 to 8 pm window', rate: 0.27 }, video: { n: 'Offer a 10-minute video call instead of a visit', rate: 0.4 },
  nudge: { n: 'Send a final nudge before write-off', rate: 0.18 }, resume: { n: 'Send the resume link; call if no reply within an hour', rate: 0.45 },
  wait: { n: 'No action yet, the case is moving at normal pace', rate: 0 }
};
/* The rates above are assumptions for the demo (no action history exists in the case data).
   The queue holds the cases in progress in the customer app (accel_events). */
const NB = { pri: 'All', seg: 'All', sel: null, shown: 20, log: [], seq: 1 };
const uiRand = mulberry32(4242);

function nbaFor(l) {
  const idle = l.idleH, ago = fmtDur(idle * H), lg = liveGivenStage;
  let key, why;
  if (l.resolved) { key = 'wait'; why = 'A person resolved the hand-off (case_resolved): ' + (l.resolved.note || '') + '.'; }
  else if (l.asksHuman) { key = 'human'; why = 'The owner asked for a person. Waiting makes the case colder; the case arrives pre-filled for the agent.'; }
  else if (l.docFails >= 2) { key = 'docCall'; why = `Document checks failed ${l.docFails} times (latest: ${lcf(ISSUES[lastIssue(l)])}). The rule is to call after a second failure: paperwork is where ${REASON_BY.paper.n.toLowerCase()} lost ${HIST.filter(x => x.reason === 'paper').length} leads in the case data.`; }
  else if (l.stalled) { key = 'resume'; why = 'The order stopped moving in the app. The owner can carry on from the resume link without starting again.'; }
  else if (l.needsGst) { key = 'gst'; why = 'A GST-only add-on is in the basket but the owner has no GST number, so the order cannot proceed as quoted.'; }
  else if (l.stage === 5 && (l.payFailed || (!l.paid && idle > 12))) { key = 'payRetry'; why = l.payFailed ? 'The last payment attempt failed and was not retried.' : `Payment link sent ${ago} ago and still unpaid.`; }
  else if (l.stage === 5 && l.paid && idle > 48) { key = 'install'; why = `Paid ${ago} ago but no install slot confirmed. ${pct(lg(5), 0)} of leads that reach this step go live.`; }
  else if (l.specialist && l.stage >= 2 && l.stage <= 3) { key = 'specialist'; why = `${l.staff} staff, so the Plus bundle applies and the process calls for a specialist call.`; }
  else if (l.stage === 4 && l.docFails === 1) { key = idle > 48 ? 'docCall' : 'docMsg'; why = `One document check failed (${lcf(ISSUES[l.attempts[0][0]])}) ${ago} ago and the owner has not re-uploaded.`; }
  else if (l.stage === 4 && idle > 24) { key = 'docMsg'; why = `Documents submitted ${ago} ago with no verification result recorded.`; }
  else if (idle > 7 * 24) { key = 'nudge'; why = `Silent for ${ago}. Leads are written off at 10 days.`; }
  else if (l.stage === 3 && idle > 24) { key = 'docPrompt'; why = `Consent given ${ago} ago but no documents yet. ${pct(lg(3), 0)} of leads at this step go live.`; }
  else if (l.stage === 2 && idle > 24) { key = l.quoteViewed ? 'quoteCall' : 'quoteMsg'; why = l.quoteViewed ? `The owner opened the quote but has been silent for ${ago}. Price questions are best handled live.` : `Quote sent ${ago} ago and never opened.`; }
  else if (l.stage === 1 && idle > 24) { key = 'video'; why = `Advice done ${ago} ago and no next step. A visit is the usual blocker.`; }
  else if (l.stage === 0 && idle > 6) { key = 'reach'; why = `Lead created ${ago} ago and the owner has not engaged. ${l.resp24 ? '' : 'First response took over 24 h, which lowers conversion. '}`; }
  else { key = 'wait'; why = 'Within the normal pace for this step.'; }
  /* urgency starts from what the case needs; the lead score, value and idle time only order cases within a band */
  const BASE = { human: 88, docCall: 80, payRetry: 72, resume: 70, gst: 64, install: 60, specialist: 50, docMsg: 46, docPrompt: 40, quoteCall: 36, quoteMsg: 32, video: 30, reach: 30, nudge: 28, wait: 8 };
  const idleF = Math.min(1, idle / 2);   // live cases: hours idle on the console clock
  let u = BASE[key] + 4 * l.pctile + 3 * Math.min(1, l.mrr / 12000) + 3 * idleF;
  return { lead: l, key, why, u: Math.min(100, u) };
}
let NBA_ALL = [], NBA_T = null;
function nbaCompute() {
  NBA_ALL = LIVE.filter(l => l.status === 'active' && !l.withdrawn).map(nbaFor);
  NBA_T = { c: 78, h: 60, m: 40 };   /* fixed bands: a handful of live cases is too few for quantiles */
  NBA_ALL.forEach(x => x.pri = x.u >= NBA_T.c ? 'Critical' : x.u >= NBA_T.h ? 'High' : x.u >= NBA_T.m ? 'Medium' : 'Low');
  NBA_ALL.sort((a, b) => b.u - a.u);
}
nbaCompute();
function rateFor(k) { const h = NB.log.filter(e => e.ax === k && e.res !== 'waiting'); return { n: h.length, r: h.length ? h.filter(e => e.res === 'resolved').length / h.length : AX[k].rate, assumed: !h.length }; }

MODS.nba = {
  critCount: () => NBA_ALL.filter(x => x.pri === 'Critical').length,
  head: () => ({ t: 'Next Best Action', s: 'Cases in progress in the customer app, ranked by how urgently they need a person, each with one recommended action and the reason behind it. Updates live as owners use the app.' }),
  render() {
    if (!NBA_ALL.length) return liveEmpty('No cases in progress', 'Cases appear here as owners use the customer app in this browser. Finished orders leave the queue.');
    const cnt = p => NBA_ALL.filter(x => x.pri === p).length;
    let rows = NBA_ALL.filter(x => (NB.pri === 'All' || x.pri === NB.pri) && (NB.seg === 'All' || x.lead.seg === NB.seg));
    if (!NB.sel || !LEAD_BY[NB.sel]) NB.sel = rows.length ? rows[0].lead.id : null;
    const sel = NBA_ALL.find(x => x.lead.id === NB.sel);
    const kp = `<div class="grid g4" style="margin-bottom:14px">
      <div class="card kpi hl"><span class="l">Need attention now</span><span class="v">${cnt('Critical') + cnt('High')}</span><span class="d">${cnt('Critical')} critical, ${cnt('High')} high</span></div>
      <div class="card kpi"><span class="l">Cases in progress (demo runs)</span><span class="v">${NBA_ALL.length}</span><span class="d">${NBA_ALL.filter(x => x.key === 'wait').length} moving at normal pace</span></div>
      <div class="card kpi"><span class="l">Monthly value at risk (critical + high)</span><span class="v">${inr(NBA_ALL.filter(x => x.pri === 'Critical' || x.pri === 'High').reduce((s, x) => s + x.lead.mrr, 0))}</span><span class="d">priced in the app</span></div>
      <div class="card kpi"><span class="l">Actions logged this session</span><span class="v">${NB.log.length}</span><span class="d">${NB.log.filter(e => e.res === 'resolved').length} resolved (simulated outcome)</span></div></div>`;
    const filt = `<div class="row" style="margin-bottom:10px">${['All', 'Critical', 'High', 'Medium', 'Low'].map(p => `<button class="chip" aria-pressed="${NB.pri === p}" data-act="nbPri" data-k="${p}">${p}${p === 'All' ? '' : ' ' + cnt(p)}</button>`).join('')}<span class="sp"></span><label class="f" style="flex-direction:row;align-items:center;gap:6px">Segment<select class="sel" data-ch="nbSeg" id="nbSeg"><option>All</option>${SEGS.map(s => `<option ${NB.seg === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>`;
    const table = `<div class="scroll"><table><thead><tr><th>Priority</th><th>Lead</th><th>Step</th><th class="r">Idle</th><th class="r">Win chance</th><th>Recommended action</th></tr></thead><tbody>${rows.slice(0, NB.shown).map(x => `<tr data-row data-act="nbSel" data-k="${x.lead.id}" class="sev ${x.pri === 'Critical' ? 'crit' : x.pri === 'High' ? 'high' : x.pri === 'Medium' ? 'med' : 'low'} ${x.lead.id === NB.sel ? 'sel-row' : ''}"><td>${pillPri(x.pri)}</td><td>${leadCell(x.lead)}</td><td>${stageTag(x.lead)}</td><td class="r mono">${fmtDur(x.lead.idleH * H)}</td><td class="r mono">${pct(x.lead.score, 0)}</td><td class="small">${AX[x.key].n}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No leads match this filter.</td></tr>'}</tbody></table></div>${rows.length > NB.shown ? `<div class="row" style="margin-top:8px"><button class="btn sm" data-act="nbMore">Show 20 more (${rows.length - NB.shown} left)</button></div>` : ''}`;
    let det = '<div class="empty">Select a lead.</div>';
    if (sel) {
      const l = sel.lead, rt = rateFor(sel.key), evs = buildEvents(l).filter(e => e.type !== 'call' && e.type !== 'now').slice(-3);
      const done = NB.log.find(e => !e.hist && e.lead === l.id && e.res === 'waiting');
      det = `<div class="row"><div><h2>${esc(l.name)}</h2><div class="small muted"><span class="mono">${l.id}</span> · ${esc(l.contact)} · ${esc(l.city)} · ${esc(l.lang)}</div></div><span class="sp"></span>${pillPri(sel.pri)}</div>
      ${stageBar(l)}
      <div class="divider"></div>
      <h3>Recommended action</h3>
      <p style="font-size:15px;font-weight:500;margin:4px 0 6px">${AX[sel.key].n}</p>
      <p class="why"><b>Why:</b> ${esc(sel.why)}</p>
      ${sel.key !== 'wait' ? `<p class="why" style="margin-top:6px">${rt.assumed ? `Assumed success rate ${pct(rt.r, 0)} (no history yet in the case data).` : `This action has resolved ${pct(rt.r, 0)} of ${rt.n} cases logged this session.`}</p>` : ''}
      <div class="row" style="margin:12px 0">${sel.key !== 'wait' ? (done ? `<span class="pill p-info">Action logged, awaiting outcome</span>` : `<button class="btn pri" data-act="nbLog" data-k="${l.id}">Log action taken</button>`) : ''}<a class="btn" href="#journey" data-act="nbJourney" data-k="${l.id}">Open journey</a></div>
      <div class="divider"></div>
      <h3>Signals</h3>
      <div class="grid g2" style="margin-top:6px;font-size:12.5px"><div><span class="muted">Win chance</span><br><b class="mono">${pct(l.score, 0)}</b> <span class="muted">(top ${Math.round((1 - l.pctile) * 100) || 1}%)</span></div><div><span class="muted">Quoted</span><br><b class="mono">${inr(l.mrr)}</b>/month</div><div><span class="muted">Failed checks</span><br><b class="mono">${l.docFails}</b></div><div><span class="muted">Advisor mode</span><br><b class="mono">${esc(l.mode || 'tap')}</b></div></div>
      <div class="divider"></div><h3>Latest activity</h3>
      ${evs.map(e => `<div class="small" style="padding:3px 0"><span class="mono muted">${fmtDT(e.t)}</span> · ${esc(e.title)}${e.detail ? ' <span class="muted">· ' + esc(e.detail) + '</span>' : ''}</div>`).join('')}`;
    }
    const mine = NB.log.filter(e => !e.hist);
    const byAx = Object.keys(AX).filter(k => k !== 'wait').map(k => ({ k, ...rateFor(k) })).sort((a, b) => b.r - a.r);
    const tracker = `<div class="grid gside" style="margin-top:14px"><div class="card"><h2>Action tracker</h2><p class="sub">Actions logged in this session. Check the outcome to simulate 24 hours later (random, labelled simulated); a resolved action writes <span class="mono">case_resolved</span> to the event log.</p>
      ${mine.length ? `<table><thead><tr><th>Lead</th><th>Action</th><th>Status</th><th></th></tr></thead><tbody>${mine.map(e => `<tr><td class="small"><b>${esc(LEAD_BY[e.lead].name)}</b><br><span class="mono muted">${e.lead}</span></td><td class="small">${AX[e.ax].n}</td><td>${e.res === 'waiting' ? '<span class="pill p-info">Awaiting outcome</span>' : e.res === 'resolved' ? '<span class="pill p-good">Resolved</span>' : '<span class="pill p-bad">Not resolved</span>'}</td><td>${e.res === 'waiting' ? `<button class="btn sm" data-act="nbCheck" data-k="${e.id}">Check outcome (simulated)</button>` : e.res === 'unresolved' ? `<button class="btn sm" data-act="nbEsc" data-k="${e.id}">Escalate</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No actions logged yet. Pick a lead and choose Log action taken.</div>'}</div>
      <div class="card"><h2>Assumed success rates</h2><p class="sub">Starting assumptions for each action, replaced by this session’s results once actions are logged.</p>${barsHTML(byAx.map(a => ({ label: AX[a.k].n, v: a.r, text: pct(a.r, 0) + ' · ' + a.n })), { max: 1 })}</div></div>`;
    return kp + `<div class="grid gside"><div class="card"><h2>Priority queue</h2>${filt}${table}</div><div class="card" style="align-self:start;position:sticky;top:12px">${det}</div></div>` + tracker;
  }
};
ACT.nbPri = d => { NB.pri = d.k; NB.shown = 20; render(); };
ACT.nbSeg = (d, t) => { NB.seg = t.value; NB.shown = 20; render(); };
ACT.nbSel = d => { NB.sel = d.k; render(); };
ACT.nbMore = () => { NB.shown += 20; render(); };
ACT.nbJourney = d => { JR.sel = d.k; };
ACT.nbLog = d => { const x = NBA_ALL.find(y => y.lead.id === d.k); NB.log.push({ id: 'n' + NB.seq++, ax: x.key, lead: d.k, res: 'waiting' }); toast('Action logged for ' + LEAD_BY[d.k].name); render(); };
ACT.nbCheck = d => {
  const e = NB.log.find(y => y.id === d.k), l = LEAD_BY[e.lead];
  const p = clamp(AX[e.ax].rate * (0.85 + 0.5 * l.score), 0.05, 0.95);
  const ok = uiRand() < p; e.res = ok ? 'resolved' : 'unresolved';
  if (ok) caseEvent('case_resolved', l.id, { note: 'Simulated: ' + AX[e.ax].n });
  toast(ok ? 'Resolved (simulated): ' + l.name : 'Not resolved (simulated): ' + l.name + ' still stuck'); render();
};
ACT.nbEsc = d => { const e = NB.log.find(y => y.id === d.k); if (MODS.alerts && MODS.alerts.raise) { MODS.alerts.raise(LEAD_BY[e.lead], 'Action did not resolve: ' + AX[e.ax].n, 'High'); toast('Escalated to Alerts & Escalation'); renderNav(); } };
