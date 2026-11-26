/* Accel Biz: the KYC step of the app (Tasks 3 and 4).
   index.html calls these from checks(), scan() and fix(). Every result here comes from reading
   the document images with js/kyc.js. Nothing is decided by applicant id, and the values stored
   in data.js (certGstin, certLegal, bill, udyamBlank, hasUdyamDoc) are NOT used here: they are
   only the answer key for tests/kyc_test.html.
   Loaded before the main script; it uses the app's globals (S, D, x, esc, mask, render, tap, help)
   only when called. */
var KYC_DOCS = ['gst', 'udyam', 'id', 'bill'];

function kycHas(name) { return (window.DOC_FILES || []).indexOf(name) >= 0; }

/* The sample flow: the applicant's specimen images in docs/ are the "uploaded" files.
   A document with no file is missing (K05 has no Udyam image). */
function kycInit(a) {
  var src = {};
  KYC_DOCS.forEach(function (d) { src[d] = kycHas(a.id + '_' + d + '.jpg') ? 'docs/' + a.id + '_' + d + '.jpg' : null; });
  return src;
}
function kycRetake(d) { var n = 'retakes/' + S.a.id + '_' + d + '.jpg'; return kycHas(n) ? 'docs/' + n : null; }

/* Start reading the sample images as soon as the KYC screen opens, so the check is quick. */
function kycPrefetch() {
  if (S.pf) return; S.pf = 1;
  KYC.warm().catch(function () {});
  KYC_DOCS.forEach(function (d) { if (typeof S.src[d] === 'string') KYC.read(S.src[d], d); });
}

/* The owner picks their own file for one document (before the check runs). */
function kycUpload(d, file) {
  if (!file) return;
  tap(); S.src[d] = file; S.view[d] = URL.createObjectURL(file); delete S.res[d]; render();
}

/* The eight checks, in the same order as before:
   0 all present, 1 readable, 2 alignment, 3 GSTIN, 4 Udyam, 5 name, 6 address proof, 7 ID.
   Each row says which document it is about (doc), so the console can group them. */
