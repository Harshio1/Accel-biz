/* Accel Biz: link to the backend, shared by the customer app and the company console.
   - Every journey event goes to the server through an outbox kept in this browser: if the
     network or server is down, events wait and are sent when it is back (none are lost, none
     are sent twice; the server skips ids it already has).
   - The console also listens live (WebSocket) and merges events from every device into its log.
   - The AI advisor can run on the server, so no AI key is needed in the app.
   If the backend cannot be reached, nothing changes: everything works in this browser as before.
   Needs js/config.js first. Exposes window.AccelSync. */
(function () {
  'use strict';
  var EV_KEY = 'accel_events', OUT_KEY = 'accel_outbox', TRK_KEY = 'accel_tracking', CAP = 500;
  var api = (function () {
    var q = null;
    try { q = new URLSearchParams(location.search).get('api'); } catch (e) {}
    if (q === 'off') return '';
    return String(q || window.ACCEL_API_DEFAULT || '').replace(/\/+$/, '');
  })();
  var Sync = window.AccelSync = { api: api, online: false, serverAI: null, merge: false };   /* serverAI: null until /api/health answers */
  var ws = null, retry = 1000, flushing = false, timer = null;

  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function emit(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {} }

  function call(method, path, body, ms) {
    var ac = window.AbortController ? new AbortController() : null, to = ac ? setTimeout(function () { ac.abort(); }, ms || 8000) : 0;
    return fetch(api + path, { method: method, signal: ac && ac.signal,
      headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { clearTimeout(to); if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return r.json(); },
            function (e) { clearTimeout(to); throw e; });
  }

  function setOnline(v) { if (Sync.online !== v) { Sync.online = v; emit('accel:sync', { online: v }); badge(); } }

  /* ---------- outgoing: outbox ---------- */
  Sync.send = function (evt) {
    if (!api || !evt || !evt.id) return;
    var box = read(OUT_KEY, []); box.push(evt); write(OUT_KEY, box.slice(-CAP));
    flush();
  };
  function flush() {
    if (!api || flushing) return;
    var box = read(OUT_KEY, []);
    if (!box.length) return;
    flushing = true;
    var batch = box.slice(0, 200);
    call('POST', '/api/events', batch).then(function (res) {
      var ids = {}; batch.forEach(function (e) { ids[e.id] = 1; });
      write(OUT_KEY, read(OUT_KEY, []).filter(function (e) { return !ids[e.id]; }));
      (res.results || []).forEach(function (r) {
        if (r.trackingToken) { var t = read(TRK_KEY, {}); t[r.caseId] = r.trackingToken; write(TRK_KEY, t); emit('accel:tracking', r); }
      });
      setOnline(true); flushing = false;
      if (read(OUT_KEY, []).length) flush();
    }, function (e) {
      flushing = false;
      if (e && e.status >= 400 && e.status < 500) {   /* the server refused these: drop them, keep going */
        console.warn('Accel sync: server refused events', e.status);
        var ids = {}; batch.forEach(function (x) { ids[x.id] = 1; });
        write(OUT_KEY, read(OUT_KEY, []).filter(function (x) { return !ids[x.id]; }));
      } else { setOnline(false); later(); }   /* try again soon */
    });
  }

  /* ---------- incoming: live feed (console) ---------- */
  function mergeEvents(list) {
    if (!Sync.merge || !list.length) return;
    var cur = read(EV_KEY, []), have = {};
    cur.forEach(function (e) { have[e.id] = 1; });
    var add = list.filter(function (e) { return e && e.id && !have[e.id]; });
    if (!add.length) return;
    cur = cur.concat(add).sort(function (a, b) { return Date.parse(a.ts) - Date.parse(b.ts); });
    write(EV_KEY, cur.slice(-CAP));
    emit('accel:remote', { count: add.length });
  }
  function clearLocal() {
    try { localStorage.removeItem(EV_KEY); localStorage.removeItem('accel_consents'); localStorage.removeItem(OUT_KEY); } catch (e) {}
    emit('accel:remote', { reset: true });
  }
  /* where to listen: the server hands out an Azure Web PubSub address when it has one (works across
     every copy of the API); otherwise, or if that address fails, this server's own live stream */
  var pubsubFailed = false, connecting = false;
  function connect() {
    if (!api || !Sync.merge || !window.WebSocket || ws || connecting) return;   /* only screens that show others' journeys listen */
    connecting = true;
    (pubsubFailed ? Promise.resolve({}) : call('GET', '/api/events/negotiate', null, 5000).catch(function () { return {}; }))
      .then(function (n) { connecting = false; openFeed(n && n.url); });
  }
  function openFeed(pubsubUrl) {
    if (ws) return;
    var own = api.replace(/^http/, 'ws') + '/api/events/stream', opened = false;
    try { ws = new WebSocket(pubsubUrl || own); } catch (e) { ws = null; return later(); }
    Sync.realtime = pubsubUrl ? 'webpubsub' : 'server';
    ws.addEventListener('open', function () { opened = true; });
    ws.addEventListener('close', function () { if (pubsubUrl && !opened) pubsubFailed = true; });   /* next try: own stream */
    ws.onopen = function () {
      retry = 1000; setOnline(true); flush();
      if (Sync.merge) call('GET', '/api/events?limit=' + CAP).then(mergeEvents, function () {});
    };
    ws.onmessage = function (m) {
      var msg; try { msg = JSON.parse(m.data); } catch (e) { return; }
      if (msg.kind === 'event') mergeEvents([msg.event]);
      else if (msg.kind === 'reset' && Sync.merge) clearLocal();
    };
    ws.onclose = function () { ws = null; setOnline(false); later(); };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }
  function later() { clearTimeout(timer); timer = setTimeout(start, retry); retry = Math.min(retry * 2, 30000); }
  setInterval(function () { if (read(OUT_KEY, []).length) flush(); }, 15000);   /* safety net for waiting events */

  /* ---------- other calls ---------- */
  Sync.reset = function () { if (api) call('DELETE', '/api/events').catch(function () {}); try { localStorage.removeItem(OUT_KEY); } catch (e) {} };
  Sync.advisor = function (text, lang) { return call('POST', '/api/advisor/read', { text: text, lang: lang }, 12000); };
  Sync.trackingToken = function (caseId) { return read(TRK_KEY, {})[caseId] || null; };

  /* small status badge on the laptop screens (not inside the phone) */
  function badge() {
    if (!api || !document.body) return;
    var b = document.getElementById('accel-sync');
    if (!b) { b = document.createElement('div'); b.id = 'accel-sync';
      b.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:50;font:600 11.5px Arial,sans-serif;padding:4px 9px;border-radius:12px;background:#fff;border:1px solid #e5e7eb;box-shadow:0 1px 4px #0002;pointer-events:none';
      document.body.appendChild(b); }
    b.textContent = Sync.online ? '● Live sync: server' : '○ Server offline: this browser only';
    b.style.color = Sync.online ? '#15803d' : '#6b7280';
  }

  function start() {
    if (!api) return;
    call('GET', '/api/health', null, 2500).then(function (h) {
      retry = 1000; Sync.serverAI = !!(h.ai && h.ai !== 'offline'); setOnline(true); flush(); connect();
    }, function () { setOnline(false); later(); });
  }
  window.addEventListener('online', function () { retry = 1000; start(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { badge(); start(); });
  else { badge(); start(); }
})();
