/* Five outros for the end of a reel: 1080 x 1920, 3 seconds, and the last frame runs into the first one, so they loop.
   Every movement is a function of u (0 to 1 over the loop) that comes back to where it began. The words stay readable in every frame.
   The MP4s in img/outros are the same drawings, 90 frames each; the asset library plays these live and can put one after a clip.
   k = the drawing kit of assets.js */
window.ProfconOutros = (k) => {
  const { A, EVENT, rect, circle, fill, text, lockup, wordmark, dates, datesW, address, shape, U, FB } = k;
  const G = ['#006838', '#009444', '#39B54A', '#8DC63F', '#D7DF23'], Y = '#FFDD00', DK = '#00371B', WHITE = '#fff', INK = '#1b1b1b', TAU = Math.PI * 2;
  const pr = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a))), io = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);
  const hop = (u, a, b) => Math.sin(Math.PI * pr(u, a, b)), lerp = (a, b, p) => a + (b - a) * p, wrap = (v) => v - Math.floor(v);
  const page = (c, color) => { c.fillStyle = color; c.fillRect(0, 0, 1080, 1920); };
  const URL_ = EVENT.url.split('/')[0];

  /** The month, three day boxes that hop one after the other, and the place. */
  function days(c, cx, y, h, on, u) {
    const w = datesW(h), x = cx - w / 2, bw = h * 1.14, box = on ? G[0] : Y, num = on ? WHITE : G[0], txt = on ? INK : WHITE;
    c.font = '700 100px "ARG", "CH"'; const m = 100 * w / c.measureText(EVENT.month).width, z = 100 * w / c.measureText(EVENT.place).width;
    text(c, EVENT.month, cx, y + h * 0.34, m, 700, txt, { align: 'center' });
    EVENT.days.forEach((d, i) => {
      const j = hop(u, 0.12 + i * 0.13, 0.4 + i * 0.13), bx = x + i * h * 1.19, by = y + h * 0.5;
      c.save(); c.translate(bx + bw / 2, by + h / 2 - j * h * 0.05); c.rotate(j * (i - 1 || 0.6) * 0.07); c.scale(1 + j * 0.03, 1 + j * 0.03);
      rect(c, -bw / 2, -h / 2, bw, h, h * 0.28); fill(c, box);
      text(c, d, 0, h * 0.29, h * 0.82, 800, num, { align: 'center', max: bw * 0.86 }); c.restore();
    });
    text(c, EVENT.place, cx, y + h * 1.67 + z * 0.72, z, 800, txt, { align: 'center' });
  }
  /** The website on a pill; a light passes over it once in every loop. */
  function link(c, cy, on, u, { s = URL_, bg = on ? G[0] : Y, fg = on ? Y : G[0], w = 640 } = {}) {
    const h = 104, x = 540 - w / 2;
    c.save(); rect(c, x, cy - h / 2, w, h, h / 2 - 0.5); fill(c, bg); c.clip();
    const p = x - 160 + (w + 320) * io(pr(u, 0.55, 0.95));
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.moveTo(p, cy - 60); c.lineTo(p + 90, cy - 60); c.lineTo(p + 40, cy + 60); c.lineTo(p - 50, cy + 60); c.fill(); c.restore();
    text(c, s, 540, cy + 18, 50, 700, fg, { align: 'center', max: w - 70 });
  }
  /** Renai TV and MSM Keralam, then the address. */
  function sign(c, on) {
    c.drawImage(A[on ? 'duoG' : 'duoW'], 440, 1580, 200, 200 * 1000 / 2465);
    address(c, 1712, on ? INK : WHITE, 540, 'center');
  }
  const ig = (c, r, disc, glyph) => { circle(c, 0, 0, r); fill(c, disc); c.save(); c.scale(r / 28, r / 28); c.lineWidth = 3.2; c.strokeStyle = glyph; rect(c, -14, -14, 28, 28, 8.5); c.stroke(); circle(c, 0, 0, 6.6); c.stroke(); circle(c, 8, -8, 2.1); fill(c, glyph); c.restore(); };
  const fb = (c, r, disc, glyph) => { circle(c, 0, 0, r); fill(c, disc); c.save(); c.scale(r / 28, r / 28); c.translate(-18, -19.2); c.scale(1.5, 1.5); c.fillStyle = glyph; c.fill(FB); c.restore(); };
  const yt = (c, r, disc, glyph) => { circle(c, 0, 0, r); fill(c, disc); c.save(); c.scale(r / 28, r / 28); rect(c, -17, -12, 34, 24, 7.5); fill(c, glyph); c.beginPath(); c.moveTo(-4, -6.5); c.lineTo(7, 0); c.lineTo(-4, 6.5); c.closePath(); fill(c, disc); c.restore(); };

  // ---- the ring: the logo's five circles turn against each other, and a wave runs out through them
  const RS = [1, 0.666, 0.441, 0.285, 0.183], OFF = [2.1, 13.1, 14.6, 3, 15.1];
  function ring(c, u) {
    page(c, Y);
    const K = 850 / 245.6;
    RS.forEach((s, j) => {
      const turn = (j % 2 ? -1 : 1) * 22.5 * (j < 2 ? 1 : 2) * (u + Math.sin(TAU * u) * 0.1);      // whole steps, so the ring looks the same again after 3 seconds
      const wave = 1 + 0.07 * Math.max(0, Math.sin(TAU * u - (4 - j) * 0.75)) ** 2;
      for (let i = 0; i < 16; i++) {
        const a = (OFF[j] + i * 22.5 + turn) * Math.PI / 180, r = 103.2 * s * K * (1 + (wave - 1) * 0.6);
        shape(c, 540 + r * Math.cos(a), 645 + r * Math.sin(a), 37.2 * s * K * wave, a * 180 / Math.PI + 90, G[j]);
      }
    });
    wordmark(c, 'color', 285, 1085, 510);
    days(c, 305, 1352, 84, true, u);
    link2(c, 500, 1437, u);
    sign(c, true);
  }
  /** The website beside the dates, in two lines. */
  function link2(c, x, cy, u) {
    const w = 440, h = 148, p = hop(u, 0.55, 0.85);
    c.save(); c.translate(x + w / 2, cy); c.scale(1 + p * 0.035, 1 + p * 0.035);
    rect(c, -w / 2, -h / 2, w, h, 46); fill(c, G[0]);
    text(c, 'Get your pass', 0, -6, 52, 700, Y, { align: 'center', max: w - 60 });
    text(c, URL_, 0, 42, 32, 400, WHITE, { align: 'center', max: w - 60 }); c.restore();
  }

  // ---- the doorway: walking in through one n after another, towards the light
  function door(c, u) {
    page(c, DK);
    const arch = (z) => {                                   // z = 1 is the doorway itself; the rest grows from its middle
      const r = 355 * z, cy = 850, top = cy - 520 * z, bot = cy + 520 * z;
      c.beginPath(); c.moveTo(540 - r, bot); c.lineTo(540 - r, top + r); c.arc(540, top + r, r, Math.PI, 0); c.lineTo(540 + r, bot); c.closePath();
    };
    const N = 7, shade = [[255, 221, 0], [215, 223, 35], [141, 198, 63], [57, 181, 74], [0, 148, 68], [0, 104, 56], [0, 78, 42], [0, 55, 27]];
    for (let i = N; i >= 0; i--) { const d = i + wrap(u * 2); arch(1.17 ** d); fill(c, k.mix(shade, Math.min(1, d / N))); }
    arch(1); fill(c, Y);
    lockup(c, 'color', 262, 640, 556);
    days(c, 540, 860, 104, true, u);
    link(c, 1190, true, u);
    text(c, 'Guided by', 540, 478, 62, 400, G[0], { align: 'center' }); text(c, 'Revelation', 540, 552, 78, 700, G[0], { align: 'center' });
    c.fillStyle = DK; c.fillRect(0, 1500, 1080, 420);         // the step in front of the door
    sign(c, false);
  }

  // ---- the quilt: the tiles turn in a wave around the card
  const SKIN = [[G[4], G[0], G[3]], [G[2], DK, Y], [G[3], G[1], G[0]], [G[0], G[2], G[4]], [G[1], G[4], DK]];
  function tile(c, x, y, z, r, q, p) {                     // z = its size, p = where it is in its own loop
    const v = (r * 7 + q * 3) % 5, [bg, a, b] = SKIN[v], k1 = z / 208;
    const turn = (r + q) % 4 + 2 * (io(pr(p, 0, 0.32)) + io(pr(p, 0.5, 0.82)));         // two half turns: back where it began
    c.save(); c.translate(x, y); c.scale(k1, k1); rect(c, -104, -104, 208, 208, 34); fill(c, bg); c.clip();
    if ((r * 3 + q * 5) % 7 === 2) {                        // some tiles hold a person: a dot over an n
      const j = hop(p, 0, 0.3) + hop(p, 0.5, 0.8); circle(c, 0, -44 - j * 16, 25); fill(c, v ? b : WHITE); shape(c, 0, 42, 92, 180, a);
    } else { c.rotate(turn * Math.PI / 2); circle(c, 104, 104, 200); fill(c, a); circle(c, 104, 104, 100); fill(c, b); }
    c.restore();
  }
  function quilt(c, u) {
    page(c, Y);
    const S = 216, y0 = -12, inner = S - 8;
    for (let r = 0; r < 9; r++) for (let q = 0; q < 5; q++) {
      if ((q > 0 && q < 4 && r > 1 && r < 6) || r === 7) continue;
      tile(c, q * S + S / 2, y0 + r * S + S / 2, inner, r, q, wrap(u - Math.hypot(q - 2, r - 3.5) * 0.045));
    }
    rect(c, S + 4, y0 + S * 2 + 4, S * 3 - 8, S * 4 - 8, 60); fill(c, WHITE);
    lockup(c, 'color', 262, 490, 556);
    days(c, 540, 712, 126, true, u);
    link(c, 1072, true, u, { w: 560 });
    text(c, 'See you there', 540, 1204, 62, 700, G[0], { align: 'center' });
    rect(c, 4, y0 + S * 7 + 4, 1072, S - 8, 44); fill(c, DK);
    c.drawImage(A.duoW, 96, y0 + S * 7.5 - 46, 226, 226 * 1000 / 2465);
    address(c, y0 + S * 7.5 - 4, WHITE, 392);
  }

  // ---- three days: 08, 09, 10, one second each; every new day opens as a circle over the last one
  const DAY = [['Friday', G[0], Y, WHITE, 'yellow', false], ['Saturday', Y, G[0], INK, 'color', true], ['Sunday', DK, Y, WHITE, 'white', false]];
  function three(c, u) {
    const f = u * 3, now = Math.floor(f) % 3, p = f - Math.floor(f), go = io(pr(p, 0.58, 1));
    const scene = (i, shift) => {
      const [name, bg, big, small, logo, on] = DAY[i]; page(c, bg);
      c.save(); c.globalAlpha = 0.1; for (let n = 0; n < 16; n++) { const a = (n * 22.5 + u * 22.5) * Math.PI / 180; shape(c, 540 + 560 * Math.cos(a), 850 + 560 * Math.sin(a), 205, a * 180 / Math.PI + 90, on ? G[0] : G[2]); } c.restore();
      lockup(c, logo, 270, 262, 540);
      c.save(); c.beginPath(); c.rect(0, 480, 1080, 640); c.clip(); text(c, EVENT.days[i], 540, 1070 + shift * 640, 720, 700, big, { align: 'center', max: 960 }); c.restore();
      text(c, name, 540, 1228, 104, 700, big, { align: 'center' });
      text(c, 'January 2027, Malappuram', 540, 1310, 52, 600, small, { align: 'center', font: k.SANS });
      link(c, 1430, on, u, { bg: big, fg: bg }); sign(c, on);
    };
    scene(now, -go);
    if (go > 0) { c.save(); circle(c, 540, 850, go * 1220); c.clip(); scene((now + 1) % 3, 1 - go); c.restore(); }
    // which of the three days this is
    for (let i = 0; i < 3; i++) { const w = i === now ? 1 - go : i === (now + 1) % 3 ? go : 0; rect(c, 540 - 75 + i * 50 - 16 - w * 4 + 25, 1506, 32 + w * 8, 12, 5.9); c.save(); c.globalAlpha = 0.35 + w * 0.65; fill(c, (go > 0.35 ? DAY[(now + 1) % 3] : DAY[now])[2]); c.restore(); }
  }

  // ---- follow us: a tap, "Following", and two ribbons that never end
  function ribbon(c, cy, deg, bg, fg, parts, u, dir) {
    c.save(); c.translate(540, cy); c.rotate(deg * Math.PI / 180); c.fillStyle = bg; c.fillRect(-700, -54, 1400, 108);
    c.font = '700 54px "ARG", "CH"'; const gap = 104, wide = parts.map((s) => c.measureText(s).width + gap), one = wide.reduce((a, b) => a + b, 0);
    let x = -700 - one + wrap(u * dir) * one;
    while (x < 700) parts.forEach((s, i) => { text(c, s, x, 19, 54, 700, fg); shape(c, x + wide[i] - gap / 2, 2, 42, 180, fg); x += wide[i]; });
    c.restore();
  }
  function icons(c, x, y, r, gap, u) {
    [ig, fb, yt].forEach((draw, i) => { const j = hop(u, 0.02 + i * 0.09, 0.26 + i * 0.09); c.save(); c.translate(x + (i - 1) * gap, y - j * 34); c.rotate(j * 0.16 * (i - 1 || 0.7)); draw(c, r, Y, G[0]); c.restore(); });
  }
  function button(c, u) {
    // the button: tapped at 0.42, turns back before the loop ends
    const on = u > 0.46 && u < 0.93, press = hop(u, 0.38, 0.5), flip = 1 - Math.max(hop(u, 0.44, 0.48), hop(u, 0.9, 0.96)), pop = hop(u, 0.48, 0.62);
    if (u > 0.44 && u < 0.72) for (let i = 0; i < 24; i++) { if (Math.abs(Math.sin(i * TAU / 24)) > 0.55) continue; const q = pr(u, 0.44, 0.72), a = i * TAU / 24, e = 1 - (1 - q) ** 3; shape(c, (270 + 210 * e) * Math.cos(a), (60 + 130 * e) * Math.sin(a), 44 * (1 - q), a * 180 / Math.PI + 90, i % 2 ? Y : G[3]); }
    c.save(); c.scale(1 - press * 0.07 + pop * 0.05, (1 - press * 0.07 + pop * 0.05) * Math.max(0.04, flip));
    rect(c, -300, -72, 600, 144, 71.5); fill(c, on ? WHITE : Y);
    text(c, on ? 'Following' : 'Follow', on ? 34 : 0, 25, 72, 700, G[0], { align: 'center' });
    if (on) { c.lineWidth = 13; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = G[1]; c.beginPath(); c.moveTo(-216, 2); c.lineTo(-194, 24); c.lineTo(-154, -22); c.stroke(); }
    c.restore();
    // the finger
    const near = io(pr(u, 0.16, 0.38)) * (1 - io(pr(u, 0.56, 0.78)));
    if (near > 0) { c.save(); c.globalAlpha = Math.min(1, near * 2); c.translate(lerp(440, 254, near), lerp(252, 38, near)); c.scale(1 - press * 0.12, 1 - press * 0.12); circle(c, 0, 0, 46); fill(c, 'rgba(255,255,255,.5)'); circle(c, 0, 0, 30); fill(c, WHITE); c.restore(); }
  }
  function followUs(c, u) {
    page(c, G[0]);
    c.save(); c.globalAlpha = 0.05; c.translate(540, 760); c.rotate(u * TAU / 16); c.drawImage(A.monoW, -900, -900, 1800, 1800); c.restore();
    lockup(c, 'yellow', 270, 250, 540);
    text(c, 'Follow us', 540, 620, 158, 700, WHITE, { align: 'center' });
    icons(c, 540, 762, 78, 204, u);
    c.save(); c.translate(540, 978); button(c, u); c.restore();
    text(c, '@profcon.msm', 540, 1140, 60, 600, Y, { align: 'center', font: k.SANS });
    ribbon(c, 1448, 3, G[3], DK, ['8, 9, 10 January 2027', 'Malappuram'], u, -1);
    ribbon(c, 1296, -3, Y, G[0], ['Beyond the Algorithm', 'Guided by Revelation'], u, 1);
    sign(c, false);
  }

  // ==== the same five as moving frames around a video. pic(c) paints the video; `win` is where it sits [x, y, w, h]
  function top(c, on, logo = on ? 'color' : 'yellow') {
    lockup(c, logo, 96, 180, 360); c.drawImage(A[on ? 'duoG' : 'duoW'], 784, 193, 200, 200 * 1000 / 2465);
  }
  const inside = (c, path, pic) => { c.save(); path(); c.clip(); pic(c); c.restore(); };

  function ringFrame(c, u, pic) {
    page(c, Y);
    const cy = 860, N = 24, R = 470, w = 112;
    inside(c, () => circle(c, 540, cy, 402), pic);
    for (let i = 0; i < N; i++) {
      const a = (i + u) * TAU / N, wave = 1 + 0.1 * Math.max(0, Math.sin(a * 2 - TAU * u)) ** 2;
      shape(c, 540 + R * Math.cos(a), cy + R * Math.sin(a), w * wave, a * 180 / Math.PI + 90, G[0]);
    }
    top(c, true); days(c, 250, 1424, 80, true, u); link2(c, 530, 1510, u); address(c, 1660, INK, 540, 'center');
  }

  function doorFrame(c, u, pic) {
    page(c, DK);
    const arch = (z) => { const r = 410 * z, cy = 850, h = 600 * z; c.beginPath(); c.moveTo(540 - r, cy + h); c.lineTo(540 - r, cy - h + r); c.arc(540, cy - h + r, r, Math.PI, 0); c.lineTo(540 + r, cy + h); c.closePath(); };
    const N = 7, shade = [[255, 221, 0], [215, 223, 35], [141, 198, 63], [57, 181, 74], [0, 148, 68], [0, 104, 56], [0, 78, 42], [0, 55, 27]];
    for (let i = N; i >= 0; i--) { const d = i + wrap(u * 2); arch(1.03 * 1.12 ** d); fill(c, k.mix(shade, Math.min(1, d / N))); }
    arch(1.03); fill(c, Y);
    inside(c, () => arch(1), pic);
    c.fillStyle = DK; c.fillRect(0, 1400, 1080, 520);
    lockup(c, 'yellow', 96, 1456, 460); days(c, 836, 1444, 84, false, u);
    address(c, 1672, WHITE); c.drawImage(A.duoW, 784, 1642, 200, 200 * 1000 / 2465);
  }

  function quiltFrame(c, u, pic) {
    page(c, Y);
    const S = 135, y0 = 15;
    for (let r = 0; r < 14; r++) for (let q = 0; q < 8; q++) {
      if ((q > 0 && q < 7 && r > 1 && r < 12) || r === 12) continue;
      tile(c, q * S + S / 2, y0 + r * S + S / 2, S - 6, r, q, wrap(u - Math.hypot(q - 3.5, r - 6) * 0.035));
    }
    inside(c, () => rect(c, S + 3, y0 + S * 2 + 3, S * 6 - 6, S * 8 - 6, 44), pic);
    rect(c, S + 3, y0 + S * 10 + 3, S * 6 - 6, S * 2 - 6, 44); fill(c, WHITE);
    lockup(c, 'color', 176, 1454, 400); days(c, 756, 1420, 80, true, u);
    rect(c, 3, y0 + S * 12 + 3, 1074, S - 6, 34); fill(c, DK);
    c.drawImage(A.duoW, 96, y0 + S * 12.5 - 41, 200, 200 * 1000 / 2465); address(c, y0 + S * 12.5 - 4, WHITE, 360);
  }

  function threeFrame(c, u, pic) {
    page(c, G[0]);
    c.save(); c.globalAlpha = 0.1; for (let n = 0; n < 16; n++) { const a = (n + u) * TAU / 16; shape(c, 540 + 620 * Math.cos(a), 1180 + 620 * Math.sin(a), 226, a * 180 / Math.PI + 90, G[2]); } c.restore();
    top(c, false);
    inside(c, () => rect(c, 90, 326, 900, 950, 64), pic);
    const f = u * 3, now = Math.floor(f) % 3, go = io(pr(f - Math.floor(f), 0.72, 1));
    EVENT.days.forEach((d, i) => {
      const on = i === now ? 1 - go : i === (now + 1) % 3 ? go : 0, cx = 234 + i * 306, s = 1 + on * 0.05;
      c.save(); c.translate(cx, 1406); c.scale(s, s); rect(c, -144, -98, 288, 196, 52); fill(c, k.mix([[0, 78, 42], [255, 221, 0]], on));
      text(c, d, 0, 22, 132, 800, k.mix([[141, 198, 63], [0, 104, 56]], on), { align: 'center' });
      text(c, DAY[i][0], 0, 74, 38, 700, k.mix([[141, 198, 63], [0, 104, 56]], on), { align: 'center' }); c.restore();
    });
    text(c, 'January 2027, Malappuram', 540, 1586, 50, 600, WHITE, { align: 'center', font: k.SANS });
    address(c, 1660, WHITE, 540, 'center');
  }

  function followFrame(c, u, pic) {
    page(c, G[0]);
    top(c, false);
    inside(c, () => rect(c, 60, 326, 960, 1010, 64), pic);
    ribbon(c, 1384, 3, G[3], DK, ['8, 9, 10 January 2027', 'Malappuram'], u, -1);
    ribbon(c, 1290, -3, Y, G[0], ['Beyond the Algorithm', 'Guided by Revelation'], u, 1);
    c.save(); c.translate(70, 1548); c.scale(0.66, 0.66); icons(c, 306, 0, 78, 188, u); c.restore();
    c.save(); c.translate(760, 1548); c.scale(0.74, 0.74); button(c, u); c.restore();
    address(c, 1664, WHITE, 540, 'center');
  }

  const T = 3, OPEN = 0.7;
  return [['ring', 'Ring', ring, ringFrame, [138, 458, 804, 804], G[1]], ['doorway', 'Doorway', door, doorFrame, [130, 250, 820, 1200], WHITE], ['quilt', 'Quilt', quilt, quiltFrame, [138, 288, 804, 1074], DK],
    ['three-days', 'Three days', three, threeFrame, [90, 326, 900, 950], Y], ['follow', 'Follow us', followUs, followFrame, [60, 326, 960, 1010], Y]]
    .map(([id, name, film, frame, win, edge]) => ({ id: `outro-${id}`, name, kind: 'outro', W: 1080, H: 1920, T, win, film: `img/outros/${id}.mp4`,
      at(c, t) { const s = c.canvas.width / 1080; c.save(); c.setTransform(s, 0, 0, s, 0, 0); film(c, wrap(t / T)); c.restore(); },
      /** left = seconds until the video ends. The loops are counted back from the end, so the last one is always whole;
          below zero the outro opens from the middle of the video and plays its own full loop. */
      play(c, left, pic) {
        const s = c.canvas.width / 1080, u = wrap(-left / T), open = io(pr(-left, 0, OPEN));
        c.save(); c.setTransform(s, 0, 0, s, 0, 0);
        if (open < 1) frame(c, u, pic);
        if (open > 0) { if (open < 1) { const y = win[1] + win[3] / 2, r = open * 1300; circle(c, 540, y, r + 90 * Math.min(1, open * 8)); fill(c, edge); circle(c, 540, y, r); c.clip(); } film(c, u); }
        c.restore();
      } }));
};
