/* Therapist app: body chart, exercise library, program builder, sending. */
(function () {
  'use strict';
  const T = S.T;
  const { esc, FIGURE, JOINT_ORDER, KIDS, KIDS_ORDER, ALL_ORDER, isKids, SIDE_OPTIONS, detailParts, toast, store } = S;

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const icon = (id, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + '><use href="#i-' + id + '"/></svg>';
  const desktopMQ = window.matchMedia('(min-width: 960px)');

  let LIB = null;
  let SITE = null; // data/exercises.json as published on the site (what the patient's phone can see)
  const DRAFT_KEY = 'support.draft';
  const TPL_KEY = 'support.templates';

  const state = Object.assign({
    selected: [],
    guides: [],
    patient: { name: '', date: '', phone: '', note: '' },
    patientId: null,
    programId: null,
    view: 'front'
  }, store.get(DRAFT_KEY, {}));
  if (!state.patient) state.patient = { name: '', date: '', phone: '', note: '' };
  state.patient.date = state.patient.date || S.todayISO();
  if (!Array.isArray(state.guides)) state.guides = [];
  // The patient part always opens empty: the therapist picks the file (or adds a new one) every time.
  state.patient = { name: '', date: S.todayISO(), phone: '', note: '' };
  state.patientId = null; state.programId = null; state.newFile = null; delete state.autoFile;

  let panelMode = { type: 'all' };
  let searchQ = '';

  function save() { syncToFile(); store.set(DRAFT_KEY, state); if (typeof renderAside === 'function' && LIB) renderAside(); }
  const EN = S.LANG === 'en';
  const exName = ex => (EN && ex.name_en) || ex.name_ar;
  const exAlt = ex => (EN && ex.name_en ? ex.name_ar : ex.name_en) || '';
  const jInfo = j => (LIB && LIB.joints[j]) || KIDS[j] || { ar: j, en: j };
  const jName = j => (EN ? jInfo(j).en : jInfo(j).ar);
  function isSelected(id) { return state.selected.some(s => s.id === id); }

  /* ======================= Layers + Android back button ======================= */
  const layers = [];
  let ignorePop = 0;
  function pushLayer(name, close) {
    layers.push({ name, close });
    history.pushState({ layer: name }, '');
  }
  function popLayer(name) {
    // Close a layer from the UI (not from the browser back button)
    const i = layers.map(l => l.name).lastIndexOf(name);
    if (i === -1) return;
    const l = layers.splice(i, 1)[0];
    l.close();
    ignorePop++;
    history.back();
  }
  window.addEventListener('popstate', () => {
    if (ignorePop) { ignorePop--; return; }
    const l = layers.pop();
    if (l) l.close();
  });

  /* ======================= Body chart ======================= */
  function figureSVG(view) {
    const details = FIGURE.details[view] || FIGURE.details.front;
    const extra = view === 'back'
      ? '<g class="fig-spine">' + Array.from({ length: 13 }, (_, i) =>
        '<circle cx="240" cy="' + (112 + i * 14.5) + '" r="' + (2.2 + i * 0.12).toFixed(2) + '"/>').join('') + '</g>'
      : '';
    const leaders = JOINT_ORDER.map(j => {
      const p = FIGURE.joints[j];
      const lx = FIGURE.labelX[p.side];
      return '<polyline class="leader" data-j="' + j + '" points="' + p.x + ',' + p.y + ' ' +
        (p.side === 'L' ? lx + 14 : lx - 14) + ',' + p.ly + ' ' + lx + ',' + p.ly + '"/>';
    }).join('');
    return '<svg viewBox="0 0 ' + FIGURE.w + ' ' + FIGURE.h + '" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="skin" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" class="sk1"/><stop offset=".5" class="sk2"/><stop offset="1" class="sk3"/></linearGradient>' +
      '<radialGradient id="skinShade" cx=".5" cy=".42" r=".62">' +
      '<stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#0A3340" class="shade"/></radialGradient>' +
      '<filter id="figShadow" x="-20%" y="-10%" width="140%" height="120%"><feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#1F6F86" flood-opacity=".16"/></filter>' +
      '</defs>' +
      '<ellipse cx="240" cy="566" rx="86" ry="8" fill="#1F6F86" opacity=".08"/>' +
      '<g filter="url(#figShadow)"><path class="fig-body" d="' + FIGURE.body + '"/></g>' +
      '<path d="' + FIGURE.body + '" fill="url(#skinShade)"/>' +
      '<g class="fig-lines">' + details.map(d => '<path d="' + d + '"/>').join('') + '</g>' + extra +
      '<path class="fig-outline" d="' + FIGURE.body + '"/>' +
      leaders + '</svg>';
  }

  function renderChart() {
    const pct = (v, t) => (v / t * 100).toFixed(3) + '%';
    const counts = {};
    state.selected.forEach(s => { const e = LIB && LIB.byId[s.id]; if (e) counts[e.joint] = (counts[e.joint] || 0) + 1; });
    const activeJ = panelMode.type === 'joint' ? panelMode.joint : null;
    let html = figureSVG('front');
    JOINT_ORDER.forEach(j => {
      const p = FIGURE.joints[j];
      const name = jName(j);
      const cls = (activeJ === j ? ' active' : '') + (counts[j] ? ' has' : '');
      html += '<button type="button" class="joint-dot' + cls + '" data-joint="' + j + '" style="left:' + pct(p.x, FIGURE.w) +
        ';top:' + pct(p.y, FIGURE.h) + '" aria-label="' + esc(name) + '"></button>';
      const pos = p.side === 'L'
        ? 'right:' + pct(FIGURE.w - FIGURE.labelX.L, FIGURE.w)
        : 'left:' + pct(FIGURE.labelX.R, FIGURE.w);
      html += '<button type="button" class="joint-label ' + p.side + cls + '" data-joint="' + j + '" style="' + pos +
        ';top:' + pct(p.ly, FIGURE.h) + '">' + esc(name) +
        (counts[j] ? '<span class="cnt">' + counts[j] + '</span>' : '') + '</button>';
    });
    const chart = $('#bodyChart');
    chart.innerHTML = html;
    if (activeJ) chart.querySelectorAll('.leader[data-j="' + activeJ + '"]').forEach(l => l.classList.add('active'));
    const nk = state.selected.filter(s => { const e = LIB && LIB.byId[s.id]; return e && isKids(e.joint); }).length;
    $$('[data-kids-open]').forEach(kb => {
      kb.querySelector('.cnt').textContent = nk || '';
      kb.querySelector('.cnt').hidden = !nk;
    });
  }

  /* ======================= Exercise list panel ======================= */
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[-_/()]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function matches(ex, q) {
    const hay = norm(ex.name_ar + ' ' + ex.name_en + ' ' + jInfo(ex.joint).ar + ' ' + jInfo(ex.joint).en);
    return norm(q).split(' ').every(t => hay.includes(t));
  }

  function cardHTML(ex) {
    const on = isSelected(ex.id);
    return '<article class="ex-card' + (on ? ' selected' : '') + '" data-id="' + ex.id + '">' +
      T('<button type="button" class="ex-thumb" data-act="detail" aria-label="عرض التفاصيل"><img data-ex="') + ex.id + '" alt="" loading="lazy"></button>' +
      '<div class="ex-info" data-act="detail">' +
      '<div class="ex-name">' + esc(exName(ex)) + (ex.draft ? T('<span class="badge-draft">مسودة</span>') : '') + (ex.video ? '<span class="badge-video">' + icon('play') + T('فيديو</span>') : '') + '</div>' +
      '<div class="ex-en">' + esc(exAlt(ex)) + '</div>' + dosePill(ex) +
      '<div class="ex-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="detail">' + icon('eye') + T('التفاصيل</button>') +
      '<button type="button" class="btn btn-soft add-btn' + (on ? ' on' : '') + '" data-act="add" aria-pressed="' + on + '">' +
      (on ? icon('check') + '<span class="lbl">' + T('مضاف') + '</span>' : icon('plus') + '<span class="lbl">' + T('إضافة') + '</span>') + '</button>' +
      '</div></div></article>';
  }

  function dosePill(ex) {
    const d = ex.defaults || {}, st = Number(d.sets) || 0, r = Number(d.reps) || 0;
    if (!st && !r) return '';
    const sets = st === 1 ? T('جولة') : st === 2 ? T('جولتين') : st + T(' جولات');
    return '<span class="dose-pill">' + [st ? sets : '', r ? r + T(' تكرار') : ''].filter(Boolean).join(' · ') + '</span>';
  }
  function countText(n) {
    return n === 0 ? T('ما في تمارين') : n === 1 ? T('تمرين واحد') : n === 2 ? T('تمرينين') : n + (n <= 10 ? T(' تمارين') : T(' تمرين'));
  }
  function addTile(j) {
    return '<button type="button" class="add-tile" data-new-ex="' + (j || '') + '">' + icon('plus') +
      (j ? T('إضافة تمرين جديد لـ') + esc(jName(j)) : T('إضافة تمرين جديد')) + '</button>';
  }
  function emptyJoint(j) {
    return '<div class="empty">' + icon('body') + '<strong>' +
      (j ? T('لسا ما في تمارين لـ') + esc(jName(j)) : T('لسا ما ضفت تمارين')) + '</strong>' +
      T('ضيف تمارينك بأسمائك، واختار صورة أو فيديو من جهازك.') +
      '<div style="margin-top:14px"><button type="button" class="btn btn-primary btn-sm" data-new-ex="' + (j || '') + '">' +
      icon('plus') + T('إضافة تمرين</button></div></div>');
  }

  function groupHTML(joint, list) {
    return '<div class="group-title j-' + joint + '"><span class="dot"></span>' + (isKids(joint) ? esc(T('الأطفال') + ' · ') : '') + esc(jName(joint)) +
      ' <span class="n">(' + list.length + ')</span></div><div class="ex-list">' + list.map(cardHTML).join('') + '</div>';
  }

  function renderPanel() {
    if (!LIB) return;
    const body = $('#panelBody');
    let title = '', sub = '', html = '';
    if (searchQ) {
      const res = LIB.exercises.filter(e => matches(e, searchQ));
      title = T('نتائج البحث');
      sub = res.length ? res.length + T(' تمرين يطابق «') + searchQ + '»' : '';
      if (!res.length) {
        html = '<div class="empty">' + icon('search') + T('<strong>ما لقينا تمرين بهالاسم</strong>جرّب كلمة ثانية، أو بالإنجليزي.</div>');
      } else {
        ALL_ORDER.forEach(j => { const l = res.filter(e => e.joint === j); if (l.length) html += groupHTML(j, l); });
      }
    } else if (panelMode.type === 'cond' && !condById(panelMode.cond)) {
      panelMode = { type: 'joint', joint: panelMode.joint, tab: 'dx' }; return renderPanel();
    } else if (panelMode.type === 'cond') {
      const c = condById(panelMode.cond);
      const ids = condExercises(c.id);
      title = c.en;
      sub = (EN ? '' : c.ar + ' · ') + jName(c.joint);
      html = '<div class="cond-top"><button type="button" class="cond-back" data-cond-back>' + icon('back') + T('كل التشخيصات') + '</button>' +
        '<span class="grow"></span><button type="button" class="icon-btn" data-cond-edit title="' + T('تعديل') + '" aria-label="' + T('تعديل') + '">' + icon('edit') + '</button>' +
        '<button type="button" class="icon-btn danger" data-cond-del title="' + T('حذف') + '" aria-label="' + T('حذف') + '">' + icon('trash') + '</button></div>' +
        '<div class="cond-actions"><button type="button" class="btn btn-primary btn-sm" data-cond-pick>' + icon('plus') + T('إضافة تمرين') + '</button>' +
        (ids.length ? '<button type="button" class="btn btn-soft btn-sm" data-cond-addall>' + icon('check') + T('أضف الكل للبرنامج') + '</button>' : '') + '</div>' +
        (ids.length ? '<div class="ex-list">' + ids.map(id => cardHTML(LIB.byId[id])).join('') + '</div>'
          : '<div class="empty">' + icon('list') + '<strong>' + T('لسا ما في تمارين لهاد التشخيص') + '</strong>' +
            T('اكبس «إضافة تمرين» واختار من التمارين الموجودة.') + '</div>');
    } else if (panelMode.type === 'kids') {
      const total = LIB.exercises.filter(e => isKids(e.joint)).length;
      title = T('قسم الأطفال') + ' 🎈';
      sub = KIDS_ORDER.length + T(' أقسام') + ' · ' + (total ? countText(total) : T('جاهز تعبّيه بتمارينك'));
      html = '<div class="kids-hero"><div class="kh-art" aria-hidden="true"><span>🎈</span><span>⭐</span><span>🧸</span></div>' +
        '<b>' + T('أهلاً بالأبطال الصغار!') + '</b><span>' + T('اختار القسم، وضيف تمارين ممتعة للطفل') + '</span></div>' +
        '<div class="kids-grid">' + KIDS_ORDER.map(k => {
          const n = LIB.exercises.filter(e => e.joint === k).length;
          return '<button type="button" class="kid-tile" data-kids-cat="' + k + '" style="--kc:' + KIDS[k].color + ';--kb:' + KIDS[k].bg + '">' +
            '<span class="kt-ic" aria-hidden="true">' + KIDS[k].icon + '</span><b>' + esc(jName(k)) + '</b>' +
            '<small>' + (n ? countText(n) : T('فاضي، جاهز تعبّيه')) + '</small></button>';
        }).join('') + '</div>';
    } else if (panelMode.type === 'joint' && isKids(panelMode.joint)) {
      const j = panelMode.joint, k = KIDS[j] || {};
      const list = LIB.exercises.filter(e => e.joint === j);
      title = (k.icon ? k.icon + ' ' : '') + jName(j);
      sub = T('قسم الأطفال') + ' · ' + countText(list.length);
      html = '<button type="button" class="cond-back kids-back" data-kids-home>' + icon('back') + T('كل أقسام الأطفال') + '</button>' +
        (list.length ? '<div class="ex-list">' + list.map(cardHTML).join('') + '</div>' + addTile(j)
          : '<div class="empty kids-empty" style="--kc:' + (k.color || '#FF7A59') + ';--kb:' + (k.bg || '#FFE6DD') + '"><div class="ke-art" aria-hidden="true">🧸<i>⭐</i></div><strong>' +
            T('لسا ما في تمارين بهاد القسم') + '</strong>' + T('ضيف أول تمرين، وبيطلع هون للأطفال.') +
            '<div style="margin-top:14px"><button type="button" class="btn btn-primary btn-sm" data-new-ex="' + j + '">' + icon('plus') + T('إضافة تمرين') + '</button></div></div>');
    } else if (panelMode.type === 'joint') {
      const j = panelMode.joint;
      const list = LIB.exercises.filter(e => e.joint === j);
      const conds = condsFor(j);
      const dx = panelMode.tab === 'dx';
      title = (EN ? jName(j) + ' exercises' : 'تمارين ' + jName(j));
      sub = countText(list.length) + ' · ' + LIB.joints[j].en;
      html = '<div class="pan-tabs" role="tablist">' +
        '<button type="button" role="tab" data-tab="ex" aria-selected="' + !dx + '">' + icon('list') + T('التمارين') + ' <span class="n">' + list.length + '</span></button>' +
        '<button type="button" role="tab" data-tab="dx" aria-selected="' + dx + '">' + icon('dx') + T('التشخيص') + ' <span class="n">' + conds.length + '</span></button></div>';
      if (dx) {
        html += '<div class="cond-list">' + conds.map(c => {
          const n = condExercises(c.id).length;
          return '<button type="button" class="cond-row" data-cond="' + c.id + '"><span class="grow"><b dir="ltr">' + esc(c.en) + '</b>' +
            (EN ? '' : '<small>' + esc(c.ar) + '</small>') + '</span><span class="cond-n' + (n ? ' on' : '') + '">' + (n ? countText(n) : T('فاضي')) + '</span>' + icon('next') + '</button>';
        }).join('') + '<button type="button" class="add-tile" data-cond-new>' + icon('plus') + T('إضافة تشخيص جديد') + '</button></div>';
      } else {
        html += list.length ? '<div class="ex-list">' + list.map(cardHTML).join('') + '</div>' + addTile(j)
          : emptyJoint(j);
      }
    } else {
      title = T('كل التمارين');
      sub = LIB.exercises.length ? countText(LIB.exercises.length) + T(' مقسمة حسب المفصل') : T('مكتبتك فاضية');
      ALL_ORDER.forEach(j => { const l = LIB.exercises.filter(e => e.joint === j); if (l.length) html += groupHTML(j, l); });
      html = html ? html + addTile(null) : emptyJoint(null);
    }
    $('#panel').classList.toggle('kids', !searchQ && (panelMode.type === 'kids' || (panelMode.type === 'joint' && isKids(panelMode.joint))));
    $('#panelTitle').textContent = title;
    $('#panelSub').textContent = sub;
    body.innerHTML = html;
    S.hydrateImages(body, LIB.byId);
    if (kidsOpen()) renderKids();
  }

  /* ======================= Program side panel (wide screens) ======================= */
  const NUM_COLS = ['#127F93', '#FF7A59', '#8455C2', '#2F9E5B', '#D9822B', '#C24C7A'];
  function renderAside() {
    const box = $('#progAside');
    if (!box || !LIB) return;
    const name = state.patient.name.trim();
    const items = state.selected.filter(s => LIB.byId[s.id]);
    const kids = S.isKidsProgram(items, LIB.byId);
    let html = '<div class="pa-head"><h3>' + (name ? T('برنامج ') + esc(name) : T('برنامج المريض')) + ' ' + (kids ? '🌟' : '🎯') + '</h3>' +
      '<span>' + (items.length ? countText(items.length) : T('اختار تمارين من الشارت')) + '</span></div>';
    if (items.length) {
      html += '<div class="pa-list">' + items.map((it, i) => {
        const ex = LIB.byId[it.id];
        return '<div class="pa-item"><span class="pa-num" style="background:' + NUM_COLS[i % NUM_COLS.length] + '">' + (i + 1) + '</span>' +
          '<img data-ex="' + ex.id + '" alt=""><div class="grow"><b>' + esc(exName(ex)) + '</b><small>' + esc(shortDose(it)) + '</small></div>' +
          '<button type="button" class="pa-x" data-pa-del="' + ex.id + '" aria-label="' + T('حذف') + '">' + icon('x') + '</button></div>';
      }).join('') + '</div>' +
        '<button type="button" class="btn btn-ghost btn-sm pa-edit" data-pa-review>' + icon('edit') + T('بيانات المريض وتعديل الجرعات') + '</button>';
    } else {
      html += '<div class="pa-empty"><div class="pa-art" aria-hidden="true">📋</div>' + T('اكبس على المفصل بالشارت، واختار التمارين بـ «+»، وبتطلع هون.') + '</div>';
    }
    const dis = items.length || guidesCount() ? '' : ' disabled';
    html += '<div class="pa-send"><button type="button" class="btn btn-wa btn-block" data-pa-send="link"' + dis + '>' + icon('wa') + T('ابعت على واتساب') + '</button>' +
      '<div class="pa-two"><button type="button" class="btn btn-ghost" data-pa-send="link"' + dis + '>' + icon('link') + T('الرابط') + '</button>' +
      '<button type="button" class="btn btn-ghost" data-pa-send="pdf"' + dis + '>' + icon('pdf') + 'PDF</button></div></div>';
    box.innerHTML = html;
    S.hydrateImages(box, LIB.byId);
  }
  function shortDose(it) {
    const st = Number(it.sets) || 0, r = Number(it.reps) || 0, h = Number(it.hold) || 0;
    return [st ? (st === 1 ? T('جولة') : st === 2 ? T('جولتين') : st + T(' جولات')) : '', r ? r + T(' تكرار') : '', h ? T('ثبات ') + h + T(' ث') : ''].filter(Boolean).join(' · ');
  }
  function handleAsideClick(e) {
    let b;
    if ((b = e.target.closest('[data-pa-del]'))) removeExercise(b.dataset.paDel);
    else if (e.target.closest('[data-pa-review]')) openReview();
    else if ((b = e.target.closest('[data-pa-send]'))) {
      if (!state.patient.name.trim()) { openReview(); setTimeout(requireName, 350); return; }
      if (b.dataset.paSend === 'pdf') sendPdf(); else sendLink();
    }
  }

  /* ======================= Kids page ======================= */
  let kidsCat = null;
  const kidsOpen = () => { const v = $('#kidsView'); return !!(v && v.classList.contains('open')); };
  function openKids() {
    if (kidsOpen()) return;
    kidsCat = null;
    closeSheet();
    renderKids(); updateKidsFoot();
    const v = $('#kidsView');
    v.classList.add('open'); v.setAttribute('aria-hidden', 'false');
    pushLayer('kids', () => { v.classList.remove('open'); v.setAttribute('aria-hidden', 'true'); });
  }
  function kidFiles() { return loadPatients().filter(p => p.kid).sort((a, b) => (b.updated || 0) - (a.updated || 0)); }
  function kidAvatar(p) { return p.gender === 'f' ? '👧' : p.gender === 'm' ? '👦' : '🧒'; }
  function renderKids() {
    const box = $('#kidsBody');
    if (!box || !LIB) return;
    let html;
    if (kidsCat) {
      const k = KIDS[kidsCat] || {};
      const list = LIB.exercises.filter(e => e.joint === kidsCat);
      html = '<button type="button" class="cond-back kids-back" data-kids-home>' + icon('back') + T('كل الأقسام') + '</button>' +
        '<div class="kc-head" style="--kc:' + k.color + ';--kb:' + k.bg + '"><span class="kt-ic">' + k.icon + '</span><div><h3>' + esc(jName(kidsCat)) + '</h3><span>' + countText(list.length) + '</span></div></div>' +
        (list.length ? '<div class="ex-list kids-ex">' + list.map(cardHTML).join('') + '</div>' + addTile(kidsCat)
          : '<div class="empty kids-empty" style="--kc:' + k.color + ';--kb:' + k.bg + '"><div class="ke-art" aria-hidden="true">🧸<i>⭐</i></div><strong>' +
            T('لسا ما في تمارين بهاد القسم') + '</strong>' + T('ضيف أول تمرين، وبيطلع هون للأطفال.') +
            '<div style="margin-top:14px"><button type="button" class="btn btn-primary btn-sm" data-new-ex="' + kidsCat + '">' + icon('plus') + T('إضافة تمرين') + '</button></div></div>');
    } else {
      const files = kidFiles();
      const cur = state.patientId && findPatient(state.patientId);
      html = '<div class="kids-hero"><div class="kh-art" aria-hidden="true"><span>🎈</span><span>⭐</span><span>🧸</span></div>' +
        '<b>' + T('أهلاً بالأبطال الصغار!') + '</b><span>' + T('افتح ملف الطفل، واختار تمارينه من الأقسام') + '</span></div>' +
        (cur && cur.kid ? '<div class="kid-cur">' + kidAvatar(cur) + ' ' + T('البرنامج المفتوح لـ') + ' <b>' + esc(cur.name) + '</b></div>' : '') +
        '<div class="k-sec"><h3>' + T('ملفات الأطفال') + (files.length ? ' <small>' + files.length + '</small>' : '') + '</h3>' +
        '<button type="button" class="btn btn-primary btn-sm" data-kid-new>' + icon('plus') + T('طفل جديد') + '</button></div>' +
        '<div class="kid-files">' + (files.length ? files.map((p, i) => {
          const n = (p.programs || []).length;
          return '<button type="button" class="kid-file" data-kid-open="' + p.id + '" style="--kc:' + NUM_COLS[i % NUM_COLS.length] + '">' +
            '<span class="kf-av">' + kidAvatar(p) + '</span><b>' + esc(p.name) + '</b>' +
            '<small>' + esc([p.age ? p.age + T(' سنة') : '', p.dx || ''].filter(Boolean).join(' · ') || ' ') + '</small>' +
            '<span class="kf-n">' + (n === 0 ? T('ما في برامج') : n === 1 ? T('برنامج واحد') : n === 2 ? T('برنامجين') : n + T(' برامج')) + '</span></button>';
        }).join('') : '<div class="kid-files-empty">' + T('لسا ما في ملفات أطفال. اكبس «طفل جديد» وافتحله ملف.') + '</div>') + '</div>' +
        '<div class="k-sec"><h3>' + T('أقسام التمارين') + '</h3></div>' +
        '<div class="kids-grid">' + KIDS_ORDER.map(k => {
          const n = LIB.exercises.filter(e => e.joint === k).length;
          return '<button type="button" class="kid-tile" data-kids-cat="' + k + '" style="--kc:' + KIDS[k].color + ';--kb:' + KIDS[k].bg + '">' +
            '<span class="kt-ic" aria-hidden="true">' + KIDS[k].icon + '</span><b>' + esc(jName(k)) + '</b>' +
            '<small>' + (n ? countText(n) : T('فاضي، جاهز تعبّيه')) + '</small></button>';
        }).join('') + '</div>';
    }
    box.innerHTML = html;
    S.hydrateImages(box, LIB.byId);
  }
  function updateKidsFoot() {
    const c = $('#kidsCount'); if (!c) return;
    const n = state.selected.length;
    c.textContent = n === 0 ? T('ما اخترت تمارين') : n === 1 ? T('تمرين واحد بالبرنامج') : n === 2 ? T('تمرينين بالبرنامج') : n + (n <= 10 ? T(' تمارين') : T(' تمرين')) + T(' بالبرنامج');
    const cur = state.patientId && findPatient(state.patientId);
    $('#kidsSub').textContent = cur ? T('ملف ') + cur.name : T('اختار تمارين من الأقسام');
  }
  function handleKidsClick(e) {
    let b;
    if ((b = e.target.closest('[data-kids-cat]'))) { kidsCat = b.dataset.kidsCat; renderKids(); $('#kidsView .view-body').scrollTop = 0; }
    else if (e.target.closest('[data-kids-home]')) { kidsCat = null; renderKids(); }
    else if (e.target.closest('[data-kid-new]')) openPatientForm(null, true);
    else if ((b = e.target.closest('[data-kid-open]'))) openPatient(b.dataset.kidOpen);
    else if ((b = e.target.closest('[data-new-ex]'))) openExerciseForm(null, b.dataset.newEx || kidsCat || 'kids_trunk');
    else if ((b = e.target.closest('[data-act]'))) {
      const id = b.closest('[data-id]').dataset.id;
      if (b.dataset.act === 'add') toggleExercise(id); else openDetail(id);
    }
  }

  /* ======================= Diagnoses (common conditions per joint) ======================= */
  const COND_KEY = 'support.conditions';
  const DEF_KEY = 'support.condDefs'; // the therapist's own changes to the list: {added:[{id,joint,en,ar}], edit:{id:{en,ar}}, removed:[ids]}
  const BASE_CONDS = [];
  Object.keys(window.SUPPORT_CONDITIONS || {}).forEach(j => (window.SUPPORT_CONDITIONS[j] || []).forEach(([id, en, ar]) => BASE_CONDS.push({ id, en, ar, joint: j })));
  function condDefs() {
    const site = (SITE && SITE.condDefs) || {}, local = store.get(DEF_KEY, {});
    const added = (site.added || []).filter(a => !(local.added || []).some(b => b.id === a.id)).concat(local.added || []);
    return { added, edit: Object.assign({}, site.edit || {}, local.edit || {}), removed: [...new Set((site.removed || []).concat(local.removed || []))] };
  }
  function condList() {
    const d = condDefs();
    return BASE_CONDS.concat(d.added).filter(c => !d.removed.includes(c.id))
      .map(c => Object.assign({}, c, d.edit[c.id] || {}));
  }
  const condById = id => condList().find(c => c.id === id);
  const condsFor = j => condList().filter(c => c.joint === j);
  async function saveCondDefs(fn) {
    const local = store.get(DEF_KEY, {}); local.added = local.added || []; local.edit = local.edit || {}; local.removed = local.removed || [];
    fn(local); store.set(DEF_KEY, local);
    if (!canPublish()) return;
    try { const all = condDefs(); await S.publisher.publishSetting('condDefs', all); if (SITE) SITE.condDefs = all; }
    catch (e) { console.warn(e); }
  }
  function openCondForm(cid) {
    const c = cid ? condById(cid) : { en: '', ar: '' };
    modal.open(cid ? T('تعديل التشخيص') : T('تشخيص جديد') + ' · ' + jName(panelMode.joint),
      '<div class="stack"><div class="field"><label for="cfEn">' + T('اسم التشخيص بالإنجليزي') + '</label>' +
      '<input class="input" id="cfEn" dir="ltr" data-autofocus placeholder="e.g. Cervical disc herniation" value="' + esc(c.en) + '"></div>' +
      '<div class="field"><label for="cfAr">' + T('شرح بالعربي') + ' <span class="hint">' + T('(اختياري)') + '</span></label>' +
      '<input class="input" id="cfAr" placeholder="' + T('مثلاً: انزلاق غضروفي رقبي') + '" value="' + esc(c.ar || '') + '"></div></div>',
      T('<button type="button" class="btn btn-ghost" data-close>إلغاء</button>') +
      '<button type="button" class="btn btn-primary" data-cf-save="' + (cid || '') + '">' + icon('check') + T('حفظ') + '</button>', { small: true });
  }
  function saveCondForm(cid) {
    const en = $('#cfEn').value.trim(), ar = $('#cfAr').value.trim();
    if (!en) { $('#cfEn').classList.add('invalid'); $('#cfEn').focus(); return; }
    const j = panelMode.joint;
    if (cid) {
      saveCondDefs(d => { const a = d.added.find(x => x.id === cid); if (a) { a.en = en; a.ar = ar; } else d.edit[cid] = { en, ar }; });
    } else {
      const id = uid('dx');
      saveCondDefs(d => { d.added.push({ id, joint: j, en, ar }); });
      panelMode = { type: 'cond', joint: j, cond: id };
    }
    modal.close(); renderPanel();
    toast(T('انحفظ التشخيص ✓'));
  }
  function confirmCondDelete(cid) {
    const c = condById(cid);
    modal.open(T('حذف التشخيص'), '<p style="margin:0">' + T('متأكد بدك تحذف') + ' <b dir="ltr">' + esc(c.en) + '</b>' + T('؟ التمارين نفسها ما بتنحذف من المكتبة.') + '</p>',
      T('<button type="button" class="btn btn-ghost" data-close>إلغاء</button>') +
      '<button type="button" class="btn btn-danger-soft" data-cf-del="' + cid + '">' + icon('trash') + T('حذف') + '</button>', { small: true });
  }
  function deleteCond(cid) {
    const name = (condById(cid) || {}).en || '';
    saveCondDefs(d => {
      const i = d.added.findIndex(x => x.id === cid);
      if (i > -1) d.added.splice(i, 1);
      if (!d.removed.includes(cid)) d.removed.push(cid);
      delete d.edit[cid];
    });
    panelMode = { type: 'joint', joint: panelMode.joint, tab: 'dx' };
    modal.close(); renderPanel();
    toast(T('انحذف ') + name);
  }
  /** {conditionId: [exerciseIds]}: the site's copy, with this device's changes on top. */
  function condMap() { return Object.assign({}, (SITE && SITE.conditions) || {}, store.get(COND_KEY, {})); }
  function condExercises(cid) { return (condMap()[cid] || []).filter(id => LIB && LIB.byId[id]); }
  async function setCondExercises(cid, ids) {
    const local = store.get(COND_KEY, {}); local[cid] = ids; store.set(COND_KEY, local);
    if (!canPublish()) return;
    try { const all = condMap(); await S.publisher.publishSetting('conditions', all); if (SITE) SITE.conditions = all; }
    catch (e) { console.warn(e); }
  }
  let pick = null; // exercise picker: {cid, ids:Set, q}
  function pickRows() {
    const c = condById(pick.cid), q = pick.q;
    const order = [c.joint].concat(JOINT_ORDER.filter(j => j !== c.joint));
    let html = '';
    order.forEach(j => {
      const l = LIB.exercises.filter(e => e.joint === j && (!q || matches(e, q)));
      if (!l.length) return;
      html += '<div class="group-title"><span class="dot"></span>' + esc(jName(j)) + ' <span class="n">(' + l.length + ')</span></div><div class="pick-list">' +
        l.map(e => { const on = pick.ids.has(e.id);
          return '<button type="button" class="pick-row' + (on ? ' on' : '') + '" data-pick="' + e.id + '" aria-pressed="' + on + '"><span class="pick-thumb"><img data-ex="' + e.id + '" alt=""></span>' +
            '<span class="grow"><b>' + esc(exName(e)) + '</b><small>' + esc(exAlt(e)) + '</small></span><span class="pick-box">' + icon('check') + '</span></button>'; }).join('') + '</div>';
    });
    return html || '<div class="empty">' + icon('search') + T('<strong>ما لقينا تمرين بهالاسم</strong>') + '</div>';
  }
  function pickFoot() {
    return T('<button type="button" class="btn btn-ghost" data-close>إلغاء</button>') +
      '<button type="button" class="btn btn-primary" data-pick-save>' + icon('check') + T('حفظ') + (pick.ids.size ? ' (' + pick.ids.size + ')' : '') + '</button>';
  }
  function openPicker(cid) {
    pick = { cid, ids: new Set(condExercises(cid)), q: '' };
    const c = condById(cid);
    modal.open(EN ? c.en + ' exercises' : 'تمارين ' + c.en,
      '<label class="search pick-search"><svg class="s-ico"><use href="#i-search"/></svg><input type="search" id="pickQ" placeholder="' + T('ابحث باسم التمرين (عربي أو English)') + '" autocomplete="off"></label>' +
      '<div id="pickList">' + pickRows() + '</div>', pickFoot());
    S.hydrateImages($('#pickList'), LIB.byId);
  }
  function handleCondClick(e) {
    let b;
    if ((b = e.target.closest('[data-pick]'))) {
      const id = b.dataset.pick;
      pick.ids.has(id) ? pick.ids.delete(id) : pick.ids.add(id);
      const on = pick.ids.has(id);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      $('#modalFoot').innerHTML = pickFoot();
    } else if ((b = e.target.closest('[data-cf-save]'))) { saveCondForm(b.dataset.cfSave);
    } else if ((b = e.target.closest('[data-cf-del]'))) { deleteCond(b.dataset.cfDel);
    } else if (e.target.closest('[data-pick-save]')) {
      const keep = condExercises(pick.cid).filter(id => pick.ids.has(id));
      const ids = keep.concat([...pick.ids].filter(id => !keep.includes(id)));
      const cid = pick.cid;
      modal.close();
      setCondExercises(cid, ids);
      renderPanel();
      toast(T('انحفظت تمارين ') + condById(cid).en + ' ✓');
    } else return false;
    return true;
  }
  function handlePanelCond(e) {
    let b;
    if ((b = e.target.closest('[data-tab]'))) { panelMode.tab = b.dataset.tab; renderPanel(); $('#panelBody').scrollTop = 0; }
    else if ((b = e.target.closest('[data-cond]'))) { panelMode = { type: 'cond', joint: panelMode.joint, cond: b.dataset.cond }; renderPanel(); $('#panelBody').scrollTop = 0; }
    else if (e.target.closest('[data-cond-back]')) { panelMode = { type: 'joint', joint: panelMode.joint, tab: 'dx' }; renderPanel(); }
    else if (e.target.closest('[data-cond-pick]')) openPicker(panelMode.cond);
    else if (e.target.closest('[data-cond-new]')) openCondForm(null);
    else if (e.target.closest('[data-cond-edit]')) openCondForm(panelMode.cond);
    else if (e.target.closest('[data-cond-del]')) confirmCondDelete(panelMode.cond);
    else if (e.target.closest('[data-cond-addall]')) {
      const ids = condExercises(panelMode.cond).filter(id => !isSelected(id));
      ids.forEach(id => { const ex = LIB.byId[id]; const d = ex.defaults || {};
        state.selected.push({ id, sets: d.sets ?? 3, reps: d.reps ?? 10, hold: d.hold ?? 0, rest: d.rest ?? 30, perDay: d.perDay ?? 1, side: d.side || 'na', note: '' }); });
      save(); updateCount(true); renderPanel(); renderChart();
      toast(ids.length ? T('انضافوا للبرنامج: ') + countText(ids.length) : T('كلهم مضافين أصلاً'));
    } else return false;
    return true;
  }

  /* Diagnosis field (patient file / review): pick from the saved diagnoses, or add a new one to the list */
  let dxInp = null, dxNew = false, dxSkip = false;
  function dxPopHTML() {
    const q = dxInp.value.trim(), nq = norm(q);
    const all = condList();
    const hit = all.filter(c => !nq || norm(c.en + ' ' + (c.ar || '')).includes(nq));
    let html = '';
    JOINT_ORDER.forEach(j => {
      const l = hit.filter(c => c.joint === j);
      if (!l.length) return;
      html += '<div class="dx-group">' + esc(jName(j)) + '</div>' + l.map(c =>
        '<button type="button" class="dx-opt" data-dx-opt="' + c.id + '"><b dir="ltr">' + esc(c.en) + '</b>' + (c.ar && !EN ? '<small>' + esc(c.ar) + '</small>' : '') + '</button>').join('');
    });
    if (!html) html = '<div class="dx-none">' + T('ما لقينا هالتشخيص بالمحفوظات') + '</div>';
    const exact = all.some(c => norm(c.en) === nq || norm(c.ar || '') === nq);
    let add = '';
    if (q && !exact) {
      add = dxNew
        ? '<div class="dx-add-box"><div class="dx-add-q">' + T('«') + esc(q) + T('» تحت أي مفصل؟') + '</div><div class="pills">' +
          JOINT_ORDER.map(j => '<button type="button" data-dx-joint="' + j + '">' + esc(jName(j)) + '</button>').join('') + '</div></div>'
        : '<button type="button" class="dx-add" data-dx-add>' + icon('plus') + T('إضافة «') + esc(q) + T('» كتشخيص جديد') + '</button>';
    }
    return '<div class="dx-list">' + html + '</div>' + add;
  }
  function dxRender() {
    if (!dxInp) return;
    let pop = dxInp.parentElement.querySelector('.dx-pop');
    if (!pop) { pop = document.createElement('div'); pop.className = 'dx-pop'; dxInp.insertAdjacentElement('afterend', pop); }
    pop.innerHTML = dxPopHTML();
  }
  function dxOpen(inp) { if (dxInp && dxInp !== inp) dxClose(); dxInp = inp; dxRender(); }
  function dxClose() { if (!dxInp) return; const pop = dxInp.parentElement.querySelector('.dx-pop'); if (pop) pop.remove(); dxInp = null; dxNew = false; }
  function dxSet(val) {
    const inp = dxInp; dxSkip = true;
    inp.value = val; inp.dispatchEvent(new Event('input', { bubbles: true }));
    dxSkip = false; dxClose();
  }
  document.addEventListener('focusin', e => { const i = e.target.closest && e.target.closest('[data-dx-combo]'); if (i) dxOpen(i); });
  document.addEventListener('input', e => { if (!dxSkip && dxInp && e.target === dxInp) { dxNew = false; dxRender(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && dxInp) { e.stopPropagation(); dxClose(); } }, true);
  document.addEventListener('click', e => {
    if (!dxInp) return;
    let b;
    if ((b = e.target.closest('[data-dx-opt]'))) { dxSet(condById(b.dataset.dxOpt).en); }
    else if (e.target.closest('[data-dx-add]')) { dxNew = true; dxRender(); }
    else if ((b = e.target.closest('[data-dx-joint]'))) {
      const name = dxInp.value.trim(), j = b.dataset.dxJoint;
      saveCondDefs(d => { d.added.push({ id: uid('dx'), joint: j, en: name, ar: '' }); });
      dxSet(name);
      toast(T('انحفظ «') + name + T('» بتشخيصات ') + jName(j) + ' ✓');
      if (LIB) renderPanel();
    } else if (!e.target.closest('.dx-pop') && e.target !== dxInp) dxClose();
  });

  function refreshCard(id) {
    $$('.ex-card[data-id="' + id + '"]').forEach(card => {
      const tmp = document.createElement('div');
      tmp.innerHTML = cardHTML(LIB.byId[id]);
      const n = tmp.firstChild;
      card.replaceWith(n);
      S.hydrateImages(n, LIB.byId);
    });
  }

  /* Mobile bottom sheet */
  function sheetOpen() { return $('#panel').classList.contains('open'); }
  function openSheet() {
    if (desktopMQ.matches || sheetOpen()) return;
    $('#panel').classList.add('open');
    $('#sheetBackdrop').classList.add('show');
    pushLayer('sheet', () => { $('#panel').classList.remove('open'); $('#sheetBackdrop').classList.remove('show'); });
  }
  function closeSheet() { if (sheetOpen()) popLayer('sheet'); }

  function showJoint(j) {
    panelMode = { type: 'joint', joint: j, tab: panelMode.tab === 'dx' || panelMode.type === 'cond' ? 'dx' : 'ex' };
    clearSearch(false);
    renderPanel(); renderChart();
    $('#panelBody').scrollTop = 0;
    openSheet();
  }
  function showKids() {
    panelMode = { type: 'kids' };
    clearSearch(false);
    renderPanel(); renderChart();
    $('#panelBody').scrollTop = 0;
    openSheet();
  }
  function showAll() {
    panelMode = { type: 'all' };
    clearSearch(false);
    renderPanel(); renderChart();
    $('#panelBody').scrollTop = 0;
    openSheet();
  }

  /* Search */
  function setSearch(q) {
    searchQ = q.trim();
    $$('[data-search]').forEach(i => { if (i.value !== q) i.value = q; });
    $$('[data-clear]').forEach(b => { b.hidden = !q; });
    renderPanel();
    if (searchQ) openSheet();
  }
  function clearSearch(render) {
    searchQ = '';
    $$('[data-search]').forEach(i => { i.value = ''; });
    $$('[data-clear]').forEach(b => { b.hidden = true; });
    if (render !== false) renderPanel();
  }

  /* ======================= Selection ======================= */
  function addExercise(id) {
    const ex = LIB.byId[id];
    if (!ex || isSelected(id)) return;
    const d = ex.defaults || {};
    state.selected.push({
      id, sets: d.sets ?? 3, reps: d.reps ?? 10, hold: d.hold ?? 0, rest: d.rest ?? 30,
      perDay: d.perDay ?? 1, side: d.side || 'na', note: ''
    });
    save(); updateCount(true); refreshCard(id); renderChart();
    toast(T('انضاف: ') + exName(ex));
  }
  function removeExercise(id) {
    state.selected = state.selected.filter(s => s.id !== id);
    save(); updateCount(); refreshCard(id); renderChart();
  }
  function toggleExercise(id) { isSelected(id) ? removeExercise(id) : addExercise(id); }

  function updateCount(bump) {
    const n = state.selected.length;
    if (LIB) { renderAside(); updateKidsFoot(); }
    const num = $('#selNum');
    num.textContent = n;
    if (bump) { num.classList.add('bump'); setTimeout(() => num.classList.remove('bump'), 260); }
    $('#selText').textContent = n === 0 ? T('ما اخترت تمارين') :
      n === 1 ? T('تم اختيار تمرين واحد') : n === 2 ? T('تم اختيار تمرينين') :
      T('تم اختيار ') + n + (n <= 10 ? T(' تمارين') : T(' تمرين'));
    const joints = new Set(state.selected.map(s => LIB && LIB.byId[s.id] && LIB.byId[s.id].joint).filter(Boolean));
    $('#selSub').textContent = n === 0 ? T('اختار تمارين من الشارت') :
      Array.from(joints).map(j => jName(j)).join(T('، '));
  }

  /* ======================= Exercise details modal ======================= */
  let sentPending = false; // a program was just sent: start clean once its window closes
  const modal = {
    el: null,
    open(title, bodyHTML, footHTML, opts) {
      const m = $('#modal');
      m.querySelector('.modal').classList.toggle('modal-sm', !!(opts && opts.small));
      $('#modalTitle').textContent = title;
      $('#modalBody').innerHTML = bodyHTML;
      $('#modalFoot').innerHTML = footHTML || '';
      $('#modalFoot').hidden = !footHTML;
      $('#modalBody').scrollTop = 0;
      if (!m.classList.contains('show')) {
        m.classList.add('show');
        m.setAttribute('aria-hidden', 'false');
        pushLayer('modal', () => {
          m.classList.remove('show'); m.setAttribute('aria-hidden', 'true');
          if (sentPending) { sentPending = false; startFresh(); toast(T('انحفظ البرنامج بالملف. جاهز لمريض جديد')); }
          m.querySelectorAll('video').forEach(v => v.pause());
          setTimeout(() => { if (!m.classList.contains('show')) $('#modalBody').innerHTML = ''; }, 250);
        });
      }
      const f = m.querySelector('[data-autofocus]');
      if (f) setTimeout(() => f.focus(), 60);
    },
    close() { popLayer('modal'); },
    isOpen() { return $('#modal').classList.contains('show'); }
  };

  function openDetail(id) {
    const ex = LIB.byId[id];
    const d = ex.defaults || {};
    const media = '<div class="detail-media">' + (ex.video ? S.videoHTML(ex, '') : '<img data-ex="' + ex.id + '" alt="">') + '</div>';
    const body = media +
      '<h4 class="detail-name">' + esc(exName(ex)) + (ex.draft ? T(' <span class="badge-draft">مسودة</span>') : '') + '</h4>' +
      '<div class="detail-en">' + (exAlt(ex) ? esc(exAlt(ex)) + ' · ' : '') + esc(jName(ex.joint)) + '</div>' +
      (ex.draft ? T('<p class="note-muted">طريقة العمل مكتوبة تلقائياً من الفيديو (مسودة). راجعها، وعدّل إذا لزم، واضغط «تعديل» ← «حفظ» عشان تعتمدها.</p>') : '') +
      (ex.steps_ar.length ? '<ol class="steps">' + ex.steps_ar.map(s => '<li><span>' + esc(s) + '</span></li>').join('') + '</ol>' : '') +
      '<div class="defaults-line">' + detailParts(d).map(p => '<span class="chip">' + esc(p) + '</span>').join('') + '</div>' +
      T('<p class="note-muted">هاي القيم الافتراضية، وبتقدر تعدلها بعد ما تضيف التمرين.</p>');
    const on = isSelected(id);
    const foot = (ex.custom || ex.site ? '<button type="button" class="btn btn-ghost" data-edit-ex="' + id + '" style="flex:0 0 auto">' + icon('edit') + T('تعديل</button>') : '') +
      '<button type="button" class="btn ' + (on ? 'btn-danger-soft' : 'btn-green') + '" data-detail-toggle="' + id + '">' +
      (on ? icon('trash') + T('شيل من البرنامج') : icon('plus') + T('إضافة للبرنامج')) + '</button>';
    modal.open(exName(ex), body, foot);
    S.hydrateImages($('#modalBody'), LIB.byId);
  }

  /* ======================= Review screen ======================= */
  function reviewOpen() { return $('#review').classList.contains('open'); }
  function openReview() {
    renderReview();
    const v = $('#review');
    v.classList.add('open'); v.setAttribute('aria-hidden', 'false');
    const close = () => { v.classList.remove('open'); v.setAttribute('aria-hidden', 'true'); };
    const top = layers[layers.length - 1];
    if (top && top.name === 'sheet') {
      // Replace the sheet's history entry instead of going back and forward (avoids a race).
      layers.pop().close();
      layers.push({ name: 'review', close });
      history.replaceState({ layer: 'review' }, '');
    } else {
      pushLayer('review', close);
    }
  }

  function stepper(idx, field, label, min, max, step) {
    const v = state.selected[idx][field];
    return '<div class="num-field"><label for="f-' + idx + '-' + field + '">' + label + '</label>' +
      '<div class="stepper"><button type="button" data-step="' + field + '" data-d="' + step + T('" aria-label="زيادة">+</button>') +
      '<input id="f-' + idx + '-' + field + '" type="number" inputmode="numeric" min="' + min + '" max="' + max + '" value="' + esc(v) + '" data-field="' + field + '">' +
      '<button type="button" data-step="' + field + '" data-d="-' + step + T('" aria-label="إنقاص">−</button></div></div>');
  }

  function selItemHTML(it, i, n) {
    const ex = LIB.byId[it.id];
    if (!ex) return '';
    const sides = SIDE_OPTIONS.map(([v, l]) =>
      '<button type="button" data-side="' + v + '" aria-pressed="' + (it.side === v) + '">' + T(l) + '</button>').join('');
    const perDay = [1, 2, 3].map(v =>
      '<button type="button" data-perday="' + v + '" aria-pressed="' + (Number(it.perDay) === v) + '">' + v + '</button>').join('');
    return '<div class="sel-item" data-idx="' + i + '" data-id="' + it.id + '">' +
      '<div class="sel-top">' +
      '<div class="sel-num">' + (i + 1) + '</div>' +
      '<div class="sel-thumb"><img data-ex="' + ex.id + '" alt=""></div>' +
      '<div class="sel-title"><strong>' + esc(exName(ex)) + '</strong><span>' + esc(exAlt(ex)) + '</span></div>' +
      '<div class="sel-tools">' +
      T('<button type="button" class="icon-btn" data-move="-1" aria-label="لفوق"') + (i === 0 ? ' disabled' : '') + '>' + icon('up') + '</button>' +
      T('<button type="button" class="icon-btn" data-move="1" aria-label="لتحت"') + (i === n - 1 ? ' disabled' : '') + '>' + icon('down') + '</button>' +
      T('<button type="button" class="icon-btn danger" data-remove aria-label="حذف">') + icon('trash') + '</button>' +
      '</div></div>' +
      '<div class="sel-settings">' +
      '<div class="num-grid">' +
      stepper(i, 'sets', T('الجولات'), 1, 20, 1) +
      stepper(i, 'reps', T('التكرارات'), 1, 100, 1) +
      stepper(i, 'hold', T('التثبيت (ث)'), 0, 300, 5) +
      stepper(i, 'rest', T('الراحة (ث)'), 0, 600, 15) +
      '</div>' +
      '<div class="two-opts">' +
      T('<div class="opt-row"><span class="lbl">كم مرة باليوم</span><div class="pills">') + perDay + '</div></div>' +
      T('<div class="opt-row"><span class="lbl">الجهة</span><div class="pills">') + sides + '</div></div>' +
      '</div>' +
      T('<div class="field"><input class="input" data-field="note" placeholder="ملاحظة خاصة بالتمرين (اختياري)، مثلاً: بدون ألم" value="') + esc(it.note) + '"></div>' +
      '<div class="sel-preview" data-preview>' + esc(detailParts(it).join(' · ')) + '</div>' +
      '</div></div>';
  }

  function renderReview() {
    const p = state.patient;
    $('#pName').value = p.name || '';
    $('#pDate').value = p.date || S.todayISO();
    $('#pPhone').value = p.phone || '';
    $('#pNote').value = p.note || '';
    renderSelList();
    renderGuides();
    renderPatLink();
  }

  /* ======================= Guidelines (ice, heat…) ======================= */
  const GLOCAL_KEY = 'support.guidesLocal';
  /** The list of guideline options: the site's list, or this device's newer edit that hasn't reached the site yet. */
  function guideOptions() {
    const local = store.get(GLOCAL_KEY, null);
    const siteAt = (SITE && SITE.guidesUpdated) || 0;
    if (local && local.at > siteAt) return local.list;
    if (local) store.set(GLOCAL_KEY, null);
    return (SITE && SITE.guides) || [];
  }
  function guidesCount() { return state.guides.filter(g => String(g.text || '').trim()).length; }
  function renderGuides() {
    const box = $('#guidesBody');
    if (!box) return;
    const opts = guideOptions();
    const chosen = new Set(state.guides.map(g => g.from).filter(Boolean));
    let html = '<div class="pills guide-pills">' + opts.map(o =>
      '<button type="button" data-guide-opt="' + esc(o.id) + '" aria-pressed="' + chosen.has(o.id) + '">' +
      '<span class="g-ico">' + S.guideIcon(o.text) + '</span>' + esc(o.text) + '</button>').join('') + '</div>';
    if (state.guides.length) {
      html += '<div class="guide-sel">' + state.guides.map((g, i) =>
        '<div class="guide-row"><span class="g-ico">' + S.guideIcon(g.text) + '</span>' +
        '<input class="input" data-guide-text="' + i + '" value="' + esc(g.text) + T('" placeholder="اكتب الإرشاد">') +
        '<button type="button" class="icon-btn danger" data-guide-del="' + i + T('" aria-label="شيل الإرشاد">') + icon('trash') + '</button></div>').join('') + '</div>';
    }
    html += '<div class="review-actions" style="margin-top:10px">' +
      '<button type="button" class="btn btn-ghost btn-sm" data-guide-custom>' + icon('plus') + T('إرشاد خاص لهاد المريض</button>') +
      '<span style="flex:1"></span>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-guide-manage>' + icon('edit') + T('تعديل القائمة</button></div>');
    box.innerHTML = html;
    updateSendButtons();
  }
  function updateSendButtons() {
    const ok = state.selected.length || guidesCount();
    $('#sendPdf').disabled = !ok;
    $('#sendLink').disabled = !ok;
  }
  function openGuideManager(list) {
    list = (list || guideOptions()).map(o => Object.assign({}, o));
    const rows = list.map((o, i) =>
      '<div class="guide-row"><span class="g-ico">' + S.guideIcon(o.text) + '</span>' +
      '<input class="input" data-gopt="' + i + '" value="' + esc(o.text) + T('" placeholder="مثلاً: ثلج لمدة 10 دقايق">') +
      '<button type="button" class="icon-btn danger" data-gopt-del="' + i + T('" aria-label="حذف">') + icon('trash') + '</button></div>').join('');
    modal.open(T('قائمة الإرشادات'),
      '<div class="guide-sel" id="goptList">' + (rows || T('<p class="note-muted">القائمة فاضية.</p>')) + '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-gopt-add style="margin-top:10px">' + icon('plus') + T('إرشاد جديد</button>') +
      T('<p class="note-muted">هاي الخيارات اللي بتطلعلك بكل برنامج. ') + (canPublish() ? T('بتنحفظ على الموقع وبتطلع بكل أجهزتك.') : T('بتنحفظ على هاد الجهاز (اربط «نشر على الموقع» عشان تطلع بكل الأجهزة).')) + '</p>',
      T('<button type="button" class="btn btn-ghost" data-close>إلغاء</button>') +
      '<button type="button" class="btn btn-primary" data-gopt-save>' + icon('check') + T('حفظ</button>'), { small: true });
    guideDraft = list;
  }
  let guideDraft = null;
  function readGuideDraft() {
    $$('#goptList [data-gopt]').forEach(inp => { const o = guideDraft[Number(inp.dataset.gopt)]; if (o) o.text = inp.value; });
    return guideDraft;
  }
  async function saveGuideOptions(list) {
    const clean = list.map(o => ({ id: o.id || 'g-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: String(o.text || '').trim() }))
      .filter(o => o.text);
    const at = Date.now();
    store.set(GLOCAL_KEY, { at, list: clean });
    // keep the program's picked guidelines in step with renamed options
    state.guides.forEach(g => { const o = clean.find(x => x.id === g.from); if (o && g.text === g.orig) { g.text = o.text; g.orig = o.text; } });
    save();
    modal.close();
    if (reviewOpen()) renderGuides();
    if (!canPublish()) { toast(T('انحفظت القائمة على هاد الجهاز')); return; }
    busy(true, T('جاري حفظ الإرشادات على الموقع…'));
    try {
      await S.publisher.publishGuides(clean, at);
      busy(false); toast(T('انحفظت الإرشادات على الموقع ✓'));
    } catch (e) {
      console.error(e); busy(false);
      toast(T('انحفظت على هاد الجهاز، بس ما قدرنا ننشرها هلأ. جرّب بعدين'), 4500);
    }
  }
  function handleGuideClick(e) {
    let b;
    if ((b = e.target.closest('[data-guide-opt]'))) {
      const id = b.dataset.guideOpt;
      const i = state.guides.findIndex(g => g.from === id);
      if (i >= 0) state.guides.splice(i, 1);
      else { const o = guideOptions().find(x => x.id === id); if (o) state.guides.push({ from: o.id, text: o.text, orig: o.text }); }
      save(); renderGuides();
    } else if ((b = e.target.closest('[data-guide-del]'))) {
      state.guides.splice(Number(b.dataset.guideDel), 1); save(); renderGuides();
    } else if (e.target.closest('[data-guide-custom]')) {
      state.guides.push({ text: '' }); save(); renderGuides();
      const inps = $$('#guidesBody [data-guide-text]'); if (inps.length) inps[inps.length - 1].focus();
    } else if (e.target.closest('[data-guide-manage]')) {
      openGuideManager();
    } else return false;
    return true;
  }
  function renderSelList(flashIdx) {
    const list = $('#selList');
    const n = state.selected.length;
    $('#revCount').textContent = n ? '(' + n + ')' : '';
    if (!n) {
      list.innerHTML = '<div class="empty">' + icon('body') + T('<strong>لسا ما اخترت تمارين</strong>ارجع للشارت واختار تمارين للمريض.') +
        '<div style="margin-top:14px"><button type="button" class="btn btn-primary btn-sm" data-goto-chart>' + icon('plus') + T('اختيار تمارين</button></div></div>');
    } else {
      list.innerHTML = state.selected.map((it, i) => selItemHTML(it, i, n)).join('');
      S.hydrateImages(list, LIB.byId);
      if (flashIdx != null) {
        const el = list.querySelector('[data-idx="' + flashIdx + '"]');
        if (el) { el.classList.add('flash'); }
      }
    }
    updateSendButtons();
  }

  function clampField(field, v) {
    const lim = { sets: [1, 20], reps: [1, 100], hold: [0, 300], rest: [0, 600] }[field];
    v = Math.round(Number(v));
    if (!isFinite(v)) v = lim[0];
    return Math.min(lim[1], Math.max(lim[0], v));
  }
  function updatePreview(itemEl, it) {
    itemEl.querySelector('[data-preview]').textContent = detailParts(it).join(' · ');
  }

  /* ======================= Templates ======================= */
  function openTemplates() {
    const tpls = store.get(TPL_KEY, []);
    const body = tpls.length
      ? '<div class="tpl-list">' + tpls.map((t, i) =>
        '<div class="tpl-row"><div class="grow"><strong>' + esc(t.name) + '</strong><span>' + t.items.length + T(' تمارين</span></div>') +
        '<button type="button" class="btn btn-soft btn-sm" data-tpl-load="' + i + T('">استخدام</button>') +
        '<button type="button" class="icon-btn danger" data-tpl-del="' + i + T('" aria-label="حذف القالب">') + icon('trash') + '</button></div>').join('') + '</div>' +
        T('<p class="note-muted">«استخدام» بيضيف تمارين القالب مع إعداداتها للبرنامج الحالي. القوالب محفوظة على هاد الجهاز بس.</p>')
      : '<div class="empty">' + icon('folder') + T('<strong>ما في قوالب محفوظة</strong>اختار تمارين، وبعدين من شاشة المراجعة اكبس «حفظ كقالب».</div>');
    modal.open(T('القوالب المحفوظة'), body, '', { small: true });
  }
  function saveTemplate() {
    if (!state.selected.length) { toast(T('اختار تمارين أول')); return; }
    modal.open(T('حفظ كقالب'),
      T('<div class="field"><label for="tplName">اسم القالب</label><input class="input" id="tplName" data-autofocus placeholder="مثلاً: برنامج ركبة بعد العملية"></div>') +
      T('<p class="note-muted">رح ينحفظ ') + state.selected.length + T(' تمارين مع إعداداتها (بدون اسم المريض).</p>'),
      '<button type="button" class="btn btn-primary" data-tpl-save>' + icon('save') + T('حفظ</button>'), { small: true });
  }

  /* ======================= Sending ======================= */
  function program() {
    return {
      name: state.patient.name.trim(),
      date: state.patient.date,
      note: state.patient.note.trim(),
      code: state.programId || '',
      tracker: trackerUrl(),
      guides: state.guides.map(g => String(g.text || '').trim()).filter(Boolean),
      items: state.selected.map(s => {
        const it = Object.assign({}, s);
        const ex = LIB.byId[s.id];
        if (ex && ex.custom && !isPublished(ex)) {
          // Own exercises travel inside the link (the patient's phone can't see this device's library).
          it.c = { j: ex.joint, a: ex.name_ar, e: ex.name_en || '', s: ex.steps_ar, y: ex.youtube || '', v: ex.videoBlob && !ex.youtube ? 1 : 0 };
        }
        return it;
      })
    };
  }
  /* ----- Publishing own exercises to the website (GitHub Pages) ----- */
  const stepsKey = st => (st || []).map(x => String(x).trim()).filter(Boolean).join('\n');
  const DEL_KEY = 'support.pendingDelete';
  const pendingDeletes = () => store.get(DEL_KEY, []);
  /** True when the LIVE site (data/exercises.json) already has this version, so a patient link can carry the id only. */
  function isPublished(ex) {
    if (!ex.custom) return true;
    const s = SITE && SITE.byId[ex.id];
    if (!s) return false;
    if ((s.updated || 0) >= (ex.updated || 0) && s.updated) return true;
    return s.name_ar === ex.name_ar && (s.name_en || '') === (ex.name_en || '') &&
      stepsKey(s.steps_ar) === stepsKey(ex.steps_ar) && (s.youtube || '') === (ex.youtube || '') && (s.joint === ex.joint);
  }
  /** Changes on this device that were never sent to the site. */
  function unpublished() { return LIB ? LIB.exercises.filter(e => e.custom && e.pubAt !== e.updated && !isPublished(e)) : []; }
  function pendingCount() { return unpublished().length + pendingDeletes().filter(d => !d.pub).length; }
  const canPublish = () => !!(S.publisher && S.publisher.repoInfo().owner && S.publisher.token());

  let publishing = false;
  async function publishNow(opts) {
    opts = opts || {};
    if (publishing) return;
    if (!canPublish()) { if (!opts.auto) openPublish(); return; }
    const recs = [];
    for (const ex of unpublished()) { const r = await S.userLib.get(ex.id); if (r) recs.push(r); }
    const dels = pendingDeletes().filter(d => !d.pub).map(d => d.id);
    if (!recs.length && !dels.length) { if (!opts.auto) toast(T('كل تمارينك منشورة على الموقع ✓')); return; }
    publishing = true;
    busy(true, T('جاري النشر على الموقع…'));
    try {
      const res = await S.publisher.publish(recs, dels, t => busy(true, t));
      for (const r of recs) { r.pubAt = r.updated; await S.userLib.put(r); }
      store.set(DEL_KEY, pendingDeletes().map(d => (dels.includes(d.id) ? { id: d.id, pub: true } : d)));
      store.set('support.lastPublish', Date.now());
      store.set('support.lastPublishError', '');
      await reloadLibrary();
      busy(false);
      if (res.skippedVideos.length) {
        modal.open(T('انتشر، بس في فيديو كبير'), T('<p style="margin:0">الفيديو تبع «') + esc(res.skippedVideos.join(T('، '))) + T('» أكبر من ') +
          Math.round(S.publisher.MAX_VIDEO / 1048576) + T(' MB، فما انرفع (باقي التمرين انتشر). صغّره بسكربت الشعار، أو ارفعه على يوتيوب Unlisted وحط الرابط بالتمرين.</p>'),
          T('<button type="button" class="btn btn-primary" data-close>تمام</button>'), { small: true });
      } else {
        toast(T('انتشر على الموقع ✓ بيظهر بكل الأجهزة خلال دقيقة أو دقيقتين'), 4500);
      }
      if (!opts.auto && modal.isOpen() && $('#pubBox')) modal.close();
    } catch (e) {
      console.error(e);
      busy(false);
      store.set('support.lastPublishError', (e && e.message ? e.message : String(e)) + ' · ' + new Date().toLocaleString('ar'));
      const st = e && e.status;
      toast(st === 401 ? T('مفتاح GitHub منتهي أو غلط. افتح «نشر على الموقع» وحط مفتاح جديد')
        : st === 403 || st === 404 ? T('المفتاح ما إله صلاحية على المستودع. شوف خطوات المفتاح')
        : T('ما زبط النشر (تأكد من الإنترنت). التمارين محفوظة على جهازك وبتقدر تنشرها بعدين'), 5000);
    } finally { publishing = false; }
  }
  function tokenSteps() {
    const r = S.publisher.repoInfo();
    return '<ol class="steps-ol">' +
      T('<li>من الكمبيوتر أو الموبايل افتح <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener" class="en">github.com/settings/personal-access-tokens/new</a> (وانت داخل على حسابك).</li>') +
      T('<li><b>Token name</b>: اكتب أي اسم، مثلاً <span class="en">support-app</span>. <b>Expiration</b>: اختار أطول مدة (مثلاً سنة).</li>') +
      T('<li><b>Repository access</b>: اختار <span class="en">Only select repositories</span> وبعدين اختار <span class="en">') + esc(r.owner + '/' + r.repo) + '</span>.</li>' +
      T('<li><b>Permissions</b> ← <span class="en">Repository permissions</span> ← <b>Contents</b>: اختار <span class="en">Read and write</span>.</li>') +
      T('<li>انزل لتحت واضغط <b>Generate token</b>، وانسخ المفتاح (بيبلش بـ <span class="en">github_pat_</span>) وحطه هون.</li>') +
      '</ol>';
  }
  function openPublish() {
    if (!S.publisher || !S.publisher.repoInfo().owner) {
      modal.open(T('نشر على الموقع'), T('<p style="margin:0">النشر بيشتغل لما تفتح البرنامج من موقعك على GitHub.</p>'), T('<button type="button" class="btn btn-primary" data-close>تمام</button>'), { small: true });
      return;
    }
    const pend = unpublished(), dels = pendingDeletes().filter(d => !d.pub);
    const r = S.publisher.repoInfo();
    if (!S.publisher.token()) {
      const body = T('<div id="pubBox"><p style="margin-top:0">لما تنشر تمارينك على الموقع، بتطلع <b>بكل أجهزتك</b> (موبايل، كمبيوتر…) وللمرضى مع الصور والفيديوهات، وبتصير روابط المرضى <b>أقصر</b>.</p>') +
        T('<p>بتحتاج «مفتاح» من GitHub مرة وحدة بس، عشان البرنامج يقدر يحفظ على موقعك:</p>') + tokenSteps() +
        T('<div class="field"><label for="ghToken">المفتاح</label><input class="input" id="ghToken" dir="ltr" autocomplete="off" spellcheck="false" placeholder="github_pat_..." data-autofocus></div>') +
        T('<p class="note-muted">المفتاح بينحفظ على هاد الجهاز بس، وما بينكتب بالموقع. على كل جهاز بدك تنشر منه، حط نفس المفتاح.</p></div>');
      modal.open(T('ربط البرنامج بموقعك'), body,
        T('<button type="button" class="btn btn-ghost" data-close>إلغاء</button>') +
        '<button type="button" class="btn btn-primary" data-gh-save>' + icon('check') + T('حفظ وتجربة</button>'), { small: true });
      return;
    }
    const names = pend.map(e => '<li>' + esc(e.name_ar) + '</li>').join('') + dels.map(d => T('<li>حذف تمرين</li>')).join('');
    const body = '<div id="pubBox">' +
      (names ? T('<p style="margin-top:0">في ') + (pend.length + dels.length) + T(' تغييرات على هاد الجهاز لسا مش على الموقع:</p><ul class="steps-ol">') + names + '</ul>'
        : T('<p style="margin-top:0">كل تمارينك منشورة على الموقع ✓ وبتطلع بكل الأجهزة.</p>')) +
      T('<p class="note-muted">مربوط مع <span class="en">') + esc(r.owner + '/' + r.repo) + T('</span>. لما تحفظ تمرين، بينشر تلقائياً. بعد النشر الموقع بيتحدث خلال دقيقة أو دقيقتين.</p>') +
      (store.get('support.lastPublishError', '') && names ? '<p class="note-muted en" style="direction:ltr;text-align:left">' + esc(store.get('support.lastPublishError', '')) + '</p>' : '') +
      T('<button type="button" class="linkish" data-gh-forget>تغيير أو شيل المفتاح من هاد الجهاز</button></div>');
    modal.open(T('نشر على الموقع'), body,
      T('<button type="button" class="btn btn-ghost" data-close>إغلاق</button>') +
      '<button type="button" class="btn btn-primary" data-publish-now' + (names ? '' : ' disabled') + '>' + icon('up') + T('نشر الآن</button>'), { small: true });
  }
  /** Exercise that is on the site but not on this device: copy it here so it can be edited. */
  async function recFromSite(id) {
    const ex = SITE && SITE.byId[id];
    if (!ex) return null;
    const get = async u => { try { const r = await fetch(u); return r.ok ? await r.blob() : null; } catch (e) { return null; } };
    const isFile = u => u && !/^https?:/i.test(u) && !S.youtubeId(u);
    return {
      id: ex.id, joint: ex.joint, name_ar: ex.name_ar, name_en: ex.name_en || '', steps_ar: ex.steps_ar || [],
      defaults: ex.defaults || {}, youtube: ex.youtube || (S.youtubeId(ex.video || '') ? ex.video : ''),
      image: isFile(ex.image) ? await get(ex.image) : null, imageAuto: false,
      video: isFile(ex.video) ? await get(ex.video) : null,
      created: ex.updated || Date.now(), updated: ex.updated || 0
    };
  }

  function requireName() {
    const inp = $('#pName');
    if (state.patient.name.trim()) return true;
    inp.classList.add('invalid');
    inp.focus();
    inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast(T('اكتب اسم المريض أول'));
    return false;
  }
  function busy(on, text) {
    $('#busy').hidden = !on;
    if (text) $('#busyText').textContent = text;
  }

  let lastPdf = null;
  async function sendPdf() {
    if ((!state.selected.length && !guidesCount()) || !requireName()) return;
    save(); sentPending = true;
    busy(true, T('جاري تجهيز ملف الـ PDF…'));
    try {
      const prog = program();
      const res = await I18N.arabic(() => S.buildPdf(prog, LIB));
      lastPdf = res;
      busy(false);
      const canShare = !!(navigator.canShare && navigator.canShare({ files: [res.file] }));
      const kb = Math.max(1, Math.round(res.blob.size / 1024));
      const body =
        '<div class="share-preview"><div class="ico">' + icon('pdf') + '</div><div class="meta"><strong>' + esc(res.filename) + '</strong>' +
        '<span>' + res.pages + (res.pages === 1 ? T(' صفحة') : res.pages === 2 ? T(' صفحتين') : T(' صفحات')) + ' · ' + (kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB') + '</span></div></div>' +
        '<div class="share-btns">' +
        (canShare ? '<button type="button" class="btn btn-wa btn-block" data-pdf-share>' + icon('wa') + T('مشاركة على واتساب</button>') : '') +
        '<button type="button" class="btn ' + (canShare ? 'btn-ghost' : 'btn-wa') + ' btn-block" data-pdf-download>' +
        (canShare ? icon('download') + T('تنزيل الملف') : icon('wa') + T('تنزيل الملف وفتح واتساب')) + '</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-pdf-view>' + icon('eye') + T('معاينة الملف</button>') +
        '</div>' +
        (canShare ? T('<p class="note-muted">بتفتح قائمة المشاركة، اختار واتساب وبعدين المريض.</p>')
          : T('<p class="note-muted">على الكمبيوتر: بينزل الملف وبيفتح واتساب برسالة جاهزة، وبعدين اسحب الملف للمحادثة.</p>')) + videosBlock(false) + fileNote();
      modal.open(T('ملف الـ PDF جاهز'), body, '', { small: true });
    } catch (e) {
      sentPending = false;
      console.error(e);
      busy(false);
      toast(T('صار خطأ بتجهيز الملف، جرّب مرة ثانية'));
    }
  }
  const kidsProg = () => S.isKidsProgram(state.selected, LIB ? LIB.byId : {});
  function pdfMessage() {
    if (kidsProg()) return 'مرحبا! مرفق برنامج تمارين البطل ' + state.patient.name.trim() + ' 🌟 من ' + S.CFG.centerNameAr + '.';
    return 'مرحبا ' + state.patient.name.trim() + '، مرفق برنامج تمارينك من ' + S.CFG.centerNameAr + '.';
  }
  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  function patientUrl() {
    return S.siteBase() + 'patient.html#' + S.encodeProgram(program());
  }
  function linkMessage(url) {
    if (kidsProg()) return 'مرحبا! هذا برنامج تمارين البطل ' + state.patient.name.trim() + ' 🌟 من ' + S.CFG.centerNameAr + ':\n' + url;
    return 'مرحبا ' + state.patient.name.trim() + '، هذا برنامج تمارينك من ' + S.CFG.centerNameAr + ':\n' + url;
  }
  function longNote() {
    const n = state.selected.filter(s => { const ex = LIB.byId[s.id]; return ex && ex.custom && !isPublished(ex); }).length;
    if (!n) return '';
    return T('<p class="note-muted">الرابط أطول لأن فيه ') + countText(n) + T(' مش مثبتة على الموقع. ') +
      T('<button type="button" class="linkish" data-open-publish>انشرها على الموقع</button></p>');
  }
  function sendLink() {
    if ((!state.selected.length && !guidesCount()) || !requireName()) return;
    if (!S.siteBase()) { openSiteSettings(true); return; }
    save(); sentPending = true;
    const url = patientUrl();
    const body =
      '<div class="share-preview"><div class="ico link">' + icon('link') + T('</div><div class="meta"><strong>صفحة تمارين ') + esc(state.patient.name) + '</strong>' +
      '<span>' + state.selected.length + T(' تمارين · الرابط فيه البرنامج كامل</span></div></div>') +
      '<div class="share-btns">' +
      '<a class="btn btn-wa btn-block" target="_blank" rel="noopener" href="' + esc(S.waLink(linkMessage(url), state.patient.phone)) + '">' + icon('wa') + T('إرسال على واتساب</a>') +
      '<button type="button" class="btn btn-ghost btn-block" data-copy-link>' + icon('copy') + T('نسخ الرابط</button>') +
      '<a class="btn btn-ghost btn-block" target="_blank" rel="noopener" href="' + esc(url) + '">' + icon('eye') + T('معاينة صفحة المريض</a>') +
      '</div>' +
      '<p class="note-muted">' + (state.patient.phone ? T('رح تنفتح محادثة المريض مباشرة.') : T('بيفتح واتساب برسالة جاهزة، واختار المريض.')) +
      '</p>' + longNote() + videosBlock(true) + fileNote();
    modal.open(T('رابط المريض جاهز'), body, '', { small: true });
  }

  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* ignore */ }
      ta.remove(); return ok;
    }
  }

  function newProgram() {
    modal.open(T('برنامج جديد'),
      T('<p style="margin:0">رح تنمسح كل التمارين المختارة وبيانات المريض. متأكد؟</p>'),
      T('<button type="button" class="btn btn-ghost" data-close>إلغاء</button>') +
      '<button type="button" class="btn btn-danger-soft" data-confirm-new>' + icon('new') + T('نعم، ابدأ من جديد</button>'), { small: true });
  }


  /* ======================= Own exercise library (saved on this device) ======================= */
  const objectUrls = [];
  let userLibOk = true;
  function objUrl(blob) { const u = URL.createObjectURL(blob); objectUrls.push(u); return u; }

  async function buildLibrary() {
    const base = await S.loadLibrary();
    let recs = [];
    try { recs = await S.userLib.all(); userLibOk = true; } catch (e) { console.warn(e); userLibOk = false; }
    objectUrls.splice(0).forEach(u => URL.revokeObjectURL(u));
    // Local copies the site already has (same or newer version, e.g. published from here or another device) are removed.
    const siteById = {};
    base.exercises.forEach(e => { siteById[e.id] = e; });
    // The site wins whenever its copy is the same or newer (e.g. updated from another device or by the clinic team).
    const stale = recs.filter(r => siteById[r.id] && (siteById[r.id].updated || 0) >= (r.pubAt === r.updated ? (r.updated || 0) : (r.updated || 0) + 1) ||
      (siteById[r.id] && (siteById[r.id].updated || 0) > (r.updated || 0)) ||
      // Exercises the clinic adds to the site directly: a change that never reached the site (this device can't publish) is dropped.
      (siteById[r.id] && !/^c-/.test(r.id) && !canPublish()));
    if (stale.length) {
      await Promise.all(stale.map(r => S.userLib.del(r.id).catch(() => {})));
      recs = recs.filter(r => !stale.includes(r));
    }
    // Deletions that the live site already reflects are done.
    const dels = pendingDeletes();
    const delsLeft = dels.filter(d => !(d.pub && !siteById[d.id]) && !(siteById[d.id] && (siteById[d.id].updated || 0) > (d.at || 0)) &&
      !(siteById[d.id] && !/^c-/.test(d.id) && !canPublish()));
    if (delsLeft.length !== dels.length) store.set(DEL_KEY, delsLeft);
    const hidden = new Set(delsLeft.map(d => d.id));
    const mine = recs.map(r => ({
      id: r.id, joint: r.joint, custom: true, updated: r.updated || 0, pubAt: r.pubAt,
      name_ar: r.name_ar, name_en: r.name_en || '', steps_ar: r.steps_ar || [],
      defaults: r.defaults || {},
      image: r.image ? objUrl(r.image) : '',
      youtube: r.youtube || '',
      videoBlob: r.video || null,
      video: r.youtube || (r.video ? objUrl(r.video) : '')
    }));
    SITE = base;
    const mineIds = new Set(mine.map(m => m.id));
    // An exercise published to the site AND still on this device: the device copy wins (it may be newer).
    const exercises = base.exercises.filter(e => !mineIds.has(e.id) && !hidden.has(e.id)).map(e => Object.assign({ site: true }, e))
      .concat(mine.filter(e => !hidden.has(e.id)));
    const byId = {};
    exercises.forEach(e => { byId[e.id] = e; });
    return { joints: base.joints, exercises, byId };
  }
  async function reloadLibrary() {
    LIB = await buildLibrary();
    state.selected = state.selected.filter(s => LIB.byId[s.id]);
    save(); renderChart(); renderPanel(); updateCount();
    if (reviewOpen()) renderSelList();
  }

  /* ----- Add / edit exercise form ----- */
  let form = null;
  const DEF_DEFAULTS = { sets: 3, reps: 10, hold: 0, rest: 30, perDay: 1, side: 'affected' };
  const mb = b => (b.size / 1048576).toFixed(1) + ' MB';

  async function openExerciseForm(id, joint) {
    if (!userLibOk) { toast(T('المتصفح ما بيسمح بالحفظ (جرّب تطلع من وضع التصفح الخفي)'), 4000); return; }
    let rec = id ? await S.userLib.get(id) : null;
    if (id && !rec) {
      busy(true, T('جاري تحميل التمرين…'));
      rec = await recFromSite(id);
      busy(false);
      if (!rec) { toast(T('ما لقينا التمرين')); return; }
    }
    form = {
      id: id || null,
      joint: rec ? rec.joint : (joint || ''),
      image: rec ? rec.image : null,
      imageAuto: rec ? !!rec.imageAuto : false,
      video: rec ? rec.video : null,
      defaults: Object.assign({}, DEF_DEFAULTS, rec && rec.defaults),
      previews: []
    };
    const jointPills = JOINT_ORDER.map(j =>
      '<button type="button" data-ef-joint="' + j + '" aria-pressed="' + (form.joint === j) + '">' + esc(jName(j)) + '</button>').join('');
    const kidsPills = KIDS_ORDER.map(j =>
      '<button type="button" data-ef-joint="' + j + '" aria-pressed="' + (form.joint === j) + '">' + KIDS[j].icon + ' ' + esc(jName(j)) + '</button>').join('');
    const step = (f, label, min, max, st) =>
      '<div class="num-field"><label for="ef-' + f + '">' + label + '</label><div class="stepper">' +
      '<button type="button" data-efstep="' + f + '" data-d="' + st + T('" aria-label="زيادة">+</button>') +
      '<input id="ef-' + f + '" type="number" inputmode="numeric" min="' + min + '" max="' + max + '" value="' + form.defaults[f] + '" data-effield="' + f + '">' +
      '<button type="button" data-efstep="' + f + '" data-d="-' + st + T('" aria-label="إنقاص">−</button></div></div>');
    const body =
      '<div class="stack ef">' +
      T('<div class="opt-row"><span class="lbl">المفصل *</span><div class="pills" id="efJoints">') + jointPills + '</div></div>' +
      '<div class="opt-row ef-kids"><span class="lbl">' + T('🎈 أو قسم الأطفال') + '</span><div class="pills">' + kidsPills + '</div></div>' +
      T('<div class="field"><label for="efName">اسم التمرين بالعربي *</label><input class="input" id="efName" placeholder="مثلاً: رفع الرجل وهي مستقيمة" value="') + esc(rec ? rec.name_ar : '') + '"></div>' +
      T('<div class="field"><label for="efNameEn">الاسم بالإنجليزي <span class="hint">(اختياري)</span></label><input class="input" id="efNameEn" dir="ltr" style="text-align:right" placeholder="Straight Leg Raise" value="') + esc(rec ? rec.name_en : '') + '"></div>' +
      T('<div class="field"><label for="efSteps">طريقة العمل <span class="hint">(كل خطوة بسطر، اختياري)</span></label>') +
      T('<textarea class="textarea" id="efSteps" rows="4" placeholder="استلقِ على ظهرك&#10;شدّ عضلة الفخذ&#10;ارفع الرجل وثبّت&#10;نزّلها ببطء">') + esc(rec ? (rec.steps_ar || []).join('\n') : '') + '</textarea></div>' +
      T('<div class="opt-row"><span class="lbl">الفيديو والصورة</span><div class="ef-media" id="efMedia"></div></div>') +
      T('<div class="field"><label for="efYt">أو رابط يوتيوب <span class="hint">(اختياري)</span></label>') +
      '<input class="input" id="efYt" dir="ltr" style="text-align:right" inputmode="url" placeholder="https://youtu.be/..." value="' + esc(rec ? rec.youtube : '') + '">' +
      T('<span class="hint">فيديو يوتيوب (Unlisted) بيطلع للمريض جوّا صفحة الرابط. الفيديو المرفوع من جهازك بتبعته للمريض على واتساب مع البرنامج.</span></div>') +
      T('<div class="opt-row"><span class="lbl">القيم الافتراضية</span><div class="num-grid">') +
      step('sets', T('الجولات'), 1, 20, 1) + step('reps', T('التكرارات'), 1, 100, 1) +
      step('hold', T('التثبيت (ث)'), 0, 300, 5) + step('rest', T('الراحة (ث)'), 0, 600, 15) + '</div></div>' +
      '<div class="two-opts">' +
      T('<div class="opt-row"><span class="lbl">كم مرة باليوم</span><div class="pills">') + [1, 2, 3].map(v =>
        '<button type="button" data-ef-perday="' + v + '" aria-pressed="' + (Number(form.defaults.perDay) === v) + '">' + v + '</button>').join('') + '</div></div>' +
      T('<div class="opt-row"><span class="lbl">الجهة</span><div class="pills">') + SIDE_OPTIONS.map(([v, l]) =>
        '<button type="button" data-ef-side="' + v + '" aria-pressed="' + (form.defaults.side === v) + '">' + T(l) + '</button>').join('') + '</div></div>' +
      '</div></div>';
    const foot = (id ? '<button type="button" class="btn btn-danger-soft" data-ef-delete style="flex:0 0 auto">' + icon('trash') + T('حذف</button>') : '') +
      '<button type="button" class="btn btn-primary" data-ef-save>' + icon('check') + (id ? T('حفظ التعديلات') : T('حفظ التمرين')) + '</button>';
    modal.open(id ? T('تعديل التمرين') : T('تمرين جديد'), body, foot);
    renderFormMedia();
  }

  function renderFormMedia() {
    const box = $('#efMedia');
    if (!box || !form) return;
    form.previews.splice(0).forEach(u => URL.revokeObjectURL(u));
    const prev = b => { const u = URL.createObjectURL(b); form.previews.push(u); return u; };
    const pick = (kind, ic, title, sub, accept) =>
      '<label class="ef-pick">' + icon(ic) + '<b>' + title + '</b><span>' + sub + '</span>' +
      '<input type="file" class="sr-only" accept="' + accept + '" data-ef-file="' + kind + '"></label>';
    const actions = (kind, accept) => '<div class="ef-slot-actions">' +
      '<label class="btn btn-ghost btn-sm">' + icon('new') + T('تغيير<input type="file" class="sr-only" accept="') + accept + '" data-ef-file="' + kind + '"></label>' +
      '<button type="button" class="btn btn-danger-soft btn-sm" data-ef-clear="' + kind + '">' + icon('trash') + T('شيل</button></div>');
    let html = '<div class="ef-slot">';
    html += form.video
      ? '<div class="ef-prev"><video src="' + prev(form.video) + '" controls playsinline muted preload="metadata"></video></div>' +
        T('<div class="ef-meta">فيديو · ') + mb(form.video) + (form.video.size > 60 * 1048576 ? T(' <b class="warn">كبير، الأفضل تضغطه</b>') : '') + '</div>' +
        actions('video', 'video/*')
      : pick('video', 'video', T('فيديو التمرين'), T('صوّر أو اختار من المعرض'), 'video/*');
    html += '</div><div class="ef-slot">';
    html += form.image && !(form.imageAuto && form.video === null)
      ? '<div class="ef-prev"><img src="' + prev(form.image) + '" alt=""></div>' +
        '<div class="ef-meta">' + (form.imageAuto ? T('صورة مأخوذة من الفيديو') : T('صورة')) + '</div>' + actions('image', 'image/*')
      : pick('image', 'image', T('صورة التمرين'), form.video ? T('إذا ما اخترت، بناخد صورة من الفيديو') : T('بتطلع بالـ PDF'), 'image/*');
    html += '</div>';
    box.innerHTML = html;
  }

  async function saveExerciseForm() {
    const nameEl = $('#efName');
    const name = nameEl.value.trim();
    if (!form.joint) { toast(T('اختار المفصل')); $('#efJoints').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (!name) { nameEl.classList.add('invalid'); nameEl.focus(); toast(T('اكتب اسم التمرين')); return; }
    const yt = $('#efYt').value.trim();
    if (yt && !S.youtubeId(yt)) { $('#efYt').classList.add('invalid'); $('#efYt').focus(); toast(T('رابط يوتيوب مش صحيح')); return; }
    busy(true, T('جاري حفظ التمرين…'));
    try {
      let image = form.image, imageAuto = form.imageAuto;
      if (image instanceof File) { image = await S.userLib.shrinkImage(image); imageAuto = false; }
      if ((!image || imageAuto) && form.video && form.videoChanged) { image = await S.userLib.videoPoster(form.video); imageAuto = !!image; }
      if (!image && form.video) { image = await S.userLib.videoPoster(form.video); imageAuto = !!image; }
      if (imageAuto && !form.video) { image = null; imageAuto = false; }
      const old = form.id ? ((await S.userLib.get(form.id)) || (SITE && SITE.byId[form.id]) || null) : null;
      const rec = {
        id: form.id || S.userLib.newId(),
        joint: form.joint,
        name_ar: name,
        name_en: $('#efNameEn').value.trim(),
        steps_ar: $('#efSteps').value.split('\n').map(x => x.trim()).filter(Boolean),
        defaults: Object.assign({}, form.defaults),
        youtube: yt,
        image: image || null,
        imageAuto,
        video: form.video || null,
        created: (old && old.created) || Date.now(),
        updated: Date.now()
      };
      await S.userLib.put(rec);
      await reloadLibrary();
      busy(false);
      modal.close();
      if (canPublish()) publishNow({ auto: true });
      else { toast(old ? T('انحفظت التعديلات ✓') : T('انضاف التمرين ✓')); setTimeout(openPublish, 500); }
    } catch (e) {
      console.error(e);
      busy(false);
      toast(e && e.name === 'QuotaExceededError' ? T('ما في مساحة كافية على الجهاز') : T('ما قدرنا نحفظ التمرين، جرّب مرة ثانية'), 4000);
    }
  }

  /* ----- Library menu: templates + backup ----- */
  async function openLibraryMenu() {
    const mine = LIB ? LIB.exercises.filter(e => e.custom).length : 0;
    const tpls = store.get(TPL_KEY, []).length;
    let usage = '';
    try {
      const est = await navigator.storage.estimate();
      if (est && est.usage) usage = T(' · مستخدم ') + (est.usage / 1048576).toFixed(0) + ' MB';
    } catch (e) { /* ignore */ }
    const body =
      '<div class="menu-list">' +
      '<button type="button" class="menu-row" data-new-ex-menu>' + icon('plus') + T('<div><strong>تمرين جديد</strong><span>اسم، خطوات، صورة وفيديو</span></div></button>') +
      '<button type="button" class="menu-row" data-open-site>' + icon('link') + T('<div><strong>رابط الموقع للمرضى</strong><span class="en">') +
        esc(S.siteBase() || T('لسا مش محدد')) + '</span></div></button>' +
      '<button type="button" class="menu-row" data-open-publish>' + icon('up') + T('<div><strong>نشر على الموقع</strong><span>') +
        (!canPublish() ? T('عشان تمارينك تطلع بكل الأجهزة') : pendingCount() ? pendingCount() + T(' تغييرات لسا مش منشورة') : T('كل تمارينك منشورة ✓')) + '</span></div></button>' +
      '<button type="button" class="menu-row" data-pat-list>' + icon('user') + T('<div><strong>ملفات المرضى</strong><span>') + (loadPatients().length ? loadPatients().length + T(' ملفات · على هاد الجهاز بس') : T('بيانات المرضى وبرامجهم')) + '</span></div></button>' +
      '<button type="button" class="menu-row" data-open-tracker>' + icon('eye') + '<div><strong>متابعة فتح الروابط</strong><span>' + (trackerUrl() ? 'مفعّلة ✓' : 'اعرف متى المريض فتح رابط تمارينه') + '</span></div></button>' +
      '<button type="button" class="menu-row" data-open-tpl>' + icon('folder') + T('<div><strong>القوالب المحفوظة</strong><span>') + (tpls ? tpls + T(' قوالب') : T('ما في قوالب لسا')) + '</span></div></button>' +
      '</div>' +
      '<div class="backup-box">' +
      '<strong>' + icon('save') + T('نسخة احتياطية لمكتبتك</strong>') +
      T('<p>تمارينك (') + countText(mine) + usage + T(') محفوظة على هاد الجهاز وهاد المتصفح بس. نزّل نسخة احتياطية كل فترة، وبتقدر ترجّعها على أي جهاز ثاني.</p>') +
      '<div class="review-actions">' +
      '<button type="button" class="btn btn-soft btn-sm" data-backup' + (mine ? '' : ' disabled') + '>' + icon('download') + T('تنزيل نسخة احتياطية</button>') +
      '<label class="btn btn-ghost btn-sm">' + icon('upload') + T('استرجاع من نسخة<input type="file" class="sr-only" accept=".json,application/json" data-restore></label>') +
      '</div></div>';
    modal.open(T('مكتبتي'), body, '', { small: true });
  }

  /* ----- Videos picked from this device (they can't travel inside a link) ----- */
  function localVideos() {
    return state.selected.map((s, i) => ({ i, ex: LIB.byId[s.id] }))
      .filter(o => o.ex && o.ex.custom && o.ex.videoBlob && !o.ex.youtube && !isPublished(o.ex));
  }
  function videosBlock(isLink) {
    const v = localVideos();
    if (!v.length) return '';
    return '<div class="vid-box">' + icon('video') + '<div><strong>' + (v.length === 1 ? T('فيديو واحد') : v.length + T(' فيديوهات')) + T(' من جهازك</strong>') +
      '<span>' + (isLink ? T('الفيديو المرفوع من جهازك ما بيدخل بالرابط. ابعته للمريض بنفس المحادثة:') : T('ابعت فيديوهات التمارين للمريض بنفس المحادثة:')) + '</span>' +
      '<button type="button" class="btn btn-wa btn-sm" data-share-videos>' + icon('wa') + T('إرسال الفيديوهات</button></div></div>');
  }
  async function shareVideos() {
    const files = localVideos().map(o => {
      const b = o.ex.videoBlob;
      const ext = (b.type.split('/')[1] || 'mp4').replace('quicktime', 'mov').replace(/;.*/, '');
      const clean = o.ex.name_ar.replace(/[\\/:*?"<>|#%]+/g, '').replace(/\s+/g, '-');
      return new File([b], (o.i + 1) + '-' + clean + '.' + ext, { type: b.type || 'video/mp4' });
    });
    if (navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files, text: 'فيديوهات تمارينك من ' + S.CFG.centerNameAr }); }
      catch (err) { if (err && err.name !== 'AbortError') toast(T('ما زبطت المشاركة. جرّب ترسلهم واحد واحد')); }
    } else {
      files.forEach((f, k) => setTimeout(() => downloadBlob(f, f.name), k * 400));
      toast(T('نزلوا الفيديوهات. اسحبهم لمحادثة واتساب'), 4000);
    }
  }

  /** Clicks inside the modal that belong to the library features. Returns true if handled. */
  function handleLibraryClick(e) {
    let b;
    if ((b = e.target.closest('[data-ef-joint]'))) {
      form.joint = b.dataset.efJoint;
      (b.closest('.ef') || b.parentNode).querySelectorAll('[data-ef-joint]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    } else if ((b = e.target.closest('[data-efstep]'))) {
      const f = b.dataset.efstep;
      form.defaults[f] = clampField(f, Number(form.defaults[f]) + Number(b.dataset.d));
      $('#ef-' + f).value = form.defaults[f];
    } else if ((b = e.target.closest('[data-ef-perday]'))) {
      form.defaults.perDay = Number(b.dataset.efPerday);
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    } else if ((b = e.target.closest('[data-ef-side]'))) {
      form.defaults.side = b.dataset.efSide;
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    } else if ((b = e.target.closest('[data-ef-clear]'))) {
      if (b.dataset.efClear === 'video') { form.video = null; form.videoChanged = true; }
      else { form.image = null; form.imageAuto = false; }
      renderFormMedia();
    } else if (e.target.closest('[data-ef-save]')) {
      saveExerciseForm();
    } else if (e.target.closest('[data-ef-delete]')) {
      const id = form.id;
      modal.open(T('حذف التمرين'), T('<p style="margin:0">رح ينحذف «') + esc($('#efName').value || LIB.byId[id].name_ar) +
        T('» من مكتبتك ومن الموقع مع الصورة والفيديو. الروابط اللي بعتّها للمرضى قبل بتضل تفتح، بس بدون هاد التمرين إذا كان منشور.</p>'),
        '<button type="button" class="btn btn-ghost" data-edit-ex="' + id + T('">إلغاء</button>') +
        '<button type="button" class="btn btn-danger-soft" data-ef-delete-yes="' + id + '">' + icon('trash') + T('نعم، احذف</button>'), { small: true });
    } else if ((b = e.target.closest('[data-ef-delete-yes]'))) {
      const id = b.dataset.efDeleteYes;
      if (SITE && SITE.byId[id]) store.set(DEL_KEY, pendingDeletes().filter(d => d.id !== id).concat([{ id, pub: false, at: Date.now() }]));
      S.userLib.del(id).catch(() => {}).then(reloadLibrary).then(() => {
        modal.close();
        if (canPublish()) publishNow({ auto: true }); else toast(T('انحذف التمرين'));
      });
    } else if ((b = e.target.closest('[data-edit-ex]'))) {
      openExerciseForm(b.dataset.editEx);
    } else if (e.target.closest('[data-new-ex-menu]')) {
      openExerciseForm(null, panelMode.type === 'joint' ? panelMode.joint : '');
    } else if (e.target.closest('[data-open-site]')) {
      openSiteSettings(false);
    } else if ((b = e.target.closest('[data-site-save]'))) {
      const inp = $('#siteUrl');
      const u = S.normalizeSiteUrl(inp.value);
      if (!u || /claude\.ai|claudeusercontent/i.test(u)) { inp.classList.add('invalid'); inp.focus(); toast(T('اكتب رابط موقعك (مثلاً على GitHub Pages)')); return true; }
      store.set('support.siteUrl', u);
      updateBanner();
      toast(T('انحفظ رابط الموقع'));
      if (b.dataset.siteSave === 'link') { modal.close(); setTimeout(sendLink, 300); } else modal.close();
    } else if (e.target.closest('[data-open-publish]')) {
      openPublish();
    } else if (e.target.closest('[data-publish-now]')) {
      publishNow();
    } else if (e.target.closest('[data-gh-forget]')) {
      S.publisher.setToken('');
      openPublish();
    } else if ((b = e.target.closest('[data-gh-save]'))) {
      const inp = $('#ghToken');
      const t = inp.value.trim();
      if (!t) { inp.classList.add('invalid'); inp.focus(); return true; }
      b.disabled = true;
      busy(true, T('جاري تجربة المفتاح…'));
      S.publisher.testToken(t).then(res => {
        busy(false); b.disabled = false;
        if (!res.ok) {
          inp.classList.add('invalid');
          toast(res.reason === 'bad' ? T('المفتاح غلط أو منتهي') : res.reason === 'perm' ? T('المفتاح ما إله صلاحية كتابة (Contents: Read and write)')
            : res.reason === 'repo' ? T('المفتاح مش مربوط بمستودع الموقع. اختاره من Only select repositories') : T('ما قدرنا نتصل، تأكد من الإنترنت'), 5000);
          return;
        }
        S.publisher.setToken(t);
        toast(T('تم الربط ✓'));
        modal.close();
        if (pendingCount()) setTimeout(() => publishNow(), 350);
      });
    } else if (e.target.closest('[data-open-tpl]')) {
      openTemplates();
    } else if (e.target.closest('[data-backup]')) {
      busy(true, T('جاري تجهيز النسخة الاحتياطية…'));
      S.userLib.exportBlob().then(blob => {
        busy(false);
        downloadBlob(blob, 'support-exercises-backup-' + S.todayISO() + '.json');
        toast(T('نزلت النسخة الاحتياطية'));
      }).catch(err => { console.error(err); busy(false); toast(T('ما زبط تجهيز النسخة')); });
    } else if (e.target.closest('[data-share-videos]')) {
      shareVideos();
    } else {
      return false;
    }
    return true;
  }

  /* ----- Public site address (where patient links point) ----- */
  function openSiteSettings(fromLink) {
    const cur = store.get('support.siteUrl', '') || S.CFG.siteUrl || '';
    const body =
      (fromLink ? T('<p style="margin:0 0 12px"><b>رابط المريض لازم يفتح من موقعك العام</b>، مش من Claude. ارفع البرنامج على GitHub Pages مرة وحدة (خطوات بسيطة بالـ README)، وبعدين اكتب رابط الموقع هون.</p>') : '') +
      T('<div class="field"><label for="siteUrl">رابط موقعك</label>') +
      '<input class="input" id="siteUrl" dir="ltr" inputmode="url" placeholder="https://username.github.io/support" value="' + esc(cur) + '" data-autofocus>' +
      T('<span class="hint">المريض بيفتح صفحته من هاد الرابط بدون أي تسجيل، ويشوف تمارينه بس. واجهة المعالج ما بتنفتحله.</span></div>') +
      (S.isPublicHost() ? T('<p class="url-ok">البرنامج مفتوح هلأ من موقع عام، فالرابط بيشتغل تلقائياً حتى لو تركت الخانة فاضية.</p>') : '');
    const foot = '<button type="button" class="btn btn-primary" data-site-save="' + (fromLink ? 'link' : '') + '">' + icon('check') + T('حفظ</button>');
    modal.open(T('رابط الموقع للمرضى'), body, foot, { small: true });
  }
  function updateBanner() {
    const el = $('#previewBanner');
    if (!el) return;
    const show = !S.siteBase();
    el.hidden = !show;
    if (show) el.innerHTML = T('هاي نسخة تجريبية. عشان روابط المرضى تفتح عندهم بدون Claude، ارفع البرنامج على GitHub Pages و<button type="button" data-open-site>حط رابط الموقع</button>');
  }

  function bindLibrary() {
    updateBanner();
    $('#previewBanner').addEventListener('click', e => { if (e.target.closest('[data-open-site]')) openSiteSettings(false); });
    const m = $('#modal');
    m.addEventListener('change', async e => {
      const inp = e.target;
      if (inp.matches('[data-ef-file]') && inp.files && inp.files[0]) {
        const f = inp.files[0];
        if (inp.dataset.efFile === 'video') {
          form.video = f; form.videoChanged = true;
          if (form.imageAuto) form.image = null;
        } else { form.image = f; form.imageAuto = false; }
        renderFormMedia();
      } else if (inp.matches('[data-pat-restore]') && inp.files && inp.files[0]) {
        restorePatients(inp.files[0]);
      } else if (inp.matches('[data-restore]') && inp.files && inp.files[0]) {
        busy(true, T('جاري الاسترجاع…'));
        try {
          const n = await S.userLib.importFile(inp.files[0]);
          await reloadLibrary();
          busy(false); modal.close(); toast(T('ترجّع ') + countText(n));
        } catch (err) { console.error(err); busy(false); toast(T('الملف مش نسخة احتياطية صحيحة'), 4000); }
      }
    });
    m.addEventListener('input', e => {
      const inp = e.target;
      if (inp.matches('[data-pat-search]')) { patQ = inp.value; $('#patList').innerHTML = patRows(); return; }
      if (inp.matches('[data-effield]') && inp.value !== '') form.defaults[inp.dataset.effield] = clampField(inp.dataset.effield, inp.value);
      if (inp.classList.contains('invalid')) inp.classList.remove('invalid');
    });
  }

  /* ======================= Patient files (kept on this device only, never uploaded) ======================= */
  const PAT_KEY = 'support.patients';
  const loadPatients = () => { const l = store.get(PAT_KEY, []); return Array.isArray(l) ? l : []; };
  function savePatients(list) { store.set(PAT_KEY, list); }
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const GENDERS = [['m', T('ذكر')], ['f', T('أنثى')]];
  const genderText = g => (GENDERS.find(x => x[0] === g) || [0, ''])[1];
  const digits = s => String(s || '').replace(/\D/g, '');
  const clone = o => JSON.parse(JSON.stringify(o));
  function findPatient(id, list) { return (list || loadPatients()).find(p => p.id === id); }
  function progCountText(pr) {
    const n = (pr.selected || []).length, g = (pr.guides || []).length;
    return [n ? countText(n) : '', g ? (g === 1 ? T('إرشاد واحد') : g + T(' إرشادات')) : ''].filter(Boolean).join(' · ') || T('فاضي');
  }
  function patMeta(p) {
    return [p.age ? p.age + T(' سنة') : '', genderText(p.gender), p.dx || ''].filter(Boolean).join(' · ');
  }

  /** Keep the open program saved inside its patient's file (called on every save). */
  function syncToFile() {
    if (!state.patientId) return;
    const list = loadPatients();
    const p = list.find(x => x.id === state.patientId);
    if (!p) { state.patientId = null; state.programId = null; return; }
    p.programs = p.programs || [];
    let pr = state.programId && p.programs.find(x => x.id === state.programId);
    if (!pr) {
      if (!state.selected.length && !guidesCount()) return;
      pr = { id: uid('r'), created: Date.now() };
      p.programs.unshift(pr);
      state.programId = pr.id;
    }
    pr.date = state.patient.date || S.todayISO();
    pr.note = state.patient.note || '';
    pr.selected = clone(state.selected);
    pr.guides = clone(state.guides.filter(g => String(g.text || '').trim()));
    pr.updated = Date.now();
    if (!p.phone && state.patient.phone) p.phone = state.patient.phone.trim();
    p.updated = Date.now();
    savePatients(list);
  }
  /** Before sending: make sure this program sits in a patient file (finds or creates the file). */
  function ensureFile() {
    if (state.patientId && findPatient(state.patientId)) { save(); return; }
    const list = loadPatients();
    const name = state.patient.name.trim();
    const nf = state.newFile || {};
    let p = list.find(x => x.name.trim() === name && digits(x.phone) === digits(state.patient.phone));
    if (!p) {
      p = { id: uid('p'), name, phone: (state.patient.phone || '').trim(), gender: '', age: '', dx: '', created: Date.now(), updated: Date.now(), programs: [] };
      if (kidsProg()) p.kid = true;
      list.push(p);
      justCreated = p.id;
    }
    ['gender', 'age', 'dx'].forEach(k => { if (nf[k] && !p[k]) p[k] = String(nf[k]).trim(); });
    savePatients(list);
    state.patientId = p.id; state.programId = null; state.newFile = null; newFileOpen = false;
    save(); renderPatLink();
  }
  let justCreated = null;
  let newFileOpen = false;
  /** Line inside the send windows: the file that was opened for this patient, with a shortcut to complete it. */
  function fileNote() {
    const p = state.patientId && findPatient(state.patientId);
    if (!p) return '';
    const missing = !p.gender || !p.age || !p.dx;
    const fresh = justCreated === p.id;
    justCreated = null;
    if (!fresh && !missing) return '';
    return '<div class="file-note">' + icon('folder') + '<span class="grow">' + (fresh ? 'انحفظ البرنامج بملف جديد لـ <b>' + esc(p.name) + '</b>' : 'البرنامج محفوظ بملف <b>' + esc(p.name) + '</b>') +
      (missing ? '<small>كمّل بياناته: الجنس، العمر، التشخيص</small>' : '') + '</span>' +
      (missing ? '<button type="button" class="btn btn-soft btn-sm" data-pat-edit="' + p.id + '">' + icon('edit') + 'كمّل الملف</button>' : '') + '</div>';
  }
  function renderPatLink() {
    const box = $('#patLink');
    if (!box) return;
    const p = state.patientId && findPatient(state.patientId);
    box.innerHTML = p
      ? '<div class="pat-link on">' + icon('folder') + T('<span class="grow">ملف المريض: <strong>') + esc(p.name) + T('</strong><small>البرنامج بينحفظ بملفه تلقائياً</small></span>') +
        '<button type="button" class="btn btn-ghost btn-sm" data-pat-open="' + p.id + T('">فتح الملف</button></div>')
      : '<div class="pat-link">' + icon('folder') + '<span class="grow">' + T('مريض جديد؟') + '<small>' + T('اختاره من الملفات، أو عبّي بياناته تحت واكبس «إضافة إلى ملفات المرضى»') + '</small></span>' +
        T('<span class="pl-btns"><button type="button" class="btn btn-soft btn-sm" data-pat-list>ملفات المرضى</button></span></div>');
    renderExtra();
  }
  /** Optional file details (gender, age, diagnosis) on the review page: edit the linked file, or wait for the new one. */
  function extraSource() {
    const p = state.patientId && findPatient(state.patientId);
    return p ? { gender: p.gender || '', age: p.age || '', dx: p.dx || '' } : (state.newFile || {});
  }
  function renderExtra() {
    const box = $('#pExtra'); if (!box) return;
    const v = extraSource();
    box.querySelectorAll('[data-px-gender]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pxGender === v.gender)));
    const add = $('#pxAdd'); if (add) add.hidden = !!(state.patientId && findPatient(state.patientId));
    if (document.activeElement !== $('#pAge')) $('#pAge').value = v.age || '';
    if (document.activeElement !== $('#pDx')) $('#pDx').value = v.dx || '';
  }
  function setExtra(key, val) {
    if (state.patientId && findPatient(state.patientId)) {
      const list = loadPatients(); const p = list.find(x => x.id === state.patientId);
      p[key] = String(val).trim(); p.updated = Date.now(); savePatients(list);
    } else {
      state.newFile = state.newFile || {}; state.newFile[key] = val; save();
    }
  }
  /** Typed a different name while another patient's file is open: this is a new patient, so let go of that file. */
  function detachIfOtherName() {
    const p = state.patientId && findPatient(state.patientId);
    if (!p) return;
    const name = state.patient.name.trim();
    if (name === p.name.trim()) return;
    state.patientId = null; state.programId = null; state.newFile = null;
    if (digits(state.patient.phone) === digits(p.phone)) { state.patient.phone = ''; $('#pPhone').value = ''; } // that number was the other patient's
    renderPatLink();
  }
  /** After a program was sent and its window closed: start clean for the next patient (the program stays in its file). */
  function startFresh() {
    state.selected = []; state.guides = [];
    state.patient = { name: '', date: S.todayISO(), phone: '', note: '' };
    state.patientId = null; state.programId = null; state.newFile = null;
    save(); updateCount(); renderChart(); renderPanel();
    if (reviewOpen()) renderReview();
  }
  function newFileForm() {
    const nf = state.newFile || {};
    const g = GENDERS.map(([k, l]) => '<button type="button" data-nf-gender="' + k + '" aria-pressed="' + (nf.gender === k) + '">' + T(l) + '</button>').join('');
    return '<div class="nf-box">' +
      '<p class="note-muted" style="margin:0">الاسم والرقم من الخانات تحت. كمّل باقي البيانات:</p>' +
      '<div class="nf-grid">' +
      '<div class="opt-row"><span class="lbl">الجنس</span><div class="pills">' + g + '</div></div>' +
      '<div class="field"><label for="nfAge">العمر</label><input class="input" id="nfAge" data-nf="age" type="number" inputmode="numeric" min="0" max="120" value="' + esc(nf.age || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label for="nfDx">التشخيص</label><input class="input" id="nfDx" data-nf="dx" placeholder="مثلاً: خشونة ركبة يمين" value="' + esc(nf.dx || '') + '"></div>' +
      '<div class="review-actions"><button type="button" class="btn btn-ghost btn-sm" data-nf-toggle>إلغاء</button><span style="flex:1"></span>' +
      '<button type="button" class="btn btn-green btn-sm" data-nf-save>' + icon('check') + 'حفظ الملف</button></div>' +
      '<p class="note-muted" style="margin:0">ولو ما كبست «حفظ الملف»، أول ما تبعت البرنامج بينحفظ الملف مع هاي البيانات.</p></div>';
  }
  function handleNewFileClick(e) {
    let b;
    if (e.target.closest('[data-nf-toggle]')) {
      newFileOpen = !newFileOpen; renderPatLink();
      if (newFileOpen && !state.patient.name.trim()) setTimeout(() => $('#pName').focus(), 50);
    } else if ((b = e.target.closest('[data-nf-gender]'))) {
      state.newFile = state.newFile || {};
      state.newFile.gender = state.newFile.gender === b.dataset.nfGender ? '' : b.dataset.nfGender;
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.nfGender === state.newFile.gender)));
      save();
    } else if (e.target.closest('[data-nf-save]')) {
      if (!requireName()) return true;
      ensureFile();
      toast('انحفظ ملف ' + state.patient.name.trim() + ' ✓');
    } else return false;
    return true;
  }
  function hasUnsavedDraft() { return !state.patientId && (state.selected.length || guidesCount()); }
  function refreshAll() {
    updateCount(); renderChart(); renderPanel();
    if (reviewOpen()) renderReview();
  }
  function afterModal(fn) { modal.close(); setTimeout(fn, 320); }

  let patQ = '';
  function patRows() {
    const q = norm(patQ);
    const list = loadPatients().slice().sort((a, b) => (b.updated || 0) - (a.updated || 0))
      .filter(p => !q || norm([p.name, p.phone, p.dx].join(' ')).includes(q) || digits(p.phone).includes(digits(patQ) || '#'));
    if (!list.length) {
      return '<div class="empty">' + icon('user') + '<strong>' + (patQ ? T('ما لقينا مريض بهاد الاسم') : T('لسا ما في ملفات مرضى')) + '</strong>' +
        (patQ ? '' : T('اكبس «مريض جديد»، أو ابعت برنامج لمريض وبينفتحله ملف لحاله.')) + '</div>';
    }
    return list.map(p => {
      const n = (p.programs || []).length;
      return '<button type="button" class="pat-row" data-pat-open="' + p.id + '">' +
        '<span class="pat-av' + (p.gender === 'f' ? ' f' : '') + (p.kid ? ' kid' : '') + '">' + (p.kid ? kidAvatar(p) : esc((p.name.trim()[0] || '?'))) + '</span>' +
        '<span class="grow"><strong>' + esc(p.name) + '</strong><span>' + esc(patMeta(p) || p.phone || '') + '</span></span>' +
        '<span class="pat-n">' + (n === 0 ? T('ما في برامج') : n === 1 ? T('برنامج واحد') : n === 2 ? T('برنامجين') : n + T(' برامج')) + '</span></button>';
    }).join('');
  }
  function openPatients() {
    const n = loadPatients().length;
    const body =
      '<div class="pat-top"><label class="search"><svg class="s-ico"><use href="#i-search"/></svg>' +
      T('<input type="search" data-pat-search placeholder="ابحث بالاسم أو الرقم أو التشخيص" autocomplete="off" value="') + esc(patQ) + '"></label>' +
      '<button type="button" class="btn btn-primary btn-sm" data-pat-new>' + icon('plus') + T('مريض جديد</button></div>') +
      '<button type="button" class="menu-row vis-btn" data-pat-visits>' + icon('eye') + '<div><strong>مين فتح رابط التمارين؟</strong><span>' +
        (trackerUrl() ? 'آخر المرضى اللي فتحوا روابطهم، مع الاسم والرقم' : 'فعّل المتابعة عشان تعرف متى المريض فتح الرابط') + '</span></div></button>' +
      '<div class="pat-list" id="patList">' + patRows() + '</div>' +
      '<div class="backup-box"><strong>' + icon('lock') + T('وين بتنحفظ ملفات المرضى؟</strong>') +
      T('<p>على هاد الجهاز وبهاد المتصفح بس، ورا رمز الدخول. ما بتنرفع على الموقع ولا بتوصل لحدا. ') +
      T('إذا انمسحت بيانات المتصفح بتروح، فنزّل نسخة احتياطية كل فترة، وبتقدر ترجّعها على أي جهاز ثاني.</p>') +
      '<div class="review-actions">' +
      '<button type="button" class="btn btn-soft btn-sm" data-pat-backup' + (n ? '' : ' disabled') + '>' + icon('download') + T('تنزيل نسخة احتياطية</button>') +
      '<label class="btn btn-ghost btn-sm">' + icon('upload') + T('استرجاع من نسخة<input type="file" class="sr-only" accept=".json,application/json" data-pat-restore></label>') +
      '</div></div>';
    modal.open(T('ملفات المرضى') + (n ? ' (' + n + ')' : ''), body, '');
  }
  function openPatient(id) {
    const p = findPatient(id);
    if (!p) { openPatients(); return; }
    const progs = (p.programs || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.updated || 0) - (a.updated || 0));
    const info = [
      [T('رقم التلفون'), p.phone ? '<a class="en" dir="ltr" href="tel:' + esc(digits(p.phone)) + '">' + esc(p.phone) + '</a>' : '—'],
      [T('الجنس'), esc(genderText(p.gender) || '—')],
      [T('العمر'), p.age ? esc(p.age) + T(' سنة') : '—'],
      [T('التشخيص'), p.dx ? esc(p.dx).replace(/\n/g, '<br>') : '—']
    ].map(([k, v]) => '<div class="pat-info-row"><span>' + k + '</span><b>' + v + '</b></div>').join('');
    const rows = progs.length ? progs.map(pr => {
      const names = (pr.selected || []).map(s => LIB && LIB.byId[s.id] ? exName(LIB.byId[s.id]) : '').filter(Boolean);
      const cur = pr.id === state.programId;
      return '<div class="prog-row' + (cur ? ' cur' : '') + '"><div class="grow"><strong>' + esc(S.formatDate(pr.date || '')) +
        (cur ? T(' <span class="badge-cur">مفتوح هلأ</span>') : '') + '</strong>' +
        '<span>' + esc(progCountText(pr)) + '</span>' +
        (names.length ? '<small>' + esc(names.slice(0, 3).join(T('، ')) + (names.length > 3 ? '…' : '')) + '</small>' : '') +
        '<div class="vis-line" data-visits="' + pr.id + '">' + (trackerUrl() ? '<span class="vis none">…</span>' : '') + '</div></div>' +
        '<span class="pr-act"><button type="button" class="btn btn-soft btn-sm" data-prog-open="' + p.id + ':' + pr.id + '">' + icon('edit') + T('فتح وتعديل</button>') +
        '<button type="button" class="icon-btn danger" data-prog-del="' + p.id + ':' + pr.id + T('" aria-label="حذف البرنامج">') + icon('trash') + '</button></span></div>';
    }).join('') : T('<p class="note-muted">ما في برامج محفوظة لهاد المريض لسا.</p>');
    const body =
      '<div class="pat-info">' + info + '</div>' +
      '<div class="review-actions" style="margin:10px 0 16px">' +
      '<button type="button" class="btn btn-ghost btn-sm" data-pat-edit="' + p.id + '">' + icon('edit') + T('تعديل البيانات</button>') +
      '<span style="flex:1"></span>' +
      '<button type="button" class="btn btn-primary btn-sm" data-pat-newprog="' + p.id + '">' + icon('plus') + T('برنامج جديد</button></div>') +
      T('<h4 class="pat-h">برامج التمارين</h4><div class="prog-list">') + rows + '</div><div id="visitHint" style="margin-top:8px"></div>' +
      '<button type="button" class="linkish danger-link" data-pat-del="' + p.id + T('">حذف ملف المريض</button>');
    modal.open((p.kid ? kidAvatar(p) + ' ' : '') + p.name, body, '<button type="button" class="btn btn-ghost" data-pat-list>' + icon('back') + T('كل المرضى</button>'));
    if (kidsOpen()) renderKids();
    loadPatientVisits(p);
  }
  let patForm = null;
  function openPatientForm(id, kid) {
    const p = id ? findPatient(id) : null;
    patForm = { id: id || '', gender: p ? p.gender || '' : '', kid: p ? !!p.kid : !!kid };
    const v = k => esc(p ? p[k] || '' : '');
    const g = GENDERS.map(([k, l]) => '<button type="button" data-pat-gender="' + k + '" aria-pressed="' + (patForm.gender === k) + '">' + T(l) + '</button>').join('');
    const body =
      '<div class="stack">' +
      (patForm.kid ? '<div class="field"><label for="pfName">' + T('اسم الطفل') + '</label>' : T('<div class="field"><label for="pfName">اسم المريض</label>')) + T('<input class="input" id="pfName" data-autofocus value="') + v('name') + T('" placeholder="الاسم الكامل" autocomplete="off"></div>') +
      '<div class="grid-2">' +
      T('<div class="field"><label for="pfPhone">رقم التلفون</label><input class="input" id="pfPhone" type="tel" inputmode="tel" dir="ltr" placeholder="07xxxxxxxx" value="') + v('phone') + '"></div>' +
      T('<div class="field"><label for="pfAge">العمر</label><input class="input" id="pfAge" type="number" inputmode="numeric" min="0" max="120" value="') + v('age') + '"></div>' +
      '</div>' +
      T('<div class="opt-row"><span class="lbl">الجنس</span><div class="pills" id="pfGender">') + g + '</div></div>' +
      '<div class="field"><label for="pfDx">' + T('التشخيص') + '</label><input class="input" id="pfDx" data-dx-combo autocomplete="off" placeholder="' + T('اختار التشخيص أو اكتب جديد') + '" value="' + v('dx') + '"></div>' +
      '</div>';
    modal.open(p ? T('تعديل بيانات المريض') : patForm.kid ? T('طفل جديد') + ' 🧸' : T('مريض جديد'), body,
      '<button type="button" class="btn btn-ghost" ' + (p ? 'data-pat-open="' + p.id + '"' : 'data-pat-list') + T('>إلغاء</button>') +
      '<button type="button" class="btn btn-primary" data-pat-save>' + icon('check') + T('حفظ</button>'), { small: true });
  }
  function savePatientForm() {
    const name = ($('#pfName').value || '').trim();
    if (!name) { $('#pfName').classList.add('invalid'); $('#pfName').focus(); return; }
    const list = loadPatients();
    let p = patForm.id && list.find(x => x.id === patForm.id);
    if (!p) { p = { id: uid('p'), created: Date.now(), programs: [] }; list.push(p); }
    Object.assign(p, {
      name, phone: ($('#pfPhone').value || '').trim(), age: ($('#pfAge').value || '').trim(),
      gender: patForm.gender, dx: ($('#pfDx').value || '').trim(), updated: Date.now()
    });
    if (patForm.kid) p.kid = true;
    savePatients(list);
    if (state.patientId === p.id) { state.patient.name = p.name; if (p.phone) state.patient.phone = p.phone; save(); if (reviewOpen()) renderReview(); }
    toast(T('انحفظ ملف ') + p.name);
    openPatient(p.id);
  }
  function confirmReplace(go) {
    if (!hasUnsavedDraft()) { go(); return; }
    pendingReplace = go;
    modal.open(T('في برنامج مفتوح'), T('<p style="margin:0">التمارين المختارة هلأ مش محفوظة بملف أي مريض، ورح تتبدل. متأكد؟</p>'),
      T('<button type="button" class="btn btn-ghost" data-close>إلغاء</button>') +
      T('<button type="button" class="btn btn-danger-soft" data-replace-ok>نعم، كمّل</button>'), { small: true });
  }
  let pendingReplace = null;
  function openProgram(pid, rid) {
    const p = findPatient(pid);
    const pr = p && (p.programs || []).find(x => x.id === rid);
    if (!pr) return;
    confirmReplace(() => {
      state.patientId = p.id; state.programId = pr.id;
      state.selected = clone(pr.selected || []).filter(s => LIB.byId[s.id]);
      state.guides = clone(pr.guides || []);
      state.patient = { name: p.name, date: pr.date || S.todayISO(), phone: p.phone || '', note: pr.note || '' };
      save();
      afterModal(() => { refreshAll(); if (!reviewOpen()) openReview(); toast(T('انفتح برنامج ') + p.name); });
    });
  }
  function newProgramFor(pid) {
    const p = findPatient(pid);
    if (!p) return;
    confirmReplace(() => {
      state.patientId = p.id; state.programId = null;
      state.selected = []; state.guides = [];
      state.patient = { name: p.name, date: S.todayISO(), phone: p.phone || '', note: '' };
      save();
      afterModal(() => {
        refreshAll();
        if (p.kid) { openKids(); renderKids(); updateKidsFoot(); toast(T('اختار تمارين لـ') + p.name + T(' من الأقسام')); }
        else toast(T('اختار تمارين لـ') + p.name + T(' من الشارت'));
      });
    });
  }
  function deleteProgram(pid, rid) {
    const list = loadPatients();
    const p = list.find(x => x.id === pid);
    if (!p) return;
    p.programs = (p.programs || []).filter(x => x.id !== rid);
    p.updated = Date.now();
    savePatients(list);
    if (state.programId === rid) { state.programId = null; state.patientId = null; save(); renderPatLink(); }
    toast(T('انحذف البرنامج'));
    openPatient(pid);
  }
  function deletePatient(pid, sure) {
    const p = findPatient(pid);
    if (!p) return;
    if (!sure) {
      modal.open(T('حذف ملف ') + p.name, T('<p style="margin:0">رح ينحذف الملف وكل برامجه (') + (p.programs || []).length + T(') من هاد الجهاز. ما بترجع إلا من نسخة احتياطية. متأكد؟</p>'),
        '<button type="button" class="btn btn-ghost" data-pat-open="' + p.id + T('">إلغاء</button>') +
        '<button type="button" class="btn btn-danger-soft" data-pat-del-ok="' + p.id + '">' + icon('trash') + T('نعم، احذف</button>'), { small: true });
      return;
    }
    savePatients(loadPatients().filter(x => x.id !== pid));
    if (state.patientId === pid) { state.patientId = null; state.programId = null; save(); renderPatLink(); }
    toast(T('انحذف الملف'));
    openPatients();
  }
  function backupPatients() {
    const data = { app: 'support-patients', v: 1, exported: new Date().toISOString(), patients: loadPatients() };
    downloadBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'support-patients-backup-' + S.todayISO() + '.json');
    toast(T('نزلت النسخة الاحتياطية. خليها بمكان آمن، فيها بيانات المرضى'), 4500);
  }
  async function restorePatients(file) {
    try {
      const data = JSON.parse(await file.text());
      if (!data || data.app !== 'support-patients' || !Array.isArray(data.patients)) throw new Error('bad file');
      const list = loadPatients();
      let n = 0;
      data.patients.forEach(inc => {
        if (!inc || !inc.id || !inc.name) return;
        const i = list.findIndex(x => x.id === inc.id);
        if (i === -1) { list.push(inc); n++; } else if ((inc.updated || 0) > (list[i].updated || 0)) { list[i] = inc; n++; }
      });
      savePatients(list);
      toast(n ? T('ترجّع ') + n + T(' ملفات') : T('كل الملفات موجودة أصلاً'));
      openPatients();
    } catch (e) { console.error(e); toast(T('الملف مش نسخة احتياطية لملفات المرضى'), 4000); }
  }
  /** Clicks inside the modal for patient files. Returns true if handled. */
  function handlePatientClick(e) {
    let b;
    if (e.target.closest('[data-pat-list]')) openPatients();
    else if (e.target.closest('[data-pat-new]')) openPatientForm('');
    else if ((b = e.target.closest('[data-pat-edit]'))) openPatientForm(b.dataset.patEdit);
    else if (e.target.closest('[data-pat-save]')) savePatientForm();
    else if ((b = e.target.closest('[data-pat-gender]'))) {
      patForm.gender = patForm.gender === b.dataset.patGender ? '' : b.dataset.patGender;
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.patGender === patForm.gender)));
    } else if ((b = e.target.closest('[data-pat-open]'))) openPatient(b.dataset.patOpen);
    else if ((b = e.target.closest('[data-pat-newprog]'))) newProgramFor(b.dataset.patNewprog);
    else if ((b = e.target.closest('[data-prog-open]'))) { const [p, r] = b.dataset.progOpen.split(':'); openProgram(p, r); }
    else if ((b = e.target.closest('[data-prog-del]'))) { const [p, r] = b.dataset.progDel.split(':'); deleteProgram(p, r); }
    else if ((b = e.target.closest('[data-pat-del-ok]'))) deletePatient(b.dataset.patDelOk, true);
    else if ((b = e.target.closest('[data-pat-del]'))) deletePatient(b.dataset.patDel, false);
    else if (e.target.closest('[data-pat-backup]')) backupPatients();
    else if (e.target.closest('[data-replace-ok]')) { const go = pendingReplace; pendingReplace = null; if (go) go(); }
    else return false;
    return true;
  }

  /* ======================= Link visits (Google Sheet in the therapist's own account) ======================= */
  const TRK_KEY = 'support.tracker';
  const SCRIPT_CODE = [
    '// مركز الإسناد: سجل فتح روابط التمارين',
    '// بيوصل هون رمز البرنامج ووقت الفتح بس، بدون اسم أو رقم المريض.',
    'function doPost(e) {',
    '  var d = JSON.parse(e.postData.contents || "{}");',
    '  var k = String(d.k || "").slice(0, 40);',
    '  if (k) sheet_().appendRow([new Date(), k, String(d.d || "").slice(0, 20)]);',
    '  return ContentService.createTextOutput("ok");',
    '}',
    'function doGet(e) {',
    '  var want = String(e.parameter.codes || "").split(",").filter(String);',
    '  var out = {};',
    '  if (want.length) {',
    '    sheet_().getDataRange().getValues().slice(1).forEach(function (r) {',
    '      var k = String(r[1]);',
    '      if (want.indexOf(k) > -1) (out[k] = out[k] || []).push(new Date(r[0]).getTime());',
    '    });',
    '  }',
    '  return ContentService.createTextOutput(JSON.stringify({ visits: out })).setMimeType(ContentService.MimeType.JSON);',
    '}',
    'function sheet_() {',
    '  var ss = SpreadsheetApp.getActiveSpreadsheet();',
    '  var sh = ss.getSheetByName("زيارات");',
    '  if (!sh) { sh = ss.insertSheet("زيارات"); sh.appendRow(["الوقت", "رمز البرنامج", "الجهاز"]); }',
    '  return sh;',
    '}'
  ].join('\n');
  function trackerUrl() {
    const l = store.get(TRK_KEY, null);
    return (l && l.url) || (SITE && SITE.tracker) || '';
  }
  const validTracker = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
  let visitCache = {};
  /** Returns {code: [timestamps]} for these program codes. */
  async function fetchVisits(codes) {
    const url = trackerUrl();
    codes = codes.filter(Boolean);
    if (!url || !codes.length) return {};
    const out = {};
    for (let i = 0; i < codes.length; i += 60) {
      const res = await fetch(url + '?codes=' + encodeURIComponent(codes.slice(i, i + 60).join(',')), { cache: 'no-store' });
      const j = await res.json();
      Object.assign(out, (j && j.visits) || {});
    }
    codes.forEach(c => { visitCache[c] = (out[c] || []).slice().sort((a, b) => b - a); });
    return out;
  }
  function fmtTime(ts) {
    const d = new Date(ts), now = new Date();
    let h = d.getHours();
    const ap = h < 12 ? 'ص' : 'م';
    h = h % 12 || 12;
    const t = h + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + ap;
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(d)) / 864e5);
    if (diff === 0) return 'اليوم ' + t;
    if (diff === 1) return 'مبارح ' + t;
    return d.getDate() + '/' + (d.getMonth() + 1) + (d.getFullYear() !== now.getFullYear() ? '/' + d.getFullYear() : '') + ' ' + t;
  }
  function visitsText(list) {
    if (!list || !list.length) return '<span class="vis none">' + icon('eye') + 'لسا ما فتح الرابط</span>';
    const n = list.length;
    return '<span class="vis yes">' + icon('eye') + 'فتح الرابط ' + (n === 1 ? 'مرة وحدة' : n === 2 ? 'مرتين' : n + ' مرات') +
      ' · آخر مرة ' + esc(fmtTime(list[0])) + '</span>';
  }
  /** Fill the visit lines inside the open patient file. */
  async function loadPatientVisits(p) {
    const els = $$('#modalBody [data-visits]');
    if (!els.length) return;
    if (!trackerUrl()) {
      els.forEach(el => { el.innerHTML = ''; });
      const box = $('#visitHint');
      if (box) box.innerHTML = '<button type="button" class="linkish" data-open-tracker>' + icon('eye') + 'بدك تعرف إذا المريض فتح الرابط؟ فعّل المتابعة</button>';
      return;
    }
    try {
      await fetchVisits((p.programs || []).map(r => r.id));
      els.forEach(el => { el.innerHTML = visitsText(visitCache[el.dataset.visits]); });
    } catch (e) {
      console.warn(e);
      els.forEach(el => { el.innerHTML = '<span class="vis none">ما قدرنا نجيب الزيارات هلأ</span>'; });
    }
  }
  /** Everyone who opened a link, newest first, with name and phone. */
  async function openVisitsLog() {
    if (!trackerUrl()) { openTracker(); return; }
    modal.open('مين فتح رابط التمارين؟', '<div class="empty"><div class="spinner"></div>جاري جلب الزيارات…</div>',
      '<button type="button" class="btn btn-ghost" data-pat-list>' + icon('back') + 'كل المرضى</button>');
    const pats = loadPatients();
    const byCode = {};
    pats.forEach(p => (p.programs || []).forEach(r => { byCode[r.id] = { p, r }; }));
    let rows = [];
    try {
      const v = await fetchVisits(Object.keys(byCode));
      Object.keys(v).forEach(c => { const o = byCode[c]; if (o) rows.push({ p: o.p, r: o.r, list: visitCache[c] }); });
    } catch (e) {
      console.warn(e);
      $('#modalBody').innerHTML = '<div class="empty">' + icon('x') + '<strong>ما قدرنا نجيب الزيارات</strong>تأكد من الإنترنت ومن رابط المتابعة.</div>';
      return;
    }
    rows.sort((a, b) => b.list[0] - a.list[0]);
    $('#modalBody').innerHTML = rows.length
      ? '<div class="pat-list">' + rows.map(o =>
        '<button type="button" class="pat-row" data-pat-open="' + o.p.id + '">' +
        '<span class="pat-av' + (o.p.gender === 'f' ? ' f' : '') + '">' + esc(o.p.name.trim()[0] || '?') + '</span>' +
        '<span class="grow"><strong>' + esc(o.p.name) + '</strong><span class="en" dir="ltr" style="text-align:right">' + esc(o.p.phone || '') + '</span>' +
        '<span>برنامج ' + esc(S.formatDate(o.r.date || '')) + ' · ' + (o.list.length === 1 ? 'مرة وحدة' : o.list.length === 2 ? 'مرتين' : o.list.length + ' مرات') + '</span></span>' +
        '<span class="pat-n vis-when">' + esc(fmtTime(o.list[0])) + '</span></button>').join('') + '</div>' +
        '<p class="note-muted">بيبين الروابط اللي انبعتت من هاد الجهاز بعد ما فعّلت المتابعة.</p>'
      : '<div class="empty">' + icon('eye') + '<strong>لسا ما حدا فتح رابط</strong>الروابط اللي بتبعتها من هلأ ورايح بتطلع هون لما المريض يفتحها.</div>';
  }
  function openTracker() {
    const cur = trackerUrl();
    const body =
      '<p style="margin-top:0">بتشوف بملف كل مريض <b>متى فتح رابط التمارين وكم مرة</b>. التسجيل بيصير بجدول Google Sheet بحسابك انت، ' +
      'والرابط ما بيبعت اسم المريض ولا رقمه، بس رمز البرنامج. الاسم والرقم بيطلعوا عندك من ملفات المرضى.</p>' +
      '<ol class="steps-ol">' +
      '<li>افتح <a href="https://sheets.new" target="_blank" rel="noopener">sheets.new</a> (جدول جديد بحساب Google تبعك)، وسمّيه مثلاً «زيارات الروابط».</li>' +
      '<li>من القائمة فوق: <b>Extensions</b> (الإضافات) ← <b>Apps Script</b>.</li>' +
      '<li>امسح كل الكود اللي هناك، والصق هاد الكود (اكبس «نسخ الكود»)، وبعدين اكبس 💾 حفظ.</li>' +
      '<li>اكبس <b>Deploy</b> ← <b>New deployment</b> ← جنب Select type اكبس ⚙️ واختار <b>Web app</b>.</li>' +
      '<li>خلي <b>Execute as: Me</b>، وغيّر <b>Who has access</b> لـ <b>Anyone</b>، واكبس <b>Deploy</b>.</li>' +
      '<li>بيطلب موافقة: <b>Authorize access</b> ← اختار حسابك ← <b>Advanced</b> ← <b>Go to … (unsafe)</b> ← <b>Allow</b>. (هاد طبيعي لأنه سكربتك انت.)</li>' +
      '<li>انسخ <b>Web app URL</b> (بيبلش بـ https://script.google.com/macros/s/… وبيخلص بـ /exec) والصقه تحت.</li>' +
      '</ol>' +
      '<button type="button" class="btn btn-soft btn-sm" data-copy-script>' + icon('copy') + 'نسخ الكود</button>' +
      '<pre class="code-box" dir="ltr">' + esc(SCRIPT_CODE) + '</pre>' +
      '<div class="field" style="margin-top:12px"><label for="trkUrl">رابط Web app</label>' +
      '<input class="input" id="trkUrl" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec" value="' + esc(cur) + '"></div>' +
      '<p class="note-muted">بيشتغل على الروابط اللي بتبعتها بعد التفعيل. ' + (canPublish() ? 'الرابط بينحفظ على الموقع، فبيشتغل من كل أجهزتك.' : 'اربط «نشر على الموقع» عشان صفحة المريض تعرف وين تسجّل.') + '</p>';
    modal.open('متابعة فتح الروابط', body,
      '<button type="button" class="btn btn-ghost" data-close>إلغاء</button>' +
      '<button type="button" class="btn btn-primary" data-save-tracker>' + icon('check') + 'حفظ</button>');
  }
  async function saveTracker() {
    const inp = $('#trkUrl');
    const url = (inp.value || '').trim();
    if (url && !validTracker(url)) { inp.classList.add('invalid'); toast('الرابط لازم يبلش بـ https://script.google.com/macros/s/ ويخلص بـ /exec', 4500); return; }
    busy(true, 'جاري تجربة الرابط…');
    if (url) {
      try {
        const res = await fetch(url + '?codes=test', { cache: 'no-store' });
        const j = await res.json();
        if (!j || !('visits' in j)) throw new Error('bad');
      } catch (e) {
        console.warn(e); busy(false);
        toast('الرابط ما رد صح. تأكد إنه Who has access = Anyone وجرّب مرة ثانية', 5000); return;
      }
      // Round trip: log a test open the same way the patient page does, then read it back.
      busy(true, 'جاري تجربة التسجيل…');
      let wrote = false;
      try {
        const code = 'test-' + Math.random().toString(36).slice(2, 8);
        await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: code, d: 'test' }) });
        for (let i = 0; i < 3 && !wrote; i++) {
          await new Promise(r => setTimeout(r, 1200));
          const j = await (await fetch(url + '?codes=' + code, { cache: 'no-store' })).json();
          wrote = !!(j && j.visits && j.visits[code] && j.visits[code].length);
        }
      } catch (e) { console.warn(e); }
      if (!wrote) {
        busy(false);
        toast('الرابط بيقرأ بس ما بيسجّل. بـ Apps Script اعمل Deploy ← New deployment من جديد (Execute as = Me، Who has access = Anyone) وحط الرابط الجديد', 9000);
        return;
      }
    }
    store.set(TRK_KEY, { url });
    if (!canPublish()) { busy(false); modal.close(); toast('انحفظ ✓ الروابط الجديدة اللي تبعتها من هون رح تسجّل مين فتحها', 5000); return; }
    try {
      busy(true, 'جاري الحفظ على الموقع…');
      await S.publisher.publishSetting('tracker', url);
      if (SITE) SITE.tracker = url;
      busy(false); modal.close(); toast(url ? 'تم التفعيل ✓ الروابط الجديدة رح تتسجّل' : 'انوقفت المتابعة');
    } catch (e) {
      console.error(e); busy(false); toast('انحفظ على الجهاز، بس ما قدرنا نحفظه على الموقع هلأ. جرّب بعدين', 4500);
    }
  }
  function handleTrackerClick(e) {
    if (e.target.closest('[data-open-tracker]')) openTracker();
    else if (e.target.closest('[data-save-tracker]')) saveTracker();
    else if (e.target.closest('[data-pat-visits]')) openVisitsLog();
    else if (e.target.closest('[data-copy-script]')) copyText(SCRIPT_CODE).then(ok => toast(ok ? 'انسخ الكود' : 'ما قدرنا ننسخ، انسخه من المربع'));
    else return false;
    return true;
  }

  /* ======================= Events ======================= */
  function bind() {
    // Chart
    $('#bodyChart').addEventListener('click', e => {
      const b = e.target.closest('[data-joint]');
      if (b) showJoint(b.dataset.joint);
    });
    $('#bodyChart').addEventListener('mouseover', e => {
      const b = e.target.closest('[data-joint]');
      $$('#bodyChart .leader').forEach(l => l.classList.toggle('active',
        (b && l.dataset.j === b.dataset.joint) || (panelMode.type === 'joint' && l.dataset.j === panelMode.joint)));
    });
    $$('[data-kids-open]').forEach(b => b.addEventListener('click', openKids));
    $('[data-nav-home]').addEventListener('click', () => { if (kidsOpen()) popLayer('kids'); showAll(); });
    $('[data-nav-pat]').addEventListener('click', openPatients);
    $('[data-nav-lib]').addEventListener('click', openLibraryMenu);
    $('#heroNew').addEventListener('click', () => {
      if (!state.selected.length && !guidesCount() && !state.patient.name.trim()) { toast(T('اختار تمارين من الشارت')); return; }
      newProgram();
    });
    $('#kidsBack').addEventListener('click', () => popLayer('kids'));
    $('#kidsNewEx').addEventListener('click', () => openExerciseForm(null, kidsCat || 'kids_trunk'));
    $('#kidsReview').addEventListener('click', openReview);
    $('#kidsView').addEventListener('click', handleKidsClick);
    $('#progAside').addEventListener('click', handleAsideClick);
    const hr = new Date().getHours();
    $('#greet').textContent = (hr >= 4 && hr < 12 ? T('صباح الخير!') : T('مساء الخير!')) + ' 👋';
    $('#allBtn').addEventListener('click', showAll);

    // Sheet
    $('#sheetBackdrop').addEventListener('click', closeSheet);
    $('#closeSheet').addEventListener('click', closeSheet);

    // Search
    $$('[data-search]').forEach(inp => inp.addEventListener('input', () => setSearch(inp.value)));
    $$('[data-clear]').forEach(b => b.addEventListener('click', () => { clearSearch(); }));

    // Exercise cards
    $('#panel').addEventListener('click', e => {
      if (handlePanelCond(e)) return;
      const kc = e.target.closest('[data-kids-cat]');
      if (kc) { panelMode = { type: 'joint', joint: kc.dataset.kidsCat, tab: 'ex' }; renderPanel(); renderChart(); $('#panelBody').scrollTop = 0; return; }
      if (e.target.closest('[data-kids-home]')) { showKids(); return; }
      const nb = e.target.closest('[data-new-ex]');
      if (nb) { openExerciseForm(null, nb.dataset.newEx || (panelMode.type === 'joint' ? panelMode.joint : '')); return; }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.closest('[data-id]').dataset.id;
      if (b.dataset.act === 'add') toggleExercise(id);
      else openDetail(id);
    });

    // Bottom bar
    $('#reviewBtn').addEventListener('click', openReview);

    // Review
    $('#reviewBack').addEventListener('click', () => popLayer('review'));
    $('#addMore').addEventListener('click', () => { popLayer('review'); });
    ['pName', 'pDate', 'pPhone', 'pNote'].forEach(id => {
      const key = { pName: 'name', pDate: 'date', pPhone: 'phone', pNote: 'note' }[id];
      $('#' + id).addEventListener('input', e => {
        state.patient[key] = e.target.value;
        if (id === 'pName') { e.target.classList.remove('invalid'); detachIfOtherName(); }
        save();
      });
    });

    const gb = $('#guidesBody');
    gb.addEventListener('click', e => { handleGuideClick(e); });
    gb.addEventListener('input', e => {
      const inp = e.target.closest('[data-guide-text]');
      if (!inp) return;
      const g = state.guides[Number(inp.dataset.guideText)];
      if (g) { g.text = inp.value; save(); updateSendButtons(); }
    });

    const list = $('#selList');
    list.addEventListener('click', e => {
      if (e.target.closest('[data-goto-chart]')) { popLayer('review'); return; }
      const itemEl = e.target.closest('.sel-item');
      if (!itemEl) return;
      const i = Number(itemEl.dataset.idx);
      const it = state.selected[i];
      let b;
      if ((b = e.target.closest('[data-move]'))) {
        const j = i + Number(b.dataset.move);
        if (j < 0 || j >= state.selected.length) return;
        [state.selected[i], state.selected[j]] = [state.selected[j], state.selected[i]];
        save(); renderSelList(j);
      } else if (e.target.closest('[data-remove]')) {
        const ex = LIB.byId[it.id];
        state.selected.splice(i, 1);
        save(); renderSelList(); updateCount(); renderChart(); refreshCard(it.id);
        toast(T('انحذف: ') + exName(ex));
      } else if ((b = e.target.closest('[data-step]'))) {
        const f = b.dataset.step;
        it[f] = clampField(f, Number(it[f]) + Number(b.dataset.d));
        itemEl.querySelector('input[data-field="' + f + '"]').value = it[f];
        updatePreview(itemEl, it); save();
      } else if ((b = e.target.closest('[data-side]'))) {
        it.side = b.dataset.side;
        b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        updatePreview(itemEl, it); save();
      } else if ((b = e.target.closest('[data-perday]'))) {
        it.perDay = Number(b.dataset.perday);
        b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        updatePreview(itemEl, it); save();
      }
    });
    list.addEventListener('input', e => {
      const inp = e.target.closest('[data-field]');
      if (!inp) return;
      const itemEl = inp.closest('.sel-item');
      const it = state.selected[Number(itemEl.dataset.idx)];
      const f = inp.dataset.field;
      if (f === 'note') it.note = inp.value;
      else if (inp.value !== '') it[f] = clampField(f, inp.value);
      updatePreview(itemEl, it); save();
    });
    list.addEventListener('change', e => {
      const inp = e.target.closest('input[type="number"]');
      if (!inp) return;
      const it = state.selected[Number(inp.closest('.sel-item').dataset.idx)];
      inp.value = it[inp.dataset.field];
    });

    $('#saveTpl').addEventListener('click', saveTemplate);
    $('#openTpl').addEventListener('click', openTemplates);
    $('#tplBtn').addEventListener('click', openLibraryMenu);
    $('#patientsBtn').addEventListener('click', openPatients);
    $('#patLink').addEventListener('click', e => { if (!handleNewFileClick(e)) handlePatientClick(e); });
    $('#patLink').addEventListener('input', e => {
      const inp = e.target.closest('[data-nf]');
      if (!inp) return;
      state.newFile = state.newFile || {};
      state.newFile[inp.dataset.nf] = inp.value; save();
    });
    $('#pExtra').addEventListener('click', e => {
      if (e.target.closest('#pxAdd')) {
        if (!requireName()) return;
        const before = loadPatients().length;
        ensureFile(); renderExtra();
        toast((loadPatients().length > before ? T('انضاف ') : T('انربط بملف ')) + state.patient.name.trim() + T(' لملفات المرضى ✓'));
        return;
      }
      const b = e.target.closest('[data-px-gender]'); if (!b) return;
      const cur = extraSource().gender;
      setExtra('gender', cur === b.dataset.pxGender ? '' : b.dataset.pxGender); renderExtra();
    });
    $('#pExtra').addEventListener('input', e => { const inp = e.target.closest('[data-px]'); if (inp) setExtra(inp.dataset.px, inp.value); });
    $('#modal').addEventListener('input', e => {
      if (e.target.id !== 'pickQ' || !pick) return;
      pick.q = e.target.value.trim(); $('#pickList').innerHTML = pickRows(); S.hydrateImages($('#pickList'), LIB.byId);
    });
    $('#newExBtn').addEventListener('click', () => openExerciseForm(null, panelMode.type === 'joint' ? panelMode.joint : ''));
    $('#newProgram').addEventListener('click', newProgram);
    $('#sendPdf').addEventListener('click', sendPdf);
    $('#sendLink').addEventListener('click', sendLink);

    // Modal actions
    const m = $('#modal');
    m.addEventListener('click', async e => {
      if (e.target === m || e.target.closest('[data-close]')) { modal.close(); return; }
      let b;
      if (handleLibraryClick(e)) return;
      if (handlePatientClick(e)) return;
      if (handleTrackerClick(e)) return;
      if (handleCondClick(e)) return;
      if (e.target.closest('[data-gopt-add]')) {
        readGuideDraft(); guideDraft.push({ text: '' }); openGuideManager(guideDraft);
        const inps = $$('#goptList [data-gopt]'); if (inps.length) setTimeout(() => inps[inps.length - 1].focus(), 80);
        return;
      }
      if ((b = e.target.closest('[data-gopt-del]'))) { readGuideDraft(); guideDraft.splice(Number(b.dataset.goptDel), 1); openGuideManager(guideDraft); return; }
      if (e.target.closest('[data-gopt-save]')) { saveGuideOptions(readGuideDraft()); return; }
      if ((b = e.target.closest('[data-detail-toggle]'))) {
        toggleExercise(b.dataset.detailToggle); modal.close();
      } else if (e.target.closest('[data-tpl-save]')) {
        const name = ($('#tplName').value || '').trim();
        if (!name) { $('#tplName').classList.add('invalid'); $('#tplName').focus(); return; }
        const tpls = store.get(TPL_KEY, []);
        const items = state.selected.map(s => Object.assign({}, s));
        const ex = tpls.findIndex(t => t.name === name);
        const guides = state.guides.filter(g => String(g.text || '').trim()).map(g => Object.assign({}, g));
        if (ex >= 0) { tpls[ex].items = items; tpls[ex].guides = guides; } else tpls.push({ name, items, guides });
        store.set(TPL_KEY, tpls);
        modal.close(); toast(T('انحفظ القالب: ') + name);
      } else if ((b = e.target.closest('[data-tpl-load]'))) {
        const t = store.get(TPL_KEY, [])[Number(b.dataset.tplLoad)];
        if (!t) return;
        let added = 0;
        t.items.forEach(it => { if (LIB.byId[it.id] && !isSelected(it.id)) { state.selected.push(Object.assign({}, it)); added++; } });
        (t.guides || []).forEach(g => { if (!state.guides.some(x => x.text === g.text)) state.guides.push(Object.assign({}, g)); });
        if (reviewOpen()) renderGuides();
        save(); updateCount(true); renderChart(); renderPanel();
        if (reviewOpen()) renderSelList();
        modal.close();
        toast(added ? T('انضاف ') + added + T(' تمارين من «') + t.name + '»' : T('تمارين القالب موجودة أصلاً'));
      } else if ((b = e.target.closest('[data-tpl-del]'))) {
        const tpls = store.get(TPL_KEY, []);
        tpls.splice(Number(b.dataset.tplDel), 1);
        store.set(TPL_KEY, tpls);
        modal.close(); setTimeout(openTemplates, 280);
      } else if (e.target.closest('[data-confirm-new]')) {
        state.selected = [];
        state.guides = [];
        state.patient = { name: '', date: S.todayISO(), phone: '', note: '' };
        state.patientId = null; state.programId = null; state.newFile = null; newFileOpen = false;
        save(); renderReview(); updateCount(); renderChart(); renderPanel();
        modal.close(); toast(T('بلّشنا برنامج جديد'));
      } else if (e.target.closest('[data-copy-link]')) {
        const ok = await copyText(patientUrl());
        toast(ok ? T('انسخ الرابط') : T('ما قدرنا ننسخ، جرّب مرة ثانية'));
      } else if (e.target.closest('[data-pdf-share]')) {
        try {
          await navigator.share({ files: [lastPdf.file], title: lastPdf.filename, text: pdfMessage() });
        } catch (err) { if (err && err.name !== 'AbortError') toast(T('ما زبطت المشاركة، نزّل الملف بدالها')); }
      } else if (e.target.closest('[data-pdf-download]')) {
        downloadBlob(lastPdf.blob, lastPdf.filename);
        if (!(navigator.canShare && navigator.canShare({ files: [lastPdf.file] }))) {
          window.open(S.waLink(pdfMessage(), state.patient.phone), '_blank', 'noopener');
          toast(T('نزل الملف. اسحبه لمحادثة واتساب'), 4000);
        }
      } else if (e.target.closest('[data-pdf-view]')) {
        const url = URL.createObjectURL(lastPdf.blob);
        window.open(url, '_blank', 'noopener');
      }
    });
    m.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.id === 'tplName') m.querySelector('[data-tpl-save]').click();
      if (e.key === 'Enter' && e.target.id === 'pfName') m.querySelector('[data-pat-save]').click();
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (modal.isOpen()) modal.close();
      else if (reviewOpen()) popLayer('review');
      else if (sheetOpen()) closeSheet();
    });

    bindLibrary();
    desktopMQ.addEventListener('change', () => {
      if (desktopMQ.matches && sheetOpen()) closeSheet();
    });
  }

  /* ======================= Init ======================= */
  async function init() {
    renderChart();
    bind();
    updateCount();
    try {
      await document.fonts.ready;
      LIB = await buildLibrary();
      state.selected = state.selected.filter(s => LIB.byId[s.id]);
      renderChart(); renderPanel(); updateCount();
    } catch (e) {
      console.error(e);
      const local = location.protocol === 'file:';
      $('#panelBody').innerHTML = '<div class="empty">' + icon('x') + T('<strong>ما قدرنا نحمّل مكتبة التمارين</strong>') +
        (local ? T('الموقع لازم ينفتح من خلال الاستضافة (GitHub Pages) أو سيرفر محلي، مش بفتح الملف مباشرة. شوف README.')
          : T('تأكد إن الملف data/exercises.json موجود وصيغته صحيحة.')) + '</div>';
    }
  }
  init();
})();
