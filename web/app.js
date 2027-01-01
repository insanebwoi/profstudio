/* ProfStudio — event photo studio. Plain JS, no build step.
   Same app on the studio Mac (local mode) and on Vercel (cloud mode). */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const t = (k, v) => I18N.t(k, v);
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  };
  const api = async (path, opts = {}) => {
    const r = await fetch(path, { credentials: 'same-origin', ...opts });
    let data = null;
    try { data = await r.json(); } catch (_) {}
    if (r.status === 401 && S.status && S.status.team) { S.status.team = false; applyAccess(); }
    if (!r.ok) throw new Error((data && (data.detail || data.error)) || `Error ${r.status}`);
    return data;
  };
  const post = (path, body) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
  let toastT;
  const toast = (msg, ms = 2600) => {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), ms);
  };
  // `u` + pixel size = image URL (Drive photos load straight from Google)
  const src = (p, size) => p.u + size;
  const thumb = (p) => src(p, 520);
  const level = () => localStorage.getItem('ps-level') || 'balanced';
  const strength = (s) => (s >= 0.6 ? 's' : s >= 0.45 ? 'g' : 'p');
  const strengthKey = { s: 'strong', g: 'good', p: 'possible' };
  // camera times are wall-clock times stored as UTC, so show them in UTC
  const fmtDate = (ts) => ts ? new Date(ts * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) : '';
  const fmtLocal = (ms) => ms ? new Date(ms).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const natural = (a, b) => (a || '').localeCompare(b || '', undefined, { numeric: true });

  const S = { status: null, all: [], loadingGallery: false, folder: '', faces: '', query: '', tag: null, best: false,
    sort: localStorage.getItem('ps-sort') || 'new', lastIndexed: null, ctx: null, view: [] };
  const team = () => !!(S.status && S.status.team);
  const feat = (k) => !!(S.status && S.status.features && S.status.features[k]);
  const settings = () => (S.status && S.status.settings) || {};
  const eventName = () => (S.status && S.status.event) || 'Profcon';
  const site = () => (settings().site_url || (location.origin + location.pathname.replace(/(index|studio)\.html$/, ''))).replace(/\/+$/, '');
  const shareUrl = (token) => `${site()}/#/s/${token}`;
  const hit = (k, ids) => { if (feat('stats')) post('api/hit', { k, ids }).catch(() => {}); };
  const tagName = (i) => ((S.status && S.status.tags) || [])[i] || '';

  // ------------------------------------------------------------ face crop from the photo
  function faceCrop(el, photo, box, size) {
    const W = photo.w || 1000, H = photo.h || 1000;
    const fx1 = box[0] * W, fy1 = box[1] * H, fx2 = box[2] * W, fy2 = box[3] * H;
    const cx = (fx1 + fx2) / 2, cy = (fy1 + fy2) / 2;
    const side = Math.min(Math.max(fx2 - fx1, fy2 - fy1) * 1.7, W, H);
    const left = Math.min(Math.max(0, cx - side / 2), W - side);
    const top = Math.min(Math.max(0, cy - side * 0.45), H - side);
    const need = (2 * size * Math.max(W, H)) / side;           // source long side for a sharp crop
    const s = need <= 520 ? 520 : need <= 1024 ? 1024 : 2048;
    const k = size / side;
    el.style.width = `${size}px`; el.style.height = `${size}px`;
    el.style.backgroundImage = `url("${src(photo, s)}")`;
    el.style.backgroundSize = `${W * k}px ${H * k}px`;
    el.style.backgroundPosition = `${-left * k}px ${-top * k}px`;
    return el;
  }

  // ------------------------------------------------------------ justified grid
  function justify(el, items, opt = {}) {
    const W = el.clientWidth || el.parentElement.clientWidth;
    const small = W < 700;
    const target = opt.height || (small ? 128 : 232);
    const gap = small ? 4 : 6;
    el.innerHTML = '';
    let row = [], sum = 0;
    const emit = (rowItems, ht, stretch) => {
      const r = h('div', { class: 'jrow' });
      for (const it of rowItems) {
        const tl = tile(it, opt);
        tl.style.width = `${Math.floor(it._ar * ht)}px`;
        tl.style.height = `${Math.floor(ht)}px`;
        r.append(tl);
      }
      if (stretch && r.lastChild) r.lastChild.style.flex = '1';
      el.append(r);
    };
    for (const it of items) {
      it._ar = Math.min(3, Math.max(0.45, it.w && it.h ? it.w / it.h : 1.4));
      row.push(it); sum += it._ar;
      if (sum * target + gap * (row.length - 1) >= W) {
        emit(row, (W - gap * (row.length - 1)) / sum, true);
        row = []; sum = 0;
      }
    }
    if (row.length) emit(row, target, false);
  }

  function tile(it, opt = {}) {
    const lv = it.score != null && it.score < 1 ? strength(it.score) : null;
    const img = h('img', { alt: it.name || '', loading: 'lazy', decoding: 'async', src: thumb(it), referrerpolicy: 'no-referrer' });
    img.onload = () => img.classList.add('ld');
    const tl = h('div', { class: 'tile', tabindex: 0, 'data-id': it.id, title: lv ? t(strengthKey[lv]) : (it.name || '') },
      img,
      lv && opt.dots ? h('span', { class: `lvl ${lv}` }) : null,
      opt.badge !== false && it.nfaces ? h('span', { class: 'badge' }, plural(it.nfaces, 'face')) : null,
      opt.quality && it.grp && it.best ? h('span', { class: 'qbadge best', title: 'Best of a set of similar shots' }, '★') : null,
      opt.quality && it.blur ? h('span', { class: 'qbadge blur', title: 'Looks blurry' }, 'Blurry') : null,
      h('span', { class: 'tick' }));
    tl.addEventListener('click', () => {
      const sel = opt.selection;
      if (sel && sel.on) { sel.toggle(it.id, tl); return; }
      opt.onOpen ? opt.onOpen(it) : openPhoto(it.id, opt.list, it.face);
    });
    tl.addEventListener('keydown', (e) => e.key === 'Enter' && tl.click());
    return tl;
  }

  // ------------------------------------------------------------ select + download
  const frameOn = () => localStorage.getItem('ps-frame') === '1';
  class Selection {
    constructor(gridEl, barEl, getItems, label) {
      this.grid = gridEl; this.bar = barEl; this.getItems = getItems; this.label = label;
      this.on = false; this.ids = new Set();
    }
    toggle(id, el) {
      this.ids.has(id) ? this.ids.delete(id) : this.ids.add(id);
      el.classList.toggle('sel', this.ids.has(id));
      this.renderBar();
    }
    start() { this.on = true; this.ids.clear(); this.grid.classList.add('selecting'); this.renderBar(); }
    stop() { this.on = false; this.ids.clear(); this.grid.classList.remove('selecting'); $$('.tile.sel', this.grid).forEach((x) => x.classList.remove('sel')); this.renderBar(); }
    renderBar(title) {
      const items = this.getItems();
      if (title !== undefined) this.title = title;
      this.bar.innerHTML = '';
      this.bar.append(h('div', { class: 't' }, this.title || '', ' ', h('span', {}, items.length ? I18N.plural(items.length) : '')));
      if (!items.length) return;
      const acts = h('div', { class: 'acts' });
      const chk = h('input', { type: 'checkbox', checked: frameOn(), onchange: (e) => localStorage.setItem('ps-frame', e.target.checked ? '1' : '0') });
      acts.append(h('label', { class: 'check frame-opt', title: 'Adds a slim event strip under each photo' }, chk, ' ', t('with_frame', { event: eventName() })));
      if (this.on) {
        acts.append(
          h('button', { class: 'btn small ghost', onclick: () => this.stop() }, t('cancel')),
          h('button', { class: 'btn small primary', disabled: !this.ids.size, onclick: () => downloadZip(items.filter((i) => this.ids.has(i.id)), this.label()) }, t('download_n', { n: this.ids.size || '' })));
      } else {
        acts.append(
          h('button', { class: 'btn small ghost', onclick: () => this.start() }, t('select')),
          h('button', { class: 'btn small primary', onclick: () => downloadZip(items, this.label()) }, t('download_all')));
      }
      this.bar.append(acts);
    }
  }

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function fetchPhoto(p) {
    const r = await fetch(p.o, { referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error();
    let blob = await r.blob();
    if (frameOn()) blob = await Media.frame(blob, { event: eventName(), credit: p.credit || '', site: site() });
    return blob;
  }
  const fileName = (p) => {
    const n = p.name || `photo-${p.id}.jpg`;
    return frameOn() ? n.replace(/(\.[^.]+)?$/, '-framed.jpg') : n;
  };

  async function downloadOne(p) {
    toast(`${t('download')}…`);
    try { saveBlob(await fetchPhoto(p), fileName(p)); hit('download', [p.id]); }
    catch (_) { window.open(p.o, '_blank', 'noopener'); }
  }

  /** Originals are fetched in the browser and zipped here (no server needed). */
  async function downloadZip(items, name) {
    if (!items.length) return;
    if (items.length === 1) return downloadOne(items[0]);
    const PART = 60;
    const parts = Math.ceil(items.length / PART);
    const bar = h('div', { class: 'zip-bar' }, h('div', { class: 't' }, '…'), h('div', { class: 'progress' }, h('div')));
    document.body.append(bar);
    let done = 0;
    try {
      for (let p = 0; p < parts; p++) {
        const chunk = items.slice(p * PART, (p + 1) * PART);
        const files = new Array(chunk.length);
        const used = new Set();
        let next = 0;
        const worker = async () => {
          while (next < chunk.length) {
            const i = next++;
            const it = chunk[i];
            try {
              const blob = await fetchPhoto(it);
              let fn = fileName(it);
              const base = fn.replace(/(\.[^.]+)?$/, ''), ext = (fn.match(/\.[^.]+$/) || ['.jpg'])[0];
              for (let k = 1; used.has(fn); k++) fn = `${base}-${k}${ext}`;
              used.add(fn);
              files[i] = { name: fn, data: new Uint8Array(await blob.arrayBuffer()) };
            } catch (_) { /* skip a photo that won't download */ }
            done++;
            bar.firstChild.textContent = t('preparing', { a: done, b: items.length });
            bar.lastChild.firstChild.style.width = `${(done / items.length) * 100}%`;
          }
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
        const ok = files.filter(Boolean);
        if (ok.length) saveBlob(MiniZip.zip(ok), `${name}${parts > 1 ? `-part${p + 1}` : ''}.zip`);
      }
      hit('download', items.slice(0, 100).map((i) => i.id));
      toast(parts > 1 ? t('saved_parts', { n: parts }) : t('saved'));
    } catch (e) { toast(t('download_failed')); }
    bar.remove();
  }

  // ------------------------------------------------------------ routing
  const views = ['photos', 'people', 'person', 'findme', 'highlights', 'assets', 'programme', 'shared', 'live', 'livehub', 'dashboard', 'studio'];
  const teamViews = new Set(['photos', 'people', 'person', 'dashboard', 'livehub']);
  function route() {
    const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
    const [name, arg] = path.split('/');
    const params = new URLSearchParams(query || '');
    if (name === 'photo' && arg && team()) {
      if (!S.tabShown) showTab('photos');
      showViewer(+arg, params.get('f') ? +params.get('f') : null);
      return;
    }
    if (params.get('v') && S.simple && S.simple.base === `#/${path}`) {
      if (S.tabShown !== S.simple.tab) showTab(S.simple.tab, arg, true);
      showSimple(+params.get('v'));
      return;
    }
    closeViewerUI();
    if (name === 's' && arg) { showTab('shared', arg); return; }
    if (name === 'live') {                 // a live session link, or (team) the page that makes them
      if (arg) { if (S.tabShown !== 'live' || S.tabArg !== arg) { showTab('live', arg); Live.open(arg, params.get('hk')); } return; }
      showTab(team() ? (feat('live') ? 'livehub' : 'photos') : 'findme'); return;
    }
    let tab = views.includes(name) ? name : (team() ? 'photos' : 'findme');
    if (teamViews.has(tab) && !team()) tab = 'findme';
    if (tab === 'studio' && !(S.status && S.status.admin)) tab = team() ? 'photos' : 'findme';
    showTab(tab, arg);
  }

  function showTab(tab, arg, keep) {
    if (tab !== 'live' && window.Live && Live.active()) Live.close();
    const same = S.tabShown === tab && S.tabArg === arg;
    S.tabShown = tab; S.tabArg = arg;
    views.forEach((v) => $(`#view-${v}`).classList.toggle('on', v === tab));
    const navTab = tab === 'person' ? 'people' : tab === 'livehub' ? 'live' : tab;
    $$('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === navTab));
    const at = tab === 'assets' && arg === 'reels' ? '#/assets/reels' : `#/${tab}`;
    $$('#menu a').forEach((a) => (a.getAttribute('href') === at ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    if (keep && same) return;
    if (!same && !team()) window.scrollTo(0, 0);        // every public page starts at its yellow band
    if (tab === 'photos') { if (!S.all.length) loadGallery(); else requestAnimationFrame(renderGallery); }
    if (tab === 'people') loadPeople();
    if (tab === 'person') loadPerson(+arg);
    if (tab === 'studio') renderStudio();
    if (tab === 'dashboard') loadDashboard();
    if (tab === 'highlights' && !same) loadHighlights();
    if (tab === 'assets' && !same) Assets.show(arg);
    if (tab === 'programme') renderProgramme();
    if (tab === 'livehub') Live.hub($('#liveHub'), feat('live'));
    if (tab === 'shared' && !same) loadShared(arg);
    if (tab === 'findme') setTimeout(() => FaceScan.init().catch(() => {}), 600);   // warm up the scanner
  }

  // ------------------------------------------------------------ gallery (team)
  async function loadGallery() {
    if (S.loadingGallery || !team()) return;
    S.loadingGallery = true;
    const items = [];
    try {
      let offset = 0, total = 0;
      do {
        const d = await api(`api/photos?offset=${offset}&limit=2000`);
        total = d.total; items.push(...d.items); offset += d.items.length;
        S.all = items.slice();
        renderGallery();
        if (!d.items.length) break;
      } while (offset < total);
    } catch (e) { toast(e.message); }
    S.loadingGallery = false;
    if (!S.all.length) renderGallery();
    $('#newPill').hidden = true;
    S.lastIndexed = S.status ? S.status.indexed : null;
    renderFolders();
  }

  function matchesQuery(p, words) {
    if (!words.length) return true;
    const names = (S.status.tags || []), syn = (S.status.tag_words || []);
    const hay = [p.folder || '', p.name || '', p.credit || ''].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w) || (p.tags || []).some((i) =>
      (names[i] || '').toLowerCase().startsWith(w) || (syn[i] || '').split(' ').some((x) => x && x.startsWith(w))));
  }
  function filtered(skipTag) {
    const words = S.query.toLowerCase().split(/\s+/).filter(Boolean);
    return S.all.filter((p) =>
      (!S.folder || p.folder === S.folder || (p.folder || '').startsWith(`${S.folder}/`)) &&
      (S.faces !== 'with' || p.nfaces > 0) && (S.faces !== 'group' || p.nfaces >= 4) &&
      (!S.best || ((!p.grp || p.best) && !p.blur)) &&
      (skipTag || S.tag == null || (p.tags || []).includes(S.tag)) &&
      matchesQuery(p, words));
  }

  function timeline(items) {
    const sched = settings().schedule || [];
    const groups = new Map();
    for (const p of items) {
      let key, title, order;
      if (p.taken) {
        const s = sched.find((x) => p.taken >= x.start && p.taken < x.end);
        const day = new Date(p.taken * 1000).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
        if (s) { key = `s${s.start}`; title = `${day} · ${s.title}`; order = s.start; }
        else { const hr = Math.floor(p.taken / 3600); key = `h${hr}`; order = hr * 3600; title = `${day} · ${new Date(hr * 3600e3).toLocaleTimeString([], { hour: 'numeric', timeZone: 'UTC' })}`; }
      } else {                   // no camera time: one group per folder, "Day 1" before "Day 2"
        const day = /day\s*(\d+)/i.exec(p.folder || '');
        key = `f${p.folder || ''}`; title = p.folder || 'Other photos'; order = day ? 1e12 + +day[1] : 2e12;
      }
      if (!groups.has(key)) groups.set(key, { title, order, items: [] });
      groups.get(key).items.push(p);
    }
    const out = [...groups.values()].sort((a, b) => a.order - b.order || natural(a.title, b.title));
    out.forEach((g) => g.items.sort((a, b) => (a.taken || 0) - (b.taken || 0) || natural(a.name, b.name)));
    return out;
  }

  function renderGallery() {
    const el = $('#gallery');
    const items = filtered();
    $('#photoCount').textContent = S.all.length ? (items.length === S.all.length ? S.all.length.toLocaleString() : `${items.length.toLocaleString()} of ${S.all.length.toLocaleString()}`) : '';
    renderTags();
    const empty = $('#photosEmpty');
    if (!items.length && !S.loadingGallery) {
      el.innerHTML = '';
      empty.hidden = false;
      const st = S.status || {};
      empty.innerHTML = '';
      if (S.all.length) empty.append('No photos match this filter.');
      else if (st.job && st.job.state !== 'idle') empty.append(h('b', {}, 'Analysing photos…'), h('br'), 'They appear here as soon as they are ready.');
      else if (st.admin) empty.append(h('b', {}, 'No photos yet.'), h('br'), 'Add your Google Drive folder in the Studio.', h('br'), h('a', { class: 'btn primary', href: '#/studio' }, 'Add photos'));
      else empty.append(h('b', {}, 'Photos are on their way.'), h('br'), 'Check back soon.');
      return;
    }
    empty.hidden = true;
    el.innerHTML = '';
    const opt = { quality: true, list: () => S.view.map((i) => i.id) };
    if (S.sort === 'timeline') {
      const groups = timeline(items);
      S.view = groups.flatMap((g) => g.items);
      for (const g of groups) {
        const grid = h('div', { class: 'justified' });
        el.append(h('h3', { class: 'tl-head' }, g.title, h('span', {}, I18N.plural(g.items.length))), grid);
        justify(grid, g.items, opt);
      }
    } else {
      S.view = items.slice().sort((a, b) => (b.taken || 0) - (a.taken || 0) || b.id - a.id);
      const grid = h('div', { class: 'justified' });
      el.append(grid);
      justify(grid, S.view, opt);
    }
  }

  function renderFolders() {
    const box = $('#folderChips');
    box.innerHTML = '';
    const c = new Map();
    S.all.forEach((p) => c.set(p.folder || '', (c.get(p.folder || '') || 0) + 1));
    if (c.size < 2) return;
    const mk = (label, val) => h('button', {
      class: `chip ${S.folder === val ? 'on' : ''}`,
      onclick: () => { S.folder = val; renderFolders(); renderGallery(); },
    }, label);
    box.append(mk('All', ''));
    [...c.keys()].sort(natural).forEach((f) => box.append(mk(f || 'Main folder', f)));
  }

  function renderTags() {
    const box = $('#tagChips');
    box.innerHTML = '';
    const names = (S.status && S.status.tags) || [];
    if (!names.length || !S.all.length) return;
    const counts = new Map();
    filtered(true).forEach((p) => (p.tags || []).forEach((i) => counts.set(i, (counts.get(i) || 0) + 1)));
    [...counts].sort((a, b) => b[1] - a[1]).forEach(([i, n]) => box.append(h('button', {
      class: `chip small ${S.tag === i ? 'on' : ''}`,
      onclick: () => { S.tag = S.tag === i ? null : i; renderGallery(); },
    }, names[i], h('span', {}, ` ${n}`))));
  }

  $('#facesFilter').addEventListener('change', (e) => { S.faces = e.target.value; renderGallery(); });
  $('#sortSel').value = S.sort;
  $('#sortSel').addEventListener('change', (e) => { S.sort = e.target.value; localStorage.setItem('ps-sort', S.sort); renderGallery(); });
  $('#bestBtn').addEventListener('click', () => { S.best = !S.best; $('#bestBtn').classList.toggle('on', S.best); renderGallery(); });
  $('#photoSearch').addEventListener('input', debounce((e) => { S.query = e.target.value; renderGallery(); }, 200));
  $('#newPill').addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); loadGallery(); });

  // ------------------------------------------------------------ viewer (team)
  const V = { pid: null, photo: null, match: null, sel: null, items: [], reqId: 0 };
  const viewerSel = new Selection($('#vResults'), $('#vBar'), () => V.items, () => `photos-${V.selLabel || 'photos'}`);

  function openPhoto(pid, list, face) {
    S.ctx = typeof list === 'function' ? list() : (list || S.ctx || S.view.map((i) => i.id));
    location.hash = `#/photo/${pid}${face ? `?f=${face}` : ''}`;
  }

  function setImage(p, req) {
    const img = $('#vImg');
    img.src = thumb(p);
    const big = Math.max($('#vStage').clientWidth, $('#vStage').clientHeight) * (window.devicePixelRatio || 1) > 1100 ? 2048 : 1280;
    const full = new Image();
    full.referrerPolicy = 'no-referrer';
    full.onload = () => { if (req === V.reqId) img.src = full.src; };
    full.src = src(p, big);
  }

  function openViewerShell(simple) {
    const v = $('#viewer');
    v.hidden = false;
    v.classList.toggle('simple', !!simple);
    document.body.style.overflow = 'hidden';
  }

  async function showViewer(pid, faceHint) {
    openViewerShell(false);
    if (!S.ctx) S.ctx = S.view.map((i) => i.id);
    const req = ++V.reqId;
    V.pid = pid; V.simple = false;
    viewerSel.stop();
    $('#vBoxes').innerHTML = '';
    $('#vFaces').innerHTML = '';
    $('#vTags').innerHTML = '';
    $('#vResults').innerHTML = Array.from({ length: 9 }, () => '<div class="skel"></div>').join('');
    $('#vBar').innerHTML = '';
    let photo;
    try { photo = await api(`api/photo/${pid}`); } catch (e) { toast('Photo not found'); closeViewer(); return; }
    if (req !== V.reqId) return;
    V.photo = photo;
    fitFrame();
    setImage(photo, req);
    $('#vName').textContent = photo.name || 'Photo';
    $('#vMeta').textContent = [photo.folder, fmtDate(photo.taken), photo.nfaces ? plural(photo.nfaces, 'face') : 'no faces',
      photo.credit ? `Photo: ${photo.credit}` : null].filter(Boolean).join(' · ');
    const drive = $('#vDrive');
    drive.hidden = !photo.link; if (photo.link) drive.href = photo.link;
    paintStar();
    const tags = $('#vTags');
    (photo.tags || []).forEach((i) => tags.append(h('span', { class: 'vt' }, tagName(i))));
    if (photo.grp) tags.append(h('span', { class: 'vt q' }, photo.best ? '★ Best of similar shots' : 'Has a sharper near-copy'));
    if (photo.blur) tags.append(h('span', { class: 'vt q' }, 'Looks blurry'));
    const idx = (S.ctx || []).indexOf(pid);
    $('#vPrev').hidden = idx <= 0;
    $('#vNext').hidden = idx < 0 || idx >= S.ctx.length - 1;
    drawBoxes();
    const scan = $('#vScan'); scan.classList.remove('on'); void scan.offsetWidth; scan.classList.add('on');
    await loadMatches(req, faceHint);
  }

  async function loadMatches(req, faceHint) {
    let m;
    try { m = await api(`api/match/photo/${V.pid}?lv=${level()}`); } catch (e) { toast(e.message); return; }
    if (req !== V.reqId) return;
    V.match = m;
    const chips = $('#vFaces');
    chips.innerHTML = '';
    if (!m.people.length) {
      $('#vResults').innerHTML = '';
      $('#vResults').append(h('div', { class: 'v-empty' }, m.all_faces
        ? 'The faces in this photo are too small or blurry to match. Try a closer photo.'
        : 'No faces in this photo. Pick a photo with people in it to find their other photos.'));
      $('#vBar').innerHTML = '';
      return;
    }
    m.people.forEach((p, i) => {
      chips.append(h('button', { class: `fchip ${p.count ? '' : 'none'}`, 'data-key': `f${p.id}`, onclick: () => select(`f${p.id}`), title: p.name || `Person ${i + 1}` },
        faceCrop(h('div', { class: 'im face-circle' }), V.photo, p.box, 56),
        h('div', { class: 'c' }, p.name ? p.name.split(' ')[0] : `${p.count}`)));
    });
    if (m.together_count >= 2) {
      chips.append(h('button', { class: `fchip together ${m.together.length ? '' : 'none'}`, 'data-key': 'together', onclick: () => select('together'), title: 'Photos with all of them together' },
        h('div', { class: 'im' }, `${m.together_count}×`),
        h('div', { class: 'c' }, 'Together')));
    }
    let key = `f${m.people[0].id}`;
    if (faceHint && m.people.some((p) => p.id === faceHint)) key = `f${faceHint}`;
    else if (V.keepTogether && m.together_count >= 2) key = 'together';
    select(key);
  }

  function select(key) {
    V.sel = key;
    V.keepTogether = key === 'together';
    const m = V.match;
    let items, title;
    if (key === 'together') {
      items = m.together; title = 'Together'; V.selLabel = 'together';
    } else {
      const p = m.people.find((x) => `f${x.id}` === key);
      items = p.matches; title = p.name || 'This person';
      V.selLabel = (p.name || 'person').toLowerCase().replace(/\s+/g, '-');
    }
    V.items = items;
    $$('.fchip', $('#vFaces')).forEach((c) => c.classList.toggle('on', c.dataset.key === key));
    $$('.fbox', $('#vBoxes')).forEach((b) => b.classList.toggle('on', key === 'together' ? m.people.slice(0, 6).some((p) => `f${p.id}` === b.dataset.key) && b.dataset.big === '1' : b.dataset.key === key));
    viewerSel.stop();
    viewerSel.renderBar(title);
    const box = $('#vResults');
    box.innerHTML = '';
    if (!items.length) {
      box.append(h('div', { class: 'v-empty' }, key === 'together'
        ? 'No other photos with all of these people together.'
        : `No other photos found${level() === 'strict' ? ' on Strict. Try Balanced or Loose.' : level() === 'balanced' ? '. Try Loose to see possible matches.' : '.'}`));
      return;
    }
    const ids = items.map((i) => i.id);
    for (const it of items) {
      box.append(tile(it, {
        badge: false, dots: true, selection: viewerSel,
        onOpen: () => { S.ctx = ids; location.hash = `#/photo/${it.id}${it.face ? `?f=${it.face}` : ''}`; },
      }));
    }
  }

  function drawBoxes() {
    const box = $('#vBoxes');
    box.innerHTML = '';
    if (!V.photo || !V.photo.faces) return;
    V.photo.faces.forEach((f) => {
      const [x1, y1, x2, y2] = f.box;
      box.append(h('div', {
        class: `fbox ${f.usable ? '' : 'weak'}`, 'data-key': `f${f.id}`, 'data-big': f.size >= 40 ? '1' : '0',
        style: `left:${x1 * 100}%;top:${y1 * 100}%;width:${(x2 - x1) * 100}%;height:${(y2 - y1) * 100}%`,
        onclick: () => f.usable && V.match && V.match.people.some((p) => p.id === f.id) && select(`f${f.id}`),
      }, h('span', { class: 'n' }, f.name || (f.usable ? 'Find this person' : 'Too small to match'))));
    });
  }

  function fitFrame() {
    if (!V.photo) return;
    const st = $('#vStage');
    const cs = getComputedStyle(st);
    const W = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const ar = (V.photo.w || 3) / (V.photo.h || 2);
    let w = W, hh = W / ar;
    if (hh > H) { hh = H; w = H * ar; }
    const fr = $('#vFrame');
    fr.style.width = `${Math.floor(w)}px`; fr.style.height = `${Math.floor(hh)}px`;
  }

  // simple viewer for Find me results and share links (public): photo + download + card
  function showSimple(pid) {
    const items = (S.simple && S.simple.items) || [];
    const i = items.findIndex((x) => x.id === pid);
    if (i < 0) { closeViewerUI(); return; }
    openViewerShell(true);
    const p = items[i];
    const req = ++V.reqId;
    V.pid = pid; V.photo = p; V.simple = true;
    S.ctx = items.map((x) => x.id);
    $('#vBoxes').innerHTML = '';
    fitFrame();
    setImage(p, req);
    $('#vName').textContent = t('photo_x_of_y', { a: i + 1, b: items.length });
    $('#vMeta').textContent = [p.folder, p.score != null && p.score < 1 ? t(strengthKey[strength(p.score)]) : null, p.credit ? `Photo: ${p.credit}` : null].filter(Boolean).join(' · ');
    $('#vPrev').hidden = i <= 0;
    $('#vNext').hidden = i >= items.length - 1;
  }

  function step(d) {
    const idx = (S.ctx || []).indexOf(V.pid);
    const next = S.ctx && S.ctx[idx + d];
    if (next == null) return;
    location.replace(V.simple ? `${S.simple.base}?v=${next}` : `#/photo/${next}`);
  }

  function closeViewerUI() {
    const v = $('#viewer');
    if (v.hidden) return;
    v.hidden = true; V.reqId++; V.pid = null; V.photo = null; V.simple = false;
    document.body.style.overflow = '';
    const pid = V.lastPid;
    if (pid) requestAnimationFrame(() => {
      const el = $(`.view.on .tile[data-id="${pid}"]`);
      if (el) { el.scrollIntoView({ block: 'nearest' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1300); }
    });
  }
  function closeViewer() {
    V.lastPid = V.pid;
    if (V.simple) { location.hash = S.simple.base; return; }
    location.hash = S.tabShown === 'person' && S.personId ? `#/person/${S.personId}` : `#/${S.tabShown || 'photos'}`;
  }

  $('#vClose').onclick = closeViewer;
  $('#vPrev').onclick = () => step(-1);
  $('#vNext').onclick = () => step(1);
  $('#vDownload').onclick = () => V.photo && downloadOne(V.photo);
  $('#vCard').onclick = () => V.photo && openCard(S.simple ? S.simple.items : [V.photo], V.photo.id);
  document.addEventListener('keydown', (e) => {
    if ($('#viewer').hidden) { if (e.key === 'Escape') $$('.modal:not(#assetModal)').forEach((m) => (m.hidden = true)); return; }
    if (e.key === 'Escape') closeViewer();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  window.addEventListener('resize', debounce(() => {
    fitFrame();
    if (S.tabShown === 'photos') renderGallery();
    if (S.tabShown === 'person' && S.person) renderPerson();
    if (S.tabShown === 'findme' && S.findItems) renderFindme();
    if (S.tabShown === 'shared' && S.sharedItems) renderShared();
  }, 150));

  // level control (Strict / Balanced / Loose), shared by the viewer and Find me
  function paintLevel() { $$('#levelSeg button, #findLevel button').forEach((b) => b.classList.toggle('on', b.dataset.lv === level())); }
  $$('#levelSeg button, #findLevel button').forEach((b) => b.addEventListener('click', () => {
    localStorage.setItem('ps-level', b.dataset.lv); paintLevel();
    if (V.pid && !V.simple) { const keep = V.sel && V.sel.startsWith('f') ? +V.sel.slice(1) : null; loadMatches(V.reqId, keep); }
    if (S.me) searchFaces();
  }));
  paintLevel();

  // ------------------------------------------------------------ people (team)
  async function loadPeople() {
    S.people = await api('api/people');
    renderPeople();
  }
  function renderPeople() {
    const ps = S.people || [];
    const qy = $('#peopleSearch').value.trim().toLowerCase();
    const list = qy ? ps.filter((p) => (p.name || `person ${p.id}`).toLowerCase().includes(qy)) : ps;
    const el = $('#people');
    el.innerHTML = '';
    $('#peopleCount').textContent = ps.length ? ps.length.toLocaleString() : '';
    $('#peopleEmpty').hidden = !!ps.length;
    const size = window.innerWidth < 700 ? 88 : 120;
    list.forEach((p) => el.append(h('a', { class: 'person', href: `#/person/${p.id}` },
      p.cover ? faceCrop(h('div', { class: 'ph face-circle' }), p.cover, p.cover.box, size) : h('div', { class: 'ph face-circle' }),
      h('div', { class: `nm ${p.name ? '' : 'anon'}` }, p.name || `Person ${p.id}`),
      h('div', { class: 'ct' }, plural(p.nphotos, 'photo')))));
  }
  $('#peopleSearch').addEventListener('input', debounce(renderPeople, 150));

  const personSel = new Selection($('#personGrid'), $('#personBar'), () => (S.person ? S.person.matches : []), () => `photos-${((S.person && S.person.name) || 'person').toLowerCase().replace(/\s+/g, '-')}`);
  async function loadPerson(pid) {
    S.personId = pid;
    try { S.person = await api(`api/people/${pid}`); } catch (e) { toast('Person not found'); location.hash = '#/people'; return; }
    const p = S.person;
    const fc = $('#personFace');
    if (p.cover) faceCrop(fc, p.cover, p.cover.box, 84);
    $('#personName').textContent = p.name || `Person ${p.id}`;
    $('#personSub').textContent = `In ${plural(p.nphotos, 'photo')}`;
    $('#personHideBtn').hidden = !feat('hide');
    personSel.stop();
    personSel.renderBar('All photos');
    renderPerson();
  }
  function renderPerson() {
    const items = S.person.matches;
    justify($('#personGrid'), items, { selection: personSel, quality: true, list: () => items.map((i) => i.id) });
  }
  $('#renameBtn').onclick = async () => {
    const p = S.person; if (!p) return;
    const name = prompt('Name this person (e.g. a speaker)', p.name || '');
    if (name === null) return;
    try { await post(`api/people/${p.id}/name`, { name }); toast('Saved'); loadPerson(p.id); } catch (e) { toast(e.message); }
  };
  $('#personShareBtn').onclick = async () => {
    const p = S.person; if (!p) return;
    try {
      const d = await post('api/share', { person: p.id });
      openLink(shareUrl(d.token), p.name ? `A page with every photo of ${p.name}. It keeps up with new photos.` : 'A page with these photos. Name this person first to make a page that keeps up with new photos.',
        `${p.name ? `${p.name}: ` : ''}${eventName()} photos`);
    } catch (e) { toast(e.message); }
  };
  $('#personHideBtn').onclick = async () => {
    const p = S.person; if (!p) return;
    if (!confirm('Keep this person out of public Find me search? (For children, or anyone who asked.) You can undo it in the Dashboard.')) return;
    try { await post('api/hidden', { person: p.id }); toast('Hidden from public search'); } catch (e) { toast(e.message); }
  };
  /** The sharpest photos, one per set of near-copies, biggest face first. */
  function bestFor(items, n) {
    const seen = new Set(), out = [];
    const faceArea = (it) => (it.box ? (it.box[2] - it.box[0]) * (it.box[3] - it.box[1]) : 0);
    const ranked = items.filter((i) => !i.blur).sort((a, b) => (b.q || 50) / 100 + faceArea(b) * 8 - ((a.q || 50) / 100 + faceArea(a) * 8));
    for (const it of ranked.length ? ranked : items) {
      if (it.grp && seen.has(it.grp)) continue;
      if (it.grp) seen.add(it.grp);
      out.push(it);
      if (out.length >= n) break;
    }
    return out;
  }
  $('#reelBtn').onclick = async () => {
    const p = S.person; if (!p) return;
    const m = $('#reelModal');
    m.hidden = false;
    $('#reelVideo').hidden = true; $('#reelSave').hidden = true; $('#reelBar').style.width = '0';
    const items = bestFor(p.matches, 8);
    try {
      const { blob, ext } = await Media.reel(items, { title: p.name || '', event: eventName(), site: site() }, (msg, f) => {
        $('#reelMsg').textContent = msg; $('#reelBar').style.width = `${f * 100}%`;
      });
      const url = URL.createObjectURL(blob);
      const v = $('#reelVideo'); v.src = url; v.hidden = false; v.play().catch(() => {});
      const a = $('#reelSave'); a.href = url; a.download = `${(p.name || `person-${p.id}`).toLowerCase().replace(/\s+/g, '-')}-reel.${ext}`; a.hidden = false;
      $('#reelMsg').textContent = `${items.length} photos · ${ext.toUpperCase()}${ext === 'webm' ? ' (Instagram and WhatsApp accept MP4 best: make reels in Safari or a recent Chrome)' : ''}`;
      hit('reel');
    } catch (e) { $('#reelMsg').textContent = e.message; }
  };

  // ------------------------------------------------------------ find me (public, on-device scan)
  const findSel = new Selection($('#findmeGrid'), $('#findmeBar'), () => S.findItems || [], () => 'my-photos');
  const setFindMsg = (msg, spin) => {
    const bar = $('#findmeBar');
    bar.innerHTML = '';
    bar.append(h('div', { class: 't scan-note' }, spin ? h('span', { class: 'spinner' }) : null, msg));
  };
  function cropFace(canvas, box, size = 96) {
    const W = canvas.width, H = canvas.height;
    const [x1, y1, x2, y2] = [box[0] * W, box[1] * H, box[2] * W, box[3] * H];
    const side = Math.max(x2 - x1, y2 - y1) * 1.5, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
    const c = document.createElement('canvas'); c.width = c.height = size;
    c.getContext('2d').drawImage(canvas, cx - side / 2, cy - side / 2, side, side, 0, 0, size, size);
    return c.toDataURL('image/jpeg', 0.85);
  }
  async function onSelfie(file) {
    if (!file) return;
    $('#findmeStart').hidden = true;
    $('#findmeResult').hidden = false;
    $('#selfieImg').src = URL.createObjectURL(file);
    $$('.fbox', $('#selfieFrame')).forEach((b) => b.remove());
    $('#findmeGrid').innerHTML = '';
    $('#findActions').hidden = true;
    $('#friends').innerHTML = '';
    S.findItems = null; S.me = null; S.friends = []; renderFriends();
    let res;
    try { res = await FaceScan.scan(file, (m) => setFindMsg(m === 'Loading face scanner…' ? t('loading_scanner') : t('finding_face'), true)); }
    catch (e) { setFindMsg(e.message || 'The face scanner could not start on this browser.'); return; }
    if (!res.faces.length) { setFindMsg(t('no_face')); return; }
    S.selfie = res;
    res.faces.forEach((f, i) => {
      const [x1, y1, x2, y2] = f.box;
      $('#selfieFrame').append(h('div', {
        class: `fbox ${i === 0 ? 'on' : ''}`,
        style: `left:${x1 * 100}%;top:${y1 * 100}%;width:${(x2 - x1) * 100}%;height:${(y2 - y1) * 100}%`,
        onclick: (e) => { $$('.fbox', $('#selfieFrame')).forEach((b) => b.classList.toggle('on', b === e.currentTarget)); S.me = f; searchFaces(); },
      }));
    });
    // a group selfie: the other faces can be added as friends in one tap
    if (res.faces.length > 1) {
      $('#friends').append(h('button', { class: 'btn small ghost', id: 'addAll', onclick: () => {
        res.faces.filter((f) => f !== S.me).slice(0, 3).forEach((f) => S.friends.push({ emb: f.emb, img: cropFace(res.canvas, f.box) }));
        renderFriends(); searchFaces();
      } }, `+ ${res.faces.length - 1} ${t('friend')}`));
    }
    S.me = res.faces[0];
    searchFaces();
  }
  function renderFriends() {
    const box = $('#friends');
    $$('.friend', box).forEach((x) => x.remove());
    if (S.friends.length) $('#addAll') && $('#addAll').remove();
    S.friends.forEach((f, i) => box.prepend(h('div', { class: 'friend' },
      h('img', { src: f.img, alt: t('friend') }),
      h('button', { title: 'Remove', onclick: () => { S.friends.splice(i, 1); renderFriends(); searchFaces(); } }, '×'))));
    $('#togetherWrap').hidden = !S.friends.length;
  }
  $('#friendFile').onchange = async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file || !S.me) return;
    try {
      const res = await FaceScan.scan(file, () => setFindMsg(t('finding_face'), true));
      if (!res.faces.length) { toast(t('friend_noface')); searchFaces(); return; }
      S.friends.push({ emb: res.faces[0].emb, img: cropFace(res.canvas, res.faces[0].box) });
      if (S.friends.length > 3) S.friends.shift();
      renderFriends();
      searchFaces();
    } catch (err) { toast(err.message); }
  };
  $('#togetherChk').onchange = () => searchFaces();
  async function searchFaces() {
    if (!S.me) return;
    const together = S.friends.length && $('#togetherChk').checked;
    setFindMsg(t('looking'), true);
    try {
      const d = await post('api/scan', together ? { embs: [S.me.emb, ...S.friends.map((f) => f.emb)], lv: level() } : { emb: S.me.emb, lv: level() });
      S.findShare = d.share; S.findTogether = !!together;
      showFind(d.matches);
    } catch (e) { setFindMsg(e.message); }
  }
  function showFind(items) {
    S.findItems = items;
    S.simple = { tab: 'findme', base: '#/findme', items };
    findSel.stop();
    findSel.renderBar(items.length ? t(S.findTogether ? 'together_photos' : 'your_photos') : t(S.findTogether ? 'none_together' : 'none_found'));
    $('#findActions').hidden = !items.length;
    $('#shareLinkBtn').hidden = !S.findShare;
    $('#notifyBtn').hidden = !feat('notify') || S.findTogether;
    $('#hideBtn').hidden = !feat('hide') || S.findTogether;
    renderFindme();
    if (S.findShare && !S.findTogether) localStorage.setItem('ps-my', JSON.stringify({ token: S.findShare, at: Date.now() }));
  }
  function renderFindme() {
    const items = S.findItems || [];
    justify($('#findmeGrid'), items, {
      selection: findSel, dots: false,
      onOpen: (it) => { V.lastPid = null; location.hash = `#/findme?v=${it.id}`; },
    });
  }
  $('#selfieCam').onchange = (e) => onSelfie(e.target.files[0]);
  $('#selfieFile').onchange = (e) => onSelfie(e.target.files[0]);
  $('#selfieAgain').onclick = () => {
    $('#findmeStart').hidden = false; $('#findmeResult').hidden = true;
    $('#selfieCam').value = ''; $('#selfieFile').value = ''; S.findItems = null; S.me = null; S.friends = [];
    $('#friends').innerHTML = ''; renderSaved();
  };
  function renderSaved() {
    let my = null;
    try { my = JSON.parse(localStorage.getItem('ps-my') || 'null'); } catch (_) {}
    const a = $('#mySaved');
    a.hidden = !my;
    if (my) a.href = `#/s/${my.token}`;
  }
  $$('.privacy-link').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); $('#privacyModal').hidden = false; }));

  // share link
  function openLink(url, sub, title) {
    $('#linkInput').value = url;
    $('#linkSub').textContent = sub || '';
    $('#linkTitle').textContent = title || t('share_link');
    $('#linkWa').href = `https://wa.me/?text=${encodeURIComponent(`${title ? `${title}\n` : ''}${url}`)}`;
    $('#linkModal').hidden = false;
  }
  $('#linkCopy').onclick = async () => {
    try { await navigator.clipboard.writeText($('#linkInput').value); } catch (_) { $('#linkInput').select(); document.execCommand('copy'); }
    toast(t('link_copied'));
  };
  $('#shareLinkBtn').onclick = async () => {
    if (!S.findShare) return;
    const url = shareUrl(S.findShare);
    hit('share');
    if (navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
      try { await navigator.share({ title: `${eventName()} · ${t('your_photos')}`, url }); return; } catch (_) { /* fall back to the dialog */ }
    }
    openLink(url, '', `${eventName()} · ${t('your_photos')}`);
  };

  // notify me
  $('#notifyBtn').onclick = () => { $('#notifyMsg').textContent = ''; $('#notifyModal').hidden = false; setTimeout(() => $('#notifyContact').focus(), 50); };
  $('#notifyForm').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      await post('api/notify', { emb: S.me.emb, contact: $('#notifyContact').value, consent: $('#notifyConsent').checked, lv: level(), lang: I18N.lang });
      $('#notifyModal').hidden = true; $('#notifyContact').value = '';
      toast(t('notify_ok'), 4000);
    } catch (err) { $('#notifyMsg').textContent = err.message; }
    btn.disabled = false;
  };
  // hide me
  $('#hideBtn').onclick = () => { $('#hideMsg').textContent = ''; $('#hideModal').hidden = false; };
  $('#hideConfirm').onclick = async () => {
    try {
      await post('api/hide', { emb: S.me.emb });
      $('#hideModal').hidden = true;
      localStorage.removeItem('ps-my');
      S.findItems = []; S.findShare = null; findSel.renderBar(t('hide_ok')); renderFindme(); $('#findActions').hidden = true;
      toast(t('hide_ok'), 4000);
    } catch (err) { $('#hideMsg').textContent = err.message; }
  };

  // share images: post (4:5), status (9:16) and profile picture, from a photo or the visitor's own selfie
  let cardCanvas = null, cardItem = null, cardReq = 0;
  const cardFmt = () => localStorage.getItem('ps-cardfmt') || 'post';
  async function drawCard(it) {
    cardItem = it;
    const req = ++cardReq;
    $$('.cp', $('#cardPick')).forEach((x) => x.classList.toggle('on', x.dataset.id === String(it.id)));
    $$('#cardFmt button').forEach((b) => b.classList.toggle('on', b.dataset.fmt === cardFmt()));
    const prev = $('#cardPreview');
    prev.innerHTML = '<span class="spinner"></span>';
    prev.classList.toggle('round', cardFmt() === 'dp');
    try {
      const c = await Media.card(it, it.box, { event: eventName(), site: site(), top: t('i_was_at'), foot: t('find_yours'), format: cardFmt() });
      if (req !== cardReq) return;
      cardCanvas = c; prev.innerHTML = ''; prev.append(c);
    } catch (e) { if (req === cardReq) prev.textContent = e.message; }
  }
  async function openCard(items, first) {
    const pick = $('#cardPick');
    pick.innerHTML = '';
    $('#cardTitle').textContent = t('card_title', { event: eventName() });
    $('#cardModal').hidden = false;
    const choices = first ? [items.find((i) => i.id === first), ...bestFor(items.filter((i) => i.id !== first), 7)].filter(Boolean) : bestFor(items, 8);
    // the selfie they just took can be used too (it never leaves the phone)
    if (!first && S.selfie && S.me && S.tabShown === 'findme') {
      choices.push({ id: 'selfie', src: S.selfie.canvas.toDataURL('image/jpeg', 0.92), box: S.me.box, mine: true });
    }
    choices.forEach((it) => pick.append(h('button', { class: `cp ${it.mine ? 'mine' : ''}`, 'data-id': it.id, title: it.mine ? t('my_selfie') : '', onclick: () => drawCard(it) },
      h('img', { src: it.src || thumb(it), alt: '', referrerpolicy: 'no-referrer' }))));
    if (choices.length) drawCard(choices[0]);
  }
  $$('#cardFmt button').forEach((b) => b.addEventListener('click', () => {
    localStorage.setItem('ps-cardfmt', b.dataset.fmt);
    if (cardItem) drawCard(cardItem);
  }));
  $('#cardBtn').onclick = () => openCard(S.findItems || []);
  async function cardBlob() { return cardCanvas && Media.toBlob(cardCanvas, 'image/jpeg', 0.92); }
  const cardName = () => `${eventName().toLowerCase().replace(/\s+/g, '-')}-${{ post: 'card', status: 'status', dp: 'profile' }[cardFmt()]}.jpg`;
  $('#cardSave').onclick = async () => { const b = await cardBlob(); if (b) { saveBlob(b, cardName()); hit('card'); } };
  $('#cardShare').onclick = async () => {
    const b = await cardBlob(); if (!b) return;
    const file = new File([b], cardName(), { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: eventName() }); hit('card'); return; } catch (_) { return; }
    }
    saveBlob(b, cardName()); hit('card');
  };

  // ------------------------------------------------------------ shared link (public)
  const sharedSel = new Selection($('#sharedGrid'), $('#sharedBar'), () => S.sharedItems || [], () => 'photos');
  async function loadShared(token) {
    $('#sharedTitle').textContent = t('shared_photos');
    $('#sharedGrid').innerHTML = ''; $('#sharedBar').innerHTML = ''; $('#sharedEmpty').hidden = true;
    S.sharedItems = null;
    try {
      const d = await api(`api/shared?t=${encodeURIComponent(token)}`);
      S.sharedItems = d.items;
      S.simple = { tab: 'shared', base: `#/s/${token}`, items: d.items };
      $('#sharedTitle').textContent = d.title || t('shared_photos');
      sharedSel.stop(); sharedSel.renderBar('');
      renderShared();
    } catch (e) {
      $('#sharedEmpty').hidden = false; $('#sharedEmpty').textContent = t('link_invalid');
    }
  }
  function renderShared() {
    const items = S.sharedItems || [];
    const token = S.tabArg;
    justify($('#sharedGrid'), items, { selection: sharedSel, badge: false, onOpen: (it) => { V.lastPid = null; location.hash = `#/s/${token}?v=${it.id}`; } });
  }

  // ------------------------------------------------------------ dashboard (team)
  async function loadDashboard() {
    const el = $('#dash');
    el.innerHTML = '<div class="spinner"></div>';
    if (!feat('stats')) {
      el.innerHTML = '';
      el.append(h('div', { class: 'panel' }, h('h2', {}, 'Turn on the dashboard'),
        h('p', { class: 'sub', html: S.status.mode === 'local'
          ? 'Usage numbers, <b>Notify me</b> and <b>Hide me</b> run on the public website. Open the website and log in to see them.'
          : 'Usage numbers, <b>Notify me</b> and <b>Hide me</b> need a small database. In Vercel open your project → <b>Storage</b> → <b>Create</b> → <b>Upstash Redis</b> (free) → connect it to this project, then redeploy. Nothing else to set up.' })));
      return;
    }
    let st, subs, hid;
    try { [st, subs, hid] = await Promise.all([api('api/stats'), api('api/subs'), api('api/hidden')]); }
    catch (e) { el.textContent = e.message; return; }
    el.innerHTML = '';
    const sum = (k) => st.days.reduce((a, d) => a + (d[k] || 0), 0);
    const scans = sum('scan'), found = sum('found');
    const tiles = [['Scans', scans], ['Found their photos', scans ? `${Math.round((found / scans) * 100)}%` : '–'], ['Photos downloaded', sum('download')],
      ['Cards made', sum('card')], ['Links shared', sum('share')], ['Waiting for new photos', st.subs], ['Hidden from search', st.hidden]];
    el.append(h('div', { class: 'stats wide' }, tiles.map(([k, v]) => h('div', { class: 'stat' }, h('b', {}, typeof v === 'number' ? v.toLocaleString() : v), h('span', {}, k)))));
    const max = Math.max(1, ...st.days.map((d) => d.scan || 0));
    el.append(h('div', { class: 'panel' }, h('h2', {}, 'Scans per day'), h('div', { class: 'bars' }, st.days.map((d) =>
      h('div', { class: 'bar-col', title: `${d.day}: ${d.scan || 0} scans, ${d.download || 0} downloads` },
        h('div', { class: 'bar-v' }, d.scan ? String(d.scan) : ''),
        h('div', { class: 'dbar', style: `height:${((d.scan || 0) / max) * 100}%` }),
        h('div', { class: 'bar-l' }, d.day.slice(8)))))));
    // notify list
    const notify = h('div', { class: 'panel' }, h('h2', {}, 'Notify me'),
      h('p', { class: 'sub' }, 'People who asked for new photos of them. When someone has new photos, send them their link, then mark it sent.'));
    if (!subs.items.length) notify.append(h('div', { class: 'sub' }, 'Nobody yet.'));
    subs.items.forEach((s) => {
      const url = s.token ? shareUrl(s.token) : site();
      const msg = s.lang === 'ml' ? `${eventName()}: നിങ്ങളുടെ ${s.fresh} പുതിയ ഫോട്ടോകൾ തയ്യാറാണ് 📸 ${url}` : `${eventName()}: ${s.fresh} new photos of you are ready 📸 ${url}`;
      const sendHref = s.kind === 'wa' ? `https://wa.me/${s.contact}?text=${encodeURIComponent(msg)}` : `mailto:${s.contact}?subject=${encodeURIComponent(`${eventName()} photos`)}&body=${encodeURIComponent(msg)}`;
      notify.append(h('div', { class: 'sub-row' },
        h('div', { class: 'meta' }, h('b', {}, s.kind === 'wa' ? `+${s.contact}` : s.contact),
          h('span', {}, `${plural(s.total, 'photo')} · signed up ${fmtLocal(s.created)}${s.sent ? ` · last sent ${fmtLocal(s.sent)}` : ''}`)),
        s.fresh ? h('span', { class: 'fresh' }, `${s.fresh} new`) : h('span', { class: 'sub' }, 'nothing new'),
        s.fresh ? h('a', { class: 'btn small primary', href: sendHref, target: '_blank', rel: 'noopener' }, s.kind === 'wa' ? 'Send on WhatsApp' : 'Send email') : null,
        s.fresh ? h('button', { class: 'btn small ghost', onclick: async () => { await post(`api/subs/${s.id}/sent`); loadDashboard(); } }, 'Mark sent') : null,
        h('button', { class: 'link-btn', onclick: async () => { if (confirm('Remove this person from the list?')) { await api(`api/subs/${s.id}`, { method: 'DELETE' }); loadDashboard(); } } }, 'Remove')));
    });
    el.append(notify);
    // top photos + people
    if (st.top.length) {
      const g = h('div', { class: 'justified' });
      el.append(h('div', { class: 'panel' }, h('h2', {}, 'Most downloaded photos'), g));
      justify(g, st.top.map((p) => ({ ...p, score: 1 })), { badge: false, height: 150 });
    }
    if (st.people.length) {
      el.append(h('div', { class: 'panel' }, h('h2', {}, 'Most wanted people'), h('div', { class: 'people small' }, st.people.map((p) =>
        h('a', { class: 'person', href: `#/person/${p.id}` }, p.cover ? faceCrop(h('div', { class: 'ph face-circle' }), p.cover, p.cover.box, 80) : h('div', { class: 'ph face-circle' }),
          h('div', { class: `nm ${p.name ? '' : 'anon'}` }, p.name || `Person ${p.id}`), h('div', { class: 'ct' }, plural(p.n, 'download')))))));
    }
    const hp = h('div', { class: 'panel' }, h('h2', {}, 'Hidden from search'),
      h('p', { class: 'sub' }, 'People who asked not to be found with Find me. Their photos stay in the team gallery.'));
    if (!hid.items.length) hp.append(h('div', { class: 'sub' }, 'Nobody.'));
    hid.items.forEach((x) => hp.append(h('div', { class: 'sub-row' },
      x.cover ? faceCrop(h('div', { class: 'face-circle' }), x.cover, x.cover.box, 44) : h('div', { class: 'face-circle', style: 'width:44px;height:44px' }),
      h('div', { class: 'meta' }, h('b', {}, `${plural(x.faces, 'face')} hidden`), h('span', {}, `${x.by === 'team' ? 'hidden by the team' : 'asked to be hidden'} · ${fmtLocal(x.created)}`)),
      h('button', { class: 'btn small ghost', onclick: async () => { if (confirm('Show this person in public search again?')) { await api(`api/hidden/${x.id}`, { method: 'DELETE' }); loadDashboard(); } } }, 'Undo'))));
    el.append(hp);
    if (feat('feedback')) {
      const fb = await api('api/feedback').catch(() => null);
      if (fb && fb.enabled) {
        const fp = h('div', { class: 'panel' }, h('h2', {}, 'Feedback'),
          h('p', { class: 'sub' }, fb.count ? `${fb.avg.toFixed(1)} ★ average from ${plural(fb.count, 'rating')}` : 'No ratings yet.'));
        if (fb.count) {
          const mx = Math.max(1, ...fb.dist);
          fp.append(h('div', { class: 'fb-dist' }, [5, 4, 3, 2, 1].map((n) => h('div', { class: 'fb-row' },
            h('span', {}, `${n} ★`), h('div', { class: 'fb-bar' }, h('div', { style: `width:${(fb.dist[n - 1] / mx) * 100}%` })), h('span', {}, String(fb.dist[n - 1]))))));
        }
        fb.items.slice(0, 60).forEach((f) => fp.append(h('div', { class: 'sub-row' },
          h('div', { class: 'meta' }, h('b', {}, `${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)}  ${f.name || 'Anonymous'}`),
            h('span', { class: 'fb-text' }, f.text)), h('span', { class: 'sub' }, fmtLocal(f.at)))));
        el.append(fp);
      }
    }
  }

  // ------------------------------------------------------------ login
  $('#loginBtn').onclick = () => { $('#loginMsg').textContent = ''; $('#loginModal').hidden = false; setTimeout(() => $('#loginUser').focus(), 50); };
  $('#loginForm').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      await post('api/login', { user: $('#loginUser').value, password: $('#loginPass').value });
      $('#loginModal').hidden = true; $('#loginPass').value = '';
      await poll();
      location.hash = '#/photos'; route();
      toast('Welcome — all photos unlocked');
    } catch (err) { $('#loginMsg').textContent = err.message; }
    btn.disabled = false;
  };
  $('#logoutBtn').onclick = async () => { await post('api/logout'); location.hash = '#/findme'; location.reload(); };
  $$('.modal:not(#assetModal)').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m || e.target.dataset.close != null) m.hidden = true; }));
  $('#langBtn').onclick = () => {
    I18N.set(I18N.lang === 'ml' ? 'en' : 'ml');
    if (S.findItems) showFind(S.findItems);
    if (S.tabShown === 'programme') renderProgramme();
  };

  // ------------------------------------------------------------ studio (studio computer only)
  const icons = {
    drive: '<svg viewBox="0 0 24 24"><path d="M8 3h8l6 10.5-4 7H6l-4-7z" fill="none" stroke="#009444" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 3l6 10.5h8M2 13.5h12L10 20.5" fill="none" stroke="#009444" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    local: '<svg viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H10l2 2h7.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" fill="none" stroke="#009444" stroke-width="1.8"/></svg>',
  };
  let studioDrawn = false;
  async function renderStudio() {
    const st = S.status; if (!st || !st.admin) return;
    const box = $('#sources');
    box.innerHTML = '';
    if (!st.sources.length) box.append(h('div', { class: 'sub' }, 'No folders yet.'));
    st.sources.forEach((s) => box.append(h('div', { class: 'src' },
      h('div', { class: 'ic', html: icons[s.kind] }),
      h('div', { class: 'meta' },
        h('b', {}, s.label || s.ref),
        h('span', { class: s.last_error ? 'err' : '' }, s.last_error ? s.last_error
          : `${plural(s.photos, 'photo')} · ${s.kind === 'drive' ? 'Google Drive' : s.ref}${s.last_sync ? ` · synced ${fmtLocal(s.last_sync * 1000)}` : ''}`)),
      s.kind === 'drive' && s.url ? h('a', { class: 'btn small ghost', href: s.url, target: '_blank', rel: 'noopener' }, 'Open') : null,
      h('button', { onclick: () => removeSource(s) }, 'Remove'))));
    const j = st.job;
    const pct = j.state === 'indexing' && j.total ? (j.done / j.total) * 100 : j.state === 'idle' ? 100 : 4;
    $('#progBar').style.width = `${st.photos ? pct : 0}%`;
    $('#progText').textContent = j.state === 'idle'
      ? (st.pending ? `${plural(st.pending, 'photo')} waiting` : j.message || (j.finished ? `Up to date · last sync ${fmtLocal(j.finished * 1000)}` : 'Idle'))
      : j.state === 'indexing' ? `${j.phase}: ${j.done} of ${j.total}${j.current ? ` · ${j.current}` : ''}` : `${j.phase}${j.current ? ` · ${j.current}` : ''}`;
    $('#syncBtn').disabled = j.state !== 'idle';
    $('#autoSel').value = String(st.auto_minutes || 0);
    const stats = $('#stats'); stats.innerHTML = '';
    [['Photos', st.indexed], ['Faces', st.faces], ['People', st.people], ['Errors', st.errors]].forEach(([k, v]) =>
      stats.append(h('div', { class: 'stat' }, h('b', {}, (v || 0).toLocaleString()), h('span', {}, k))));
    const set = settings();
    if (document.activeElement !== $('#eventInput')) $('#eventInput').value = st.event || '';
    if (document.activeElement !== $('#siteInput')) $('#siteInput').value = set.site_url || '';
    $('#minorsChk').checked = set.hide_minors !== false;
    $('#teamUser').textContent = st.user || '';
    $('#qrImg').src = 'api/qr.svg'; $('#lanUrl').textContent = st.lan_url;
    if (!studioDrawn) {         // these are edited by hand: draw them once, not on every status update
      studioDrawn = true;
      $('#scheduleInput').value = set.schedule_text || '';
      const folders = await api('api/folders').catch(() => []);
      const top = [...new Set(folders.map((f) => f.folder || ''))].sort(natural);
      const cr = set.credits || {};
      const cbox = $('#credits'); cbox.innerHTML = '';
      top.forEach((f) => cbox.append(h('label', { class: 'credit' }, h('span', {}, f || 'Main folder'),
        h('input', { 'data-folder': f, value: cr[f] || '', placeholder: 'Photographer name' }))));
      $('#aboutInput').value = set.about || '';
      const lk = set.links || {};
      const lbox = $('#linkInputs'); lbox.innerHTML = '';
      LINKS.forEach(([k, label, ph]) => lbox.append(h('label', { class: 'credit' }, h('span', {}, label),
        h('input', { 'data-link': k, value: lk[k] || '', placeholder: ph, type: 'url' }))));
    }
  }
  async function removeSource(s) {
    if (!confirm(`Remove "${s.label || s.ref}" and its ${s.photos} photos from ProfStudio?\n(The photos in Drive are not touched.)`)) return;
    try { await api(`api/sources/${s.id}`, { method: 'DELETE' }); S.all = []; await poll(); toast('Removed'); } catch (e) { toast(e.message); }
  }
  $('#addSource').onsubmit = async (e) => {
    e.preventDefault();
    const text = $('#srcInput').value.trim(); if (!text) return;
    $('#srcMsg').textContent = '';
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try { await post('api/sources', { text }); $('#srcInput').value = ''; toast('Folder added — analysing photos'); studioDrawn = false; await poll(); }
    catch (err) { $('#srcMsg').textContent = err.message; }
    btn.disabled = false;
  };
  const saveSetting = async (body, msg = 'Saved') => { try { await post('api/settings', body); toast(msg); poll(); } catch (e) { toast(e.message); } };
  $('#syncBtn').onclick = async () => { await post('api/sync'); toast('Checking for new photos'); poll(); };
  $('#autoSel').onchange = (e) => saveSetting({ auto_minutes: +e.target.value });
  $('#eventForm').onsubmit = (e) => { e.preventDefault(); saveSetting({ event: $('#eventInput').value }); };
  $('#siteForm').onsubmit = (e) => { e.preventDefault(); saveSetting({ site_url: $('#siteInput').value }); };
  $('#minorsChk').onchange = (e) => saveSetting({ hide_minors: e.target.checked });
  $('#eventPageForm').onsubmit = (e) => {
    e.preventDefault();
    const links = {};
    $$('#linkInputs input').forEach((i) => { if (i.value.trim()) links[i.dataset.link] = i.value.trim(); });
    saveSetting({ about: $('#aboutInput').value, links }, 'Event page saved');
  };
  $('#scheduleForm').onsubmit = (e) => { e.preventDefault(); saveSetting({ schedule: $('#scheduleInput').value }, 'Schedule saved'); };
  $('#creditsForm').onsubmit = (e) => {
    e.preventDefault();
    const credits = {};
    $$('#credits input').forEach((i) => { if (i.value.trim()) credits[i.dataset.folder] = i.value.trim(); });
    S.all = [];
    saveSetting({ credits }, 'Credits saved');
  };
  $('#publishBtn').onclick = async () => {
    try { await post('api/publish'); } catch (e) { toast(e.message); return; }
    $('#publishBtn').disabled = true; $('#publishMsg').textContent = 'Publishing…';
    const check = async () => {
      const p = await api('api/publish');
      if (p.state === 'running') { setTimeout(check, 1500); return; }
      $('#publishBtn').disabled = false;
      $('#publishMsg').textContent = p.state === 'done' ? (p.log.split('\n').pop() || 'Published') : `Failed: ${p.log}`;
    };
    setTimeout(check, 1500);
  };
  $('#shareBtn').onclick = () => {
    $('#qrImg2').src = 'api/qr.svg';
    $('#lanUrl2').textContent = S.status ? S.status.lan_url : '';
    $('#shareModal').hidden = false;
  };

  // ------------------------------------------------------------ status
  function applyAccess() {
    const st = S.status || {};
    document.body.classList.toggle('team', !!st.team);
    document.body.classList.toggle('admin', !!st.admin);
    document.body.classList.toggle('public', !st.team);
    $('#logoutBtn').hidden = false;
    $('#tabs [data-tab="live"]').hidden = !feat('live');
    const ev = st.event || 'Profcon';
    I18N.vars({ event: ev });
  }

  let pollT;
  async function poll() {
    clearTimeout(pollT);
    try {
      const st = await api('api/status');
      const prev = S.status;
      S.status = st;
      applyAccess();
      if (!prev && S.routed) route();        // the first answer came late (server was starting)
      const j = st.job;
      $('#jobPill').hidden = !j || j.state === 'idle';
      if (j) $('#jobText').textContent = j.state === 'indexing' && j.total ? `Analysing ${j.done}/${j.total}` : (j.phase || 'Syncing');
      if (S.tabShown === 'studio') renderStudio();
      if (st.team) {
        if (prev && prev.team && st.indexed !== S.lastIndexed && S.lastIndexed != null) {
          const diff = st.indexed - S.lastIndexed;
          if (!S.all.length) loadGallery();
          else if (diff > 0) { const p = $('#newPill'); p.textContent = `↑ ${plural(diff, 'new photo')}`; p.hidden = false; }
        }
        if (S.lastIndexed == null) S.lastIndexed = st.indexed;
        if (prev && prev.job && j && prev.job.state !== 'idle' && j.state === 'idle') {
          if (S.tabShown === 'people') loadPeople();
          S.all = [];
          if (S.tabShown === 'photos') loadGallery();
        }
      }
      // only the studio computer needs live progress; everyone else checks rarely
      if (j) pollT = setTimeout(poll, j.state === 'idle' ? 15000 : 2500);
    } catch (e) {
      pollT = setTimeout(poll, 8000);
    }
  }

  function debounce(fn, ms) { let tm; return (...a) => { clearTimeout(tm); tm = setTimeout(() => fn(...a), ms); }; }

  // ------------------------------------------------------------ install as an app
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  let installEv = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEv = e; $('#installBtn').hidden = false; });
  $('#installBtn').onclick = async () => { if (!installEv) return; installEv.prompt(); await installEv.userChoice; installEv = null; $('#installBtn').hidden = true; };

  // ------------------------------------------------------------ highlights (public album the team picks)
  const hlSel = new Selection($('#hlGrid'), $('#hlBar'), () => S.hlItems || [], () => 'highlights');
  async function loadHighlights() {
    try {
      const d = await api('api/highlights');
      S.hlItems = d.items; S.hlIds = new Set(d.items.map((i) => i.id));
    } catch (e) { S.hlItems = []; }
    if (S.tabShown !== 'highlights') return;
    S.simple = { tab: 'highlights', base: '#/highlights', items: S.hlItems };
    $('#hlEmpty').hidden = !!S.hlItems.length;
    hlSel.stop(); hlSel.renderBar('');
    justify($('#hlGrid'), S.hlItems, { selection: hlSel, badge: false, onOpen: (it) => { V.lastPid = null; location.hash = `#/highlights?v=${it.id}`; } });
  }
  function paintStar() {
    const on = !!(S.hlIds && V.photo && S.hlIds.has(V.photo.id));
    $('#vStar').textContent = on ? '★ Highlight' : '☆ Highlight';
    $('#vStar').classList.toggle('on', on);
  }
  $('#vStar').onclick = async () => {
    if (!V.photo) return;
    const on = !(S.hlIds && S.hlIds.has(V.photo.id));
    try {
      const d = await post('api/highlights', { id: V.photo.id, on });
      S.hlIds = new Set(d.ids); paintStar();
      toast(on ? 'Added to the public Highlights' : 'Removed from Highlights');
    } catch (e) { toast(e.message); }
  };

  // ------------------------------------------------------------ programme (public)
  const LINKS = [['instagram', 'Instagram', 'https://instagram.com/…'], ['youtube', 'YouTube', 'https://youtube.com/…'],
    ['website', 'Website', 'https://…'], ['map', 'Location', 'https://maps.google.com/…'], ['whatsapp', 'WhatsApp channel', 'https://whatsapp.com/channel/…']];
  // schedule times are the event's wall-clock times (India), stored as if UTC
  const eventNow = () => Date.now() / 1000 + 5.5 * 3600;
  const hm = (ts) => new Date(ts * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  let progT, wayOpen = false;
  $('#wayList').addEventListener('click', (e) => { if (e.target.closest('.is-more button')) { wayOpen = !wayOpen; renderProgramme(); $('#wayList .is-more button').focus({ preventScroll: true }); } });
  function renderProgramme() {
    clearTimeout(progT);
    const set = settings(), sched = set.schedule || [], now = eventNow();
    const list = $('#progList'); list.innerHTML = '';
    const cur = sched.find((s) => now >= s.start && now < s.end);
    const next = sched.find((s) => s.start > now);
    const nc = $('#nowCard'); nc.innerHTML = '';
    nc.hidden = !cur && !(next && next.start - now < 12 * 3600);
    if (cur) nc.append(h('div', { class: 'now' }, h('span', { class: 'pill live' }, t('now_on')), h('b', {}, cur.title), h('span', {}, `${hm(cur.start)} – ${hm(cur.end)}`)));
    if (next && next.start - now < 12 * 3600) nc.append(h('div', { class: 'now' }, h('span', { class: 'pill' }, t('up_next')), h('b', {}, next.title), h('span', {}, hm(next.start))));
    // the way to Profcon: the stops to come, then the three days
    const lang = I18N.lang === 'ml' ? 'ml' : 'en', w = Events.W[lang];
    $('#wayList').innerHTML = `<h3 class="tl-head">${w.road}</h3><ol class="way">${Events.rows(lang, false, wayOpen)}
      <li class="main"><div class="days" aria-hidden="true"><b>08</b><b>09</b><b>10</b></div><div><h3>${w.main}</h3><p>${w.where}${sched.length ? '' : `<br>${w.soon}`}</p>
      <p class="acts"><a class="btn primary" href="https://profcon.msmkerala.in/register">${w.pass}</a><a class="btn ghost" href="profcon-30.ics" download>${w.cal}</a><a class="btn ghost" href="https://www.google.com/maps/place/khayaal+palace/data=!4m2!3m1!1s0x3ba7cd0009f46127:0x71799e8d19525dc4">${w.map}</a></p></div></li></ol>`;
    let day = null;
    sched.forEach((s) => {
      const d = new Date(s.start * 1000).toLocaleDateString(I18N.lang === 'ml' ? 'ml-IN' : [], { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
      if (d !== day) { day = d; list.append(h('h3', { class: 'tl-head' }, d)); }
      const state = now >= s.end ? 'past' : now >= s.start ? 'live' : '';
      list.append(h('div', { class: `session ${state}` },
        h('div', { class: 'time' }, hm(s.start), h('span', {}, hm(s.end))),
        h('div', { class: 'title' }, s.title),
        state === 'live' ? h('span', { class: 'pill live' }, t('now_on')) : state === 'past' ? h('span', { class: 'pill past' }, t('ended')) : null));
    });
    const about = $('#aboutCard');
    about.hidden = !set.about;
    about.innerHTML = '';
    if (set.about) about.append(h('h2', {}, eventName()), h('p', { class: 'about-text' }, set.about));
    const lk = set.links || {};
    const lb = $('#links'); lb.innerHTML = '';
    LINKS.forEach(([k]) => lk[k] && lb.append(h('a', { class: `btn ghost link-${k}`, href: lk[k], target: '_blank', rel: 'noopener' }, t(`link_${k}`))));
    $('#linksCard').hidden = !lb.children.length;
    $('#feedbackCard').hidden = !feat('feedback') || localStorage.getItem('ps-fb-sent') === '1';
    progT = setTimeout(() => S.tabShown === 'programme' && renderProgramme(), 60000);
  }
  let stars = 0;
  for (let n = 1; n <= 5; n++) {
    $('#stars').append(h('button', { type: 'button', 'data-n': n, 'aria-label': `${n}`, onclick: () => {
      stars = n; $$('#stars button').forEach((b) => b.classList.toggle('on', +b.dataset.n <= n));
    } }, '★'));
  }
  $('#feedbackCard').onsubmit = async (e) => {
    e.preventDefault();
    if (!stars) { $('#fbMsg').textContent = t('pick_stars'); return; }
    try {
      await post('api/feedback', { rating: stars, text: $('#fbText').value, name: $('#fbName').value, lang: I18N.lang });
      localStorage.setItem('ps-fb-sent', '1');
      $('#feedbackCard').hidden = true;
      toast(t('feedback_ok'), 4000);
    } catch (err) { $('#fbMsg').textContent = err.message; }
  };

  window.PS = { toast, hit, site, saveBlob };       // used by live.js and assets.js
  I18N.apply();
  renderSaved();
  window.addEventListener('hashchange', route);
  const onScroll = () => {      // like the home page: the logo steps aside, and the button turns yellow over green
    $('.top').classList.toggle('away', window.scrollY > 40);
    $('.top').classList.toggle('dark', $$('.sec.green, .foot').some((s) => { const b = s.getBoundingClientRect(); return b.height && b.top < 40 && b.bottom > 48; }));
  };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  poll().then(() => {
    S.routed = true;
    route();
    if (team()) loadHighlights();          // so the viewer knows which photos are highlights
    if (!sessionStorage.getItem('ps-visit')) { sessionStorage.setItem('ps-visit', '1'); hit('visit'); }
  });
})();
