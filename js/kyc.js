/* Accel Biz: document reading pipeline (Task 3).
   One pipeline for every KYC document, whether it is a sample image in docs/ or a file the
   owner uploads:
     1. draw it on a canvas, convert to grey, upscale small images, stretch the contrast
     2. measure sharpness from the pixels (variance of the Laplacian, see sharpness())
     3. estimate the tilt from the text lines and straighten it (see skew())
     4. run OCR with Tesseract.js, served from vendor/tesseract/ (no CDN, no internet needed)
     5. if the read is poor, try a few degrees either way and keep the best read
     6. identify the document by its content and pull out its fields
   read(src, slot) returns {docType, fields, ocrConfidence, sharpness, rotation, ...}.
   Nothing here is sent anywhere: the image never leaves the browser. */
(function () {
  'use strict';

  /* ---------- settings ---------- */
  var ROOT = window.KYC_ROOT || '';            /* tests/ pages set this to '../' */
  var VENDOR = ROOT + 'vendor/tesseract/';
  /* Sharpness threshold. Measured on the 47 specimen images (see README, "Document reading"):
     the blurry K04 GST certificate scores far below every other image. */
  var BLUR_MIN = 1000;
  var TILT_WARN = 2;                          /* degrees: a bigger correction gives a warning */
  var SHARP_W = 760;                          /* sharpness is measured at this width, so
                                                 big phone photos and small scans compare fairly */
  var OCR_MIN_W = 1600, OCR_MAX_W = 2400;     /* OCR works best on text about 30 px high */

  /* ---------- Tesseract worker (one per page, created on first use) ---------- */
  var workerP = null;
  function abs(p) { return new URL(p, document.baseURI).href; }
  function loadScript(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { no(new Error('could not load ' + src)); };
      document.head.appendChild(s);
    });
  }
  /* A step that never answers would leave "Reading documents…" on screen for ever, so every
     slow step has a time limit; on timeout the document shows as "could not be read". */
  function within(p, ms, what) {
    return Promise.race([p, new Promise(function (_, no) {
      setTimeout(function () { no(new Error(what + ' took too long')); }, ms);
    })]);
  }

  /* Inside the Android app (Capacitor), requests made by a Web Worker are not served by the
     app's built-in file server, so the OCR worker cannot fetch its own files and waits for ever.
     There, the page fetches the worker script, the OCR core and the language data itself
     (page requests are served), builds the worker from one in-memory script (core first, so
     the worker finds it already loaded) and hands the language data over directly.
     ?ocrinline=1 turns this on in a browser, to test it. */
  var INLINE = (!!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) &&
                location.hostname === 'localhost') ||          /* only when the app serves its own copy */
               /[?&]ocrinline=1\b/.test(location.search);
  function hasSimd() {   /* the small SIMD test module from wasm-feature-detect; ?nosimd=1 forces the plain core */
    if (/[?&]nosimd=1\b/.test(location.search)) return false;
    try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); }
    catch (e) { return false; }
  }
  async function fetchOk(url) {
    var r = await fetch(url);
    if (!r.ok) throw new Error('could not load ' + url + ' (' + r.status + ')');
    return r;
  }
  function base64(buf) {
    var bytes = new Uint8Array(buf), out = '', step = 0x8000;
    for (var i = 0; i < bytes.length; i += step) out += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    return btoa(out);
  }
  async function inlineOptions() {
    var core = VENDOR + (hasSimd() ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js');
    var parts = await Promise.all([
      fetchOk(core).then(function (r) { return r.text(); }),
      fetchOk(VENDOR + 'worker.min.js').then(function (r) { return r.text(); }),
      fetchOk(VENDOR + 'eng.traineddata.gz').then(function (r) { return r.arrayBuffer(); })
    ]);
    /* the worker asks for <langPath>/eng.traineddata.gz as usual; this answers it from memory */
    var shim = '(function(){var b64="' + base64(parts[2]) + '",bin=null,nf=self.fetch.bind(self);' +
      'self.fetch=function(u,o){if(String(u).indexOf("eng.traineddata")!==-1){if(!bin){var s=atob(b64);bin=new Uint8Array(s.length);' +
      'for(var i=0;i<s.length;i++)bin[i]=s.charCodeAt(i);}return Promise.resolve(new Response(bin.slice(0)));}return nf(u,o);};})();';
    var blob = new Blob([parts[0], '\n;\n', shim, '\n;\n', parts[1]], { type: 'application/javascript' });
    return { workerPath: URL.createObjectURL(blob), workerBlobURL: false, langPath: abs(VENDOR), gzip: true, cacheMethod: 'none' };
  }

  function getWorker() {
    if (!workerP) workerP = within((async function () {
      if (!window.Tesseract) await loadScript(VENDOR + 'tesseract.min.js');
      var w;
      if (INLINE) {
        w = await Tesseract.createWorker('eng', 1, await inlineOptions());
      } else {
        w = await Tesseract.createWorker('eng', 1, {
          workerPath: abs(VENDOR + 'worker.min.js'),
          corePath: abs(VENDOR),
          langPath: abs(VENDOR),
          gzip: true,
          cacheMethod: 'none'
        });
      }
      /* PSM 6 = read the page as one block of text, so a label and its value stay on one line */
      await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
      return w;
    })(), 90000, 'Starting the document reader');
    workerP.catch(function (e) { console.warn('OCR worker:', e && e.message); workerP = null; });
    return workerP;
  }

  /* ---------- image loading ---------- */
  function loadImage(src) {
    return new Promise(function (ok) {
      var url = typeof src === 'string' ? src : URL.createObjectURL(src);
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { ok(null); };
      im.src = url;
    });
  }

  /* ---------- pixels ---------- */
  function greyOf(img, w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (var i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
    return g;
  }
  /* contrast stretch: the darkest 0.5% go to black, the brightest 1% to white */
  function stretch(g) {
    var hist = new Uint32Array(256), n = g.length, i;
    for (i = 0; i < n; i++) hist[g[i] | 0]++;
    var lo = 0, hi = 255, acc = 0;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * 0.005) { lo = i; break; } }
    acc = 0;
    for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * 0.01) { hi = i; break; } }
    if (hi - lo < 10) return g;
    var k = 255 / (hi - lo);
    for (i = 0; i < n; i++) { var v = (g[i] - lo) * k; g[i] = v < 0 ? 0 : v > 255 ? 255 : v; }
    return g;
  }
  function toCanvas(g, w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d'), id = x.createImageData(w, h), d = id.data;
    for (var i = 0, j = 0; i < g.length; i++, j += 4) { d[j] = d[j + 1] = d[j + 2] = g[i]; d[j + 3] = 255; }
    x.putImageData(id, 0, 0);
    return c;
  }
  function rotated(src, deg) {
    if (!deg) return src;
    var r = deg * Math.PI / 180, w = src.width, h = src.height;
    var cw = Math.ceil(Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r)));
    var ch = Math.ceil(Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r)));
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch);
    x.translate(cw / 2, ch / 2); x.rotate(r); x.drawImage(src, -w / 2, -h / 2);
    return c;
  }

  /* Sharpness = variance of the Laplacian (the standard focus measure), on a grey copy scaled
     to SHARP_W wide. A page is mostly blank paper, which would drag a whole-page average down,
     so we split the page into 32 px tiles, keep the tiles that have something on them, and
     report the mean Laplacian variance of the top 10% of those tiles. */
  function sharpness(img) {
    var w = SHARP_W, h = Math.max(32, Math.round(img.naturalHeight * SHARP_W / img.naturalWidth));
    var g = stretch(greyOf(img, w, h)), T = 32, vals = [], all = 0, alln = 0;
    for (var ty = 1; ty + T < h - 1; ty += T) for (var tx = 1; tx + T < w - 1; tx += T) {
      var s = 0, s2 = 0, n = 0;
      for (var y = ty; y < ty + T; y++) for (var x = tx; x < tx + T; x++) {
        var i = y * w + x, L = g[i - w] + g[i + w] + g[i - 1] + g[i + 1] - 4 * g[i];
        s += L; s2 += L * L; n++;
      }
      var v = s2 / n - (s / n) * (s / n);
      all += s2; alln += n;
      if (v > 1) vals.push(v);
    }
    vals.sort(function (a, b) { return b - a; });
    var top = vals.slice(0, Math.max(1, Math.ceil(vals.length * 0.1)));
    var score = top.reduce(function (a, b) { return a + b; }, 0) / top.length;
    return { score: Math.round(score || 0), whole: Math.round(all / Math.max(1, alln)) };
  }

  /* Skew: find the angle at which the dark (text) pixels line up best into rows
     (projection profile). Pink watermarks are light, so they do not count as dark. */
  function skew(g, w, h) {
    var step = Math.max(1, Math.round(w / 600)), pts = [];
    for (var y = 0; y < h; y += step) for (var x = 0; x < w; x += step) if (g[y * w + x] < 110) pts.push(x / step, y / step);
    if (pts.length < 200) return 0;
    var H = Math.ceil(h / step) + Math.ceil(w / step) + 4;
    function score(deg) {
      var t = Math.tan(deg * Math.PI / 180), rows = new Float64Array(2 * H), s = 0;
      for (var i = 0; i < pts.length; i += 2) rows[Math.round(pts[i + 1] - pts[i] * t) + H]++;
      for (var j = 0; j < rows.length; j++) s += rows[j] * rows[j];
      return s;
    }
    var best = 0, bs = -1, a;
    for (a = -15; a <= 15; a += 0.5) { var s = score(a); if (s > bs) { bs = s; best = a; } }
    var c = best;
    for (a = c - 0.5; a <= c + 0.5; a += 0.1) { var s2 = score(a); if (s2 > bs) { bs = s2; best = a; } }
    return Math.round(best * 10) / 10;
  }

  /* ---------- reading the text ---------- */
  var GST_POS = 'DDLLLLLDDDDLAZA';   /* D digit, L letter, A either, Z the letter Z */
  var TO_D = { O: '0', D: '0', Q: '0', I: '1', L: '1', T: '1', J: '1', Z: '2', S: '5', B: '8', G: '6' };
  var TO_L = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '8': 'B', '6': 'G' };
  function fixGstin(s) {
    var o = '';
    for (var i = 0; i < 15; i++) {
      var c = s[i], p = GST_POS[i];
      if (p === 'D' && TO_D[c]) c = TO_D[c];
      else if (p === 'Z' && /[72]/.test(c)) c = 'Z';      /* the 14th character is always Z */
      else if ((p === 'L' || p === 'Z') && TO_L[c]) c = TO_L[c];
      o += c;
    }
    return o;
  }
  var CH = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function gstOk(s) {             /* same GSTIN format + checksum test as gok() in index.html */
    if (!/^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]Z[0-9A-Z]$/.test(s)) return false;
    var t = 0; for (var i = 0; i < 14; i++) { var v = CH.indexOf(s[i]) * (i % 2 ? 2 : 1); t += Math.floor(v / 36) + v % 36; }
    return CH[(36 - t % 36) % 36] === s[14];
  }
  function findGstin(text, conf) {
    var up = text.toUpperCase(), cands = [], labelled = [];
    up.split('\n').forEach(function (line) {
      var squashed = line.replace(/[^0-9A-Z]/g, '');
      for (var k = 0; k + 15 <= squashed.length; k++) {
        var s = squashed.substr(k, 15), fx = fixGstin(s);
        /* real GSTIN shape: state code, PAN (5 letters, 4 digits, 1 letter), entity no., Z, check char.
           Needs at least 5 digits as read, so words like "GST REGISTRATION" never qualify. */
        if ((s.match(/[0-9]/g) || []).length >= 5 && /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(fx))
          (/GSTIN/.test(line) ? labelled : cands).push(fx);
      }
    });
    cands = labelled.concat(cands);
    /* prefer a candidate with a valid checksum; then the app's own letter/digit fixes against the registry */
    /* the check character can be read as O or 0, I or 1: keep the one that makes the checksum valid */
    cands = cands.concat(cands.map(function (c) { var k = c[14], alt = { O: '0', '0': 'O', I: '1', '1': 'I', S: '5', '5': 'S', B: '8', '8': 'B' }[k]; return alt ? c.slice(0, 14) + alt : ''; }).filter(Boolean));
    var good = cands.filter(function (c) { return gstOk(c); })[0];
    if (good) return good;
    /* OCR sometimes adds one stray character (e.g. "27QHJIXK0658U1ZL"): on the GSTIN line, try
       dropping one character, and accept the result only if its checksum is valid */
    var lines = up.split('\n').filter(function (l) { return /GSTIN/.test(l); });
    for (var li = 0; li < lines.length; li++) {
      var t = lines[li].replace(/GSTIN/, '').replace(/[^0-9A-Z]/g, '');
      if (t.length !== 16) continue;
      for (var k = 0; k < 16; k++) { var f = fixGstin(t.slice(0, k) + t.slice(k + 1)); if (gstOk(f)) return f; }
    }
    if (typeof parseOCR === 'function') { var p = parseOCR(cands.join('\n'), conf); if (p.gstin) return p.gstin; }
    return cands[0] || '';
  }
  function after(lines, re) {           /* text after a label on the same line */
    for (var i = 0; i < lines.length; i++) { var m = lines[i].match(re); if (m && m[1] && m[1].trim().length > 1) return tidy(m[1]); }
    return '';
  }
  function below(lines, re) {           /* text on the line under a label (ID card layout) */
    for (var i = 0; i < lines.length - 1; i++) if (re.test(lines[i])) {
      for (var j = i + 1; j < Math.min(lines.length, i + 3); j++) if (tidy(lines[j]).length > 1) return tidy(lines[j]);
    }
    return '';
  }
  function tidy(s) {
    return s.replace(/^[^A-Za-z0-9(]+/, '').replace(/[^A-Za-z0-9).]+$/, '').replace(/\s{2,}/g, ' ').trim();
  }
  var MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  function parseDate(s) {
    if (!s) return null;
    s = s.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0');
    var m = s.match(/(20\d\d)\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(\d{1,2})/);
    if (m) return iso(+m[1], +m[2] - 1, +m[3]);
    m = s.match(/(\d{1,2})\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(20\d\d)/);
    if (m) return iso(+m[3], +m[2] - 1, +m[1]);
    m = s.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(20\d\d)/);
    if (m && MON[m[2].toLowerCase()] != null) return iso(+m[3], MON[m[2].toLowerCase()], +m[1]);
    m = s.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(20\d\d)/);
    if (m && MON[m[1].toLowerCase()] != null) return iso(+m[3], MON[m[1].toLowerCase()], +m[2]);
    return null;
  }
  function iso(y, mo, d) {
    if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;
    var t = new Date(Date.UTC(y, mo, d));
    return t.getUTCMonth() === mo ? t.toISOString().slice(0, 10) : null;
  }
  function maskId(s) { return s && s.length > 5 ? s.slice(0, 2) + new Array(s.length - 4).join('*') + s.slice(-3) : s; }

  function docTypeOf(t) {
    if (/UDYAM/i.test(t) && /(Registration|Enterprise|reg\.?\s*number)/i.test(t)) return 'udyam';
    if (/Signatory|Designation|Valid\s*till|ID\s*no/i.test(t)) return 'id';
    if (/Electricity|Bill\s*date|Consumer\s*no|Units\s*consumed/i.test(t)) return 'bill';
    if (/GST/i.test(t) && /(Registration|Legal\s*name|GSTIN)/i.test(t)) return 'gst';
    return '';
  }
  function fieldsOf(type, text, conf) {
    var lines = text.split('\n').filter(function (l) { return l.trim(); }), f = {};
    if (type === 'gst') {
      f.gstin = findGstin(text, conf);
      f.legal = after(lines, /Legal\s*name\s*[:\-|]?\s*(.+)/i);
      f.trade = after(lines, /Trade\s*name\s*[:\-|]?\s*(.+)/i);
    } else if (type === 'udyam') {
      var up = text.toUpperCase().replace(/[—–_ ]/g, '-');
      var m = up.match(/UDYAM-*([A-Z]{2})-*([0-9OIL]{2})-*([0-9OILSB]{7})(?![0-9])/);
      if (m) f.udyam = 'UDYAM-' + m[1] + '-' + m[2].replace(/O/g, '0').replace(/[IL]/g, '1') + '-' +
        m[3].replace(/O/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5').replace(/B/g, '8');
      f.labelSeen = /reg\.?\s*(number|no)/i.test(text);
      f.blank = !f.udyam && f.labelSeen;
      f.enterprise = after(lines, /Enterprise\s*name\s*[:\-|]?\s*(.+)/i);
    } else if (type === 'id') {
      f.name = below(lines, /(^|[^A-Za-z])Name\s*$/i) || after(lines, /(?:^|[^A-Za-z])Name\s*[:\-]\s*(.+)/i);
      f.business = below(lines, /For\s*business\s*$/i);
      var idm = text.toUpperCase().match(/\b([A-Z]{2,4}[- ]?ID[- ]?\d{4,})\b/) ||
                (below(lines, /ID\s*no\.?\s*$/i).toUpperCase().match(/([A-Z0-9-]{6,})/));
      var raw = idm ? idm[1].replace(/\s/g, '-') : '';
      f.idMasked = maskId(raw);       /* the full ID number is never kept */
      f.idFound = !!raw;
    } else if (type === 'bill') {
      var bl = after(lines, /Bill\s*date\s*[:\-|]?\s*(.+)/i) || below(lines, /Bill\s*date\s*$/i);
      f.billDate = parseDate(bl);
      if (!f.billDate) { var dd = (text.match(/20\d\d\s*-\s*\d\d\s*-\s*\d\d/g) || []); f.billDate = dd.length ? parseDate(dd[0]) : null; }
      f.billedTo = after(lines, /Billed\s*to\s*[:\-|]?\s*(.+)/i);
      if (f.billDate && typeof TODAY !== 'undefined') f.ageDays = Math.round((TODAY - new Date(f.billDate)) / 864e5);
    }
    return f;
  }
  var KEY_FIELD = { gst: 'gstin', udyam: 'udyam', id: 'name', bill: 'billDate' };
  function quality(r, slot) {      /* how good a read is: key fields found first, then confidence */
    var t = slot || r.docType, f = r.fields, n = 0;
    if (r.docType === t) n += 2;
    if (f[KEY_FIELD[t]]) n += 4;
    if (t === 'gst' && f.legal) n += 1;
    if (t === 'gst' && f.gstin && gstOk(f.gstin)) n += 1;
    if (t === 'udyam' && (f.enterprise || f.blank)) n += 1;
    if (t === 'id' && f.idFound) n += 1;
    return n * 100 + r.ocrConfidence;
  }

  async function ocrCanvas(cv, slot) {
    var w = await getWorker(), d = (await within(w.recognize(cv), 120000, 'Reading the document')).data;
    var text = d.text || '', type = docTypeOf(text);
    return { docType: type, fields: fieldsOf(type || slot, text, d.confidence), ocrConfidence: Math.round(d.confidence), text: text };
  }

  /* ---------- backup reader: Azure AI Document Intelligence, through our server ----------
     Used only when the phone could not find the key field on a sharp photo of the right document,
     or when the phone's reader failed to start. The server checks consent first and keeps nothing.
     Its text goes through the same field rules and the same checks as the phone's own reading. */
  var CLOUD_LABELS = /^(GSTIN|Legal\s*name|Trade\s*name|Enterprise\s*name|Udyam\s*reg\.?\s*(number|no\.?)|Bill\s*date|Billed\s*to)\s*[:\-|]?\s*$/i;
  function joinLabels(text) {      /* the cloud puts "Legal name" and its value on separate lines */
    var L = String(text || '').split('\n'), out = [];
    for (var i = 0; i < L.length; i++) {
      if (CLOUD_LABELS.test(L[i].trim()) && i + 1 < L.length) { out.push(L[i].trim().replace(/[:\-|]\s*$/, '') + ': ' + L[i + 1].trim()); i++; }
      else out.push(L[i]);
    }
    return out.join('\n');
  }
  function caseId() { try { return (typeof S !== 'undefined' && S && S.a && S.a.id) || ''; } catch (e) { return ''; } }   /* S is the app's state (index.html) */
  function cloudReady() { return !!(window.AccelSync && AccelSync.api && caseId()); }
  function jpegOf(img) {           /* re-encode: at most 2000 px wide, well under the 4 MB limit */
    var k = Math.min(1, 2000 / img.naturalWidth), cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    return new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', 0.9); });
  }
  async function cloudRead(img, slot) {
    var blob = await jpegOf(img), ac = new AbortController(), to = setTimeout(function () { ac.abort(); }, 35000);
    try {
      var r = await fetch(AccelSync.api + '/api/kyc/read?caseId=' + encodeURIComponent(caseId()) + '&slot=' + slot,
        { method: 'POST', body: blob, headers: { 'Content-Type': 'application/octet-stream' }, signal: ac.signal });
      if (!r.ok) return null;
      var j = await r.json(), text = joinLabels(j.text), type = docTypeOf(text);
      return { docType: type, fields: fieldsOf(type || slot, text, j.confidence), ocrConfidence: j.confidence, text: text, reader: 'cloud' };
    } catch (e) { return null; } finally { clearTimeout(to); }
  }

  /* ---------- the pipeline ---------- */
  async function readNow(src, slot) {
    var img = await loadImage(src);
    if (!img || !img.naturalWidth) return { missing: true, error: 'no image' };
    var sh = sharpness(img);
    var W = img.naturalWidth, scale = W < OCR_MIN_W ? Math.min(3, OCR_MIN_W / W) : W > OCR_MAX_W ? OCR_MAX_W / W : 1;
    var w = Math.round(W * scale), h = Math.round(img.naturalHeight * scale);
    var g = stretch(greyOf(img, w, h)), base = toCanvas(g, w, h);
    var tilt = skew(g, w, h);
    var best = null, tried = [], blurry = sh.score < BLUR_MIN;
    var angles = [tilt];
    var phoneError = null;
    try {
      for (var k = 0; k < angles.length; k++) {
        var r = await ocrCanvas(rotated(base, -angles[k]), slot);
        r.rotation = angles[k]; r.q = quality(r, slot); tried.push({ rotation: angles[k], q: r.q });
        if (!best || r.q > best.q) best = r;
        /* poor read: try a few degrees either way (once) */
        if (k === 0 && !blurry && (best.q < 600 || best.ocrConfidence < 70)) angles.push(tilt + 3, tilt - 3);
      }
    } catch (e) { phoneError = e; }
    /* backup: a sharp photo of the right document the phone could not read, or a phone reader
       that failed to start, goes to the cloud reader. A blurry photo is never sent: it must be retaken. */
    var weak = !best || (!best.fields[KEY_FIELD[slot || best.docType]] && !(slot === 'udyam' && best.fields.blank) && !(slot && best.docType && best.docType !== slot));
    if (weak && !blurry && cloudReady()) {
      var c = await cloudRead(img, slot);
      if (c && (!best || c.fields[KEY_FIELD[slot || c.docType]] || (slot === 'udyam' && c.fields.blank))) {
        c.rotation = 0; tried.push({ rotation: 'cloud', q: quality(c, slot) }); best = c;
      }
    }
    if (!best) throw phoneError || new Error('could not read');
    best.reader = best.reader || 'phone';
    best.sharpness = sh.score; best.sharpnessWhole = sh.whole;
    best.dbg = 'image ' + img.naturalWidth + 'x' + img.naturalHeight + ', OCR at ' + w + 'x' + h + ', tries ' + tried.length + ', read by ' + (best.reader === 'cloud' ? 'Azure Document Intelligence' : 'the phone');
    best.blurry = blurry;
    /* tilt warning comes from the measured tilt of the photo, not from the +-3 degree retries
       used to improve a poor read of a straight document */
    best.tilt = tilt;
    best.tilted = !blurry && Math.abs(tilt) > TILT_WARN;
    best.tried = tried;
    best.readable = !!best.fields[KEY_FIELD[slot || best.docType]] || (slot === 'udyam' && best.fields.blank);
    best.wrongType = !!(slot && best.docType && best.docType !== slot);
    best.slot = slot;
    delete best.q;
    return best;
  }

  /* cache: a sample URL or an uploaded File is read once per page */
  var cache = new Map();
  function read(src, slot, fresh) {    /* fresh = true: read again even if read before */
    if (!src) return Promise.resolve({ missing: true });
    var k2 = slot + '|' + (typeof src === 'string' ? src : '');
    if (typeof src === 'string' && cache.has(k2) && !fresh) return cache.get(k2);
    var p = readNow(src, slot).catch(function (e) {
      var msg = String(e && e.message || e);
      console.warn('KYC read failed (' + slot + '):', msg);
      return { error: msg, readable: false, failed: true };
    });
    if (typeof src === 'string') cache.set(k2, p);
    return p;
  }

  /* tolerant name match: every word on each side must match a word on the other side,
     allowing one wrong letter in words of 5+ letters (OCR slips), ignoring "Prop." etc. */
  var STOP = { prop: 1, the: 1, and: 1, m: 1, s: 1, ms: 1 };
  function words(s) { return String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w && !STOP[w]; }); }
  function lev(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 1; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }
  function wordOk(w, list) { return list.some(function (v) { return v === w || (w.length >= 5 && v.length >= 5 && lev(w, v) <= 1); }); }
  function sameName(a, b) {
    var A = words(a), B = words(b);
    if (!A.length || !B.length) return false;
    return A.every(function (w) { return wordOk(w, B); }) && B.every(function (w) { return wordOk(w, A); });
  }
  /* the person in a proprietorship's legal name: "Neha Kaur (Prop. Vindhya Tours)" -> "Neha Kaur" */
  function personIn(legal) { var m = String(legal || '').match(/^(.*?)\s*\(\s*Prop/i); return m ? m[1] : ''; }

  window.KYC = {
    read: read, gstOk: gstOk, forget: function () { cache.clear(); }, sameName: sameName, personIn: personIn, maskId: maskId, parseDate: parseDate,
    BLUR_MIN: BLUR_MIN, TILT_WARN: TILT_WARN, warm: getWorker,
    _internals: { sharpness: sharpness, skew: skew, docTypeOf: docTypeOf, fieldsOf: fieldsOf, loadImage: loadImage }
  };
})();
