// Makes the example pictures of the group DP (web/group.js): web/img/groups/*.jpg and the link preview web/img/group-share.jpg.
//   node scripts/dev-site.js   (in another terminal)
//   node scripts/render-groups.mjs
// Needs Google Chrome.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const web = path.resolve(import.meta.dirname, '../web');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'groups-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'http://localhost:8790/group.html'], { stdio: 'ignore' });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  let port;
  for (let i = 0; i < 80 && !port; i++) { await nap(200); try { port = fs.readFileSync(`${dir}/DevToolsActivePort`, 'utf8').split('\n')[0]; } catch { /* not yet */ } }
  await nap(1200);
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const wait = {}; ws.onmessage = (m) => { const d = JSON.parse(m.data); wait[d.id]?.(d.result); };
  const ev = async (expression) => {
    const r = await new Promise((res) => { wait[++id] = res; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
    return r.result.value;
  };
  const save = async (file, js) => { const b = Buffer.from((await ev(js)).split(',')[1], 'base64'); fs.writeFileSync(file, b); console.log(path.basename(file), `${Math.round(b.length / 1024)} KB`); };
  await ev(`(async()=>{const P=ProfconGroup;await P.ready;window.full=(name,id)=>{const k=document.createElement('canvas');k.width=k.height=1080;P.draw(k.getContext('2d'),{name,letters:P.short(name),color:P.COLORS.find(d=>d.id===id)});return k};
    window.fit=(w,h,draw)=>{const k=document.createElement('canvas');k.width=w;k.height=h;const x=k.getContext('2d');x.imageSmoothingQuality='high';draw(x);return k}})()`);
  const SHOW = [['Media Team', 'green'], ['Food Committee', 'orange'], ['Volunteers', 'blue']];
  fs.mkdirSync(`${web}/img/groups`, { recursive: true });
  for (const [n, k] of SHOW) await save(`${web}/img/groups/${n.toLowerCase().replace(' ', '-')}.jpg`, `fit(360,360,x=>x.drawImage(full('${n}','${k}'),0,0,360,360)).toDataURL('image/jpeg',.88)`);
  await save(`${web}/img/group-share.jpg`, `fit(1200,630,x=>{x.fillStyle='#FFDD00';x.fillRect(0,0,1200,630);
    [['Volunteers','blue',985,165,140],['Food Committee','orange',1010,455,150],['Media Team','green',725,315,205]].forEach(([n,k,a,b,r])=>{x.save();x.beginPath();x.arc(a,b,r+9,0,7);x.fillStyle='#fff';x.fill();x.beginPath();x.arc(a,b,r,0,7);x.clip();x.drawImage(full(n,k),a-r,b-r,r*2,r*2);x.restore()});
    x.fillStyle='#006838';const f='"All Round Gothic","Cooper Hewitt"';x.font='400 62px '+f;x.fillText('A DP for',56,262);x.font='700 76px '+f;x.fillText('your group',56,342);x.font='600 28px "Cooper Hewitt"';x.fillText('Type the name. Pick a colour.',56,410)}).toDataURL('image/jpeg',.88)`);
  ws.close();
} finally { const gone = new Promise((r) => chrome.on('close', r)); chrome.kill(); await gone; fs.rmSync(dir, { recursive: true, force: true }); }
