/* ===== Live journeys and case detail (brief section 5.4) =====
   The connection to the customer app. Both sites must be open in the same browser at the same
   address (for example http://localhost:8080/ and http://localhost:8080/console/). The app writes
   events to localStorage "accel_events"; this page reads them on load and on the browser's storage
   event, so a step in the app shows here within about a second. The console writes back only
   case_assigned and case_resolved, and deletes events only through Reset demo. */
const LV = { sel: null, agent: 'A1' };
const NEXT_STEP = {   // the brief's proposals (section 5.4)
  failed_twice: 'Call the owner, explain the exact fix and offer to fix it on the call.',
  gst_only_without_gst: 'Offer the bundle without the GST-only add-on now, and help with GST registration.',
  stalled: 'Send a resume link; call if there is no reply within an hour.',
  owner_asked: 'Call within 15 minutes.',
  staff_16_plus: 'Specialist call to confirm seats and sites.'
};
const MODE_TXT = { tap: 'Taps', ai: 'AI', offline: 'Offline reader' };
function realAgo(l) { const last = l.events.filter(e => !/^case_/.test(e.type)).pop() || l.events[l.events.length - 1]; return Date.now() - Date.parse(last.ts); }
function liveStatus(l) {
  const has = t => l.events.some(e => e.type === t);
  if (l.status === 'cancelled') return ['Cancelled', 'p-bad'];
  if (l.status === 'activated') return ['Ordered', 'p-good'];
  if (l.payStarted && !l.paid) return ['Paying', 'p-info'];
  if (l.withdrawn) return ['Consent withdrawn', 'p-neutral'];
  if (l.handoff && !l.handoff.soft && !l.resolved) return ['Needs a person', 'p-bad'];
  if (l.stalled && !l.resolved) return ['Stalled', 'p-high'];
  if (realAgo(l) > 60 * 60e3) return ['Abandoned', 'p-low'];
  if (has('verified')) return ['Verified', 'p-info'];
  if (has('doc_checked')) return ['Verifying', 'p-info'];
  if (has('consent_given')) return ['Consented', 'p-info'];
  if (has('bundle_priced')) return ['Priced', 'p-info'];
  if (has('advisor_answered')) return ['Advised', 'p-info'];
  return ['Started', 'p-info'];
}
const agoTxt = ms => ms < 60e3 ? Math.max(1, Math.round(ms / 1000)) + ' s ago' : ms < 3600e3 ? Math.round(ms / 60e3) + ' min ago' : ms < 86400e3 ? Math.round(ms / 3600e3) + ' h ago' : Math.round(ms / 86400e3) + ' d ago';
function caseEvent(type, caseId, data) {
  writeEvent({ id: 'evt_' + Date.now() + '_c', ts: new Date().toISOString(), caseId, sessionId: 'console', type, lang: 'English', advisorMode: '', data: data || {} });
}
function liveEmpty(title, text) {
  return `<div class="card"><div class="empty" style="padding:34px 16px;text-align:center"><h2 style="margin-bottom:6px">${esc(title)}</h2><p class="muted" style="max-width:560px;margin:0 auto 14px">${esc(text)}</p>
    ${STORAGE_OK ? '' : '<p class="bad">Browser storage is unavailable here, so the app and the console cannot share events. Use Import events below, or open both in a normal (not private) window.</p>'}
    <div class="row" style="justify-content:center"><a class="btn" href="../" target="_blank" rel="noopener">Open the customer app</a><button class="btn pri" data-act="lvDemo">Load demo events</button></div>
    <p class="small muted" style="margin-top:12px">Open the app and the console as two tabs of this browser, at the same address. Load demo events adds six sample cases (labelled Demo run) so the screen is never empty.</p></div></div>`;
}

