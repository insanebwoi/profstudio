/* ProfStudio — Profcon photo studio. Plain JS, no build step.
   Same app on the studio Mac (local mode) and on Vercel (cloud mode). */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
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
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms);
  };
  // `u` + pixel size = image URL (Drive photos load straight from Google)
  const src = (p, size) => p.u + size;
  const thumb = (p) => src(p, 520);
  const level = () => localStorage.getItem('ps-level') || 'balanced';
  const strength = (s) => (s >= 0.6 ? 's' : s >= 0.45 ? 'g' : 'p');
  const strengthWord = { s: 'Strong match', g: 'Good match', p: 'Possible match' };
  const fmtDate = (t) => t ? new Date(t * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

  const S = { status: null, gallery: [], galleryTotal: 0, folder: '', faces: '', loadingGallery: false, lastIndexed: null, ctx: null };
  const team = () => !!(S.status && S.status.team);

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
        const t = tile(it, opt);
        t.style.width = `${Math.floor(it._ar * ht)}px`;
        t.style.height = `${Math.floor(ht)}px`;
        r.append(t);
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
    const t = h('div', { class: 'tile', tabindex: 0, 'data-id': it.id, title: lv ? strengthWord[lv] : (it.name || '') },
      img,
      lv && opt.dots ? h('span', { class: `lvl ${lv}` }) : null,
      opt.badge !== false && it.nfaces ? h('span', { class: 'badge' }, plural(it.nfaces, 'face')) : null,
      h('span', { class: 'tick' }));
    t.addEventListener('click', () => {
      const sel = opt.selection;
      if (sel && sel.on) { sel.toggle(it.id, t); return; }
      opt.onOpen ? opt.onOpen(it) : openPhoto(it.id, opt.list, it.face);
    });
    t.addEventListener('keydown', (e) => e.key === 'Enter' && t.click());
    return t;
  }

  // ------------------------------------------------------------ select + download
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
    stop() { this.on = false; this.ids.clear(); this.grid.classList.remove('selecting'); $$('.tile.sel', this.grid).forEach((t) => t.classList.remove('sel')); this.renderBar(); }
    renderBar(title) {
      const items = this.getItems();
      if (title !== undefined) this.title = title;
      this.bar.innerHTML = '';
      this.bar.append(h('div', { class: 't' }, this.title || '', ' ', h('span', {}, items.length ? plural(items.length, 'photo') : '')));
      if (!items.length) return;
      const acts = h('div', { class: 'acts' });
      if (this.on) {
        acts.append(
          h('button', { class: 'btn small ghost', onclick: () => this.stop() }, 'Cancel'),
          h('button', { class: 'btn small primary', disabled: !this.ids.size, onclick: () => downloadZip(items.filter((i) => this.ids.has(i.id)), this.label()) }, `Download ${this.ids.size || ''}`));
      } else {
        acts.append(
          h('button', { class: 'btn small ghost', onclick: () => this.start() }, 'Select'),
          h('button', { class: 'btn small primary', onclick: () => downloadZip(items, this.label()) }, 'Download all'));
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

  async function downloadOne(p) {
    toast('Downloading…');
    try {
      const r = await fetch(p.o, { referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error();
      saveBlob(await r.blob(), p.name || `photo-${p.id}.jpg`);
    } catch (_) { window.open(p.o, '_blank', 'noopener'); }
  }

  /** Originals are fetched in the browser and zipped here (no server needed). */
  async function downloadZip(items, name) {
    if (!items.length) return;
    if (items.length === 1) return downloadOne(items[0]);
    const PART = 60;
    const parts = Math.ceil(items.length / PART);
    const bar = h('div', { class: 'zip-bar' }, h('div', { class: 't' }, 'Preparing photos…'), h('div', { class: 'progress' }, h('div')));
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
              const r = await fetch(it.o, { referrerPolicy: 'no-referrer' });
              if (!r.ok) throw new Error();
              let fn = it.name || `photo-${it.id}.jpg`;
              const base = fn.replace(/(\.[^.]+)?$/, ''), ext = (fn.match(/\.[^.]+$/) || ['.jpg'])[0];
              for (let k = 1; used.has(fn); k++) fn = `${base}-${k}${ext}`;
              used.add(fn);
              files[i] = { name: fn, data: new Uint8Array(await r.arrayBuffer()) };
            } catch (_) { /* skip a photo that won't download */ }
            done++;
            bar.firstChild.textContent = `Preparing ${done} of ${items.length} photos…`;
            bar.lastChild.firstChild.style.width = `${(done / items.length) * 100}%`;
          }
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
        const ok = files.filter(Boolean);
        if (ok.length) saveBlob(MiniZip.zip(ok), `${name}${parts > 1 ? `-part${p + 1}` : ''}.zip`);
      }
      toast(parts > 1 ? `Saved in ${parts} zip files` : 'Saved');
    } catch (e) { toast('Download failed, try fewer photos'); }
    bar.remove();
  }

  // ------------------------------------------------------------ routing
  const views = ['photos', 'people', 'person', 'findme', 'studio'];
  const teamViews = new Set(['photos', 'people', 'person']);
  function route() {
    const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
    const [name, arg] = path.split('/');
    const params = new URLSearchParams(query || '');
    if (name === 'photo' && arg && team()) {
      if (!S.tabShown) showTab('photos');
      showViewer(+arg, params.get('f') ? +params.get('f') : null);
      return;
    }
    if (name === 'findme' && params.get('v') && S.findItems) {
      if (S.tabShown !== 'findme') showTab('findme');
      showSimple(+params.get('v'));
      return;
    }
    closeViewerUI();
    let tab = views.includes(name) ? name : (team() ? 'photos' : 'findme');
    if (teamViews.has(tab) && !team()) tab = 'findme';
    if (tab === 'studio' && !(S.status && S.status.admin)) tab = team() ? 'photos' : 'findme';
    showTab(tab, arg);
  }

  function showTab(tab, arg) {
    S.tabShown = tab;
    views.forEach((v) => $(`#view-${v}`).classList.toggle('on', v === tab));
    const navTab = tab === 'person' ? 'people' : tab;
    $$('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === navTab));
    if (tab === 'photos') { if (!S.gallery.length) loadGallery(); else requestAnimationFrame(renderGallery); }
    if (tab === 'people') loadPeople();
    if (tab === 'person') loadPerson(+arg);
    if (tab === 'studio') renderStudio();
    if (tab === 'findme') setTimeout(() => FaceScan.init().catch(() => {}), 600);   // warm up the scanner
  }

  // ------------------------------------------------------------ gallery
  async function loadGallery() {
    if (S.loadingGallery || !team()) return;
    S.loadingGallery = true;
    const items = [];
    try {
      let offset = 0, total = 0;
      do {
        const q = new URLSearchParams({ offset, limit: 500, folder: S.folder, faces: S.faces });
        const d = await api(`api/photos?${q}`);
        total = d.total; items.push(...d.items); offset += d.items.length;
        S.gallery = items.slice(); S.galleryTotal = total;
        renderGallery();
        if (!d.items.length) break;
      } while (offset < total);
    } catch (e) { toast(e.message); }
    S.loadingGallery = false;
    if (!S.gallery.length) renderGallery();
    $('#newPill').hidden = true;
    S.lastIndexed = S.status ? S.status.indexed : null;
    loadFolders();
  }

  function renderGallery() {
    const el = $('#gallery');
    $('#photoCount').textContent = S.galleryTotal ? S.galleryTotal.toLocaleString() : '';
    const empty = $('#photosEmpty');
    if (!S.gallery.length && !S.loadingGallery) {
      el.innerHTML = '';
      empty.hidden = false;
      const st = S.status || {};
      empty.innerHTML = '';
      if (S.folder || S.faces) empty.append('No photos match this filter.');
      else if (st.job && st.job.state !== 'idle') empty.append(h('b', {}, 'Analysing photos…'), h('br'), 'They appear here as soon as they are ready.');
      else if (st.admin) empty.append(h('b', {}, 'No photos yet.'), h('br'), 'Add your Google Drive folder in the Studio.', h('br'), h('a', { class: 'btn primary', href: '#/studio' }, 'Add photos'));
      else empty.append(h('b', {}, 'Photos are on their way.'), h('br'), 'Check back soon.');
      return;
    }
    empty.hidden = true;
    justify(el, S.gallery, { list: () => S.gallery.map((i) => i.id) });
  }

  async function loadFolders() {
    const fs = await api('api/folders');
    const box = $('#folderChips');
    box.innerHTML = '';
    if (fs.length < 2) return;
    const mk = (label, val) => h('button', {
      class: `chip ${S.folder === val ? 'on' : ''}`,
      onclick: () => { S.folder = val; S.gallery = []; loadGallery(); },
    }, label);
    box.append(mk('All', ''));
    fs.forEach((f) => box.append(mk(f.folder || 'Main folder', f.folder)));
  }

  $('#facesFilter').addEventListener('change', (e) => { S.faces = e.target.value; S.gallery = []; loadGallery(); });
  $('#newPill').addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); loadGallery(); });

  // ------------------------------------------------------------ viewer (team)
  const V = { pid: null, photo: null, match: null, sel: null, items: [], reqId: 0 };
  const viewerSel = new Selection($('#vResults'), $('#vBar'), () => V.items, () => `profcon-${V.selLabel || 'photos'}`);

  function openPhoto(pid, list, face) {
    S.ctx = typeof list === 'function' ? list() : (list || S.ctx || S.gallery.map((i) => i.id));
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
    if (!S.ctx) S.ctx = S.gallery.map((i) => i.id);
    const req = ++V.reqId;
    V.pid = pid;
    viewerSel.stop();
    $('#vBoxes').innerHTML = '';
    $('#vFaces').innerHTML = '';
    $('#vResults').innerHTML = Array.from({ length: 9 }, () => '<div class="skel"></div>').join('');
    $('#vBar').innerHTML = '';
    let photo;
    try { photo = await api(`api/photo/${pid}`); } catch (e) { toast('Photo not found'); closeViewer(); return; }
    if (req !== V.reqId) return;
    V.photo = photo;
    fitFrame();
    setImage(photo, req);
    $('#vName').textContent = photo.name || 'Photo';
    $('#vMeta').textContent = [photo.folder, fmtDate(photo.taken), photo.nfaces ? plural(photo.nfaces, 'face') : 'no faces'].filter(Boolean).join(' · ');
    const drive = $('#vDrive');
    drive.hidden = !photo.link; if (photo.link) drive.href = photo.link;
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

  // simple viewer for Find me results (public): photo + download, nothing else
  function showSimple(pid) {
    const items = S.findItems || [];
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
    $('#vName').textContent = `Photo ${i + 1} of ${items.length}`;
    $('#vMeta').textContent = [p.folder, strengthWord[strength(p.score)]].filter(Boolean).join(' · ');
    $('#vPrev').hidden = i <= 0;
    $('#vNext').hidden = i >= items.length - 1;
  }

  function step(d) {
    const idx = (S.ctx || []).indexOf(V.pid);
    const next = S.ctx && S.ctx[idx + d];
    if (next == null) return;
    location.replace(V.simple ? `#/findme?v=${next}` : `#/photo/${next}`);
  }

  function closeViewerUI() {
    const v = $('#viewer');
    if (v.hidden) return;
    v.hidden = true; V.reqId++; V.pid = null; V.photo = null; V.simple = false;
    document.body.style.overflow = '';
    const pid = V.lastPid;
    if (pid) requestAnimationFrame(() => {
      const t = $(`.view.on .tile[data-id="${pid}"]`);
      if (t) { t.scrollIntoView({ block: 'nearest' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1300); }
    });
  }
  function closeViewer() {
    V.lastPid = V.pid;
    if (V.simple) { location.hash = '#/findme'; return; }
    location.hash = S.tabShown === 'person' && S.personId ? `#/person/${S.personId}` : `#/${S.tabShown || 'photos'}`;
  }

  $('#vClose').onclick = closeViewer;
  $('#vPrev').onclick = () => step(-1);
  $('#vNext').onclick = () => step(1);
  $('#vDownload').onclick = () => V.photo && downloadOne(V.photo);
  document.addEventListener('keydown', (e) => {
    if ($('#viewer').hidden) { if (e.key === 'Escape') $$('.modal').forEach((m) => (m.hidden = true)); return; }
    if (e.key === 'Escape') closeViewer();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  window.addEventListener('resize', debounce(() => {
    fitFrame();
    if (S.tabShown === 'photos') renderGallery();
    if (S.tabShown === 'person' && S.person) renderPerson();
    if (S.tabShown === 'findme' && S.findItems) renderFindme();
  }, 150));

  // level control (Strict / Balanced / Loose), shared by the viewer and Find me
  function paintLevel() { $$('#levelSeg button, #findLevel button').forEach((b) => b.classList.toggle('on', b.dataset.lv === level())); }
  $$('#levelSeg button, #findLevel button').forEach((b) => b.addEventListener('click', () => {
    localStorage.setItem('ps-level', b.dataset.lv); paintLevel();
    if (V.pid && !V.simple) { const keep = V.sel && V.sel.startsWith('f') ? +V.sel.slice(1) : null; loadMatches(V.reqId, keep); }
    if (S.scanFace) searchFace(S.scanFace);
  }));
  paintLevel();

  // ------------------------------------------------------------ people (team)
  async function loadPeople() {
    const ps = await api('api/people');
    const el = $('#people');
    el.innerHTML = '';
    $('#peopleCount').textContent = ps.length ? ps.length.toLocaleString() : '';
    $('#peopleEmpty').hidden = !!ps.length;
    const size = window.innerWidth < 700 ? 88 : 120;
    ps.forEach((p) => el.append(h('a', { class: 'person', href: `#/person/${p.id}` },
      p.cover ? faceCrop(h('div', { class: 'ph face-circle' }), p.cover, p.cover.box, size) : h('div', { class: 'ph face-circle' }),
      h('div', { class: `nm ${p.name ? '' : 'anon'}` }, p.name || `Person ${p.id}`),
      h('div', { class: 'ct' }, plural(p.nphotos, 'photo')))));
  }

  const personSel = new Selection($('#personGrid'), $('#personBar'), () => (S.person ? S.person.matches : []), () => `profcon-${(S.person && S.person.name) || 'person'}`);
  async function loadPerson(pid) {
    S.personId = pid;
    try { S.person = await api(`api/people/${pid}`); } catch (e) { toast('Person not found'); location.hash = '#/people'; return; }
    const p = S.person;
    const fc = $('#personFace');
    if (p.cover) faceCrop(fc, p.cover, p.cover.box, 84);
    $('#personName').textContent = p.name || `Person ${p.id}`;
    $('#personSub').textContent = `In ${plural(p.nphotos, 'photo')}`;
    personSel.stop();
    personSel.renderBar('All photos');
    renderPerson();
  }
  function renderPerson() {
    const items = S.person.matches;
    justify($('#personGrid'), items, { selection: personSel, list: () => items.map((i) => i.id) });
  }
  $('#renameBtn').onclick = async () => {
    const p = S.person; if (!p) return;
    const name = prompt('Name this person (e.g. a speaker)', p.name || '');
    if (name === null) return;
    try { await post(`api/people/${p.id}/name`, { name }); toast('Saved'); loadPerson(p.id); } catch (e) { toast(e.message); }
  };

  // ------------------------------------------------------------ find me (public, on-device scan)
  const findSel = new Selection($('#findmeGrid'), $('#findmeBar'), () => S.findItems || [], () => 'my-profcon-photos');
  const setFindMsg = (msg, spin) => {
    const bar = $('#findmeBar');
    bar.innerHTML = '';
    bar.append(h('div', { class: 't scan-note' }, spin ? h('span', { class: 'spinner' }) : null, msg));
  };
  async function onSelfie(file) {
    if (!file) return;
    $('#findmeStart').hidden = true;
    $('#findmeResult').hidden = false;
    $('#selfieImg').src = URL.createObjectURL(file);
    $$('.fbox', $('#selfieFrame')).forEach((b) => b.remove());
    $('#findmeGrid').innerHTML = '';
    S.findItems = null; S.scanFace = null;
    let res;
    try { res = await FaceScan.scan(file, (m) => setFindMsg(m, true)); }
    catch (e) { setFindMsg(e.message || 'The face scanner could not start on this browser.'); return; }
    if (!res.faces.length) { setFindMsg('No face found. Try a clear, front-facing selfie in good light.'); return; }
    res.faces.forEach((f, i) => {
      const [x1, y1, x2, y2] = f.box;
      $('#selfieFrame').append(h('div', {
        class: `fbox ${i === 0 ? 'on' : ''}`,
        style: `left:${x1 * 100}%;top:${y1 * 100}%;width:${(x2 - x1) * 100}%;height:${(y2 - y1) * 100}%`,
        onclick: (e) => { $$('.fbox', $('#selfieFrame')).forEach((b) => b.classList.toggle('on', b === e.currentTarget)); searchFace(f); },
      }));
    });
    searchFace(res.faces[0]);
  }
  async function searchFace(f) {
    S.scanFace = f;
    setFindMsg('Looking through every photo…', true);
    try {
      const d = await post('api/scan', { emb: f.emb, lv: level() });
      showFind(d.matches);
    } catch (e) { setFindMsg(e.message); }
  }
  function showFind(items) {
    S.findItems = items;
    findSel.stop();
    findSel.renderBar(items.length ? 'Your photos' : 'No photos found yet. Try a clearer selfie or Loose, or check back after more photos are added.');
    renderFindme();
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
    $('#selfieCam').value = ''; $('#selfieFile').value = ''; S.findItems = null; S.scanFace = null;
  };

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
  $$('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m || e.target.dataset.close != null) m.hidden = true; }));

  // ------------------------------------------------------------ studio (studio computer only)
  const icons = {
    drive: '<svg viewBox="0 0 24 24"><path d="M8 3h8l6 10.5-4 7H6l-4-7z" fill="none" stroke="#009444" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 3l6 10.5h8M2 13.5h12L10 20.5" fill="none" stroke="#009444" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    local: '<svg viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H10l2 2h7.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" fill="none" stroke="#009444" stroke-width="1.8"/></svg>',
  };
  function renderStudio() {
    const st = S.status; if (!st || !st.admin) return;
    const box = $('#sources');
    box.innerHTML = '';
    if (!st.sources.length) box.append(h('div', { class: 'sub' }, 'No folders yet.'));
    st.sources.forEach((s) => box.append(h('div', { class: 'src' },
      h('div', { class: 'ic', html: icons[s.kind] }),
      h('div', { class: 'meta' },
        h('b', {}, s.label || s.ref),
        h('span', { class: s.last_error ? 'err' : '' }, s.last_error ? s.last_error
          : `${plural(s.photos, 'photo')} · ${s.kind === 'drive' ? 'Google Drive' : s.ref}${s.last_sync ? ` · synced ${fmtDate(s.last_sync)}` : ''}`)),
      s.kind === 'drive' && s.url ? h('a', { class: 'btn small ghost', href: s.url, target: '_blank', rel: 'noopener' }, 'Open') : null,
      h('button', { onclick: () => removeSource(s) }, 'Remove'))));
    const j = st.job;
    const pct = j.state === 'indexing' && j.total ? (j.done / j.total) * 100 : j.state === 'idle' ? 100 : 4;
    $('#progBar').style.width = `${st.photos ? pct : 0}%`;
    $('#progText').textContent = j.state === 'idle'
      ? (st.pending ? `${plural(st.pending, 'photo')} waiting` : j.message || (j.finished ? `Up to date · last sync ${fmtDate(j.finished)}` : 'Idle'))
      : j.state === 'indexing' ? `${j.phase}: ${j.done} of ${j.total}${j.current ? ` · ${j.current}` : ''}` : `${j.phase}${j.current ? ` · ${j.current}` : ''}`;
    $('#syncBtn').disabled = j.state !== 'idle';
    $('#autoSel').value = String(st.auto_minutes || 0);
    const stats = $('#stats'); stats.innerHTML = '';
    [['Photos', st.indexed], ['Faces', st.faces], ['People', st.people], ['Errors', st.errors]].forEach(([k, v]) =>
      stats.append(h('div', { class: 'stat' }, h('b', {}, (v || 0).toLocaleString()), h('span', {}, k))));
    if (document.activeElement !== $('#eventInput')) $('#eventInput').value = st.event || '';
    $('#teamUser').textContent = st.user || '';
    $('#qrImg').src = 'api/qr.svg'; $('#lanUrl').textContent = st.lan_url;
  }
  async function removeSource(s) {
    if (!confirm(`Remove "${s.label || s.ref}" and its ${s.photos} photos from ProfStudio?\n(The photos in Drive are not touched.)`)) return;
    try { await api(`api/sources/${s.id}`, { method: 'DELETE' }); S.gallery = []; await poll(); toast('Removed'); } catch (e) { toast(e.message); }
  }
  $('#addSource').onsubmit = async (e) => {
    e.preventDefault();
    const text = $('#srcInput').value.trim(); if (!text) return;
    $('#srcMsg').textContent = '';
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try { await post('api/sources', { text }); $('#srcInput').value = ''; toast('Folder added — analysing photos'); await poll(); }
    catch (err) { $('#srcMsg').textContent = err.message; }
    btn.disabled = false;
  };
  $('#syncBtn').onclick = async () => { await post('api/sync'); toast('Checking for new photos'); poll(); };
  $('#autoSel').onchange = (e) => post('api/settings', { auto_minutes: +e.target.value }).then(() => toast('Saved'));
  $('#eventForm').onsubmit = async (e) => { e.preventDefault(); await post('api/settings', { event: $('#eventInput').value }); toast('Saved'); poll(); };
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
    const ev = st.event || 'Profcon';
    $('#eventName').textContent = ev;
    $$('.ev-name').forEach((e) => (e.textContent = ev));
  }

  let pollT;
  async function poll() {
    clearTimeout(pollT);
    try {
      const st = await api('api/status');
      const prev = S.status;
      S.status = st;
      applyAccess();
      const j = st.job;
      $('#jobPill').hidden = !j || j.state === 'idle';
      if (j) $('#jobText').textContent = j.state === 'indexing' && j.total ? `Analysing ${j.done}/${j.total}` : (j.phase || 'Syncing');
      if (S.tabShown === 'studio') renderStudio();
      if (st.team) {
        if (prev && prev.team && st.indexed !== S.lastIndexed && S.lastIndexed != null) {
          const diff = st.indexed - S.lastIndexed;
          if (!S.gallery.length) loadGallery();
          else if (diff > 0) { const p = $('#newPill'); p.textContent = `↑ ${plural(diff, 'new photo')}`; p.hidden = false; }
        }
        if (S.lastIndexed == null) S.lastIndexed = st.indexed;
        if (prev && prev.job && j && prev.job.state !== 'idle' && j.state === 'idle') {
          if (S.tabShown === 'people') loadPeople();
          if (!S.gallery.length) loadGallery();
        }
      }
      // only the studio computer needs live progress; everyone else checks rarely
      if (j) pollT = setTimeout(poll, j.state === 'idle' ? 15000 : 2500);
    } catch (e) {
      pollT = setTimeout(poll, 8000);
    }
  }

  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  window.addEventListener('hashchange', route);
  poll().then(route);
})();
