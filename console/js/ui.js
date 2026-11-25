/* ===== Shell, shared helpers, router ===== */
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ACT = {}; // click actions
const MODS = {};
const uiR = mulberry32(777);

const ICONS = { // Lucide icon paths
  nba: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  whatif: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  journey: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  scoring: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  dropoff: '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"/><polyline points="16 17 22 17 22 11"/>',
  winback: '<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>',
  decision: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  alerts: '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  live: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
  funnel: '<path d="M10 20a1 1 0 0 0 .55.9l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .52-1.34L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.74 1.67l7.22 7.99A2 2 0 0 1 10 14z"/>'
};
const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
/* the brief's four Must screens first: Overview, Funnel, Why we lose them, Live journeys */
const NAV = [
  ['decision', 'Overview'], ['funnel', 'Funnel'], ['dropoff', 'Why we lose them'], ['live', 'Live journeys'],
  ['nba', 'Next Best Action'], ['alerts', 'Alerts & Escalation'], ['journey', 'Customer Journey Replay'],
  ['scoring', 'Lead Scoring'], ['winback', 'Win-back'], ['whatif', 'What-If Simulator']
];

/* ---- shared stats from the case pack's 5,000 leads (all closed: activated or dropped) ---- */
const SYN = HIST;                 // the historical leads (the name is kept so the modules read the same)
const CLOSED = HIST;
const MATURE = HIST;
const reachedRate = (set, k) => set.filter(l => l.stage >= k).length;
const STAGE_COUNTS = STAGES.map((s, k) => reachedRate(MATURE, k));
const liveGivenStage = k => { const s = CLOSED.filter(l => l.stage >= k); return s.length ? s.filter(l => l.status === 'activated').length / s.length : 0; };
const BASE_CONV = MATURE.filter(l => l.status === 'activated').length / MATURE.length;
const OFFICES = HIST.filter(l => l.seg === 'Professional offices');

function pillPri(p) { const m = { Critical: 'p-crit', High: 'p-high', Medium: 'p-med', Low: 'p-low' }; return `<span class="pill ${m[p]}">${p}</span>`; }
function leadCell(l) { return `<b>${esc(l.name)}</b>${l.live ? ` <span class="pill ${l.demo ? 'p-neutral' : 'p-info'}" style="font-size:10.5px">${l.demo ? 'Demo run' : 'Live'}</span>` : ''}<div class="small muted"><span class="mono">${esc(l.id)}</span> · ${esc(l.city)} · ${esc(l.ch)}</div>`; }
/* journey step bar; historical leads skip Consent, which today's process does not have */
function stageBar(l, stuck) { return `<div class="stagebar" aria-label="Journey step">${STAGES.map((s, i) => (!l.live && i === 3) ? '' : `<div class="${i < l.stage ? 'on' : i === l.stage ? (stuck ? 'stuck' : 'on cur') : ''}">${s}</div>`).join('')}</div>`; }
function stageTag(l) { return `<span class="small">${STAGES[l.stage]}</span>`; }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); }
function barsHTML(rows, o) { // rows: [{label, v, text, grey, sel, key}]
  o = o || {}; const max = o.max || Math.max(...rows.map(r => r.v), 1e-9);
  return `<div class="bars">${rows.map(r => `<div class="bar ${r.sel ? 'on' : ''}" ${r.key ? `data-act="${o.act}" data-k="${esc(r.key)}" style="cursor:pointer"` : ''}><span>${esc(r.label)}</span><span class="t"><i class="${r.grey ? 'grey' : ''}" style="width:${Math.max(0.5, r.v / max * 100)}%"></i></span><span class="n">${r.text != null ? r.text : r.v}</span></div>`).join('')}</div>`;
}
function lineSVG(series, o) { // series: [{name, vals, cls}] draws polyline on shared axes
  const w = o.w || 560, h = o.h || 170, p = { l: 34, r: 12, t: 10, b: 22 };
  const max = o.max || Math.max(...series.flatMap(s => s.vals)) * 1.1 || 1, n = series[0].vals.length;
  const x = i => p.l + i * (w - p.l - p.r) / (n - 1), y = v => p.t + (1 - v / max) * (h - p.t - p.b);
  const ticks = [0, 0.5, 1].map(f => f * max);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(o.label || '')}" style="display:block">`;
  ticks.forEach(t => { s += `<line x1="${p.l}" x2="${w - p.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${p.l - 6}" y="${y(t) + 4}" text-anchor="end" font-size="10.5" fill="var(--muted)" font-family="var(--mono)">${o.fmt ? o.fmt(t) : Math.round(t)}</text>`; });
  (o.xl || []).forEach((lb, i) => { if (i % (o.step || 1) === 0) s += `<text x="${x(i)}" y="${h - 6}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${esc(lb)}</text>`; });
  series.forEach((se, si) => {
    const col = se.color || (si === 0 ? 'var(--accent)' : 'var(--grey-bar)');
    const pts = se.vals.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    if (se.area) s += `<polygon points="${p.l},${y(0)} ${pts} ${x(n - 1)},${y(0)}" fill="${col}" opacity=".12"/>`;
    s += `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/>`;
    const last = se.vals.length - 1; s += `<circle cx="${x(last)}" cy="${y(se.vals[last])}" r="3.5" fill="${col}"/>`;
  });
  return s + '</svg>';
}
function heatHTML(rowLabels, colLabels, vals, o) { // vals[r][c] 0..1 share; o.fmt
  const cols = colLabels.length; let maxv = 0; vals.forEach(r => r.forEach(v => maxv = Math.max(maxv, v)));
  let h = `<div class="heat" style="grid-template-columns:minmax(110px,1.3fr) repeat(${cols},minmax(48px,1fr))"><div></div>${colLabels.map(c => `<div class="ch">${esc(c)}</div>`).join('')}`;
  rowLabels.forEach((rl, r) => {
    h += `<div class="rh">${esc(rl)}</div>`;
    vals[r].forEach(v => { const a = maxv ? v / maxv : 0; h += `<div class="c" style="background:color-mix(in srgb,var(--accent) ${Math.round(a * 70)}%,var(--surface2));color:${a > 0.55 ? 'var(--accent-ink)' : 'var(--ink)'}">${o.fmt(v)}</div>`; });
  });
  return h + '</div>';
}

