// Makes the designers' files in web/kit/ (the page is web/design.html), and the ZIP with all of them.
//   node scripts/dev-site.js   (in another terminal)
//   node scripts/render-kit.mjs
// Needs macOS (swift, for the word outlines) , Google Chrome (PNG and PDF) and cwebp.
// Every mark comes from the real logo files in web/img. All Round Gothic and Dhikk are never put in the kit: their licences do not allow it.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..'), web = `${root}/web`, out = `${web}/kit`;
const read = (f) => fs.readFileSync(`${web}/${f}`, 'utf8');
const GREEN = '#006838', YELLOW = '#FFDD00', INK = '#1B1B1B', WHITE = '#FFFFFF', DEEP = '#00371B';
const G = [GREEN, '#009444', '#39B54A', '#8DC63F', '#D7DF23'];
fs.rmSync(out, { recursive: true, force: true });
const put = (f, data) => { fs.mkdirSync(path.dirname(`${out}/${f}`), { recursive: true }); fs.writeFileSync(`${out}/${f}`, data); };

// ------------------------------------------------------------ words as outlines (Cooper Hewitt, an open font)
const F = (w) => `${web}/fonts/CooperHewitt-${w}.${w === 'Light' ? 'woff' : 'otf'}`;
const WORDS = { month: ['Bold', '2027 JANUARY'], d8: ['Heavy', '08'], d9: ['Heavy', '09'], d10: ['Heavy', '10'], place: ['Heavy', 'MALAPPURAM'], url: ['Semibold', 'profcon.msmkerala.in/register'],
  scan: ['Book', 'SCAN TO'], reg: ['Bold', 'REGISTER'], org: ['Bold', 'MSM Keralam State Committee'], adr: ['Book', 'Mujahid Centre, 5th Floor CD Tower, Calicut-4'],
  t1: ['Light', 'BEYOND THE'], t2: ['Bold', 'ALGORITHM'], t3: ['Light', 'GUIDED BY'], t4: ['Bold', 'REVELATION'],
  m1: ['Book', 'To the'], m2: ['Bold', 'Right Goal'], m3: ['Book', 'Through the'], m4: ['Bold', 'Right Path'] };
const lines = JSON.parse(execFileSync('swift', [`${root}/scripts/outline.swift`], { input: JSON.stringify(Object.values(WORDS).map(([w, t]) => [F(w), t])), maxBuffer: 1e8 }));
const O = Object.fromEntries(Object.keys(WORDS).map((k, i) => [k, lines[i]]));
const r = (v) => +v.toFixed(3);
/** Words with their drawn left edge at x and baseline at y. Give a size, or the width they must fill. */
function word(k, x, y, { size, width, color, align = 'left' }) {
  const o = O[k], s = width ? width / o.w : size / 1000, w = o.w * s, x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  return `<path fill="${color}" transform="translate(${r(x0 - o.x * s)} ${r(y)}) scale(${r(s * 1000) / 1000})" d="${o.d}"/>`;
}
const wide = (k, size) => O[k].w * size / 1000, tall = (k, width) => O[k].h * width / O[k].w;

// ------------------------------------------------------------ marks
const inner = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const svg = (w, h, body, box = `0 0 ${w} ${h}`) => `<svg xmlns="http://www.w3.org/2000/svg" width="${r(w)}" height="${r(h)}" viewBox="${box}">${body}</svg>\n`;
const one = (body, color) => body.replace(/fill="#[0-9a-f]{6}"/gi, `fill="${color}"`);
const lock = inner(read('img/home/lockup.svg')), ring = inner(read('img/mark.svg')), msm = inner(read('img/home/msm-green.svg'));
const LOCK = { color: lock, yellow: one(lock, YELLOW), white: one(lock, WHITE) };
const at = (body, x, y, w, [bx, by, bw]) => `<g transform="translate(${r(x)} ${r(y)}) scale(${(w / bw).toFixed(6)}) translate(${-bx} ${-by})">${body}</g>`;
const LB = [256, 264, 822, 252], RB = [256.5, 266.3, 248, 248], MB = [0, 0, 3785, 2581.1];
const files = [];                                          // [name, svg, PNG width, page size of the PDF in mm]
const add = (name, s, png, mm) => { put(`${name}.svg`, s); files.push([name, s, png, mm]); };
for (const c of ['color', 'yellow', 'white']) {
  add(`logo/profcon-30-logo-${c}`, svg(822, 252, LOCK[c], LB.join(' ')), 4000);
  add(`logo/profcon-30-ring-${c}`, svg(1000, 1000, c === 'color' ? ring : one(ring, { yellow: YELLOW, white: WHITE }[c]), RB.join(' ')), 2400);
}
for (const [c, hex] of [['green', GREEN], ['white', WHITE]]) add(`logo/msm-keralam-${c}`, svg(946.25, 645.3, one(msm, hex), MB.join(' ')), 2400);

