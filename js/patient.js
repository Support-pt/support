/* Patient page: reads the program from the URL hash and shows it. */
(function () {
  'use strict';
  const { esc, SIDES, store } = S;
  const app = document.getElementById('app');
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

  function footer() {
    const C = S.CFG;
    document.getElementById('pFooter').innerHTML =
      '<img src="assets/logo-mark.png" alt="">' + esc(C.centerNameAr) +
      (C.phone ? '<br>للاستفسار: <a class="en" href="tel:' + esc(C.phone.replace(/\s/g, '')) + '">' + esc(C.phone) + '</a>' : '');
  }

  function showError(title, msg) {
    document.getElementById('hello').innerHTML = '';
    app.innerHTML = '<div class="p-error"><h2>' + esc(title) + '</h2><p>' + esc(msg) + '</p></div>';
  }

  function hashKey(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  function tile(val, label, cls) {
    return '<div' + (cls ? ' class="' + cls + '"' : '') + '><b>' + esc(val) + '</b><span>' + esc(label) + '</span></div>';
  }
  function doseHTML(it) {
    const t = [];
    t.push(tile(it.sets, Number(it.sets) === 1 ? 'جولة' : Number(it.sets) === 2 ? 'جولتين' : 'جولات'));
    t.push(tile(it.reps, Number(it.reps) <= 10 && Number(it.reps) > 2 ? 'تكرارات' : 'تكرار'));
    if (Number(it.hold) > 0) t.push(tile(it.hold, 'ثواني تثبيت'));
    if (Number(it.rest) > 0) t.push(tile(it.rest, 'ثانية راحة'));
    const pd = Number(it.perDay);
    const extra = [];
    if (pd > 0) extra.push(pd === 1 ? 'مرة باليوم' : pd === 2 ? 'مرتين باليوم' : pd + ' مرات باليوم');
    if (SIDES[it.side]) extra.push(SIDES[it.side]);
    return '<div class="p-dose n' + t.length + '">' + t.join('') + '</div>' +
      (extra.length ? '<div class="p-when">' + extra.map(esc).join('<span>·</span>') + '</div>' : '');
  }

  async function init() {
    footer();
    const raw = location.hash.replace(/^#/, '');
    if (!raw) { showError('الرابط ناقص', 'اطلب من المعالج يبعتلك الرابط مرة ثانية.'); return; }
    let prog;
    try { prog = S.decodeProgram(raw); } catch (e) {
      showError('الرابط مش كامل', 'يمكن انقطع جزء منه. اطلب من المعالج يبعتلك الرابط مرة ثانية.'); return;
    }

    let lib;
    try { await document.fonts.ready; lib = await S.loadLibrary(); } catch (e) {
      // The therapist's own exercises travel inside the link, so we can still show those.
      lib = { joints: {}, exercises: [], byId: {} };
      if (!prog.items.some(it => it.c)) { showError('ما قدرنا نحمّل التمارين', 'تأكد من الإنترنت وحدّث الصفحة.'); return; }
    }
    // Exercises written by the therapist in the app: rebuild them from the link.
    prog.items.forEach(it => {
      if (!it.c || lib.byId[it.id]) return;
      lib.byId[it.id] = {
        id: it.id, joint: it.c.j, custom: true, name_ar: it.c.a, name_en: it.c.e || '',
        steps_ar: it.c.s || [], image: '', video: it.c.y || '', sentVideo: !!it.c.v
      };
    });

    const items = prog.items.filter(it => lib.byId[it.id]);
    document.title = 'برنامج تمارين ' + prog.name + ' · مركز الإسناد';

    document.getElementById('hello').innerHTML =
      '<h1 class="p-hello">أهلاً <em>' + esc(prog.name || '') + '</em>،<br>هذا برنامج تمارينك</h1>' +
      '<p class="p-sub">من ' + esc(S.CFG.centerNameAr) + '</p>' +
      '<div class="p-meta">' +
      (prog.date ? '<span class="chip">التاريخ: ' + esc(S.formatDate(prog.date)) + '</span>' : '') +
      (items.length ? '<span class="chip g">' + (items.length === 1 ? 'تمرين واحد' : items.length === 2 ? 'تمرينين' : items.length + (items.length <= 10 ? ' تمارين' : ' تمرين')) + '</span>' : '') +
      '</div>';

    const doneKey = 'support.done.' + hashKey(raw) + '.' + S.todayISO();
    const done = store.get(doneKey, {});

    let html = '';
    if (prog.note) html += '<div class="p-note"><strong>ملاحظة من المعالج</strong>' + esc(prog.note) + '</div>';
    if (items.length) html += '<div class="p-progress"><div class="row">تقدّمك اليوم <span id="progTxt"></span></div><div class="p-bar"><i id="progBar"></i></div></div>';
    html += '<div class="p-list">';
    items.forEach((it, i) => {
      const ex = lib.byId[it.id];
      const media = ex.video
        ? S.videoHTML(ex, '')
        : '<img data-ex="' + ex.id + '" alt="' + esc(ex.name_ar) + '" loading="lazy">';
      html += '<article class="p-card' + (done[i] ? ' done' : '') + '" data-i="' + i + '">' +
        '<div class="p-media' + (ex.video ? ' has-video' : '') + '">' + media + '<span class="p-num">' + (i + 1) + '</span></div>' +
        '<div class="p-body">' +
        '<h2>' + esc(ex.name_ar) + '</h2>' + (ex.name_en ? '<div class="en">' + esc(ex.name_en) + '</div>' : '') +
        (ex.sentVideo ? '<div class="p-sent">▶ فيديو هاد التمرين بعتلك ياه المعالج على واتساب</div>' : '') +
        doseHTML(it) +
        (ex.steps_ar.length ? '<ol class="steps">' + ex.steps_ar.map(s => '<li><span>' + esc(s) + '</span></li>').join('') + '</ol>' : '') +
        (it.note ? '<div class="p-ex-note">ملاحظة: ' + esc(it.note) + '</div>' : '') +
        '<label class="p-done"><input type="checkbox" data-done="' + i + '"' + (done[i] ? ' checked' : '') + '>' +
        '<span class="box">' + CHECK + '</span><span>خلّصت التمرين اليوم</span></label>' +
        '</div></article>';
    });
    html += '</div>';
    if (prog.guides && prog.guides.length) {
      html += '<section class="p-guides"><h2>إرشادات من المعالج</h2><ul>' + prog.guides.map(g =>
        '<li class="g-' + S.guideKind(g) + '"><span class="g-ico">' + S.guideIcon(g) + '</span><span>' + esc(g) + '</span></li>').join('') + '</ul></section>';
    }
    html += '<div class="p-tips"><strong>نصايح عامة</strong><ul>' +
      '<li>اعمل التمارين ببطء وبتركيز، وتنفّس بشكل طبيعي.</li>' +
      '<li>شد خفيف طبيعي، بس إذا صار ألم قوي وقّف التمرين وتواصل معنا.</li>' +
      '<li>علامات «خلّصت التمرين اليوم» بتتصفّر كل يوم جديد.</li></ul></div>';
    app.innerHTML = html;
    S.hydrateImages(app, lib.byId);

    function progress() {
      const n = items.length;
      const d = Object.keys(done).filter(k => done[k]).length;
      if (!document.getElementById('progTxt')) return;
      document.getElementById('progTxt').textContent = d + ' من ' + n;
      document.getElementById('progBar').style.width = (n ? d / n * 100 : 0) + '%';
    }
    progress();
    app.addEventListener('change', e => {
      const cb = e.target.closest('[data-done]');
      if (!cb) return;
      const i = cb.dataset.done;
      if (cb.checked) done[i] = 1; else delete done[i];
      store.set(doneKey, done);
      cb.closest('.p-card').classList.toggle('done', cb.checked);
      progress();
      const n = items.length, d = Object.keys(done).length;
      if (cb.checked && d === n) S.toast('عاش! خلّصت كل تمارين اليوم 👏', 3200);
    });
  }

  window.addEventListener('hashchange', () => location.reload());
  init();
})();
