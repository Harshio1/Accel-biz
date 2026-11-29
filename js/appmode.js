/* Accel Biz: phone app mode.
   On inside the Android app (Capacitor) and on any page opened with ?app=1 (to try it in a browser).
   - Shows only the phone screen, full screen, with a home screen: new customer, or try a sample business.
   - Android back button goes one step back; on the home screen it closes the app.
   - Document photos: the phone's camera or gallery (Camera plugin), passed to the same OCR pipeline.
   - Voice: Android's own speech recognition, behind the same Web Speech interface js/voice.js uses.
   - Order updates arrive as phone notifications; a short vibration when documents pass and payment succeeds.
   Loaded before js/voice.js and after the main app script. The laptop demo is unchanged when this is off. */
(function () {
  'use strict';
  var Cap = window.Capacitor;
  var native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  var on = native || /[?&]app=1\b/.test(location.search);
  window.ACCEL_APP = on;
  if (!on) return;
  window.ACCEL_PAY_SIM = true;

  function plugin(name) {
    if (!native) return null;
    try { return (Cap.Plugins && Cap.Plugins[name]) || (Cap.registerPlugin ? Cap.registerPlugin(name) : null); } catch (e) { return null; }
  }
  var App = plugin('App'), StatusBar = plugin('StatusBar'), Splash = plugin('SplashScreen'), Haptics = plugin('Haptics'),
      Notes = plugin('LocalNotifications'), Camera = plugin('Camera'), Speech = plugin('SpeechRecognition');
  var safe = function (p) { try { if (p && p.catch) p.catch(function () {}); } catch (e) {} };

  /* ---------- look like an app ---------- */
  var vp = document.querySelector('meta[name=viewport]');
  if (vp) vp.setAttribute('content', 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover');
  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/appmode.css'; document.head.appendChild(css);
  if (StatusBar) { safe(StatusBar.setBackgroundColor({ color: '#E40000' })); safe(StatusBar.setStyle({ style: 'DARK' })); }

  function toast(msg) {
    var t = document.getElementById('ap-toast');
    if (!t) { t = document.createElement('div'); t.id = 'ap-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('on'); }, 1800);
  }
  function buzz(kind) { if (Haptics) safe(Haptics.notification({ type: kind || 'SUCCESS' })); }

  /* ---------- voice: Android speech recognition behind the Web Speech interface ----------
     Always used in the app: Android's web view reports a webkitSpeechRecognition, but inside an
     app it never hears anything, so the owner would wait on "Listening..." forever. */
  if (Speech) {
    var NativeSR = function () { this.lang = 'en-IN'; };
    window.SpeechRecognition = window.webkitSpeechRecognition = NativeSR;
    NativeSR.prototype.start = function () {
      var self = this;
      var denied = false;
      Promise.resolve(Speech.requestPermissions ? Speech.requestPermissions() : null)
        .then(function (p) {
          if (p && p.speechRecognition === 'denied') { denied = true; throw new Error('microphone permission denied'); }
          return Speech.available ? Speech.available() : { available: true };
        })
        .then(function (a) {
          if (a && a.available === false) throw new Error('no speech service on this phone');
          return Speech.start({ language: self.lang, maxResults: 1, partialResults: false, popup: true, prompt: '' });
        })
        .then(function (r) {
          var text = (r && r.matches && r.matches[0]) || '';
          if (text && self.onresult) { var alt = [{ transcript: text }]; alt.isFinal = true; self.onresult({ results: [alt] }); }
          if (self.onend) self.onend();
        }, function () { if (self.onerror) self.onerror({ error: denied ? 'not-allowed' : 'no-speech' }); if (self.onend) self.onend(); });
    };
    window.SpeechRecognition.prototype.stop = function () { safe(Speech.stop && Speech.stop()); };
  }

  /* ---------- camera: document photos from the camera or gallery ---------- */
  if (Camera) {
    document.addEventListener('click', function (ev) {
      var label = ev.target.closest && ev.target.closest('label');
      var input = label && label.querySelector('input[type=file]');
      if (!input) return;
      ev.preventDefault(); ev.stopPropagation();
      Camera.getPhoto({ resultType: 'dataUrl', source: 'PROMPT', quality: 85, correctOrientation: true, width: 1600,
                        promptLabelHeader: 'Document photo', promptLabelPhoto: 'From gallery', promptLabelPicture: 'Take photo' })
        .then(function (photo) { return fetch(photo.dataUrl).then(function (r) { return r.blob(); }); })
        .then(function (blob) {
          var file = new File([blob], 'document.jpg', { type: blob.type || 'image/jpeg' }), dt = new DataTransfer();
          dt.items.add(file); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
        }, function () { /* cancelled */ });
    }, true);
  }

  /* ---------- home screen ---------- */
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function home(show) {
    var h = document.getElementById('ap-home');
    if (!h) {
      h = document.createElement('div'); h.id = 'ap-home';
      var apps = (typeof D !== 'undefined' && D.apps) || [];
      h.innerHTML = '<div class="brand"><b>accel</b> Biz</div>' +
        '<h1>Business internet, SIMs and more<br><span>in about 10 minutes</span></h1>' +
        '<p>Answer a few questions, see one monthly price, check your documents on the phone and place the order. A person helps only if you need one.</p>' +
        '<button class="go" onclick="apStart()">Get started</button>' +
        '<h2>Try a sample business</h2><div class="list">' +
        apps.map(function (a) { return '<button class="s" onclick="apSample(\'' + esc(a.id) + '\')"><b>' + esc(a.name) + '</b><small>' + esc(a.type) + ' · ' + esc(a.emp) + ' staff · ' + esc(a.city) + '</small></button>'; }).join('') +
        '</div><div class="foot">Prototype for Airtel Sync 2026 · Team Nebula, VIT · all data is synthetic</div>';
      document.body.appendChild(h);
    }
    h.hidden = !show;
  }
  window.apStart = function () { home(false); if (window.nlOpen) nlOpen(); };
  window.apSample = function (id) { var a = D.apps.find(function (x) { return x.id === id; }); if (a) { fresh(a); home(false); } };

  /* ---------- back button: one step back ---------- */
  var PREV = { chat: 'welcome', price: 'chat', consent: 'price', kyc: 'consent', pay: 'kyc' };
  function back() {
    var h = document.getElementById('ap-home');
    if (h && !h.hidden) { if (App) safe(App.exitApp()); return; }
    var sheet = document.getElementById('sheet'), mx = document.getElementById('mx');
    if (sheet && sheet.style.display === 'flex') { sheet.style.display = 'none'; return; }
    if (mx && mx.style.display === 'flex') { mx.style.display = 'none'; return; }
    if (!window.S || S.scr === 'welcome' || S.scr === 'track' || !PREV[S.scr]) { home(true); return; }
    if (S.scr === 'chat' && S.ans && S.ans.length) { S.ans.pop(); render(); return; }   /* undo the last answer first */
    S.scr = PREV[S.scr]; render();
  }
  if (App) App.addListener('backButton', back);
  window.apBack = back;

  /* ---------- notifications and vibration on key moments ---------- */
  var lastTrk = -1, wasVer = false, wasPaid = false, noteId = 1;
  function plain(s) { var d = document.createElement('div'); d.innerHTML = s; return d.textContent; }
  function notify(body) {
    if (!Notes) { toast(body); return; }
    safe(Promise.resolve(Notes.requestPermissions ? Notes.requestPermissions() : null).then(function () {
      return Notes.schedule({ notifications: [{ id: noteId++, title: 'Accel Biz', body: body }] });
    }));
  }
  var origRender = window.render;
  window.render = function () {
    var r = origRender.apply(null, arguments);
    try {
      if (S.ver && !wasVer) buzz('SUCCESS');
      if (S.paid && !wasPaid) buzz('SUCCESS');
      wasVer = !!S.ver; wasPaid = !!S.paid;
      if (S.scr === 'track' && S.trk !== lastTrk) {
        lastTrk = S.trk;
        notify(plain(S.trk === 2 ? x('wa2', (S.sl || [])[S.slot] || '') : x('wa' + S.trk, S.a.contact)));
      }
      if (S.scr !== 'track') lastTrk = -1;
    } catch (e) {}
    return r;
  };

  /* ---------- opening screen: red, "accel" and "Biz" slide in, then it slides away ----------
     Takes over from the phone's plain red launch screen, once per app launch (not on reloads).
     Tap to skip; with "reduce motion" switched on in the phone, it only fades. */
  function intro() {
    try { if (sessionStorage.getItem('apIntro')) return; sessionStorage.setItem('apIntro', '1'); } catch (e) {}
    var st = document.createElement('style');
    st.textContent =
      '#apIntro{position:fixed;inset:0;z-index:99999;background:#E40000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
      'font-family:Arial,Helvetica,sans-serif;transition:transform .6s cubic-bezier(.7,0,.3,1),opacity .6s;will-change:transform}' +
      /* own class names (apW, apA...) so the app's styles (.b is a chat bubble) never touch it */
      '#apIntro .apW{display:flex;gap:.25em;font-size:56px;line-height:1.15;letter-spacing:-.5px;margin:0;padding:0}' +
      '#apIntro .apA,#apIntro .apB{display:inline-block;font-size:inherit;color:#fff;margin:0;padding:0;background:none;border:0;max-width:none}' +
      '#apIntro .apA{font-weight:700;transform:translateX(-120vw);animation:apInL .75s cubic-bezier(.2,.9,.25,1) .15s forwards}' +
      '#apIntro .apB{font-weight:400;transform:translateX(120vw);animation:apInR .75s cubic-bezier(.2,.9,.25,1) .3s forwards}' +
      '#apIntro .apBar{height:4px;width:0;background:#fff;border-radius:2px;margin-top:8px;animation:apBar .5s ease-out .95s forwards}' +
      '#apIntro .apT{font-size:15px;margin-top:14px;opacity:0;transform:translateY(12px);animation:apUp .5s ease-out 1.15s forwards}' +
      '#apIntro.out{transform:translateY(-100%)}' +
      '@keyframes apInL{to{transform:none}}@keyframes apInR{to{transform:none}}@keyframes apBar{to{width:150px}}@keyframes apUp{to{opacity:1;transform:none}}' +
      '@media (prefers-reduced-motion:reduce){#apIntro .apA,#apIntro .apB,#apIntro .apT{animation:none;transform:none;opacity:1}#apIntro .apBar{animation:none;width:150px}#apIntro.out{transform:none;opacity:0}}';
    document.head.appendChild(st);
    var el = document.createElement('div');
    el.id = 'apIntro'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Accel Biz');
    el.innerHTML = '<div class="apW"><span class="apA">accel</span><span class="apB">Biz</span></div><div class="apBar"></div><div class="apT">business connectivity in about 10 minutes</div>';
    document.body.appendChild(el);
    var gone = false, leave = function () {
      if (gone) return; gone = true;
      el.classList.add('out');
      setTimeout(function () { el.remove(); st.remove(); }, 700);
    };
    el.addEventListener('click', leave);
    setTimeout(leave, 2300);
  }
  window.apReplayIntro = function () { try { sessionStorage.removeItem('apIntro'); } catch (e) {} var o = document.getElementById('apIntro'); if (o) o.remove(); intro(); };   /* for rehearsals and checks */

  /* ---------- start ---------- */
  function start() {
    intro();
    document.body.classList.add('app');
    home(true);
    if (Splash) setTimeout(function () { safe(Splash.hide()); }, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