// ------------------------------------------------------------ pieces every poster needs
const round = (x, y, w, h, rad, color) => `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="${r(rad)}" fill="${color}"/>`;
/** "2027 JANUARY", 08 09 10, "MALAPPURAM", all as wide as the boxes. Returns [markup, height]. */
function dates(x, y, w, field) {
  const on = field === 'yellow', bw = w * .324, gap = w * .014, bh = bw * .88, txt = on ? INK : WHITE, mh = tall('month', w), ph = tall('place', w), sp = w * .045;
  const by = y + mh + sp, k = bh * .62 / O.d8.h * 1000;
  return [word('month', x, y + mh, { width: w, color: txt })
    + ['d8', 'd9', 'd10'].map((d, i) => round(x + i * (bw + gap), by, bw, bh, bh * .28, on ? GREEN : YELLOW) + word(d, x + i * (bw + gap) + bw / 2, by + bh * .81, { size: k, color: on ? WHITE : GREEN, align: 'center' })).join('')
    + word('place', x, by + bh + sp + ph, { width: w, color: txt }), mh + ph + bh + 2 * sp];
}
function pill(x, y, w, h, field) { const on = field === 'yellow'; return round(x, y, w, h, h / 2, on ? GREEN : YELLOW) + word('url', x + w / 2, y + h * .62, { width: w * .84, color: on ? YELLOW : GREEN, align: 'center' }); }
const qrBody = inner(read('img/qr-register.svg')), qr = (x, y, w) => at(qrBody, x, y, w, [0, 0, 35]);
function theme(x, y, k) {                                  // the tilted card: 330 x 251 before k
  const card = (dx, dy, c) => `<path fill="${c}" transform="translate(${dx} ${dy})" d="M44 0H286a44 44 0 0 1 44 44V207a44 44 0 0 1-44 44H10a10 10 0 0 1-10-10V44a44 44 0 0 1 44-44z"/>`;
  return `<g transform="translate(${x} ${y}) scale(${k}) rotate(-5 165 125)">${card(-12, -11, GREEN)}${card(0, 0, YELLOW)}${['t1', 't2', 't3', 't4'].map((t, i) => word(t, 32, 66 + i * 52, { size: i % 2 ? 50 : 45, color: INK })).join('')}</g>`;
}
function motto(x, y, size, color) {
  const sp = size * .26;
  return [['m1', 'm2'], ['m3', 'm4']].map(([a, b], i) => word(a, x, y + i * size * 1.1, { size, color }) + word(b, x + wide(a, size) + sp, y + i * size * 1.1, { size, color })).join('');
}
for (const [name, field] of [['for-light', 'yellow'], ['for-green', 'green']]) {
  const [d, h] = dates(0, 0, 600, field); add(`pieces/dates-and-place-${name}`, svg(600, h, d), 2400);
  add(`pieces/register-link-${name}`, svg(900, 108, pill(0, 0, 900, 108, field)), 2400);
  const w = Math.max(wide('m1', 100) + wide('m2', 100), wide('m3', 100) + wide('m4', 100)) + 26;
  add(`pieces/motto-${name}`, svg(w, 210, motto(0, 76, 100, field === 'yellow' ? GREEN : YELLOW)), 2400);
}
add('pieces/theme-card', svg(372, 308, theme(24, 31, 1)), 2000);
add('pieces/qr-register', svg(700, 700, qrBody, '0 0 35 35'), 2100);

