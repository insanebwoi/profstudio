// ProfStudio on Vercel: one serverless function for the whole API.
// The face index (site-data/) is bundled with this function only — it is never a public file.
// Team login comes from Vercel environment variables: PROFSTUDIO_USER, PROFSTUDIO_PASS, PROFSTUDIO_SECRET.
// Public visitors can only send a face code to /api/scan; everything else needs the team login.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA = path.join(process.cwd(), 'site-data');
const COOKIE = 'ps_session';
const SESSION_DAYS = 30;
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
  const photos = new Map(idx.photos.map((p) => [p[0], p]));
  const row = new Map(idx.faces.id.map((f, i) => [f, i]));
  const usable = new Uint8Array(n), penalty = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    usable[i] = idx.faces.size[i] >= idx.cfg.min_size && idx.faces.score[i] >= 0.5 ? 1 : 0;
    penalty[i] = idx.faces.size[i] < idx.cfg.small_face ? 0.06 : 0;
  }
  DB = { idx, n, R: read('emb_r.bin'), Sm: read('emb_s.bin'), photos, row, usable, penalty };
  return DB;
}

// ---------------------------------------------------------------- maths
function dotAll(M, n, q) {
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) { let d = 0; const o = i * 512; for (let j = 0; j < 512; j++) d += M[o + j] * q[j]; s[i] = d; }
  return s;
}
function meanOf(M, rows) {
  const q = new Float32Array(512);
  for (const i of rows) for (let j = 0; j < 512; j++) q[j] += M[i * 512 + j];
  let nrm = 0; for (let j = 0; j < 512; j++) nrm += q[j] * q[j]; nrm = Math.sqrt(nrm) || 1;
  for (let j = 0; j < 512; j++) q[j] /= nrm;
  return q;
}
function topRows(s, ok, thr, k) {
  const r = [];
  for (let i = 0; i < s.length; i++) if (ok[i] && s[i] >= thr) r.push(i);
  return r.sort((a, b) => s[b] - s[a]).slice(0, k);
}
function scores(db, q) {                                  // accurate model + query expansion
  let s = dotAll(db.R, db.n, q);
  const strong = topRows(s, db.usable, 0.55, 24);
  if (strong.length >= 2) {
    const q2 = meanOf(db.R, strong);
    for (let j = 0; j < 512; j++) q2[j] += q[j];
    let nrm = Math.hypot(...q2); for (let j = 0; j < 512; j++) q2[j] /= nrm;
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
function match(db, s, thr, excludePhoto, excludeFace) {
  const F = db.idx.faces, idx = [];
  for (let i = 0; i < db.n; i++) if (db.usable[i] && s[i] >= thr + db.penalty[i] && F.id[i] !== excludeFace) idx.push(i);
  idx.sort((a, b) => s[b] - s[a]);
  const seen = new Set(), out = [];
  for (const i of idx) {
    const p = F.photo[i];
    if (seen.has(p) || p === excludePhoto) continue;
    seen.add(p);
    out.push({ photo: p, face: F.id[i], score: Math.round(s[i] * 1000) / 1000 });
  }
  return out;
}

// ---------------------------------------------------------------- shaping
function pub(p) {
  const [id, key, w, h, name, folder, taken, nfaces, link] = p;
  return { id, w, h, name, folder, taken, nfaces, link,
    u: `https://lh3.googleusercontent.com/d/${key}=s`, o: `https://lh3.googleusercontent.com/d/${key}=s0` };
}
const withPhotos = (db, ms) => ms.filter((m) => db.photos.has(m.photo)).map((m) => ({ ...pub(db.photos.get(m.photo)), ...m }));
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
  const p = pub(db.photos.get(db.idx.faces.photo[i]));
  return { u: p.u, w: p.w, h: p.h, box: db.idx.faces.box[i] };
}

// ---------------------------------------------------------------- auth
const b64 = (b) => Buffer.from(b).toString('base64url');
function makeSession(user, secret) {
  const body = `${user}|${Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400}`;
  return `${b64(body)}.${crypto.createHmac('sha256', secret).update(body).digest('base64url')}`;
}
function checkSession(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [b, s] = token.split('.');
  let body;
  try { body = Buffer.from(b, 'base64url').toString(); } catch (_) { return null; }
  const good = crypto.createHmac('sha256', secret).update(body).digest();
  const sig = Buffer.from(s, 'base64url');
  if (sig.length !== good.length || !crypto.timingSafeEqual(sig, good)) return null;
  const [user, exp] = body.split('|');
  return +exp > Date.now() / 1000 ? user : null;
}
function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
function authConfig() {
  const user = process.env.PROFSTUDIO_USER || 'profcon';
  const pass = process.env.PROFSTUDIO_PASS || '';
  // without its own secret, sessions are signed with a key derived from the password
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

module.exports = async (req, res) => {
  const db = load();
  const a = authConfig();
  const url = new URL(req.url, 'http://x');
  const route = (url.searchParams.get('path') || url.pathname.replace(/^\/api\/?/, '')).replace(/\/$/, '');
  const q = url.searchParams;
  const team = !!(a.secret && checkSession(cookies(req)[COOKIE], a.secret));
  const parts = route.split('/');
  try {
    if (route === 'status') {
      return send(res, 200, { mode: 'cloud', team, admin: false, event: db.idx.event, indexed: db.photos.size,
        faces: db.n, ...(team ? { photos: db.photos.size, people: db.idx.persons.length, generated: db.idx.generated } : {}) });
    }
    if (route === 'login' && req.method === 'POST') {
      const b = await body(req);
      if (!verify(a, b.user || '', b.password || '')) {
        await new Promise((r) => setTimeout(r, 700));
        return send(res, 401, { detail: a.pass ? 'Wrong username or password.' : 'Team login is not set up yet (add PROFSTUDIO_PASS in Vercel).' });
      }
      return send(res, 200, { ok: true }, { 'set-cookie': `${COOKIE}=${makeSession(a.user, a.secret)}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` });
    }
    if (route === 'logout') return send(res, 200, { ok: true }, { 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
    if (route === 'scan' && req.method === 'POST') {
      const b = await body(req);
      const e = b.emb;
      if (!Array.isArray(e) || e.length !== 512 || !e.every(Number.isFinite)) return send(res, 400, { detail: 'Bad face data.' });
      const v = Float32Array.from(e); const nrm = Math.hypot(...v) || 1; for (let j = 0; j < 512; j++) v[j] /= nrm;
      return send(res, 200, { matches: withPhotos(db, match(db, scoresSmall(db, v), level(db, b.lv)).slice(0, 400)) });
    }

    if (!team) return send(res, 401, { detail: 'Team login needed.' });

    if (route === 'photos') {
      let items = [...db.photos.values()].map(pub);
      const folder = q.get('folder'), faces = q.get('faces');
      if (folder) items = items.filter((p) => p.folder === folder);
      if (faces === 'with') items = items.filter((p) => p.nfaces > 0);
      if (faces === 'group') items = items.filter((p) => p.nfaces >= 4);
      items.sort((x, y) => (y.taken || 0) - (x.taken || 0) || y.id - x.id);
      const off = +q.get('offset') || 0, lim = Math.min(500, +q.get('limit') || 120);
      return send(res, 200, { total: items.length, items: items.slice(off, off + lim) });
    }
    if (route === 'folders') {
      const c = new Map();
      for (const p of db.photos.values()) c.set(p[5] || '', (c.get(p[5] || '') || 0) + 1);
      return send(res, 200, [...c].sort().map(([folder, n]) => ({ folder, n })));
    }
    if (parts[0] === 'photo' && parts[1]) {
      const pid = +parts[1], p = db.photos.get(pid);
      if (!p) return send(res, 404, { detail: 'Not found' });
      const F = db.idx.faces, rows = [];
      for (let i = 0; i < db.n; i++) if (F.photo[i] === pid) rows.push(i);
      rows.sort((x, y) => (F.box[y][2] - F.box[y][0]) * (F.box[y][3] - F.box[y][1]) - (F.box[x][2] - F.box[x][0]) * (F.box[x][3] - F.box[x][1]));
      return send(res, 200, { ...pub(p), faces: rows.map((i) => faceOut(db, i)) });
    }
    if (parts[0] === 'match' && parts[1] === 'photo' && parts[2]) {
      const pid = +parts[2], t = level(db, q.get('lv'));
      if (!db.photos.has(pid)) return send(res, 404, { detail: 'Not found' });
      const F = db.idx.faces, rows = [];
      for (let i = 0; i < db.n; i++) if (F.photo[i] === pid) rows.push(i);
      rows.sort((x, y) => F.size[y] - F.size[x]);
      const people = [], qs = [];
      for (const i of rows) {
        if (!db.usable[i] || people.length >= 16) continue;
        const e = db.R.subarray(i * 512, i * 512 + 512);
        const m = match(db, scores(db, e), t, pid, F.id[i]);
        people.push({ ...faceOut(db, i), count: m.length, matches: withPhotos(db, m) });
        if (qs.length < 6 && F.size[i] >= 40) qs.push(e);
      }
      let together = [];
      if (qs.length >= 2) {
        const sets = qs.map((e) => match(db, scores(db, e), t, pid));
        const best = new Map();
        sets.forEach((ms) => ms.forEach((r) => best.set(r.photo, Math.min(best.get(r.photo) ?? 1, r.score))));
        const common = [...best.keys()].filter((p) => sets.every((ms) => ms.some((r) => r.photo === p)));
        together = withPhotos(db, common.map((p) => ({ photo: p, score: best.get(p) })).sort((x, y) => y.score - x.score));
      }
      return send(res, 200, { photo: pid, people, together, together_count: qs.length, all_faces: rows.length });
    }
    if (route === 'people') {
      return send(res, 200, db.idx.persons.map((p) => ({ ...p, cover: cover(db, p.cover_face) })));
    }
    if (parts[0] === 'people' && parts[1]) {
      const p = db.idx.persons.find((x) => x.id === +parts[1]);
      if (!p) return send(res, 404, { detail: 'Not found' });
      const F = db.idx.faces, best = new Map();
      for (let i = 0; i < db.n; i++) if (F.person[i] === p.id && !best.has(F.photo[i])) best.set(F.photo[i], F.id[i]);
      const ms = [...best].map(([photo, face]) => ({ photo, face, score: 1 }));
      return send(res, 200, { ...p, cover: cover(db, p.cover_face), matches: withPhotos(db, ms) });
    }
    return send(res, 404, { detail: 'Not found' });
  } catch (e) {
    console.error(e);
    return send(res, 500, { detail: 'Something went wrong.' });
  }
};
