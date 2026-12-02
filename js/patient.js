/* Patient page: reads the program from the URL hash and shows it. */
(function () {
  'use strict';
  const { esc, SIDES, store } = S;
  const app = document.getElementById('app');
  const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

  const phones = () => String(S.CFG.phone || '').split(/[\/,،]/).map(s => s.trim()).filter(Boolean);
  const PHONE_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>';
  const WA_IC = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>';
  /** Contact card with the center's numbers: tap to call or WhatsApp. */
  function contactHTML() {
    const list = phones();
    if (!list.length) return '';
    return '<section class="p-contact"><h2>للتواصل مع المركز</h2><p>إذا عندك أي سؤال عن التمارين، أو صار عندك ألم، احكي معنا.</p>' +
      list.map(n => '<div class="p-phone"><span class="en" dir="ltr">' + esc(n) + '</span>' +
        '<a class="call" href="tel:' + esc(n.replace(/\s/g, '')) + '">' + PHONE_IC + 'اتصال</a>' +
        '<a class="wa" target="_blank" rel="noopener" href="https://wa.me/' + esc(S.waNumber(n)) + '">' + WA_IC + 'واتساب</a></div>').join('') +
      '</section>';
  }
  function footer() {
    const C = S.CFG;
    document.getElementById('pFooter').innerHTML =
      '<img src="assets/logo-mark.png" alt="">' + esc(C.centerNameAr) +
      (phones().length ? '<br>للاستفسار: ' + phones().map(n => '<a class="en" dir="ltr" href="tel:' + esc(n.replace(/\s/g, '')) + '">' + esc(n) + '</a>').join(' / ') : '');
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

  /** Tell the therapist's Google Sheet that this link was opened. Only the program's random code is sent. */
  function logVisit(url, code) {
    if (!url || !code || !/^https:\/\/script\.google\.com\//.test(url)) return;
    const key = 'support.seen.' + code;
    const last = Number(store.get(key, 0)) || 0;
    if (Date.now() - last < 30 * 60000) return; // a reload within 30 minutes is the same visit
    store.set(key, Date.now());
    const device = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop';
    try {
      fetch(url, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ k: code, d: device }) }).catch(() => {});
    } catch (e) { /* ignore */ }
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
    const kids = S.isKidsProgram(items, lib.byId);
    if (kids) document.body.classList.add('kids');
    logVisit(prog.tracker || lib.tracker, prog.code);
    document.title = (kids ? 'تمارين البطل ' : 'برنامج تمارين ') + prog.name + ' · مركز الإسناد';

    document.getElementById('hello').innerHTML = (kids
      ? '<div class="k-deco" aria-hidden="true"><span>🎈</span><span>⭐</span><span>🌈</span><span>🧸</span></div>' +
        '<h1 class="p-hello">أهلاً يا بطل <em>' + esc(prog.name || '') + '</em> 🌟<br>هاي تمارينك الحلوة</h1>' +
        '<p class="p-sub">العب وتمرّن مع ' + esc(S.CFG.centerNameAr) + '</p>'
      : '<h1 class="p-hello">أهلاً <em>' + esc(prog.name || '') + '</em>،<br>هذا برنامج تمارينك</h1>' +
        '<p class="p-sub">من ' + esc(S.CFG.centerNameAr) + '</p>') +
      '<div class="p-meta">' +
      (prog.date ? '<span class="chip">التاريخ: ' + esc(S.formatDate(prog.date)) + '</span>' : '') +
      (items.length ? '<span class="chip g">' + (items.length === 1 ? 'تمرين واحد' : items.length === 2 ? 'تمرينين' : items.length + (items.length <= 10 ? ' تمارين' : ' تمرين')) + '</span>' : '') +
      '</div>';

    const doneKey = 'support.done.' + hashKey(raw) + '.' + S.todayISO();
    const done = store.get(doneKey, {});

    let html = '';
    if (prog.note) html += '<div class="p-note"><strong>ملاحظة من المعالج</strong>' + esc(prog.note) + '</div>';
    if (items.length) html += '<div class="p-progress"><div class="row">' + (kids ? '⭐ نجومك اليوم' : 'تقدّمك اليوم') + ' <span id="progTxt"></span></div><div class="p-bar"><i id="progBar"></i></div></div>';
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
        '<span class="box">' + CHECK + '</span><span>' + (kids ? 'خلّصته! ⭐' : 'خلّصت التمرين اليوم') + '</span></label>' +
        '</div></article>';
    });
    html += '</div>';
    if (prog.guides && prog.guides.length) {
      html += '<section class="p-guides"><h2>إرشادات من المعالج</h2><ul>' + prog.guides.map(g =>
        '<li class="g-' + S.guideKind(g) + '"><span class="g-ico">' + S.guideIcon(g) + '</span><span>' + esc(g) + '</span></li>').join('') + '</ul></section>';
    }
    html += (kids
      ? '<div class="p-tips"><strong>نصايح للأهل 💛</strong><ul>' +
        '<li>خلّوا التمرين لعبة: غنّوا، عدّوا سوا، واستعملوا ألعاب الطفل المفضّلة.</li>' +
        '<li>اختاروا وقت يكون فيه الطفل مرتاح ومش جوعان أو نعسان.</li>' +
        '<li>شجّعوه وامدحوه بعد كل تمرين، وإذا تضايق أو تعب وقّفوا وكمّلوا بعدين.</li>' +
        '<li>علّموا على كل تمرين يخلّصه ليجمع نجومه، وبتتصفّر كل يوم جديد.</li></ul></div>'
      : '<div class="p-tips"><strong>نصايح عامة</strong><ul>' +
        '<li>اعمل التمارين ببطء وبتركيز، وتنفّس بشكل طبيعي.</li>' +
        '<li>شد خفيف طبيعي، بس إذا صار ألم قوي وقّف التمرين وتواصل معنا.</li>' +
        '<li>علامات «خلّصت التمرين اليوم» بتتصفّر كل يوم جديد.</li></ul></div>') + contactHTML();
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
      if (cb.checked && d === n) S.toast(kids ? 'برافو يا بطل! جمعت كل نجوم اليوم 🏆⭐' : 'عاش! خلّصت كل تمارين اليوم 👏', 3200);
    });
  }

  window.addEventListener('hashchange', () => location.reload());
  init();
})();
