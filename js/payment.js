/* Accel Biz: "Pay now" hands the payment over to the customer's UPI app (like real life).
   The UPI PIN is NEVER entered inside this app. The owner pays inside Google Pay / PhonePe / Paytm / BHIM,
   comes back, and taps the small "I have paid" link.
   - Phone: builds a standard UPI link (upi://pay?...) and opens it; the phone shows its own app chooser.
   - Computer (no UPI app): a SIMULATED hand-off is shown: secure checkout sheet, app chooser, then a
     "waiting for payment" screen with the UPI ID / QR to pay from a phone, and a small "I have paid" link.
     Nothing is charged. Add ?realpay=1 to the address to skip the simulation.
   The payee is set in ACCEL_UPI below: put Accel's real UPI ID in pa before going live.
   A web page cannot see whether a UPI payment succeeded, so the owner confirms with "I have paid";
   a real rollout confirms from the payment gateway's callback instead.
   Loaded after consent.js. */
(function () {
  'use strict';
  window.ACCEL_UPI = window.ACCEL_UPI || { pa: 'accelbiz@upi', pn: 'Accel Biz' };

  Object.assign(K, {
    ckt: 'Secure checkout',
    ckp: 'Paying to',
    ckv: 'Verified merchant',
    ckw: 'Pay using',
    cko: 'Opening {0}…',
    cwt: 'Complete the payment in {0}',
    cwb: 'Pay {0} to {1}. Enter your UPI PIN only inside {2}, never here. Then come back to this page.',
    cww: 'Waiting for payment…',
    cwy: 'I have paid',
    cwr: 'Open {0} again',
    cwa: 'Choose another app',
    cwq: 'On a computer? Scan with any UPI app on your phone',
    cwu: 'or pay to UPI ID',
    cwc: 'Copy',
    cwk: 'Copied',
    cwv: 'Checking your payment…',
    cws: 'Payment received',
    cwx: 'Cancel',
    cwd: 'Simulated for the demo. Nothing is charged.'
  });

  var APPS = [
    { n: 'Google Pay', c: '#1a73e8', i: 'G' },
    { n: 'PhonePe', c: '#5f259f', i: 'पे' },
    { n: 'Paytm', c: '#00b9f1', i: 'P' },
    { n: 'BHIM', c: '#e8710a', i: 'B' }
  ];

  function upiLink() {
    var t = tot(), U = window.ACCEL_UPI;
    return 'upi://pay?pa=' + U.pa + '&pn=' + encodeURIComponent(U.pn) + '&am=' + (t.m + t.s).toFixed(2) +
      '&cu=INR&tn=' + encodeURIComponent('Accel Biz plan ' + S.a.id) + '&tr=ACC' + Date.now();
  }
  function openUpi() {
    var a = document.createElement('a');
    a.href = upiLink();
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); }, 500);
  }

  var STYLE_ID = 'accel-pay-style';
  function addStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style'); s.id = STYLE_ID;
    s.textContent =
      '@keyframes accelSpin{to{transform:rotate(360deg)}}' +
      '@keyframes accelPop{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}' +
      '.pay-h{display:flex;align-items:center;gap:8px;font-size:12px;color:#5f6368;margin-bottom:10px}' +
      '.pay-card{border:1px solid #e6e6e6;border-radius:14px;padding:12px;margin-bottom:12px;background:#fafafa}' +
      '.pay-amt{font-size:30px;font-weight:800;letter-spacing:-.5px;margin:2px 0}' +
      '.pay-merch{display:flex;align-items:center;gap:10px}' +
      '.pay-logo{width:38px;height:38px;border-radius:50%;background:var(--red,#c40000);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center}' +
      '.pay-ver{color:#1e8e3e;font-size:11.5px;font-weight:600}' +
      '.pay-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0 10px}' +
      '.pay-app{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px 2px;border-radius:12px;cursor:pointer;font-size:11px;text-align:center}' +
      '.pay-app:hover{background:#f1f3f4}' +
      '.pay-ic{width:46px;height:46px;border-radius:50%;color:#fff;font-weight:800;font-size:17px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px #0003}' +
      '.pay-spin{width:34px;height:34px;border:4px solid #e0e0e0;border-top-color:#1a73e8;border-radius:50%;animation:accelSpin .9s linear infinite;margin:0 auto}' +
      '.pay-tick{width:64px;height:64px;border-radius:50%;background:#1e8e3e;color:#fff;font-size:34px;display:flex;align-items:center;justify-content:center;margin:0 auto 10px;animation:accelPop .45s ease-out}' +
      '.pay-upi{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px dashed #bbb;border-radius:10px;padding:8px 10px;font-size:13px;background:#fff}' +
      '.pay-have{display:block;margin:14px auto 0;background:none;border:0;color:#5f6368;font-size:12.5px;text-decoration:underline;cursor:pointer;padding:6px}' +
      '.pay-qr{display:grid;grid-template-columns:repeat(21,1fr);width:132px;height:132px;margin:8px auto;border:6px solid #fff;outline:1px solid #ddd;background:#fff}' +
      '.pay-qr i{display:block;background:#111}.pay-qr i.w{background:#fff}';
    document.head.appendChild(s);
  }

  function wantSim() {
    if (window.ACCEL_PAY_SIM) return true;   /* the Android demo app: simulated until Razorpay test mode is wired */
    var mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    return !mobile && !/[?&]realpay=1/.test(location.search);
  }
  function amt() { var t = tot(); return R(t.m + t.s); }
  function show() { $('sheet').style.display = 'flex'; }
  function app() { return APPS[S.upApp] || APPS[0]; }

  /* a decorative QR-like pattern (demo only, not scannable) */
  function fakeQr() {
    var n = 21, h = '', seed = 7;
    function fin(r, c) {
      var b = function (r0, c0) { var dr = r - r0, dc = c - c0; if (dr < 0 || dc < 0 || dr > 6 || dc > 6) return null; return (dr == 0 || dr == 6 || dc == 0 || dc == 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)) ? 1 : 0; };
      var v = b(0, 0); if (v === null) v = b(0, 14); if (v === null) v = b(14, 0); return v;
    }
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      var f = fin(r, c), on;
      if (f !== null) on = f; else { seed = (seed * 9301 + 49297) % 233280; on = seed / 233280 > .52 ? 1 : 0; }
      h += '<i class="' + (on ? '' : 'w') + '"></i>';
    }
    return '<div class="pay-qr">' + h + '</div>';
  }

  /* Step 1 (computer only): secure checkout sheet + "Pay using" app chooser, like Razorpay / PhonePe PG */
  function simChoose() {
    addStyle();
    var h = '<div class="pay-h"><span>🔒</span><b>' + x('ckt') + '</b></div>' +
      '<div class="pay-card"><div class="pay-merch"><div class="pay-logo">A</div><div><div style="font-size:12px;color:#5f6368">' + x('ckp') + '</div>' +
      '<b>' + window.ACCEL_UPI.pn + '</b><div class="pay-ver">✔ ' + x('ckv') + ' · ' + window.ACCEL_UPI.pa + '</div></div></div>' +
      '<div class="pay-amt">' + amt() + '</div></div>' +
      '<b style="font-size:13px">' + x('ckw') + '</b><div class="pay-grid">';
    APPS.forEach(function (a, i) {
      h += '<div class="pay-app" onclick="simApp(' + i + ')"><span class="pay-ic" style="background:' + a.c + '">' + a.i + '</span>' + a.n + '</div>';
    });
    h += '</div><p class="m" style="font-size:11px;text-align:center">' + x('cwd') + '</p>' +
         '<button class="lnk" onclick="payBack()">' + x('cwx') + '</button>';
    $('sh').innerHTML = h; show();
  }

  /* Step 2: "switching to the UPI app" */
  function simOpening() {
    var a = app();
    $('sh').innerHTML = '<div style="text-align:center;padding:34px 0"><span class="pay-ic" style="background:' + a.c + ';margin:0 auto 14px">' + a.i + '</span>' +
      '<div class="pay-spin" style="border-top-color:' + a.c + '"></div><p class="m" style="margin-top:12px">' + x('cko', a.n) + '</p></div>';
    show();
  }

  /* Step 3: the hand-off / waiting screen. The PIN is entered in the UPI app, never here. */
  function handoff(isSim) {
    addStyle();
    var a = app(), U = window.ACCEL_UPI;
    var h = '<div style="text-align:center"><span class="pay-ic" style="background:' + a.c + ';margin:0 auto 8px">' + a.i + '</span>' +
      '<h2 style="margin:4px 0">' + x('cwt', a.n) + '</h2>' +
      '<p class="m">' + x('cwb', '<b>' + amt() + '</b>', U.pn, a.n) + '</p></div>' +
      '<div style="display:flex;align-items:center;justify-content:center;gap:10px;margin:8px 0 12px"><div class="pay-spin" style="width:20px;height:20px;border-width:3px;margin:0;border-top-color:' + a.c + '"></div><span class="m">' + x('cww') + '</span></div>';
    if (isSim) h += '<p class="m" style="text-align:center;font-size:12px;margin:4px 0">' + x('cwq') + '</p>' + fakeQr();
    h += '<div class="pay-upi"><span>' + x('cwu') + ' <b>' + U.pa + '</b></span><span class="chip" id="upcp" onclick="payCopy()">' + x('cwc') + '</span></div>' +
      '<div class="chips" style="justify-content:center;margin-top:10px"><span class="chip" onclick="payRetry()">' + x('cwr', a.n) + '</span>' +
      '<span class="chip" onclick="payChange()">' + x('cwa') + '</span></div>' +
      (isSim ? '<p class="m" style="font-size:11px;text-align:center">' + x('cwd') + '</p>' : '') +
      '<button class="pay-have" onclick="payConfirm()">' + x('cwy') + '</button>';
    $('sh').innerHTML = h; show();
  }

  /* Step 4: verifying, then success */
  function verifying() {
    addStyle();
    $('sh').innerHTML = '<div style="text-align:center;padding:40px 0"><div class="pay-spin"></div><p class="m" style="margin-top:14px">' + x('cwv') + '</p></div>';
    show();
  }
  function success(via) {
    addStyle();
    $('sh').innerHTML = '<div style="text-align:center;padding:28px 0"><div class="pay-tick">✓</div><h2>' + x('cws') + '</h2>' +
      '<p class="m">' + amt() + ' · ' + window.ACCEL_UPI.pn + '</p></div>';
    setTimeout(function () {
      $('sheet').style.display = 'none';
      try { logEvent('payment_confirmed', { via: via }); } catch (e) {}
      payDone();
    }, 1300);
  }

  /* the step after success: what the old simulated button did after its delay */
  function payDone() {
    S.paid = 1; S.done = Math.floor((Date.now() - S.t0) / 1000); S.rec.paid = 1; S.rec.secs = S.done; S.rec.golive = days() + S.slot;
    clearInterval(timer); upd(); S.scr = 'track'; render();
  }

  window.simApp = function (i) {
    tap(); S.upApp = i;
    simOpening();
    setTimeout(function () { handoff(true); }, 1000);
  };

  window.pay = function () {
    tap();
    try { logEvent('payment_started', { amount: tot().m + tot().s }); } catch (e) {}
    if (wantSim()) { simChoose(); return; }
    S.upApp = S.upApp || 0;
    openUpi();
    setTimeout(function () { handoff(false); }, 400);
  };

  window.payRetry = function () { tap(); if (wantSim()) { simOpening(); setTimeout(function () { handoff(true); }, 800); } else openUpi(); };
  window.payChange = function () { tap(); if (wantSim()) simChoose(); else { openUpi(); } };

  window.payCopy = function () {
    var done = function () { var b = $('upcp'); if (b) b.textContent = x('cwk'); };
    try { navigator.clipboard.writeText(window.ACCEL_UPI.pa).then(done, done); } catch (e) { done(); }
  };

  window.payBack = function () { $('sheet').style.display = 'none'; };

  window.payConfirm = function () {
    tap();
    verifying();
    setTimeout(function () { success(wantSim() ? 'simulated' : 'self_confirmed'); }, 1500);
  };
})();
