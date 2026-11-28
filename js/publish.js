/*
 * Publishing the therapist's own exercises to the website (GitHub Pages).
 *
 * The site is a GitHub repository. Publishing writes, in ONE commit:
 *   data/exercises.json            – every published exercise (names, steps, defaults, media paths)
 *   assets/images/<id>.<ext>       – the exercise picture
 *   assets/videos/<id>.<ext>       – the exercise video (when uploaded from the device)
 * GitHub Pages rebuilds the site about a minute later, and then every device and every patient sees them.
 *
 * Auth: a fine-grained personal access token (Contents: read & write, this repository only), pasted once in the
 * app and kept in this browser's localStorage. It is never written to the repository.
 */
(function () {
  'use strict';
  const S = window.S;
  const CFG = S.CFG;
  const API = 'https://api.github.com';
  const TOKEN_KEY = 'support.ghToken';
  const MAX_VIDEO = 50 * 1048576; // keep well under GitHub's 100 MB file limit (the upload is sent as base64)

  function repoInfo() {
    const g = CFG.github || {};
    let owner = g.owner, repo = g.repo;
    // Fallback: read it from the address, e.g. https://support-pt.github.io/support/
    const m = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
    if ((!owner || !repo) && m) { owner = m[1]; repo = location.pathname.split('/')[1] || (m[1] + '.github.io'); }
    return { owner: owner || '', repo: repo || '', branch: g.branch || 'main' };
  }
  const token = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } };
  function setToken(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ } }

  async function gh(path, opts) {
    opts = opts || {};
    const r = repoInfo();
    const url = API + '/repos/' + r.owner + '/' + r.repo + path;
    const res = await fetch(url, {
      method: opts.method || 'GET',
      headers: Object.assign({
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + (opts.token || token()),
        'X-GitHub-Api-Version': '2022-11-28'
      }, opts.body ? { 'Content-Type': 'application/json' } : {}),
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store'
    });
    if (!res.ok) {
      let msg = '';
      try { msg = (await res.json()).message || ''; } catch (e) { /* ignore */ }
      const err = new Error('GitHub ' + res.status + ' ' + msg);
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? null : res.json();
  }

  /** Check a token: returns {ok, reason}. */
  async function testToken(t) {
    try {
      const info = await gh('', { token: t });
      if (!info.permissions || !info.permissions.push) return { ok: false, reason: 'perm' };
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: e.status === 401 ? 'bad' : e.status === 404 ? 'repo' : 'net' };
    }
  }

  /* ---------- bytes helpers ---------- */
  function b64(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(s) {
    const bin = atob(s.replace(/\s/g, ''));
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  /** Git's blob id for these bytes, so unchanged files are not uploaded again. */
  async function gitSha(u8) {
    const head = new TextEncoder().encode('blob ' + u8.length + '\0');
    const all = new Uint8Array(head.length + u8.length);
    all.set(head); all.set(u8, head.length);
    const h = new Uint8Array(await crypto.subtle.digest('SHA-1', all));
    return Array.from(h, x => x.toString(16).padStart(2, '0')).join('');
  }
  function extOf(blob, kind) {
    const t = (blob && blob.type) || '';
    if (kind === 'image') return /png/.test(t) ? 'png' : /webp/.test(t) ? 'webp' : 'jpg';
    return /quicktime/.test(t) ? 'mov' : /webm/.test(t) ? 'webm' : 'mp4';
  }

  /**
   * Publish.
   *  locals:    own exercise records from this device (IndexedDB records, with image/video blobs)
   *  deletes:   ids to remove from the site
   *  progress:  callback(text)
   * Returns {published: [ids], skippedVideos: [names], commit}
   */
  async function publish(locals, deletes, progress, attempt) {
    attempt = attempt || 1;
    const r = repoInfo();
    progress(S.T('جاري الاتصال بالموقع…'));
    const ref = await gh('/git/ref/heads/' + r.branch);
    const headSha = ref.object.sha;
    const commit = await gh('/git/commits/' + headSha);
    const tree = await gh('/git/trees/' + commit.tree.sha + '?recursive=1');
    const files = {};
    tree.tree.forEach(t => { if (t.type === 'blob') files[t.path] = t.sha; });

    // Start from the exercises file AS IT IS in the repository now (another device may have published since).
    let data = { joints: {}, exercises: [] };
    if (files['data/exercises.json']) {
      const blob = await gh('/git/blobs/' + files['data/exercises.json']);
      data = JSON.parse(new TextDecoder().decode(unb64(blob.content)));
    }
    data.exercises = data.exercises || [];

    const changes = [];       // tree entries
    const keepPaths = new Set();
    const skippedVideos = [];
    const delSet = new Set(deletes);
    const localIds = new Set(locals.map(l => l.id));
    const mediaPathsOf = ex => [ex.image, ex.video].filter(p => p && !/^https?:/i.test(p)).map(p => p.split('?')[0]);

    // Exercises removed, or about to be replaced: their old media files may need deleting.
    const oldById = {};
    data.exercises.forEach(e => { oldById[e.id] = e; });
    let list = data.exercises.filter(e => !delSet.has(e.id) && !localIds.has(e.id));

    let i = 0;
    for (const rec of locals) {
      i++;
      progress(S.T('جاري رفع «') + rec.name_ar + S.T('» (') + i + S.T(' من ') + locals.length + ')…');
      const old = oldById[rec.id];
      const out = {
        id: rec.id, joint: rec.joint, name_ar: rec.name_ar, name_en: rec.name_en || '',
        steps_ar: rec.steps_ar || [], defaults: rec.defaults || {}, updated: rec.updated || Date.now()
      };
      if (rec.youtube) out.youtube = rec.youtube;
      const putFile = async (kind, blob) => {
        const u8 = new Uint8Array(await blob.arrayBuffer());
        const sha = await gitSha(u8);
        // The file name carries its content hash, so phones never show an old cached copy.
        const path = 'assets/' + (kind === 'image' ? 'images' : 'videos') + '/' + rec.id + '-' + sha.slice(0, 8) + '.' + extOf(blob, kind);
        keepPaths.add(path);
        if (files[path] !== sha) {
          const made = await gh('/git/blobs', { method: 'POST', body: { content: b64(u8), encoding: 'base64' } });
          changes.push({ path, mode: '100644', type: 'blob', sha: made.sha });
        }
        return path;
      };
      if (rec.image) out.image = await putFile('image', rec.image);
      if (rec.video && !rec.youtube) {
        if (rec.video.size > MAX_VIDEO) skippedVideos.push(rec.name_ar);
        else out.videoFile = await putFile('video', rec.video);
      }
      out.video = rec.youtube || out.videoFile || '';
      delete out.videoFile;
      // Media this exercise no longer uses (e.g. a removed video) gets deleted.
      if (old) mediaPathsOf(old).forEach(p => { if (!keepPaths.has(p) && files[p]) changes.push({ path: p, mode: '100644', type: 'blob', sha: null }); });
      list.push(out);
    }
    deletes.forEach(id => {
      const old = oldById[id];
      if (old) mediaPathsOf(old).forEach(p => { if (files[p]) changes.push({ path: p, mode: '100644', type: 'blob', sha: null }); });
    });

    data.exercises = list;
    data._updated = new Date().toISOString();
    data._note = 'هاد الملف بيكتبه التطبيق لما تضغط «نشر على الموقع». الأفضل ما تعدله باليد.';
    const json = new TextEncoder().encode(JSON.stringify(data, null, 1) + '\n');
    const jsonBlob = await gh('/git/blobs', { method: 'POST', body: { content: b64(json), encoding: 'base64' } });
    changes.push({ path: 'data/exercises.json', mode: '100644', type: 'blob', sha: jsonBlob.sha });

    progress(S.T('جاري حفظ التغييرات على الموقع…'));
    const newTree = await gh('/git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree: changes } });
    const names = locals.map(l => l.name_ar).slice(0, 5).join('، ');
    const msg = 'نشر التمارين من التطبيق' + (names ? ': ' + names : '') + (deletes.length ? ' (حذف ' + deletes.length + ')' : '');
    const newCommit = await gh('/git/commits', { method: 'POST', body: { message: msg, tree: newTree.sha, parents: [headSha] } });
    try {
      await gh('/git/refs/heads/' + r.branch, { method: 'PATCH', body: { sha: newCommit.sha, force: false } });
    } catch (e) {
      // Someone (another device) published at the same moment: start again from their version.
      if (e.status === 422 && attempt < 3) return publish(locals, deletes, progress, attempt + 1);
      throw e;
    }
    return { published: locals.map(l => l.id), skippedVideos, commit: newCommit.sha, data };
  }

  /** Save the list of guideline options (ice, heat…) to data/exercises.json. */
  async function publishGuides(guides, updated, attempt) {
    attempt = attempt || 1;
    const r = repoInfo();
    const ref = await gh('/git/ref/heads/' + r.branch);
    const headSha = ref.object.sha;
    const commit = await gh('/git/commits/' + headSha);
    const tree = await gh('/git/trees/' + commit.tree.sha + '?recursive=1');
    const f = tree.tree.find(t => t.path === 'data/exercises.json');
    let data = { joints: {}, exercises: [] };
    if (f) data = JSON.parse(new TextDecoder().decode(unb64((await gh('/git/blobs/' + f.sha)).content)));
    data.guides = guides;
    data.guidesUpdated = updated;
    const json = new TextEncoder().encode(JSON.stringify(data, null, 1) + '\n');
    const blob = await gh('/git/blobs', { method: 'POST', body: { content: b64(json), encoding: 'base64' } });
    const newTree = await gh('/git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree: [{ path: 'data/exercises.json', mode: '100644', type: 'blob', sha: blob.sha }] } });
    const newCommit = await gh('/git/commits', { method: 'POST', body: { message: 'تحديث قائمة الإرشادات من التطبيق', tree: newTree.sha, parents: [headSha] } });
    try {
      await gh('/git/refs/heads/' + r.branch, { method: 'PATCH', body: { sha: newCommit.sha, force: false } });
    } catch (e) {
      if (e.status === 422 && attempt < 3) return publishGuides(guides, updated, attempt + 1);
      throw e;
    }
  }

  /** Save one site-wide setting (e.g. the visit tracker address) into data/exercises.json. */
  async function publishSetting(key, value, attempt) {
    attempt = attempt || 1;
    const r = repoInfo();
    const ref = await gh('/git/ref/heads/' + r.branch);
    const headSha = ref.object.sha;
    const commit = await gh('/git/commits/' + headSha);
    const tree = await gh('/git/trees/' + commit.tree.sha + '?recursive=1');
    const f = tree.tree.find(t => t.path === 'data/exercises.json');
    let data = { joints: {}, exercises: [] };
    if (f) data = JSON.parse(new TextDecoder().decode(unb64((await gh('/git/blobs/' + f.sha)).content)));
    if (value) data[key] = value; else delete data[key];
    const json = new TextEncoder().encode(JSON.stringify(data, null, 1) + '\n');
    const blob = await gh('/git/blobs', { method: 'POST', body: { content: b64(json), encoding: 'base64' } });
    const newTree = await gh('/git/trees', { method: 'POST', body: { base_tree: commit.tree.sha, tree: [{ path: 'data/exercises.json', mode: '100644', type: 'blob', sha: blob.sha }] } });
    const newCommit = await gh('/git/commits', { method: 'POST', body: { message: 'تحديث الإعدادات من التطبيق (' + key + ')', tree: newTree.sha, parents: [headSha] } });
    try {
      await gh('/git/refs/heads/' + r.branch, { method: 'PATCH', body: { sha: newCommit.sha, force: false } });
    } catch (e) {
      if (e.status === 422 && attempt < 3) return publishSetting(key, value, attempt + 1);
      throw e;
    }
  }

  S.publisher = { repoInfo, token, setToken, testToken, publish, publishGuides, publishSetting, MAX_VIDEO };
})();
