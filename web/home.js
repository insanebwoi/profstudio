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
  $('#joinRing').setAttribute('viewBox', '-124 -124 248 248');
  $('#joinRing').innerHTML = ring(0, 0, (j) => ['#00713D', '#0A7D45', '#13884B', '#1C9251', '#239A55'][j]);

  // ------------------------------------------------ the quilt: a picture for every feature, built from the n
  const N = (x, y, s, rot, fill, more = '') => `<path fill="${fill}" d="${nPath(s)}" transform="translate(${x} ${y}) rotate(${rot})" ${more}/>`;
  const mini = (x, y, k, color, skip = -1) => `<g transform="translate(${x} ${y}) scale(${k})">${seats.filter((n) => n.j < 2 && !(n.j === 0 && n.i === skip)).map((n) => `<path fill="${color(n.j)}" d="${nPath(n.s)}" transform="translate(${n.x} ${n.y}) rotate(${n.r})"/>`).join('')}</g>`;
  const pic = {
    find: `<g class="m"><circle cx="50" cy="21" r="9.5" fill="#FFDD00"/>${N(50, 53, .92, 180, '#8DC63F')}</g>`,                    // a person: head + n
    reel: `<g class="m">${N(50, 28, .78, 180, '#006838')}${N(50, 57, .78, 0, '#006838')}<path fill="#FFDD00" d="M45 35v15l13-7.5z"/></g>`,  // two n's make a phone
    road: '<g fill="none" stroke-linecap="round"><path d="M14 22H62a15 15 0 0 1 0 30H30" stroke="#006838" stroke-width="14"/><path d="M14 22H62a15 15 0 0 1 0 30H30" stroke="#FFDD00" stroke-width="2" stroke-dasharray="5 6" stroke-linecap="butt"/></g><circle class="m" cx="30" cy="52" r="5" fill="#FFDD00" stroke="#00371B" stroke-width="2"/>',
    ring: `<g class="m">${mini(50, 41, .25, (j) => ['#FFDD00', '#8DC63F'][j])}</g>`,
    pass: `<path d="M26-4 46 22M74-4 54 22" stroke="#39B54A" stroke-width="7"/><g class="m"><rect x="45" y="17" width="10" height="11" rx="3" fill="#8DC63F"/><rect x="31" y="26" width="38" height="46" rx="7" fill="#FFDD00"/>${mini(50, 43, .105, () => '#006838')}<path d="M39 63h22" stroke="#006838" stroke-width="4" stroke-linecap="round"/></g>`,
    day: '<g class="m"><rect x="25" y="16" width="50" height="50" rx="13" fill="#FFDD00"/><text x="50" y="52.5" text-anchor="middle" font-family="All Round Gothic" font-weight="700" font-size="32" fill="#006838">08</text></g>',
    stick: `<g class="m">${N(50, 42, 1.12, 166, '#FFDD00', 'stroke="#fff" stroke-width="13" stroke-linejoin="round"')}${N(50, 42, 1.12, 166, '#FFDD00')}</g>`,
    story: `<g class="m"><rect x="30" y="8" width="40" height="64" rx="10" fill="#FFDD00"/><path d="M37 16h9M50 16h13" stroke="#006838" stroke-width="3" stroke-linecap="round"/>${mini(50, 43, .125, (j) => ['#006838', '#009444'][j])}</g>`,
  };
  [...$('#board').children].forEach((el, i) => { el.style.setProperty('--i', i); if (el.dataset.i) el.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 100 100" aria-hidden="true">${pic[el.dataset.i]}</svg>`); });
  const arcs = [...document.querySelectorAll('.arc')];
  const spin = (a) => a.style.setProperty('--r', `${parseFloat(a.style.getPropertyValue('--r')) + 90}deg`);
  arcs.forEach((a) => (a.onclick = () => spin(a)));
  if (!calm) setInterval(() => { if (!document.hidden && scrollY < innerHeight) spin(arcs[Math.floor(Math.random() * 4)]); }, 1900);

  // ------------------------------------------------ your DP, in the ring (same picture as the "Ring" design in the studio)
  const dpc = $('#dpc'), dx = dpc.getContext('2d'), dp = $('#dp');
  let face = null, pos = { x: .5, y: .35 };
  const disc = (r) => { dx.beginPath(); dx.arc(540, 540, r, 0, 7); };
  const box = (x, y, w, h, r, color) => { dx.fillStyle = color; dx.beginPath(); dx.roundRect(x, y, w, h, r); dx.fill(); };
  const label = (t, x, y, size, color, wide = 0) => {                                            // wide: as wide as the date boxes
    const font = (z) => { dx.font = `700 ${z}px "All Round Gothic", "Cooper Hewitt", system-ui, sans-serif`; };
    font(size); if (wide) { size *= wide / dx.measureText(t).width; font(size); }
    dx.textAlign = 'center'; dx.textBaseline = 'alphabetic'; dx.fillStyle = color; dx.fillText(t, x, y); return size;
  };
  const logo = new Image(); logo.src = 'img/home/lockup-yellow.svg';
  /** Logo, dates and place on a green card, placed as in the studio's "Ring" design. */
  function card() {
    box(176, 744, 728, 186, 66, Y); box(188, 756, 704, 162, 56, G[0]);
    if (logo.complete && logo.naturalWidth) dx.drawImage(logo, 227, 783, 372, 372 * logo.naturalHeight / logo.naturalWidth);
    label('2027 JANUARY', 744, 795, 37, '#fff', 218);
    ['08', '09', '10'].forEach((d, i) => { box(635 + i * 73.8, 805, 70.7, 62, 17, Y); label(d, 670.4 + i * 73.8, 854, 50, G[0]); });
    label('MALAPPURAM', 744, 903, 37, '#fff', 218);
    dx.font = '700 38px "All Round Gothic", "Cooper Hewitt", system-ui, sans-serif'; const w = dx.measureText('I’m attending').width + 74;
    box(540 - w / 2, 681, w, 70, 35, G[0]); label('I’m attending', 540, 730, 38, Y);
  }
  function drawDP() {
    dx.clearRect(0, 0, 1080, 1080); dx.fillStyle = face ? Y : '#FFF3A6'; dx.fillRect(0, 0, 1080, 1080);
    const k = 1052 / D;
    seats.forEach((n) => { dx.save(); dx.translate(540 + n.x * k, 540 + n.y * k); dx.rotate(n.r * Math.PI / 180); dx.fillStyle = G[n.j]; dx.fill(new Path2D(nPath(n.s * k))); dx.restore(); });
    if (face) { dx.fillStyle = Y; disc(366); dx.fill(); }
    dx.save(); disc(352); dx.clip();
    if (face) {
      const s = Math.max(740 / face.width, 740 / face.height), w = face.width * s, h = face.height * s;
      dx.drawImage(face, 170 - (w - 740) * pos.x, 170 - (h - 740) * pos.y, w, h);
    } else {                                                                                     // stand-in: a head and an n
      dx.fillStyle = '#CFE7C2'; dx.fillRect(0, 0, 1080, 1080); dx.fillStyle = '#006838'; dx.beginPath(); dx.arc(540, 420, 92, 0, 7); dx.fill();
      dx.translate(540, 760); dx.rotate(Math.PI); dx.fill(new Path2D(nPath(9.2)));
    }
    dx.restore();
    if (face) {
      card();
    }
  }
  const say = (m) => { let e = $('.say'); if (!e) { e = document.createElement('p'); e.className = 'say'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = m; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 3200); };
  async function usePhoto(f) {
    if (!f) return;
    try { face = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (_) { say('That file could not be opened. Try a JPG or PNG.'); return; }
    pos = { x: .5, y: .35 }; dp.classList.add('has'); $('.before').hidden = true; $('.after').hidden = false; drawDP(); storyPreview();
    // the studio picks this up, so the same photo is already in "More styles" and the reel frames
    try { await (await caches.open('ps-hand')).put('/hand', new Response(f, { headers: { 'content-type': f.type } })); } catch (_) {}
  }
  $('#file').onchange = (e) => { usePhoto(e.target.files[0]); e.target.value = ''; };
  dp.ondragover = (e) => { e.preventDefault(); dp.classList.add('over'); }; dp.ondragleave = () => dp.classList.remove('over');
  dp.ondrop = (e) => { e.preventDefault(); dp.classList.remove('over'); usePhoto(e.dataTransfer.files[0]); };
  let drag = null;
  dpc.onpointerdown = (e) => { if (face) { drag = [e.clientX, e.clientY]; dpc.setPointerCapture(e.pointerId); } };
  dpc.onpointermove = (e) => {
    if (!drag) return;
    const k = 1080 / dpc.clientWidth, s = Math.max(740 / face.width, 740 / face.height), cl = (v) => Math.min(1, Math.max(0, v)), ow = face.width * s - 740, oh = face.height * s - 740;
    if (ow > 1) pos.x = cl(pos.x - (e.clientX - drag[0]) * k / ow); if (oh > 1) pos.y = cl(pos.y - (e.clientY - drag[1]) * k / oh);
    drag = [e.clientX, e.clientY]; drawDP();
  };
  dpc.onpointerup = dpc.onpointercancel = () => { if (drag) storyPreview(); drag = null; };
  const jpg = () => new Promise((r) => dpc.toBlob(r, 'image/jpeg', .94));
  const keep = (b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-profcon-dp.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('Saved. Now set it as your DP.'); };
  $('#save').onclick = async () => keep(await jpg());
  $('#share').onclick = async () => {
    const { how, ok, file: f } = await Caption.share(jpg().then((b) => new File([b], 'my-profcon-dp.jpg', { type: 'image/jpeg' })), Caption.dp('dp-ring'), undefined, () => say('Caption copied. If it is missing, paste it.'));
    if (how === 'none') { keep(f); if (ok) say('Saved. The caption is copied.'); }
  };
  drawDP(); if (document.fonts) document.fonts.load('700 60px "All Round Gothic"', 'Days 0123').then(drawDP, () => {}); logo.decode().then(drawDP, () => {});

  // ------------------------------------------------ a card for every course
  $('#courseList').innerHTML = [['medicine', 'Medicine'], ['engineering', 'Engineering'], ['it', 'Computer science'], ['law', 'Law'], ['pharmacy', 'Pharmacy'], ['nursing', 'Nursing'], ['commerce', 'Commerce and CA'], ['teaching', 'Teaching'], ['exam', 'Any other course']]
    .map(([id, name]) => `<li><a href="course.html#${id}"><img src="img/home/course-${id}.webp" alt="" width="432" height="540" loading="lazy">${name}</a></li>`).join('');

  // ------------------------------------------------ reel frames
  $('#strip').innerHTML = [['ignite', 'Ignite'], ['theme', 'Theme'], ['ring', 'Ring'], ['wave', 'Wave'], ['speaker', 'Speaker'], ['motto', 'Right path'], ['glass', 'Glass'], ['arch', 'Arch'], ['session', 'Session']]
    .map(([id, name]) => `<li><a href="studio.html#/assets/reel-${id}"><img src="img/home/reel-${id}.webp" alt="" width="270" height="480" loading="lazy">${name}</a></li>`).join('');

  // ------------------------------------------------ Instagram stories. The first one takes your photo (the same one as the DP)
  const STORY = [['put-yourself-in', 'Put yourself in Profcon', 'Add your photo to the ring'], ['which-guided', 'What guided your day?', 'Put a poll over the two boxes'], ['which-tile', 'Which tile are you?', 'Add a question: your course?'],
    ['profcon-ready', 'Am I Profcon ready?', 'Tick your boxes, then post'], ['tag-your-gang', 'Tag your Profcon gang', 'Mention three friends']];
  // the ones that move: [look in story.js, file, name, tip, what it shows]
  const FILM = [['dp', 'change-your-dp', 'Change your DP', 'Add a link: this website', 'a Gen M profile picture flips over into a Profcon one, with a new one every day'],
    ['path', 'the-right-path', 'The right path', 'Add a link: your pass', 'a dot leaves its loop and follows one road past 8, 9 and 10 January into the Profcon ring'],
    ['pause', 'press-pause', 'Press pause', 'Post it late at night', 'an endless feed freezes and the pause sign turns into the Profcon ring'],
    ['since', 'since-1995', 'Since 1995', 'Ask: which was your first?', 'the years count up from 1995 to 2027 and build the ring of the 30th Profcon'],
    ['place', 'your-place', 'Your place', 'Mention who is coming', 'future doctors, engineers, teachers, lawyers and founders, then a ring with one place open for you'],
    ['days', 'three-days', 'Three days', 'Add a countdown', 'Friday 8, Saturday 9 and Sunday 10 January fill the screen one by one']];
  $('#storyList').innerHTML = FILM.map(([, id, name, tip, alt]) => `<li><div class="pic"><canvas class="film" width="450" height="800" role="img" aria-label="Animated story: ${alt}"></canvas><button class="btn small on" data-film aria-label="Play: ${name}">Play</button></div>
    <h3>${name}</h3><p>${tip}</p><div class="two"><button class="btn small" data-share="${id}" aria-label="Share: ${name} video">Share</button><button class="btn small line" data-save="${id}" aria-label="Save: ${name} video">Save</button></div></li>`).join('') + STORY.map(([id, name, tip], i) => `<li><div class="pic"><img src="img/stories/${id}.webp" alt="" width="450" height="800" loading="lazy">${i ? '' : '<canvas width="450" height="800" hidden aria-hidden="true"></canvas><button class="btn small on" data-pick>Add my photo</button>'}</div>
    <h3>${name}</h3><p>${tip}</p><div class="two"><button class="btn small" data-share="${i}" aria-label="Share: ${name}">Share</button><button class="btn small line" data-save="${i}" aria-label="Save: ${name}">Save</button></div></li>`).join('');
  const picOf = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
  async function myStory(cv, src) {                              // the ring in the picture is centred on 540, 985
    const back = await picOf(src), x = cv.getContext('2d'), k = cv.width / 1080, s = Math.max(592 / face.width, 592 / face.height), w = face.width * s, h = face.height * s;
    x.setTransform(k, 0, 0, k, 0, 0); x.drawImage(back, 0, 0, 1080, 1920); x.beginPath(); x.arc(540, 985, 296, 0, 7); x.clip();
    x.drawImage(face, 244 - (w - 592) * pos.x, 689 - (h - 592) * pos.y, w, h);
  }
  async function storyPreview() {
    if (!face) return;
    const cv = $('#storyList canvas:not(.film)'); cv.width = 450;             // also clears it
    try { await myStory(cv, 'img/stories/put-yourself-in.webp'); cv.hidden = false; $('#storyList [data-pick]').textContent = 'Change photo'; } catch (_) { /* the plain story stays */ }
  }
  const got = {};
  // the animated stories are drawn live (story.js) while they are on screen; an MP4 is only fetched to save or share it
  document.querySelectorAll('#storyList .film').forEach((cv, i) => {
    const film = ProfconStory(cv, FILM[i][0]), b = cv.nextElementSibling;
    let stopped = calm;                                          // less motion: a still picture until Play is pressed
    const roll = (on) => { if (on) film.play(); else film.pause(); b.textContent = film.paused ? 'Play' : 'Pause'; b.setAttribute('aria-label', `${b.textContent}: ${FILM[i][2]}`); };
    b.onclick = (e) => { e.stopPropagation(); stopped = !film.paused; roll(!stopped); };
    if (calm) film.at([6.6, 10.3, 9.8, 7.5, 9.8, 14][i]);
    new IntersectionObserver(([e]) => roll(e.isIntersecting && !stopped), { threshold: .3 }).observe(cv);
  });
  async function storyFile(i) {
    if (FILM.some((f) => f[1] === i)) {
      if (!got[i]) say('Getting your video. A moment.');
      const v = got[i] = got[i] || await fetch(`img/stories/${i}.mp4`).then((r) => { if (!r.ok) throw r; return r.blob(); });
      return new File([v], `profcon-story-${i}.mp4`, { type: 'video/mp4' });
    }
    i = +i;
    const id = STORY[i][0], src = `img/stories/${id}.jpg`; let b;
    if (!i && face) { const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; await myStory(cv, src); b = await new Promise((r) => cv.toBlob(r, 'image/jpeg', .94)); }
    else b = got[i] = got[i] || await fetch(src).then((r) => { if (!r.ok) throw r; return r.blob(); });
    return new File([b], `profcon-story-${id}.jpg`, { type: 'image/jpeg' });
  }
  const saveStory = (f) => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('Saved. Now add it to your story.'); };
  $('#storyList').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if ('pick' in b.dataset) { $('#file').click(); return; }           // a real click on a label would jump up to the hero
    b.disabled = true;
    try {
      const f = await storyFile(b.dataset.share || b.dataset.save);
      if (b.dataset.share && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else saveStory(f);
    } catch (err) {
      if (err && err.name === 'NotAllowedError') say('Ready. Tap Share once more.');      // the phone wants a fresh tap after a slow download
      else if (!err || err.name !== 'AbortError') say('Could not load the story. Check your internet and try again.');
    }
    b.disabled = false;
  });

  // ------------------------------------------------ dates
  const start = new Date('2027-01-08T00:00:00+05:30'), end = new Date('2027-01-11T00:00:00+05:30'), now = Date.now();
  const left = Math.ceil((start - now) / 864e5), dl = $('#daysLeft');
  dl.textContent = left > 1 ? `${left} days to go` : left === 1 ? 'Starts tomorrow' : now < end ? 'Happening now' : '';
  dl.hidden = !dl.textContent;
  // every stop is a point on the road; the ones behind us are small and faded, and most of them wait behind "Show more"
  const stops = $('#stops'); stops.innerHTML = Events.rows('en', true);
  stops.addEventListener('click', (e) => {
    const b = e.target.closest('.is-more button'); if (!b) return;
    stops.innerHTML = Events.rows('en', true, b.getAttribute('aria-expanded') !== 'true');
    layRoad(); go(); stops.querySelector('.is-more button').focus({ preventScroll: true });
  });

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
  const greens = [th, $('.join'), $('.reels')];
  function tick(t) {
    raf = 0; let again = false;
    const vh = innerHeight, sy = scrollY;
    $('.top').classList.toggle('away', sy > 40);
    $('.top').classList.toggle('dark', greens.some((s) => { const b = s.getBoundingClientRect(); return b.top < 20 && b.bottom > (s === th ? 88 : 48); }));   // yellow button over green
    rings.forEach((g, j) => (g.style.transform = `rotate(${(j % 2 ? -1 : 1) * (sy - jr.offsetTop) * .035}deg)`));
    const jt = jr.offsetTop;
    if (way && sy > jt - vh && sy < jt + jr.offsetHeight) {
      const y = sy - jt + vh * .66; let want = 0;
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
