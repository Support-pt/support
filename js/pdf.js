/*
 * Builds the patient PDF.
 * Each A4 page is drawn on a <canvas> with the browser's own text engine (whole lines at a time,
 * direction = rtl), so Arabic letters join correctly and words keep the right order on every
 * browser, including iPhone Safari. jsPDF only wraps the finished page images into a PDF file.
 */
(function () {
  'use strict';
  const { detailParts } = S;

  // Page geometry in CSS px (A4 at 96 dpi). Drawn at SCALE for sharp text.
  const W = 794, H = 1123, MX = 40, TOP = 34, SCALE = 2;
  const FOOT_H = 64;                  // reserved at the bottom of each page
  const ADULT = {
    teal: '#2E86A0', teal7: '#1F6F86', teal8: '#175C70', teal4: '#34AECB', teal50: '#EAF6F9',
    green: '#3E9B4F', green7: '#2F7D3E', green50: '#ECF7EE',
    ink: '#15313A', ink2: '#3C5860', muted: '#6B848A', line: '#E0EBED', bg: '#F3F8F8',
    amber50: '#FDF5E6', amberInk: '#7A4B0E'
  };
  // Children's programs: warm, playful palette with a colour per exercise.
  const KIDS_C = {
    teal: '#FF7A59', teal7: '#E0553F', teal8: '#B2402D', teal4: '#22A6BD', teal50: '#FFF1E6',
    green: '#2F9E5B', green7: '#237A45', green50: '#FFF6D6',
    ink: '#1D2B36', ink2: '#3D4B56', muted: '#7D8790', line: '#FFE2B8', bg: '#FFF8EC',
    amber50: '#EFE6FB', amberInk: '#5B3A8C'
  };
  const KID_COLS = ['#FF7A59', '#8455C2', '#2F9E5B', '#22A6BD', '#E0A100'];
  const KID_TINT = ['#FFE2B8', '#E5D6FA', '#C9EFD6', '#C9E8EE', '#FFEBB0'];
  let C = ADULT, KIDS = false;
  function star(ctx, x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
  }
  const FONT = 'Tajawal, "Segoe UI", Tahoma, sans-serif';

  let jsPdfLoading = null;
  function loadJsPDF() {
    if (window.jspdf) return Promise.resolve();
    if (jsPdfLoading) return jsPdfLoading;
    jsPdfLoading = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/jspdf.umd.min.js';
      s.onload = res; s.onerror = () => { jsPdfLoading = null; rej(new Error('jsPDF failed to load')); };
      document.head.appendChild(s);
    });
    return jsPdfLoading;
  }

  function loadImg(src) {
    return new Promise(res => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    });
  }

  async function ensureFonts() {
    const sample = 'عربي Abc 123';
    await Promise.all(['400', '500', '700', '800'].map(w =>
      document.fonts.load(w + ' 16px Tajawal', sample).catch(() => null)));
    await document.fonts.ready;
  }

  /* ---------- drawing helpers ---------- */
  function font(ctx, size, weight) { ctx.font = (weight || 400) + ' ' + size + 'px ' + FONT; }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function box(ctx, x, y, w, h, r, fill, stroke, lw) {
    rr(ctx, x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }

  /** Split text into lines that fit maxW (measured in the current font). */
  function wrap(ctx, str, maxW) {
    const out = [];
    String(str || '').split('\n').forEach(par => {
      const words = par.split(/\s+/).filter(Boolean);
      let line = '';
      words.forEach(w => {
        const t = line ? line + ' ' + w : w;
        if (line && ctx.measureText(t).width > maxW) { out.push(line); line = w; } else line = t;
      });
      out.push(line);
    });
    return out;
  }

  /** Draw one line of text. Default: RTL, anchored at its right edge. */
  function text(ctx, str, x, y, opt) {
    opt = opt || {};
    font(ctx, opt.size || 14, opt.weight);
    ctx.fillStyle = opt.color || C.ink;
    ctx.direction = opt.dir || 'rtl';
    ctx.textAlign = opt.align || 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  /** Largest font size (<= size) at which str fits in maxW. */
  function fit(ctx, str, size, weight, maxW) {
    while (size > 9) { font(ctx, size, weight); if (ctx.measureText(str).width <= maxW) break; size -= 0.5; }
    return size;
  }

  function drawCover(ctx, img, x, y, w, h, r) {
    ctx.save();
    rr(ctx, x, y, w, h, r); ctx.clip();
    if (img) {
      const s = Math.max(w / img.width, h / img.height);
      const iw = img.width * s, ih = img.height * s;
      ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    } else {
      ctx.fillStyle = C.teal50; ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  function drawLogo(ctx, logo, xr, y, h) {
    if (!logo) return 0;
    const w = logo.width * (h / logo.height);
    ctx.drawImage(logo, xr - w, y, w, h);
    return w;
  }

  /* ---------- page sections ---------- */
  const IMG_W = 204, IMG_H = 153, PAD = 13, GAP = 12;

  /** Measures (and optionally draws) one exercise block. Returns its height. */
  function exerciseBlock(ctx, ex, it, n, img, y, draw) {
    const x0 = MX, x1 = W - MX;
    const imgX = x1 - PAD - IMG_W;
    const colR = imgX - 18;               // right edge of the text column
    const colL = x0 + PAD;
    const colW = colR - colL;
    let cy = y + PAD;
    const ops = [];

    // Title (Arabic + English)
    font(ctx, 18, 800);
    wrap(ctx, ex.name_ar, colW).forEach(l => {
      cy += 24; const yy = cy;
      ops.push(() => text(ctx, l, colR, yy, { size: 18, weight: 800 }));
    });
    cy += 17;
    { const yy = cy; ops.push(() => text(ctx, ex.name_en, colR, yy, { size: 13, color: C.muted, dir: 'ltr', align: 'right' })); }
    cy += 6;

    // Steps
    ex.steps_ar.forEach((s, i) => {
      font(ctx, 13.5, 400);
      const lines = wrap(ctx, s, colW - 28);
      const top = cy + 3;
      ops.push(() => {
        ctx.fillStyle = C.teal50; ctx.beginPath(); ctx.arc(colR - 10, top + 11, 10, 0, Math.PI * 2); ctx.fill();
        text(ctx, String(i + 1), colR - 10, top + 15.5, { size: 12, weight: 800, color: C.teal7, align: 'center' });
      });
      lines.forEach((l, k) => {
        const yy = top + 16 + k * 20;
        ops.push(() => text(ctx, l, colR - 28, yy, { size: 13.5, color: C.ink }));
      });
      cy = top + lines.length * 20 + 2;
    });

    // Details (sets × reps · hold · rest · per day · side)
    cy += 7;
    font(ctx, 14, 800);
    const dl = wrap(ctx, detailParts(it).join('  ·  '), colW - 24);
    const dTop = cy, dH = dl.length * 22 + 11;
    ops.push(() => {
      box(ctx, colL, dTop, colW, dH, 10, C.teal50);
      dl.forEach((l, k) => text(ctx, l, colR - 12, dTop + 22 + k * 22, { size: 14, weight: 800, color: C.teal8 }));
    });
    cy += dH;

    // Exercise note
    if (it.note) {
      cy += 6;
      font(ctx, 13.5, 500);
      const nl = wrap(ctx, 'ملاحظة: ' + it.note, colW - 20);
      const nTop = cy, nH = nl.length * 20 + 10;
      ops.push(() => {
        box(ctx, colL, nTop, colW, nH, 8, C.amber50);
        nl.forEach((l, k) => text(ctx, l, colR - 10, nTop + 20 + k * 20, { size: 13.5, weight: 500, color: C.amberInk }));
      });
      cy += nH;
    }

    const h = Math.max(cy - y + PAD, IMG_H + PAD * 2);
    if (draw) {
      if (KIDS) {
        const k = (n - 1) % KID_COLS.length;
        box(ctx, x0, y, x1 - x0, h, 24, '#fff', KID_TINT[k], 3);
        drawCover(ctx, img, imgX, y + PAD, IMG_W, IMG_H, 18);
        ctx.beginPath(); ctx.arc(x1 - PAD - 11, y + PAD + 11, 19, 0, Math.PI * 2);
        ctx.fillStyle = KID_COLS[k]; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
        text(ctx, String(n), x1 - PAD - 11, y + PAD + 18, { size: 19, weight: 800, color: '#fff', align: 'center' });
        star(ctx, x0 + 18, y + 18, 9, KID_TINT[(k + 2) % KID_TINT.length]);
      } else {
        box(ctx, x0, y, x1 - x0, h, 16, '#fff', C.line, 1.5);
        drawCover(ctx, img, imgX, y + PAD, IMG_W, IMG_H, 10);
        box(ctx, x1 - PAD - 28, y + PAD - 6, 34, 34, 10, C.teal, '#fff', 3);
        text(ctx, String(n), x1 - PAD - 11, y + PAD + 17, { size: 18, weight: 800, color: '#fff', align: 'center' });
      }
      ops.forEach(f => f());
    }
    return h;
  }

  /** Guidelines box (ice, heat…). */
  function guidesBlock(ctx, guides, y, draw) {
    const x0 = MX, x1 = W - MX, colR = x1 - PAD - 34, colW = colR - (x0 + PAD);
    let cy = y + PAD + 22;
    const ops = [];
    { const yy = cy; ops.push(() => text(ctx, KIDS ? 'نصايح للأهل' : 'إرشادات من المعالج', x1 - PAD, yy, { size: 18, weight: 800, color: C.teal7 })); }
    cy += 12;
    guides.forEach(g => {
      font(ctx, 14.5, 500);
      const lines = wrap(ctx, g, colW);
      const top = cy + 6;
      const kind = S.guideKind(g);
      const col = kind === 'ice' ? C.teal4 : kind === 'heat' ? '#E07A3F' : C.green;
      ops.push(() => {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x1 - PAD - 12, top + 12, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x1 - PAD - 12, top + 12, 3.5, 0, Math.PI * 2); ctx.fill();
      });
      lines.forEach((l, k) => { const yy = top + 17 + k * 22; ops.push(() => text(ctx, l, colR, yy, { size: 14.5, weight: 500, color: C.ink })); });
      cy = top + lines.length * 22 + 4;
    });
    const h = cy - y + PAD;
    if (draw) {
      box(ctx, x0, y, x1 - x0, h, 16, C.green50, null);
      ctx.fillStyle = C.green; ctx.fillRect(x1 - 4, y + 12, 4, h - 24);
      ops.forEach(f => f());
    }
    return h;
  }

  function firstHeader(ctx, p, count, logo, draw) {
    const x1 = W - MX;
    let y = TOP;
    if (draw) {
      const lw = drawLogo(ctx, logo, x1, y - 8, 92);
      const nx = x1 - lw - 16;
      const room = nx - (MX + 190 + 16);
      text(ctx, S.CFG.centerNameEn, nx, y + 32, { size: fit(ctx, S.CFG.centerNameEn, 22, 800, room), weight: 800, color: C.teal7, dir: 'ltr', align: 'right' });
      text(ctx, S.CFG.centerNameAr, nx, y + 58, { size: fit(ctx, S.CFG.centerNameAr, 15, 500, room), weight: 500, color: C.ink2 });
      if (KIDS) {
        const g = ctx.createLinearGradient(MX, 0, MX + 200, 0);
        g.addColorStop(0, '#FFD3E2'); g.addColorStop(0.55, '#FFE9A8'); g.addColorStop(1, '#C9EFD6');
        box(ctx, MX, y + 6, 200, 62, 31, g);
        text(ctx, 'تمارين البطل الصغير', MX + 100, y + 33, { size: 17, weight: 800, color: C.ink, align: 'center' });
        text(ctx, 'Little Hero Exercises', MX + 100, y + 54, { size: 12, color: C.ink2, align: 'center', dir: 'ltr' });
        star(ctx, MX + 210, y + 10, 11, '#FFC94D'); star(ctx, MX + 228, y + 40, 7, '#FF8FB1');
        KID_COLS.forEach((col, i) => { ctx.fillStyle = col; rr(ctx, MX + i * (W - 2 * MX) / 5, y + 89, (W - 2 * MX) / 5 - 4, 6, 3); ctx.fill(); });
      } else {
        box(ctx, MX, y + 12, 190, 52, 12, C.teal50);
        text(ctx, 'برنامج تمارين منزلي', MX + 95, y + 36, { size: 16, weight: 800, color: C.teal7, align: 'center' });
        text(ctx, 'Home Exercise Program', MX + 95, y + 55, { size: 12, color: C.muted, align: 'center', dir: 'ltr' });
        ctx.fillStyle = C.teal; ctx.fillRect(MX, y + 90, W - 2 * MX, 3);
        ctx.fillStyle = C.green; ctx.fillRect(MX, y + 90, (W - 2 * MX) * 0.34, 3);
      }
    }
    y += 93 + 16;

    const gap = 10, bw = (W - 2 * MX - gap * 2) / 3, bh = 56;
    const cells = [[KIDS ? 'اسم البطل' : 'اسم المريض', p.name], ['التاريخ', S.formatDate(p.date)], ['عدد التمارين', String(count)]];
    if (draw) {
      cells.forEach(([k, v], i) => {
        const bx = x1 - (i + 1) * bw - i * gap;
        box(ctx, bx, y, bw, bh, KIDS ? 22 : 12, KIDS ? KID_TINT[i] + '' : C.bg);
        text(ctx, k, bx + bw - 14, y + 21, { size: 12.5, color: C.muted, weight: 500 });
        text(ctx, v, bx + bw - 14, y + 45, { size: 17, weight: 800 });
      });
    }
    y += bh;

    if (p.note) {
      y += 10;
      font(ctx, 14.5, 400);
      const lines = wrap(ctx, 'ملاحظة المعالج: ' + p.note, W - 2 * MX - 32);
      const nh = lines.length * 23 + 14;
      if (draw) {
        box(ctx, MX, y, W - 2 * MX, nh, 10, C.green50);
        ctx.fillStyle = C.green; ctx.fillRect(x1 - 4, y, 4, nh);
        lines.forEach((l, k) => text(ctx, l, x1 - 16, y + 24 + k * 23, { size: 14.5, color: C.ink }));
      }
      y += nh;
    }
    return y + 16;
  }

  function contHeader(ctx, p, draw) {
    const x1 = W - MX;
    if (draw) {
      text(ctx, (KIDS ? 'تمارين البطل · ' : 'برنامج تمارين · ') + p.name, x1, TOP + 18, { size: 15, weight: 800, color: C.teal7 });
      text(ctx, S.formatDate(p.date), MX, TOP + 18, { size: 13.5, color: C.muted, align: 'left', dir: 'ltr' });
      ctx.fillStyle = C.line; ctx.fillRect(MX, TOP + 30, W - 2 * MX, 2);
    }
    return TOP + 32 + 16;
  }

  function footer(ctx, mark, pg, total) {
    const y = H - FOOT_H + 14;
    ctx.fillStyle = C.line; ctx.fillRect(MX, y, W - 2 * MX, 1);
    const lw = drawLogo(ctx, mark, W - MX, y + 8, 30);
    const phone = S.CFG.phone ? '  ·  ' + String(S.CFG.phone).split(/[\/,،]/).map(s => s.trim()).filter(Boolean).join('  /  ') : '';
    text(ctx, S.CFG.centerNameEn + phone, W - MX - lw - 10, y + 29, { size: 12.5, weight: 700, color: C.teal7, dir: 'ltr', align: 'right' });
    text(ctx, 'صفحة ' + pg + ' من ' + total, MX, y + 29, { size: 12.5, color: C.muted, align: 'left' });
  }

  function newCanvas() {
    const c = document.createElement('canvas');
    c.width = W * SCALE; c.height = H * SCALE;
    const ctx = c.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.fillStyle = KIDS ? '#FFFCF6' : '#fff'; ctx.fillRect(0, 0, W, H);
    if (KIDS) { // a few soft confetti dots in the margins
      let seed = 7; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
      for (let i = 0; i < 18; i++) {
        ctx.globalAlpha = 0.35; ctx.fillStyle = KID_COLS[i % KID_COLS.length];
        const side = i % 2 ? MX * 0.45 : W - MX * 0.45;
        ctx.beginPath(); ctx.arc(side + (rnd() - 0.5) * 18, 60 + rnd() * (H - 140), 3 + rnd() * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    return { c, ctx };
  }

  S.pdfFilename = function (p) {
    const clean = s => String(s || '').trim().replace(/[\\/:*?"<>|#%]+/g, '').replace(/\s+/g, '-');
    return (KIDS ? 'تمارين-البطل-' : 'برنامج-تمارين-') + (clean(p.name) || 'مريض') + '-' + (p.date || S.todayISO()) + '.pdf';
  };

  /** Render all pages. Returns an array of canvases. */
  S.renderPdfPages = async function (p, lib) {
    await ensureFonts();
    const items = p.items.filter(it => lib.byId[it.id]);
    KIDS = S.isKidsProgram(items, lib.byId);
    C = KIDS ? KIDS_C : ADULT;
    const logo = await loadImg('assets/logo.png');
    const mark = await loadImg('assets/logo-mark.png');
    const imgs = await Promise.all(items.map(it => S.resolveImage(lib.byId[it.id]).then(loadImg)));

    // Measure
    const m = newCanvas().ctx;
    const firstTop = firstHeader(m, p, items.length, logo, false);
    const contTop = contHeader(m, p, false);
    const guides = (p.guides || []).filter(Boolean);
    const heights = items.map((it, i) => exerciseBlock(m, lib.byId[it.id], it, i + 1, null, 0, false));
    if (guides.length) heights.push(guidesBlock(m, guides, 0, false));
    const bottom = H - FOOT_H - 6;

    // Paginate
    const pages = [[]];
    let y = firstTop;
    heights.forEach((h, i) => {
      if (y + h > bottom && pages[pages.length - 1].length) { pages.push([]); y = contTop; }
      pages[pages.length - 1].push(i);
      y += h + GAP;
    });

    // Draw
    return pages.map((idxs, pi) => {
      const { c, ctx } = newCanvas();
      let yy = pi === 0 ? firstHeader(ctx, p, items.length, logo, true) : contHeader(ctx, p, true);
      idxs.forEach(i => {
        const h = i === items.length ? guidesBlock(ctx, guides, yy, true) : exerciseBlock(ctx, lib.byId[items[i].id], items[i], i + 1, imgs[i], yy, true);
        yy += h + GAP;
      });
      footer(ctx, mark, pi + 1, pages.length);
      return c;
    });
  };

  /** Build the PDF. Resolves to { blob, file, filename, pages }. */
  S.buildPdf = async function (p, lib) {
    await loadJsPDF();
    const canvases = await S.renderPdfPages(p, lib);
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    canvases.forEach((c, i) => {
      if (i) doc.addPage('a4', 'portrait');
      doc.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    });
    const filename = S.pdfFilename(p);
    doc.setProperties({ title: filename.replace(/\.pdf$/, ''), author: S.CFG.centerNameEn, creator: S.CFG.centerNameEn });
    const blob = doc.output('blob');
    const file = new File([blob], filename, { type: 'application/pdf' });
    return { blob, file, filename, pages: canvases.length };
  };
})();
