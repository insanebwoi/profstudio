/* A DP for a group: a few very big letters and one colour, so it is found at a glance in a list of chats,
   with the group's name and the Profcon logo under them. Nothing is uploaded. */
(() => {
  const $ = (s) => document.querySelector(s);
  const FONT = '"All Round Gothic", "Dhikk", "Cooper Hewitt", "Noto Sans Malayalam", sans-serif';
  const N = new Path2D('M-18.6,-19.6V1A18.6,18.6 0 0 0 18.6,1V-19.6H7.15V1A7.15,7.15 0 0 1 -7.15,1V-19.6Z');
  const G = '#006838', Y = '#FFDD00', W = '#FFFFFF', DEEP = '#00371B';
  // bg: the field. ink: the letters. band: behind the name (the ink, if not given) and on: the name itself (the field).
  // Far apart from each other, so no two groups look alike; never white at the edge, which would vanish in a white list
  const COLORS = [
    { id: 'green', name: 'Green', bg: G, ink: Y }, { id: 'yellow', name: 'Yellow', bg: Y, ink: G },
    { id: 'lime', name: 'Lime', bg: '#8DC63F', ink: DEEP }, { id: 'sky', name: 'Sky blue', bg: '#5CC8F2', ink: '#06304A' },
    { id: 'blue', name: 'Blue', bg: '#1452CC', ink: W, band: '#0A2C74', on: W }, { id: 'purple', name: 'Purple', bg: '#6B2FB8', ink: W, band: '#38146A', on: W },
    { id: 'pink', name: 'Pink', bg: '#D81E78', ink: W, band: '#780B40', on: W }, { id: 'red', name: 'Red', bg: '#D0201F', ink: W, band: '#6E0B0B', on: W },
    { id: 'orange', name: 'Orange', bg: '#FF8A1F', ink: '#3D1C00' }, { id: 'black', name: 'Black', bg: '#15191C', ink: W, band: Y, on: '#15191C' },
  ];
  const A = {}, MAX = 4;
  const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('ml', { granularity: 'grapheme' }) : null;
  const marks = (s) => (seg ? [...seg.segment(s)].map((x) => x.segment) : [...s]);          // whole letters: a Malayalam letter with its signs is one
  const light = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return r * .3 + g * .59 + b * .11 > 128; };
  const clean = (s) => s.trim().replace(/\s+/g, ' ');

  /** Media Team: MT. Bus 12: B12. Volunteers: VOL. */
  function short(name) {
    const all = name.split(/[^\p{L}\p{M}\p{N}\u200c\u200d]+/u).filter(Boolean), main = all.filter((w) => !/^(the|of|and|for|to|in|at|a|an)$/i.test(w)), w = main.length ? main : all;
    if (!w.length) return marks(name.replace(/\s/g, '')).slice(0, 1).join('');
    const one = /^[\x00-\x7f]+$/.test(w[0]) ? 3 : 1;
    const s = w.length === 1 ? marks(w[0]).slice(0, marks(w[0]).length <= MAX ? MAX : one) : w.flatMap((x) => (/^\d+$/.test(x) ? [...x] : marks(x).slice(0, 1))).slice(0, MAX);
    return s.join('').toUpperCase();
  }
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  function tint(img, color) { const c = canvas(823, 246), x = c.getContext('2d'); x.drawImage(img, 0, 0, 823, 246); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, 823, 246); return c; }
  const set = (c, size, weight = 700) => { c.font = `${weight} ${size}px ${FONT}`; };
  /** The best two lines: as even as the words allow. */
  function halves(c, s) {
    const w = s.split(' '); if (w.length < 2) return [s];
    return w.slice(1).map((_, i) => [w.slice(0, i + 1).join(' '), w.slice(i + 1).join(' ')]).sort((a, b) => Math.max(...a.map((x) => c.measureText(x).width)) - Math.max(...b.map((x) => c.measureText(x).width)))[0];
  }

  /** The picture, 1080 x 1080. Everything that matters is inside the circle that WhatsApp cuts. */
  function draw(c, { name, letters, color }) {
    const { bg, ink, band = ink, on = bg } = color, top = 738;
    c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = bg; c.fillRect(0, 0, 1080, 1080);
    c.fillStyle = ink; c.globalAlpha = .13;                    // the ring of the logo
    for (let i = 0; i < 16; i++) { const a = i * 22.5 - 90, t = a * Math.PI / 180; c.save(); c.translate(540 + 462 * Math.cos(t), 540 + 462 * Math.sin(t)); c.rotate((a + 90) * Math.PI / 180); c.scale(3.5, 3.5); c.fill(N); c.restore(); }
    c.globalAlpha = 1; c.fillStyle = band; c.fillRect(0, top, 1080, 1080 - top);
    // the letters grow until they fill their height or reach the circle
    c.fillStyle = ink; set(c, 400); let m = c.measureText(letters);
    const wide = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, tall = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    let k = 448 / tall; while (Math.hypot(wide * k / 2, 100 + tall * k / 2) > 498) k *= .99;
    set(c, 400 * k); m = c.measureText(letters);
    c.fillText(letters, 540 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, 440 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    // the name: one line while it stays big, else two
    c.fillStyle = on; set(c, 100);
    const one = 100 * Math.min(1, 800 / c.measureText(name).width), rows = one >= 70 ? [name] : halves(c, name);
    if (rows.length === 1) { set(c, Math.min(one, 100)); c.fillText(name, 540, 812 + one * .36); } else {
      const z = Math.min(76, ...rows.map((r, i) => 100 * (i ? 700 : 790) / c.measureText(r).width)); set(c, z); c.fillText(rows[0], 540, 814); c.fillText(rows[1], 540, 814 + Math.max(z, 54) * 1.02);
    }
    const w = rows.length === 1 ? 250 : 200, y = rows.length === 1 ? 886 : 920;
    c.drawImage(light(band) ? A.color : tint(A.white, on), 540 - w / 2, y, w, w * 246 / 823);
    c.restore();
  }
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const ready = Promise.all([img('img/profcon-30.png'), img('img/profcon-30-white.png'), document.fonts.load(`700 90px "All Round Gothic"`, 'Aa08').catch(() => {}), document.fonts.load('90px "Dhikk"', 'മ').catch(() => {})])
    .then(([color, white]) => Object.assign(A, { color, white }));
  window.ProfconGroup = { COLORS, short, draw, ready };

  // ------------------------------------------------ the page
  const cv = $('#cv'); if (!cv) return;
  const c = cv.getContext('2d'), name = $('#name'), abbr = $('#abbr'), box = $('#colors'), SITE = 'https://msmprofstudio.vercel.app/group.html';
  let color = COLORS[0], own = false;                        // own: the letters were typed, so the name no longer changes them
  const say = (m) => { const e = $('.say'); e.textContent = m; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 3600); };
  const now = () => { const n = clean(name.value) || 'Media Team'; return { name: n, letters: (own && clean(abbr.value)) || short(n), color }; };
  const paint = () => ready.then(() => {
    const d = now(); draw(c, d); cv.setAttribute('aria-label', `Group DP: ${d.letters}, ${d.name}, ${d.color.name}`);
    const s = $('#row canvas').getContext('2d'); s.imageSmoothingQuality = 'high'; s.drawImage(cv, 0, 0, 168, 168); $('#row b').textContent = d.name;
  }).catch(() => say('Could not load the logo. Check your internet and open this page again.'));
  name.oninput = () => { if (!own) abbr.value = clean(name.value) ? short(clean(name.value)) : ''; paint(); };
  abbr.oninput = (e) => {
    if (e.isComposing) return;
    const v = marks(abbr.value.toUpperCase().replace(/^\s+/, '')).slice(0, MAX).join(''); if (v !== abbr.value) abbr.value = v;
    own = !!v.trim(); paint();
  };
  abbr.addEventListener('compositionend', () => abbr.oninput({}));
  abbr.onblur = () => { if (!own) name.oninput(); };          // emptied: back to the letters of the name
  COLORS.forEach((d) => {
    const b = document.createElement('button'); b.type = 'button'; b.style.cssText = `--c:${d.bg};--k:${d.band || d.ink}`; b.setAttribute('aria-label', d.name); b.title = d.name; b.setAttribute('aria-pressed', d === color);
    b.onclick = () => { color = d; [...box.children].forEach((x) => x.setAttribute('aria-pressed', x === b)); paint(); }; box.append(b);
  });
  async function make() {
    if (!clean(name.value)) { say('Type your group name first.'); name.focus(); return null; }
    await paint(); if (!A.color) return null;
    const b = await new Promise((r) => cv.toBlob(r, 'image/jpeg', .95)), slug = clean(name.value).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'group';
    return new File([b], `profcon-group-${slug}.jpg`, { type: 'image/jpeg' });
  }
  function keep(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6000); say('Downloaded. Now set it as the group picture.'); }
  $('#save').onclick = async () => { const f = await make(); if (f) keep(f); };
  $('#share').onclick = async () => {
    const f = await make(); if (!f) return; const data = { files: [f], text: `Our new group DP for Profcon 💛💚\nMake one for your group: ${SITE}` };
    if (navigator.canShare && navigator.canShare(data)) { try { await navigator.share(data); } catch (_) { /* closed the share sheet */ } } else keep(f);
  };
  addEventListener('scroll', () => $('.top').classList.toggle('away', scrollY > 40), { passive: true });
  name.oninput();
})();