// ------------------------------------------------------------ patterns: tiles that repeat without a seam
const N = 'M-18.6-19.6V1a18.6 18.6 0 0 0 37.2 0V-19.6H7.15V1a7.15 7.15 0 0 1-14.3 0V-19.6Z';
const mix = (a, b, t) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
const n = (x, y, s, deg, c) => `<path fill="${c}" d="${N}" transform="translate(${r(x)} ${r(y)}) rotate(${deg}) scale(${s})"/>`;
const TONE = { green: [GREEN, mix(GREEN, '#FFFFFF', .08)], yellow: [YELLOW, mix(YELLOW, '#FFFFFF', .42)] };
const tiles = {};
for (const c of ['green', 'yellow']) {
  const [bg, fg] = TONE[c];
  tiles[`n-${c}`] = [160, `<rect width="160" height="160" fill="${bg}"/>${n(40, 40, 1.35, 180, fg)}${n(120, 40, 1.35, 0, fg)}${n(40, 120, 1.35, 0, fg)}${n(120, 120, 1.35, 180, fg)}`];
  const ro = (x, y, w) => at(one(ring, fg), x - w / 2, y - w / 2, w, RB);
  tiles[`ring-${c}`] = [400, `<rect width="400" height="400" fill="${bg}"/>${ro(200, 200, 268)}${[[0, 0], [400, 0], [0, 400], [400, 400]].map(([x, y]) => ro(x, y, 268)).join('')}`];
}
{ // the quilt of the home page: quarter rings and n's on rounded squares
  const C = [G[0], G[1], G[2], G[3], G[4], YELLOW, DEEP];
  const arc = (bg, a, b, t) => [bg, `<g transform="rotate(${t * 90} 50 50)"><path fill="${C[a]}" d="M0 100A100 100 0 0 1 100 0V58A42 42 0 0 0 58 100Z"/><path fill="${C[b]}" d="M58 100A42 42 0 0 1 100 58V100Z"/></g>`];
  const sh = (bg, c, deg, s = 1.5) => [bg, n(50, 50, s, deg, C[c])], dot = (bg, c, d) => [bg, `<circle cx="50" cy="25" r="11" fill="${C[c]}"/>${n(50, 62, 1.1, 180, C[d])}`];
  const rg = (bg, c) => [bg, at(one(ring, C[c]), 10, 10, 80, RB)];
  const Q = [arc(4, 0, 3, 0), sh(0, 5, 180), arc(6, 2, 5, 1), rg(1, 5), dot(1, 5, 3), arc(0, 5, 6, 3), sh(3, 0, 0), arc(4, 1, 0, 2), sh(5, 0, 180), rg(6, 3), arc(5, 0, 2, 2), dot(0, 5, 4), arc(2, 6, 5, 1), dot(4, 0, 0), sh(1, 4, 0), arc(3, 0, 5, 0)];
  tiles.quilt = [432, `<defs><clipPath id="q"><rect width="100" height="100" rx="19"/></clipPath></defs><rect width="432" height="432" fill="#FFFFFF"/>${Q.map(([bg, b], i) => `<g transform="translate(${4 + i % 4 * 108} ${4 + (i >> 2) * 108})" clip-path="url(#q)"><rect width="100" height="100" fill="${C[bg]}"/>${b}</g>`).join('')}`];
}
for (const [k, [s, body]] of Object.entries(tiles)) {
  put(`patterns/${k}-tile.svg`, svg(s, s, body));
  const m = { n: 8, r: 4, q: 2 }[k[0]], defs = body.match(/<defs>.*?<\/defs>/)?.[0] || '', b = body.replace(defs, '');
  let sheet = defs; for (let i = 0; i < m * m; i++) sheet += `<g transform="translate(${i % m * s} ${(i / m | 0) * s})">${b}</g>`;
  files.push([`patterns/${k}`, svg(s * m, s * m, sheet), 2400, 0]);
}

