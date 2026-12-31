/* Today's DP and the WhatsApp invite on the home page.
   A different picture for every day of the countdown, for each day of Profcon, and one for afterwards.
   Everything is drawn from the logo's n, and stays inside the circle WhatsApp crops to. */
(() => {
  const $ = (s) => document.querySelector(s), box = $('#today');
  if (!box) return;
  const G = '#006838', G4 = '#009444', G3 = '#39B54A', G2 = '#8DC63F', G1 = '#D7DF23', Y = '#FFDD00', DEEP = '#00371B', W = '#FFFFFF', FADE = '#18794C';
  const DAY = 864e5, FIRST = Date.UTC(2027, 0, 8) / DAY, PUBLIC = 'https://msmprofstudio.vercel.app/';
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  /** Days left on the India clock: 1 is tomorrow, 0 to -2 are the event days. On this computer ?day=5 shows another day. */
  const daysLeft = () => { const q = new URLSearchParams(location.search).get('day'); return local && q !== null && q !== '' ? +q : FIRST - Math.floor((Date.now() + 5.5 * 36e5) / DAY); };

  // ------------------------------------------------ drawing
  const N = new Path2D('M-18.6,-19.6V1A18.6,18.6 0 0 0 18.6,1V-19.6H7.15V1A7.15,7.15 0 0 1 -7.15,1V-19.6Z');
  const A = {};
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  function tint(img, color) { const c = canvas(img.naturalWidth || 823, img.naturalHeight || 246), x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c; }
  let kit = null;
  const ready = () => kit || (kit = Promise.all([load('img/profcon-30.png'), load('img/profcon-30-white.png'), load('img/mark.svg'),
    ...['700 90px "All Round Gothic"', '400 90px "All Round Gothic"', '600 90px "Cooper Hewitt"'].map((f) => document.fonts.load(f, 'Days 0123').catch(() => {}))])
    .then(([color, white, mark]) => { Object.assign(A, { color, mark, yellow: tint(white, Y), green: tint(white, G) }); }, (e) => { kit = null; throw e; }));
  const fill = (c, color) => { c.fillStyle = color; c.fill(); };
  const field = (c, color, y = 0) => { c.fillStyle = color; c.fillRect(0, y, 1080, 1080 - y); };
  const disc = (c, x, y, r, color) => { c.beginPath(); c.arc(x, y, r, 0, 7); fill(c, color); };
  const rr = (c, x, y, w, h, r, color) => { c.beginPath(); c.roundRect(x, y, w, h, r); fill(c, color); };
  function n(c, x, y, w, turn, color) { c.save(); c.translate(x, y); c.rotate(turn * Math.PI / 180); c.scale(w / 37.2, w / 37.2); c.fillStyle = color; c.fill(N); c.restore(); }
  function text(c, s, x, y, size, weight, color, max = 860) {
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const set = (z) => { c.font = `${weight} ${z}px "All Round Gothic", "Cooper Hewitt", system-ui, sans-serif`; };
    set(size); const w = c.measureText(s).width; if (w > max) set(size * max / w);
    c.fillStyle = color; c.fillText(s, x, y);
  }
  const logo = (c, kind, y = 836, w = 380) => c.drawImage(A[kind], 540 - w / 2, y, w, w * 246 / 823);
  const togo = (c, y, color, size = 116) => text(c, 'days to go', 540, y, size, 700, color);
  /** One ring of the logo: 16 n's around a point. */
  function ring(c, x, y, r, w, color) { for (let i = 0; i < 16; i++) { const a = i * 22.5 - 90, t = a * Math.PI / 180; n(c, x + r * Math.cos(t), y + r * Math.sin(t), w, a + 90, color(i)); } }

  const count = (left) => (c) => {                         // the number grows out of the green field
    field(c, Y); ring(c, 200, 250, 330, 110, () => '#F7D000'); field(c, G, 660);
    text(c, String(left), 540, 662, 640, 700, G, 760); togo(c, 790, W); logo(c, 'yellow', 842);
  };
  const event = (day, line, bg, ink, on, off) => (c) => {
    field(c, bg); text(c, `Day ${day}`, 540, 416, 270, 700, ink);
    ['08', '09', '10'].forEach((d, i) => { const now = i === day - 1; rr(c, 171 + i * 252, 484, 234, 216, 58, now ? on[0] : off[0]); text(c, d, 288 + i * 252, 652, 168, 700, now ? on[1] : off[1], 190); });
    text(c, line, 540, 800, 84, 400, ink, 780); logo(c, bg === Y ? 'color' : 'yellow', 842);
  };
  const DAYS = {
    10: ['The light ahead', (c) => {
      const tone = ['#003F23', '#00552E', G, G4, G3, G2, G1, Y];
      field(c, '#00301B');
      tone.forEach((t, i) => { const r = 530 - i * 40; c.beginPath(); c.moveTo(540 - r, 700); c.arc(540, 60 + r + i * 12, r, Math.PI, 0); c.lineTo(540 + r, 700); c.closePath(); fill(c, t); });
      field(c, Y, 700); text(c, '10', 540, 684, 330, 700, G, 420); togo(c, 806, G); logo(c, 'color', 846);
    }],
    9: ['Nine lit', (c) => {
      field(c, DEEP); ring(c, 540, 540, 442, 158, (i) => (i < 9 ? Y : '#0B5230'));
      text(c, '9', 540, 560, 440, 700, W); togo(c, 664, Y, 96); logo(c, 'yellow', 708, 300);
    }],
    8: ['On the road', (c) => {
      field(c, G); ring(c, 880, 240, 330, 110, () => '#0A7040');
      const eight = () => { c.beginPath(); c.arc(540, 288, 104, 0, 7); c.moveTo(672, 524); c.arc(540, 524, 132, 0, 7); };
      c.lineWidth = 84; c.strokeStyle = Y; eight(); c.stroke(); c.lineWidth = 7; c.strokeStyle = G; c.setLineDash([26, 24]); eight(); c.stroke(); c.setLineDash([]);
      togo(c, 794, W); logo(c, 'yellow', 842);
    }],
    7: ['One week', (c) => {
      field(c, G1); text(c, 'One', 540, 330, 210, 400, G); text(c, 'week', 540, 530, 290, 700, G);
      for (let i = 0; i < 7; i++) n(c, 540 + (i - 3) * 108, 634, 84, 180, [G, G4, G3, G2, G3, G4, G][i]);
      text(c, 'to go', 540, 796, 100, 400, G); logo(c, 'green', 842);
    }],
    6: ['Bring your friends', (c) => {
      field(c, Y); text(c, '6 days', 540, 400, 262, 700, G); field(c, G, 700);
      [G4, G2, G, G3, G, G4].forEach((t, i) => { const x = 540 + (i - 2.5) * 142; disc(c, x, 508, 36, t); n(c, x, 634, 112, 180, t); });
      text(c, 'Bring your friends', 540, 800, 92, 700, W, 780); logo(c, 'yellow', 846);
    }],
    5: ['Break the pattern', (c) => {
      field(c, G);
      for (let r = 0; r < 6; r++) for (let q = 0; q < 9; q++) {
        const x = 60 + q * 120, y = 76 + r * 118, d = Math.hypot(x - 540, y - 400), near = Math.max(0, 1 - (d - 220) / 330);
        n(c, x, y, 82, 170 * near * (x < 540 ? 1 : -1), near > 0.62 ? G2 : near > 0.25 ? G3 : FADE);
      }
      disc(c, 540, 400, 236, Y); text(c, '5', 540, 520, 350, 700, G); field(c, G, 716); togo(c, 806, W); logo(c, 'yellow', 846);
    }],
    4: ['Four doorways', (c) => {
      field(c, DEEP); c.lineWidth = 56;
      [Y, G2, G3, G4].forEach((t, i) => { const r = 312 - i * 78; c.strokeStyle = t; c.beginPath(); c.moveTo(540 - r, 590); c.lineTo(540 - r, 460); c.arc(540, 460, r, Math.PI, 0); c.lineTo(540 + r, 590); c.stroke(); });
      text(c, 'Four days', 540, 734, 154, 700, W, 800); text(c, 'to go', 540, 822, 84, 400, Y); logo(c, 'yellow', 856, 340);
    }],
    3: ['Three and three', (c) => {
      field(c, Y); ring(c, 540, 540, 640, 200, () => '#F7D000');
      text(c, '3 days to go', 540, 336, 132, 700, G, 800);
      ['08', '09', '10'].forEach((d, i) => { rr(c, 111 + i * 290, 402, 278, 256, 70, G); text(c, d, 250 + i * 290, 600, 200, 700, Y, 226); });
      text(c, '3 days together', 540, 780, 104, 400, G, 780); logo(c, 'color', 838);
    }],
    2: ['Pass ready', (c) => {
      field(c, G); c.lineWidth = 58; c.strokeStyle = G3;
      c.beginPath(); c.moveTo(330, -20); c.lineTo(520, 214); c.moveTo(750, -20); c.lineTo(560, 214); c.stroke();
      rr(c, 500, 178, 80, 84, 22, G2); rr(c, 336, 240, 408, 454, 66, Y); rr(c, 480, 272, 120, 26, 13, G);
      text(c, '2', 540, 562, 330, 700, G); text(c, 'days to go', 540, 646, 66, 700, G, 340);
      text(c, 'Get your pass ready', 540, 796, 88, 700, W, 780); logo(c, 'yellow', 842);
    }],
    1: ['Tomorrow', (c) => {
      field(c, Y); c.drawImage(A.mark, 130, 210, 820, 820); field(c, G, 620);
      text(c, 'Tomorrow', 540, 784, 178, 700, W, 800); logo(c, 'yellow', 842);
    }],
    0: ['Day 1', event(1, 'We are here', G, W, [Y, G], [FADE, G2])],
    '-1': ['Day 2', event(2, 'Right in the middle', Y, G, [G, Y], ['#F0CB00', '#9A8A00'])],
    '-2': ['Day 3', event(3, 'Make it count', DEEP, W, [Y, G], ['#0B5230', G2])],
  };
  const after = ['I was there', (c) => {
    field(c, Y); c.drawImage(A.mark, 14, 14, 1052, 1052); disc(c, 540, 540, 354, Y);
    text(c, 'I was there', 540, 470, 112, 700, G, 600); logo(c, 'color', 540, 520);
  }];
  const design = (left) => (left < -2 ? after : DAYS[left] || [`${left} days`, count(left)]);
  function render(left) { const c = canvas(1080, 1080); design(left)[1](c.getContext('2d')); return c; }

  // ------------------------------------------------ the page
  const cv = $('#todayDP'), next = $('#nextDP');
  let shown = null, pic = null;
  async function show() {
    const left = daysLeft();
    if (left === shown) return;
    try { await ready(); } catch (_) { return; }            // offline before the first visit: tried again when the page comes back
    if (left === shown) return;
    pic = render(left); shown = left;
    const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(pic, 0, 0, cv.width, cv.height);
    cv.setAttribute('aria-label', `Today’s Profcon profile picture: ${design(left)[0]}`);
    const more = left > -2;
    $('#todayNext').hidden = !more;
    if (more) { const y = next.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(render(left - 1), 0, 0, next.width, next.height); }
    if (left < -2) { $('#today-h').innerHTML = '<span>I was</span> there.'; $('#todayLine').textContent = 'The last DP of the 30th Profcon. Keep it as long as you like.'; }
    box.classList.add('on'); invite(left);
  }
  const file = () => new Promise((ok) => pic.toBlob((b) => ok(new File([b], `profcon-dp-${design(shown)[0].toLowerCase().replace(/ /g, '-')}.jpg`, { type: 'image/jpeg' })), 'image/jpeg', .94));
  function say(m) { let e = $('.say'); if (!e) { e = document.createElement('p'); e.className = 'say'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = m; requestAnimationFrame(() => e.classList.add('on')); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 3200); }
  function keep(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('Saved. Now set it as your DP.'); }
  $('#todaySave').onclick = async () => { if (pic) keep(await file()); };
  $('#todayShare').onclick = async () => {
    if (!pic) return;
    const { how, ok, file: f } = await Caption.share(file(), Caption.dp('today'), undefined, () => say('Caption copied. If it is missing, paste it.'));
    if (how === 'none') { keep(f); if (ok) say('Saved. The caption is copied.'); }
  };

  // ------------------------------------------------ invite a friend: WhatsApp opens with the message written, they pick who gets it
  function invite(left) {
    const site = local ? PUBLIC : `${location.origin}/`, pass = 'https://profcon.msmkerala.in/register';
    const words = left > 0 ? `Come to the 30th Profcon with me.\n8–10 January 2027, Mankada, Malappuram.\n\nMake your own Profcon DP: ${site}\nGet your pass: ${pass}`
      : left > -3 ? `The 30th Profcon is on now in Mankada, Malappuram.\n\nMake your own Profcon DP: ${site}`
        : `Find yourself in the 30th Profcon photos: ${site}studio.html#/findme`;
    document.querySelectorAll('[data-invite]').forEach((a) => { a.href = `https://wa.me/?text=${encodeURIComponent(words)}`; });
  }
  invite(daysLeft()); show();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) show(); });   // a page left open overnight
  setInterval(show, 60000);
  window.Today = { render, design, ready };
})();
