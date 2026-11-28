/* ===== 8. Real-Time Priority Alerts and Escalation Management ===== */
const AGENTS = [
  { id: 'A1', n: 'Ritu Sharma', base: ['Delhi', 'Lucknow', 'Jaipur'], langs: ['Hindi', 'English', 'Punjabi'] },
  { id: 'A2', n: 'Sanjay Patil', base: ['Mumbai', 'Pune', 'Nagpur'], langs: ['Marathi', 'Hindi'] },
  { id: 'A3', n: 'Lakshmi Iyer', base: ['Chennai', 'Coimbatore'], langs: ['Tamil', 'English'] },
  { id: 'A4', n: 'Imran Qureshi', base: ['Kolkata'], langs: ['English', 'Hindi'] },
  { id: 'A5', n: 'Venkat Rao', base: ['Hyderabad', 'Visakhapatnam'], langs: ['Telugu', 'English'] },
  { id: 'A6', n: 'Gurpreet Singh', base: ['Ludhiana', 'Vadodara', 'Indore'], langs: ['Punjabi', 'Hindi'] },
  { id: 'A7', n: 'Meera Nair', base: ['Kochi', 'Bengaluru'], langs: ['English', 'Tamil'] },
  { id: 'S1', n: 'Arvind Menon (specialist)', base: [], langs: ['English', 'Hindi'], spec: 1 }
];
const AG_BY = Object.fromEntries(AGENTS.map(a => [a.id, a]));
const ATYPES = {
  doc: { n: 'Repeated document failure', sla: 4 }, human: { n: 'Owner asked for a person', sla: 0.25 }, pay: { n: 'Payment stalled', sla: 6 },
  gst: { n: 'GST needed for chosen add-on', sla: 24 }, spec: { n: 'Specialist call due', sla: 24 }, stalled: { n: 'Order stalled', sla: 1 },
  aband: { n: 'Abandoned application', sla: 48 }, raised: { n: 'Escalated from Next Best Action', sla: 4 }
};
const SEVN = ['Low', 'Medium', 'High', 'Critical'];
const AL = { list: [], sel: null, sev: 'All', st: 'All', ty: 'All', seq: 1, extra: {}, raised: [] };
const LEVELS = ['Field agent', 'City supervisor', 'Regional head'];
function alertsFor(l) {
  const out = [], a = (type, sev, trig, why) => out.push({ type, sev, lead: l.id, created: Math.min(trig, ASOF), why });
  const hT = l.handoff ? l.handoff.t : l.lastAct;   // the SLA clock starts at the hand-off
  if (l.docFails >= 2) a('doc', l.docFails >= 3 ? 3 : 2, hT, `${l.docFails} failed checks. Latest: ${lcf(ISSUES[lastIssue(l)])}.`);
  if (l.asksHuman) a('human', 2, hT, 'The owner asked for a person from inside the app. The case arrives pre-filled.');
  if (l.stage === 5 && (l.payFailed || (!l.paid && l.idleH > 12))) a('pay', 2, l.lastAct + 12 * H, l.payFailed ? 'Last payment attempt failed and was not retried.' : 'Payment link unpaid for over 12 hours.');
  if (l.needsGst) a('gst', 1, l.T[2], 'A GST-only add-on is selected but the owner has no GST number.');
  if (l.specialist && l.stage >= 2 && l.stage <= 3) a('spec', 1, l.T[2], `${l.staff} staff, so a specialist call is part of the process.`);
  if (l.stalled) a('stalled', 1, hT, 'The order stopped moving in the app. Send the resume link; call if there is no reply within an hour.');
  return out;
}
/* Alerts are rebuilt from the live cases each time the event log changes. Assignment and resolution
   come from the console's own events (case_assigned, case_resolved); the in-between steps (owner
   contacted, fix in progress, escalation level) are kept for this session only. */