// ------------------------------------------------------------ blank templates: the team's frame and footer, with the middle left empty
const layer = (id, body) => `<g id="${id}">${body}</g>`;
function footer(field, x, y, k) {
  const on = field === 'yellow', body = on ? INK : WHITE;
  return layer('Footer', `<g transform="translate(${x} ${y}) scale(${k})">${
    layer('Logo', at(LOCK[on ? 'color' : 'yellow'], 0, 46, 440, LB))}${
    layer('Dates', dates(620, 44, 244, field)[0])}${
    layer('Register', pill(0, 232, 446, 54, field) + word('scan', 704, 258, { size: 27, color: body, align: 'right' }) + word('reg', 704, 289, { size: 27, color: on ? body : YELLOW, align: 'right' }) + qr(728, 222, 136))}${
    layer('Organiser', word('org', 0, 324, { size: 23, color: body }) + word('adr', 0, 350, { size: 19, color: body }))}</g>`);
}
function wideFooter(field, x, y) {
  const on = field === 'yellow', body = on ? INK : WHITE;
  return layer('Footer', `<g transform="translate(${x} ${y})">${layer('Logo', at(LOCK[on ? 'color' : 'yellow'], 0, 18, 620, LB))}${layer('Dates', dates(800, 14, 260, field)[0])}${
    layer('Register', pill(1180, 20, 380, 50, field) + word('scan', 1180, 130, { size: 32, color: body }) + word('reg', 1180, 168, { size: 32, color: on ? body : YELLOW }) + qr(1592, 14, 184))}</g>`);
}
const B = 30;                                              // the colours run this far past the edge, for the printer's bleed
function template(name, W, H, top, fold, y, foot, mm) {
  const low = top === 'green' ? 'yellow' : 'green', col = { green: GREEN, yellow: YELLOW };
  const edge = { straight: `M${-B} ${y}H${W + B}`, diagonal: `M${-B} ${y + W * .035}L${W + B} ${y - W * .065}`, wave: `M${-B} ${y - W * .01}C${W * .3} ${y - W * .1} ${W * .58} ${y + W * .05} ${W + B} ${y - W * .07}` }[fold];
  const tex = TONE[top][1], rw = W * 1.15, mw = W > H ? 200 : 168, m = W > H ? 72 : 108;
  add(`templates/${name}`, svg(W, H,
    layer('Background', `<rect x="${-B}" y="${-B}" width="${W + 2 * B}" height="${H + 2 * B}" fill="${col[top]}"/>`)
    + layer('Texture', at(one(ring, tex), W * .13 - rw / 2, y * .54 - rw / 2, rw, RB))
    + layer('Bottom_field', `<path fill="${col[low]}"${fold === 'straight' ? '' : ` stroke="${WHITE}" stroke-width="${r(W * .009)}"`} d="${edge}V${H + 2 * B}H${-B}Z"/>`)
    + layer('MSM_Keralam', at(one(msm, top === 'green' ? WHITE : GREEN), W - m - mw, W > H ? 64 : H > 1700 ? 210 : 92, mw, MB)) + foot(low)), W * (mm ? 2.3 : 1), mm);
}
template('poster-4x5-straight', 1080, 1350, 'green', 'straight', 960, (f) => footer(f, 108, 960, 1));
template('poster-4x5-diagonal', 1080, 1350, 'yellow', 'diagonal', 960, (f) => footer(f, 108, 960, 1));
template('poster-4x5-wave', 1080, 1350, 'green', 'wave', 960, (f) => footer(f, 108, 960, 1));
template('square-wave', 1080, 1080, 'yellow', 'wave', 690, (f) => footer(f, 108, 690, 1));
template('story-9x16-wave', 1080, 1920, 'green', 'wave', 1290, (f) => footer(f, 108, 1284, 1));
template('a4-print-diagonal', 1080, 1080 * 297 / 210, 'yellow', 'diagonal', 1120, (f) => footer(f, 108, 1130, 1), [210, 297]);
template('screen-16x9-diagonal', 1920, 1080, 'green', 'diagonal', 742, (f) => wideFooter(f, 72, 806));

