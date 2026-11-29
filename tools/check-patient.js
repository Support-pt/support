/*
 * Daily health check of the patient link page (patient.html).
 * Usage (from the repo root):  node tools/check-patient.js [baseUrl]
 *   baseUrl defaults to a local static server of this folder. Exit code 0 = OK, 1 = problems (listed).
 * Builds a real patient link with every published exercise (+ guides, tracker, code), opens it in Chromium
 * (phone size), and checks: page renders all cards, steps, videos load, contact numbers (call/WhatsApp),
 * done-checkboxes update progress, visit log POST is sent, no JS errors.
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const problems = [];
const bad = m => { problems.push(m); console.log('FAIL: ' + m); };

function serve() {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  return new Promise(res => {
    const s = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0].split('#')[0]).replace(/^\/support/, ''));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      const data = fs.readFileSync(p);
      const range = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
      const h = { 'Content-Type': types[path.extname(p)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
      if (range) {
        const a = +range[1], b = range[2] ? +range[2] : data.length - 1;
        rsp.writeHead(206, Object.assign(h, { 'Content-Range': `bytes ${a}-${b}/${data.length}`, 'Content-Length': b - a + 1 }));
        return rsp.end(data.subarray(a, b + 1));
      }
      rsp.writeHead(200, Object.assign(h, { 'Content-Length': data.length })); rsp.end(data);
    }).listen(0, () => res(s));
  });
}

(async () => {
  for (const f of ['patient.html', 'js/patient.js', 'js/common.js', 'js/config.js', 'data/exercises.json'])
    if (!fs.existsSync(path.join(ROOT, f)) || fs.statSync(path.join(ROOT, f)).size < 200) bad('missing or empty file: ' + f);
  let lib; try { lib = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/exercises.json'), 'utf8')); } catch (e) { bad('data/exercises.json is not valid JSON'); }
  const exs = (lib && lib.exercises) || [];
  if (!exs.length) bad('no exercises in data/exercises.json');
  exs.forEach(e => { ['video', 'image'].forEach(k => { if (e[k] && !fs.existsSync(path.join(ROOT, e[k]))) bad(`${e.id} (${e.name_ar}): ${k} file missing ${e[k]}`); });
    if (!e.steps_ar || !e.steps_ar.length) bad(`${e.id} (${e.name_ar}): no steps`); });
  if (problems.length && !fs.existsSync(path.join(ROOT, 'patient.html'))) return finish();

  let server, base = process.argv[2];
  if (!base) { server = await serve(); base = `http://localhost:${server.address().port}/support/`; }
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile' });
  const page = await ctx.newPage();
  const errors = [], failed = [], posts = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/script\.google\.com|net::ERR/.test(m.text())) errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) failed.push(r.status() + ' ' + r.url()); });
  await page.route('https://script.google.com/**', r => { posts.push(r.request().postData()); r.fulfill({ status: 200, body: 'ok' }); });

  // 1) build a link the same way the therapist app does
  const r0 = await page.goto(base + 'patient.html', { waitUntil: 'load' });
  if (!r0 || r0.status() !== 200) { bad('patient.html HTTP ' + (r0 && r0.status())); await browser.close(); server && server.close(); return finish(); }
  const hash = await page.evaluate(ids => S.encodeProgram({ name: 'فحص', date: S.todayISO(), note: 'ملاحظة فحص', code: 'chk' + Date.now(),
    tracker: 'https://script.google.com/macros/s/AKfycbxCHECK000000000000/exec', guides: ['امشِ يوميًا'],
    items: ids.map(id => ({ id, sets: 3, reps: 10, hold: 3, rest: 30, perDay: 2, side: 'both' })) }), exs.map(e => e.id)).catch(e => { bad('encodeProgram failed: ' + e.message); return null; });
  if (!hash) { await browser.close(); server && server.close(); return finish(); }

  // 2) open the patient link
  await page.goto(base + 'patient.html#' + hash, { waitUntil: 'load' });
  await page.waitForSelector('.p-card, .p-error', { timeout: 20000 }).catch(() => {});
  if (await page.$('.p-error')) bad('patient page shows error: ' + (await page.textContent('.p-error')).trim());
  const cards = await page.$$eval('.p-card', c => c.length);
  if (cards !== exs.length) bad(`expected ${exs.length} exercise cards, got ${cards}`);
  const noSteps = await page.$$eval('.p-card', cs => cs.filter(c => !c.querySelector('.steps li')).map(c => c.querySelector('h2')?.textContent));
  if (noSteps.length) bad('cards without steps: ' + noSteps.join(', '));
  if (!(await page.textContent('#hello') || '').includes('فحص')) bad('patient name greeting missing');
  if (!await page.$('.p-guides li')) bad('guides section missing');

  // contact numbers
  const tels = await page.$$eval('.p-contact a.call', a => a.map(x => x.getAttribute('href')));
  const was = await page.$$eval('.p-contact a.wa', a => a.map(x => x.getAttribute('href')));
  if (!tels.length || tels.some(h => !/^tel:\+?\d{7,}$/.test(h))) bad('contact call links missing/broken: ' + tels.join(' '));
  if (!was.length || was.some(h => !/^https:\/\/wa\.me\/\d{9,}$/.test(h))) bad('contact WhatsApp links missing/broken: ' + was.join(' '));

  // videos: every video element must load metadata
  const withVideo = exs.filter(e => e.video).length;
  const vids = await page.$$eval('.p-card video', v => v.length);
  if (vids < withVideo) bad(`expected ${withVideo} videos, found ${vids} <video> elements`);
  const vres = await page.$$eval('.p-card video', vs => Promise.all(vs.map(v => new Promise(res => {
    const src = v.currentSrc || v.src || (v.querySelector('source') || {}).src;
    v.preload = 'metadata';
    const done = ok => res({ ok, src });
    if (v.readyState >= 1) return done(true);
    v.addEventListener('loadedmetadata', () => done(true), { once: true });
    v.addEventListener('error', () => done(false), { once: true });
    setTimeout(() => done(v.readyState >= 1), 15000);
    try { v.load(); } catch (e) {}
  }))));
  vres.filter(r => !r.ok).forEach(r => bad('video does not load: ' + r.src));

  // done checkbox → progress
  const box = await page.$('.p-card .p-done');
  if (box) { await box.click(); await page.waitForTimeout(300);
    const t = await page.textContent('#progTxt').catch(() => '');
    if (!/^1 من/.test((t || '').trim())) bad('progress did not update after ticking an exercise: "' + t + '"'); }
  else bad('no "خلّصت التمرين اليوم" checkbox');

  // visit logging
  await page.waitForTimeout(1000);
  if (!posts.length) bad('visit log was not sent to the tracker');
  else if (!/"k":"chk/.test(posts[0] || '')) bad('visit log body unexpected: ' + posts[0]);

  // broken link should show the friendly error, not crash
  const p2 = await ctx.newPage();
  await p2.goto(base + 'patient.html#_brokenlink', { waitUntil: 'load' });
  await p2.waitForSelector('.p-error', { timeout: 8000 }).catch(() => bad('broken link does not show the friendly error'));

  failed.forEach(f => bad('HTTP error: ' + f));
  [...new Set(errors)].forEach(e => bad('JS error: ' + e));
  console.log(`checked ${cards} cards, ${vres.length} videos, ${tels.length} phone numbers, ${posts.length} visit log(s)`);
  await browser.close(); server && server.close();
  finish();
})().catch(e => { bad('checker crashed: ' + e.stack); finish(); });

function finish() { console.log(problems.length ? `\n${problems.length} problem(s)` : '\nOK: patient page works'); process.exit(problems.length ? 1 : 0); }
