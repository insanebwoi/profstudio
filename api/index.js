// ProfStudio on Vercel: one serverless function for the whole API.
// The face index (site-data/) is bundled with this function only — it is never a public file.
//
// Environment variables (Vercel → Settings → Environment Variables):
//   PROFSTUDIO_PASS     team password (team login is off until it is set)
//   PROFSTUDIO_USER     team username (default "profcon")
//   PROFSTUDIO_SECRET   optional: signs logins and share links (default: derived from the password)
//   KV_REST_API_URL + KV_REST_API_TOKEN   (or UPSTASH_REDIS_REST_URL + _TOKEN): an Upstash Redis
//       database from Vercel → Storage. Turns on "Notify me", "Hide me" and the usage dashboard.
//
// Public visitors can only scan (a face code, never a photo), open share links and use the
// attendee features; everything else needs the team login.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const PROG = require('../lib/programme-key.json');        // made by scripts/lock-programme.mjs
const live = require('../lib/live.js');                 // online sessions (LiveKit)

const DATA = path.join(process.cwd(), 'site-data');
const COOKIE = 'ps_session';
const SESSION_DAYS = 30;
const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const P = 'ps:';                        // key prefix in the shared Redis database
let DB = null;

function load() {
  if (DB) return DB;
  const idx = JSON.parse(fs.readFileSync(path.join(DATA, 'index.json'), 'utf8'));
  const n = idx.faces.id.length;
  const read = (file) => {
    const buf = fs.readFileSync(path.join(DATA, file));
    const q = new Int8Array(buf.buffer, buf.byteOffset, n * 512);
    const sc = new Float32Array(buf.buffer.slice(buf.byteOffset + n * 512, buf.byteOffset + n * 512 + n * 4));
    const out = new Float32Array(n * 512);
    for (let i = 0; i < n; i++) { const k = sc[i] / 127; for (let j = 0; j < 512; j++) out[i * 512 + j] = q[i * 512 + j] * k; }
    return out;
  };
  const cols = idx.pcols;
  const photos = new Map(idx.photos.map((p) => { const o = {}; cols.forEach((c, i) => (o[c] = p[i])); return [o.id, o]; }));
  const row = new Map(idx.faces.id.map((f, i) => [f, i]));
  const usable = new Uint8Array(n), penalty = new Float32Array(n), minor = new Uint8Array(n);
  const st = idx.settings || {};
  for (let i = 0; i < n; i++) {
    usable[i] = idx.faces.size[i] >= idx.cfg.min_size && idx.faces.score[i] >= 0.5 ? 1 : 0;
    penalty[i] = idx.faces.size[i] < idx.cfg.small_face ? 0.06 : 0;
    const age = idx.faces.age ? idx.faces.age[i] : -1;
    minor[i] = st.hide_minors !== false && age >= 0 && age < (idx.cfg.minor_age || 14) ? 1 : 0;
  }
  const byName = new Map();
  for (const p of idx.persons) if (p.name) byName.set(p.name, p.id);
  DB = { idx, n, R: read('emb_r.bin'), Sm: read('emb_s.bin'), photos, row, usable, penalty, minor, byName, credits: st.credits || {} };
  return DB;
}

