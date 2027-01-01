// Puts every font in fonts-team/ into one ZIP and locks it with a PIN, for the PIN box on web/design.html.
//   node scripts/lock-fonts.mjs          keeps the PIN in .env (FONT_PIN), or makes one the first time
//   node scripts/lock-fonts.mjs --new    makes a new PIN
// The ZIP is encrypted (AES-256). The PIN is never in the website or in git, and neither is fonts-team/.
// Only add fonts whose licence lets the team share them.
import { execFileSync } from 'child_process';
import { createCipheriv, pbkdf2Sync, randomBytes, randomInt } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

const root = path.resolve(import.meta.dirname, '..'), from = `${root}/fonts-team`, env = `${root}/.env`, TURNS = 1000000;
const clean = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
let text = fs.existsSync(env) ? fs.readFileSync(env, 'utf8') : '', pin = text.match(/^FONT_PIN=(.+)$/m)?.[1];
if (!pin || process.argv.includes('--new')) {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', c = () => abc[randomInt(abc.length)];           // no 0 O 1 I L
  pin = `${c()}${c()}${c()}${c()}-${c()}${c()}${c()}${c()}`;
  text = text.replace(/^FONT_PIN=.*\n?/m, ''); fs.writeFileSync(env, `${text}${text && !text.endsWith('\n') ? '\n' : ''}FONT_PIN=${pin}\n`);
}
if (clean(pin).length < 4) throw new Error('FONT_PIN needs at least 4 letters or numbers.');
if (clean(pin).length < 8) console.log('Note: a PIN this short can be guessed. Use --new for a strong one before adding paid fonts.');
const names = fs.readdirSync(from, { recursive: true }).filter((f) => /\.(otf|ttf)$/i.test(f));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fonts-')), zip = `${tmp}/f.zip`;
execFileSync('zip', ['-9qrX', zip, '.', '-x', '*.DS_Store'], { cwd: from });
const salt = randomBytes(16), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', pbkdf2Sync(clean(pin), salt, TURNS, 32, 'sha256'), iv);
const body = Buffer.concat([c.update(fs.readFileSync(zip)), c.final(), c.getAuthTag()]); fs.rmSync(tmp, { recursive: true });
fs.writeFileSync(`${root}/web/team-fonts.locked`, Buffer.concat([salt, iv, body]));      // salt 16, iv 12, then the ZIP
console.log(`${names.length} fonts locked, ${Math.round(body.length / 1024)} KB. PIN: ${pin}\n  ${names.join('\n  ')}`);