function alertsSync() {
  const list = [];
  LIVE.filter(l => !l.withdrawn).forEach(l => alertsFor(l).forEach(x => {
    x.id = 'AL-' + l.id + '-' + x.type; const ex = AL.extra[x.id] || {};
    const ag = l.assigned ? AGENTS.find(g => g.n === l.assigned.agent) : null;
    x.agent = ag ? ag.id : null; x.level = ex.level || 0; x.hist = (ex.hist || []).slice();
    if (l.assigned) x.hist.unshift(['Assigned to ' + l.assigned.agent + ' (case_assigned)', l.assigned.t]);
    if (l.resolved) { x.status = 'resolved'; x.step = 3; x.hist.push(['Resolved (case_resolved)' + (l.resolved.note ? ': ' + l.resolved.note : ''), l.resolved.t]); }
    else if (x.agent) { x.step = Math.max(1, ex.step || 1); x.status = x.step >= 2 ? 'progress' : 'assigned'; }
    else { x.status = 'new'; x.step = 0; }
    if (l.status === 'activated' && !l.resolved) { x.status = 'resolved'; x.step = 3; x.hist.push(['Order placed in the app', l.T[6]]); }
    list.push(x);
  }));
  AL.list = AL.raised.filter(x => LEAD_BY[x.lead]).concat(list);
  const order = { 3: 0, 2: 1, 1: 2, 0: 3 }; AL.list.sort((a, b) => (a.status === 'resolved') - (b.status === 'resolved') || order[a.sev] - order[b.sev] || a.created - b.created);
}
alertsSync();
function agentLoad() { const m = {}; AL.list.forEach(x => { if (x.agent && x.status !== 'resolved') m[x.agent] = (m[x.agent] || 0) + 1; }); return m; }
function suggestAgent(l, type, loadMap) {
  const load = loadMap || agentLoad();
  let best = null;
  AGENTS.forEach(a => {
    let s = -(load[a.id] || 0) * 0.35, why = [];
    if (a.spec) { if (type === 'spec') { s += 6; why.push('specialist for 16+ staff'); } else s -= 3; }
    if (a.base.includes(l.city)) { s += 3; why.push('covers ' + l.city); }
    if (a.langs.includes(l.lang)) { s += 2; why.push('speaks ' + l.lang); }
    if (!best || s > best.s) best = { a, s, why };
  });
  return best;
}
const dueOf = x => x.created + ATYPES[x.type].sla * H;
const alOpen = () => AL.list.filter(x => x.status !== 'resolved');
function slaPill(x) {
  if (x.status === 'resolved') return '<span class="pill p-good">Closed</span>';
  if (x.step >= 2) return '<span class="pill p-good">Responded</span>';
  const left = dueOf(x) - ASOF; return left < 0 ? `<span class="pill p-bad">Overdue ${fmtDur(-left)}</span>` : `<span class="pill ${left < 2 * H ? 'p-high' : 'p-neutral'}">Due in ${fmtDur(left)}</span>`;
}
const stPill = x => ({ new: '<span class="pill p-neutral">Unassigned</span>', assigned: '<span class="pill p-info">Assigned</span>', progress: '<span class="pill p-high">In progress</span>', resolved: '<span class="pill p-good">Resolved</span>' }[x.status]);
const sevPill = s => pillPri(SEVN[s]);
MODS.alerts = {
  openCount: () => alOpen().filter(x => x.sev >= 2).length,
  raise(l, why, sev) { const x = { id: 'AL-R' + String(AL.seq++).padStart(3, '0'), type: 'raised', sev: SEVN.indexOf(sev), lead: l.id, created: ASOF, why, status: 'new', agent: null, level: 0, hist: [], step: 0 }; AL.raised.unshift(x); AL.list.unshift(x); },
  head: () => ({ t: 'Alerts & Escalation', s: 'Cases from the app that need a person, each with a service deadline, an agent suggestion and a path to resolution. Assign and Resolve are written back to the event log (simulated: no real agent is contacted).' }),
  render() {
    if (!AL.list.length) return liveEmpty('No alerts', 'Alerts appear when a case in the app fails a document twice, stalls, asks for a person, needs GST for an add-on, or has 16+ staff.');
    const open = alOpen(), L = AL.list.filter(x => (AL.sev === 'All' || SEVN[x.sev] === AL.sev) && (AL.st === 'All' || (AL.st === 'open' ? x.status !== 'resolved' : x.status === AL.st)) && (AL.ty === 'All' || x.type === AL.ty));
    if (!AL.sel || !AL.list.find(x => x.id === AL.sel)) AL.sel = L.length ? L[0].id : null;
    const sel = AL.list.find(x => x.id === AL.sel);
    const od = open.filter(x => x.step < 2 && dueOf(x) < ASOF);
    const kp = `<div class="grid g4" style="margin-bottom:14px">
      <div class="card kpi hl"><span class="l">Open alerts</span><span class="v">${open.length}</span><span class="d">${open.filter(x => x.sev >= 2).length} critical or high</span></div>
      <div class="card kpi"><span class="l">Past first-response deadline</span><span class="v ${od.length ? 'bad' : ''}">${od.length}</span><span class="d">${pct(od.length / Math.max(1, open.length), 0)} of open alerts, owner not yet contacted</span></div>
      <div class="card kpi"><span class="l">Not yet assigned</span><span class="v">${open.filter(x => x.status === 'new').length}</span><span class="d">${open.filter(x => x.status === 'new' && x.sev >= 2).length} are critical or high</span></div>
      <div class="card kpi"><span class="l">Resolved</span><span class="v">${AL.list.filter(x => x.status === 'resolved').length}</span><span class="d">from case_resolved events or a placed order</span></div></div>`;
    const filt = `<div class="row" style="margin-bottom:10px">${['All', 'Critical', 'High', 'Medium', 'Low'].map(s => `<button class="chip" aria-pressed="${AL.sev === s}" data-act="alSev" data-k="${s}">${s}</button>`).join('')}<span class="sp"></span>
      <select class="sel" data-ch="alSt" aria-label="Status"><option value="All" ${AL.st === 'All' ? 'selected' : ''}>Any status</option><option value="open" ${AL.st === 'open' ? 'selected' : ''}>Open</option><option value="new" ${AL.st === 'new' ? 'selected' : ''}>Unassigned</option><option value="assigned" ${AL.st === 'assigned' ? 'selected' : ''}>Assigned</option><option value="progress" ${AL.st === 'progress' ? 'selected' : ''}>In progress</option><option value="resolved" ${AL.st === 'resolved' ? 'selected' : ''}>Resolved</option></select>
      <select class="sel" data-ch="alTy" aria-label="Alert type"><option value="All">Any type</option>${Object.entries(ATYPES).map(([k, v]) => `<option value="${k}" ${AL.ty === k ? 'selected' : ''}>${v.n}</option>`).join('')}</select></div>`;
    const table = `<div class="scroll"><table><thead><tr><th>Alert</th><th>Lead</th><th>First response</th><th>Status</th><th>Agent</th></tr></thead><tbody>${L.slice(0, 40).map(x => { const l = LEAD_BY[x.lead]; return `<tr data-row data-act="alSel" data-k="${x.id}" class="sev ${['low', 'med', 'high', 'crit'][x.sev]} ${x.id === AL.sel ? 'sel-row' : ''}"><td>${sevPill(x.sev)}<div class="small" style="margin-top:3px">${ATYPES[x.type].n}</div></td><td>${leadCell(l)}</td><td>${slaPill(x)}</td><td>${stPill(x)}${x.level ? `<div class="tiny warn">${LEVELS[x.level]}</div>` : ''}</td><td class="small">${x.agent ? esc(AG_BY[x.agent].n) : '<span class="muted">–</span>'}</td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">No alerts match.</td></tr>'}</tbody></table></div>${L.length > 40 ? `<p class="small muted" style="margin-top:6px">Showing the 40 most urgent of ${L.length}.</p>` : ''}`;
    let det = '<div class="empty">Select an alert.</div>';
    if (sel) {
      const l = LEAD_BY[sel.lead], sg = suggestAgent(l, sel.type), steps = ['Assigned', 'Owner contacted', 'Fix in progress', 'Resolved'];
      const cur = sel.status === 'resolved' ? 4 : sel.status === 'new' ? 0 : sel.step;
      det = `<div class="row"><div><h2>${ATYPES[sel.type].n}</h2><div class="small muted"><span class="mono">${sel.id}</span> · opened ${fmtDT(sel.created)}</div></div><span class="sp"></span>${sevPill(sel.sev)}</div>
      <p style="margin:10px 0 6px"><b>${esc(l.name)}</b> <span class="muted small">· <span class="mono">${l.id}</span> · ${esc(l.city)} · ${esc(l.lang)}</span></p>
      <p class="why">${esc(sel.why)}</p>
      <div class="row" style="margin:8px 0">${slaPill(sel)}${stPill(sel)}<span class="small muted">at ${STAGES[l.stage]} · ${inr(l.mrr)}/month</span></div>
      <div class="stepper">${steps.map((s, i) => `<div class="${i < cur ? 'done' : i === cur ? 'cur' : ''}">${s}</div>`).join('')}</div>
      <div class="divider"></div>
      ${sel.status === 'resolved' ? '<p class="good"><b>Resolved.</b> The lead has moved on and will drop out of the priority queue.</p>' : `
      <h3>${sel.agent ? 'Assigned to' : 'Assign an agent'}</h3>
      ${sel.agent ? `<p style="margin:4px 0 8px">${esc(AG_BY[sel.agent].n)} <span class="small muted">· ${AG_BY[sel.agent].langs.join(', ')}</span></p>` : `<p class="small muted" style="margin:4px 0 8px">Suggested: <b>${esc(sg.a.n)}</b> (${sg.why.join(', ') || 'lowest current load'}).</p>`}
      <div class="row"><select class="sel" id="alAg" aria-label="Agent">${AGENTS.map(a => `<option value="${a.id}" ${(sel.agent || sg.a.id) === a.id ? 'selected' : ''}>${esc(a.n)} · ${(agentLoad()[a.id] || 0)} open</option>`).join('')}</select><button class="btn" data-act="alAssign">${sel.agent ? 'Reassign' : 'Assign'}</button></div>
      <div class="divider"></div><h3>Progress</h3>
      <div class="row" style="margin-top:6px">${sel.status === 'new' ? '<span class="small muted">Assign an agent to start.</span>' : sel.step < 2 ? '<button class="btn pri" data-act="alAdv">Mark owner contacted</button>' : sel.step === 2 ? '<button class="btn pri" data-act="alAdv">Mark fix in progress</button>' : '<button class="btn pri" data-act="alRes">Resolve</button>'}${sel.status !== 'new' && sel.step < 3 ? '<button class="btn" data-act="alRes">Resolve now</button>' : ''}
      ${sel.level < 2 ? `<button class="btn" data-act="alEsc">Escalate to ${LEVELS[sel.level + 1].toLowerCase()}</button>` : '<span class="small muted">At the top escalation level</span>'}</div>`}
      <div class="divider"></div><h3>History</h3><div style="margin-top:4px">${[['Alert raised', sel.created]].concat(sel.hist).sort((a, b) => a[1] - b[1]).map(h => `<div class="small" style="padding:2px 0"><span class="mono muted">${fmtDT(h[1])}</span> · ${esc(h[0])}</div>`).join('')}</div>`;
    }
    const ld = agentLoad();
    const byType = Object.entries(ATYPES).map(([k, v]) => ({ label: v.n, v: open.filter(x => x.type === k).length, text: String(open.filter(x => x.type === k).length) })).filter(x => x.v);
    const team = `<div class="grid g2" style="margin-top:14px"><div class="card"><h2>Open alerts by type</h2>${barsHTML(byType)}</div><div class="card"><h2>Agent workload</h2><p class="sub">Open alerts per agent. Unassigned: ${open.filter(x => !x.agent).length}.</p>${barsHTML(AGENTS.map(a => ({ label: a.n, v: ld[a.id] || 0, text: String(ld[a.id] || 0) })), { max: Math.max(5, ...Object.values(ld)) })}</div></div>`;
    return kp + `<div class="grid gside"><div class="card"><h2>Alert queue</h2>${filt}${table}</div><div class="card" style="align-self:start;position:sticky;top:12px">${det}</div></div>` + team;
  }
};
ACT.alSev = d => { AL.sev = d.k; render(); };
ACT.alSt = (d, t) => { AL.st = t.value; render(); };
ACT.alTy = (d, t) => { AL.ty = t.value; render(); };
ACT.alSel = d => { AL.sel = d.k; render(); };
const alCur = () => AL.list.find(x => x.id === AL.sel);
const alExtra = x => (AL.extra[x.id] = AL.extra[x.id] || { step: x.step, level: x.level, hist: [] });
ACT.alAssign = () => { const x = alCur(), id = $('#alAg').value; caseEvent('case_assigned', x.lead, { agent: AG_BY[id].n }); toast('Assigned to ' + AG_BY[id].n + ' (simulated)'); };
ACT.alAdv = () => { const x = alCur(), e = alExtra(x); e.step = Math.max(1, x.step) + 1; e.hist.push([e.step === 2 ? 'Owner contacted' : 'Fix in progress', ASOF]); alertsSync(); render(); };
ACT.alRes = () => { const x = alCur(); caseEvent('case_resolved', x.lead, { note: ATYPES[x.type].n + ' resolved' }); toast('Resolved: ' + LEAD_BY[x.lead].name + ' (simulated)'); };
ACT.alEsc = () => { const x = alCur(), e = alExtra(x); e.level = x.level + 1; e.hist.push(['Escalated to ' + LEVELS[e.level], ASOF]); alertsSync(); toast('Escalated to ' + LEVELS[e.level].toLowerCase()); render(); };
