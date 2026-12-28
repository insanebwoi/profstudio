// Renders the five reel outros (web/outro.js) to web/img/outros/*.mp4: 1080 x 1920, 90 frames, 30 per second.
//   node scripts/dev-site.js   (in another terminal)
//   node scripts/render-outros.mjs [folder for contact sheets]
// Needs Google Chrome and ffmpeg.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const sheets = process.argv[2], out = path.resolve(import.meta.dirname, '../web/img/outros');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'outros-'));
fs.mkdirSync(out, { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'http://localhost:8790/studio.html#/findme'], { stdio: 'ignore' });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let port;
  for (let i = 0; i < 80 && !port; i++) { await nap(200); try { port = fs.readFileSync(`${dir}/DevToolsActivePort`, 'utf8').split('\n')[0]; } catch { /* not yet */ } }
  await nap(1200);
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
  const film = async (n) => {                              // each outro has its own connection, so they run side by side
    const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let id = 0; const wait = {};
    ws.onmessage = (m) => { const d = JSON.parse(m.data); wait[d.id]?.(d.result); };
    const ev = async (expression) => {
      const r = await new Promise((res) => { wait[++id] = res; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
      return r.result.value;
    };
    const file = await ev(`(async()=>{const o=(await Assets.outros())[${n}];const c=document.createElement('canvas');c.width=1080;c.height=1920;const x=c.getContext('2d');
      (window.shot||={})[${n}]=(i)=>{o.at(x,i/30);return c.toDataURL('image/png').split(',')[1]};return o.film})()`);
    const mp4 = path.join(out, path.basename(file)), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', '30', '-i', '-',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', '20', '-profile:v', 'high', '-level', '4.0',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', '-threads', '2', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((r) => ff.on('close', r));
    for (let i = 0; i < 90; i++) if (!ff.stdin.write(Buffer.from(await ev(`shot[${n}](${i})`), 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    ff.stdin.end(); await done; ws.close();
    if (sheets) await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', mp4, '-vf', "select='not(mod(n\\,15))',scale=400:-1,tile=6x1:padding=6:color=gray", '-frames:v', '1', path.join(sheets, path.basename(file, '.mp4') + '.png')], { stdio: 'inherit' }).on('close', r));
    console.log(path.basename(mp4), `${Math.round(fs.statSync(mp4).size / 1024)} KB`);
  };
  await Promise.all([0, 1, 2, 3, 4].map(film));
} finally { const gone = new Promise((r) => chrome.on('close', r)); chrome.kill(); await gone; fs.rmSync(dir, { recursive: true, force: true }); }
