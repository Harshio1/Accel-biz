/* Ask Accel: a chat assistant on every console screen.
   It answers only from this console's own data: the live cases (from the app, through the database)
   and the case pack (5,000 past leads). With a Gemini or Claude key it uses AI; without one it
   answers the common questions with built-in rules, so it always gives an answer.
   The panel lives outside #view, so the screen's redraws never close it. */
(function () {
  const AS = { open: false, msgs: [], busy: false, set: false };
  const DEFM = { gemini: 'gemini-3.5-flash-lite', claude: 'claude-sonnet-5-5' };
  const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k) || ''; sessionStorage.setItem(k, v); } catch (e) { return ''; } };
  const prov = () => ss('abp') || 'gemini';
  const key = () => ss('abk_' + prov());
  const scrub = s => String(s || '').replace(/\d[\d\s-]{5,}\d/g, '[number removed]').replace(/\b\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]{3}\b/g, '[GSTIN removed]').slice(0, 500);

  /* ---------- the data the assistant may use ---------- */
  function facts() {
    const C = allCases(), open = C.filter(c => !c.closed);
    const left = c => c.sla && c.sla.left != null ? (c.sla.left < 0 ? 'breached ' + fmtDur(-c.sla.left) + ' ago' : fmtDur(c.sla.left) + ' left') : (c.sla ? c.sla.state : 'no SLA');
    const caseRow = c => ({ name: c.l.name, id: c.l.id, city: c.l.city, step: STAGES[c.l.stage] || '', priority: c.pri || '', sla: left(c),
      level: c.sla && c.sla.state === 'breached' ? LEVEL_TXT[c.sla.level] : '', next: c.nb ? AX[c.nb.key].n : '', needsPerson: c.needsPerson });
    const funnel = FUNNEL.map(([i, lab]) => ({ step: lab, leads: HIST.filter(l => l.stage >= i).length }));
    const lost = HIST.filter(l => l.status === 'lost');
    const reasons = REASONS.map(r => ({ reason: r.n, leads: lost.filter(l => l.reason === r.k).length })).sort((a, b) => b.leads - a.leads)
      .map(r => Object.assign(r, { share: pct(r.leads / Math.max(1, lost.length), 0) }));
    let d = null; try { d = decData(); } catch (e) {}
    return {
      screen: (NAV.find(n => n[0] === CUR) || [CUR, CUR])[1],
      live: {
        source: SYNC() ? 'database (live)' : 'this browser only (no server)',
        open: open.length,
        breached: open.filter(c => c.sla && c.sla.state === 'breached').length,
        dueIn30min: open.filter(c => c.sla && c.sla.state === 'soon').length,
        waitingForPerson: open.filter(c => c.needsPerson).length,
        ordered: LIVE.filter(l => l.status === 'activated').length,
        cancelled: LIVE.filter(l => l.status === 'cancelled').length,
        openCases: open.slice(0, 8).map(caseRow),
        selectedCase: CS.sel ? (C.find(c => c.l.id === CS.sel) ? caseRow(C.find(c => c.l.id === CS.sel)) : null) : null
      },
      casePack: {
        leads: HIST.length,
        activated: HIST.filter(l => l.status === 'activated').length,
        conversion: pct(HIST.filter(l => l.status === 'activated').length / HIST.length),
        officesConversion: d ? pct(d.conv) : '', officesTarget: '15.7%',
        daysToGoLive: d ? d.days.toFixed(1) : '', daysTarget: '7 or fewer',
        chaseCallsPerCustomer: d ? d.calls.toFixed(1) : '', callsTarget: '1 or fewer',
        neverContacted: d ? pct(d.never, 0) : '',
        funnel, lostReasons: reasons,
        channels: d ? d.chan.slice().sort((a, b) => b.conv - a.conv).map(c => ({ channel: c.c, conversion: pct(c.conv), costPerCustomerWon: inr(c.costWon) })) : [],
        segments: d ? d.seg.slice().sort((a, b) => b.conv - a.conv).map(s => ({ segment: s.s, conversion: pct(s.conv) })) : [],
        bestLevers: d ? d.lev.map(l => ({ lever: l.t, extraActivationsPerMonth: Math.round(l.dAct) })) : []
      },
      winChanceModel: 'logistic regression trained in the browser on the 5,000 case-pack leads, 16 facts known when the lead arrives (channel, segment, GST, Udyam, city tier, team size, turnover, existing customer, internet, telecom spend), AUC 0.73',
      sla: 'Owner asked for a person: 1 h. Order stalled: 1 h. Repeated document failure: 4 h. Payment stalled: 6 h. 16+ staff specialist call: 24 h. On breach a case escalates Field agent → City supervisor → Regional head.'
    };
  }

  /* ---------- built-in answers (no AI key, or AI failed) ---------- */
  function offline(q) {
    const f = facts(), L = f.live, P = f.casePack, t = q.toLowerCase();
    const names = arr => arr.map(c => `**${c.name}** (${c.city}, ${c.sla})`).join(', ');
    if (/what is (an )?sla|sla mean|meaning of sla/.test(t)) return 'SLA is the promise of how fast a person responds. ' + f.sla;
    if (/breach|overdue|late/.test(t)) {
      const b = L.openCases.filter(c => /breached/.test(c.sla));
      return L.breached ? `**${L.breached}** open case${L.breached > 1 ? 's have' : ' has'} breached the SLA: ${names(b)}. Open Cases and filter by "SLA breached".` : 'No case has breached its SLA right now.' + (L.dueIn30min ? ` ${L.dueIn30min} due within 30 minutes.` : '');
    }
    if (/urgent|first|priorit|focus|today|next/.test(t)) {
      const top = L.openCases.slice(0, 3);
      return top.length ? 'Handle these first:\n' + top.map((c, i) => `${i + 1}. **${c.name}** (${c.city}) · ${c.priority} · ${c.sla} · ${c.next}`).join('\n') : 'There are no open cases right now.';
    }
    if (/wait|person|hand.?off|human/.test(t)) return `**${L.waitingForPerson}** owner${L.waitingForPerson === 1 ? ' is' : 's are'} waiting for a person. The SLA for this is 1 hour.`;
    if (/cancel/.test(t)) return `**${L.cancelled}** case${L.cancelled === 1 ? '' : 's'} cancelled after ordering.`;
    if (/order/.test(t)) return `**${L.ordered}** live case${L.ordered === 1 ? ' has' : 's have'} ordered.`;
    if (/case/.test(t)) return `**${L.open}** open cases: ${L.breached} breached, ${L.dueIn30min} due within 30 min, ${L.waitingForPerson} waiting for a person. Data: ${L.source}.`;
    if (/channel|source|referral|whatsapp|best way/.test(t) && P.channels.length) {
      const c = P.channels; return `Best channel: **${c[0].channel}** at ${c[0].conversion}. Weakest: **${c[c.length - 1].channel}** at ${c[c.length - 1].conversion}. (case pack)`;
    }
    if (/segment/.test(t) && P.segments.length) return P.segments.map(s => `${s.segment}: **${s.conversion}**`).join('\n') + '\n(case pack)';
    if (/why|reason|lose|lost|drop.?off/.test(t)) return 'Top reasons leads were lost:\n' + P.lostReasons.filter(r => !/everything else|other/i.test(r.reason)).slice(0, 3).map((r, i) => `${i + 1}. **${r.reason}**: ${r.leads} leads (${r.share})`).join('\n') + '\n(case pack)';
    if (/funnel|step|stage|biggest/.test(t)) {
      let big = null; for (let i = 1; i < P.funnel.length; i++) { const a = P.funnel[i - 1], b = P.funnel[i], loss = 1 - b.leads / a.leads; if (!big || loss > big.loss) big = { a, b, loss }; }
      return `Biggest drop: **${big.a.step} → ${big.b.step}**, ${pct(big.loss, 0)} of leads lost (${big.a.leads} → ${big.b.leads}). (case pack)`;
    }
    if (/lever|improve|increase|simulat|what.?if|grow/.test(t) && P.bestLevers.length) return `Best single lever: **${P.bestLevers[0].lever}**, about +${P.bestLevers[0].extraActivationsPerMonth} activations a month. Try it in the What-if simulator.`;
    if (/win chance|score|model|predict/.test(t)) return 'Win chance comes from a ' + f.winChanceModel + '. Open a lead in Leads to see which facts raised or lowered its score.';
    if (/conver|target|kpi|how.*doing|performance/.test(t)) return `Professional offices convert at **${P.officesConversion}** (target ${P.officesTarget}). Days to go live: **${P.daysToGoLive}** (target ${P.daysTarget}). ${P.activated} of ${P.leads} leads activated (${P.conversion}). (case pack)`;
    return null;
  }

  /* ---------- AI ---------- */
  async function ai(q) {
    const sys = 'You are Ask Accel, the assistant inside the Accel Biz company console used by Accel Telecom staff. Answer ONLY from the JSON in DATA. ' +
      'Keep it short: 1 to 4 sentences, or a short numbered list. Use the exact numbers from DATA and bold key numbers with **. ' +
      'Say "(live)" for numbers from live and "(case pack)" for numbers from casePack. If DATA does not answer the question, say so and suggest the console screen to check. ' +
      'Never invent customers, numbers or policies. Plain English, no headings.';
    const hist = AS.msgs.slice(-6).filter(m => m.who !== 'err').map(m => (m.who === 'me' ? 'Staff: ' : 'Assistant: ') + m.t).join('\n');
    const user = 'DATA:\n' + JSON.stringify(facts()) + '\n\nCONVERSATION SO FAR:\n' + hist + '\n\nQUESTION: ' + scrub(q);
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 15000);
    try {
      if (prov() === 'gemini') {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + DEFM.gemini + ':generateContent', { method: 'POST', signal: ctl.signal,
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key() },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
            generationConfig: { maxOutputTokens: 400, thinkingConfig: { thinkingLevel: 'minimal' } } }) });
        if (!r.ok) throw new Error('Gemini ' + r.status);
        const j = await r.json(), c = (j.candidates || [])[0];
        const t = c && c.content ? (c.content.parts || []).map(p => p.text || '').join('') : '';
        if (!t) throw new Error('empty'); return t.trim();
      }
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: ctl.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': key(), 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model: DEFM.claude, max_tokens: 400, system: sys, messages: [{ role: 'user', content: user }] }) });
      if (!r.ok) throw new Error('Claude ' + r.status);
      const j = await r.json(); return (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim();
    } finally { clearTimeout(to); }
  }

  async function ask(q) {
    q = String(q || '').trim(); if (!q || AS.busy) return;
    AS.msgs.push({ who: 'me', t: q }); AS.busy = true; draw();
    let t = null, src = 'rules';
    if (key()) { try { t = await ai(q); src = 'ai'; } catch (e) { src = 'rules'; } }
    if (!t) t = offline(q);
    if (!t) { t = 'I can answer from this console\'s data: open and breached cases, who is waiting for a person, what to handle first, conversion against targets, channels, segments, why leads are lost, the funnel, and the best lever.' + (key() ? '' : ' Add a Gemini or Claude key (gear icon) for free-form questions.'); src = 'help'; }
    AS.msgs.push({ who: 'bot', t, src }); AS.busy = false; draw();
  }

  /* ---------- UI ---------- */
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  const SUGG = {
    decision: ['How are we doing against targets?', 'What should we fix first?', 'Which channel converts best?'],
    cases: ['Which cases breached the SLA?', 'What should I handle first?', 'What is SLA?'],
    lost: ['Why do we lose leads?', 'Where is the biggest drop?', 'Which segment converts best?'],
    leads: ['How is win chance calculated?', 'Which channel converts best?', 'How many open cases?'],
    whatif: ['What is the best lever?', 'How are we doing against targets?', 'Where is the biggest drop?']
  };
  /* Accel mark: a speech bubble with a pointed "A" (an original mark, not Airtel's) */
  const LOGO = (c = '#C40000') => `<svg class="asst-logo" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 6h24a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H17l-7 6v-6H8a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4Z" fill="#fff"/><path d="M13 24.5 20 10.5l7 14" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="20.3" r="2" fill="${c}"/></svg>`;
  let root;
  function draw() {
    if (!root) return;
    root.className = 'asst' + (AS.open ? ' open' : '');
    if (!AS.open) { root.innerHTML = `<button class="asst-fab" data-as="toggle" aria-label="Open Ask Accel" title="Ask Accel">${LOGO()}<span class="asst-tip">Ask Accel</span><i class="asst-dot"></i></button>`; return; }
    const p = prov(), k = key();
    const msgs = AS.msgs.length ? AS.msgs.map(m => m.who === 'me' ? `<div class="am me">${esc(m.t)}</div>`
      : `<div class="am bot">${md(m.t)}<small>${m.src === 'ai' ? (p === 'claude' ? 'AI · Claude' : 'AI · Gemini') + ' · from console data' : m.src === 'rules' ? 'Built-in answer · from console data' : 'Ask Accel'}</small></div>`).join('')
      : `<div class="am bot">Hi! Ask me about cases, SLAs, the funnel or why we lose leads. I only use this console's data.</div>`;
    root.innerHTML = `<section class="asst-panel" role="dialog" aria-label="Ask Accel">
      <header><span class="asst-hl">${LOGO()}</span><div><b>Ask Accel</b><span>${k ? 'AI on · ' + (p === 'claude' ? 'Claude' : 'Gemini') : 'Built-in answers · add a key for AI'}</span></div>
        <button class="asst-x" data-as="settings" aria-label="AI settings" title="AI settings"><svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg></button>
        <button class="asst-x" data-as="toggle" aria-label="Close">✕</button></header>
      ${AS.set ? `<div class="asst-set"><select id="asP" class="sel"><option value="gemini"${p === 'gemini' ? ' selected' : ''}>Gemini</option><option value="claude"${p === 'claude' ? ' selected' : ''}>Claude</option></select>
        <input id="asK" class="inp" type="password" placeholder="API key" value="${esc(k)}"><button class="btn sm pri" data-as="save">Save</button>
        <small>Kept in this browser tab only. Questions and console figures go to the AI; phone and GST numbers are removed first.</small></div>` : ''}
      <div class="asst-msgs" id="asM">${msgs}${AS.busy ? '<div class="am bot typing"><i></i><i></i><i></i></div>' : ''}</div>
      <div class="asst-sugg">${(SUGG[CUR] || SUGG.decision).map(s => `<button class="chip" data-as="ask" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>
      <form class="asst-in" data-as-form><input id="asQ" class="inp" placeholder="Ask about this console…" autocomplete="off" maxlength="300"><button class="btn pri" ${AS.busy ? 'disabled' : ''}>Send</button></form>
    </section>`;
    const m = root.querySelector('#asM'); if (m) m.scrollTop = m.scrollHeight;
    const i = root.querySelector('#asQ'); if (i && !AS.set) i.focus();
  }

  function init() {
    root = document.createElement('div'); document.body.appendChild(root);
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-as]'); if (!b) return;
      const a = b.dataset.as;
      if (a === 'toggle') { AS.open = !AS.open; draw(); }
      else if (a === 'settings') { AS.set = !AS.set; draw(); }
      else if (a === 'save') { const p = root.querySelector('#asP').value; ss('abp', p); ss('abk_' + p, root.querySelector('#asK').value.trim()); AS.set = false; draw(); }
      else if (a === 'ask') ask(b.dataset.q);
    });
    root.addEventListener('submit', e => { e.preventDefault(); const i = root.querySelector('#asQ'); const q = i.value; i.value = ''; ask(q); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && AS.open) { AS.open = false; draw(); } });
    window.addEventListener('hashchange', () => { if (AS.open) draw(); });
    draw();
  }
  init();
  window.AskAccel = { ask, facts, offline };
})();
