// Runs the website exactly as Vercel does (web/ + the api/index.js function) on this computer.
//   node scripts/dev-site.js [--livekit-dev] [port]
// --livekit-dev uses a LiveKit server started with `livekit-server --dev` (brew install livekit).
// The team password comes from PROFSTUDIO_PASS or the studio's .env file.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
process.chdir(ROOT);
const args = process.argv.slice(2);
const port = +args.find((x) => /^\d+$/.test(x)) || 8790;
if (args.includes('--livekit-dev')) {
  process.env.LIVEKIT_URL ||= 'ws://127.0.0.1:7880';
  process.env.LIVEKIT_API_KEY ||= 'devkey';
  process.env.LIVEKIT_API_SECRET ||= 'secret';
}
if (!process.env.PROFSTUDIO_PASS && fs.existsSync('.env')) {
  for (const line of fs.readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^(PROFSTUDIO_(?:USER|PASS|SECRET))=(.*)$/);
    if (m) process.env[m[1]] = m[2].trim();
  }
}
const api = require(path.join(ROOT, 'api/index.js'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.otf': 'font/otf', '.woff': 'font/woff', '.onnx': 'application/octet-stream', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    // local http: the session cookie must not be marked Secure, or the browser drops it
    const set = res.setHeader.bind(res);
    res.setHeader = (k, v) => set(k, k.toLowerCase() === 'set-cookie' ? String(v).replace('; Secure', '') : v);
    return api(req, res);
  }
  let file = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  file = file.startsWith('/models/') ? path.join(ROOT, 'site-models', path.basename(file)) : path.join(ROOT, 'web', path.normalize(file));
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.statusCode = 404; return res.end('Not found'); }
  res.setHeader('content-type', TYPES[path.extname(file)] || 'application/octet-stream');
  res.setHeader('cache-control', 'no-cache');
  fs.createReadStream(file).pipe(res);
}).listen(port, '0.0.0.0', () => console.log(`Website (Vercel mode) on http://localhost:${port}${process.env.LIVEKIT_URL ? ` · live: ${process.env.LIVEKIT_URL}` : ''}`));