// ---------------------------------------------------------------- maths
function dotAll(M, n, q) {
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) { let d = 0; const o = i * 512; for (let j = 0; j < 512; j++) d += M[o + j] * q[j]; s[i] = d; }
  return s;
}
function norm(q) { let s = 0; for (let j = 0; j < q.length; j++) s += q[j] * q[j]; s = Math.sqrt(s) || 1; for (let j = 0; j < q.length; j++) q[j] /= s; return q; }
function meanOf(M, rows) {
  const q = new Float32Array(512);
  for (const i of rows) for (let j = 0; j < 512; j++) q[j] += M[i * 512 + j];
  return norm(q);
}
function topRows(s, ok, thr, k) {
  const r = [];
  for (let i = 0; i < s.length; i++) if (ok[i] && s[i] >= thr) r.push(i);
  return r.sort((a, b) => s[b] - s[a]).slice(0, k);
}
function scores(db, q) {                                  // accurate model + query expansion
  const s = dotAll(db.R, db.n, q);
  const strong = topRows(s, db.usable, 0.55, 24);
  if (strong.length >= 2) {
    const q2 = meanOf(db.R, strong);
    for (let j = 0; j < 512; j++) q2[j] += q[j];
    norm(q2);
    const s2 = dotAll(db.R, db.n, q2);
    for (let i = 0; i < db.n; i++) s[i] = Math.max(s[i], s2[i] * 0.97);
  }
  return s;
}
function scoresSmall(db, q) {                             // phone selfie (small model)
  const s = dotAll(db.Sm, db.n, q);
  const out = new Float32Array(db.n);
  for (let i = 0; i < db.n; i++) out[i] = s[i] - db.idx.cfg.small_shift;
  const strong = topRows(s, db.usable, db.idx.cfg.small_anchor, 12);
  if (strong.length) {
    const s2 = dotAll(db.R, db.n, meanOf(db.R, strong));
    for (let i = 0; i < db.n; i++) out[i] = Math.max(out[i], s2[i] * 0.95);
  }
  return out;
}
function match(db, s, thr, excludePhoto, excludeFace, blocked) {
  const F = db.idx.faces, idx = [];
  for (let i = 0; i < db.n; i++) {
    if (!db.usable[i] || s[i] < thr + db.penalty[i] || F.id[i] === excludeFace) continue;
    if (blocked && blocked[i]) continue;
    idx.push(i);
  }
  idx.sort((a, b) => s[b] - s[a]);
  const seen = new Set(), out = [];
  for (const i of idx) {
    const p = F.photo[i];
    if (seen.has(p) || p === excludePhoto) continue;
    seen.add(p);
    out.push({ photo: p, face: F.id[i], box: F.box[i], score: Math.round(s[i] * 1000) / 1000 });
  }
  return out;
}
function together(lists) {                               // photos every list has
  if (!lists.length) return [];
  const best = new Map();
  lists.forEach((ms) => ms.forEach((r) => best.set(r.photo, Math.min(best.get(r.photo) ?? 1, r.score))));
  const sets = lists.map((ms) => new Set(ms.map((r) => r.photo)));
  return [...best.keys()].filter((p) => sets.every((s) => s.has(p)))
    .map((p) => ({ photo: p, score: best.get(p) })).sort((x, y) => y.score - x.score);
}

// ---------------------------------------------------------------- shaping
function creditFor(db, folder) {
  let best = null;
  for (const [f, name] of Object.entries(db.credits)) {
    if (name && (folder === f || (folder || '').startsWith(`${f}/`)) && (!best || f.length > best[0].length)) best = [f, name];
  }
  return best ? best[1] : null;
}
function pub(db, p) {
  return { id: p.id, w: p.w, h: p.h, name: p.name, folder: p.folder, taken: p.taken, nfaces: p.nfaces, link: p.link,
    tags: p.tags || [], grp: p.grp, best: p.best, blur: p.blur, q: p.q, credit: creditFor(db, p.folder),
    u: `https://lh3.googleusercontent.com/d/${p.key}=s`, o: `https://lh3.googleusercontent.com/d/${p.key}=s0` };
}
const PUBLIC_MAX = 400;
const HIGHLIGHTS_MAX = 120;
// highlights: the Studio's picks (in site-data), plus changes the team made on the website (storage)
async function highlightIds(db) {
  let ids = ((db.idx.settings || {}).highlights || []).filter((i) => db.photos.has(i));
  if (hasKV()) {
    try {
      const [add, del] = await kv([['SMEMBERS', `${P}hl:add`], ['SMEMBERS', `${P}hl:del`]]);
      const d = new Set((del || []).map(Number));
      ids = [...(add || []).map(Number).filter((i) => db.photos.has(i) && !ids.includes(i)).sort((x, y) => y - x), ...ids].filter((i) => !d.has(i));
    } catch (_) { /* fall back to the Studio's picks */ }
  }
  return ids.slice(0, HIGHLIGHTS_MAX);
}                                  // a public answer never holds more photos than this
// what the public may see of a photo: no Drive link (that page could lead to the folder)
const publicItems = (items) => items.slice(0, PUBLIC_MAX).map(({ link, ...rest }) => rest);
const withPhotos = (db, ms) => ms.filter((m) => db.photos.has(m.photo)).map((m) => ({ ...pub(db, db.photos.get(m.photo)), ...m }));
const level = (db, lv) => db.idx.cfg.levels[lv] ?? db.idx.cfg.levels.balanced;
function faceOut(db, i) {
  const F = db.idx.faces, pid = F.person[i];
  const person = pid ? db.idx.persons.find((p) => p.id === pid) : null;
  return { id: F.id[i], box: F.box[i], score: F.score[i], size: F.size[i], person: pid || null,
    name: person ? person.name : null, usable: !!db.usable[i] };
}
function cover(db, faceId) {
  const i = db.row.get(faceId);
  if (i == null) return null;
  const p = pub(db, db.photos.get(db.idx.faces.photo[i]));
  return { u: p.u, w: p.w, h: p.h, box: db.idx.faces.box[i] };
}
function personPhotos(db, pid) {
  const F = db.idx.faces, best = new Map();
  for (let i = 0; i < db.n; i++) if (F.person[i] === pid && (!best.has(F.photo[i]) || F.size[i] > F.size[best.get(F.photo[i])])) best.set(F.photo[i], i);
  return [...best].map(([photo, i]) => ({ photo, face: F.id[i], box: F.box[i], score: 1 }));
}

