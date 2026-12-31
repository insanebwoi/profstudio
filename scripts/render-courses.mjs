// Makes the pictures of the course cards (web/course.js): web/img/home/course-*.webp and the link preview web/img/course-share.jpg.
//   node scripts/dev-site.js   (in another terminal)
//   node scripts/render-courses.mjs [folder for full-size post and story sheets]
// Needs Google Chrome.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const sheets = process.argv[2], web = path.resolve(import.meta.dirname, '../web');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'courses-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'http://localhost:8790/course.html'], { stdio: 'ignore' });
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
  const ids = await ev(`(async()=>{const P=ProfconCourses;await P.ready;window.full=(id,story,name='Your name')=>{const k=document.createElement('canvas');P.card(k.getContext('2d'),P.LIST.find(d=>d.id===id),name,story);return k};
    window.fit=(w,h,draw)=>{const k=document.createElement('canvas');k.width=w;k.height=h;const x=k.getContext('2d');x.imageSmoothingQuality='high';draw(x);return k};return P.LIST.map(d=>d.id)})()`);
  for (const c of ids) await save(`${web}/img/home/course-${c}.webp`, `fit(540,675,x=>x.drawImage(full('${c}'),0,0,540,675)).toDataURL('image/webp',.84)`);
  await save(`${web}/img/course-share.jpg`, `fit(1200,630,x=>{x.fillStyle='#FFDD00';x.fillRect(0,0,1200,630);
    [['law',1010,350,11],['engineering',700,350,-9],['medicine',856,325,1]].forEach(([c,a,b,r])=>{x.save();x.translate(a,b);x.rotate(r*Math.PI/180);x.shadowColor='rgba(0,40,20,.35)';x.shadowBlur=30;x.shadowOffsetY=10;x.beginPath();x.roundRect(-184,-230,368,460,22);x.fill();x.shadowColor='transparent';x.clip();x.drawImage(full(c),-184,-230,368,460);x.restore()});
    x.fillStyle='#006838';const f='"All Round Gothic","Cooper Hewitt"';x.font='400 58px '+f;x.fillText('How does',56,214);x.fillText('your course',56,280);x.font='700 82px '+f;x.fillText('say it?',56,372);x.font='600 28px "Cooper Hewitt"';x.fillText('30th Profcon, 8–10 January 2027',56,440);x.fillText('Malappuram',56,478)}).toDataURL('image/jpeg',.86)`);
  if (sheets) for (const story of [false, true]) await save(path.join(sheets, story ? 'story.jpg' : 'post.jpg'),
    `(()=>{const h=${story ? 960 : 675},I=${JSON.stringify(ids)};return fit(5*550,2*(h+10),x=>I.forEach((c,i)=>x.drawImage(full(c,${story},'Muhammed Shahabudheen KP'),i%5*550,(i/5|0)*(h+10),540,h)))})().toDataURL('image/jpeg',.88)`);
  ws.close();
} finally { const gone = new Promise((r) => chrome.on('close', r)); chrome.kill(); await gone; fs.rmSync(dir, { recursive: true, force: true }); }
