// ProfStudio Live: online sessions before the event (talks, classes, Q&A).
// Video, chat and reactions run on LiveKit (WebRTC); this file only signs links and join
// passes, and does the host's moderation calls. Environment variables (Vercel):
//   LIVEKIT_URL         wss://<project>.livekit.cloud
//   LIVEKIT_API_KEY     from LiveKit Cloud → Settings → Keys
//   LIVEKIT_API_SECRET
//
// A session is a signed link (no database needed): #/live/<token>. Everyone with the link can
// watch. Viewers join as *hidden* participants: nobody sees who is watching, only the count,
// and a viewer only shows a nickname when they chat. Hosts are the team (logged in) or anyone
// with the session's separate host link (for guest speakers).
const crypto = require('crypto');

const LK_URL = (process.env.LIVEKIT_URL || '').trim();
const LK_KEY = (process.env.LIVEKIT_API_KEY || '').trim();
const LK_SECRET = (process.env.LIVEKIT_API_SECRET || '').trim();
const enabled = () => !!(LK_URL && LK_KEY && LK_SECRET);

const b64 = (b) => Buffer.from(b).toString('base64url');
function jwt(claims, ttl) {
  const now = Math.floor(Date.now() / 1000);
  const body = { iss: LK_KEY, nbf: now - 10, exp: now + ttl, ...claims };
  const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' })) + '.' + b64(JSON.stringify(body));
  return `${head}.${crypto.createHmac('sha256', LK_SECRET).update(head).digest('base64url')}`;
}
const httpUrl = () => LK_URL.replace(/^ws/, 'http').replace(/\/$/, '');
async function roomService(method, payload, room) {
  const r = await fetch(`${httpUrl()}/twirp/livekit.RoomService/${method}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${jwt({ video: { room, roomAdmin: true, roomList: true } }, 60)}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`LiveKit ${method}: ${r.status} ${text.slice(0, 160)}`);
  return text ? JSON.parse(text) : {};
}

function phoneOf(raw) {             // Indian numbers may be typed without +91
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1); else if (d.length === 11 && d.startsWith('0')) d = `91${d.slice(1)}`; else if (d.length === 10) d = `91${d}`;
  return /^\d{10,15}$/.test(d) ? d : null;
}
const cleanName = (s, fallback) => (String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30)) || fallback;
const hostKey = (secret, room) => crypto.createHmac('sha256', secret).update(`livehost|${room}`).digest('base64url').slice(0, 18);
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

/** Returns true when it answered the request. */
async function handle(c) {
  const { route, parts, req, team, a, ip, send, body, limited, hasKV, kv, kv1, P, signShare, readShare } = c;
  if (parts[0] !== 'live') return false;
  if (!enabled()) { send(c.res, 501, { detail: 'Live sessions are not set up yet (LiveKit keys in Vercel).' }); return true; }
  if (!a.secret) { send(c.res, 501, { detail: 'Set PROFSTUDIO_PASS first.' }); return true; }
  const res = c.res;
  const session = (tok) => { const s = readShare(String(tok || ''), a.secret); return s && s.live ? s : null; };
  const isHost = (s, hk) => !!(team || (hk && safeEq(hk, hostKey(a.secret, s.r))));

  // ---------------------------------------------- public: about a session, and joining it
  if (route === 'live/info') {
    const s = session(c.q.get('s'));
    if (!s) return send(res, 404, { detail: 'This live link is not valid.' }), true;
    return send(res, 200, { title: s.t, start: s.s || null, about: s.d || '', host: isHost(s, c.q.get('hk')), attendance: !!s.a }), true;
  }
  if (route === 'live/join' && req.method === 'POST') {
    if (await limited('livejoin', ip, 30, 600)) return send(res, 429, { detail: 'Too many tries. Wait a minute.' }), true;
    const b = await body(req);
    const s = session(b.s);
    if (!s) return send(res, 404, { detail: 'This live link is not valid.' }), true;
    const host = isHost(s, b.hk);
    const identity = `${host ? 'h' : 'v'}_${crypto.randomBytes(6).toString('base64url')}`;
    let name = cleanName(b.name, host ? 'Host' : `Guest ${1000 + crypto.randomInt(9000)}`);
    // attendance sessions: viewers give their name and phone (seen only by the organisers)
    let att = null;
    if (s.a && !host) {
      const phone = phoneOf(b.phone);
      if (cleanName(b.name, '').length < 2) return send(res, 400, { detail: 'name' }), true;
      if (!phone) return send(res, 400, { detail: 'phone' }), true;
      name = cleanName(b.name, '');
      att = { name, phone };
      if (hasKV()) {
        try {
          const key = `${P}att:${s.r}`;
          const old = JSON.parse((await kv1('HGET', key, phone)) || 'null');
          const now = Date.now();
          const rec = { name, phone, first: old ? old.first : now, last: now, joins: (old ? old.joins : 0) + 1 };
          await kv([['HSET', key, phone, JSON.stringify(rec)], ['EXPIRE', key, 180 * 86400]]);
        } catch (_) { /* the host's screen still collects attendance */ }
      }
    }
    const grant = host
      ? { room: s.r, roomJoin: true, canSubscribe: true, canPublish: true, canPublishData: true }
      // viewers: watch + chat, never listed to anyone (hidden)
      : { room: s.r, roomJoin: true, canSubscribe: true, canPublish: false, canPublishData: true, hidden: true };
    const token = jwt({ sub: identity, name, video: grant, metadata: JSON.stringify({ role: host ? 'host' : 'viewer' }) }, 6 * 3600);
    if (hasKV()) { try { await kv([['HINCRBY', `${P}live:${s.r}`, host ? 'hosts' : 'joins', 1], ['EXPIRE', `${P}live:${s.r}`, 90 * 86400]]); } catch (_) {} }
    return send(res, 200, { url: LK_URL, token, identity, name, role: host ? 'host' : 'viewer', title: s.t, start: s.s || null, att, attendance: !!s.a }), true;
  }

  // ---------------------------------------------- hosts: count and moderation
  if (route === 'live/admin' && req.method === 'POST') {
    const b = await body(req);
    const s = session(b.s);
    if (!s) return send(res, 404, { detail: 'This live link is not valid.' }), true;
    if (!isHost(s, b.hk)) return send(res, 403, { detail: 'Only hosts can do this.' }), true;
    const who = String(b.identity || '');
    try {
      if (b.action === 'attendance') {
        if (!hasKV()) return send(res, 200, { stored: false, items: [] }), true;
        const items = ((await kv1('HVALS', `${P}att:${s.r}`)) || []).map((x) => JSON.parse(x)).sort((x, y) => x.first - y.first);
        return send(res, 200, { stored: true, items }), true;
      }
      if (b.action === 'count') {
        const r = await roomService('ListParticipants', { room: s.r }, s.r);
        const ps = r.participants || [];
        const viewers = ps.filter((p) => String(p.identity).startsWith('v_')).length;
        if (hasKV()) { try { await kv([['HSET', `${P}live:${s.r}`, 'last', viewers], ['EXPIRE', `${P}live:${s.r}`, 90 * 86400]]); const peak = +(await kv1('HGET', `${P}live:${s.r}`, 'peak')) || 0; if (viewers > peak) await kv1('HSET', `${P}live:${s.r}`, 'peak', viewers); } catch (_) {} }
        return send(res, 200, { viewers, total: ps.length }), true;
      }
      if (!/^v_[\w-]{4,20}$/.test(who)) return send(res, 400, { detail: 'Bad participant.' }), true;
      const perm = {
        invite: { canSubscribe: true, canPublish: true, canPublishData: true, hidden: false },   // on stage: seen and heard
        uninvite: { canSubscribe: true, canPublish: false, canPublishData: true, hidden: true },
        mute: { canSubscribe: true, canPublish: false, canPublishData: false, hidden: true },     // stops their chat
      }[b.action];
      if (perm) await roomService('UpdateParticipant', { room: s.r, identity: who, permission: perm }, s.r);
      else if (b.action === 'remove') await roomService('RemoveParticipant', { room: s.r, identity: who }, s.r);
      else return send(res, 400, { detail: 'Unknown action.' }), true;
      return send(res, 200, { ok: true }), true;
    } catch (e) {
      // nobody has joined yet: the room does not exist
      if (/not.?found|does not exist|404/i.test(e.message)) return send(res, 200, b.action === 'count' ? { viewers: 0, total: 0 } : { ok: false }), true;
      throw e;
    }
  }

  // ---------------------------------------------- team: make and list sessions
  if (!team) return send(res, 401, { detail: 'Team login needed.' }), true;
  if (route === 'live/create' && req.method === 'POST') {
    const b = await body(req);
    const title = String(b.title || '').trim().slice(0, 100);
    if (!title) return send(res, 400, { detail: 'Give the session a title.' }), true;
    const start = b.start ? Math.floor(new Date(b.start).getTime() / 1000) || null : null;
    const r = `ps-${crypto.randomBytes(5).toString('hex')}`;
    const s = { live: 1, r, t: title, s: start, d: String(b.about || '').trim().slice(0, 300), ...(b.attendance ? { a: 1 } : {}) };
    const token = signShare(s, a.secret);
    const out = { token, hostKey: hostKey(a.secret, r), title, start, room: r, created: Date.now(), attendance: !!b.attendance };
    if (hasKV()) await kv1('HSET', `${P}lives`, r, JSON.stringify(out));
    return send(res, 200, { ...out, stored: hasKV() }), true;
  }
  if (route === 'live/list') {
    if (!hasKV()) return send(res, 200, { stored: false, items: [] }), true;
    const all = ((await kv1('HVALS', `${P}lives`)) || []).map((x) => JSON.parse(x)).sort((x, y) => (y.start || y.created / 1000) - (x.start || x.created / 1000));
    const st = all.length ? await kv(all.map((x) => ['HGETALL', `${P}live:${x.room}`])) : [];
    const toObj = (arr) => { const o = {}; for (let i = 0; i < (arr || []).length; i += 2) o[arr[i]] = +arr[i + 1]; return o; };
    return send(res, 200, { stored: true, items: all.map((x, i) => ({ ...x, stats: toObj(st[i]) })) }), true;
  }
  if (parts[1] === 'session' && parts[2] && req.method === 'DELETE') {
    if (hasKV()) await kv1('HDEL', `${P}lives`, parts[2]);
    return send(res, 200, { ok: true }), true;
  }
  return send(res, 404, { detail: 'Not found' }), true;
}

module.exports = { handle, enabled };
