/* ===== Cases: one work queue for every case from the app =====
   Replaces three screens that showed the same live cases (Live journeys, Next Best Action,
   Alerts & Escalation). Each case now has ONE row and ONE detail panel with:
   - its next best action (nbaFor, m1_nba.js),
   - its SLA: the response deadline for the problem it has (ATYPES, m8_alerts.js),
   - assign / resolve (written to the shared event log),
   - documents, consent and timeline.
   SLA = Service Level Agreement: the promise of how fast a person responds. A case is
   "breached" when its deadline passes and nobody has resolved it. A breached case is
   escalated automatically: first to the city supervisor, then to the regional head. */
const CS = { f: 'open', sel: null, agent: null };
const SLA = { skew: 0 };                       // demo fast-forward of the SLA clock, in ms
const slaNow = () => ASOF + SLA.skew;
const SLA_SOON = 30 * 60e3;                    // "due soon" = less than 30 minutes left

/* everything the console knows about one live case, in one object */
function caseOf(l) {
  const closed = l.status === 'activated' || l.status === 'cancelled' || !!l.resolved || l.withdrawn;
  const nb = l.status === 'active' && !l.withdrawn ? nbaFor(l) : null;
  const al = alertsFor(l).map(x => Object.assign(x, { due: x.created + ATYPES[x.type].sla * H }));
  const first = al.slice().sort((a, b) => a.due - b.due)[0] || null;
  let sla = null;
  if (first && l.status !== 'cancelled') {
    const doneAt = l.resolved ? l.resolved.t : l.status === 'activated' ? l.T[6] : null;
    if (closed) sla = { state: doneAt != null && doneAt <= first.due ? 'met' : 'late', a: first };
    else {
      const left = first.due - slaNow();
      const over = -left, lvl = left >= 0 ? 0 : over > ATYPES[first.type].sla * H ? 2 : 1;
      sla = { state: left < 0 ? 'breached' : left < SLA_SOON ? 'soon' : 'ok', left, a: first, level: lvl };
    }
  }
  let pri = nb ? (nb.u >= 78 ? 'Critical' : nb.u >= 60 ? 'High' : nb.u >= 40 ? 'Medium' : 'Low') : null;
  if (sla && sla.state === 'breached') pri = 'Critical';
  else if (sla && sla.state === 'soon' && pri !== 'Critical') pri = 'High';
  const u = (nb ? nb.u : 0) + (sla && sla.state === 'breached' ? 100 : sla && sla.state === 'soon' ? 40 : 0);
  return { l, nb, sla, pri, u, closed, needsPerson: !!(l.handoff && !l.handoff.soft && !l.resolved && l.status === 'active') };
}
function allCases() { return LIVE.map(caseOf).sort((a, b) => (a.closed - b.closed) || (b.u - a.u)); }
const CS_FILTERS = [
  ['open', 'Open', c => !c.closed],
  ['breached', 'SLA breached', c => c.sla && c.sla.state === 'breached'],
  ['person', 'Needs a person', c => c.needsPerson],
  ['ordered', 'Ordered', c => c.l.status === 'activated'],
  ['cancelled', 'Cancelled', c => c.l.status === 'cancelled'],
  ['all', 'All', () => true]
];
function slaPill2(s) {
  if (!s) return '<span class="muted small">–</span>';
  if (s.state === 'met') return '<span class="pill p-good">Met</span>';
  if (s.state === 'late') return '<span class="pill p-neutral">Closed late</span>';
  if (s.state === 'breached') return `<span class="pill p-bad">Breached ${fmtDur(-s.left)}</span>`;
  return `<span class="pill ${s.state === 'soon' ? 'p-high' : 'p-neutral'}">${fmtDur(s.left)} left</span>`;
}
const LEVEL_TXT = ['Field agent', 'City supervisor', 'Regional head'];

