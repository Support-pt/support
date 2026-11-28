/* Shared helpers for the therapist app (index.html) and the patient page (patient.html). */
(function () {
  'use strict';

  const CFG = window.SUPPORT_CONFIG || {};

  const JOINT_ORDER = ['neck', 'shoulder', 'elbow', 'wrist', 'lowback', 'pelvis', 'knee', 'ankle'];

  // Brand-tinted colours per joint (used for placeholders and small accents).
  const JOINT_COLORS = {
    neck: ['#2E86A0', '#34AECB'],
    shoulder: ['#3E9B4F', '#5BB36B'],
    elbow: ['#26789A', '#4DB8C9'],
    wrist: ['#3A8F5C', '#6CC07A'],
    lowback: ['#2E86A0', '#5BB36B'],
    pelvis: ['#317F6B', '#5BB36B'],
    knee: ['#1F6F86', '#34AECB'],
    ankle: ['#3E9B4F', '#34AECB']
  };

  const SIDES = {
    right: 'الجهة اليمنى',
    left: 'الجهة اليسرى',
    both: 'الجهتين',
    affected: 'الجهة المصابة',
    na: ''
  };
  const SIDE_OPTIONS = [
    ['right', 'يمين'],
    ['left', 'يسار'],
    ['both', 'الجهتين'],
    ['affected', 'المصابة'],
    ['na', 'لا ينطبق']
  ];

  /* ---------- Body figure geometry (shared by the chart and placeholders) ---------- */
  // Right half of an anatomical silhouette (viewer's right), from the top of the head down to
  // the crotch. Each entry is one cubic segment: [c1x, c1y, c2x, c2y, x, y]. The left half is mirrored.
  const HALF_START = [240, 20];
  const HALF = [
    [257, 20, 268, 33, 268, 54],     // skull
    [268, 66, 265, 76, 259, 84],     // jaw
    [255, 89, 253, 93, 253, 99],     // neck
    [253, 104, 256, 107, 262, 109],
    [276, 113, 292, 114, 302, 120],  // trapezius → shoulder
    [316, 127, 322, 142, 323, 158],  // deltoid
    [325, 176, 327, 192, 329, 206],  // upper arm (outer)
    [332, 228, 337, 252, 340, 276],  // forearm (outer)
    [341, 286, 342, 293, 344, 299],  // wrist
    [352, 308, 356, 324, 352, 340],  // hand (outer)
    [348, 350, 337, 351, 334, 341],  // fingertips
    [332, 330, 330, 318, 328, 308],  // hand (inner)
    [323, 292, 318, 272, 313, 252],  // forearm (inner)
    [308, 232, 304, 216, 302, 202],  // elbow (inner)
    [299, 186, 296, 172, 293, 160],  // upper arm (inner) → armpit
    [289, 172, 287, 188, 285, 204],  // chest side
    [282, 224, 278, 240, 279, 258],  // waist
    [280, 276, 289, 292, 291, 312],  // hip
    [294, 340, 292, 376, 286, 408],  // thigh (outer)
    [283, 422, 283, 432, 284, 444],  // knee (outer)
    [289, 466, 290, 486, 286, 506],  // calf
    [284, 516, 281, 524, 281, 532],  // ankle (outer)
    [284, 541, 294, 548, 298, 555],  // foot
    [300, 563, 276, 566, 267, 561],  // sole
    [262, 556, 263, 544, 264, 534],  // ankle (inner)
    [262, 512, 257, 488, 259, 462],  // calf (inner)
    [261, 446, 262, 436, 260, 424],  // knee (inner)
    [257, 398, 252, 360, 246, 334],  // thigh (inner)
    [244, 324, 242, 320, 240, 318]   // crotch
  ];
  function silhouettePath() {
    const m = x => 480 - x;
    let d = 'M' + HALF_START.join(',');
    HALF.forEach(c => { d += 'C' + c.join(','); });
    const pts = [HALF_START].concat(HALF.map(c => [c[4], c[5]]));
    for (let i = HALF.length - 1; i >= 0; i--) {
      const c = HALF[i], p = pts[i];
      d += 'C' + [m(c[2]), c[3], m(c[0]), c[1], m(p[0]), p[1]].join(',');
    }
    return d + 'Z';
  }
  // Muscle / landmark lines, drawn lightly over the silhouette.
  function mirrorD(d) {
    return d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x, y) => (480 - Number(x)) + ',' + y);
  }
  const FRONT_RIGHT = [
    'M244,112 C256,118 276,116 292,122',          // clavicle
    'M246,146 C262,140 282,142 290,158 C286,176 268,184 248,178', // pectoral
    'M262,196 C264,222 266,246 264,270',           // oblique edge
    'M248,212 L262,212 M248,234 L263,234',         // abs
    'M266,296 C258,306 250,314 244,318',           // inguinal line
    'M276,342 C272,370 272,396 274,414',           // quadriceps
    'M266,424 C272,416 280,418 282,428 C282,440 274,446 268,440', // patella
    'M274,462 C270,482 270,498 272,514',           // tibia
    'M306,180 C309,196 310,206 310,214'            // biceps
  ];
  const BACK_RIGHT = [
    'M252,132 C266,140 276,150 278,166 C276,182 266,190 252,186', // scapula
    'M262,108 C272,124 280,140 286,152',           // trapezius
    'M256,202 C266,222 272,238 274,252',           // latissimus
    'M244,300 C258,292 276,294 288,306',           // glute (top)
    'M244,334 C258,340 276,340 288,330',           // gluteal fold
    'M272,440 C268,448 264,452 262,456 M272,440 C276,448 282,452 284,456', // knee crease
    'M270,470 C276,486 278,500 276,512',           // calf
    'M306,186 C309,198 310,206 310,214'            // triceps
  ];
  const FIGURE = {
    w: 480, h: 580,
    body: silhouettePath(),
    details: {
      front: FRONT_RIGHT.concat(FRONT_RIGHT.map(mirrorD)).concat(['M240,182 L240,262', 'M240,268 m-3,0 a3,3 0 1,0 6,0 a3,3 0 1,0 -6,0']),
      back: BACK_RIGHT.concat(BACK_RIGHT.map(mirrorD)).concat(['M240,300 L240,334'])
    },
    spine: { x: 240, y1: 104, y2: 296 },
    joints: {
      neck: { x: 240, y: 100, side: 'R', ly: 84 },
      shoulder: { x: 182, y: 130, side: 'L', ly: 126 },
      elbow: { x: 315, y: 208, side: 'R', ly: 204 },
      wrist: { x: 138, y: 298, side: 'L', ly: 296 },
      lowback: { x: 240, y: 262, side: 'R', ly: 258 },
      pelvis: { x: 213, y: 320, side: 'L', ly: 356 },
      knee: { x: 272, y: 432, side: 'R', ly: 432 },
      ankle: { x: 208, y: 530, side: 'L', ly: 528 }
    },
    labelX: { L: 124, R: 352 }
  };

  /* ---------- Text helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Arabic counted nouns: 1 / 2 / 3–10 / 11+
  function counted(n, one, two, few, many) {
    n = Number(n) || 0;
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return n + ' ' + few;
    return n + ' ' + many;
  }

  function perDayText(n) {
    n = Number(n) || 0;
    if (n === 1) return 'مرة باليوم';
    if (n === 2) return 'مرتين باليوم';
    if (n >= 3 && n <= 10) return n + ' مرات باليوم';
    return n + ' مرة باليوم';
  }

  /** Returns the list of detail phrases for an exercise's settings. */
  function detailParts(s) {
    const parts = [];
    parts.push(counted(s.sets, 'جولة وحدة', 'جولتين', 'جولات', 'جولة') + ' × ' +
      counted(s.reps, 'تكرار واحد', 'تكرارين', 'تكرارات', 'تكرار'));
    if (Number(s.hold) > 0) parts.push('ثبّت ' + counted(s.hold, 'ثانية', 'ثانيتين', 'ثواني', 'ثانية'));
    if (Number(s.rest) > 0) parts.push('راحة ' + counted(s.rest, 'ثانية', 'ثانيتين', 'ثواني', 'ثانية'));
    if (Number(s.perDay) > 0) parts.push(perDayText(s.perDay));
    if (SIDES[s.side]) parts.push(SIDES[s.side]);
    return parts;
  }

  function todayISO() {
    const d = new Date();
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  }

  function formatDate(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return Number(d) + '/' + Number(m) + '/' + y;
  }

  /* ---------- Exercise library ---------- */
  let libPromise = null;
  function loadLibrary() {
    if (libPromise) return libPromise;
    libPromise = fetch('data/exercises.json?t=' + Date.now(), { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(data => {
        const byId = {};
        data.exercises.forEach(e => { byId[e.id] = e; });
        return { joints: data.joints, exercises: data.exercises, byId };
      });
    return libPromise;
  }

  /* ---------- Placeholder images (drawn on canvas so Arabic shapes correctly) ---------- */
  const phCache = {};

  function drawFigure(ctx, joint, x, y, scale, colors) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fill(new Path2D(FIGURE.body));
    ctx.strokeStyle = 'rgba(31,111,134,0.25)';
    ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    FIGURE.details.front.forEach(d => ctx.stroke(new Path2D(d)));
    const j = FIGURE.joints[joint];
    if (j) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(j.x, j.y, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = colors[0];
      ctx.beginPath(); ctx.arc(j.x, j.y, 17, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke();
    }
    ctx.restore();
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = '';
    words.forEach(w => {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  /** PNG data-URL placeholder for an exercise (until the clinic photo is added). */
  function placeholder(ex) {
    if (phCache[ex.id]) return phCache[ex.id];
    const W = 800, H = 600;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const colors = JOINT_COLORS[ex.joint] || JOINT_COLORS.knee;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // soft decorative circles
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.arc(W * 0.12, H * 0.95, 260, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W * 0.95, H * 0.05, 180, 0, Math.PI * 2); ctx.fill();

    drawFigure(ctx, ex.joint, W - 330, 40, 0.9, colors);

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.font = '800 54px Tajawal, sans-serif';
    const lines = wrapLines(ctx, ex.name_ar, 430).slice(0, 3);
    let y = H / 2 - (lines.length - 1) * 34 - 20;
    lines.forEach(l => { ctx.fillText(l, W - 340, y); y += 68; });
    ctx.direction = 'ltr';
    ctx.textAlign = 'right';
    ctx.font = '500 30px Tajawal, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(ex.name_en, W - 340, y + 2);

    ctx.direction = 'rtl';
    ctx.font = '500 24px Tajawal, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('صورة توضيحية', W - 40, H - 34);

    phCache[ex.id] = c.toDataURL('image/png');
    return phCache[ex.id];
  }

  /* Resolve the real image if it exists, otherwise the placeholder. */
  const imgState = {}; // src -> 'ok' | 'fail' | Promise
  function imageExists(src) {
    if (!src) return Promise.resolve(false);
    if (imgState[src] === 'ok') return Promise.resolve(true);
    if (imgState[src] === 'fail') return Promise.resolve(false);
    if (imgState[src] instanceof Promise) return imgState[src];
    const p = new Promise(res => {
      const im = new Image();
      im.onload = () => { imgState[src] = 'ok'; res(true); };
      im.onerror = () => { imgState[src] = 'fail'; res(false); };
      im.src = src;
    });
    imgState[src] = p;
    return p;
  }
  function resolveImage(ex) {
    return imageExists(ex.image).then(ok => (ok ? ex.image : placeholder(ex)));
  }
  /** Fill every <img data-ex="id"> inside root with its real image or the placeholder. */
  function hydrateImages(root, byId) {
    root.querySelectorAll('img[data-ex]').forEach(img => {
      const ex = byId[img.dataset.ex];
      if (!ex) return;
      if (imgState[ex.image] !== 'ok') img.src = placeholder(ex);
      resolveImage(ex).then(src => { if (img.getAttribute('src') !== src) img.src = src; });
    });
  }

  /* ---------- Program <-> URL hash ---------- */
  const FIELDS = ['sets', 'reps', 'hold', 'rest', 'perDay'];
  const SIDE_CODES = ['right', 'left', 'both', 'affected', 'na'];

  /*
   * Link format.
   *  v2 (current): "_" + base64url(deflate-raw(UTF-8 JSON)) via fflate. About half the length of v1 for Arabic text.
   *  v1 (old links): lz-string compressToEncodedURIComponent. Still decoded so links already sent keep working.
   * Rows: [id, sets, reps, hold, rest, perDay, sideIdx, note?, c?]. "c" (own exercise text) is only added when the
   * exercise is NOT published in data/exercises.json; published exercises travel as their id only (short link).
   */
  function b64url(u8) {
    let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(str) {
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  function compactC(c) {
    const o = { j: c.j, a: c.a, s: Array.isArray(c.s) ? c.s.join('\n') : (c.s || '') };
    if (c.e) o.e = c.e;
    if (c.y) o.y = c.y;
    if (c.v) o.v = 1;
    return o;
  }
  function encodeProgram(p) {
    const compact = {
      n: p.name || '',
      x: p.items.map(it => {
        const row = [it.id].concat(FIELDS.map(f => Number(it[f]) || 0), [SIDE_CODES.indexOf(it.side)]);
        if (it.note || it.c) row.push(it.note || '');
        if (it.c) row.push(compactC(it.c));
        return row;
      })
    };
    if (p.date) compact.d = p.date;
    if (p.note) compact.g = p.note;
    const json = JSON.stringify(compact);
    if (window.fflate) {
      try { return '_' + b64url(fflate.deflateSync(fflate.strToU8(json), { level: 9 })); } catch (e) { console.warn(e); }
    }
    return LZString.compressToEncodedURIComponent(JSON.stringify(Object.assign({ v: 1 }, compact)));
  }

  function decodeProgram(str) {
    let json;
    if (str.charAt(0) === '_') json = fflate.strFromU8(fflate.inflateSync(unb64url(str.slice(1))));
    else json = LZString.decompressFromEncodedURIComponent(str);
    if (!json) throw new Error('bad link');
    const c = JSON.parse(json);
    return {
      name: c.n || '', date: c.d || '', note: c.g || '',
      items: (c.x || []).map(r => {
        const it = { id: r[0] };
        FIELDS.forEach((f, i) => { it[f] = r[i + 1]; });
        it.side = SIDE_CODES[r[6]] || 'na';
        it.note = r[7] || '';
        it.c = r[8] || null;
        if (it.c && typeof it.c.s === 'string') it.c.s = it.c.s ? it.c.s.split('\n') : [];
        return it;
      })
    };
  }

  /** Turn whatever the therapist typed ("name.github.io/support", ".../index.html") into "https://host/path/". */
  function normalizeSiteUrl(u) {
    u = String(u || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    try {
      const url = new URL(u);
      let path = url.pathname.replace(/[^/]*\.html?$/i, '');
      if (!path.endsWith('/')) path += '/';
      return url.origin + path;
    } catch (e) { return ''; }
  }
  /** True when this page is served from a real public website (not a preview inside Claude, not a local file). */
  function isPublicHost() {
    return location.protocol === 'https:' && !/(^|\.)(claude\.ai|claudeusercontent\.com|anthropic\.com)$/i.test(location.hostname);
  }
  /** Base address used for patient links. Empty when unknown (preview without a saved site address). */
  function siteBase() {
    // Opened from the real website (GitHub Pages, Netlify, …): links point to this same site. This wins over any saved
    // address, so moving the site to a new host never leaves old addresses in the links.
    if (isPublicHost() || /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(location.href)) {
      return location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');
    }
    // Opened from the preview: use the address the therapist saved, or the one in config.js.
    return normalizeSiteUrl(store.get('support.siteUrl', '')) || normalizeSiteUrl(CFG.siteUrl);
  }

  /* ---------- Light / dark theme ---------- */
  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('support.theme', t); } catch (e) { /* ignore */ }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#14242A' : '#2E86A0');
    document.querySelectorAll('[data-theme-toggle]').forEach(b => {
      b.setAttribute('aria-label', t === 'dark' ? 'الوضع الصباحي' : 'الوضع الليلي');
      b.title = b.getAttribute('aria-label');
    });
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-theme-toggle]')) setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  });
  document.addEventListener('DOMContentLoaded', () => setTheme(currentTheme()));

  /* ---------- Video ---------- */
  function youtubeId(url) {
    const m = String(url).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/|v\/))([\w-]{11})/);
    return m ? m[1] : null;
  }
  function videoHTML(ex, posterSrc) {
    if (!ex.video) return '';
    const yt = youtubeId(ex.video);
    if (yt) {
      return '<div class="video-wrap"><iframe src="https://www.youtube-nocookie.com/embed/' + yt +
        '?rel=0&modestbranding=1&playsinline=1" title="' + esc(ex.name_ar) +
        '" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>';
    }
    return '<div class="video-wrap"><video controls playsinline preload="metadata"' +
      (posterSrc ? ' poster="' + esc(posterSrc) + '"' : '') + ' src="' + esc(ex.video) + '"></video></div>';
  }

  /* ---------- WhatsApp ---------- */
  function waNumber(raw) {
    let d = String(raw || '').replace(/[^\d]/g, '');
    if (!d) return '';
    if (d.startsWith('00')) d = d.slice(2);
    if (d.startsWith('0')) d = (CFG.countryCode || '962') + d.slice(1);
    return d;
  }
  function waLink(text, phone) {
    return 'https://wa.me/' + waNumber(phone) + '?text=' + encodeURIComponent(text);
  }

  /* ---------- Small UI helpers ---------- */
  let toastTimer = null;
  function toast(msg, ms) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms || 2600);
  }

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };

  window.S = {
    CFG, JOINT_ORDER, JOINT_COLORS, SIDES, SIDE_OPTIONS, FIGURE,
    esc, counted, detailParts, todayISO, formatDate,
    loadLibrary, placeholder, resolveImage, imageExists, hydrateImages,
    encodeProgram, decodeProgram, siteBase, normalizeSiteUrl, isPublicHost, setTheme, currentTheme,
    youtubeId, videoHTML, waNumber, waLink, toast, store
  };
})();