function kycChecks() {
  var a = S.a, R = S.res, L = [];
  function add(s, doc, t, d) { L.push({ s: s, t: t, d: d, doc: doc }); }
  function got(d) { var r = R[d]; return r && !r.missing && !r.blurry && !r.failed && r.readable && !r.wrongType ? r : null; }
  function unread(d) {   /* in the Android app, also show why (helps fix a phone-only problem) */
    var r = R[d], why = '';
    if (window.ACCEL_APP && r) why = r.error ? ' [' + esc(String(r.error).slice(0, 140)) + ']'
      : ' [read ' + String(r.text || '').replace(/\s/g, '').length + ' letters, confidence ' + r.ocrConfidence +
        ', sharpness ' + r.sharpness + (r.dbg ? ', ' + esc(r.dbg) : '') + ']';
    return x('d' + d) + ': ' + x('k2n') + why;
  }
  var pn = function (s) { return esc(String(s).replace(/.*Prop\. |\)/gi, '')); };

  /* 0. every required document was provided */
  var miss = KYC_DOCS.filter(function (d) { return !S.src[d]; });
  if (miss.length) add('no', miss[0], x('k1'), miss[0] === 'udyam' ? x('k1m') : x('k1x', x('d' + miss[0])));
  else add('ok', '', x('k1'));

  /* 1. every image is sharp enough and could be read */
  var blur = KYC_DOCS.filter(function (d) { return R[d] && R[d].blurry; });
  var bad = KYC_DOCS.filter(function (d) { return S.src[d] && R[d] && !R[d].blurry && !got(d) && !(d === 'udyam' && R[d].fields && R[d].fields.blank); });
  if (blur.length) {
    var b = R[blur[0]];
    add('no', blur[0], x('k2'), blur[0] === 'gst' ? x('k2m', b.sharpness, KYC.BLUR_MIN) : x('k2s', x('d' + blur[0]), b.sharpness, KYC.BLUR_MIN));
  } else if (bad.length) {
    var u = R[bad[0]];
    add('no', bad[0], x('k2'), u.wrongType && K['d' + u.docType] ? x('kwt', x('d' + u.docType), x('d' + bad[0])) : unread(bad[0]));
  } else add('ok', '', x('k2'));

  /* 2. tilt: straightened automatically, shown as a warning (not a failure) */
  var tl = KYC_DOCS.filter(function (d) { return R[d] && R[d].tilted; });
  if (tl.length) add('wn', tl[0], x('k3'), x('k3m') + ' (' + x('d' + tl[0]) + ', ' + Math.abs(R[tl[0]].tilt != null ? R[tl[0]].tilt : R[tl[0]].rotation) + '°)');
  else add('ok', '', x('k3'));

  /* 3. GSTIN read from the certificate: in the registry, and Active */
  var G = got('gst'), reg = null;
  if (!G) add('no', 'gst', x('k4'), S.src.gst ? x('k4n') : x('k1x', x('dgst')));
  else {
    var g = G.fields.gstin, r = D.reg.g[g];
    if (!r) {
      var near = a.gstin && a.gstin.length === g.length && a.gstin.split('').filter(function (c, i) { return c !== g[i]; }).length <= 2;
      if (near) add('no', 'gst', x('k4'), x('k4m', mask(g)));
      else add('no', 'gst', x('k5'), x('k5n'));
    } else if (r[1] !== 'Active') { reg = r; add('no', 'gst', x('k5'), x('k5m', x('st' + r[1]))); }
    else { reg = r; add('ok', 'gst', x('k5ok'), mask(g)); }
  }

  /* 4. Udyam number read from the certificate: present, and in the Udyam registry */
  var U = R.udyam;
  if (!S.src.udyam) add('no', 'udyam', x('k6'), x('k6w'));
  else if (U && U.fields && U.fields.blank && !U.blurry) add('no', 'udyam', x('k6'), x('k6b'));
  else if (!got('udyam')) add('no', 'udyam', x('k6'), unread('udyam'));
  else if (!D.reg.u[U.fields.udyam]) add('no', 'udyam', x('k6'), x('k6n'));
  else add('ok', 'udyam', x('k6'), mask(U.fields.udyam));

  /* 5. legal name on the certificate against the registry (tolerant of small OCR slips) */
  var regName = reg ? reg[0] : a.legal;
  if (!G) add('no', 'gst', x('k7'), S.src.gst ? unread('gst') : x('k1x', x('dgst')));
  else if (!G.fields.legal) add('no', 'gst', x('k7'), unread('gst'));
  else if (KYC.sameName(G.fields.legal, regName)) add('ok', 'gst', x('k7'));
  else add('no', 'gst', x('k7'), x('k7m', pn(G.fields.legal), pn(regName)));

  /* 6. address proof: bill date read from the bill, under 90 days old against TODAY */
  var B = got('bill');
  if (!S.src.bill) add('no', 'bill', x('k8'), x('k1x', x('dbill')));
  else if (!B || B.fields.ageDays == null) add('no', 'bill', x('k8'), unread('bill'));
  else if (B.fields.ageDays > 90) add('no', 'bill', x('k8'), x('k8m', B.fields.ageDays));
  else add('ok', 'bill', x('k8'), x('k8b', B.fields.ageDays));

  /* 7. ID: the name read from the ID against the registered person.
     Proprietorship: the person named in the registry's legal name ("Neha Kaur (Prop. ...)").
     LLP or company (no person in the registry): the ID must be issued for the registered
     business, and the name must match the signatory on the lead (the contact person). */
  var I = got('id');
  if (!S.src.id) add('no', 'id', x('k9'), x('k1x', x('did')));
  else if (!I) add('no', 'id', x('k9'), unread('id'));
  else {
    var nm = I.fields.name, person = KYC.personIn(regName), ok;
    if (person) ok = KYC.sameName(nm, person);
    else ok = KYC.sameName(nm, a.contact) && (!I.fields.business || KYC.sameName(I.fields.business, regName));
    if (ok) add('ok', 'id', x('k9'), esc(nm) + (I.fields.idMasked ? ' · ID ' + esc(I.fields.idMasked) : ''));
    else add('no', 'id', x('k9'), x('k9m', esc(nm), esc(person || a.contact)));
  }
  return L;
}

