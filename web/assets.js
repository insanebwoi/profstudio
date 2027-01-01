/* Asset library: 11 posters, 12 ready-made DPs (no photo), 5 profile pictures and 10 reel frames in the 30th Profcon poster style.
   The rules come from the Profcon design system: two fields (green and yellow) that meet in a
   diagonal, straight or wave fold, the theme sticker tilted on the fold, the three day boxes,
   one faint texture made of the logo's shapes, and always the real logo file.

   Each design is an overlay with a transparent window. The same overlay makes the preview, the
   saved picture, the video and the PNG for other editing apps. Photos and videos never leave
   the device: everything is drawn in the browser. */
(() => {
  const GREEN = '#006838', YELLOW = '#FFDD00', INK = '#1b1b1b', WHITE = '#fff', PALE = '#F3E88A';
  // the rounded Profcon font for display words and numbers; anything it lacks (4 in bold, dashes) comes from Cooper Hewitt
  const SANS = '"CH", "Noto Sans Malayalam", "Malayalam Sangam MN", system-ui, sans-serif', FONT = `"ARG", ${SANS}`;
  // the edition these designs are for
  const EVENT = { start: Date.UTC(2027, 0, 8), days: ['08', '09', '10'], month: '2027 JANUARY', place: 'MALAPPURAM', url: 'profcon.msmkerala.in/register', studio: 'msmprofstudio.vercel.app' };
  const MAX_VIDEO = 90;                                  // seconds

  // ------------------------------------------------------------ drawing kit
  const A = {};                                          // images, once loaded
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tint(img, w, h, color) {
    const c = canvas(w, h), x = c.getContext('2d');
    x.drawImage(img, 0, 0, w, h);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, w, h);
    return c;
  }
  let kit = null;
  const loadKit = () => (kit ||= (async () => {
    const [color, white, mark, mono, qr, duo, dps] = await Promise.all(['img/profcon-30.png', 'img/profcon-30-white.png', 'img/mark.svg', 'img/mark-mono.svg',
      'img/qr-register.svg', 'img/renai-msm-white.svg', 'img/dp-switch.webp'].map(Media.loadImg));
    await Promise.all([...[300, 400, 500, 600, 700, 800].map((w) => `${w} 40px CH`), '400 40px ARG', '700 40px ARG'].map((f) => document.fonts.load(f).catch(() => {})));
    Object.assign(A, { color, white, mark, qr, dps, duoW: duo, duoG: tint(duo, 986, 400, GREEN), yellow: tint(white, 823, 246, YELLOW), monoW: tint(mono, 1400, 1400, WHITE), monoG: tint(mono, 1400, 1400, GREEN) });
  })().catch((e) => { kit = null; throw e; }));

  /** A closed polygon with its own radius on every corner. */
  function poly(ctx, pts, radii) {
    const n = pts.length, r = (i) => (Array.isArray(radii) ? radii[i] : radii);
    const mid = [(pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2];
    ctx.beginPath(); ctx.moveTo(...mid);
    for (let i = 0; i < n; i++) { const b = pts[(i + 1) % n]; ctx.arcTo(...pts[i], ...(i === n - 1 ? mid : b), r(i)); }
    ctx.closePath();
  }
  const rect = (ctx, x, y, w, h, r) => poly(ctx, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r);
  const circle = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); };
  const fill = (ctx, color) => { ctx.fillStyle = color; ctx.fill(); };
  /** Cuts the photo window (the current path) out of the overlay. */
  function punch(ctx) {
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fill(); ctx.restore();
  }
  function text(ctx, s, x, y, size, weight, color, { align = 'left', track = 0, max = 0, font = FONT } = {}) {
    ctx.save();
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = align; ctx.fillStyle = color;
    let z = size;
    for (;;) {
      ctx.font = `${weight} ${z}px ${font}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = `${track * z}px`;
      if (!max || z < 14 || ctx.measureText(s).width <= max) break;
      z -= 2;
    }
    ctx.fillText(s, x, y);
    const w = ctx.measureText(s).width;
    ctx.restore();
    return w;
  }
  /** A line in two weights: [['To the ', 400], ['Right Goal', 700]] */
  function pair(ctx, parts, x, y, size, color, font = FONT) {
    for (const [s, weight] of parts) x += text(ctx, s, x, y, size, weight, color, { font });
    return x;
  }
  /** Up to `lines` lines that fit in maxW, as large as possible. Returns the last baseline. */
  function wrap(ctx, s, x, y, maxW, size, weight, color, lines = 2) {
    let z = size, out;
    for (; ; z -= 3) {
      ctx.font = `${weight} ${z}px ${FONT}`; out = [''];
      for (const word of s.split(/\s+/)) {
        const cur = out[out.length - 1], next = cur ? `${cur} ${word}` : word;
        if (cur && ctx.measureText(next).width > maxW) out.push(word); else out[out.length - 1] = next;
      }
      if (z < 24 || (out.length <= lines && out.every((l) => ctx.measureText(l).width <= maxW))) break;
    }
    out.slice(0, lines).forEach((l, i) => text(ctx, l, x, y + i * z * 1.02, z, weight, color));
    return y + (Math.min(out.length, lines) - 1) * z * 1.02;
  }
  const lockup = (ctx, kind, x, y, w) => ctx.drawImage(A[kind], x, y, w, w * 246 / 823);
  // the lockup without its ring, for designs where the ring itself is the frame
  const wordmark = (ctx, kind, x, y, w) => ctx.drawImage(A[kind], 276, 0, 547, 246, x, y, w, w * 246 / 547);
  function texture(ctx, kind, cx, cy, size, alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(A[kind], cx - size / 2, cy - size / 2, size, size); ctx.restore();
  }
  function rings(ctx, cx, cy, step, n) {
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.035)';
    for (let i = n; i > 0; i--) { circle(ctx, cx, cy, step * i); ctx.fill(); }
    ctx.restore();
  }
  /** Date module: "2027 JANUARY", the three day boxes, "MALAPPURAM". x is the left edge, h the box height. */
  const datesW = (h) => h * 3.52;
  function dates(ctx, x, y, h, field, block) {                 // block: the month as wide as the boxes, for centred designs
    const w = datesW(h), bw = h * 1.14, gap = h * 0.05, on = field === 'yellow';
    const box = on ? GREEN : YELLOW, num = on ? WHITE : GREEN, txt = on ? INK : WHITE;
    if (block) {
      ctx.font = `700 100px ${FONT}`; const m = 100 * w / ctx.measureText(EVENT.month).width;
      text(ctx, EVENT.month, x + w / 2, y + h * 0.34, m, 700, txt, { align: 'center' });
    } else text(ctx, EVENT.month, x + w, y + h * 0.34, h * 0.37, 700, txt, { align: 'right', track: 0.06 });
    const by = y + h * 0.5;
    EVENT.days.forEach((d, i) => {
      const bx = x + i * (bw + gap);
      rect(ctx, bx, by, bw, h, h * 0.28); fill(ctx, box);
      text(ctx, d, bx + bw / 2, by + h * 0.79, h * 0.82, 800, num, { align: 'center', max: bw * 0.86 });
    });
    ctx.font = `800 100px ${FONT}`;
    const z = 100 * w / ctx.measureText(EVENT.place).width;
    text(ctx, EVENT.place, x + w / 2, by + h * 1.17 + z * 0.72, z, 800, txt, { align: 'center' });
  }
  /** The theme line on a tilted yellow card with a green edge. */
  function sticker(ctx, cx, cy, w, deg = -5) {
    const h = w * 0.76, k = w / 330;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(deg * Math.PI / 180);
    const rad = [44 * k, 44 * k, 44 * k, 10 * k];
    rect(ctx, -w / 2 - 12 * k, -h / 2 - 11 * k, w, h, rad); fill(ctx, GREEN);
    rect(ctx, -w / 2, -h / 2, w, h, rad); fill(ctx, YELLOW);
    const x = -w / 2 + 30 * k;
    [['BEYOND THE', 300, 45], ['ALGORITHM', 700, 52], ['GUIDED BY', 300, 45], ['REVELATION', 700, 52]]
      .forEach(([s, wt, z], i) => text(ctx, s, x, -h / 2 + (62 + i * 54) * k, z * k, wt, INK, { max: w - 50 * k, font: SANS }));
    ctx.restore();
  }
  function pill(ctx, s, cx, cy, h, bg, fg, weight = 800) {
    ctx.font = `${weight} ${h * 0.54}px ${FONT}`;
    const w = ctx.measureText(s).width + h * 1.05;
    rect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2 - 0.5); fill(ctx, bg);
    text(ctx, s, cx, cy + h * 0.195, h * 0.54, weight, fg, { align: 'center' });
  }
  /** Renai TV and MSM Keralam, top right on every reel frame: white on green or video, green on yellow. */
  const partners = (ctx, field, y = 200, right = 984, w = 220) => ctx.drawImage(A[field === 'yellow' ? 'duoG' : 'duoW'], right - w, y + 12, w, w * 1000 / 2465);
  /** Liquid glass: a see-through pane with a lit top rim. The blur behind it is added in compose(). */
  function glass(ctx, x, y, w, h, r) {
    ctx.save();
    ctx.shadowColor = 'rgba(20,60,40,.28)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
    rect(ctx, x, y, w, h, r); fill(ctx, 'rgba(255,255,255,.62)');
    ctx.restore();
    const g = ctx.createLinearGradient(x, y, x + w * 0.35, y + h);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,.12)');
    rect(ctx, x, y, w, h, r); fill(ctx, g);
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.stroke();
  }
  /** Pale green ground with the two soft glows glass needs behind it. */
  function backdrop(ctx, W, H) {
    ctx.fillStyle = '#eef3ef'; ctx.fillRect(0, 0, W, H);
    for (const [x, y, r, c] of [[W * 0.3, 0, H * 0.5, '141,198,63'], [W, H, H * 0.5, '57,181,74']]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${c},.5)`); g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }
  function shade(ctx, y0, y1, a0, a1) {                   // dark green over the photo so white text reads
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, `rgba(2,44,26,${a0})`); g.addColorStop(1, `rgba(2,44,26,${a1})`);
    ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), 1080, Math.abs(y1 - y0));
  }
  /** Day of the event for the countdown, on the India clock. */
  function countdown(now = Date.now()) {
    const today = Math.floor((now + 5.5 * 3600e3) / 864e5), first = EVENT.start / 864e5, n = first - today;
    if (n > 0) return [String(n), n === 1 ? 'Day to Go' : 'Days to Go'];
    if (n > -EVENT.days.length) return [EVENT.days[-n], `Day ${1 - n}`];
    return ['30', 'th Profcon'];
  }

  // ------------------------------------------------------------ the designs
  // win = where the photo or video sits [x, y, w, h]; draw(ctx, fields) paints the overlay around it.
  // Profile pictures stay readable inside a circle crop. Reel frames keep words and logos between
  // y 200 and 1600, clear of Instagram's own buttons and caption.
  // Posters (4:5): the team's own frame, header and footer module, with one idea in the middle.
  const U = new Path2D('M-18.6,-19.6V1A18.6,18.6 0 0 0 18.6,1V-19.6H7.15V1A7.15,7.15 0 0 1 -7.15,1V-19.6Z');   // the shape the logo is made of
  function shape(c, x, y, w, turn, color) {               // turn 0 = U, 180 = doorway
    c.save(); c.translate(x, y); c.rotate(turn * Math.PI / 180); c.scale(w / 37.2, w / 37.2); c.fillStyle = color; c.fill(U); c.restore();
  }
  function mix(stops, t) {
    const f = Math.min(0.9999, Math.max(0, t)) * (stops.length - 1), i = Math.floor(f), k = f - i;
    return `rgb(${stops[i].map((v, j) => Math.round(v + (stops[i + 1][j] - v) * k)).join(',')})`;
  }
  const FB = new Path2D('M13.5 22v-8.2h2.8l.5-3.3h-3.3V8.4c0-.9.5-1.8 1.9-1.8h1.5V3.8s-1.3-.2-2.6-.2c-2.7 0-4.4 1.6-4.4 4.6v2.3H7v3.3h2.9V22z');
  function follow(c, x, cy, words, disc, glyph) {          // "Follow us on", then Instagram, Facebook and YouTube, in one line
    const k = 0.48, w = text(c, 'Follow us on', x, cy + 9, 26, 400, words);   // letters as tall as KERALAM in the logo
    c.save(); c.translate(x + w + 12, cy); c.scale(k, k); cy = 0;
    const [ig, fb, yt] = [28, 94, 160];
    for (const cx of [ig, fb, yt]) { circle(c, cx, cy, 28); fill(c, disc); }
    c.save(); c.lineWidth = 3.2; c.strokeStyle = glyph;
    rect(c, ig - 14, cy - 14, 28, 28, 8.5); c.stroke(); circle(c, ig, cy, 6.6); c.stroke(); c.restore();
    circle(c, ig + 8, cy - 8, 2.1); fill(c, glyph);
    c.save(); c.translate(fb - 18, cy - 19.2); c.scale(1.5, 1.5); c.fillStyle = glyph; c.fill(FB); c.restore();
    rect(c, yt - 17, cy - 12, 34, 24, 7.5); fill(c, glyph);
    c.beginPath(); c.moveTo(yt - 4, cy - 6.5); c.lineTo(yt + 7, cy); c.lineTo(yt - 4, cy + 6.5); c.closePath(); fill(c, disc);
    c.restore();
  }
  function header(c, field) {
    const on = field === 'yellow';
    follow(c, 108, 151, on ? GREEN : WHITE, on ? GREEN : YELLOW, on ? YELLOW : GREEN);
    partners(c, field, 98.5, 972, 200);   // centred on the follow row, flush with the dates and QR
  }
  function footer(c, field, url = EVENT.url) {
    const on = field === 'yellow', main = on ? GREEN : YELLOW, body = on ? INK : WHITE;
    lockup(c, on ? 'color' : 'yellow', 108, 1006, 440);
    dates(c, 972 - datesW(76), 996, 76, field);
    rect(c, 108, 1190, 446, 54, 14); fill(c, main);
    text(c, url, 331, 1227, 29, 400, on ? YELLOW : GREEN, { align: 'center', max: 410 });
    text(c, 'MSM Keralam State Committee', 108, 1276, 22, 700, body, { font: SANS });
    text(c, 'Mujahid Centre, 5th Floor CD Tower, Calicut-4', 108, 1302, 19, 400, body, { font: SANS });
    text(c, 'SCAN TO', 792, 1226, 27, 400, body, { align: 'right' });
    text(c, 'REGISTER', 792, 1258, 27, 700, on ? body : YELLOW, { align: 'right' });
    c.beginPath(); c.moveTo(804, 1218); c.lineTo(824, 1232); c.lineTo(804, 1246); c.closePath(); fill(c, on ? body : YELLOW);
    c.drawImage(A.qr, 836, 1176, 136, 136);
  }
  function address(c, y, color, x = 96, align = 'left') {     // who is behind it, at the bottom of every reel frame
    text(c, 'MSM Keralam State Committee', x, y, 28, 700, color, { align, font: SANS });
    text(c, 'Mujahid Centre, 5th Floor CD Tower, Calicut-4', x, y + 31, 24, 400, color, { align, font: SANS });
  }
  function person(c, x, y, h, color) {                     // someone seen from behind; y is the ground
    const k = h / 100;
    c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = color;
    circle(c, 0, -90, 9.5); c.fill();
    poly(c, [[-17, -78], [17, -78], [14, -30], [-14, -30]], [11, 11, 3, 3]); c.fill();
    poly(c, [[-13, -36], [-0.8, -36], [-3, 0], [-11, 0]], 2); c.fill();
    poly(c, [[0.8, -36], [13, -36], [11, 0], [3, 0]], 2); c.fill();
    c.restore();
  }
  const POSTER = [
    { id: 'poster-dp', name: 'Change your DP',
      draw(c) {
        // Gen M's field on the left, Profcon's on the right
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1350);
        c.beginPath(); c.moveTo(0, 0); c.lineTo(600, 0); c.lineTo(400, 960); c.lineTo(0, 960); c.closePath(); fill(c, '#5A63AD');
        text(c, 'Gen M,', 108, 296, 78, 400, WHITE);
        text(c, 'change your DP.', 108, 384, 88, 700, WHITE);
        // img/dp-switch.webp: a Gen M DP and a Profcon one, side by side. The daily DPs stay a surprise
        const dp = (sx, cx, r, edge, w) => { circle(c, cx, 690, r + w); fill(c, edge); c.save(); circle(c, cx, 690, r); c.clip(); c.drawImage(A.dps, sx, 0, 640, 640, cx - r, 690 - r, r * 2, r * 2); c.restore(); };
        dp(0, 244, 130, '#E6EDA9', 6);
        dp(640, 755, 205, YELLOW, 12);
        c.lineWidth = 24; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = YELLOW;
        c.beginPath(); c.moveTo(414, 690); c.lineTo(504, 690); c.moveTo(464, 650); c.lineTo(504, 690); c.lineTo(464, 730); c.stroke();
        c.fillStyle = YELLOW; c.fillRect(0, 960, 1080, 390);
        header(c, 'green'); footer(c, 'yellow', EVENT.studio);
        text(c, 'A new one every day for 10 days.', 108, 446, 36, 400, WHITE);
      } },
    { id: 'poster-next-year', name: 'Next year',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1350);
        text(c, 'You said “next year”.', 108, 300, 78, 400, GREEN, { max: 864 });
        text(c, 'It’s next year.', 108, 390, 96, 700, GREEN);
        // a split-flap year; the last number has just turned
        const top = 446, w = 204, h = 380, mid = top + h / 2;
        ['2', '0', '2', '7'].forEach((d, i) => { const x = 108 + i * 220; rect(c, x, top, w, h, 40); fill(c, i === 3 ? '#009444' : GREEN); text(c, d, x + w / 2, top + 297, 300, 700, i === 3 ? YELLOW : WHITE, { align: 'center', max: 186 }); });
        for (let i = 0; i < 4; i++) { const l = 108 + i * 220; c.fillStyle = YELLOW; c.fillRect(l - 8, mid - 3, w + 16, 6); for (const p of [l - 2, l + w - 12]) { rect(c, p, mid - 26, 14, 52, 7); fill(c, '#00371B'); } }
        text(c, 'See you on 8, 9, 10 January.', 108, 900, 48, 400, GREEN, { max: 864 });
        c.fillStyle = GREEN; c.fillRect(0, 960, 1080, 390);
        header(c, 'yellow'); footer(c, 'green');
      } },
    { id: 'poster-call', name: 'Incoming call',
      draw(c) {
        c.fillStyle = '#00371B'; c.fillRect(0, 0, 1080, 1350);
        // the caller, ringing
        c.save(); c.beginPath(); c.rect(0, 0, 1080, 960); c.clip();
        [[520, '#003c1e'], [400, '#004223'], [285, '#004d2b'], [172, '#009444']].forEach(([r, col]) => { circle(c, 540, 610, r); fill(c, col); }); c.restore();
        circle(c, 540, 610, 134); fill(c, YELLOW); c.drawImage(A.mark, 540 - 118, 610 - 118, 236, 236);
        text(c, 'The right path', 108, 300, 78, 400, WHITE);
        text(c, 'is calling.', 108, 388, 92, 700, YELLOW);
        // slide to answer
        rect(c, 108, 806, 864, 124, 61.5); fill(c, WHITE);
        circle(c, 170, 868, 50); fill(c, '#009444');
        c.save(); c.translate(170, 868); c.scale(2.35, 2.35); c.translate(-12, -12);
        c.fillStyle = WHITE; c.fill(new Path2D('M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02z')); c.restore();
        text(c, 'slide to answer', 540, 886, 52, 400, GREEN, { align: 'center' });
        c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round';
        ['#D7DF23', '#8DC63F', '#009444'].forEach((col, i) => { const x = 846 + i * 32; c.strokeStyle = col; c.beginPath(); c.moveTo(x, 846); c.lineTo(x + 20, 868); c.lineTo(x, 890); c.stroke(); });
        c.fillStyle = YELLOW; c.fillRect(0, 960, 1080, 390);
        header(c, 'green'); footer(c, 'yellow');
      } },
    { id: 'poster-seat', name: 'Your seat',
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1350);
        text(c, 'This seat is taken.', 108, 300, 78, 400, WHITE, { max: 864 });
        text(c, 'By you.', 108, 392, 100, 700, YELLOW);
        // the hall from the back row
        c.save(); c.beginPath(); c.rect(0, 0, 1080, 960); c.clip();
        const seat = (x, y, w, back, edge) => { rect(c, x - w / 2, y, w, 420, w * 0.27); fill(c, edge); rect(c, x - w / 2 + w * 0.05, y + w * 0.07, w * 0.9, 420, w * 0.23); fill(c, back); };
        [[116, 446, '#00592f', '#007a42'], [150, 520, '#00733c', '#00984f'], [196, 620, '#00904a', '#2fb457']].forEach(([w, y, back, edge], r) => {
          const step = w * 1.08; for (let i = -6; i <= 6; i++) seat(540 + (i + (r % 2 ? 0.5 : 0)) * step, y, w, back, edge);
        });
        for (let i = -3; i <= 3; i++) if (i) seat(540 + i * 286, 748, 264, '#39B54A', '#8DC63F');
        seat(540, 728, 264, YELLOW, '#fff3a0');
        c.drawImage(A.mark, 540 - 76, 768, 152, 152);
        c.restore();
        c.fillStyle = YELLOW; c.fillRect(0, 960, 1080, 390);
        header(c, 'green'); footer(c, 'yellow');
      } },
    { id: 'poster-cassette', name: 'Since 1995',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1350);
        text(c, 'Everything changed.', 108, 300, 78, 400, GREEN, { max: 864 });
        text(c, 'The right path didn’t.', 108, 386, 84, 700, GREEN, { max: 864 });
        // a tape from the year of the first Profcon; its reels are the logo
        rect(c, 108, 436, 864, 480, 48); fill(c, GREEN);
        for (const [x, y] of [[138, 466], [942, 466], [138, 886], [942, 886]]) { circle(c, x, y, 9); fill(c, '#00371B'); }
        rect(c, 168, 474, 744, 318, 30); fill(c, WHITE);
        text(c, 'First Profcon', 208, 541, 50, 400, GREEN); text(c, '1995', 872, 543, 62, 700, GREEN, { align: 'right' });
        ['#8DC63F', '#39B54A', '#009444'].forEach((col, i) => { c.fillStyle = col; c.fillRect(168, 566 + i * 14, 744, 14); });
        rect(c, 258, 626, 564, 146, 73); fill(c, '#00371B');
        rect(c, 440, 650, 200, 98, 14); fill(c, '#D7DF23');
        for (const x of [345, 735]) { circle(c, x, 699, 64); fill(c, YELLOW); c.drawImage(A.mark, x - 58, 641, 116, 116); }
        c.beginPath(); c.moveTo(266, 916); c.lineTo(296, 820); c.lineTo(784, 820); c.lineTo(814, 916); c.closePath(); fill(c, '#009444');
        for (const [x, r] of [[352, 13], [446, 9], [634, 9], [728, 13]]) { circle(c, x, 874, r); fill(c, YELLOW); }
        c.fillStyle = GREEN; c.fillRect(0, 960, 1080, 390);
        header(c, 'yellow'); footer(c, 'green');
      } },
    { id: 'poster-reroute', name: 'Rerouting',
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1350);
        text(c, 'Feeling lost?', 108, 300, 78, 400, WHITE);
        text(c, 'Rerouting...', 108, 388, 92, 700, YELLOW);
        // a map app: the way you were going, and the way there
        c.save(); rect(c, 84, 436, 912, 474, 56); fill(c, '#dcebd9'); c.clip();
        c.lineCap = 'round'; c.lineJoin = 'round';
        const line = (pts, w, col, r = 46) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(...pts[0]); for (let i = 1; i < pts.length - 1; i++) c.arcTo(...pts[i], ...pts[i + 1], r); c.lineTo(...pts[pts.length - 1]); c.stroke(); };
        rect(c, 560, 700, 210, 130, 30); fill(c, '#b9dba6'); rect(c, 110, 610, 120, 100, 26); fill(c, '#b9dba6');
        [[[60, 740], [1020, 740]], [[60, 590], [1020, 590]], [[290, 420], [290, 930]], [[520, 420], [520, 930]], [[800, 420], [800, 930]], [[60, 880], [420, 660], [1020, 480]]].forEach((p) => line(p, 26, WHITE, 60));
        c.save(); c.setLineDash([2, 26]); line([[290, 850], [290, 740], [160, 740], [160, 590], [60, 590]], 13, '#8b988e', 40); c.restore();
        line([[290, 850], [520, 850], [520, 740], [800, 740], [800, 640]], 30, '#00371B'); line([[290, 850], [520, 850], [520, 740], [800, 740], [800, 640]], 20, '#009444');
        c.restore();
        circle(c, 290, 850, 32); fill(c, WHITE); circle(c, 290, 850, 21); fill(c, '#39B54A');
        // the pin
        c.save(); c.shadowColor = 'rgba(0,40,20,.35)'; c.shadowBlur = 24; c.shadowOffsetY = 10;
        c.beginPath(); c.arc(800, 552, 92, Math.PI * 0.8, Math.PI * 0.2); c.lineTo(800, 716); c.closePath(); fill(c, GREEN); c.restore();
        circle(c, 800, 552, 78); fill(c, YELLOW); c.drawImage(A.mark, 730, 482, 140, 140);
        // the next instruction
        rect(c, 116, 468, 470, 118, 34); fill(c, YELLOW);
        c.lineWidth = 14; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = GREEN;
        c.beginPath(); c.moveTo(160, 556); c.lineTo(160, 536); c.arcTo(160, 512, 184, 512, 24); c.lineTo(216, 512); c.moveTo(196, 490); c.lineTo(218, 512); c.lineTo(196, 534); c.stroke();
        text(c, 'Take the', 250, 514, 34, 400, GREEN); text(c, 'right path', 249, 562, 54, 700, GREEN, { max: 310 });
        c.fillStyle = YELLOW; c.fillRect(0, 960, 1080, 390);
        header(c, 'green'); footer(c, 'yellow');
      } },
    { id: 'poster-settings', name: 'Change your settings',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1350);
        text(c, 'Change your', 108, 300, 78, 400, GREEN);
        text(c, 'settings.', 108, 384, 88, 700, GREEN);
        // two switches: the algorithm off, revelation on
        const row = (y, bg, small, big, on) => {
          rect(c, 84, y, 912, 220, 62); fill(c, bg);
          text(c, small, 136, y + 86, 44, 400, on ? GREEN : '#6d7a3a');
          text(c, big, 134, y + 164, 82, on ? 700 : 400, on ? GREEN : '#6d7a3a', { max: 500 });
          rect(c, 668, y + 38, 280, 144, 71.5); fill(c, on ? GREEN : '#c4bd6a');
          circle(c, on ? 876 : 740, y + 110, 58); fill(c, on ? YELLOW : '#f7f1c4');
          if (on) c.drawImage(A.mark, 876 - 52, y + 58, 104, 104);
        };
        row(440, PALE, 'Follow the', 'Algorithm', false);
        row(684, WHITE, 'Guided by', 'Revelation', true);
        c.fillStyle = GREEN; c.fillRect(0, 960, 1080, 390);
        header(c, 'yellow'); footer(c, 'green');
      } },
    { id: 'poster-chat', name: 'Group chat',
      draw(c) {
        c.fillStyle = '#00472a'; c.fillRect(0, 0, 1080, 1350); texture(c, 'monoW', 540, 600, 1300, 0.035);
        const who = (x, y, bg, fg) => { circle(c, x, y, 40); fill(c, bg); circle(c, x, y - 15, 9.5); fill(c, fg); shape(c, x, y + 14, 27, 180, fg); };
        const said = (y, h, w, lines, bg, fg) => { rect(c, 172, y, w, h, [46, 46, 46, 10]); fill(c, WHITE); lines.forEach(([t, wt], i) => text(c, t, 212, y + 64 + i * 60, 50, wt, INK)); who(120, y + h - 40, bg, fg); };
        said(238, 158, 572, [['Where will you be on', 400], ['8, 9, 10 January?', 700]], '#8DC63F', GREEN);
        said(420, 98, 470, [['Trip? Exam prep?', 400]], '#D7DF23', '#009444');
        // your answer
        rect(c, 330, 548, 666, 214, [62, 62, 14, 62]); fill(c, YELLOW);
        text(c, 'Profcon.', 382, 692, 138, 700, GREEN, { max: 560 });
        c.lineWidth = 6; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = GREEN;
        for (const x of [898, 918]) { c.beginPath(); c.moveTo(x, 728); c.lineTo(x + 10, 738); c.lineTo(x + 30, 714); c.stroke(); }
        said(794, 98, 382, [['Wait for me.', 700]], '#39B54A', WHITE);
        c.fillStyle = YELLOW; c.fillRect(0, 960, 1080, 390);
        header(c, 'green'); footer(c, 'yellow');
      } },
    { id: 'poster-recharge', name: 'Recharge',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1350);
        text(c, 'Your phone is charged.', 108, 300, 72, 400, GREEN, { max: 864 });
        text(c, 'Are you?', 108, 396, 104, 700, GREEN);
        // one bar left, and the three days that fill the rest
        rect(c, 108, 452, 822, 356, 92); fill(c, GREEN);
        rect(c, 132, 476, 774, 308, 70); fill(c, YELLOW);
        rect(c, 944, 560, 30, 140, [8, 15, 15, 8]); fill(c, GREEN);
        rect(c, 156, 500, 168, 260, 48); fill(c, GREEN);
        EVENT.days.forEach((d, i) => {
          rect(c, 342 + i * 182, 500, 168, 260, 48); fill(c, PALE);
          c.save(); c.lineWidth = 5; c.setLineDash([15, 13]); c.lineCap = 'round'; c.strokeStyle = '#009444'; rect(c, 345 + i * 182, 503, 162, 254, 45); c.stroke(); c.restore();
          text(c, d, 426 + i * 182, 664, 104, 700, GREEN, { align: 'center' });
        });
        text(c, 'Three days to ', 108, 892, 56, 400, GREEN);
        c.font = `400 56px ${FONT}`; text(c, 'recharge.', 108 + c.measureText('Three days to ').width, 892, 56, 700, GREEN);
        c.fillStyle = GREEN; c.fillRect(0, 960, 1080, 390);
        header(c, 'yellow'); footer(c, 'green');
      } },
    { id: 'poster-weekend', name: 'Your weekend is booked',
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1350);
        text(c, 'Your weekend', 108, 300, 78, 400, WHITE);
        text(c, 'is booked.', 108, 386, 88, 700, YELLOW);
        // one tall card for each day, with a quarter arc from the quilt
        [['Friday', YELLOW, '#8DC63F', GREEN], ['Saturday', WHITE, '#D7DF23', '#009444'], ['Sunday', '#D7DF23', YELLOW, GREEN]].forEach(([day, bg, outer, inner], i) => {
          const x = 108 + i * 296, y = 440, w = 272, h = 470, ax = i === 1 ? x + w : x;
          c.save(); rect(c, x, y, w, h, 56); fill(c, bg); c.clip();
          circle(c, ax, y + h, 236); fill(c, outer); circle(c, ax, y + h, 128); fill(c, inner); c.restore();
          text(c, day, x + 36, y + 70, 44, 400, GREEN);
          text(c, EVENT.days[i], x + 30, y + 208, 164, 700, GREEN, { max: 214 });
        });
        c.fillStyle = YELLOW; c.fillRect(0, 960, 1080, 390);
        header(c, 'green'); footer(c, 'yellow');
      } },
    { id: 'poster-search', name: 'Search',
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1350); rings(c, 540, 660, 150, 7);
        c.fillStyle = YELLOW; c.fillRect(0, 960, 1080, 390);
        text(c, 'Some answers are', 108, 306, 62, 400, WHITE);
        text(c, 'beyond the algorithm.', 108, 382, 66, 700, WHITE, { max: 864 });
        c.save(); c.shadowColor = 'rgba(0,30,16,.4)'; c.shadowBlur = 50; c.shadowOffsetY = 20;
        rect(c, 84, 446, 912, 446, 56); fill(c, WHITE); c.restore();
        const glass2 = (x, y, color) => { c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = color; circle(c, x, y, 14); c.stroke(); c.beginPath(); c.moveTo(x + 11, y + 11); c.lineTo(x + 22, y + 22); c.stroke(); };
        glass2(142, 498, GREEN);
        const w = text(c, 'how to find the right path', 196, 520, 50, 700, INK, { max: 700 });
        c.fillStyle = '#009444'; c.fillRect(196 + w + 8, 476, 5, 56);
        c.fillStyle = '#e3e8e2'; c.fillRect(124, 562, 832, 3);
        [['by scrolling a little more', '#5d6a62'], ['by asking everyone online', '#7f8b83'], ['by doing what is trending', '#a3ada6']].forEach(([s, col], i) => {
          glass2(140, 606 + i * 62, col); text(c, s, 196, 624 + i * 62, 40, 400, col);
        });
        // the one answer that is not a suggestion
        c.save(); c.translate(540, 852); c.rotate(-3 * Math.PI / 180);
        rect(c, -502, -64, 980, 128, [44, 44, 44, 12]); fill(c, INK);
        rect(c, -490, -76, 980, 128, [44, 44, 44, 12]); fill(c, YELLOW);
        c.drawImage(A.mark, -462, -58, 92, 92);
        text(c, 'come to Profcon', -340, 14, 72, 700, GREEN, { max: 600 });
        c.lineWidth = 10; c.lineJoin = 'round'; c.strokeStyle = GREEN; c.beginPath(); c.moveTo(368, -12); c.lineTo(440, -12); c.moveTo(412, -40); c.lineTo(440, -12); c.lineTo(412, 16); c.stroke();
        c.restore();
        header(c, 'green'); footer(c, 'yellow');
      } },
  ];

  // Ready-made DPs have no window: one bold idea each, so they still read at chat-list size.
  /** Logo, dates and place in one row, near the bottom of a round picture. */
  function sign(c, y, field) { lockup(c, field === 'yellow' ? 'color' : 'yellow', 227, y + 8, 372); dates(c, 635, y, 62, field, true); }
  const DRAWN = [
    // five for any day: the dates and the place, but no countdown
    { id: 'ready-countmein', name: 'Count me in',
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1080); texture(c, 'monoW', 540, 420, 1500, 0.06);
        circle(c, 540, 184, 102); fill(c, YELLOW); c.drawImage(A.mark, 448, 92, 184, 184);     // a person: the logo and its n
        shape(c, 540, 454, 300, 180, YELLOW);
        text(c, 'Count me in', 540, 748, 138, 700, WHITE, { align: 'center', max: 820 });
        sign(c, 808, 'green');
      } },
    { id: 'ready-light', name: 'Towards the light',
      draw(c) {
        c.fillStyle = '#00301b'; c.fillRect(0, 0, 1080, 1080);
        const stops = [[0, 62, 35], [0, 104, 56], [0, 148, 68], [57, 181, 74], [141, 198, 63], [255, 221, 0], [255, 246, 178]];
        for (let i = 0; i < 10; i++) {
          const k = (1 - i / 10) ** 1.2, r = 58 + 470 * k, top = 680 - (170 + 520 * k);
          c.beginPath(); c.moveTo(540 - r, 680); c.lineTo(540 - r, top + r); c.arc(540, top + r, r, Math.PI, 0); c.lineTo(540 + r, 680); c.closePath(); fill(c, mix(stops, i / 9));
        }
        c.fillStyle = YELLOW; c.fillRect(0, 680, 1080, 400);
        person(c, 540, 681, 170, '#00301b');
        text(c, 'Guided by Revelation', 540, 774, 80, 700, GREEN, { align: 'center', max: 800 });
        sign(c, 810, 'yellow');
      } },
    { id: 'ready-path', name: 'Right path',
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1080);
        // the round picture is the maze, and Profcon is the way in
        const rad = (a) => a * Math.PI / 180, pt = (r, a) => [540 + r * Math.cos(rad(a)), 540 + r * Math.sin(rad(a))];
        c.lineWidth = 11; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,255,255,.42)';
        for (const [r, gaps] of [[514, [100, 320]], [444, [250, 70]], [374, [20, 150]], [304, [190, 95]]]) {
          const g = gaps.slice().sort((x, y) => x - y), half = 40 / r * 180 / Math.PI;
          g.forEach((a, i) => { c.beginPath(); c.arc(540, 540, r, rad(a + half), rad((g[i + 1] ?? g[0] + 360) - half)); c.stroke(); });
        }
        for (const [r, a] of [[444, 290], [444, 40], [374, 105], [374, 200], [304, 62], [304, 125]]) { c.beginPath(); c.moveTo(...pt(r, a)); c.lineTo(...pt(r + 70, a)); c.stroke(); }
        c.lineWidth = 34; c.strokeStyle = YELLOW; c.beginPath(); c.moveTo(...pt(580, 100));
        c.arc(540, 540, 479, rad(100), rad(250)); c.arc(540, 540, 409, rad(250), rad(380)); c.arc(540, 540, 339, rad(380), rad(190), true); c.lineTo(...pt(240, 190)); c.stroke();
        circle(c, 540, 540, 264); fill(c, YELLOW); lockup(c, 'color', 338, 386, 404); dates(c, 540 - datesW(78) / 2, 532, 78, 'yellow', true);
      } },
    { id: 'ready-pattern', name: 'Break the pattern',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1080);
        const S = 135, hx = 540, hy = 368;
        for (let r = 0; r < 6; r++) for (let q = 0; q < 9; q++) {
          const x = q * S, y = r * S - 37, d = Math.hypot(x - hx, y - hy) / S;
          if (d < 0.5) continue;
          const near = Math.max(0, 1 - (d - 1) / 2.4);
          shape(c, x, y, 92, 120 * near * near * (x < hx ? 1 : -1), mix([[240, 203, 0], [141, 198, 63], [57, 181, 74]], near));
        }
        shape(c, hx, hy, 132, 180, GREEN);
        c.fillStyle = GREEN; c.fillRect(0, 680, 1080, 400);
        text(c, 'Beyond the Algorithm', 540, 774, 80, 700, WHITE, { align: 'center', max: 810 });
        sign(c, 810, 'green');
      } },
    { id: 'ready-quilt', name: 'Quilt',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1080);
        // a ring of arches around the card, tops outwards, the way the n's stand in the logo
        const T = 262, tone = [[GREEN, '#8DC63F', YELLOW, '#D7DF23'], ['#00371B', '#39B54A', '#D7DF23', '#8DC63F'], ['#009444', '#D7DF23', GREEN, '#39B54A']];
        for (let i = 0; i < 16; i++) {
          const q = i % 4, r = i >> 2, mx = q === 1 || q === 2, my = r === 1 || r === 2; if (mx && my) continue;
          const a = Math.atan2(my ? 0 : r - 1.5, mx ? 0 : q - 1.5) + Math.PI / 2, corner = !mx && !my, set = tone[(q + r * 2) % 3];
          c.save(); c.translate(135 + q * 270, 135 + r * 270); rect(c, -T / 2, -T / 2, T, T, 46); fill(c, set[3]); c.clip(); c.rotate(a);
          if (corner) c.translate(0, 98);
          [corner ? 104 : 118, 80, 42].forEach((R, k) => { c.beginPath(); c.moveTo(-R, 300); c.lineTo(-R, 0); c.arc(0, 0, R, Math.PI, 0); c.lineTo(R, 300); c.closePath(); fill(c, set[k]); });
          c.restore();
        }
        rect(c, 196, 196, 688, 688, 92); fill(c, YELLOW); rect(c, 210, 210, 660, 660, 80); fill(c, GREEN); rect(c, 226, 226, 628, 628, 66); fill(c, WHITE);
        lockup(c, 'color', 272, 286, 536);
        rect(c, 694, 264, 118, 57, 11); fill(c, GREEN); c.drawImage(A.yellow, 729, 6, 94, 43, 710, 273, 86, 39.3);     // MSM on its own tag, cut from the logo
        dates(c, 540 - datesW(152) / 2, 484, 152, 'yellow', true);
      } },
    { id: 'ready-emblem', name: 'Emblem',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1080);
        c.drawImage(A.mark, 14, 14, 1052, 1052);
        circle(c, 540, 540, 354); fill(c, YELLOW);
        wordmark(c, 'color', 236, 400, 608);
      } },
    { id: 'ready-thirty', name: 'Thirty',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1080);
        texture(c, 'monoG', 160, 260, 900, 0.07);
        c.fillStyle = GREEN; c.fillRect(0, 690, 1080, 390);
        // the number grows out of the green field, like the countdown poster
        text(c, '30', 540, 704, 720, 800, GREEN, { align: 'center', max: 690 });
        text(c, 'th', 880, 322, 92, 700, GREEN);
        wordmark(c, 'yellow', 318, 752, 444);
      } },
    { id: 'ready-countdown', name: 'Countdown',
      draw(c) {
        const [n, label] = countdown();
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1080);
        texture(c, 'monoW', 540, 540, 1500, 0.06);
        text(c, n, 540, 606, 570, 800, YELLOW, { align: 'center', max: 700 });
        text(c, label, 540, 760, 136, 600, WHITE, { align: 'center', max: 720 });
        lockup(c, 'yellow', 350, 836, 380);
      } },
    { id: 'ready-theme', name: 'Theme',
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1080);
        texture(c, 'monoW', 900, 220, 900, 0.07);
        const wave = (y) => { c.beginPath(); c.moveTo(0, y + 60); c.bezierCurveTo(300, y - 50, 560, y + 60, 760, y + 10); c.bezierCurveTo(900, y - 25, 1000, y - 80, 1080, y - 140); c.lineTo(1080, 1080); c.lineTo(0, 1080); c.closePath(); };
        wave(762); fill(c, WHITE); wave(784); fill(c, YELLOW);
        [['Beyond the', 300, 98], ['ALGORITHM', 800, 132], ['Guided by', 300, 98], ['REVELATION', 800, 132]]
          .reduce((y, [s, w, z]) => { text(c, s, 180, y + z * 0.86, z, w, WHITE, { max: 740 }); return y + z * 1.04; }, 196);
        lockup(c, 'color', 312, 846, 456);
      } },
    { id: 'ready-dates', name: 'Save the date',
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1080);
        texture(c, 'monoG', 540, 540, 1500, 0.06);
        lockup(c, 'color', 340, 142, 400);
        text(c, 'January 2027', 540, 404, 106, 700, GREEN, { align: 'center' });
        EVENT.days.forEach((d, i) => {
          rect(c, 90 + i * 304, 458, 292, 270, 74); fill(c, GREEN);
          text(c, d, 236 + i * 304, 670, 212, 800, WHITE, { align: 'center', max: 240 });
        });
        text(c, EVENT.place, 540, 846, 106, 800, INK, { align: 'center', max: 700 });
        text(c, 'See you there', 540, 936, 64, 400, GREEN, { align: 'center' });
      } },
  ];

  /** The same row at any size: k is the scale, dh the height of the day boxes, lw the logo width. y is the top. */
  function signAt(c, y, field, { k = 1, lw = 372, dh = 62, gap = 36 } = {}) {
    const w = lw + gap + datesW(dh), x = -w / 2, high = dh * 2.08;
    c.save(); c.translate(540, y); c.scale(k, k);
    lockup(c, field === 'yellow' ? 'color' : 'yellow', x, (high - lw * 246 / 823) / 2, lw);
    dates(c, x + lw + gap, 0, dh, field, true);
    c.restore();
  }
  // every photo DP carries the logo, the dates and the place
  const DP = [
    { id: 'dp-ring', name: 'Ring', win: [170, 170, 740, 740],
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1080);
        c.drawImage(A.mark, 14, 14, 1052, 1052);
        circle(c, 540, 540, 354); fill(c, YELLOW);
        circle(c, 540, 540, 338); punch(c);
        rect(c, 176, 744, 728, 186, 66); fill(c, YELLOW); rect(c, 188, 756, 704, 162, 56); fill(c, GREEN);
        signAt(c, 774, 'green');
        pill(c, 'I’m attending', 540, 716, 70, GREEN, YELLOW);
      } },
    { id: 'dp-wave', name: 'Wave', win: [0, 0, 1080, 800],
      draw(c) {
        const wave = (dy) => { c.beginPath(); c.moveTo(0, 775 + dy); c.bezierCurveTo(300, 640 + dy, 560, 790 + dy, 760, 730 + dy); c.bezierCurveTo(900, 690 + dy, 1000, 610 + dy, 1080, 540 + dy); c.lineTo(1080, 1080); c.lineTo(0, 1080); c.closePath(); };
        wave(-22); fill(c, WHITE);
        wave(0); fill(c, YELLOW);
        c.save(); wave(0); c.clip(); texture(c, 'monoG', 900, 1000, 620, 0.06); c.restore();
        signAt(c, 796, 'yellow', { k: 1.08 });
      } },
    { id: 'dp-dates', name: 'Dates', win: [40, 40, 1000, 700],
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1080);
        texture(c, 'monoW', 540, 1010, 900, 0.07);
        c.save(); c.beginPath(); c.rect(0, 0, 1080, 742); c.clip();
        circle(c, 540, 540, 512); fill(c, YELLOW); c.restore();
        c.save(); c.beginPath(); c.rect(0, 0, 1080, 728); c.clip();
        circle(c, 540, 540, 494); punch(c); c.restore();
        signAt(c, 772, 'green', { lw: 366, dh: 84 });
      } },
    { id: 'dp-theme', name: 'Theme', win: [30, 30, 1020, 1020],
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1080);
        circle(c, 540, 540, 506); punch(c);
        c.save(); circle(c, 540, 540, 506); c.clip();
        poly(c, [[-60, 792], [1140, 670], [1140, 1160], [-60, 1160]], 0); fill(c, WHITE);
        poly(c, [[-60, 814], [1140, 692], [1140, 1160], [-60, 1160]], 0); fill(c, GREEN);
        texture(c, 'monoW', 300, 1080, 560, 0.07);
        c.restore();
        signAt(c, 814, 'green', { k: 0.94 });
        sticker(c, 790, 670, 250);
      } },
    { id: 'dp-glass', name: 'Glass', win: [36, 36, 1008, 1008],
      pane: (c) => rect(c, 190, 738, 700, 168, 75),
      draw(c) {
        backdrop(c, 1080, 1080);
        circle(c, 540, 540, 512); fill(c, WHITE);
        circle(c, 540, 540, 496); punch(c);
        glass(c, 190, 738, 700, 168, 75);
        signAt(c, 757, 'yellow', { k: 0.98 });
      } },
  ];

  const REEL = [
    { id: 'reel-ignite', name: 'Ignite', use: 'use_any', win: [60, 380, 960, 940],
      draw(c) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1920); rings(c, 560, 760, 170, 7);
        poly(c, [[0, 1262], [1080, 1168], [1080, 1920], [0, 1920]], [90, 0, 0, 0]); fill(c, WHITE);
        poly(c, [[0, 1290], [1080, 1196], [1080, 1920], [0, 1920]], [90, 0, 0, 0]); fill(c, YELLOW);
        lockup(c, 'yellow', 96, 196, 500); partners(c, 'green');
        poly(c, [[50, 372], [1024, 440], [1036, 1300], [56, 1312]], [110, 110, 120, 24]); fill(c, WHITE);
        poly(c, [[68, 394], [1012, 458], [1016, 1282], [72, 1294]], [104, 104, 110, 18]); punch(c);
        dates(c, 96, 1378, 96, 'yellow');
        sticker(c, 720, 1424, 384);
        address(c, 1640, INK);
      } },
    { id: 'reel-wave', name: 'Wave', use: 'use_any', win: [0, 0, 1080, 1330],
      draw(c) {
        shade(c, 0, 460, 0.85, 0); partners(c, 'green');
        const wave = (y) => { c.beginPath(); c.moveTo(0, y + 130); c.bezierCurveTo(330, y - 10, 560, y + 130, 780, y + 60); c.bezierCurveTo(920, y + 10, 1010, y - 60, 1080, y - 130); c.lineTo(1080, 1920); c.lineTo(0, 1920); c.closePath(); };
        wave(1154); fill(c, WHITE); wave(1184); fill(c, YELLOW);
        c.save(); wave(1184); c.clip(); texture(c, 'monoG', 960, 1660, 900, 0.06); c.restore();
        wave(1676); const g = c.createLinearGradient(0, 1700, 1080, 1700); g.addColorStop(0, GREEN); g.addColorStop(1, '#009444'); fill(c, g);
        lockup(c, 'color', 96, 1336, 500);
        dates(c, 650, 1346, 82, 'yellow');
        pair(c, [['To the ', 400], ['Right Goal', 700], [', through the ', 400], ['Right Path', 700]], 96, 1580, 40, GREEN);
        address(c, 1654, INK);
      } },
    { id: 'reel-countdown', name: 'Countdown', use: 'use_wide', win: [96, 1060, 888, 520],
      draw(c) {
        const [n, label] = countdown();
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1920);
        c.save(); c.beginPath(); c.rect(0, 0, 1080, 860); c.clip(); texture(c, 'monoG', 60, 760, 900, 0.07); c.restore();
        c.fillStyle = GREEN; c.fillRect(0, 860, 1080, 1060);
        lockup(c, 'color', 96, 196, 470); partners(c, 'yellow');
        text(c, n, 1015, 874, 660, 800, GREEN, { align: 'right', max: 980 });
        text(c, label, 984, 1000, 128, 500, PALE, { align: 'right', max: 860 });
        rect(c, 84, 1048, 912, 544, [68, 68, 68, 16]); fill(c, YELLOW);
        rect(c, 96, 1060, 888, 520, [58, 58, 58, 10]); punch(c);
        text(c, `8–10 January 2027, Malappuram`, 540, 1668, 40, 600, WHITE, { align: 'center', font: SANS });
        address(c, 1744, WHITE, 540, 'center');
      } },
    { id: 'reel-theme', name: 'Theme', use: 'use_full', win: [0, 0, 1080, 1920],
      draw(c) {
        shade(c, 0, 460, 0.85, 0); partners(c, 'green'); shade(c, 1340, 640, 0.9, 0);
        c.fillStyle = 'rgba(2,44,26,.9)'; c.fillRect(0, 1340, 1080, 580);
        c.save(); c.beginPath(); c.rect(0, 900, 1080, 1020); c.clip(); texture(c, 'monoW', 1000, 1300, 900, 0.08); c.restore();
        [['Beyond the', 300, 92], ['ALGORITHM', 800, 116], ['Guided by', 300, 92], ['REVELATION', 800, 116]]
          .reduce((y, [s, w, z]) => { text(c, s, 96, y + z * 0.86, z, w, WHITE); return y + z * 1.02; }, 930);
        lockup(c, 'yellow', 96, 1432, 480);
        dates(c, 640, 1436, 80, 'green');
        address(c, 1674, WHITE);
      } },
    { id: 'reel-ring', name: 'Ring', use: 'use_face', win: [190, 510, 700, 700],
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1920);
        c.drawImage(A.mark, 10, 330, 1060, 1060);
        circle(c, 540, 860, 357); fill(c, YELLOW);
        circle(c, 540, 860, 342); punch(c);
        partners(c, 'yellow');
        c.fillStyle = GREEN; c.fillRect(0, 1790, 1080, 130);
        wordmark(c, 'color', 96, 1440, 440);
        dates(c, 640, 1440, 88, 'yellow');
        address(c, 1694, INK);
      } },
    { id: 'reel-speaker', name: 'Speaker', use: 'use_speaker', win: [0, 0, 1080, 1920],
      fields: [['name', 'field_name', 'Speaker name', 40], ['role', 'field_role', 'Topic or designation', 60]],
      draw(c, f) {
        shade(c, 0, 460, 0.85, 0); shade(c, 1920, 1100, 0.9, 0);
        lockup(c, 'white', 96, 196, 420); partners(c, 'green');
        c.save(); c.translate(0, 1378); c.rotate(-3 * Math.PI / 180);
        rect(c, 58, -152, 850, 262, [70, 70, 70, 16]); fill(c, WHITE);
        rect(c, 74, -134, 850, 262, [66, 66, 66, 14]); fill(c, YELLOW);
        text(c, f.name, 120, f.role ? -8 : 28, 92, 800, GREEN, { max: 750 });
        text(c, f.role, 122, 70, 48, 400, INK, { max: 750, font: SANS });
        c.restore();
        address(c, 1640, WHITE);
      } },
    { id: 'reel-glass', name: 'Glass', use: 'use_any', win: [48, 190, 984, 1290],
      pane: (c) => rect(c, 120, 1376, 840, 188, 93),
      draw(c) {
        backdrop(c, 1080, 1920);
        c.save(); c.shadowColor = 'rgba(20,60,40,.22)'; c.shadowBlur = 50; c.shadowOffsetY = 18;
        rect(c, 38, 180, 1004, 1310, 92); fill(c, WHITE); c.restore();
        rect(c, 50, 192, 980, 1286, 80); punch(c);
        c.save(); c.clip(); shade(c, 192, 520, 0.8, 0); c.restore(); partners(c, 'green', 246, 976);
        glass(c, 120, 1376, 840, 188, 93);
        circle(c, 214, 1470, 72); fill(c, WHITE);
        c.drawImage(A.mark, 154, 1410, 120, 120);
        text(c, 'Beyond the Algorithm', 314, 1460, 58, 700, GREEN, { max: 590 });
        text(c, 'Guided by Revelation', 314, 1520, 44, 400, '#26352c', { max: 590 });
        lockup(c, 'color', 320, 1616, 440);
        address(c, 1816, INK, 540, 'center');
      } },
    { id: 'reel-motto', name: 'Right path', use: 'use_any', win: [96, 560, 888, 770],
      draw(c) {
        c.fillStyle = YELLOW; c.fillRect(0, 0, 1080, 1920);
        texture(c, 'monoG', 1000, 420, 1000, 0.07);
        c.fillStyle = GREEN; c.fillRect(0, 1160, 1080, 760);
        pair(c, [['To the ', 400], ['Right Goal', 700]], 96, 356, 60, GREEN);
        pair(c, [['Through the ', 400], ['Right Path', 700]], 96, 432, 60, GREEN);
        rect(c, 78, 536, 888, 770, [90, 90, 90, 20]); fill(c, GREEN);
        rect(c, 96, 560, 888, 770, [90, 90, 90, 20]); punch(c);
        partners(c, 'yellow', 176);
        // the hand-drawn arrow, from the motto into the picture
        c.lineWidth = 7; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = INK;
        c.beginPath(); c.moveTo(640, 344); c.bezierCurveTo(760, 312, 950, 324, 935, 396);
        c.bezierCurveTo(925, 444, 850, 442, 862, 400); c.bezierCurveTo(880, 358, 968, 404, 944, 534); c.stroke();
        c.beginPath(); c.moveTo(912, 496); c.lineTo(942, 540); c.lineTo(980, 504); c.stroke();
        lockup(c, 'yellow', 96, 1420, 480);
        dates(c, 640, 1420, 86, 'green');
        address(c, 1668, WHITE);
      } },
    { id: 'reel-session', name: 'Session', use: 'use_session', win: [96, 806, 888, 580],
      fields: [['title', 'field_title', 'Session title', 60], ['info', 'field_info', 'Speaker, day and time', 60]],
      draw(c, f) {
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1920); rings(c, 420, 480, 180, 7);
        partners(c, 'green', 190); c.save(); c.translate(0, 116);
        poly(c, [[76, 190], [960, 246], [984, 652], [76, 664]], [96, 96, 96, 20]); fill(c, WHITE);
        poly(c, [[92, 212], [952, 266], [972, 652], [92, 664]], [92, 92, 92, 16]); fill(c, YELLOW);
        const y = wrap(c, f.title, 146, 374, 740, 124, 800, GREEN, 2);
        text(c, f.info, 148, Math.max(y + 82, 520), 50, 400, INK, { max: 740, font: SANS }); c.restore();
        rect(c, 96, 816, 888, 564, [20, 90, 90, 90]); punch(c);
        c.lineWidth = 8; c.strokeStyle = WHITE; rect(c, 96, 816, 888, 564, [20, 90, 90, 90]); c.stroke();
        lockup(c, 'yellow', 96, 1446, 480);
        dates(c, 640, 1446, 86, 'green');
        address(c, 1694, WHITE);
      } },
    { id: 'reel-arch', name: 'Arch', use: 'use_person', win: [170, 424, 740, 906],
      draw(c) {
        // the "n" the logo is built from, as a doorway
        const arch = (r, top) => { c.beginPath(); c.moveTo(540 - r, 1330); c.lineTo(540 - r, top + r); c.arc(540, top + r, r, Math.PI, 0); c.lineTo(540 + r, 1330); c.closePath(); };
        c.fillStyle = GREEN; c.fillRect(0, 0, 1080, 1920);
        texture(c, 'monoW', 540, 640, 1700, 0.05);
        arch(478, 324); fill(c, YELLOW); arch(424, 378); fill(c, GREEN); arch(388, 414); fill(c, WHITE);
        partners(c, 'green');
        c.fillStyle = YELLOW; c.fillRect(0, 1330, 1080, 590);
        arch(370, 432); punch(c);
        lockup(c, 'color', 96, 1408, 480);
        dates(c, 640, 1408, 86, 'yellow');
        address(c, 1656, INK);
      } },
  ];
  POSTER.forEach((x) => Object.assign(x, { kind: 'poster', ready: true, W: 1080, H: 1350 }));
  // the text that goes with a poster: its own first lines (the rest is in caption.js)
  const OPENING = {
    'poster-dp': `Gen M, change your DP.\nA new Profcon DP every day for 10 days.\nhttps://${EVENT.studio}/#today`,
    'poster-next-year': 'You said “next year”.\nIt’s next year.\n\nSend this to the friend who always says it.',
    'poster-call': 'The right path is calling.\nWill you answer?',
    'poster-seat': 'This seat is taken.\nBy you.\n\nTag the friend for the seat next to yours.',
    'poster-cassette': 'Everything changed.\nThe right path didn’t.\n\nThe first Profcon was in 1995. Ask your seniors: which was your first?',
    'poster-reroute': 'Feeling lost?\nRerouting...\n\nTo the right goal, through the right path.',
    'poster-settings': 'Follow the algorithm: off.\nGuided by Revelation: on.',
    'poster-chat': 'Where will you be on\n8, 9, 10 January?',
    'poster-recharge': 'Your phone is charged.\nAre you?',
    'poster-weekend': 'Your weekend\nis booked.',
    'poster-search': 'Some answers are\nbeyond the algorithm.',
  };
  const CAPTION = { poster: (d) => Caption.poster(OPENING[d.id]), dp: (d) => Caption.dp(d.id), wall: (d) => Caption.wall(d.id) };
  const caption = (d) => (CAPTION[d.kind] ? CAPTION[d.kind](d) : '');
  DRAWN.forEach((x) => Object.assign(x, { kind: 'dp', ready: true, W: 1080, H: 1080 }));
  DP.forEach((x) => Object.assign(x, { kind: 'dp', W: 1080, H: 1080 }));
  REEL.forEach((x) => Object.assign(x, { kind: 'reel', W: 1080, H: 1920 }));
  // 3 second endings that loop (outro.js)
  const OUTRO = window.ProfconOutros({ A, EVENT, SANS, rect, circle, fill, text, lockup, wordmark, dates, datesW, address, shape, mix, U, FB });
  // finished pictures, loaded when one is opened: two painted DPs and the phone wallpapers
  const PAINTED = [['algorithm', 'Beyond the algorithm'], ['paper-valley', 'Paper valley']]
    .map(([id, name]) => { const d = { id: `ready-${id}`, name, kind: 'dp', ready: true, W: 1080, H: 1080, src: `img/dps/${id}.jpg`, small: `img/dps/${id}-small.jpg`, draw: (c) => c.drawImage(d.pic, 0, 0, d.W, d.H) }; return d; });
  const WALL = [['sunrise', 'Mankada sunrise'], ['sunrise-light', 'Mankada sunrise, light'], ['open-door', 'The open door'], ['algorithm', 'Beyond the algorithm'], ['one-lit', 'One lit'], ['dates', '08 09 10']]
    .map(([id, name]) => { const d = { id: `wallpaper-${id}`, name, kind: 'wall', ready: true, W: 1440, H: 3120, src: `img/wallpapers/${id}.jpg`, small: `img/wallpapers/${id}-small.jpg`, draw: (c) => c.drawImage(d.pic, 0, 0, d.W, d.H) }; return d; });
  const READY = [...PAINTED, ...DRAWN];
  const ALL = [...POSTER, ...DRAWN, ...DP, ...REEL], EVERY = [...ALL, ...PAINTED, ...OUTRO, ...WALL];

  // ------------------------------------------------------------ overlay + photo or video
  // the example words show only while every box is empty, so they never end up in a saved file
  const typed = (d, f = {}) => !d.fields || d.fields.some(([k]) => (f[k] || '').trim());
  const words = (d, f = {}) => Object.fromEntries((d.fields || []).map(([k, , v]) => [k, typed(d, f) ? (f[k] || '').trim() : v]));
  function overlay(d, fields) {
    const c = canvas(d.W, d.H), ctx = c.getContext('2d');
    d.draw(ctx, words(d, fields));
    return c;
  }
  const sizeOf = (m) => [m.videoWidth || m.naturalWidth || m.width, m.videoHeight || m.naturalHeight || m.height];
  /** How far the picture can move inside the window, in canvas pixels. */
  function placed(d, m, pos) {
    const [x, y, w, h] = d.win, [mw, mh] = sizeOf(m), s = Math.max(w / mw, h / mh) * pos.zoom;
    return { x, y, w, h, dw: mw * s, dh: mh * s, dx: x - (mw * s - w) * pos.x, dy: y - (mh * s - h) * pos.y };
  }
  const small = canvas(54, 54);
  function compose(ctx, d, over, media, pos) {
    if (d.ready) { ctx.drawImage(over, 0, 0); return; }
    const p = placed(d, media, pos);
    ctx.fillStyle = GREEN; ctx.fillRect(0, 0, d.W, d.H);
    ctx.save(); ctx.beginPath(); ctx.rect(p.x, p.y, p.w, p.h); ctx.clip();
    ctx.drawImage(media, p.dx, p.dy, p.dw, p.dh); ctx.restore();
    if (d.pane) {
      // blur behind the glass by shrinking and enlarging: works in every browser, also Safari
      small.height = Math.round(54 * d.H / d.W);
      const s = small.getContext('2d');
      s.imageSmoothingQuality = 'high'; s.drawImage(ctx.canvas, 0, 0, 54, small.height);
      ctx.save(); d.pane(ctx); ctx.clip(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, d.W, d.H); ctx.restore();
    }
    ctx.drawImage(over, 0, 0);
  }
  /** Stand-in picture until the visitor picks one. */
  let sample = null;
  function placeholder() {
    if (sample) return sample;
    const c = canvas(1080, 1350), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 1350);
    g.addColorStop(0, '#d4e6cf'); g.addColorStop(1, '#8cbd97');
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    circle(x, 540, 520, 380); fill(x, 'rgba(255,255,255,.28)');
    x.fillStyle = '#3d8a60';
    circle(x, 540, 500, 168); x.fill();
    x.beginPath(); x.moveTo(150, 1350); x.bezierCurveTo(150, 900, 330, 740, 540, 740); x.bezierCurveTo(750, 740, 930, 900, 930, 1350); x.closePath(); x.fill();
    return (sample = c);
  }

  // ------------------------------------------------------------ the page
  const $ = (s) => document.querySelector(s);
  const t = (k, v) => I18N.t(k, v);
  const M = { media: null, url: null, pos: { x: 0.5, y: 0.35, zoom: 1 }, fields: {}, design: null, over: null, busy: false, stop: null };
  const media = () => M.media || placeholder();
  const isVideo = () => !!(M.media && M.media.tagName === 'VIDEO');

  function el(tag, cls, i18n) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (i18n) { e.dataset.i18n = i18n; e.textContent = t(i18n); }
    return e;
  }
  function buildGrid(box, list) {
    list.forEach((d) => {
      const b = el('button', `asset ${d.kind}`); b.type = 'button';
      const c = d.small ? Object.assign(new Image(360, 360 * d.H / d.W), { loading: 'lazy', alt: '', src: d.small }) : canvas(440, 440 * d.H / d.W);
      if (!d.small) c.setAttribute('aria-hidden', 'true');
      const name = el('b'); name.textContent = d.name;
      b.append(c, name);
      if (d.use) b.append(el('span', '', d.use));
      b.onclick = () => openMaker(d);
      d.thumb = c; box.append(b);
    });
  }
  let painting = 0;
  async function paintGrid() {
    const run = ++painting;
    await loadKit();
    const full = canvas(1080, 1920), ctx = full.getContext('2d');
    for (const d of ALL) {
      if (run !== painting) return;
      full.height = d.H;
      compose(ctx, d, overlay(d, M.fields), media(), { x: 0.5, y: 0.35, zoom: 1 });
      const x = d.thumb.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.drawImage(full, 0, 0, d.thumb.width, d.thumb.height);
      await new Promise((r) => setTimeout(r));            // keep the page responsive
    }
  }
  // the menu under the yellow band: jumps to a section and shows which one is on the screen
  const PARTS = { dps: '#dpGrid', wallpapers: '#wallGrid', posters: '#posterGrid', reels: '#reelGrid', outros: '#outroGrid' };
  const partOf = (k) => $(PARTS[k]).closest('.sec'), tabs = [...document.querySelectorAll('#assetParts button')], strip = $('#assetParts > div');
  const toPart = (k, behavior) => window.scrollTo({ top: partOf(k).getBoundingClientRect().top + scrollY - $('#assetParts').offsetHeight - parseFloat(getComputedStyle($('#assetParts')).top) + 12, behavior });
  let here = null;
  function where() {
    if (strip.offsetParent === null) return;
    const line = innerHeight * 0.4, end = scrollY + innerHeight > document.documentElement.scrollHeight - 4;
    const now = end ? 'outros' : Object.keys(PARTS).filter((k) => partOf(k).getBoundingClientRect().top <= line).pop() || null;
    if (now === here) return;
    here = now;
    tabs.forEach((b) => { const on = b.dataset.part === now; b.classList.toggle('on', on); if (on) { b.setAttribute('aria-current', 'true'); strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); } else b.removeAttribute('aria-current'); });
  }
  tabs.forEach((b) => (b.onclick = () => toPart(b.dataset.part, calm.matches ? 'instant' : 'smooth')));
  window.addEventListener('scroll', where, { passive: true });
  let built = false;
  /** want: nothing, 'reels', or a design id such as 'reel-ignite' (links from the home page). */
  async function show(want) {
    if (!built) { built = true; buildGrid($('#posterGrid'), POSTER); buildGrid($('#readyGrid'), READY); buildGrid($('#dpGrid'), DP); buildGrid($('#reelGrid'), REEL); buildGrid($('#outroGrid'), OUTRO); buildGrid($('#wallGrid'), WALL); }
    paintGrid().catch(() => PS.toast(t('assets_offline')));
    playOutros();
    if (want === 'photo' || (/^ready-/.test(want) && !READY.some((x) => x.id === want))) want = 'dps';      // older links, and DPs that were taken out
    if (PARTS[want]) toPart(want, 'instant'); else window.scrollTo(0, 0);
    await handed();
    const d = EVERY.find((x) => x.id === want);
    if (d) openMaker(d);
  }
  const MID = { x: 0.5, y: 0.35, zoom: 1 };
  const picture = (d, m, pos) => (c) => { const p = placed(d, m, pos); c.drawImage(m, p.dx, p.dy, p.dw, p.dh); };
  // the outros move in the grid while they are on the screen
  let clock = 0;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  async function playOutros() {
    if (clock) return;
    clock = 1;
    try { await loadKit(); } catch (_) { clock = 0; return; }
    let last = 0;
    const step = (now) => {
      if ($('#view-assets').offsetParent === null) { clock = 0; return; }      // another page is open
      clock = requestAnimationFrame(step);
      if (M.design || now - last < 30) return;
      last = now;
      for (const d of OUTRO) {
        const b = d.thumb.getBoundingClientRect();
        if (b.bottom < 0 || b.top > innerHeight || (calm.matches && d.shown)) continue;
        const x = d.thumb.getContext('2d'); d.shown = true;     // three seconds as a frame, then the outro
        if (calm.matches) d.at(x, 0); else d.play(x, d.T - now / 1000 % (d.T * 2), picture(d, media(), MID));
      }
    };
    clock = requestAnimationFrame(step);
  }
  /** The photo already picked on the home page comes along (it stays on this device and is used once). */
  async function handed() {
    try {
      const c = await caches.open('ps-hand'), r = await c.match('/hand');
      if (r) { await c.delete('/hand'); await pick(await r.blob()); }
    } catch (_) { /* private mode: they can pick it again */ }
  }

  // ------------------------------------------------------------ picking a photo or video
  function drop() {
    if (isVideo()) { M.media.pause(); M.media.remove(); }
    if (M.url) URL.revokeObjectURL(M.url);
    M.media = M.url = null;
  }
  async function pick(file) {
    if (!file || M.busy) return;
    const url = URL.createObjectURL(file);
    try {
      let m;
      if (file.type.startsWith('video/')) {
        m = document.createElement('video');
        m.muted = m.loop = m.playsInline = true; m.preload = 'auto'; m.className = 'asset-src';
        m.src = url; document.body.append(m);             // iOS only plays videos that are in the page
        await new Promise((res, rej) => { m.onloadeddata = res; m.onerror = rej; setTimeout(rej, 20000); m.load(); });
        if (!m.videoWidth) throw new Error();
      } else m = await Media.loadImg(url);
      drop();
      M.media = m; M.url = url; M.pos = { x: 0.5, y: 0.35, zoom: 1 };
    } catch (_) { URL.revokeObjectURL(url); document.querySelectorAll('.asset-src').forEach((v) => v !== M.media && v.remove()); PS.toast(t('asset_bad_file'), 4000); return; }
    $('#assetFileDpText').dataset.i18n = 'change_photo'; $('#assetFileDpText').textContent = t('change_photo');
    if (M.design) refresh();
    paintGrid().catch(() => {});
  }

  // ------------------------------------------------------------ the maker
  const stage = $('#assetCanvas'), sctx = stage.getContext('2d');
  let raf = 0;
  const live = () => M.design && M.design.kind === 'outro';
  const lengthOf = (v) => Math.min(Number.isFinite(v.duration) ? v.duration : MAX_VIDEO, MAX_VIDEO);
  /** Seconds until the video ends; below zero while the outro plays. Then the preview starts again. */
  let over = 0;
  function left() {
    const d = M.design, now = performance.now();
    if (!isVideo()) return calm.matches && !M.media ? -1 : d.T - now / 1000 % (d.T * 2);
    const v = M.media, rest = lengthOf(v) - v.currentTime;
    if (!v.ended && rest > 0) { over = 0; return rest; }
    if (!over) { over = now; v.pause(); }
    const s = (now - over) / 1000;
    if (s < d.T) return -s;
    over = 0; v.currentTime = 0; v.play().catch(() => {});
    return lengthOf(v);
  }
  function paint() { if (live()) M.design.play(sctx, left(), picture(M.design, media(), M.pos)); else if (M.design && M.over) compose(sctx, M.design, M.over, media(), M.pos); }
  function loop() { cancelAnimationFrame(raf); if (!M.design || M.busy || (!live() && (M.design.ready || !isVideo()))) return; paint(); raf = requestAnimationFrame(loop); }
  function refresh() {
    const d = M.design, reel = d.kind === 'reel', vid = isVideo();
    $('#assetZoom').value = M.pos.zoom; $('#assetZoom').disabled = !M.media;
    $('#assetTune').hidden = d.ready || !M.media;
    $('#assetPick').hidden = !!d.ready;
    $('#assetFile').accept = reel || live() ? 'image/*,video/*' : 'image/*';
    const pickKey = reel || live() ? 'asset_pick_media' : 'asset_pick_photo';
    $('#assetPickText').dataset.i18n = pickKey; $('#assetPickText').textContent = t(pickKey);
    $('#assetEndRow').hidden = !(reel && vid);
    $('#assetVideo').hidden = !(reel && vid) && !(live() && M.media);
    $('#assetOutroNote').hidden = !live();
    const saveKey = live() ? 'save_outro' : 'save_image';
    $('#assetSave').dataset.i18n = saveKey; $('#assetSave').textContent = t(saveKey);
    $('#assetSave').hidden = $('#assetShare').hidden = !d.ready && !live() && (!M.media || (reel && vid));
    $('#assetPng').hidden = $('#assetPngNote').hidden = !reel;
    $('#assetCaption').hidden = $('#assetShareCap').hidden = !caption(d) || $('#assetShare').hidden;      // a photo DP: once the photo is in
    paint();
    if (live()) loop();
    if (vid) M.media.loop = !live();                         // a moving frame shows its outro before the video starts again
    if (vid && !d.ready) { over = 0; M.media.play().catch(() => {}); loop(); }
  }
  async function openMaker(d) {
    try { await loadKit(); if (d.src) d.pic ||= await Media.loadImg(d.src); } catch (_) { PS.toast(t('assets_offline')); return; }
    M.design = d; M.pos = { x: 0.5, y: 0.35, zoom: 1 };
    stage.width = d.W; stage.height = d.H;
    stage.parentNode.classList.toggle('round', d.kind === 'dp');
    $('#assetName').textContent = d.name;
    $('#assetBar').hidden = true;
    const words = caption(d), share = $('#assetShare');
    $('#assetCapText').textContent = words; $('#assetCapText').scrollTop = 0;
    share.textContent = t(words ? 'share_picture' : d.film ? 'share_outro' : 'share'); share.className = words || d.film ? 'btn ghost' : 'btn primary';
    const box = $('#assetFields'); box.innerHTML = '';
    (d.fields || []).forEach(([k, label, , max]) => {
      const l = el('label'), i = el('input');
      i.maxLength = max; i.value = M.fields[k] || ''; i.autocomplete = 'off';
      i.oninput = () => { M.fields[k] = i.value; M.over = overlay(d, M.fields); paint(); };
      l.append(el('span', '', label), i); box.append(l);
    });
    M.over = d.film ? null : overlay(d, M.fields);
    if (d.film) clip(d).catch(() => {});                    // fetched now, so that Share can open at once
    $('#assetModal').hidden = false;
    refresh();
  }
  function closeMaker() {
    if (M.stop) M.stop();
    cancelAnimationFrame(raf);
    if (isVideo()) M.media.pause();
    if (M.design && M.design.fields) paintGrid().catch(() => {});
    M.design = null; $('#assetModal').hidden = true;
  }

  // drag to move the picture, slider (or wheel) to zoom
  let drag = null;
  stage.onpointerdown = (e) => { if (!M.media || M.busy || M.design.ready) return; drag = [e.clientX, e.clientY]; stage.setPointerCapture(e.pointerId); };
  stage.onpointermove = (e) => {
    if (!drag || !M.media || M.busy) return;
    const k = stage.width / stage.getBoundingClientRect().width, p = placed(M.design, M.media, M.pos);
    const clamp = (v) => Math.min(1, Math.max(0, v));
    if (p.dw - p.w > 1) M.pos.x = clamp(M.pos.x - (e.clientX - drag[0]) * k / (p.dw - p.w));
    if (p.dh - p.h > 1) M.pos.y = clamp(M.pos.y - (e.clientY - drag[1]) * k / (p.dh - p.h));
    drag = [e.clientX, e.clientY]; paint();
  };
  stage.onpointerup = stage.onpointercancel = () => { drag = null; };
  $('#assetZoom').oninput = (e) => { M.pos.zoom = +e.target.value; paint(); };

  const file = (ext) => `profcon-30-${M.design.id}.${ext}`;
  const still = () => { paint(); return Media.toBlob(stage, 'image/jpeg', 0.94); };
  const hit = () => PS.hit('card');
  const ready = () => {
    if (typed(M.design, M.fields)) return true;
    PS.toast(t('asset_need_text')); $('#assetFields input').focus(); return false;
  };
  /** The finished MP4 of an outro. */
  const clip = (d) => (d.file ||= fetch(d.film).then((r) => { if (!r.ok) throw new Error(); return r.blob(); })
    .then((b) => new File([b], `profcon-30-${d.id}.mp4`, { type: 'video/mp4' })).catch((e) => { d.file = null; throw e; }));
  async function takeOutro(share) {
    let f;
    try { f = await clip(M.design); } catch (_) { PS.toast(t('assets_offline')); return; }
    if (share && navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); PS.hit('reel'); } catch (_) { /* closed the share sheet */ }
      return;
    }
    PS.saveBlob(f, f.name); PS.hit('reel');
  }
  $('#assetSave').onclick = async () => { if (live()) return takeOutro(false); if (!ready()) return; const name = file('jpg'); PS.saveBlob(await still(), name); hit(); };
  $('#assetCopy').onclick = async () => PS.toast(t(await Caption.copy(caption(M.design), $('#assetModal')) ? 'caption_copied' : 'caption_not_copied'));
  $('#assetShareCap').onclick = async () => {
    if (!ready()) return;
    const name = file('jpg'), pic = still().then((b) => new File([b], name, { type: 'image/jpeg' }));
    const { how, ok, file: f } = await Caption.share(pic, caption(M.design), $('#assetModal'), () => PS.toast(t('caption_paste'), 5000));
    if (how === 'closed') return;
    if (how === 'none') { PS.saveBlob(f, name); PS.toast(t(ok ? 'picture_saved_caption' : 'caption_not_copied'), 5000); }
    hit();
  };
  $('#assetShare').onclick = async () => {
    if (live()) return takeOutro(true);
    if (!ready()) return;
    const name = file('jpg'), f = new File([await still()], name, { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); hit(); } catch (_) { /* closed the share sheet */ }
      return;
    }
    PS.saveBlob(f, name); hit();
  };
  $('#assetPng').onclick = async () => { if (!ready()) return; PS.saveBlob(await Media.toBlob(M.over, 'image/png'), file('png')); PS.hit('frame'); };

  // ------------------------------------------------------------ video in a frame
  let audio = null;
  const sources = new WeakMap();                           // a video can be connected to the audio graph only once
  function soundTrack(v) {
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      if (!sources.has(v)) sources.set(v, audio.createMediaElementSource(v));
      const out = audio.createMediaStreamDestination(), s = sources.get(v);
      s.disconnect(); s.connect(out);
      return out.stream.getAudioTracks()[0] || null;
    } catch (_) { return null; }
  }
  OUTRO.forEach((o) => { const x = el('option'); x.value = o.id; x.textContent = o.name; $('#assetEnd').append(x); });
  $('#assetVideo').onclick = async () => {
    if (!ready()) return;
    const moving = live(), d = M.design, v = isVideo() ? M.media : null, end = moving ? d : OUTRO.find((o) => o.id === $('#assetEnd').value), extra = end ? end.T : 0;
    const pic = moving && picture(d, M.media, M.pos);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
      .find((x) => window.MediaRecorder && MediaRecorder.isTypeSupported(x));
    if (!type || !stage.captureStream) { PS.toast(t('asset_no_video'), 5000); return; }
    M.busy = true; cancelAnimationFrame(raf);
    const lock = (on) => $('#assetModal').querySelectorAll('.asset-side button:not([data-asset-close]), .asset-side input, .asset-side select').forEach((x) => (x.disabled = on));
    lock(true);
    const bar = $('#assetBar'), msg = $('#assetMsg');
    bar.hidden = false; bar.querySelector('.progress div').style.width = '0';
    let cancelled = false, rec = null;
    M.stop = () => { cancelled = true; };
    try {
      if (v) { v.pause(); v.loop = false; }
      if (v && v.currentTime) { const sought = new Promise((r) => v.addEventListener('seeked', r, { once: true })); v.currentTime = 0; await sought; }
      const track = v && soundTrack(v), len = v ? lengthOf(v) : d.T;       // a photo stays for one loop
      if (v) v.muted = !track;
      const frame = (s) => (moving ? d.play(sctx, len - s, pic) : compose(sctx, d, M.over, v, M.pos));
      frame(0);
      const stream = stage.captureStream(30);
      if (track) stream.addTrack(track);
      rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 10e6 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise((r) => (rec.onstop = r));
      if (v) await v.play();
      const began = performance.now(), at = () => (v ? v.currentTime : (performance.now() - began) / 1000);
      rec.start(500);
      const said = (p) => { bar.querySelector('.progress div').style.width = `${p}%`; msg.textContent = t('asset_making', { p }); };
      await new Promise((res) => {
        const tick = () => {
          const s = at();
          if (cancelled || (v && v.ended) || s >= len) return res();
          frame(s);
          const p = Math.min(99, Math.round(s / (len + extra) * 100));
          said(p);
          setTimeout(tick, 1000 / 30);                     // keeps going in a background tab, unlike rAF
        };
        tick();
      });
      if (end && !cancelled) {                             // the outro slides up over the last picture, then plays its 3 seconds
        if (v) v.pause();
        const last = canvas(d.W, d.H), next = canvas(d.W, d.H), nc = next.getContext('2d'), t0 = performance.now();
        last.getContext('2d').drawImage(stage, 0, 0);
        await new Promise((res) => {
          const tick = () => {
            const s = (performance.now() - t0) / 1000;
            if (cancelled || s >= extra) return res();
            const up = moving ? 0 : Math.max(0, 1 - s / 0.35) ** 3 * d.H;
            if (moving) frame(len + s);
            else if (up > 0) { end.at(nc, s); sctx.drawImage(last, 0, 0); sctx.drawImage(next, 0, up); } else end.at(sctx, s);
            said(Math.min(99, Math.round((len + s) / (len + extra) * 100)));
            setTimeout(tick, 1000 / 30);
          };
          tick();
        });
      }
      rec.stop(); await done;
      if (!cancelled) {
        const mime = type.split(';')[0], ext = mime === 'video/mp4' ? 'mp4' : 'webm';
        PS.saveBlob(new Blob(chunks, { type: mime }), `profcon-30-${d.id.replace('outro-', 'moving-')}.${ext}`);
        msg.textContent = t('asset_video_ok'); bar.querySelector('.progress div').style.width = '100%';
        PS.hit('reel');
      }
    } catch (_) {
      if (rec && rec.state !== 'inactive') rec.stop();
      msg.textContent = t('asset_video_failed');
    }
    if (v) { v.pause(); v.muted = v.loop = true; if (moving) v.currentTime = 0; }
    M.busy = false; M.stop = null; lock(false);
    if (M.design) refresh();
  };

  for (const id of ['#assetFile', '#assetFileAll', '#assetFileDp']) $(id).onchange = (e) => { pick(e.target.files[0]); e.target.value = ''; };
  document.querySelectorAll('[data-asset-close]').forEach((b) => (b.onclick = closeMaker));
  $('#assetModal').addEventListener('pointerdown', (e) => { if (e.target.id === 'assetModal' && !M.busy) closeMaker(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && M.design && !M.busy) closeMaker(); });
  window.addEventListener('hashchange', () => { if (M.design) closeMaker(); });

  window.Assets = { show, countdown, outros: () => loadKit().then(() => OUTRO) };
})();
