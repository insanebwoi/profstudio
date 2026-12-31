/* "I'm going to Profcon", said the way your course says it: a prescription, a blueprint, a court order...
   One card per course with your name on it, as a post (4:5) or a story (9:16), and a link that
   challenges a friend from another course. Nothing is uploaded and no name is put in the link. */
(() => {
  const $ = (s) => document.querySelector(s);
  const G = '#006838', G4 = '#009444', G3 = '#39B54A', G2 = '#8DC63F', G1 = '#D7DF23', Y = '#FFDD00', DEEP = '#00371B', W = '#FFFFFF', INK = '#14201A', GREY = '#5B6B62', LINE = '#D5E2D8', PALE = '#EEF6EA';
  const ARG = '"All Round Gothic", "Cooper Hewitt", "Dhikk", "Noto Sans Malayalam", sans-serif', CH = '"Cooper Hewitt", "Dhikk", "Noto Sans Malayalam", sans-serif', MONO = 'ui-monospace, Menlo, Consolas, "Roboto Mono", "Noto Sans Malayalam", monospace';
  const N = new Path2D('M-18.6,-19.6V1A18.6,18.6 0 0 0 18.6,1V-19.6H7.15V1A7.15,7.15 0 0 1 -7.15,1V-19.6Z');
  const DAYS = ['08', '09', '10'];

  // ------------------------------------------------ drawing kit
  const A = {};
  const rr = (c, x, y, w, h, r, color) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (color) { c.fillStyle = color; c.fill(); } };
  const line = (c, pts, color, w = 3, dash = []) => { c.save(); c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash); c.lineCap = dash.length ? 'butt' : 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.stroke(); c.restore(); };
  /** One line of text. max shrinks it to fit. Returns its width. */
  function T(c, s, x, y, size, weight, color, { align = 'left', max = 0, font = ARG, track = 0 } = {}) {
    c.save(); c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = color;
    const set = (z) => { c.font = `${weight} ${z}px ${font}`; if ('letterSpacing' in c) c.letterSpacing = `${track * z}px`; return c.measureText(s).width; };
    let w = set(size); if (max && w > max) w = set(size * max / w);
    c.fillText(s, x, y); c.restore(); return w;
  }
  const B = (c, s, x, y, size, color, o = {}) => T(c, s, x, y, size, o.weight || 600, color, { font: CH, ...o });
  function n(c, x, y, k, turn, color) { c.save(); c.translate(x, y); c.rotate(turn * Math.PI / 180); c.scale(k, k); c.fillStyle = color; c.fill(N); c.restore(); }
  function ring(c, x, y, r, k, color) { for (let i = 0; i < 16; i++) { const a = i * 22.5 + 2.1, t = a * Math.PI / 180; n(c, x + r * Math.cos(t), y + r * Math.sin(t), k, a + 90, color); } }
  function paper(c, color = W, r = 40, h = 800) { c.save(); c.shadowColor = 'rgba(0,40,20,.28)'; c.shadowBlur = 44; c.shadowOffsetY = 16; rr(c, 0, 0, 920, h, r, color); c.restore(); }
  const tick = (c, x, y, k, color) => line(c, [[x - 15 * k, y + 1 * k], [x - 4 * k, y + 13 * k], [x + 17 * k, y - 13 * k]], color, 8 * k);
  const chip = (c, d, x, y, w, h, bg, fg) => { rr(c, x, y, w, h, h * .28, bg); T(c, d, x + w / 2, y + h * .79, h * .8, 700, fg, { align: 'center', max: w * .84 }); };
  const field = (c, k, v, x, y, max) => { B(c, k, x, y, 27, GREY); T(c, v, x, y + 56, 52, 700, INK, { max }); };
  function stamp(c, s, x, y, turn, color) {
    c.save(); c.translate(x, y); c.rotate(turn * Math.PI / 180); c.font = `700 44px ${ARG}`; const w = c.measureText(s).width + 64;
    c.strokeStyle = color; c.lineWidth = 7; c.beginPath(); c.roundRect(-w / 2, -44, w, 88, 20); c.stroke(); T(c, s, 0, 16, 44, 700, color, { align: 'center' }); c.restore();
  }

  // ------------------------------------------------ the courses. draw() gets a 920 x 800 sheet and the name
  const LIST = [
    { id: 'medicine', name: 'Medicine', who: 'medicos', one: 'A medico', bg: G,
      draw(c, me) {
        paper(c); rr(c, 0, 0, 920, 128, [40, 40, 0, 0], G3);
        T(c, 'Rx', 56, 94, 88, 700, W); T(c, 'Prescription', 864, 84, 50, 700, W, { align: 'right' });
        field(c, 'For', me, 56, 186, 400); field(c, 'Complaint', 'Can’t stop scrolling', 490, 186, 376);
        line(c, [[56, 280], [864, 280]], LINE);
        T(c, 'Profcon', 56, 392, 112, 700, G); T(c, '30', 56 + 462, 392, 112, 400, G);
        B(c, 'One full day, once a day, for 3 days', 56, 448, 38, INK, { max: 808 });
        DAYS.forEach((d, i) => { rr(c, 56 + i * 212, 484, 192, 88, 44, Y); T(c, d, 152 + i * 212, 550, 62, 700, G, { align: 'center' }); });
        B(c, 'January', 698, 542, 38, G);
        B(c, 'Take with friends. Do not skip a dose.', 56, 636, 34, INK, { weight: 400 });
        // the handwriting every patient knows
        c.save(); c.strokeStyle = '#1B4FA0'; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(560, 716);
        for (let i = 0; i < 9; i++) c.bezierCurveTo(566 + i * 30, 640 + (i * 37 % 40), 590 + i * 30, 640 + (i * 23 % 30), 580 + i * 30, 708 + (i % 3) * 7);
        c.quadraticCurveTo(848, 690, 868, 664); c.stroke(); c.restore();
        line(c, [[540, 730], [864, 730]], LINE); B(c, 'Even the pharmacist can’t read this', 864, 764, 22, GREY, { align: 'right', weight: 400 });
      } },
    { id: 'nursing', name: 'Nursing', who: 'nurses', one: 'A nurse', bg: Y,
      draw(c, me) {
        paper(c); field(c, 'Name', me, 56, 76, 480); T(c, 'Pulse chart', 864, 104, 48, 700, G, { align: 'right' });
        rr(c, 56, 170, 808, 380, 28, PALE); c.save(); c.clip();
        for (let x = 40; x < 881; x += 35) line(c, [[x, 170], [x, 550]], '#D3E8CC', 2); for (let y = 170; y < 551; y += 35) line(c, [[40, y], [880, y]], '#D3E8CC', 2);
        c.restore();
        const base = 460, pts = [[56, base]]; for (let x = 84; x < 350; x += 88) pts.push([x, base], [x + 12, base - 12], [x + 24, base + 6], [x + 34, base]);
        line(c, pts, GREY, 8); const p2 = [pts[pts.length - 1]];
        [430, 590, 750].forEach((x) => p2.push([x - 46, base], [x - 30, base - 26], [x - 14, base], [x, base - 165], [x + 20, base + 62], [x + 36, base])); p2.push([864, base]);
        line(c, p2, G4, 10);
        B(c, 'Scrolling', 88, 410, 32, GREY);
        DAYS.forEach((d, i) => chip(c, d, 430 + i * 160 - 46, 194, 92, 80, G, Y));
        [['Heart', 'In the right place'], ['Energy', 'Rising since 8 January'], ['Rest advised', 'After the 10th']].forEach(([k, v], i) => {
          const y = 618 + i * 64; B(c, k, 56, y, 32, GREY, { weight: 400 }); T(c, v, 864, y, 38, 700, i ? INK : G, { align: 'right' }); if (i < 2) line(c, [[56, y + 22], [864, y + 22]], LINE);
        });
      } },
    { id: 'pharmacy', name: 'Pharmacy', who: 'pharmacists', one: 'A pharmacist', bg: G4,
      draw(c, me) {
        paper(c, '#E6ECE8', 56); rr(c, 18, 18, 884, 764, 42); c.strokeStyle = W; c.lineWidth = 5; c.stroke();
        DAYS.forEach((d, i) => {
          const x = 76 + i * 262, y = 64, w = 244, h = 392;
          rr(c, x, y, w, h, 122, '#CBD6CF'); rr(c, x + 16, y + 16, w - 32, h - 32, 106); c.save(); c.clip(); c.fillStyle = Y; c.fillRect(x, y, w, h / 2); c.fillStyle = G; c.fillRect(x, y + h / 2, w, h / 2); c.restore();
          T(c, d, x + w / 2, y + 168, 112, 700, G, { align: 'center' }); T(c, 'JAN', x + w / 2, y + 276, 56, 700, Y, { align: 'center' });
          c.save(); c.globalAlpha = .5; line(c, [[x + 46, y + 120], [x + 46, y + 200]], W, 12); c.restore();
        });
        line(c, [[76, 494], [844, 494]], '#B9C7BE', 4, [14, 12]);
        T(c, 'Profcon 30', 76, 590, 92, 700, G); B(c, '3 days', 844, 586, 44, G, { align: 'right' });
        B(c, `For ${me}`, 76, 650, 40, INK, { max: 768 });
        T(c, 'One a day. Complete the course.', 76, 712, 42, 700, INK, { max: 768 });
        B(c, 'Keep within reach of all your friends.', 76, 754, 29, GREY, { weight: 400 });
      } },
    { id: 'engineering', name: 'Engineering', who: 'engineers', one: 'An engineer', bg: Y,
      draw(c, me) {
        const L = 'rgba(255,255,255,.92)'; paper(c, '#0A4A78', 24);
        c.save(); rr(c, 0, 0, 920, 800, 24); c.clip(); for (let i = 1; i < 23; i++) { line(c, [[i * 40, 0], [i * 40, 800]], 'rgba(255,255,255,.09)', i % 5 ? 1.5 : 3); if (i < 20) line(c, [[0, i * 40], [920, i * 40]], 'rgba(255,255,255,.09)', i % 5 ? 1.5 : 3); } c.restore();
        rr(c, 24, 24, 872, 752, 8); c.strokeStyle = L; c.lineWidth = 4; c.stroke();
        // the n of the logo, as a gate
        const k = 8.4; c.save(); c.translate(460, 330); c.rotate(Math.PI); c.scale(k, k); c.fillStyle = 'rgba(255,221,0,.16)'; c.fill(N); c.strokeStyle = Y; c.lineWidth = 6 / k; c.stroke(N); c.restore();
        const top = 330 - 19.6 * k, bot = 330 + 19.6 * k, half = 18.6 * k; line(c, [[90, bot], [830, bot]], L, 5);
        line(c, [[460, top - 34], [460, bot + 20]], L, 2.5, [22, 8, 5, 8]);
        const arrow = (x, y, dx, dy) => line(c, [[x + dx * 16 + dy * 9, y + dy * 16 + dx * 9], [x, y], [x + dx * 16 - dy * 9, y + dy * 16 - dx * 9]], L, 3);
        line(c, [[460 - half, 96], [460 + half, 96]], L, 3); arrow(460 - half, 96, 1, 0); arrow(460 + half, 96, -1, 0);
        rr(c, 385, 70, 150, 50, 0, '#0A4A78'); T(c, '3 days', 460, 109, 42, 700, W, { align: 'center' });
        line(c, [[716, top], [716, bot]], L, 3); arrow(716, top, 0, 1); arrow(716, bot, 0, -1); [top, bot].forEach((y) => line(c, [[640, y], [736, y]], L, 2));
        B(c, '30th', 742, 324, 40, W); B(c, 'edition', 742, 360, 30, W, { weight: 400 });
        B(c, 'Way in for', 190, 316, 30, W, { align: 'center', weight: 400 }); B(c, 'everyone', 190, 352, 36, W, { align: 'center' }); line(c, [[262, 330], [400, 400]], L, 3); arrow(400, 400, -.9, -.45);
        line(c, [[24, 556], [896, 556]], L, 4); line(c, [[24, 666], [896, 666]], L, 3); line(c, [[520, 556], [520, 776]], L, 3);
        [['Project', 'The right path', 50, 556, 446], ['Drawn by', me, 546, 556, 326], ['Load', 'Zero excuses', 50, 666, 446], ['Site', 'Mankada', 546, 666, 326]].forEach(([a, b, x, y, m]) => { B(c, a, x, y + 36, 25, 'rgba(255,255,255,.75)', { weight: 400 }); T(c, b, x, y + 86, 46, 700, a === 'Drawn by' ? Y : W, { max: m }); });
      } },
    { id: 'it', name: 'Computer science', who: 'coders', one: 'A coder', bg: G,
      draw(c, me) {
        paper(c, '#0C1712', 34); rr(c, 0, 0, 920, 84, [34, 34, 0, 0], '#1B2B22'); [G2, Y, '#FF7A59'].forEach((k, i) => { c.beginPath(); c.arc(50 + i * 40, 42, 12, 0, 7); c.fillStyle = k; c.fill(); }); B(c, 'january.js', 460, 53, 30, '#B9CBBF', { align: 'center' });
        const K = '#FF9F7A', S = Y, F = G2, P = '#E9F2EC', C = '#7F9688', q = me.replace(/["\\]/g, '');
        const code = [[['const ', K], ['me = ', P], [`"${q}"`, S], [';', P]], [], [['while ', K], ['(scrolling) {', P]], [['  putDown', F], ['(phone);', P]], [['}', P]], [['if ', K], ['(today >= ', P], ['"8 Jan"', S], [') {', P]], [['  me.goTo', F], ['(', P], ['"Profcon"', S], [');', P]], [['  me.stay', F], ['({ days: ', P], ['3', S], [' });', P]], [['}', P]], [], [['// 0 errors, 1 right path', C]]];
        const width = (r, z) => { c.font = `600 ${z}px ${MONO}`; return r.reduce((a, [s]) => a + c.measureText(s).width, 0); };
        code.forEach((r, i) => { const y = 158 + i * 58; T(c, String(i + 1), 66, y, 28, 400, '#496155', { font: MONO, align: 'right' }); if (!r.length) return; let x = 98, z = 38; const w = width(r, z); if (w > 780) z *= 780 / w; r.forEach(([s, k]) => { x += T(c, s, x, y, z, 600, k, { font: MONO }); }); });
      } },
    { id: 'law', name: 'Law', who: 'lawyers', one: 'A lawyer', bg: G4,
      draw(c, me) {
        paper(c, '#FFFBEA', 14); line(c, [[78, 0], [78, 800]], '#E9A9A0', 3); line(c, [[88, 0], [88, 800]], '#E9A9A0', 3);
        const M = 500; T(c, 'In the matter of', M, 88, 36, 400, GREY, { align: 'center' });
        T(c, me, M, 168, 72, 700, G, { align: 'center', max: 740 }); B(c, 'versus', M, 212, 32, GREY, { align: 'center', weight: 400 }); T(c, 'One more excuse', M, 282, 60, 700, INK, { align: 'center' });
        line(c, [[130, 322], [870, 322]], INK, 3); T(c, 'Order', M, 388, 50, 700, INK, { align: 'center' });
        const says = [['Both sides were heard. The excuse is dismissed.', 400], ['The student shall be present at the 30th Profcon', 600], ['on 8, 9 and 10 January 2027, in Mankada.', 600], ['Friends may be brought as witnesses.', 400]];
        says.forEach(([s, w], i) => B(c, s, 130, 450 + i * 52, 35, INK, { weight: w, max: 740 }));
        stamp(c, 'No appeal', 700, 700, -8, G4); line(c, [[130, 716], [400, 716]], INK, 3); B(c, 'My conscience', 130, 754, 30, GREY, { weight: 400 }); T(c, 'So ordered', 134, 700, 42, 400, G);
      } },
    { id: 'commerce', name: 'Commerce and CA', who: 'accountants', one: 'An accountant', bg: Y,
      draw(c, me) {
        paper(c); T(c, 'Statement of my time', 64, 96, 56, 700, G, { max: 808 }); B(c, `${me}, January 2027`, 64, 146, 34, GREY, { weight: 400, max: 808 });
        rr(c, 40, 182, 840, 64, 16, G); B(c, 'Particulars', 64, 225, 31, W); B(c, 'Value', 856, 225, 31, W, { align: 'right' });
        [['Scrolling', 'Written off'], ['Excuses', 'Bad debt'], ['Old friends', 'Carried forward'], ['New friends', 'Pure profit'], ['Profcon, 3 days', 'Best investment']].forEach(([a, b], i) => {
          const y = 302 + i * 74, hot = i === 4; if (hot) rr(c, 40, y - 49, 840, 72, 16, Y); B(c, a, 64, y, 38, hot ? G : INK, { weight: hot ? 600 : 400 }); T(c, b, 856, y, 38, 700, hot ? G : i < 2 ? GREY : INK, { align: 'right' }); if (i < 3) line(c, [[64, y + 26], [856, y + 26]], LINE);
        });
        line(c, [[64, 652], [856, 652]], INK, 4); T(c, 'Balance', 64, 716, 46, 700, INK); T(c, 'In my favour', 856, 716, 54, 700, G, { align: 'right' }); line(c, [[540, 740], [856, 740]], INK, 4); line(c, [[540, 752], [856, 752]], INK, 4);
      } },
    { id: 'teaching', name: 'Teaching', who: 'teachers', one: 'A teacher', bg: G,
      draw(c, me) {
        paper(c, '#FFFDF2', 22); T(c, 'Attendance', 64, 104, 64, 700, G); B(c, 'January 2027', 856, 100, 38, GREY, { align: 'right', weight: 400 });
        const X = [556, 684, 812], rows = [[me, 'yes'], ['Best friend', 'yes'], ['Roommate', 'yes'], ['My excuses', 'no'], ['My phone', 'hush']];
        rr(c, 40, 146, 840, 86, 18, G); B(c, 'Name', 64, 202, 34, W); DAYS.forEach((d, i) => T(c, d, X[i], 210, 54, 700, Y, { align: 'center' }));
        rows.forEach(([who, how], i) => {
          const y = 232 + i * 86; if (!i) rr(c, 40, y + 6, 840, 78, 14, '#FFF3A6'); T(c, who, 64, y + 60, 44, i ? 400 : 700, how === 'yes' ? INK : GREY, { max: 410 });
          if (how === 'hush') B(c, 'on silent', X[1], y + 58, 38, GREY, { align: 'center' }); else X.forEach((x) => (how === 'yes' ? tick(c, x, y + 44, 1.15, G4) : T(c, 'A', x, y + 60, 46, 700, '#D2553C', { align: 'center' })));
          line(c, [[64, y + 86], [856, y + 86]], '#CFE0EE', 3);
        });
        X.forEach((x) => line(c, [[x - 64, 240], [x - 64, 576]], '#E6EDE2', 3));
        B(c, 'Remark', 64, 718, 32, GREY, { weight: 400 }); T(c, 'Full attendance. Well done.', 64, 766, 42, 700, G); 
      } },
    { id: 'exam', name: 'Any other course', who: 'students', one: 'A student', bg: G4,
      draw(c, me) {
        paper(c); B(c, 'Name', 64, 72, 27, GREY); T(c, me, 64, 124, 50, 700, INK, { max: 520 }); B(c, 'Time: 3 days', 856, 80, 32, INK, { align: 'right' }); B(c, 'Marks: life', 856, 124, 32, INK, { align: 'right' });
        line(c, [[64, 158], [856, 158]], INK, 4); T(c, '1. Where will you be on', 64, 236, 52, 400, INK); T(c, '8, 9 and 10 January 2027?', 64, 296, 52, 700, INK);
        [['A', 'Scrolling'], ['B', 'Sleeping'], ['C', 'Making excuses'], ['D', 'Profcon, Mankada']].forEach(([k, s], i) => {
          const y = 376 + i * 90 + (i === 3 ? 8 : 0), on = i === 3; if (on) rr(c, 40, y - 46, 840, 92, 26, Y); c.beginPath(); c.arc(96, y, 32, 0, 7); if (on) { c.fillStyle = INK; c.fill(); } else { c.strokeStyle = GREY; c.lineWidth = 4; c.stroke(); T(c, k, 96, y + 13, 36, 700, GREY, { align: 'center' }); }
          T(c, s, 162, y + 17, 48, on ? 700 : 400, on ? G : INK);
        });
        B(c, 'The only question I did not leave blank.', 64, 752, 32, GREY, { weight: 400 });
      } },
  ];
  const BY = Object.fromEntries(LIST.map((d) => [d.id, d]));

  /** The whole picture: headline, the sheet, and the event at the bottom. */
  function card(c, d, name, story) {
    const H = story ? 1920 : 1350, top = story ? 250 : 0, end = story ? 1356 : 1080, on = d.bg === Y, foot = on ? G : Y;
    c.canvas.width = 1080; c.canvas.height = H; c.fillStyle = d.bg; c.fillRect(0, 0, 1080, H);
    c.save(); c.globalAlpha = on ? .5 : .06; [[430, 4.2], [286, 2.8]].forEach(([r, k]) => ring(c, 900, top + 150, r, k, on ? '#F6CF00' : W)); c.restore();
    T(c, `How ${d.who} say`, 80, top + 102, 60, 400, on ? DEEP : W); T(c, 'I’m going to Profcon', 76, top + 189, 91, 700, on ? G : Y, { max: 928 });
    const y = top + 244;
    c.save(); c.translate(80, y); d.draw(c, name || 'Your name'); c.restore();
    c.fillStyle = foot; c.fillRect(0, end, 1080, H - end);
    const ink = on ? W : INK, logo = on ? A.yellow : A.color; c.drawImage(logo, 80, end + 48, 420, 420 * 252 / 822);
    const w = 266, x = 1000 - w; let z = 40; c.font = `700 100px ${ARG}`; z = 100 * w / c.measureText('2027 JANUARY').width; T(c, '2027 JANUARY', x + w / 2, end + 78, z, 700, ink, { align: 'center' });
    DAYS.forEach((v, i) => chip(c, v, x + i * 90, end + 92, 86, 66, on ? Y : G, on ? G : W)); T(c, 'MALAPPURAM', x + w / 2, end + 193, 200, 700, ink, { align: 'center', max: w });
    B(c, 'How does your course say it?', 80, end + 232, 27, ink, { weight: 400 }); B(c, 'msmprofstudio.vercel.app', 1000, end + 232, 27, ink, { align: 'right' });
  }
  const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const ready = Promise.all([img('img/home/lockup.svg'), img('img/home/lockup-yellow.svg'), ...[`700 40px ${ARG}`, `400 40px ${ARG}`, `600 40px ${CH}`, `400 40px ${CH}`].map((f) => document.fonts.load(f, 'Aa08').catch(() => {})), document.fonts.load('40px "Dhikk"', 'മ').catch(() => {})])
    .then(([color, yellow]) => Object.assign(A, { color, yellow }));
  window.ProfconCourses = { LIST, card, ready };

  // ------------------------------------------------ the page
  const box = $('#courses'); if (!box) return;
  const cv = $('#cv'), c = cv.getContext('2d'), small = document.createElement('canvas'), s = small.getContext('2d');
  const SITE = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? 'https://msmprofstudio.vercel.app/' : `${location.origin}/`;
  let cur = LIST[0], story = false;
  const typed = () => $('#name').value.trim().replace(/\s+/g, ' ');
  const say = (m) => { const e = $('.say'); e.textContent = m; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 3600); };
  const paint = () => ready.then(() => { card(c, cur, typed(), story); cv.setAttribute('aria-label', `How ${cur.who} say I’m going to Profcon${typed() ? `, with the name ${typed()}` : ''}`); });
  LIST.forEach((d) => {
    const b = document.createElement('button'), t = document.createElement('canvas'), l = document.createElement('span'); b.type = 'button'; b.dataset.id = d.id; t.width = 200; t.height = 250; t.setAttribute('aria-hidden', 'true'); l.textContent = d.name; b.append(t, l);
    b.onclick = () => pick(d); box.append(b);
  });
  function pick(d, quiet) {
    cur = d; [...box.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === d.id));
    if (!quiet) { history.replaceState(null, '', `#${d.id}`); $('#dare').hidden = true; }
    // a friend from another course: never the one you are in
    const f = $('#friend'), was = f.value; f.replaceChildren(...LIST.filter((x) => x !== d).map((x) => new Option(x.name, x.id))); if (was && was !== d.id) f.value = was; link(); paint();
  }
  const link = () => {
    const f = BY[$('#friend').value], url = `${SITE}course.html#${f.id}-from-${cur.id}`;
    $('#challenge').href = `https://wa.me/?text=${encodeURIComponent(`I just saw how ${cur.who} say “I’m going to Profcon”.\n\n${f.id === 'exam' ? 'Your turn.' : `Now show me how ${f.who} say it.`} Put your name on it: ${url}`)}`;
  };
  async function thumbs() { await ready; for (const d of LIST) { card(s, d, typed(), false); const x = box.querySelector(`[data-id=${d.id}] canvas`).getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(small, 0, 0, 200, 250); await new Promise((r) => setTimeout(r)); } }
  /** #law, or #law-from-medicine when a friend sent the challenge. */
  function open() {
    const [id, from] = location.hash.slice(1).split('-from-'), d = BY[id] || LIST[0], who = BY[from];
    pick(d, true); $('#dare').hidden = !who; if (who) $('#dare').textContent = `${who.one} challenged you. Put your name on it and send it back.`;
  }
  $('#friend').onchange = link;
  $('#name').oninput = () => { paint(); clearTimeout(thumbs.t); thumbs.t = setTimeout(thumbs, 500); };
  document.querySelectorAll('[data-size]').forEach((b) => (b.onclick = () => { story = b.dataset.size === 'story'; document.querySelectorAll('[data-size]').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#stage').classList.toggle('tall', story); paint(); }));
  async function make() {
    if (!typed()) { say('Add your name first.'); $('#name').focus(); return null; }
    try { localStorage.setItem('ps-sticker-name', typed()); } catch (_) { /* private mode */ }
    await paint(); const b = await new Promise((r) => cv.toBlob(r, 'image/jpeg', .94)); return new File([b], `profcon-${cur.id}-${story ? 'story' : 'post'}.jpg`, { type: 'image/jpeg' });
  }
  function keep(f) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6000); say('Saved. Now post it and tag a friend.'); }
  $('#save').onclick = async () => { const f = await make(); if (f) keep(f); };
  $('#share').onclick = async () => { const f = await make(); if (!f) return; if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (_) { /* closed the share sheet */ } } else keep(f); };
  try { $('#name').value = localStorage.getItem('ps-sticker-name') || ''; } catch (_) { /* private mode */ }
  addEventListener('hashchange', open); addEventListener('scroll', () => $('.top').classList.toggle('away', scrollY > 40), { passive: true });
  open(); thumbs();
})();