// ---------------------------------------------------------------- auth + signed links
const b64 = (b) => Buffer.from(b).toString('base64url');
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest();
function makeSession(user, secret) {
  const body = `${user}|${Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400}`;
  return `${b64(body)}.${hmac(secret, body).toString('base64url')}`;
}
function checkSession(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [b, s] = token.split('.');
  let body;
  try { body = Buffer.from(b, 'base64url').toString(); } catch (_) { return null; }
  const good = hmac(secret, body), sig = Buffer.from(s, 'base64url');
  if (sig.length !== good.length || !crypto.timingSafeEqual(sig, good)) return null;
  const [user, exp] = body.split('|');
  return +exp > Date.now() / 1000 ? user : null;
}
function signShare(obj, secret) {
  const body = Buffer.from(JSON.stringify(obj));
  return `${b64(body)}.${b64(hmac(secret, Buffer.concat([Buffer.from('share|'), body])).subarray(0, 12))}`;
}
function readShare(token, secret) {
  try {
    const [b, s] = String(token).split('.');
    const body = Buffer.from(b, 'base64url');
    const good = hmac(secret, Buffer.concat([Buffer.from('share|'), body])).subarray(0, 12);
    const sig = Buffer.from(s, 'base64url');
    if (sig.length !== good.length || !crypto.timingSafeEqual(sig, good)) return null;
    return JSON.parse(body.toString());
  } catch (_) { return null; }
}
const packIds = (ids) => { let last = 0; return [...new Set(ids.map(Number))].sort((a, b) => a - b).map((i) => { const g = i - last; last = i; return g; }); };
const unpackIds = (gaps) => { let last = 0; return (gaps || []).map((g) => (last += +g)); };
function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
function authConfig() {
  const user = process.env.PROFSTUDIO_USER || 'profcon';
  const pass = process.env.PROFSTUDIO_PASS || '';
  // without its own secret, sessions and links are signed with a key derived from the password
  const secret = process.env.PROFSTUDIO_SECRET || (pass ? crypto.createHash('sha256').update(`ps|${pass}`).digest('hex') : '');
  return { user, pass, secret };
}
function verify(a, user, pass) {
  if (!a.pass) return false;                              // team login switched off until a password is set
  const h = (x) => crypto.createHash('sha256').update(String(x)).digest();
  const okU = String(user).trim().toLowerCase() === a.user.toLowerCase();
  const okP = crypto.timingSafeEqual(h(pass), h(a.pass));
  return okU && okP;
}