// ------------------------------------------------------------ colours, fonts, words
const COL = [['Profcon green', GREEN], ['Profcon yellow', YELLOW], ['Ring 2', G[1]], ['Ring 3', G[2]], ['Ring 4', G[3]], ['Ring 5', G[4]], ['Deep green', DEEP], ['Soft ground', '#EEF3EF'], ['Ink', INK]];
{ const blocks = COL.map(([name, hex]) => {
    const nm = Buffer.alloc((name.length + 1) * 2); [...name].forEach((c, i) => nm.writeUInt16BE(c.charCodeAt(0), i * 2));
    const b = Buffer.alloc(2 + nm.length + 4 + 12 + 2); b.writeUInt16BE(name.length + 1, 0); nm.copy(b, 2); b.write('RGB ', 2 + nm.length, 'latin1');
    [1, 3, 5].forEach((p, i) => b.writeFloatBE(parseInt(hex.slice(p, p + 2), 16) / 255, 6 + nm.length + i * 4));
    const h = Buffer.alloc(6); h.writeUInt16BE(1, 0); h.writeUInt32BE(b.length, 2); return Buffer.concat([h, b]); });
  const head = Buffer.alloc(12); head.write('ASEF', 0, 'latin1'); head.writeUInt16BE(1, 4); head.writeUInt32BE(blocks.length, 8);
  put('colours/profcon-30-colours.ase', Buffer.concat([head, ...blocks])); }
put('colours/profcon-30-colours.css', `:root {\n${COL.map(([k, h]) => `  --${k.toLowerCase().replace(/ /g, '-')}: ${h};`).join('\n')}\n}\n`);
const OFL = fs.readFileSync(`${root}/scripts/OFL.txt`, 'utf8');
const fontZip = fs.mkdtempSync(path.join(os.tmpdir(), 'ch-'));
for (const w of ['Book', 'Medium', 'Semibold', 'Bold', 'Heavy']) fs.copyFileSync(F(w), `${fontZip}/CooperHewitt-${w}.otf`);
fs.writeFileSync(`${fontZip}/OFL.txt`, OFL); fs.mkdirSync(`${out}/fonts`, { recursive: true });
execFileSync('zip', ['-9qrX', `${out}/fonts/cooper-hewitt.zip`, '.'], { cwd: fontZip }); fs.rmSync(fontZip, { recursive: true });
put('words.txt', `30TH MSM PROFCON: WORDS FOR POSTERS

Name        30th Profcon
Full name   Professional Students International Conference
Dates       8, 9, 10 January 2027
Place       Khayaal Palace, Mankada, Malappuram
Theme       Beyond the Algorithm / Guided by Revelation
Motto       To the right goal, through the right path
Register    profcon.msmkerala.in/register
Instagram   @profcon.msm
Organiser   MSM Keralam State Committee
            Mujahid Centre, 5th Floor CD Tower, Calicut-4
`);
put('READ ME.txt', `30TH MSM PROFCON DESIGN KIT
msmprofstudio.vercel.app/design.html

logo        Full logo, ring, MSM Keralam. Colour on white or yellow, yellow on green, white on photos.
pieces      Dates and place, register link, QR code, theme card, motto.
patterns    Tiles repeat without a seam. The PNG is a large sheet.
templates   The Profcon frame with an empty middle. SVG opens in layers in Illustrator, Figma, CorelDRAW and Inkscape.
frames      See-through PNG frames to put on top of a photo or a clip.
colours     Swatches for Adobe apps (.ase) and CSS.
fonts       Cooper Hewitt (open licence, included). All Round Gothic: fonts.adobe.com. Dhikk: from its maker, Font Kallos.

SVG and PDF stay sharp at any size. PNG has a see-through background.
Do not stretch, recolour or retype the logo. For Profcon work only.
`);

