/*
 * The therapist's own exercise library, saved in this browser (IndexedDB).
 * Each record: { id, joint, name_ar, name_en, steps_ar[], defaults{}, youtube,
 *                image: Blob|null, video: Blob|null, created, updated }
 * Nothing is uploaded anywhere. Use the backup button to move it to another device.
 */
(function () {
  'use strict';
  const DB = 'support-exercises', STORE = 'exercises', VER = 1;
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!window.indexedDB) { rej(new Error('IndexedDB not available')); return; }
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    // Ask the browser not to clear this data when space runs low.
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return dbp;
  }

  function tx(mode, fn) {
    return open().then(db => new Promise((res, rej) => {
      const t = db.transaction(STORE, mode);
      const st = t.objectStore(STORE);
      let out;
      const req = fn(st);
      if (req) req.onsuccess = () => { out = req.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('aborted'));
    }));
  }

  function newId() {
    return 'c-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function blobToDataURL(b) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result); r.onerror = () => rej(r.error);
      r.readAsDataURL(b);
    });
  }
  function dataURLToBlob(u) {
    return fetch(u).then(r => r.blob());
  }

  S.userLib = {
    newId,
    all: () => tx('readonly', st => st.getAll()).then(list => (list || []).sort((a, b) => (a.created || 0) - (b.created || 0))),
    get: id => tx('readonly', st => st.get(id)),
    put: rec => tx('readwrite', st => st.put(rec)),
    del: id => tx('readwrite', st => st.delete(id)),

    /** Full backup as a JSON Blob (media embedded as data URLs). */
    async exportBlob() {
      const list = await S.userLib.all();
      const out = [];
      for (const r of list) {
        const o = Object.assign({}, r);
        o.image = r.image ? await blobToDataURL(r.image) : null;
        o.video = r.video ? await blobToDataURL(r.video) : null;
        out.push(o);
      }
      return new Blob([JSON.stringify({ app: 'support-exercises', version: 1, exported: new Date().toISOString(), exercises: out })],
        { type: 'application/json' });
    },

    /** Restore from a backup file. Returns the number of exercises added or updated. */
    async importFile(file) {
      const data = JSON.parse(await file.text());
      if (!data || data.app !== 'support-exercises' || !Array.isArray(data.exercises)) throw new Error('not a backup file');
      let n = 0;
      for (const o of data.exercises) {
        if (!o.id || !o.name_ar) continue;
        const r = Object.assign({}, o);
        r.image = o.image ? await dataURLToBlob(o.image) : null;
        r.video = o.video ? await dataURLToBlob(o.video) : null;
        await S.userLib.put(r);
        n++;
      }
      return n;
    },

    /** Grab a still frame from a video file (used as the picture when none is given). */
    videoPoster(blob) {
      return new Promise(res => {
        const v = document.createElement('video');
        const url = URL.createObjectURL(blob);
        let done = false;
        const finish = b => { if (done) return; done = true; URL.revokeObjectURL(url); res(b); };
        v.muted = true; v.playsInline = true; v.preload = 'auto';
        v.onloadeddata = () => { try { v.currentTime = Math.min(1, (v.duration || 2) / 3); } catch (e) { finish(null); } };
        v.onseeked = () => {
          const c = document.createElement('canvas');
          const scale = Math.min(1, 1000 / (v.videoWidth || 1000));
          c.width = Math.round((v.videoWidth || 800) * scale); c.height = Math.round((v.videoHeight || 600) * scale);
          try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => finish(b), 'image/jpeg', 0.85); }
          catch (e) { finish(null); }
        };
        v.onerror = () => finish(null);
        setTimeout(() => finish(null), 8000);
        v.src = url;
      });
    },

    /** Shrink a picture before saving it (keeps the library small). */
    shrinkImage(file, maxW) {
      maxW = maxW || 1200;
      return new Promise(res => {
        const url = URL.createObjectURL(file);
        const im = new Image();
        im.onload = () => {
          const s = Math.min(1, maxW / im.naturalWidth);
          const c = document.createElement('canvas');
          c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          c.toBlob(b => res(b || file), 'image/jpeg', 0.86);
        };
        im.onerror = () => { URL.revokeObjectURL(url); res(file); };
        im.src = url;
      });
    }
  };
})();
