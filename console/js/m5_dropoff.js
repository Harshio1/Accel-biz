/* ===== 5. AI-Powered Customer Drop-off Analysis ===== */
const DO = { seg: 'All', ch: 'All', reason: 'unreach', view: 'seg' };
const LOST = SYN.filter(l => l.status === 'lost');
/* the case pack records one of 20 reasons per dropped lead; the brief groups them into 7 */
function reasonRows(set) {
  const m = {}; set.forEach(l => { const k = l.why; (m[k] = m[k] || { why: k, g: l.reason, n: 0, mrr: 0 }).n++; m[k].mrr += l.mrr; });
  return Object.values(m).sort((x, y) => y.n - x.n);
}
const SHORT = { unreach: 'Unreachable', novisit: 'No visit time', price: 'Price', slowq: 'Slow quote', paper: 'Paperwork', instpay: 'Install / pay', other: 'Other' };
const RECOVER = { unreach: 0.10, novisit: 0.18, price: 0.06, slowq: 0.22, paper: 0.30, instpay: 0.30, other: 0.05 };
function doSet() { return LOST.filter(l => (DO.seg === 'All' || l.seg === DO.seg) && (DO.ch === 'All' || l.ch === DO.ch)); }
function doRec(k, set) {
  const mine = set.filter(l => l.reason === k), all = SYN;
  const share = (arr, fn) => arr.length ? arr.filter(fn).length / arr.length : 0;
  switch (k) {
    case 'unreach': { const wa = share(mine, l => l.ch === 'WhatsApp campaign'), wa0 = share(all, l => l.ch === 'WhatsApp campaign'); return { a: 'Message within the first hour, then call in the 6 to 8 pm window. Stop repeating daytime calls to the same number.', e: `${pct(wa, 0)} of these leads came from WhatsApp campaigns, against ${pct(wa0, 0)} of all leads. Leads answered inside 24 hours convert at ${pct(WB.a, 0)}, against ${pct(WB.b, 0)} for slower ones.` }; }
    case 'novisit': return { a: 'Replace the visit with the app journey and offer a 10-minute video call for anyone who still wants a person.', e: `${mine.length} leads asked for a visit they could not make time for. Offices and manufacturers over-index here.` };
    case 'price': { const m = share(mine, l => l.seg === 'Micro retail & services'), m0 = share(all, l => l.seg === 'Micro retail & services'); return { a: 'Do not discount first. Lead with one monthly price, ₹0 setup and a comparison with what the owner pays today. Offer the Lite bundle to tiny shops.', e: `Only ${pct(mine.length / Math.max(1, set.length), 0)} of losses are about price. Micro shops make up ${pct(m, 0)} of them against ${pct(m0, 0)} of all leads.` }; }
    case 'slowq': return { a: 'Show the monthly price inside the app at the end of the advisor step instead of waiting for a quote sheet.', e: `${mine.length} leads left while waiting on or puzzling over a quote. ${pct(liveGivenStage(2), 0)} of leads that reach the quote go live.` };
    case 'paper': return { a: 'Name the exact fix where the check fails, and hand to an agent after the second failure with the case pre-filled.', e: `${mine.length} leads accepted the quote and then stopped at paperwork. Only ${pct(liveGivenStage(5) ? STAGE_COUNTS[5] / STAGE_COUNTS[4] : 0, 0)} of leads that accept a quote finish KYC.` };
    case 'instpay': return { a: 'Offer a UPI retry link and hold the install slot for 48 hours after a payment failure.', e: `${mine.length} leads reached payment or install and still slipped away. They are the cheapest to win back.` };
    default: return { a: 'Ask for a one-tap reason when closing a lead. Send leads with an existing contract a callback near its renewal date.', e: `${pct(mine.length / Math.max(1, set.length), 0)} of losses have no usable reason, so the data cannot guide a fix yet.` };
  }
}
MODS.dropoff = {
  head: () => ({ t: 'Why we lose them', s: 'Why the case pack’s 4,632 dropped leads were lost, grouped into the five “not now” moments, price and everything else. Click a bar for the fix and the leads behind it.' }),
  render() {
    const set = doSet(), n = set.length, by = k => set.filter(l => l.reason === k);
    const five = set.filter(l => REASON_BY[l.reason].five).length;
    const rows = REASONS.map(r => ({ label: r.n, v: by(r.k).length, text: by(r.k).length + ' · ' + pct(by(r.k).length / Math.max(1, n), 0), grey: !r.five, key: r.k, sel: DO.reason === r.k }));
    const val = REASONS.map(r => ({ label: r.n, v: by(r.k).reduce((s, l) => s + l.mrr, 0), grey: !r.five, key: r.k })).sort((a, b) => b.v - a.v);
    val.forEach(x => x.text = '₹' + (x.v / 1000).toFixed(0) + 'k/mo');
    const top = REASONS.filter(r => r.five).sort((a, b) => by(b.k).length - by(a.k).length)[0];
    const kp = `<div class="grid g4" style="margin-bottom:14px">
      <div class="card kpi hl"><span class="l">Lost leads</span><span class="v">${n}</span><span class="d">of ${set.length === LOST.length ? SYN.length.toLocaleString('en-IN') + ' leads in ' + WEEKS + ' weeks' : 'this filter'}</span></div>
      <div class="card kpi"><span class="l">Left at one of five “not now” moments</span><span class="v">${pct(five / Math.max(1, n), 0)}</span><span class="d">deck: 59% of lost businesses</span></div>
      <div class="card kpi"><span class="l">Left over price or a rival</span><span class="v">${pct(by('price').length / Math.max(1, n), 0)}</span><span class="d">deck: 13%</span></div>
      <div class="card kpi hl"><span class="l">Biggest fixable barrier</span><span class="v" style="font-size:17px;line-height:1.3">${top.n}</span><span class="d">${pct(by(top.k).length / Math.max(1, n), 0)} of losses</span></div></div>
      <div class="row" style="margin-bottom:12px"><label class="f" style="flex-direction:row;align-items:center;gap:6px">Segment<select class="sel" data-ch="doSeg"><option>All</option>${SEGS.map(s => `<option ${DO.seg === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="f" style="flex-direction:row;align-items:center;gap:6px">Channel<select class="sel" data-ch="doCh"><option>All</option>${CHANNELS.map(s => `<option ${DO.ch === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>`;
    const rec = doRec(DO.reason, set), rr = REASON_BY[DO.reason], mine = by(DO.reason);
    const perMo = mine.length * 30 / WIN_DAYS, rc = perMo * RECOVER[DO.reason];
    const detail = `<h2>${rr.n}</h2><p class="sub">${mine.length} dropped leads · ${inr(mine.reduce((s, l) => s + l.mrr, 0))} monthly value (estimated from team size)</p>
      <div class="callout"><b>Recommended fix.</b> ${esc(rec.a)}</div><p class="why" style="margin:8px 0"><b>Evidence.</b> ${esc(rec.e)}</p>
      <p class="why">If the fix recovers ${pct(RECOVER[DO.reason], 0)} of these leads (an assumption), that is about <b>${rc.toFixed(1)} more activations a month</b>, worth ${inr(rc * (mine.length ? mine.reduce((s, l) => s + l.mrr, 0) / mine.length : 0))} in monthly revenue.</p>
      <div class="divider"></div><h3>Recorded reasons in this group</h3>${reasonRows(mine).map(r => `<div class="row small" style="padding:4px 0;border-bottom:1px solid var(--line)"><span>${esc(r.why)}</span><span class="sp"></span><b class="mono">${r.n}</b></div>`).join('') || '<p class="muted small">No leads in this filter.</p>'}
      <div class="divider"></div><h3>The leads behind it</h3><p class="small muted" style="margin:2px 0 6px">Highest lead score first. Click one to replay it.</p>${mine.slice().sort((x, y) => y.score - x.score).slice(0, 8).map(l => `<a class="small" href="javascript:void 0" data-act="openLead" data-k="${l.id}" style="display:block;padding:4px 0;border-bottom:1px solid var(--line);color:inherit;text-decoration:none"><b>${esc(l.name)}</b> <span class="muted">· <span class="mono">${l.id}</span> · ${esc(l.city)} · ${esc(l.why)}</span></a>`).join('')}${mine.length > 8 ? `<p class="small muted" style="margin-top:4px">and ${mine.length - 8} more.</p>` : ''}${DO.reason !== 'other' ? `<button class="btn pri sm" data-act="doWin" data-k="${DO.reason}" style="margin-top:10px">Win these leads back →</button>` : ''}`;
    const rr20 = reasonRows(set);
    const themes = `<table><thead><tr><th>Recorded reason</th><th>Group</th><th class="r">Leads</th><th class="r">Share of dropped</th></tr></thead><tbody>${rr20.map(r => `<tr data-row data-act="doRsn" data-k="${r.g}" style="cursor:pointer"><td>${esc(r.why)}</td><td class="small"><span class="pill ${REASON_BY[r.g].five ? 'p-bad' : 'p-neutral'}">${esc(REASON_BY[r.g].n)}</span></td><td class="r mono">${r.n}</td><td class="r mono">${pct(r.n / Math.max(1, n), 1)}</td></tr>`).join('')}</tbody></table><p class="small muted" style="margin-top:8px">All 20 reasons as recorded in the case pack, grouped as in the deck.</p>`;
    const cols = REASONS.map(r => r.k);
    const dim = DO.view === 'seg' ? SEGS : CHANNELS, key = DO.view === 'seg' ? 'seg' : 'ch';
    const base = LOST.filter(l => (DO.seg === 'All' || l.seg === DO.seg) && (DO.ch === 'All' || l.ch === DO.ch));
    const vals = dim.map(d => { const a = LOST.filter(l => l[key] === d); return cols.map(c => a.length ? a.filter(l => l.reason === c).length / a.length : 0); });
    const heat = heatHTML(dim.map(d => d + ' (' + LOST.filter(l => l[key] === d).length + ')'), cols.map(c => SHORT[c]), vals, { fmt: v => (v * 100).toFixed(0) + '%' });
    return kp + `<div class="grid gside"><div class="card"><h2>Why leads were lost</h2><p class="sub">Recorded reason in the CRM. Click a bar for the fix.</p>${barsHTML(rows, { act: 'doRsn' })}<div class="legend"><span>Five “not now” moments</span><span class="g">Price and other</span></div>
      <div class="divider"></div><h2>Which barriers cost the most</h2><p class="sub">Monthly recurring value of the leads lost at each barrier.</p>${barsHTML(val, { act: 'doRsn' })}</div>
      <div class="card" style="align-self:start;position:sticky;top:12px">${detail}</div></div>
      <details class="fold card" style="margin-top:14px"><summary><b>All 20 recorded reasons</b></summary><p class="sub">Click a row to see its group’s fix and leads.</p>${themes}</details>
      <details class="fold card" style="margin-top:14px"><summary><b>How losses differ by segment and channel</b></summary><div class="row" style="margin-top:8px"><h2>How losses differ</h2><span class="sp"></span><button class="chip" aria-pressed="${DO.view === 'seg'}" data-act="doView" data-k="seg">By segment</button><button class="chip" aria-pressed="${DO.view === 'ch'}" data-act="doView" data-k="ch">By acquisition channel</button></div><p class="sub">Each row shows how that group’s losses split by reason. Darker means a larger share of that group’s losses.</p><div class="scroll x" style="overflow-x:auto">${heat}</div></details>`;
  }
};
ACT.doSeg = (d, t) => { DO.seg = t.value; render(); };
ACT.doCh = (d, t) => { DO.ch = t.value; render(); };
ACT.doRsn = d => { DO.reason = d.k; render(); };
ACT.doView = d => { DO.view = d.k; render(); };
ACT.doLead = d => { JR.sel = d.k; };
