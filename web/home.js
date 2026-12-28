/* 30th Profcon landing page. The ring is the logo's own geometry: 5 rings of 16 n's. */
(() => {
  const $ = (s) => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = ['#006838', '#009444', '#39B54A', '#8DC63F', '#D7DF23'], Y = '#FFDD00';
  const RS = [1, .666, .441, .285, .183], OFF = [2.1, 13.1, 14.6, 3.0, 15.1], R1 = 103.2, D = 245.6;
  const nPath = (s) => { const w = 37.2 * s, hh = 39.2 * s, q = 11.45 * s, ro = w / 2, ri = ro - q, a = -hh / 2, b = hh / 2 - ro;
    return `M${-ro},${a}V${b}A${ro},${ro} 0 0 0 ${ro},${b}V${a}H${ri}V${b}A${ri},${ri} 0 0 1 ${-ri},${b}V${a}Z`; };
  const seats = [];                                            // every n: ring, position, angle
  RS.forEach((s, j) => { for (let i = 0; i < 16; i++) { const d = OFF[j] + i * 22.5, a = d * Math.PI / 180; seats.push({ j, i, s, x: R1 * s * Math.cos(a), y: R1 * s * Math.sin(a), r: d + 90 }); } });
  const ring = (cx, cy, color, stamp) => RS.map((s, j) => `<g class="r" fill="${color(j)}">${seats.filter((n) => n.j === j).map((n) =>
    `<path d="${nPath(s)}" transform="translate(${cx + n.x} ${cy + n.y}) rotate(${n.r})"${stamp ? ` style="--d:${(j * .16 + ((n.i + 4) % 16) * .022).toFixed(3)}s"` : ''}/>`).join('')}</g>`).join('');

  // ------------------------------------------------ the logo, with a ring that turns as you travel
  const lock = $('#lockup');
  let rings = [];
  fetch('img/home/lockup.svg').then((r) => r.text()).then((svg) => {
    const words = new DOMParser().parseFromString(svg, 'image/svg+xml').querySelectorAll('svg > path');
    lock.innerHTML = `<svg viewBox="256 264 822 252" aria-hidden="true">${ring(380.5, 390.3, (j) => G[j], true)}${[...words].map((p) => p.outerHTML).join('')}</svg>`;
    rings = [...lock.querySelectorAll('.r')];
    layRoad();
  });
  $('#well').innerHTML = `<svg viewBox="-124 -124 248 248">${ring(0, 0, (j) => G[j])}</svg>`;
  $('#joinRing').setAttribute('viewBox', '-124 -124 248 248');
  $('#joinRing').innerHTML = ring(0, 0, (j) => ['#00713D', '#0A7D45', '#13884B', '#1C9251', '#239A55'][j]);

  // quilt tiles: one n, cropped three ways
  const tile = { up: ['#00371B', '#8DC63F', 'translate(50 50) scale(1.75)'], arc: ['#D7DF23', '#009444', 'translate(100 100) rotate(135) scale(4.4)'], side: ['#FFDD00', '#006838', 'translate(50 50) rotate(90) scale(1.75)'] };
  document.querySelectorAll('.quilt .n').forEach((el) => { const [bg, fg, tf] = tile[el.dataset.n];
    el.style.background = bg; el.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice"><path fill="${fg}" transform="${tf}" d="${nPath(1)}"/></svg>`; });

  // ------------------------------------------------ dates
  const start = new Date('2027-01-08T00:00:00+05:30'), end = new Date('2027-01-11T00:00:00+05:30'), now = Date.now();
  const left = Math.ceil((start - now) / 864e5), dl = $('#daysLeft');
  dl.textContent = left > 1 ? `${left} days to go` : left === 1 ? 'Starts tomorrow' : now < end ? 'Happening now' : '';
  dl.hidden = !dl.textContent;
  document.querySelectorAll('#stops li').forEach((li) => { if (now > new Date(`${li.dataset.day}T18:30:00+05:30`)) li.classList.add('done'); });

  // ------------------------------------------------ the road: from the ring, past every campus, to Mankada
  const road = $('#road'), jr = $('#journey');
  let way = null;
  function layRoad() {
    const lk = lock.getBoundingClientRect(), jl = jr.getBoundingClientRect().left;
    if (!lk.width) return;
    document.documentElement.style.setProperty('--edge', `${lk.left - jl + lk.width * (537.4 - 256) / 822}px`);   // text starts under the P
    const box = jr.getBoundingClientRect(), W = box.width, H = box.height;      // measured after the text has moved
    const at = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }; };
    const k = lk.width / 822, small = W < 861, th = small ? 26 : Math.min(54, W * .037);
    const x0 = lk.left - box.left + (380.5 - 256) * k, y0 = lk.top - box.top + (390.3 - 264 + 134) * k + th / 2;
    const li = [...document.querySelectorAll('#stops li')].map(at), run = li.map((r) => r.y + r.h - th * .1);
    const side = small ? 14 : Math.max((W - 1440) / 2 + 64, 64), xl = side + th / 2, xr = W - side - th / 2, g = at($('#goal .big')), gy = g.y + g.h / 2;
    const ys = [...run, gy]; let d = `M${x0} ${y0}`; const r0 = Math.min(70, th * 1.6);
    const mark = [];                                            // [path so far, page height where the traveller should be there]
    d += `V${ys[0] - r0}A${r0} ${r0} 0 0 0 ${x0 + r0} ${ys[0]}`; mark.push([d, ys[0]]);
    for (let i = 1; i < ys.length; i++) {
      const r = (ys[i] - ys[i - 1]) / 2, right = i % 2 === 1;
      d += right ? `H${xr - r}A${r} ${r} 0 0 1 ${xr - r} ${ys[i]}` : `H${xl + r}A${r} ${r} 0 0 0 ${xl + r} ${ys[i]}`;
      mark.push([d, ys[i]]);
    }
    d += `H${g.x + 4}`;
    road.setAttribute('viewBox', `0 0 ${W} ${H}`);
    road.innerHTML = `<g class="tex" transform="translate(${W * .9} ${H * .52}) scale(${W * (small ? .0074 : .0046)})" fill="#F7D000">${ring(0, 0, () => '#F7D000')}</g>
      <g fill="none" stroke-linecap="round"><path d="${d}" stroke="#EBC600" stroke-width="${th}"/><path id="done" d="${d}" stroke="#006838" stroke-width="${th}"/>
      <path d="${d}" stroke="#FFDD00" stroke-width="${Math.max(2, th * .07)}" stroke-dasharray="${th * .34} ${th * .42}" stroke-linecap="butt"/></g>
      ${li.map((r, i) => `<circle class="pin" data-y="${ys[i]}" cx="${r.x + (small ? 24 : 37)}" cy="${ys[i]}" r="${th * .3}" fill="#fff" stroke="#006838" stroke-width="${th * .13}"/>`).join('')}
      <circle id="me" r="${th * .36}" fill="#FFDD00" stroke="#00371B" stroke-width="${th * .1}"/>`;
    const line = $('#done'), L = line.getTotalLength(), probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const pts = [[0, y0], ...mark.map(([p, y]) => { probe.setAttribute('d', p); return [probe.getTotalLength(), y]; }), [L, gy + 60]];
    line.style.strokeDasharray = L;
    way = { line, me: $('#me'), L, pts, now: way ? way.now : 0 };
    way.now = Math.min(way.now, L);
    if (calm) { line.style.strokeDashoffset = 0; way.me.remove(); way = null; }
  }

  // ------------------------------------------------ theme: a feed of loose n's becomes the ring
  const words = $('.theme-text'), cv = $('#feed'), ctx = cv.getContext('2d'), th = $('#theme');
  const rnd = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const loose = seats.map((n, i) => ({ ...n, u: rnd(i + 1), v: rnd(i + 200), a: rnd(i + 400) * 360, sp: .4 + rnd(i + 600) * 1.1, z: .5 + rnd(i + 800) * .9, path: new Path2D(nPath(1)) }));
  const tone = ['#FFDD00', '#FFDD00', '#D7DF23', '#8DC63F', '#39B54A'], dull = ['#0B8A4A', '#1B9A52', '#2FA956', '#4DB25A', '#0B8A4A'];
  const mix = (a, b, t) => { const p = (c, i) => parseInt(c.substr(1 + i * 2, 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t)).join()})`; };
  function size() { const r = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
  function feed(p, t) {
    const W = cv.clientWidth, H = cv.clientHeight, small = W < 861, room = small ? words.offsetTop - 104 : 0, dia = small ? Math.max(120, Math.min(W * .84, room)) : Math.min(W * .4, H * .74), k = dia / D;
    const cx = small ? W / 2 : W * .73, cy = small ? 88 + room / 2 : H / 2;
    ctx.clearRect(0, 0, W, H);
    for (const n of loose) {
      const e0 = Math.min(1, Math.max(0, (p * 1.5 - n.j * .11 - n.i * .012) / .62)), e = e0 * e0 * (3 - 2 * e0);
      const fx = small ? n.u * W : W * (.42 + n.u * .6), fall = ((n.v * 1.3 + t * .00002 * n.sp) % 1.3) - .15, fy = fall * (small ? H * .56 : H);
      const x = fx + (cx + n.x * k - fx) * e, y = fy + (cy + n.y * k - fy) * e, ls = (small ? .62 : 1) * n.z * .95, s = ls + (n.s * k - ls) * e;
      const turn = n.r + p * 22.5 * (n.j % 2 ? -1 : 1), from = n.a + t * .004 * n.sp;
      const dr = ((turn - from + 540) % 360 + 360) % 360 - 180, r = from + dr * e;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r * Math.PI / 180); ctx.scale(s, s); ctx.fillStyle = mix(dull[n.j], tone[n.j], e); ctx.fill(n.path); ctx.restore();
    }
  }

  // ------------------------------------------------ one loop for everything that follows the scroll
  let raf = 0;
  const greens = [th, $('.join')];
  function tick(t) {
    raf = 0; let again = false;
    const vh = innerHeight, sy = scrollY;
    $('.top').classList.toggle('away', sy > (innerWidth < 861 ? 24 : jr.offsetHeight - 80));
    $('.top').classList.toggle('start', sy < 420);
    $('.top').classList.toggle('dark', greens.some((s) => { const b = s.getBoundingClientRect(); return b.top < 20 && b.bottom > (s === th ? 88 : 48); }));   // yellow button over green
    rings.forEach((g, j) => (g.style.transform = `rotate(${(j % 2 ? -1 : 1) * sy * .035}deg)`));
    if (way && sy < jr.offsetHeight) {
      const y = sy + vh * .66; let want = 0;
      for (let i = 1; i < way.pts.length; i++) { const [l0, a] = way.pts[i - 1], [l1, b] = way.pts[i]; if (y >= b) want = l1; else { if (y > a) want = l0 + (l1 - l0) * (y - a) / (b - a); break; } }
      way.now += (want - way.now) * .14; if (Math.abs(want - way.now) > .5) again = true; else way.now = want;
      way.line.style.strokeDashoffset = way.L - way.now;
      const q = way.line.getPointAtLength(way.now); way.me.setAttribute('transform', `translate(${q.x} ${q.y})`);
    }
    const r = th.getBoundingClientRect();
    if (!calm && r.top < vh && r.bottom > 0) {
      const p = Math.min(1, Math.max(0, (-r.top - vh * .1) / (r.height - vh * 1.45)));
      feed(p, t); th.style.setProperty('--a', Math.min(1, Math.max(0, 1 - (p - .3) / .14))); th.style.setProperty('--b', Math.min(1, Math.max(0, (p - .46) / .16)));
      again = true;
    }
    if (again) go();
  }
  const go = () => { raf = raf || requestAnimationFrame(tick); };
  addEventListener('scroll', go, { passive: true });
  let w = 0;
  const fit = () => { size(); if (calm) feed(1, 0); if (jr.clientWidth !== w || !way) { w = jr.clientWidth; layRoad(); } go(); };
  addEventListener('resize', fit);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { fit(); layRoad(); go(); });
  fit();
})();
