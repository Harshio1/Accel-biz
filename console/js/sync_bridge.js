/* Bridge: the console expects AccelSync.start / cache / push / pushMany / addLocal / reset / status.
   Our link to the server is js/backend.js (FastAPI: outbox + WebSocket live feed), which merges every
   device's events into this browser's "accel_events" log. This file maps the console's calls onto it,
   so the console works the same with the server (live, every device) or without it (this browser only).
   Load after ../js/config.js and ../js/backend.js. */
(function () {
  'use strict';
  var S = window.AccelSync; if (!S) return;
  var EV_KEY = 'accel_events', CAP = 500;
  function read() { try { var v = JSON.parse(localStorage.getItem(EV_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function save(list) { try { localStorage.setItem(EV_KEY, JSON.stringify(list.slice(-CAP))); } catch (e) {} }
  function addLocal(list) {
    var cur = read(), have = {}; cur.forEach(function (e) { have[e.id] = 1; });
    var add = list.filter(function (e) { return e && e.id && !have[e.id]; });
    if (add.length) save(cur.concat(add).sort(function (a, b) { return Date.parse(a.ts) - Date.parse(b.ts); }));
  }
  function emit() { try { window.dispatchEvent(new CustomEvent('accelsync', { detail: S.status })); } catch (e) {} }

  S.merge = true;                                   // listen to every device's journeys
  Object.defineProperty(S, 'cache', { get: read, configurable: true });
  Object.defineProperty(S, 'status', { get: function () { return !S.api ? 'offline' : S.online ? 'online' : S.serverAI === null ? 'checking' : 'reconnecting'; }, configurable: true });
  S.push = function (ev) { S.send(ev); };
  S.addLocal = function (ev) { addLocal([ev]); };
  S.pushMany = function (list) { addLocal(list); list.forEach(function (e) { S.send(e); }); if (S.onChange) S.onChange(); };
  var baseReset = S.reset;
  S.reset = function () {
    baseReset();
    try { localStorage.removeItem(EV_KEY); localStorage.removeItem('accel_consents'); } catch (e) {}
    if (S.onChange) S.onChange();
    return Promise.resolve(true);
  };
  S.start = function (onChange) { S.onChange = onChange; };
  window.addEventListener('accel:remote', function () { if (S.onChange) S.onChange(); });
  window.addEventListener('accel:sync', emit);
})();