/* six sample cases for an empty console (brief section 5.4), written as ordinary events */
function demoEvents() {
  const now = Date.now(), out = [];
  const ev = (caseId, minAgo, type, data, lang, mode) => out.push({ id: 'evt_' + (now - minAgo * 60e3) + '_d' + out.length, ts: new Date(now - minAgo * 60e3).toISOString(), caseId, sessionId: 'demo', type, lang: lang || 'English', advisorMode: mode || 'tap', data: Object.assign({ demo: true }, data || {}) });
  const C = id => CASE_INFO[id] || { name: id, city: '', staff: 5 };
  const start = (id, m, lang) => ev(id, m, 'journey_started', { business: C(id).name, city: C(id).city, staff: C(id).staff }, lang);
  const docs = (id, m, att, fails, lang) => ['GST certificate', 'Udyam certificate', 'Signatory ID', 'Address proof'].forEach((d, i) => ev(id, m - i * 0.05, 'doc_checked', { doc: d, result: fails[d] ? 'fail' : 'pass', reason: fails[d] || '', attempt: att }, lang));
  // K03: the happy path, ordered
  start('K03', 41, 'Hindi'); ev('K03', 40, 'advisor_answered', { businessType: 'Factory / workshop', staff: '9–15 people', phoneNumbers: '2', gst: 'Yes', mode: 'tap' }, 'Hindi');
  ev('K03', 39, 'bundle_priced', { bundle: 'Office Standard', monthlyPrice: 4337, addons: [] }, 'Hindi'); ev('K03', 38, 'consent_given', { purpose: 'Verify this business with its GST and Udyam documents, and create the order', noticeVersion: 'v1', language: 'Hindi' }, 'Hindi');
  docs('K03', 36, 1, {}, 'Hindi'); ev('K03', 35.8, 'verified', {}, 'Hindi'); ev('K03', 33, 'order_placed', { bundle: 'Office Standard', monthlyPrice: 4337, installSlot: '2026-07-20', secondsFromStart: 488 }, 'Hindi');
  // K04: blurry GST twice -> needs a person
  start('K04', 26, 'Marathi'); ev('K04', 25, 'advisor_answered', { businessType: 'Clinic / health', staff: '1–8 people', phoneNumbers: '2', gst: 'Yes', mode: 'tap' }, 'Marathi');
  ev('K04', 24, 'bundle_priced', { bundle: 'Office Lite', monthlyPrice: 2222, addons: [] }, 'Marathi'); ev('K04', 23, 'consent_given', { purpose: 'Verify this business with its GST and Udyam documents, and create the order', noticeVersion: 'v1', language: 'Marathi' }, 'Marathi');
  docs('K04', 21, 1, { 'GST certificate': 'Your GST certificate is too blurry to read (sharpness score 196; we need 1000 or more). Retake it in good light.' }, 'Marathi');
  docs('K04', 17, 2, { 'GST certificate': 'Your GST certificate is too blurry to read (sharpness score 201; we need 1000 or more). Retake it in good light.' }, 'Marathi');
  ev('K04', 16.5, 'handoff_requested', { trigger: 'failed_twice', reason: 'GST certificate too blurry to read, twice' }, 'Marathi');
  // K07: name mismatch on the first try, now re-uploading
  start('K07', 12); ev('K07', 11, 'advisor_answered', { businessType: 'Clinic / health', staff: '1–8 people', phoneNumbers: '1', gst: 'Yes', mode: 'ai' }, 'English', 'ai');
  ev('K07', 10, 'bundle_priced', { bundle: 'Office Lite', monthlyPrice: 2222, addons: [] }, 'English', 'ai'); ev('K07', 9, 'consent_given', { purpose: 'Verify this business with its GST and Udyam documents, and create the order', noticeVersion: 'v1', language: 'English' }, 'English', 'ai');
  docs('K07', 7, 1, { 'GST certificate': 'Certificate says “Neelgiri Physiotherapy Clinic” but the registry says “Neelgiri Physio Clinic”.' }, 'English', 'ai');
  // K05: no Udyam certificate, owner asked for a person
  start('K05', 29); ev('K05', 28, 'advisor_answered', { businessType: 'Realty / insurance / travel', staff: '16+ people', phoneNumbers: '3+', gst: 'Yes', mode: 'tap' });
  ev('K05', 27, 'bundle_priced', { bundle: 'Office Plus', monthlyPrice: 10775, addons: [] }); ev('K05', 27, 'handoff_requested', { trigger: 'staff_16_plus', soft: true, reason: '16+ people: a specialist will also call to confirm installation.' });
  ev('K05', 25, 'consent_given', { purpose: 'Verify this business with its GST and Udyam documents, and create the order', noticeVersion: 'v1', language: 'English' });
  docs('K05', 23, 1, { 'Udyam certificate': 'Udyam certificate is missing. Upload it, or enter your Udyam number.' });
  ev('K05', 21, 'handoff_requested', { trigger: 'owner_asked', reason: 'Owner asked for a person' });
  // K11: old electricity bill, then the order stalled
  start('K11', 52); ev('K11', 51, 'advisor_answered', { businessType: 'Shop / retail', staff: '16+ people', phoneNumbers: '3+', gst: 'Yes', mode: 'offline' }, 'English', 'offline');
  ev('K11', 50, 'bundle_priced', { bundle: 'Office Plus', monthlyPrice: 10775, addons: [] }, 'English', 'offline'); ev('K11', 49, 'consent_given', { purpose: 'Verify this business with its GST and Udyam documents, and create the order', noticeVersion: 'v1', language: 'English' }, 'English', 'offline');
  docs('K11', 47, 1, { 'Address proof': 'This bill is 257 days old. Upload one from the last 90 days.' }, 'English', 'offline');
  ev('K11', 44, 'stalled', { secondsIdle: 120, lastStep: 'kyc' }, 'English', 'offline'); ev('K11', 44, 'handoff_requested', { trigger: 'stalled', reason: 'The order stopped moving for a while' }, 'English', 'offline');
  // K09: just priced, moving normally
  start('K09', 4, 'Telugu'); ev('K09', 3, 'advisor_answered', { businessType: 'Realty / insurance / travel', staff: '16+ people', phoneNumbers: '3+', gst: 'Yes', mode: 'tap' }, 'Telugu');
  ev('K09', 2, 'bundle_priced', { bundle: 'Office Plus', monthlyPrice: 10775, addons: [] }, 'Telugu');
  return out.sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
}
ACT.lvDemo = () => {
  if (SYNC()) { AccelSync.pushMany(demoEvents()); toast('Six demo cases sent to the database'); return; }
  const list = readEvents().concat(demoEvents());
  try { localStorage.setItem(EV_KEY, JSON.stringify(list.slice(-500))); } catch (e) { toast('Browser storage is unavailable.'); return; }
  liveRefresh(); toast('Six demo cases loaded (labelled Demo run)');
};
ACT.lvReset = () => {
  if (SYNC()) {
    if (!confirm('Reset demo: delete every event in the database? Every console and app connected to it is cleared.')) return;
    AccelSync.reset().catch(() => AccelSync.reset(prompt('This server needs the admin key to reset:') || ''))
      .then(() => { LV.sel = null; toast('Database cleared'); }).catch(() => toast('Reset refused: wrong admin key'));
    try { localStorage.removeItem(EV_KEY); localStorage.removeItem('accel_consents'); } catch (e) {}
    return;
  }
  if (!confirm('Reset demo: delete every event and consent record in this browser? This clears the app’s log too.')) return;
  try { localStorage.removeItem(EV_KEY); localStorage.removeItem('accel_consents'); } catch (e) {}
  LV.sel = null; liveRefresh(); toast('Demo reset: event log cleared');
};
ACT.lvImport = () => {
  const t = $('#lvImp'); let arr;
  try { arr = JSON.parse(t.value); if (!Array.isArray(arr)) throw 0; } catch (e) { toast('Paste a JSON array of events.'); return; }
  const have = new Set(readEvents().map(e => e.id)), add = arr.filter(e => e && e.caseId && e.type && e.ts && !have.has(e.id));
  if (SYNC()) { AccelSync.pushMany(add); t.value = ''; toast(add.length + ' events sent to the database'); return; }
  try { localStorage.setItem(EV_KEY, JSON.stringify(readEvents().concat(add).slice(-500))); } catch (e) { toast('Browser storage is unavailable.'); return; }
  t.value = ''; liveRefresh(); toast(add.length + ' events imported');
};
ACT.lvSel = d => { LV.sel = d.k; render(); };
ACT.lvAgent = (d, t) => { LV.agent = t.value; };
ACT.lvAssign = d => { const a = AG_BY[LV.agent]; caseEvent('case_assigned', d.k, { agent: a.n }); toast('Assigned to ' + a.n + ' (simulated)'); };
ACT.lvResolve = d => { caseEvent('case_resolved', d.k, { note: ($('#lvNote') && $('#lvNote').value.trim()) || 'Resolved from the console' }); toast('Marked resolved (simulated)'); };
ACT.lvJourney = d => { JR.sel = d.k; };