// ---------------------------------------------------------------- storage (Upstash Redis over HTTPS)
const hasKV = () => !!(KV_URL && KV_TOKEN);
async function kv(cmds) {                                 // [[cmd, ...args], ...] → results
  const r = await fetch(`${KV_URL.replace(/\/$/, '')}/pipeline`, {
    method: 'POST', headers: { authorization: `Bearer ${KV_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify(cmds.map((c) => c.map(String))),
  });
  if (!r.ok) throw new Error(`storage ${r.status}`);
  const out = await r.json();
  return out.map((x) => x.result);
}
const kv1 = async (...cmd) => (await kv([cmd]))[0];
const MEM = new Map();                                    // rate limits when there is no storage
async function limited(bucket, ip, max, seconds) {
  const win = Math.floor(Date.now() / 1000 / seconds);
  const key = `${P}rl:${bucket}:${ip}:${win}`;
  if (hasKV()) {
    try { const [n] = await kv([['INCR', key], ['EXPIRE', key, seconds]]); return n > max; } catch (_) { /* fall through */ }
  }
  const n = (MEM.get(key) || 0) + 1;
  MEM.set(key, n);
  if (MEM.size > 5000) MEM.clear();
  return n > max;
}
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);   // event days in IST
async function count(fields, ids) {
  if (!hasKV()) return;
  const key = `${P}st:${today()}`;
  const cmds = Object.entries(fields).map(([f, v]) => ['HINCRBY', key, f, v]);
  cmds.push(['EXPIRE', key, 200 * 86400]);
  for (const id of ids || []) cmds.push(['ZINCRBY', `${P}pop`, 1, id]);
  try { await kv(cmds); } catch (_) { /* stats must never break the site */ }
}
// face codes kept for Notify me / Hide me: int8 + scale, base64
const packEmb = (e) => { const m = Math.max(...e.map(Math.abs)) || 1; const q = Int8Array.from(e, (v) => Math.round((v / m) * 127)); return `${m}:${Buffer.from(q.buffer, q.byteOffset, q.length).toString('base64')}`; };
const unpackEmb = (s) => {
  const [m, b] = s.split(':');
  const buf = Buffer.from(b, 'base64');                   // small Buffers share one memory pool: mind the offset
  const q = new Int8Array(buf.buffer, buf.byteOffset, buf.length);
  return norm(Float32Array.from(q, (v) => (v / 127) * +m));
};
let HID = { at: 0, list: [], mask: null };
async function hiddenMask(db) {                           // faces of people who asked to be hidden
  if (!hasKV()) return null;
  if (Date.now() - HID.at < 30e3) return HID.mask;
  try {
    const all = await kv1('HVALS', `${P}hidden`) || [];
    const list = all.map((x) => JSON.parse(x));
    const mask = new Uint8Array(db.n);
    for (const h of list) {
      const s = scoresSmall(db, unpackEmb(h.emb));
      for (let i = 0; i < db.n; i++) if (s[i] >= db.idx.cfg.levels.loose + db.penalty[i]) mask[i] = 1;
    }
    HID = { at: Date.now(), list, mask: list.length ? mask : null };
  } catch (_) { HID.at = Date.now(); }
  return HID.mask;
}
function publicMask(db, hidden) {
  if (!hidden) return db.minor;
  const m = new Uint8Array(db.n);
  for (let i = 0; i < db.n; i++) m[i] = db.minor[i] || hidden[i];
  return m;
}
function faceCodes(b) {
  const raw = Array.isArray(b.embs) ? b.embs.slice(0, 4) : (b.emb ? [b.emb] : []);
  if (!raw.length) return null;
  const qs = [];
  for (const e of raw) {
    if (!Array.isArray(e) || e.length !== 512 || !e.every(Number.isFinite)) return null;
    qs.push(norm(Float32Array.from(e)));
  }
  return qs;
}
function publicSearch(db, qs, lv, mask) {
  const t = level(db, lv);
  const lists = qs.map((q) => match(db, scoresSmall(db, q), t, null, null, mask));
  return (lists.length === 1 ? lists[0] : together(lists)).slice(0, 400);
}
function contactOf(raw) {
  const c = String(raw || '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c) && c.length <= 120) return { kind: 'email', contact: c.toLowerCase() };
  let d = c.replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1); else if (d.length === 10) d = `91${d}`;   // Indian numbers without +91
  if (/^\d{10,15}$/.test(d)) return { kind: 'wa', contact: d };
  return null;
}

// ---------------------------------------------------------------- handler
function send(res, code, obj, headers = {}) {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(obj));
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (_) { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch (_) { return {}; }
}
const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();

module.exports = async (req, res) => {
  const db = load();
  const a = authConfig();
  const url = new URL(req.url, 'http://x');
  const route = (url.searchParams.get('path') || url.pathname.replace(/^\/api\/?/, '')).replace(/\/$/, '');
  const q = url.searchParams;
  const team = !!(a.secret && checkSession(cookies(req)[COOKIE], a.secret));
  const parts = route.split('/');
  const ip = clientIp(req);
  const M = req.method;
  try {
    if (parts[0] === 'live' && await live.handle({ req, res, route, parts, q, team, a, ip, send, body, limited, hasKV, kv, kv1, P, signShare, readShare })) return;
    // ------------------------------------------------ public
    if (route === 'status') {
      const st = db.idx.settings || {};
      return send(res, 200, { mode: 'cloud', team, admin: false, event: db.idx.event, indexed: db.photos.size, faces: db.n,
        settings: { site_url: st.site_url || '', hide_minors: st.hide_minors !== false, credits: st.credits || {}, schedule: team ? st.schedule || [] : [],
          links: st.links || {}, about: st.about || '' },
        tags: db.idx.tags || [], tag_words: db.idx.tag_words || [],
        features: { share: !!a.secret, notify: hasKV(), hide: hasKV(), stats: hasKV(), feedback: hasKV(), ticks: hasKV(), live: live.enabled() && !!a.secret },
        ...(team ? { photos: db.photos.size, people: db.idx.persons.length, generated: db.idx.generated } : {}) });
    }
    if (route === 'login' && M === 'POST') {
      if (await limited('login', ip, 10, 600)) return send(res, 429, { detail: 'Too many tries. Wait a few minutes.' });
      const b = await body(req);
      if (!verify(a, b.user || '', b.password || '')) {
        await new Promise((r) => setTimeout(r, 700));
        return send(res, 401, { detail: a.pass ? 'Wrong username or password.' : 'Team login is not set up yet (add PROFSTUDIO_PASS in Vercel).' });
      }
      return send(res, 200, { ok: true }, { 'set-cookie': `${COOKIE}=${makeSession(a.user, a.secret)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` });
    }
    if (route === 'logout') return send(res, 200, { ok: true }, { 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });

    if (route === 'scan' && M === 'POST') {
      if (!team && await limited('scan', ip, 40, 600)) return send(res, 429, { detail: 'Too many scans from this phone. Try again in a few minutes.' });
      const b = await body(req);
      const qs = faceCodes(b);
      if (!qs) return send(res, 400, { detail: 'Bad face data.' });
      const ms = publicSearch(db, qs, b.lv, publicMask(db, await hiddenMask(db)));
      const items = publicItems(withPhotos(db, ms));
      await count({ scan: 1, [items.length ? 'found' : 'nomatch']: 1, ...(qs.length > 1 ? { friends: 1 } : {}) });
      return send(res, 200, { matches: items, share: a.secret && items.length ? signShare({ i: packIds(items.map((i) => i.id)) }, a.secret) : null });
    }
    if (route === 'shared') {
      const obj = a.secret && readShare(q.get('t') || '', a.secret);
      if (!obj) return send(res, 404, { detail: 'This link is not valid.' });
      let ms;
      if (obj.n) { const pid = db.byName.get(obj.n); ms = pid ? personPhotos(db, pid) : []; }
      else ms = unpackIds(obj.i).map((photo) => ({ photo }));
      return send(res, 200, { title: obj.t || '', items: publicItems(withPhotos(db, ms.slice(0, PUBLIC_MAX))) });
    }
    if (route === 'highlights' && M === 'GET') {           // the public album the team picked
      return send(res, 200, { items: publicItems(withPhotos(db, (await highlightIds(db)).map((photo) => ({ photo })))) });
    }
    if (route === 'ticks' && M === 'POST') {                // the programme's ticks, shared by everyone who opened it with the PIN
      if (!hasKV()) return send(res, 501, { detail: 'Not available yet.' });
      const b = await body(req);
      const sum = crypto.createHash('sha256').update(String(b.key || '')).digest();
      if (!crypto.timingSafeEqual(sum, Buffer.from(PROG.sha256, 'hex'))) return send(res, 403, { detail: 'Open the programme again.' });
      const set = Object.entries(b.set && typeof b.set === 'object' ? b.set : {}).filter(([k]) => /^\d-\d{10}-\d$/.test(k)).slice(0, 100);
      if (set.length && await limited('ticks', ip, 300, 600)) return send(res, 429, { detail: 'Too many changes. Wait a few minutes.' });
      const flat = (await kv([...(set.length ? [['HSET', `${P}ticks`, ...set.flatMap(([k, v]) => [k, v ? 1 : 0])]] : []), ['HGETALL', `${P}ticks`]])).pop() || [];
      const ticks = {};
      for (let i = 0; i < flat.length; i += 2) ticks[flat[i]] = flat[i + 1] === '1';
      return send(res, 200, { ticks });
    }
    if (route === 'feedback' && M === 'POST') {             // rate the event
      if (!hasKV()) return send(res, 501, { detail: 'Not available yet.' });
      if (await limited('feedback', ip, 4, 3600)) return send(res, 429, { detail: 'Thank you! You already sent feedback.' });
      const b = await body(req);
      const rating = Math.round(+b.rating);
      if (!(rating >= 1 && rating <= 5)) return send(res, 400, { detail: 'Pick 1 to 5 stars.' });
      const fb = { rating, text: String(b.text || '').trim().slice(0, 600), name: String(b.name || '').trim().slice(0, 60),
        lang: b.lang === 'ml' ? 'ml' : 'en', at: Date.now() };
      await kv([['LPUSH', `${P}fb`, JSON.stringify(fb)], ['LTRIM', `${P}fb`, 0, 4999]]);
      await count({ feedback: 1 });
      return send(res, 200, { ok: true });
    }
    if (route === 'hit' && M === 'POST') {                // usage counters: downloads, cards, shares
      const b = await body(req);
      const k = ['download', 'card', 'share', 'visit', 'reel', 'frame', 'live'].includes(b.k) ? b.k : null;
      if (!k || await limited('hit', ip, 120, 600)) return send(res, 200, { ok: true });
      const ids = (Array.isArray(b.ids) ? b.ids : []).filter((i) => db.photos.has(+i)).slice(0, 100);
      await count({ [k]: Math.max(1, ids.length) }, k === 'download' ? ids : []);
      return send(res, 200, { ok: true });
    }
    if (route === 'notify' && M === 'POST') {             // tell me when new photos of me arrive
      if (!hasKV()) return send(res, 501, { detail: 'Not available yet.' });
      if (await limited('notify', ip, 6, 3600)) return send(res, 429, { detail: 'Too many requests. Try again later.' });
      const b = await body(req);
      const qs = faceCodes(b), c = contactOf(b.contact);
      if (!qs || qs.length !== 1) return send(res, 400, { detail: 'Bad face data.' });
      if (!c) return send(res, 400, { detail: 'Enter a WhatsApp number or an email address.' });
      if (b.consent !== true) return send(res, 400, { detail: 'Please agree first.' });
      if ((await kv1('HLEN', `${P}subs`)) >= 5000) return send(res, 503, { detail: 'The list is full.' });
      const known = publicSearch(db, qs, b.lv, db.minor).map((m) => m.photo);
      const id = crypto.randomBytes(6).toString('base64url');
      const sub = { id, ...c, emb: packEmb([...qs[0]]), lv: ['strict', 'balanced', 'loose'].includes(b.lv) ? b.lv : 'balanced',
        known: packIds(known), created: Date.now(), sent: 0, lang: b.lang === 'ml' ? 'ml' : 'en' };
      await kv([['HSET', `${P}subs`, id, JSON.stringify(sub)]]);
      await count({ notify: 1 });
      return send(res, 200, { ok: true });
    }
    if (route === 'unsubscribe' && M === 'POST') {
      if (!hasKV()) return send(res, 501, { detail: 'Not available.' });
      if (await limited('unsub', ip, 10, 3600)) return send(res, 429, { detail: 'Too many requests.' });
      const c = contactOf((await body(req)).contact);
      if (!c) return send(res, 400, { detail: 'Enter the number or email you used.' });
      const all = (await kv1('HVALS', `${P}subs`)) || [];
      const ids = all.map((x) => JSON.parse(x)).filter((s) => s.contact === c.contact).map((s) => s.id);
      if (ids.length) await kv1('HDEL', `${P}subs`, ...ids);
      return send(res, 200, { ok: true, removed: ids.length });
    }
    if (route === 'hide' && M === 'POST') {               // keep my face out of public search
      if (!hasKV()) return send(res, 501, { detail: 'Not available yet.' });
      if (await limited('hide', ip, 5, 3600)) return send(res, 429, { detail: 'Too many requests. Try again later.' });
      const qs = faceCodes(await body(req));
      if (!qs || qs.length !== 1) return send(res, 400, { detail: 'Bad face data.' });
      const id = crypto.randomBytes(6).toString('base64url');
      await kv1('HSET', `${P}hidden`, id, JSON.stringify({ id, emb: packEmb([...qs[0]]), created: Date.now() }));
      HID.at = 0;
      await count({ hide: 1 });
      return send(res, 200, { ok: true });
    }

    if (!team) return send(res, 401, { detail: 'Team login needed.' });

    // ------------------------------------------------ team
    if (route === 'photos') {
      let items = [...db.photos.values()].map((p) => pub(db, p));
      const folder = q.get('folder'), faces = q.get('faces');
      if (folder) items = items.filter((p) => p.folder === folder);
      if (faces === 'with') items = items.filter((p) => p.nfaces > 0);
      if (faces === 'group') items = items.filter((p) => p.nfaces >= 4);
      items.sort((x, y) => (y.taken || 0) - (x.taken || 0) || y.id - x.id);
      const off = +q.get('offset') || 0, lim = Math.min(2000, +q.get('limit') || 120);
      return send(res, 200, { total: items.length, items: items.slice(off, off + lim) });
    }
    if (route === 'folders') {
      const c = new Map();
      for (const p of db.photos.values()) c.set(p.folder || '', (c.get(p.folder || '') || 0) + 1);
      return send(res, 200, [...c].sort().map(([folder, n]) => ({ folder, n })));
    }
    if (parts[0] === 'photo' && parts[1]) {
      const pid = +parts[1], p = db.photos.get(pid);
      if (!p) return send(res, 404, { detail: 'Not found' });
      const F = db.idx.faces, rows = [];
      for (let i = 0; i < db.n; i++) if (F.photo[i] === pid) rows.push(i);
      rows.sort((x, y) => (F.box[y][2] - F.box[y][0]) * (F.box[y][3] - F.box[y][1]) - (F.box[x][2] - F.box[x][0]) * (F.box[x][3] - F.box[x][1]));
      return send(res, 200, { ...pub(db, p), faces: rows.map((i) => faceOut(db, i)) });
    }
    if (parts[0] === 'match' && parts[1] === 'photo' && parts[2]) {
      const pid = +parts[2], t = level(db, q.get('lv'));
      if (!db.photos.has(pid)) return send(res, 404, { detail: 'Not found' });
      const F = db.idx.faces, rows = [];
      for (let i = 0; i < db.n; i++) if (F.photo[i] === pid) rows.push(i);
      rows.sort((x, y) => F.size[y] - F.size[x]);
      const people = [], lists = [];
      for (const i of rows) {
        if (!db.usable[i] || people.length >= 16) continue;
        const e = db.R.subarray(i * 512, i * 512 + 512);
        const m = match(db, scores(db, e), t, pid, F.id[i]);
        people.push({ ...faceOut(db, i), count: m.length, matches: withPhotos(db, m) });
        if (lists.length < 6 && F.size[i] >= 40) lists.push(match(db, scores(db, e), t, pid));
      }
      const tog = lists.length >= 2 ? withPhotos(db, together(lists)) : [];
      return send(res, 200, { photo: pid, people, together: tog, together_count: lists.length, all_faces: rows.length });
    }
    if (route === 'people') return send(res, 200, db.idx.persons.map((p) => ({ ...p, cover: cover(db, p.cover_face) })));
    if (parts[0] === 'people' && parts[1]) {
      const p = db.idx.persons.find((x) => x.id === +parts[1]);
      if (!p) return send(res, 404, { detail: 'Not found' });
      return send(res, 200, { ...p, cover: cover(db, p.cover_face), matches: withPhotos(db, personPhotos(db, p.id)) });
    }
    if (route === 'share' && M === 'POST') {
      if (!a.secret) return send(res, 501, { detail: 'Set PROFSTUDIO_PASS first.' });
      // share links are only ever for one person's photos: the whole gallery is never public
      const b = await body(req);
      if (b.person == null) return send(res, 400, { detail: "Share links are only for one person's photos." });
      const p = db.idx.persons.find((x) => x.id === +b.person);
      if (!p) return send(res, 404, { detail: 'Not found' });
      if (p.name) return send(res, 200, { token: signShare({ n: p.name, t: b.title || p.name }, a.secret) });
      const ids = personPhotos(db, p.id).map((m) => m.photo).slice(0, PUBLIC_MAX);
      if (!ids.length) return send(res, 400, { detail: 'No photos to share.' });
      return send(res, 200, { token: signShare({ i: packIds(ids), t: String(b.title || '').slice(0, 80) }, a.secret) });
    }

    // ------------------------------------------------ dashboard (needs storage)
    if (route === 'highlights' && M === 'POST') {           // team: add or remove a highlight
      if (!hasKV()) return send(res, 501, { detail: 'On the website, highlights are picked in the Studio on the Mac (or connect storage).' });
      const b = await body(req);
      const id = +b.id;
      if (!db.photos.has(id)) return send(res, 404, { detail: 'Not found' });
      if (b.on && (await highlightIds(db)).length >= HIGHLIGHTS_MAX) return send(res, 400, { detail: `Highlights hold up to ${HIGHLIGHTS_MAX} photos.` });
      await kv(b.on ? [['SADD', `${P}hl:add`, id], ['SREM', `${P}hl:del`, id]] : [['SADD', `${P}hl:del`, id], ['SREM', `${P}hl:add`, id]]);
      return send(res, 200, { ok: true, ids: await highlightIds(db) });
    }
    if (route === 'feedback' && M === 'GET') {
      if (!hasKV()) return send(res, 200, { enabled: false, items: [] });
      const all = ((await kv1('LRANGE', `${P}fb`, 0, 4999)) || []).map((x) => JSON.parse(x));
      const dist = [0, 0, 0, 0, 0];
      all.forEach((f) => dist[f.rating - 1]++);
      return send(res, 200, { enabled: true, count: all.length, avg: all.length ? all.reduce((s2, f) => s2 + f.rating, 0) / all.length : 0,
        dist, items: all.filter((f) => f.text).slice(0, 200) });
    }
    if (route === 'stats') {
      if (!hasKV()) return send(res, 200, { enabled: false });
      const days = [];
      for (let k = 13; k >= 0; k--) days.push(new Date(Date.now() + 5.5 * 3600e3 - k * 86400e3).toISOString().slice(0, 10));
      const res2 = await kv([...days.map((d) => ['HGETALL', `${P}st:${d}`]), ['ZREVRANGE', `${P}pop`, 0, 299, 'WITHSCORES'],
        ['HLEN', `${P}subs`], ['HLEN', `${P}hidden`]]);
      const toObj = (arr) => { const o = {}; for (let i = 0; i < (arr || []).length; i += 2) o[arr[i]] = +arr[i + 1]; return o; };
      const perDay = days.map((d, i) => ({ day: d, ...toObj(res2[i]) }));
      const pop = res2[days.length] || [];
      const top = [];
      for (let i = 0; i < pop.length; i += 2) top.push({ photo: +pop[i], n: +pop[i + 1] });
      // most wanted people: downloads of photos they are in
      const F = db.idx.faces, wanted = new Map(), popBy = new Map(top.map((t) => [t.photo, t.n]));
      for (let i = 0; i < db.n; i++) { const n = popBy.get(F.photo[i]); if (n && F.person[i]) wanted.set(F.person[i], (wanted.get(F.person[i]) || 0) + n); }
      const people = [...wanted].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([pid, n]) => {
        const p = db.idx.persons.find((x) => x.id === pid); return { id: pid, name: p.name, n, cover: cover(db, p.cover_face) };
      });
      return send(res, 200, { enabled: true, days: perDay, top: withPhotos(db, top.slice(0, 12).map((t) => ({ photo: t.photo, score: t.n }))),
        people, subs: res2[days.length + 1] || 0, hidden: res2[days.length + 2] || 0 });
    }
    if (route === 'subs' && M === 'GET') {               // Notify me list, with how many new photos each has
      if (!hasKV()) return send(res, 200, { enabled: false, items: [] });
      let all = ((await kv1('HVALS', `${P}subs`)) || []).map((x) => JSON.parse(x)).sort((x, y) => y.created - x.created);
      const old = all.filter((x) => x.created < Date.now() - 90 * 86400e3);   // kept 90 days at most (as promised on the page)
      if (old.length) { await kv1('HDEL', `${P}subs`, ...old.map((x) => x.id)); all = all.filter((x) => !old.includes(x)); }
      const items = all.slice(0, 400).map((s) => {
        const now = publicSearch(db, [unpackEmb(s.emb)], s.lv, db.minor).map((m) => m.photo);
        const known = new Set(unpackIds(s.known));
        const fresh = now.filter((p) => !known.has(p)).length;
        return { id: s.id, kind: s.kind, contact: s.contact, created: s.created, sent: s.sent, lang: s.lang, total: now.length, fresh,
          token: a.secret && now.length ? signShare({ i: packIds(now) }, a.secret) : null };
      });
      return send(res, 200, { enabled: true, items, more: Math.max(0, all.length - items.length) });
    }
    if (parts[0] === 'subs' && parts[1]) {
      const raw = await kv1('HGET', `${P}subs`, parts[1]);
      if (!raw) return send(res, 404, { detail: 'Not found' });
      if (M === 'DELETE') { await kv1('HDEL', `${P}subs`, parts[1]); return send(res, 200, { ok: true }); }
      if (parts[2] === 'sent' && M === 'POST') {
        const s = JSON.parse(raw);
        s.known = packIds(publicSearch(db, [unpackEmb(s.emb)], s.lv, db.minor).map((m) => m.photo));
        s.sent = Date.now();
        await kv1('HSET', `${P}subs`, s.id, JSON.stringify(s));
        return send(res, 200, { ok: true });
      }
    }
    if (route === 'hidden' && M === 'POST') {             // team: keep a person (e.g. a child) out of public search
      if (!hasKV()) return send(res, 501, { detail: 'Connect storage first (see Dashboard).' });
      const b = await body(req);
      const F = db.idx.faces, rows = [];
      for (let i = 0; i < db.n; i++) if (F.person[i] === +b.person) rows.push(i);
      if (!rows.length) return send(res, 404, { detail: 'Not found' });
      const id = crypto.randomBytes(6).toString('base64url');
      await kv1('HSET', `${P}hidden`, id, JSON.stringify({ id, emb: packEmb([...meanOf(db.Sm, rows)]), created: Date.now(), by: 'team' }));
      HID.at = 0;
      return send(res, 200, { ok: true });
    }
    if (route === 'hidden' && M === 'GET') {
      if (!hasKV()) return send(res, 200, { enabled: false, items: [] });
      const all = ((await kv1('HVALS', `${P}hidden`)) || []).map((x) => JSON.parse(x)).sort((x, y) => y.created - x.created);
      const items = all.map((h) => {
        const s = scoresSmall(db, unpackEmb(h.emb));
        let best = -1, n = 0;
        for (let i = 0; i < db.n; i++) if (db.usable[i] && s[i] >= db.idx.cfg.levels.loose + db.penalty[i]) { n++; if (best < 0 || s[i] > s[best]) best = i; }
        return { id: h.id, created: h.created, by: h.by || 'self', faces: n, cover: best >= 0 ? cover(db, db.idx.faces.id[best]) : null };
      });
      return send(res, 200, { enabled: true, items });
    }
    if (parts[0] === 'hidden' && parts[1] && M === 'DELETE') {
      await kv1('HDEL', `${P}hidden`, parts[1]);
      HID.at = 0;
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { detail: 'Not found' });
  } catch (e) {
    console.error(e);
    return send(res, 500, { detail: 'Something went wrong.' });
  }
};