/* ---- router ---- */
let CUR = 'decision';
function badges() {
  const nb = MODS.nba && MODS.nba.critCount ? MODS.nba.critCount() : 0, ab = MODS.alerts && MODS.alerts.openCount ? MODS.alerts.openCount() : 0;
  return { nba: nb ? `<span class="badge hot">${nb}</span>` : '', alerts: ab ? `<span class="badge hot">${ab}</span>` : '' };
}
function renderNav() {
  const b = badges();
  $('#nav').innerHTML = NAV.map(([k, t], i) => `${i === 4 || i === 7 ? '<div class="rail-sep"></div>' : ''}<a href="#${k}" data-nav="${k}" ${k === CUR ? 'aria-current="page"' : ''}>${ic(k)}<span>${t}</span>${b[k] || ''}</a>`).join('');
}
function headHTML() {
  const m = MODS[CUR], h = m.head(), nm = NAV.find(x => x[0] === CUR)[1];
  return `<header class="head"><nav class="crumbs" aria-label="Breadcrumb"><a href="#nba">Console</a>${ic('chev')}<span aria-current="page">${nm}</span></nav><h1>${h.t}</h1><p>${h.s}</p>
  <dl class="meta"><div><dt>Leads created</dt><dd>${fmtDate(WINDOW_START)} – ${fmtDate(WINDOW_END)} 2026 (${WEEKS} weeks)</dd></div><div><dt>As of</dt><dd>${fmtDate(ASOF)} 2026, the app’s “today”</dd></div><div><dt>Dataset</dt><dd><span class="dot"></span>Synthetic case pack · ${HIST.length.toLocaleString('en-IN')} leads</dd></div><div><dt>From the app</dt><dd>${STORAGE_OK ? `${LIVE.length} case${LIVE.length === 1 ? '' : 's'} (demo runs)` : '<span class="bad">browser storage unavailable</span>'}</dd></div></dl></header>`;
}
function skeleton() { return '<div class="sk sk-kpis"></div><div class="sk-two"><div class="sk sk-block"></div><div class="sk sk-block"></div></div>'; }
function render() {
  const m = MODS[CUR]; if (!m) return;
  $('#view').innerHTML = headHTML() + `<div id="body">${m.render()}</div>`;
  if (m.after) m.after();
  renderNav();
}
let ROUTE_T = null;
function route() {
  const k = (location.hash || '').replace('#', '');
  CUR = MODS[k] ? k : 'decision';
  document.body.classList.remove('nav-open'); renderNav(); window.scrollTo(0, 0);
  clearTimeout(ROUTE_T);
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) { render(); return; }
  $('#view').innerHTML = headHTML() + `<div id="body">${skeleton()}</div>`;
  ROUTE_T = setTimeout(() => { render(); document.body.classList.add('anim'); setTimeout(() => document.body.classList.remove('anim'), 800); }, 220);
}
ACT.navToggle = () => document.body.classList.toggle('nav-open');
ACT.settings = () => { const p = $('#pop'), o = p.classList.toggle('open'); $('#setBtn').setAttribute('aria-expanded', o); };
ACT.theme = () => { const d = document.documentElement, n = d.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; d.setAttribute('data-theme', n); try { localStorage.setItem('accel-theme', n); } catch (e) {} };
ACT.density = d => { document.body.classList.toggle('compact', d.k === 'compact'); $('#dn1').setAttribute('aria-pressed', d.k !== 'compact'); $('#dn2').setAttribute('aria-pressed', d.k === 'compact'); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { document.body.classList.remove('nav-open'); const p = $('#pop'); if (p) p.classList.remove('open'); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) return;
  const f = ACT[t.dataset.act]; if (f) { f(t.dataset, t, e); }
});
document.addEventListener('input', e => { const t = e.target.closest('[data-in]'); if (t && ACT[t.dataset.in]) ACT[t.dataset.in](t.dataset, t, e); });
document.addEventListener('change', e => { const t = e.target.closest('[data-ch]'); if (t && ACT[t.dataset.ch]) ACT[t.dataset.ch](t.dataset, t, e); });
window.addEventListener('hashchange', route);