function lvDetail(l) {
  const [st, cls] = liveStatus(l), ds = docState(l), ho = l.handoff;
  const tl = buildEvents(l).filter(e => e.type !== 'now').map(e => `<div class="ev ${e.tone}"><span class="dot"></span><div class="tt">${esc(e.title)}</div>${e.detail ? `<div class="small muted">${esc(e.detail)}</div>` : ''}<div class="ts">${new Date(Date.now() - (ASOF - e.t)).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div></div>`).join('');
  return `<div class="row"><div><h2>${esc(l.name)}</h2><div class="small muted"><span class="mono">${l.id}</span> · ${esc(l.city)} · ${esc(l.type || '')} · ${l.staff} staff · ${esc(l.lang)}</div></div><span class="sp"></span><span class="pill ${cls}">${st}</span></div>
    <div class="row" style="margin:6px 0 2px"><span class="pill ${l.demo ? 'p-neutral' : 'p-info'}">${l.demo ? 'Demo run (sample events)' : 'Demo run in the app'}</span><span class="small muted">Advisor: ${MODE_TXT[l.mode] || esc(l.mode)}</span></div>
    <div style="margin-top:8px">${stageBar(l, l.status !== 'activated')}</div>
    <div class="grid g2" style="margin-top:10px;font-size:13px"><div><span class="muted">Bundle</span><br><b>${esc(l.bundle)}</b> ${l.mrrEst ? '<span class="muted">(not priced yet)</span>' : 'at <b>' + inr(l.mrr) + '</b>/month'}</div><div><span class="muted">Last step</span><br><b>${agoTxt(realAgo(l))}</b></div></div>
    ${ho ? `<div class="callout" style="margin:12px 0;border-color:${ho.soft ? 'var(--line)' : 'var(--accent)'}"><b>${ho.soft ? 'Soft hand-off' : 'Needs a person'}: ${esc(TRIGGER_TXT[ho.trigger] || ho.trigger)}.</b> ${esc(ho.reason || '')}<br><b>Suggested next step:</b> ${esc(NEXT_STEP[ho.trigger] || 'Call the owner.')}${l.resolved ? `<br><span class="good">Resolved: ${esc(l.resolved.note || '')}</span>` : ''}</div>` : ''}
    <div class="row" style="margin:8px 0;gap:8px"><select class="sel" data-ch="lvAgent" aria-label="Agent">${AGENTS.map(a => `<option value="${a.id}" ${LV.agent === a.id ? 'selected' : ''}>${esc(a.n)}</option>`).join('')}</select><button class="btn" data-act="lvAssign" data-k="${l.id}">Assign to agent</button>
      <input class="inp" id="lvNote" placeholder="Resolution note (optional)" style="flex:1;min-width:120px"><button class="btn pri" data-act="lvResolve" data-k="${l.id}">Mark resolved</button></div>
    <p class="tiny muted">Simulated: both write an event (case_assigned, case_resolved) to the shared log. No one is really contacted.${l.assigned ? ' Assigned to <b>' + esc(l.assigned.agent) + '</b>.' : ''}</p>
    <div class="divider"></div>
    <div class="grid g2"><div><h3>Documents</h3>${ds ? `<table style="margin:6px 0"><tbody>${ds.map((d, i) => `<tr><td class="small">${DOCS[i]}</td><td>${d.ok === 1 ? '<span class="pill p-good">Passed</span>' : d.ok === 2 ? '<span class="pill p-info">Pending</span>' : d.ok === 3 ? `<span class="pill p-high">Warning</span><div class="tiny muted">${esc(d.t)}</div>` : `<span class="pill p-bad">Failed</span><div class="tiny muted" style="margin-top:2px">${esc(d.t)}</div>`}</td></tr>`).join('')}</tbody></table>` : '<p class="small muted">Not reached yet.</p>'}
      <p class="tiny muted">Read from the owner’s photos in the app. Images never leave the phone and are never shown here.</p>
      <h3 style="margin-top:10px">Identifiers</h3><div class="small mono">GSTIN ${l.gstin ? esc(l.gstin.replace(/\*/g, '•')) : '–'}<br>Udyam ${l.udyamNo ? esc(l.udyamNo.replace(/\*/g, '•')) : 'not provided'}</div><p class="tiny muted">Masked: first 2 and last 3 characters.</p>
      <h3 style="margin-top:10px">Consent record</h3>${l.consent ? `<div class="small">${esc(l.consent.purpose)}<br><span class="muted">Notice ${esc(l.consent.noticeVersion)} · ${esc(l.consent.language)} · ${new Date(Date.now() - (ASOF - l.consent.t)).toLocaleTimeString('en-GB')}</span></div>` : `<p class="small muted">${l.withdrawn ? 'Withdrawn: documents deleted.' : 'Not given yet.'}</p>`}</div>
      <div><h3>Timeline</h3><div class="tl" style="max-height:380px;overflow:auto">${tl}</div><a class="btn sm" href="#journey" data-act="lvJourney" data-k="${l.id}" style="margin-top:8px">Open in Journey Replay</a></div></div>`;
}
MODS.live = {
  head: () => ({ t: 'Live journeys', s: 'Cases from the customer app as they happen. Every row is a demo run of the prototype in this browser, not a real customer. Updates within about a second.' }),
  render() {
    const rows = LIVE.slice().sort((a, b) => realAgo(a) - realAgo(b));
    const tools = `<div class="row" style="margin-top:14px;gap:8px"><button class="btn sm" data-act="lvDemo">Load demo events</button><button class="btn sm" data-act="lvReset">Reset demo</button><span class="sp"></span>
      <details style="flex:1;min-width:260px"><summary class="small muted" style="cursor:pointer">Import events (fallback if the app is on another address)</summary><textarea class="inp" id="lvImp" rows="3" style="width:100%;margin-top:6px" placeholder='Paste a JSON array of events, e.g. from the app’s localStorage "accel_events"'></textarea><button class="btn sm" data-act="lvImport" style="margin-top:6px">Import</button></details></div>`;
    if (!rows.length) return liveEmpty('No live journeys yet', 'Start a journey in the customer app in this browser and it appears here within a second: each step, each document check with its exact reason, hand-offs and the order.') + tools;
    if (!LV.sel || !LEAD_BY[LV.sel] || !LEAD_BY[LV.sel].live) LV.sel = rows[0].id;
    const cnt = s => rows.filter(l => liveStatus(l)[0] === s).length;
    const kp = `<div class="grid g4" style="margin-bottom:14px">
      <div class="card kpi hl"><span class="l">Live journeys (demo runs)</span><span class="v">${rows.length}</span><span class="d">${rows.filter(l => l.status === 'active').length} in progress</span></div>
      <div class="card kpi"><span class="l">Need a person</span><span class="v ${cnt('Needs a person') ? 'bad' : ''}">${cnt('Needs a person')}</span><span class="d">${cnt('Stalled')} stalled</span></div>
      <div class="card kpi"><span class="l">Ordered</span><span class="v">${cnt('Ordered')}</span><span class="d">${inr(rows.filter(l => l.status === 'activated').reduce((s, l) => s + l.mrr, 0))} a month</span></div>
      <div class="card kpi"><span class="l">Events in the shared log</span><span class="v">${readEvents().length}</span><span class="d">localStorage “accel_events”, capped at 500</span></div></div>`;
    const table = `<div class="scroll"><table><thead><tr><th>Case</th><th>Business</th><th>City</th><th>Language</th><th>Status</th><th class="r">Since last event</th><th>Advisor</th><th>Bundle and price</th></tr></thead><tbody>${rows.map(l => { const [st, cls] = liveStatus(l); return `<tr data-row data-act="lvSel" data-k="${l.id}" class="${l.id === LV.sel ? 'sel-row' : ''}"><td class="mono">${l.id}</td><td><b>${esc(l.name)}</b>${l.demo ? ' <span class="tiny muted">demo</span>' : ''}</td><td class="small">${esc(l.city)}</td><td class="small">${esc(l.lang)}</td><td><span class="pill ${cls}">${st}</span></td><td class="r mono small">${agoTxt(realAgo(l))}</td><td class="small">${MODE_TXT[l.mode] || esc(l.mode)}</td><td class="small">${l.mrrEst ? '<span class="muted">–</span>' : esc(l.bundle) + ' · ' + inr(l.mrr)}</td></tr>`; }).join('')}</tbody></table></div>`;
    return kp + `<div class="grid gside"><div class="card"><h2>Cases from the app</h2><p class="sub">Newest activity first. Click a case for the detail.</p>${table}</div><div class="card" style="align-self:start;position:sticky;top:12px">${lvDetail(LEAD_BY[LV.sel])}</div></div>` + tools;
  }
};