function caseDetail(c) {
  const l = c.l, [st, cls] = liveStatus(l), ds = docState(l), s = c.sla;
  const sg = suggestAgent(l, s ? s.a.type : 'human');
  const agentId = CS.agent || (l.assigned ? (AGENTS.find(a => a.n === l.assigned.agent) || sg.a).id : sg.a.id);
  const tl = buildEvents(l).filter(e => e.type !== 'now').map(e => `<div class="ev ${e.tone}"><span class="dot"></span><div class="tt">${esc(e.title)}</div>${e.detail ? `<div class="small muted">${esc(e.detail)}</div>` : ''}<div class="ts">${new Date(Date.now() - (ASOF - e.t)).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div></div>`).join('');
  const due = s ? new Date(Date.now() - (ASOF - s.a.due) - SLA.skew).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
  const slaBox = !s ? '' : s.state === 'met' ? `<div class="slabox ok"><b>SLA met.</b> ${esc(ATYPES[s.a.type].n)} was handled before the ${fmtDur(ATYPES[s.a.type].sla * H)} deadline.</div>`
    : s.state === 'late' ? `<div class="slabox"><b>Closed after the deadline.</b> ${esc(ATYPES[s.a.type].n)} had a ${fmtDur(ATYPES[s.a.type].sla * H)} SLA.</div>`
    : `<div class="slabox ${s.state === 'breached' ? 'bad' : s.state === 'soon' ? 'warn' : ''}"><div class="row" style="gap:8px"><b>SLA · ${esc(ATYPES[s.a.type].n)}</b><span class="sp"></span>${slaPill2(s)}</div>
      <div class="small" style="margin-top:4px">A person must act within <b>${fmtDur(ATYPES[s.a.type].sla * H)}</b>, by <b>${due}</b>.${s.state === 'breached' ? ` The deadline has passed, so this case is escalated to the <b>${LEVEL_TXT[s.level]}</b>.` : ''}</div>
      <div class="stepper" style="margin-bottom:0">${LEVEL_TXT.map((t, i) => `<div class="${i < s.level ? 'done' : i === s.level ? 'cur' : ''}">${t}</div>`).join('')}</div></div>`;
  return `<div class="row"><div><h2>${esc(l.name)}</h2><div class="small muted"><span class="mono">${l.id}</span> · ${esc(l.city)} · ${l.staff} staff · ${esc(l.lang)}${l.demo ? ' · demo run' : ''}</div></div><span class="sp"></span><span class="pill ${cls}">${st}</span></div>
    <div style="margin-top:10px">${stageBar(l, l.status !== 'activated')}</div>
    ${slaBox}
    ${l.status === 'cancelled' ? `<div class="slabox bad"><b>Plan cancelled${l.cancel.afterOrder ? ' after ordering' : ''}.</b> Reason: ${esc(l.cancel.reason || 'not given')}.<div class="small" style="margin-top:4px">Next step: a retention call within a day${/cost/i.test(l.cancel.reason) ? ', offering the Lite bundle' : /long|setup/i.test(l.cancel.reason) ? ', with a confirmed install date' : ''}.</div></div>` : ''}
    ${c.nb && c.nb.key !== 'wait' ? `<h3 style="margin-top:12px">Next best action</h3><p style="font-weight:500;margin:3px 0">${esc(AX[c.nb.key].n)}</p><p class="why">${esc(c.nb.why)}</p>` : c.l.status === 'cancelled' ? '' : c.l.status === 'activated' ? '<p class="good" style="margin-top:12px"><b>Order placed.</b> Nothing to do.</p>' : c.l.resolved ? `<p class="good" style="margin-top:12px"><b>Resolved:</b> ${esc(l.resolved.note || '')}</p>` : '<p class="small muted" style="margin-top:12px">Moving at a normal pace. No action needed yet.</p>'}
    ${c.closed ? '' : `<div class="actions"><label class="small muted" for="csAg">Agent</label><select class="sel" id="csAg" data-ch="csAgent">${AGENTS.map(a => `<option value="${a.id}" ${agentId === a.id ? 'selected' : ''}>${esc(a.n)}${a.id === sg.a.id ? ' (suggested)' : ''}</option>`).join('')}</select><button class="btn" data-act="csAssign" data-k="${l.id}">${l.assigned ? 'Reassign' : 'Assign'}</button>
      <input class="inp" id="csNote" placeholder="Resolution note (optional)"><button class="btn pri" data-act="csResolve" data-k="${l.id}">Mark resolved</button></div>
      <p class="tiny muted">${l.assigned ? 'Assigned to <b>' + esc(l.assigned.agent) + '</b>. ' : 'Suggested: ' + esc(sg.why.join(', ') || 'lowest current load') + '. '}Simulated: no one is really contacted.</p>`}
    <div class="facts"><div><span>Bundle</span><b>${l.mrrEst ? '–' : esc(l.bundle) + ' · ' + inr(l.mrr)}</b></div><div><span>Win chance</span><b>${pct(l.score, 0)}</b></div><div><span>Last step</span><b>${agoTxt(realAgo(l))}</b></div><div><span>Advisor</span><b>${MODE_TXT[l.mode] || esc(l.mode)}</b></div></div>
    <details class="fold"><summary>Documents and consent</summary>
      ${ds ? `<table style="margin:6px 0"><tbody>${ds.map((d, i) => `<tr><td class="small">${DOCS[i]}</td><td>${d.ok === 1 ? '<span class="pill p-good">Passed</span>' : d.ok === 2 ? '<span class="pill p-info">Pending</span>' : `<span class="pill ${d.ok === 3 ? 'p-high' : 'p-bad'}">${d.ok === 3 ? 'Warning' : 'Failed'}</span><div class="tiny muted">${esc(d.t)}</div>`}</td></tr>`).join('')}</tbody></table>` : '<p class="small muted">Not reached yet.</p>'}
      <div class="small mono">GSTIN ${l.gstin ? esc(l.gstin.replace(/\*/g, '•')) : '–'} · Udyam ${l.udyamNo ? esc(l.udyamNo.replace(/\*/g, '•')) : '–'}</div>
      <p class="small" style="margin-top:6px">${l.consent ? 'Consent: ' + esc(l.consent.purpose) + ' <span class="muted">(notice ' + esc(l.consent.noticeVersion) + ', ' + esc(l.consent.language) + ')</span>' : '<span class="muted">' + (l.withdrawn ? 'Consent withdrawn: documents deleted.' : 'No consent yet.') + '</span>'}</p>
      <p class="tiny muted">IDs are masked. Document images never leave the owner’s phone.</p></details>
    <details class="fold" open><summary>Timeline</summary><div class="tl" style="max-height:320px;overflow:auto">${tl}</div></details>`;
}

