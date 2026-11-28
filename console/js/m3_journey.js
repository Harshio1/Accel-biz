/* ===== 3. Customer Journey Replay =====
   Case-pack leads: their real milestone dates (lead, contacted, needs assessed, quote accepted,
   KYC complete, activated) and the recorded drop reason. Live cases: every event from the app. */
const JR = { sel: null, q: '', f: 'all' };
/* the steps of today's process, as pairs of milestone indexes in l.T */
const HSTEPS = [[0, 1, 'Lead → contacted'], [1, 2, 'Contacted → needs assessed'], [2, 3, 'Needs assessed → quote accepted'], [4, 5, 'Quote accepted → KYC complete'], [5, 6, 'KYC complete → activated']];
const DWELL = HSTEPS.map(([a, b]) => { // median hours per step for leads that went live
  const v = SYN.filter(l => l.status === 'activated').map(l => (l.T[b] - l.T[a]) / H).sort((x, y) => x - y);
  return v[Math.floor(v.length / 2)];
});
const ISSUE_DOC = { gstBlur: 0, gstMismatch: 0, gstCancelled: 0, udyam: 1, name: 2, bill: 3, sign: 2, long: 0 };
const DOCS = ['GST certificate', 'Udyam certificate', 'Signatory ID', 'Address proof'];
function docState(l) {
  if (l.live) {   // the app's own results: the latest check of each document, with its exact reason
    const any = DOCS.some(d => l.docs[d]);
    if (!any) return l.stage >= 4 ? DOCS.map(() => ({ ok: 2, t: 'Not checked yet' })) : null;
    return DOCS.map(d => { const r = l.docs[d]; return !r ? { ok: 2, t: 'Not checked yet' } : r.result === 'pass' ? { ok: 1, t: 'Passed' } : r.result === 'warn' ? { ok: 3, t: r.reason } : { ok: 0, t: r.reason }; });
  }
  if (l.stage < 4) return null;
  const st = DOCS.map(() => ({ ok: 1, t: 'Passed' }));
  if (l.stage === 4) {
    if (!l.attempts.length) return DOCS.map(() => ({ ok: 2, t: 'Not completed (no document detail in the case data)' }));
    l.attempts[l.attempts.length - 1].forEach(k => { st[ISSUE_DOC[k]] = { ok: 0, t: ISSUES[k] }; });
  }
  return st;
}
function jrList() {
  const q = JR.q.trim().toLowerCase();
  const pool = LEADS.filter(l => (JR.f === 'all' || l.status === JR.f) && (!q || (l.name + ' ' + l.id + ' ' + l.city).toLowerCase().includes(q)));
  const real = pool.filter(l => l.live), hist = pool.filter(l => !l.live), rest = hist.slice(0, 40);
  return { real, rest, total: pool.length, nHist: hist.length };
}
const jrPill = l => l.status === 'cancelled' ? '<span class="pill p-bad">Cancelled</span>' : `<span class="pill ${l.status === 'activated' ? 'p-good' : l.status === 'lost' ? 'p-bad' : 'p-info'}">${l.status === 'activated' ? (l.live ? 'Ordered' : 'Live') : l.status === 'lost' ? 'Dropped' : 'In progress'}</span>`;
function jrItem(l) { return `<div data-act="jrSel" data-k="${l.id}" role="button" tabindex="0" class="${l.id === JR.sel ? 'sel-row' : ''}" style="padding:7px 8px;border-bottom:1px solid var(--line);cursor:pointer"><div class="row"><b>${esc(l.name)}</b><span class="sp"></span>${jrPill(l)}</div><div class="small muted"><span class="mono">${l.id}</span> · ${esc(l.city)} · ${STAGES[l.stage]}</div></div>`; }
function jrDetail(l) {
  if (!l) return '<div class="empty">Select a customer.</div>';
  const ev = buildEvents(l), end = l.status === 'activated' ? l.T[6] : l.status === 'lost' ? l.lostAt : ASOF;
  const span = end - l.T[0], stuck = l.status !== 'activated', ds = docState(l);
  /* time per step: real dates for case-pack leads; app timings for live cases */
  const steps = l.live
    ? Array.from({ length: l.stage }, (_, i) => [i, i + 1, STAGES[i] + ' → ' + STAGES[i + 1]]).filter(([a, b]) => l.T[a] != null && l.T[b] != null).map(([a, b, n]) => ({ n, h: (l.T[b] - l.T[a]) / H, med: null }))
    : HSTEPS.map((s, i) => ({ s, i })).filter(({ s }) => l.T[s[0]] != null && l.T[s[1]] != null).map(({ s, i }) => ({ n: s[2], h: (l.T[s[1]] - l.T[s[0]]) / H, med: DWELL[i] }));
  const slow = steps.filter(s => s.med != null && s.h > s.med * 1.5);
  let tl = '';
  ev.forEach((e, i) => {
    if (i > 0 && e.type !== 'call') { const prev = ev.slice(0, i).reverse().find(x => x.type !== 'call') || ev[i - 1], gp = e.t - prev.t; if (gp > 36 * H) tl += `<div class="ev" style="padding:0 0 8px"><span class="gap ${gp > 96 * H ? 'sev2' : ''}">${fmtDur(gp)} with no progress</span></div>`; }
    tl += `<div class="ev ${e.tone} ${e.type}"><span class="dot"></span><div class="tt">${esc(e.title)}</div>${e.detail ? `<div class="small muted">${esc(e.detail)}</div>` : ''}<div class="ts">${e.type === 'now' ? 'Today, ' : ''}${l.live ? fmtDT(e.t) : fmtDate(e.t) + ' 2026'}</div></div>`;
  });
  const who = l.live ? (l.demo ? 'demo run in the app' : 'case from the app') + ' · ' + esc(l.lang) : 'contact: ' + esc(l.role) + ' · ' + esc(l.lang);
  return `<div class="row"><div><h2>${esc(l.name)}</h2><div class="small muted"><span class="mono">${l.id}</span> · ${who} · ${esc(l.city)} · ${esc(l.seg || l.type)} · ${l.staff} staff · ${esc(l.bundle)} at ${inr(l.mrr)}/month${l.mrrEst ? ' (estimate)' : ''}</div></div><span class="sp"></span><span class="pill ${l.status === 'activated' ? 'p-good' : l.status === 'lost' ? 'p-bad' : 'p-info'}">${l.status === 'activated' ? (l.live ? 'Order placed' : 'Went live') : l.status === 'lost' ? 'Dropped: ' + esc(REASON_BY[l.reason].n) : 'In progress'}</span></div>
  <div style="margin-top:10px">${stageBar(l, stuck)}</div>
  <div class="grid g4" style="margin:10px 0 4px">
    <div class="kpi"><span class="l">${stuck && l.status === 'active' ? 'Open for' : 'Start to ' + (l.status === 'lost' ? 'last step' : l.live ? 'order' : 'live')}</span><span class="v" style="font-size:19px">${fmtDur(span)}</span><span class="d">today ~17.6 d to live</span></div>
    <div class="kpi"><span class="l">${l.live ? 'Hand-offs' : 'Follow-up calls'}</span><span class="v" style="font-size:19px">${l.live ? (l.handoff ? 1 : 0) : l.calls}</span><span class="d">today about 3</span></div>
    <div class="kpi"><span class="l">Failed checks</span><span class="v" style="font-size:19px">${l.docFails}</span><span class="d">${l.live ? 'read in the app' : l.docFails ? 'from the drop reason' : 'none recorded'}</span></div>
    <div class="kpi"><span class="l">Win chance</span><span class="v" style="font-size:19px">${pct(l.score, 0)}</span><span class="d">lead score</span></div></div>
  ${l.why ? `<div class="callout" style="margin:8px 0"><b>Recorded drop reason:</b> ${esc(l.why)}.</div>` : ''}
  ${slow.length ? `<div class="callout" style="margin:8px 0"><b>Where it slowed down:</b> ${slow.map(s => `${s.n} took ${fmtDur(s.h * H)} (typical ${fmtDur(s.med * H)})`).join('; ')}.</div>` : ''}
  <div class="grid g2" style="margin-top:10px"><div><h3>Timeline</h3><div class="tl">${tl}</div></div>
  <div>${ds ? `<h3>Document verification</h3><table style="margin:6px 0 14px"><tbody>${ds.map((d, i) => `<tr><td>${DOCS[i]}</td><td>${d.ok === 1 ? '<span class="pill p-good">Passed</span>' : d.ok === 2 ? `<span class="pill p-info">Pending</span><div class="small muted" style="margin-top:3px">${esc(d.t)}</div>` : d.ok === 3 ? `<span class="pill p-high">Warning</span><div class="small muted" style="margin-top:3px">${esc(d.t)}</div>` : `<span class="pill p-bad">Failed</span><div class="small muted" style="margin-top:3px">${esc(d.t)}</div>`}</td></tr>`).join('')}</tbody></table>` : ''}
  ${l.live && (l.gstin || l.udyamNo) ? `<h3>Identifiers</h3><p class="small muted" style="margin:4px 0 6px">Masked (first 2 and last 3 characters). Document images are never shown here.</p><div class="small mono">GSTIN ${l.gstin ? esc(l.gstin.replace(/\*/g, '•')) : '–'}<br>Udyam ${l.udyamNo ? esc(l.udyamNo.replace(/\*/g, '•')) : 'not provided'}</div><div class="divider"></div>` : ''}
  <h3>Payment and install</h3><div class="small" style="margin:4px 0">${l.live ? (l.paid ? 'Order placed for ' + inr(l.mrr) + ' a month (UPI simulated), install ' + esc(l.installSlot || '') + '.' : '<span class="muted">Not reached yet.</span>') : l.stage < 5 ? '<span class="muted">Not reached.</span>' : l.stage >= 6 ? 'Activated at ' + inr(l.mrr) + ' a month.' : '<span class="bad">KYC complete, then dropped: ' + esc(l.why) + '.</span>'}</div>
  <div class="divider"></div><h3>Time spent per step</h3><div style="margin-top:6px">${steps.length ? barsHTML(steps.map(s => ({ label: s.n, v: s.h, text: fmtDur(s.h * H), grey: s.med == null || s.h <= s.med * 1.5 })), { max: Math.max(1e-6, ...steps.map(s => Math.max(s.h, (s.med || 0) * 2))) }) : '<span class="muted small">No step completed.</span>'}</div>${l.live ? '<p class="small muted">Live timings come from the app run, so they are minutes, not days.</p>' : '<div class="legend"><span>Slower than 1.5× typical</span><span class="g">Normal</span></div>'}</div></div>`;
}
MODS.journey = {
  head: () => ({ t: 'Customer Journey Replay', s: 'Replay any customer: case-pack leads with their real milestone dates and drop reason, and cases run in the app with every event.' }),
  render() {
    const L = jrList(); if (!LEAD_BY[JR.sel]) JR.sel = (LIVE[0] || HIST[0]).id;
    return `<div class="grid gside2"><div class="card" style="align-self:start"><h2>Customers</h2>
      <div class="row" style="margin:6px 0 8px"><input class="inp" id="jrq" placeholder="Search name, ID or city" value="${esc(JR.q)}" data-in="jrQ" style="min-width:0;flex:1" aria-label="Search customers"></div>
      <div class="row" style="margin-bottom:8px">${[['all', 'All'], ['active', 'In progress'], ['lost', 'Dropped'], ['activated', 'Live']].map(([k, t]) => `<button class="chip" aria-pressed="${JR.f === k}" data-act="jrF" data-k="${k}">${t}</button>`).join('')}</div>
      <div class="scroll" style="max-height:640px" id="jrList">${jrListHTML(L)}</div></div>
      <div class="card" id="jrDet">${jrDetail(LEAD_BY[JR.sel])}</div></div>`;
  }
};
function jrListHTML(L) { return (L.real.length ? `<div class="tiny muted" style="padding:4px 8px">FROM THE APP (DEMO RUNS)</div>${L.real.map(jrItem).join('')}` : '') + (L.rest.length ? `<div class="tiny muted" style="padding:8px 8px 4px">CASE-PACK LEADS (${L.nHist.toLocaleString('en-IN')}${L.rest.length < L.nHist ? ', first 40 shown; search to find others' : ''})</div>${L.rest.map(jrItem).join('')}` : '') + (!L.total ? '<div class="empty">No customers match.</div>' : ''); }
ACT.jrSel = d => { JR.sel = d.k; $('#jrDet').innerHTML = jrDetail(LEAD_BY[JR.sel]); $('#jrList').innerHTML = jrListHTML(jrList()); };
ACT.jrQ = (d, t) => { JR.q = t.value; $('#jrList').innerHTML = jrListHTML(jrList()); };
ACT.jrF = d => { JR.f = d.k; render(); };
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-act="jrSel"]')) { e.preventDefault(); ACT.jrSel(e.target.dataset); } });
