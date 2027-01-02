// Locks programme-team/programme.txt with a PIN, for the Programme page (web/programme.js opens it in the browser).
//   node scripts/lock-programme.mjs
// The PIN is in .env as PROGRAMME_PIN. Neither the PIN nor programme-team/ is ever in the website or in git.
import { createCipheriv, createHash, pbkdf2Sync, randomBytes } from 'crypto';
import fs from 'fs';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..'), TURNS = 1000000;
const pin = (fs.readFileSync(`${root}/.env`, 'utf8').match(/^PROGRAMME_PIN=(.+)$/m)?.[1] || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
if (pin.length < 4) throw new Error('Add PROGRAMME_PIN=… to .env, 4 letters or numbers at least.');
if (pin.length < 8) console.log('Note: a PIN this short keeps visitors out, but someone who tries every number can open the file.');

// The key lets a browser that opened the programme read and change the shared ticks. It stays the same, so ticks survive a new lock.
// The API only knows its hash (lib/programme-key.json).
let env = fs.readFileSync(`${root}/.env`, 'utf8'), key = env.match(/^PROGRAMME_KEY=(.+)$/m)?.[1];
if (!key) { key = randomBytes(24).toString('base64url'); fs.writeFileSync(`${root}/.env`, `${env}${env.endsWith('\n') ? '' : '\n'}PROGRAMME_KEY=${key}\n`); }
fs.writeFileSync(`${root}/lib/programme-key.json`, `${JSON.stringify({ sha256: createHash('sha256').update(key).digest('hex') })}\n`);

const tabs = []; let day, tab, s;
fs.readFileSync(`${root}/programme-team/programme.txt`, 'utf8').split('\n').forEach((raw, i) => {
  const line = raw.trim(), mark = line[0], [a, b = ''] = line.slice(1).split('|').map((x) => x.trim());
  if (!line || mark === '#') return;
  if (mark === '@') { tabs.push(tab = { name: a, title: b, days: [] }); day = s = null; }
  else if (mark === '+') { tab.days.push(day = { date: a, text: b, sessions: [] }); s = null; }
  else if (mark === '>') {
    const [from, to] = a.split('-').map((x) => Date.parse(`${day.date}T${x}:00Z`) / 1000);          // India clock times, stored as if UTC
    if (!(to > from)) throw new Error(`Line ${i + 1}: the time is not right: ${line}`);
    day.sessions.push(s = { start: from, end: to, tag: b, title: '', lines: [] });
  } else if (mark === '=') s.title = line.slice(1).trim();
  else {
    const at = line.indexOf(': ');
    if (at < 1 || !s) throw new Error(`Line ${i + 1} needs "Label: text": ${line}`);
    s.lines.push([line.slice(0, at), line.slice(at + 2).trim()]);
  }
});
const salt = randomBytes(16), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', pbkdf2Sync(pin, salt, TURNS, 32, 'sha256'), iv);
const body = Buffer.concat([c.update(JSON.stringify({ key, tabs })), c.final(), c.getAuthTag()]);
fs.writeFileSync(`${root}/web/programme.locked`, Buffer.concat([salt, iv, body]));                    // salt 16, iv 12, then the JSON
const all = tabs.flatMap((t) => t.days.flatMap((d) => d.sessions));
console.log(`${all.length} sessions and ${all.reduce((n, x) => n + x.lines.length, 0)} lines locked in web/programme.locked`);