MODS.cases = {
  head: () => ({ t: 'Cases', s: 'Every case from the customer app in one queue: what it needs next, its SLA deadline, and who owns it.' }),
  render() {
    const C = allCases();
    const tools = `<details class="fold" style="margin-top:14px"><summary>Demo tools</summary><div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" data-act="lvDemo">Load demo cases</button><button class="btn sm" data-act="lvReset">Reset demo</button></div>
      <textarea class="inp" id="lvImp" rows="2" style="width:100%;margin-top:8px" placeholder='Import: paste a JSON array of events (fallback if the app runs on another address)'></textarea><button class="btn sm" data-act="lvImport" style="margin-top:6px">Import events</button></details>`;
    if (!C.length) return liveEmpty('No cases yet', 'Start a journey in the customer app in this browser and it appears here within a second.') + tools;
    const F = CS_FILTERS.find(f => f[0] === CS.f) || CS_FILTERS[0], rows = C.filter(F[2]);
    if (!CS.sel || !LEAD_BY[CS.sel] || !LEAD_BY[CS.sel].live) CS.sel = (rows[0] || C[0]).l.id;
    const sel = C.find(c => c.l.id === CS.sel);
    const open = C.filter(c => !c.closed), br = C.filter(c => c.sla && c.sla.state === 'breached'), soon = C.filter(c => c.sla && c.sla.state === 'soon');
    const fin = C.filter(c => c.sla && (c.sla.state === 'met' || c.sla.state === 'late')), met = fin.filter(c => c.sla.state === 'met');
    const kp = `<div class="strip">
      <div><span class="l">Open cases</span><span class="v">${open.length}</span><span class="d">${C.filter(c => c.needsPerson).length} need a person</span></div>
      <div class="${br.length ? 'alarm' : ''}"><span class="l">SLA breached</span><span class="v">${br.length}</span><span class="d">deadline passed, escalated</span></div>
      <div><span class="l">Due in 30 min</span><span class="v">${soon.length}</span><span class="d">act before they breach</span></div>
      <div><span class="l">SLA met</span><span class="v">${fin.length ? pct(met.length / fin.length, 0) : '–'}</span><span class="d">${met.length} of ${fin.length} closed cases on time</span></div></div>`;
    const chips = `<div class="row" style="margin-bottom:10px">${CS_FILTERS.map(([k, t, f]) => `<button class="chip" aria-pressed="${CS.f === k}" data-act="csF" data-k="${k}">${t} <span class="muted">${C.filter(f).length}</span></button>`).join('')}<span class="sp"></span>
      <button class="btn sm" data-act="lvDemo" title="Adds six sample cases from the app (labelled Demo run)">Load sample cases</button><button class="btn sm" data-act="csSkip" title="Demo only: move the SLA clock forward to show what happens when a deadline passes">Skip ahead 30 min</button>${SLA.skew ? `<button class="btn sm" data-act="csNow">Back to now</button>` : ''}</div>`;
    const table = `<div class="scroll"><table><thead><tr><th>Priority</th><th>Business</th><th>Step</th><th>Next action</th><th>SLA</th><th>Owner</th></tr></thead><tbody>${rows.map(c => { const l = c.l; return `<tr data-row data-act="csSel" data-k="${l.id}" class="sev ${c.pri === 'Critical' ? 'crit' : c.pri === 'High' ? 'high' : c.pri === 'Medium' ? 'med' : 'low'} ${l.id === CS.sel ? 'sel-row' : ''}"><td>${c.pri ? pillPri(c.pri) : `<span class="pill ${liveStatus(l)[1]}">${liveStatus(l)[0]}</span>`}</td><td><b>${esc(l.name)}</b><div class="small muted"><span class="mono">${l.id}</span> · ${esc(l.city)}</div></td><td class="small">${STAGES[l.stage]}</td><td class="small">${c.nb && c.nb.key !== 'wait' ? esc(AX[c.nb.key].n) : '<span class="muted">–</span>'}</td><td>${slaPill2(c.sla)}</td><td class="small">${l.assigned ? esc(l.assigned.agent.replace(/ \(.*/, '')) : '<span class="muted">Unassigned</span>'}</td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">Nothing here.</td></tr>'}</tbody></table></div>`;
    const rules = `<details class="fold" style="margin-top:14px"><summary>SLA rules: how fast a person must respond</summary><table style="margin-top:6px"><thead><tr><th>Problem</th><th class="r">Respond within</th></tr></thead><tbody>${Object.entries(ATYPES).filter(([k]) => k !== 'raised' && k !== 'aband').sort((a, b) => a[1].sla - b[1].sla).map(([k, v]) => `<tr><td>${esc(v.n)}</td><td class="r mono">${fmtDur(v.sla * H)}</td></tr>`).join('')}</tbody></table>
      <p class="small muted" style="margin-top:6px">The clock starts when the problem appears in the app and stops when the case is resolved or the order is placed. Once a deadline passes, the case goes to the city supervisor; once it is late by a full SLA period again, to the regional head.</p></details>`;
    return kp + `<div class="grid gside"><div class="card">${chips}${table}${rules}</div><div class="card" style="align-self:start;position:sticky;top:12px">${sel ? caseDetail(sel) : '<div class="empty">Select a case.</div>'}</div></div>` + tools;
  }
};
ACT.csF = d => { CS.f = d.k; CS.sel = null; render(); };
ACT.csSel = d => { CS.sel = d.k; CS.agent = null; render(); };
ACT.csAgent = (d, t) => { CS.agent = t.value; };
ACT.csAssign = d => { const a = AG_BY[$('#csAg').value]; caseEvent('case_assigned', d.k, { agent: a.n }); CS.agent = null; toast('Assigned to ' + a.n + ' (simulated)'); };
ACT.csResolve = d => { caseEvent('case_resolved', d.k, { note: ($('#csNote') && $('#csNote').value.trim()) || 'Resolved from the console' }); toast('Marked resolved'); };
ACT.csSkip = () => { SLA.skew += 30 * 60e3; renderNav(); render(); toast('SLA clock moved 30 min ahead (demo only)'); };
ACT.csNow = () => { SLA.skew = 0; renderNav(); render(); };
const casesBadge = () => { const C = allCases(); return C.filter(c => (c.sla && c.sla.state === 'breached') || c.needsPerson).length; };
