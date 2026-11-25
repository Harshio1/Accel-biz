/* Accel Biz: the Pilot metrics view, redesigned (clean and minimal). Replaces showM() from
   index.html with the same numbers, the same formulas and the same deck baselines and targets;
   only the presentation changed. Reads the app's M (per-applicant run record). Styles: css/demo.css. */
(function () {
  'use strict';
  var mmss = function (s) { return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

  window.showM = function () {
    var L = Object.values(M).filter(function (r) { return r.started; }), n = L.length;
    var o = L.filter(function (r) { return r.paid; });
    var hard = function (r) { return r.ho.filter(function (k) { return k != 'staff16'; }).length; };
    var h = L.filter(function (r) { return hard(r); });
    var ver = L.filter(function (r) { return r.ver; }).length;
    var avg = function (a) { return a.length ? Math.round(a.reduce(function (s, v) { return s + v; }, 0) / a.length * 10) / 10 : null; };
    var selfServed = o.filter(function (r) { return !hard(r); }).length;
    var cost = o.length ? Math.round((selfServed * 1100 + (o.length - selfServed) * 4000) / o.length) : null;
    var conv = n ? Math.round(o.length / n * 1000) / 10 : null;
    var secs = o.map(function (r) { return r.secs; }).sort(function (a, b) { return a - b; });
    var med = secs.length ? secs[Math.floor(secs.length / 2)] : null;
    var mean = secs.length ? Math.round(secs.reduce(function (s, y) { return s + y; }, 0) / secs.length) : null;
    var calls = n ? Math.round(h.reduce(function (s, r) { return s + r.ho.length; }, 0) / n * 10) / 10 : null;
    var golive = avg(o.map(function (r) { return r.golive; }));
    var refs = L.reduce(function (s, r) { return s + r.ref; }, 0);
    var nm = { ask: 'Owner asked', fail: 'Failed twice', gst: 'GST-only, no GST', stall: 'Stalled', staff16: '16+ staff (soft)' };

    /* one tile: the measure, this demo's value, and the deck's "today" and target */
    function tile(label, val, unit, today, target, good) {
      var cls = val == null ? '' : good ? ' good' : '';
      return '<div class="mt' + cls + '"><div class="mt-l">' + label + '</div>' +
        '<div class="mt-v">' + (val == null ? '–' : val) + (val != null && unit ? '<small>' + unit + '</small>' : '') + '</div>' +
        '<div class="mt-c"><span>Today <b>' + today + '</b></span><span>Target <b>' + target + '</b></span></div></div>';
    }
    /* the funnel: started → verified → ordered, bars sized against started */
    function bar(label, v, cls) {
      var w = n ? Math.max(v ? 4 : 0, Math.round(v / n * 100)) : 0;
      return '<div class="fn-r"><span class="fn-l">' + label + '</span><div class="fn-t"><i class="' + (cls || '') + '" style="width:' + w + '%"></i></div><b>' + v + '</b></div>';
    }
    function outcome(r) {
      return r.paid ? '<span class="mst ok">Ordered</span>' : hard(r) ? '<span class="mst ag">With agent</span>' : '<span class="mst no">Not finished</span>';
    }

    var rows = L.map(function (r) {
      return '<tr><td><span class="mid">' + r.id + '</span>' + esc(r.name) + '</td><td>' + outcome(r) + '</td>' +
        '<td class="num">' + (r.paid ? mmss(r.secs) : '–') + '</td><td class="num">' + r.taps + '</td>' +
        '<td>' + (r.ho.map(function (k) { return nm[k]; }).join(', ') || '–') + '</td>' +
        '<td>' + (r.ai == 1 ? 'AI' : r.ai == 2 ? 'Offline' : '–') + '</td></tr>';
    }).join('');

    var box = $('mxb');
    box.className = 'mxv';
    box.innerHTML =
      '<div class="mv-h"><div><h2>Pilot metrics</h2><p>Live from ' + n + ' journey' + (n == 1 ? '' : 's') + ' in this browser · baselines and targets from the deck</p></div>' +
        '<button class="mv-x" onclick="$(\'mx\').style.display=\'none\'" title="Close">✕</button></div>' +
      (n ? '' : '<div class="mv-empty">Run an applicant on the phone to see the numbers fill in.</div>') +
      '<div class="mv-tiles">' +
        tile('Conversion', conv, '%', '11.1%', '15.7%', conv != null && conv >= 15.7) +
        tile('Time to order', med == null ? null : mmss(med), 'median', '3–5 days to a quote', '~10 min', med != null && med <= 600) +
        tile('Follow-up calls', calls, 'per journey', '3.1', '≤ 1', calls != null && calls <= 1) +
        tile('Cost per customer', cost == null ? null : R(cost), '', '₹4,000–11,100', '→ ₹1,100', cost != null && cost <= 2000) +
      '</div>' +
      '<div class="mv-two">' +
        '<div class="mv-card"><h3>Funnel</h3>' + bar('Started', n) + bar('Verified', ver) + bar('Ordered', o.length, 'ok') + bar('Handed to a person', h.length, 'ag') + '</div>' +
        '<div class="mv-card"><h3>Also measured</h3>' +
          '<div class="mv-kv"><span>Average time to order</span><b>' + (mean == null ? '–' : mmss(mean)) + '</b></div>' +
          '<div class="mv-kv"><span>Order to go live</span><b>' + (golive == null ? '–' : golive + ' days') + '</b><em>target 7 or fewer</em></div>' +
          '<div class="mv-kv"><span>Referral links shared</span><b>' + refs + '</b></div>' +
        '</div>' +
      '</div>' +
      (n ? '<div class="mv-card"><h3>Journeys</h3><table class="mv-t"><tr><th>Applicant</th><th>Outcome</th><th class="num">Time</th><th class="num">Taps</th><th>Person stepped in</th><th>Advisor</th></tr>' + rows + '</table></div>' : '') +
      '<p class="mv-note">Latest run per applicant. The 12 applicants are scripted samples, so this shows how the dashboard works, not a forecast. ' +
        'Cost per customer is an assumption from the deck’s channel costs: ₹1,100 when the app finishes the order (referral), ₹4,000 when a person steps in (field sales). A hand-off counts as one follow-up call.</p>';
    $('mx').style.display = 'flex';
  };

  /* the Consent log shares the pop-up: drop the metrics styling when it opens */
  var orig = window.showConsents;
  if (orig) window.showConsents = function () { $('mxb').className = ''; return orig.apply(this, arguments); };
})();