// ------------------------------------------------------------ PNG, PDF and the see-through frames, made in Chrome
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore' });
const nap = (ms) => new Promise((f) => setTimeout(f, ms));
try {
  let port;
  for (let i = 0; i < 80 && !port; i++) { await nap(200); try { port = fs.readFileSync(`${dir}/DevToolsActivePort`, 'utf8').split('\n')[0]; } catch { /* not yet */ } }
  const open = async (url) => {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((f) => (ws.onopen = f));
    let id = 0; const wait = {}; ws.onmessage = (m) => { const d = JSON.parse(m.data); wait[d.id]?.(d); };
    const call = async (method, params = {}) => { const d = await new Promise((f) => { wait[++id] = f; ws.send(JSON.stringify({ id, method, params })); }); if (d.error || d.result.exceptionDetails) throw new Error(JSON.stringify(d).slice(0, 500)); return d.result; };
    return { call, ev: async (expression) => (await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value };
  };
  const b64 = (u) => Buffer.from(u.split(',')[1], 'base64');
  const pngs = async () => { const p = await open('about:blank');
    for (const [name, s, w] of files) put(`${name}.png`, b64(await p.ev(`(async()=>{const i=new Image();i.src='data:image/svg+xml;base64,${Buffer.from(s).toString('base64')}';await i.decode();const k=document.createElement('canvas');k.width=${Math.round(w)};k.height=Math.round(${w}*i.naturalHeight/i.naturalWidth);k.getContext('2d').drawImage(i,0,0,k.width,k.height);return k.toDataURL('image/png')})()`))); };
  const pdfs = async () => { const p = await open('about:blank'), { frameTree } = await p.call('Page.getFrameTree');
    for (const [name, s, , mm] of files.filter((f) => f[3] !== 0)) {
      const [w, h] = mm ? mm.map((v) => v / 25.4) : [/ width="([\d.]+)"/, / height="([\d.]+)"/].map((e) => +s.match(e)[1] / 96);
      await p.call('Page.setDocumentContent', { frameId: frameTree.frame.id, html: `<style>@page{margin:0}html,body{margin:0;overflow:hidden}svg{display:block;width:${w}in;height:${h}in}</style>${s}` });
      put(`${name}.pdf`, Buffer.from((await p.call('Page.printToPDF', { paperWidth: w, paperHeight: h, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, printBackground: true, pageRanges: '1' })).data, 'base64'));
    } };
  const frames = async () => { const p = await open('http://localhost:8790/studio.html#/assets/reels'); await nap(3500);
    const ids = await p.ev(`(async()=>{window.got=null;URL.createObjectURL=(b)=>(window.got=b,'#');HTMLAnchorElement.prototype.click=function(){window.gotName=this.download};return [...document.querySelectorAll('#dpGrid .asset, #reelGrid .asset')].length})()`);
    for (let i = 0; i < ids; i++) {
      const g = await p.ev(`(async()=>{const nap=(m)=>new Promise(r=>setTimeout(r,m));got=null;document.querySelectorAll('#dpGrid .asset, #reelGrid .asset')[${i}].click();await nap(350);
        for(const f of document.querySelectorAll('#assetFields input')){f.value='\\u200b';f.dispatchEvent(new Event('input',{bubbles:true}))}await nap(150);document.querySelector('#assetPng').onclick();for(let t=0;t<40&&!got;t++)await nap(100);
        if(!got)return [document.querySelectorAll('#dpGrid .asset, #reelGrid .asset')[${i}].textContent,''];return [gotName,await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(got)})]})()`);
      const name = g[0].replace('profcon-30-', '').replace('dp-', 'photo-');
      if (!g[1]) console.log('no frame:', g[0]); else if (/^(ready-|reel-countdown)/.test(name)) continue;      // no window, or a number that changes every day
      else put(`frames/${name}`, b64(g[1]));
    } };
  await Promise.all([pngs(), pdfs(), frames()]);
} finally { const gone = new Promise((f) => chrome.on('close', f)); chrome.kill(); await gone; fs.rmSync(dir, { recursive: true, force: true }); }

const zip = 'profcon-30-design-kit.zip';
execFileSync('node', [`${root}/zip-kit.mjs`, out]);
// file sizes, for the page
const sizes = {}; const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : (sizes[path.relative(out, `${d}/${e.name}`)] = fs.statSync(`${d}/${e.name}`).size)));
walk(out); console.log(Object.keys(sizes).length, 'files;', zip, (sizes[zip] / 1048576).toFixed(1), 'MB');

// small pictures of the frames, for the page
fs.rmSync(`${web}/img/kit`, { recursive: true, force: true }); fs.mkdirSync(`${web}/img/kit`, { recursive: true });
for (const f of fs.readdirSync(`${out}/frames`)) execFileSync('cwebp', ['-quiet', '-q', '82', '-resize', '400', '0', `${out}/frames/${f}`, '-o', `${web}/img/kit/${f.replace('.png', '.webp')}`]);
