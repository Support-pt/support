/* Simple PIN gate for the therapist screen. This only keeps curious visitors out;
   it is NOT real security (the site files are public). */
(function () {
  'use strict';
  const CFG = window.SUPPORT_CONFIG || {};
  const KEY = 'support.unlockedUntil';
  const lock = document.getElementById('lock');
  if (!lock || !CFG.pinHash) return;

  let until = 0;
  try { until = Number(localStorage.getItem(KEY)) || 0; } catch (e) { /* ignore */ }
  if (until > Date.now()) return;

  lock.hidden = false;
  document.documentElement.style.overflow = 'hidden';

  const dots = document.getElementById('pinDots');
  const err = document.getElementById('lockErr');
  const LEN = 4;
  let pin = '';

  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function draw() {
    dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('f', i < pin.length));
  }

  async function check() {
    if (!window.crypto || !crypto.subtle) {
      err.textContent = S.T('افتح الموقع من رابط https عشان يشتغل الرمز.');
      return;
    }
    const h = await sha256(pin);
    if (h === CFG.pinHash) {
      try { localStorage.setItem(KEY, String(Date.now() + (CFG.pinRememberDays || 30) * 864e5)); } catch (e) { /* ignore */ }
      lock.hidden = true;
      document.documentElement.style.overflow = '';
    } else {
      dots.classList.add('err');
      err.textContent = S.T('الرمز غلط، جرّب مرة ثانية');
      setTimeout(() => { dots.classList.remove('err'); pin = ''; draw(); }, 450);
    }
  }

  function press(k) {
    err.textContent = '';
    if (k === 'clear') pin = '';
    else if (k === 'back') pin = pin.slice(0, -1);
    else if (/^\d$/.test(k) && pin.length < LEN) pin += k;
    draw();
    if (pin.length === LEN) check();
  }

  document.getElementById('pinPad').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) press(b.dataset.k || b.textContent.trim());
  });
  document.addEventListener('keydown', e => {
    if (lock.hidden) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('back');
  });
})();
