/* The programme, for the designers: locked until the PIN is typed, then every line can be copied.
   programme.locked is encrypted (scripts/lock-programme.mjs) and opened here in the browser.
   The PIN is kept for this tab only, so a reload does not ask again; Log out forgets it.
   A tick is saved in this browser at once, and shared through api/ticks when the site has storage. */
(() => {
  const KEEP = 'ps-prog-pin', t = (k) => I18N.t(k);
  const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const clock = (ts) => { const d = new Date(ts * 1000), h = d.getUTCHours(); return `${h % 12 || 12}.${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const span = (s) => `${clock(s.start)} – ${clock(s.end)}`;
  let data = null, key = '', people = [], tab = 0, query = '', drawn = '', box, changed = () => {};

  async function open(pin) {
    const r = await fetch('programme.locked', { cache: 'no-cache' }); if (!r.ok) throw new Error('load');
    const f = new Uint8Array(await r.arrayBuffer()), S = crypto.subtle;
    const base = await S.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
    const lock = await S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: f.slice(0, 16), iterations: 1000000 }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const out = await S.decrypt({ name: 'AES-GCM', iv: f.slice(16, 28) }, lock, f.slice(28)).catch(() => { throw new Error('pin'); });
    ({ key, tabs: data } = JSON.parse(new TextDecoder().decode(out)));
    const seen = {};
    each((s, d, x, id) => { const k = `${id[0]}-${s.start}`; s.id = `${k}-${seen[k] = (seen[k] ?? -1) + 1}`; });       // stays the same when words change
    people = names(); sync();
    try { sessionStorage.setItem(KEEP, pin); } catch (_) { /* private mode: ask again next time */ }
  }

  function logout() {
    try { sessionStorage.removeItem(KEEP); } catch (_) { /* fine */ }
    data = null; key = ''; people = []; tab = 0; query = '';
    changed(); scrollTo({ top: 0, behavior: 'instant' }); PS.toast(t('prog_bye'));
  }

  // ---- ticks: { id: { on, p } }, p = not shared yet
  const TICKS = 'ps-prog-ticks';
  const load = () => { try { return JSON.parse(localStorage.getItem(TICKS)) || {}; } catch (_) { return {}; } };
  const save = () => { try { localStorage.setItem(TICKS, JSON.stringify(ticks)); } catch (_) { /* private mode: until the tab closes */ } };
  let ticks = load(), shared = false, state = '', busy = false, again = false;
  async function sync() {
    if (!data || !shared) return;
    if (busy) { again = true; return; }
    busy = true; again = false;
    const sent = Object.entries(ticks).filter(([, v]) => v.p);
    try {
      const r = await fetch('api/ticks', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, set: Object.fromEntries(sent.map(([k, v]) => [k, v.on])) }) });
      if (!r.ok) throw new Error(r.status);
      const now = (await r.json()).ticks, mine = load(), next = Object.fromEntries(Object.entries(now).map(([k, on]) => [k, { on }]));
      for (const [k, v] of Object.entries(mine)) if (v.p && !sent.some(([s, w]) => s === k && w.on === v.on)) next[k] = v;          // changed while this was on its way
      ticks = next; save(); state = 'ok';
    } catch (_) { state = 'off'; }
    busy = false; paint();
    if (again) sync();
  }
  function toggle(id) { ticks = load(); ticks[id] = { on: !ticks[id]?.on, p: true }; save(); paint(); sync(); }
  const isOn = (s) => !!ticks[s.id]?.on;
  /** Shows the ticks on what is already drawn, so nobody loses their place. */
  function paint() {
    if (!data || !box) return;
    box.querySelectorAll('[data-tick]').forEach((b) => { const on = !!ticks[b.dataset.tick]?.on; b.setAttribute('aria-pressed', on); b.closest('.prog-ses, .slot').classList.toggle('ticked', on); });
    const all = sessions(), say = box.querySelector('.prog-me p');
    if (say) say.innerHTML = `<b>${I18N.t('prog_done', { n: all.filter(isOn).length, all: all.length })}</b> ${t(!shared ? 'prog_here' : state === 'off' ? 'prog_offline' : 'prog_shared')}`;
    box.querySelectorAll('[data-day]').forEach((el) => {
      const of = all.filter((s) => day(s) === el.dataset.day), n = of.filter(isOn).length;
      el.querySelector('span').textContent = `${n}/${of.length}`; el.querySelector('i').style.width = `${100 * n / of.length}%`;
    });
  }
  const day = (s) => new Date(s.start * 1000).toISOString().slice(0, 10);
  addEventListener('storage', (e) => { if (e.key === TICKS) { ticks = load(); paint(); } });          // another tab of this browser
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  addEventListener('online', sync);
  setInterval(() => { if (!document.hidden && box?.offsetParent) sync(); }, 20000);

  // ---- copying
  const sessionText = (d, s) => [d.text, span(s), s.tag, s.title, ...s.lines.map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join('\n');
  const tabText = (x) => [x.title, ...x.days.flatMap((d) => d.sessions.map((s) => sessionText(d, s)))].join('\n\n');
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch (_) {          // older phones and in-app browsers
      const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
      const ok = document.execCommand('copy'); a.remove(); btn.focus({ preventScroll: true });
      if (!ok) { PS.toast(t('prog_copy_no')); return; }
    }
    PS.toast(t('prog_copied'));
    const i = btn.querySelector('i') || btn, was = i.dataset.was || (i.dataset.was = i.textContent);
    i.textContent = t('prog_copied'); btn.classList.add('done'); clearTimeout(btn.back);
    btn.back = setTimeout(() => { i.textContent = was; btn.classList.remove('done'); }, 1600);
  }

  // ---- drawing
  const line = (label, text, cls = '') => `<li><button type="button" class="prog-line ${cls}" data-copy="${esc(text)}">${label ? `<small>${esc(label)}</small>` : ''}<span dir="auto">${esc(text)}</span><i>${t('prog_copy')}</i></button></li>`;
  function drawLock() {
    box.innerHTML = `<form class="prog-lock" autocomplete="off"><h2>${t('prog_lock_h')}</h2><p>${t('prog_lock_p')}</p>
      <div><label><span class="sr">PIN</span><input type="text" inputmode="numeric" maxlength="12" placeholder="PIN" autocomplete="off" autocorrect="off" spellcheck="false" required></label><button class="btn" type="submit">${t('prog_open')}</button></div>
      <p class="say" role="status"></p></form>`;
    const form = box.firstChild, input = form.querySelector('input'), btn = form.querySelector('button'), say = form.querySelector('.say');
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      btn.disabled = true; say.textContent = t('prog_checking'); input.removeAttribute('aria-invalid');
      try { await open(input.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); changed(); scrollTo({ top: 0, behavior: 'instant' }); box.querySelector('[role=tab][aria-selected=true]')?.focus({ preventScroll: true }); } catch (err) {
        btn.disabled = false; say.textContent = t(err.message === 'pin' ? 'prog_bad' : 'prog_fail');
        if (err.message === 'pin') { input.setAttribute('aria-invalid', 'true'); input.select(); }
      }
    };
  }
  // ---- search and names
  const CHILLU = { 'ണ': 'ൺ', 'ന': 'ൻ', 'ര': 'ർ', 'ല': 'ൽ', 'ള': 'ൾ' };          // the older way to type them has a joiner
  const plain = (x) => x.replace(/([ണനരലള])\u0d4d\u200d/g, (_, c) => CHILLU[c]).replace(/[\u200c\u200d]/g, '').normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652\u0670]/g, '').replace(/[’‘']/g, '').replace(/[أإآٱ]/g, 'ا').toLowerCase();
  const each = (fn) => data.forEach((x, ti) => x.days.forEach((d, di) => d.sessions.forEach((s, si) => fn(s, d, x, `${ti}.${di}.${si}`))));
  const at = (id) => { const [ti, di, si] = id.split('.'), d = data[ti].days[di]; return [d, d.sessions[si]]; };
  const PEOPLE = /^(panel|guest|chief guest|30th profcon special guest|moderator|keynote|keynote address|presentation|chair|welcome|inauguration|leaders|led by|talk \d+ speaker)$/i;
  /** Everyone on the programme, A to Z, each with every place they are in. */
  function names() {
    const all = new Map();
    each((s, d, x, id) => s.lines.forEach(([k, v]) => {
      if (!PEOPLE.test(k)) return;
      const key = plain(v).replace(/[^\p{L}\p{N}]+/gu, ' '), p = all.get(key) || { name: v, in: [] };
      if (p.name === p.name.toUpperCase() && v !== v.toUpperCase()) p.name = v;          // the same name in capitals and not
      p.in.push({ role: k.replace(/ speaker$/, ''), where: `${x.name}, ${s.tag || s.title}`, when: `${d.text.split(',')[0]} ${clock(s.start)}`, id }); all.set(key, p);
    }));
    const sortBy = (n) => n.replace(/^((prof|dr|hon|minister)\.?\s+)+/i, '');
    return [...all.values()].sort((m, n) => sortBy(m.name).localeCompare(sortBy(n.name), 'en', { sensitivity: 'base' }));
  }
  const hits = (text, words) => words.some((w) => plain(text).includes(w));
  const tick = (s) => `<button type="button" class="prog-tick" data-tick="${s.id}" aria-pressed="false" aria-label="${esc(`${t('prog_tick')}: ${s.tag || ''} ${s.title}`)}" title="${t('prog_tick')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg></button>`;
  const card = (s, id, head, words) => `<article class="prog-ses" id="ps-${id.replace(/\./g, '-')}" tabindex="-1"><header><h3>${head ? `<small>${esc(head)}</small>` : ''}${esc(s.tag || s.title)}</h3>${tick(s)}<button type="button" class="btn ghost" data-s="${id}">${t('prog_copy_session')}</button></header>
        <ul class="prog-lines">${[[t('prog_time'), span(s)], s.tag && [t('prog_tag'), s.tag], [t('prog_title'), s.title, 'title'], ...s.lines].filter(Boolean).map(([k, v, c]) => line(k, v, `${c || ''}${words && hits(v, words) ? ' hit' : ''}`)).join('')}</ul></article>`;
  const personCard = (p) => `<li class="prog-who"><ul class="prog-lines">${line('', p.name, 'title')}</ul>${p.in.map((w) => `<button type="button" class="go" data-go="${w.id}"><b>${esc(w.role)}</b> ${esc(w.where)}, ${esc(w.when)}</button>`).join('')}</li>`;
  const head = (say, btn) => `<div class="prog-head"><p role="status">${say}</p>${btn ? `<button type="button" class="btn ghost" data-all>${btn}</button>` : ''}</div>`;

  /** The whole event on one page: a row for each starting time, the main hall and Venue 2 side by side. */
  function chart() {
    const days = new Map();
    each((s, d, x, id) => {
      const k = day(s), g = days.get(k) || { text: d.text, rows: new Map(), two: false }, side = x.title === x.name ? 0 : 1;
      if (!g.rows.has(s.start)) g.rows.set(s.start, [[], []]);
      g.rows.get(s.start)[side].push([s, id]); g.two ||= !!side; days.set(k, g);
    });
    const slot = ([s, id]) => `<div class="slot">${tick(s)}<button type="button" class="go" data-go="${id}"><b>${esc(s.title)}</b><small>${esc([s.tag, `${t('prog_until')} ${clock(s.end)}`].filter(Boolean).join(' · '))}</small></button></div>`;
    return `<div class="prog-chart">${[...days].map(([k, g]) => `<section class="${g.two ? 'two' : ''}"><header data-day="${k}"><h3>${esc(g.text)}</h3><span></span><em><i></i></em></header>
      ${g.two ? `<div class="prog-row names" aria-hidden="true"><span></span><span>${t('prog_main')}</span><span>Venue 2</span></div>` : ''}
      ${[...g.rows].sort(([m], [n]) => m - n).map(([at, [a, b]]) => `<div class="prog-row${g.two && !b.length ? ' solo' : ''}"><time>${clock(at)}</time><div>${a.map(slot).join('')}</div>${g.two && b.length ? `<div>${b.map(slot).join('')}</div>` : ''}</div>`).join('')}</section>`).join('')}</div>`;
  }

  function drawPanel() { fill(); paint(); }
  function fill() {
    const panel = box.querySelector('#progPanel'), words = plain(query).split(/\s+/).filter(Boolean);
    box.querySelectorAll('[role=tab]').forEach((b, i) => { b.setAttribute('aria-selected', !words.length && i === tab); b.tabIndex = i === tab ? 0 : -1; });
    box.querySelector('.prog-find button').hidden = !query;
    if (words.length) {
      const phrase = words.join(' '), exact = [], some = [];          // "session 1" is not session 10
      each((s, d, x, id) => {
        const all = plain(`${sessionText(d, s)}\n${x.name}`).replace(/\s+/g, ' '), i = [...all.matchAll(new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))];
        if (i.some((m) => !/\d$/.test(phrase) || !/\d/.test(all[m.index + phrase.length] || ''))) exact.push([s, d, x, id]);
        else if (words.every((w) => all.includes(w))) some.push([s, d, x, id]);
      });
      const out = (exact.length ? exact : some).map(([s, d, x, id]) => card(s, id, `${x.name}, ${d.text}`, words));
      panel.innerHTML = head(out.length ? I18N.t(out.length === 1 ? 'prog_found_1' : 'prog_found', { n: out.length }) : t('prog_none')) + out.join('');
    } else if (tab === data.length + 1) {
      panel.innerHTML = head(t('prog_chart_hint')) + chart();
    } else if (tab === data.length) {
      panel.innerHTML = `${head(I18N.t('prog_people', { n: people.length }), t('prog_copy_names'))}<ul class="prog-people">${people.map(personCard).join('')}</ul>`;
    } else {
      const x = data[tab];
      panel.innerHTML = `${head(t('prog_hint'), t('prog_copy_all'))}${x.title === x.name ? '' : `<ul class="prog-lines">${line('', x.title, 'big')}</ul>`}
        ${x.days.map((d, di) => `<ul class="prog-lines">${line('', d.text, 'big')}</ul>${d.sessions.map((s, si) => card(s, `${tab}.${di}.${si}`)).join('')}`).join('')}`;
    }
  }
  function drawTabs() {
    box.innerHTML = `<div class="prog-find" role="search"><label><span class="sr">${t('prog_search')}</span><input type="search" placeholder="${t('prog_search')}" value="${esc(query)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></label><button type="button" data-clear hidden>${t('prog_clear')}</button></div>
      <div class="prog-me"><p role="status"></p><button type="button" class="btn ghost" data-out>${t('prog_logout')}</button></div>
      <div class="prog-tabs" role="tablist" aria-label="${t('programme')}">${[...data.map((d) => d.name), t('prog_names'), t('prog_chart')].map((n, i) => `<button type="button" role="tab" id="pt${i}" aria-controls="progPanel">${esc(n)}</button>`).join('')}</div>
      <div id="progPanel" role="tabpanel"></div>`;
    box.querySelector('.prog-find input').oninput = (e) => { query = e.target.value; drawPanel(); };
    drawPanel();
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b || !data) return;
    if (b.getAttribute('role') === 'tab') { pick(+b.id.slice(2)); return; }
    if (b.dataset.tick) toggle(b.dataset.tick);
    else if (b.dataset.out != null) logout();
    else if (b.dataset.copy != null) copy(b.dataset.copy, b);
    else if (b.dataset.s) copy(sessionText(...at(b.dataset.s)), b);
    else if (b.dataset.all != null) copy(tab === data.length ? people.map((p) => p.name).join('\n') : tabText(data[tab]), b);
    else if (b.dataset.clear != null) { const i = box.querySelector('.prog-find input'); i.value = query = ''; drawPanel(); i.focus(); }
    else if (b.dataset.go) {
      pick(+b.dataset.go.split('.')[0], true);
      const el = box.querySelector(`#ps-${b.dataset.go.replace(/\./g, '-')}`); el.focus({ preventScroll: true });
      const go = () => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' });
      go(); requestAnimationFrame(() => requestAnimationFrame(go));          // again once the browser has settled the new, longer page
    }
  }
  function pick(i, still) {
    const n = data.length + 2; tab = (i + n) % n; query = ''; box.querySelector('.prog-find input').value = ''; drawPanel();
    box.querySelector(`#pt${tab}`).focus({ preventScroll: true });
    const top = box.getBoundingClientRect().top; if (top < 0 && !still) scrollBy(0, top - 90);
  }
  function onKey(e) {
    if (e.target.getAttribute('role') !== 'tab') return;
    const to = { ArrowRight: tab + 1, ArrowLeft: tab - 1, Home: 0, End: data.length + 1 }[e.key];
    if (to != null) { e.preventDefault(); pick(to); }
  }

  /** Draws the PIN box or the programme in `el`; only again when something changed, so typing and focus are safe. */
  function draw(el, onChange, share) {
    const was = shared; shared = !!share; if (shared && !was) sync();
    if (!box) {
      box = el; changed = onChange; box.addEventListener('click', onClick); box.addEventListener('keydown', onKey);
      let pin = null; try { pin = sessionStorage.getItem(KEEP); } catch (_) { /* fine */ }
      if (pin) open(pin).then(changed).catch((e) => { if (e.message === 'pin') sessionStorage.removeItem(KEEP); });
    }
    const is = `${!!data}${I18N.lang}`;
    if (is !== drawn) { drawn = is; if (data) drawTabs(); else drawLock(); }
  }
  /** Every session in time order, or nothing while it is locked. */
  const sessions = () => (data || []).flatMap((x) => x.days.flatMap((d) => d.sessions)).sort((a, b) => a.start - b.start);
  window.Programme = { draw, sessions, isOpen: () => !!data };
})();