/* Read every document (only the ones not read yet), then show the checks one by one.
   Resolves once the results are known, before the animation ends. */
async function kycScan() {
  tap();
  var s0 = S, tok = S.scanId = (S.scanId || 0) + 1; S.reading = 1; S.rdn = 0; S.run = 0; render();
  for (var i = 0; i < KYC_DOCS.length; i++) {
    var d = KYC_DOCS[i];
    if (!S.res[d] || S.resOf[d] !== S.src[d]) {
      var r = S.src[d] ? await KYC.read(S.src[d], d, S.again === d) : { missing: true };
      if (S !== s0 || S.scanId !== tok) return false;   /* another applicant, or consent withdrawn */
      S.res[d] = r; S.resOf[d] = S.src[d];
    }
    S.rdn = i + 1; render();
  }
  S.again = null; S.reading = 0; S.run = 1; render();
  var n = checks().length, failed = checks().some(function (c) { return c.s === 'no'; });
  if (failed) S.fails++;
  var iv = setInterval(function () {
    if (S !== s0 || S.scanId !== tok) return clearInterval(iv);
    S.run++; render();
    if (S.run >= n) { clearInterval(iv); if (failed && S.fails >= 2) setTimeout(function () { if (S === s0 && S.scanId === tok) help('fail'); }, 400); }
  }, 450);
  return true;
}

/* The document a fix is about: the first failing check that names a document. */
function kycFailDoc() { var c = checks().filter(function (y) { return y.s === 'no' && y.doc; })[0]; return c ? c.doc : 'gst'; }

/* Re-upload: reads the new file for real and runs the checks again.
   how = a File chosen by the owner, 'retake' (synthetic retake sample) or 'same' (send the same sample again). */
function kycFix(how) {
  var d = kycFailDoc(), src = how;
  if (how === 'retake') src = kycRetake(d);
  else if (how === 'same') { src = S.src[d]; S.again = d; }
  if (!src) return;
  if (typeof src !== 'string') S.view[d] = URL.createObjectURL(src); else delete S.view[d];
  S.src[d] = src; delete S.res[d];
  return scan();
}

/* Footer when a check failed: upload a new file, the demo retake (sample flow only), or a person. */
function kycFixFoot() {
  var d = kycFailDoc(), rt = kycRetake(d), same = typeof S.src[d] === 'string' && !/retakes\//.test(S.src[d]);
  return '<label class="btn" style="display:block;text-align:center">' + x('fixb') + ' (' + x('d' + d) + ')' +
    '<input type="file" accept="image/*" hidden onchange="fix(this.files[0])"></label>' +
    (rt ? '<button class="btn o" style="margin-top:6px" onclick="fix(\'retake\')">' + x('rtk') + '</button>'
        : same ? '<button class="lnk" onclick="fix(\'same\')">' + x('rsd') + '</button>' : '') +
    '<button class="lnk" onclick="help(\'ask\')">' + x('talk') + '</button>';
}

/* Document tiles. Before the check, tapping a tile uploads your own photo of that document. */
function kycTiles() {
  return '<div class="docs">' + KYC_DOCS.map(function (d) {
    var src = S.view[d] || S.src[d], own = S.src[d] && typeof S.src[d] !== 'string', pick = !S.run && !S.reading;
    var inner = src ? '<img src="' + esc(src) + '" alt="">' + x('d' + d) + (own ? x('yours') : '') + (pick ? ' 📷' : '')
                    : (d === 'udyam' ? x('dm') : x('k1x', x('d' + d))) + (pick ? ' 📷' : '');
    var cls = 'doc' + (src ? '' : ' x');
    return pick ? '<label class="' + cls + '" style="cursor:pointer">' + inner + '<input type="file" accept="image/*" hidden onchange="kycUpload(\'' + d + '\',this.files[0])"></label>'
                : '<div class="' + cls + '">' + inner + '</div>';
  }).join('') + '</div>' + (!S.run && !S.reading ? '<p class="m" style="margin:6px 0 0">' + x('uph') + '</p>' : '');
}