/* ---------- keep everything in step with the event log ---------- */
let LV_SIG = '';
function liveRefresh() {
  loadLive(); nbaCompute(); alertsSync();
  LV_SIG = readEvents().length + ':' + (readEvents().slice(-1)[0] || {}).id;
  renderNav();
  if (['cases', 'decision', 'leads'].includes(CUR)) {
    const y = window.scrollY, f = document.activeElement && document.activeElement.id;
    if (f === 'csNote' || f === 'lvImp' || f === 'ldq' || f === 'csAg') return;   // do not wipe what someone is typing
    render(); window.scrollTo(0, y);
  }
}
window.addEventListener('storage', e => { if (e.key === EV_KEY || e.key === null) liveRefresh(); });
/* a safety net: some browsers deliver the storage event late; also keeps "x min ago" current */
setInterval(() => {
  const ev = readEvents(), sig = ev.length + ':' + (ev.slice(-1)[0] || {}).id;
  if (sig !== LV_SIG) liveRefresh(); else if (CUR === 'cases' && !(document.activeElement && /csNote|lvImp|csAg/.test(document.activeElement.id))) { const y = window.scrollY; render(); window.scrollTo(0, y); }
}, 3000);
LV_SIG = readEvents().length + ':' + (readEvents().slice(-1)[0] || {}).id;
