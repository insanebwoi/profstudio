/* Sticker maker: five square designs in the Profcon style with your face and name.
   Camera or photo, saved as a picture or a 6 second video. Nothing is uploaded. */
(() => {
const $=s=>document.querySelector(s);
const G=["#006838","#009444","#39B54A","#8DC63F","#D7DF23"],Y="#FFDD00",DK="#00371B",CREAM="#FFF8D6";
const RS=[1,.666,.441,.285,.183],OFF=[2.1,13.1,14.6,3.0,15.1],R1=103.2,D2R=Math.PI/180;
function nPath(){const f=n=>n.toFixed(2),w=37.2,h=39.2,t=11.45,ro=w/2,ri=ro-t,top=-h/2,yb=h/2-ro;
  return new Path2D(`M${f(-ro)},${f(top)}V${f(yb)}A${f(ro)},${f(ro)} 0 0 0 ${f(ro)},${f(yb)}V${f(top)}H${f(ri)}V${f(yb)}A${f(ri)},${f(ri)} 0 0 1 ${f(-ri)},${f(yb)}V${f(top)}Z`)}
const N=nPath();
let intro=99,TA=1;   // intro: seconds since a video recording started (99 = show everything); TA: text opacity
const cl=v=>Math.max(0,Math.min(1,v)),bk=t=>{const c1=1.9,u=t-1;return t<=0?0:1+(c1+1)*u*u*u+c1*u*u};
const cv=$("#cv"),c=cv.getContext("2d");
function nAt(x,y,s,rot,col){c.save();c.translate(x,y);c.rotate(rot*D2R);c.scale(s,s);c.fillStyle=col;c.fill(N);c.restore()}
function mark(cx,cy,D,rings=[0,1,2,3,4],col=null,spin=0){const k=D/245.6;
  for(const j of rings){const s=RS[j]*k,r=R1*s;for(let i=0;i<16;i++){const d=OFF[j]+i*22.5+(j%2?-1:1)*spin,a=d*D2R,q=bk(cl((intro-.05-j*.14-((i+4)%16)*.012)/.3));if(q>0)nAt(cx+r*Math.cos(a),cy+r*Math.sin(a),s*q,d+90,col||G[j])}}}
function T(s,x,y,size,font,col,ls=0,align="center",base="middle"){c.save();c.globalAlpha=TA;c.font=`${font===ARG?700:font===CHF?600:400} ${size}px ${font}`;c.fillStyle=col;c.textAlign=align;c.textBaseline=base;if("letterSpacing" in c)c.letterSpacing=ls+"px";c.fillText(s,x,y);c.restore()}
function fitT(s,x,y,size,font,col,maxW,ls=0,align="center"){c.save();c.font=`${font===ARG?700:font===CHF?600:400} ${size}px ${font}`;if("letterSpacing" in c)c.letterSpacing=ls+"px";const w=c.measureText(s).width;c.restore();T(s,x,y,w>maxW?size*maxW/w:size,font,col,w>maxW?ls*maxW/w:ls,align)}
function qr(x,y,s,fg=DK,bg=CREAM,q=2){const n=QRM.length,m=s/(n+2*q);c.fillStyle=bg;c.fillRect(x,y,s,s);c.fillStyle=fg;
  for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(QRM[r][k]==="1")c.fillRect(x+(q+k)*m,y+(q+r)*m,m+.4,m+.4)}

const QRM=["111111100111011010100111101111111","100000101101001111110100101000001","101110100001110011001000101011101","101110101001011010111100001011101","101110101101010101010111001011101","100000101101101110110011001000001","111111101010101010101010101111111","000000000110101000010111100000000","010110111100111100110111110111010","000011010110111010010111010111100","101111100011111111100001101010111","010111000010011001001001001110001","110110101100001011001010101010101","000000010011100001100100000110000","111010101100100101010110011101101","000001000110010100010101011100111","101010110000101010011111011001010","100010001100111010001010010011011","010101110101010100110111011010010","011001000101011001110011001100111","001100100000011111000011101100011","111001000101110000101100010111100","101100110111000101111011000111010","001001000110110010111110101111111","001000101010101010000001111110101","000000001011010111000000100011010","111111101010101011100010101010000","100000100001111010100101100011111","101110101110000111010110111110111","101110101110010110111000100100100","101110100111000101110011011100010","100000101001100000010011010100110","111111100010100101111010100111110"];
const LOGO=new Image();LOGO.src="img/home/lockup.svg";
const ARG='"All Round Gothic",system-ui,sans-serif',CHF='"Cooper Hewitt",system-ui,sans-serif',ML='"Dhikk","Malayalam Sangam MN","Noto Sans Malayalam",sans-serif';

/* the photo */
let img=null,live=false,facing="user",zoom=1,panX=0,panY=0,tick=0;
const vid=$("#vid");
function photo(cx,cy,r,ring=null){
  r*=bk(cl((intro-.35)/.45));if(r<=0)return;
  c.save();c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.closePath();c.clip();
  const src=live?vid:img;
  if(src&&(src.videoWidth||src.width)){
    const sw=src.videoWidth||src.width,sh=src.videoHeight||src.height,k=Math.max(2*r/sw,2*r/sh)*zoom,w=sw*k,h=sh*k;
    c.translate(cx+panX*r,cy+panY*r);if(live&&facing==="user")c.scale(-1,1);c.drawImage(src,-w/2,-h/2,w,h);
  }else{c.fillStyle=CREAM;c.fillRect(cx-r,cy-r,2*r,2*r);
    c.fillStyle="#E5DCA8";c.beginPath();c.arc(cx,cy-r*.18,r*.3,0,7);c.fill();c.beginPath();c.ellipse(cx,cy+r*.72,r*.62,r*.5,0,0,7);c.fill();
    T("YOUR PHOTO",cx,cy+r*.36,Math.round(r*.11),CHF,G[0],r*.02)}
  c.restore();
  if(ring){c.save();c.lineWidth=ring[1];c.strokeStyle=ring[0];c.beginPath();c.arc(cx,cy,r,0,7);c.stroke();c.restore()}
}
const typed=()=>$("#name").value.trim();
const nameOf=()=>(typed()||"YOUR NAME").toUpperCase();
const courseOf=()=>$("#course").value.trim().toUpperCase();

/* ── five full-square designs (1080 × 1080). Each sets PH = the photo circle, so drag/zoom know where the photo is ── */
let PH={x:540,y:540,r:200};
const D=[
 {name:"The ring",draw(){ // you, at the centre of the ring
   c.fillStyle=Y;c.fillRect(0,0,1080,1080);
   T("30TH MSM PROFCON · 08 09 10 JANUARY 2027",540,62,25,CHF,G[0],5);
   PH={x:540,y:462,r:178};mark(540,462,690,[0,1],null,tick);photo(PH.x,PH.y,PH.r,[Y,10]);
   c.fillStyle=G[0];c.beginPath();c.roundRect(150,846,780,96,48);c.fill();fitT(nameOf(),540,896,50,CHF,Y,700,2);
   T(courseOf()||"SEE YOU IN MALAPPURAM",540,994,25,CHF,G[0],6)}},
 {name:"Thirty",draw(){ // the main poster: 3 + you as the 0
   c.fillStyle=Y;c.fillRect(0,0,1080,1080);
   T("THE 30TH EDITION",64,84,26,CHF,G[0],8,"left");
   T("3",40,505,650,ARG,G[0],0,"left","middle");
   PH={x:770,y:480,r:168};mark(770,480,640,[0,1],null,tick);photo(PH.x,PH.y,PH.r,[Y,8]);
   c.fillStyle=G[0];c.fillRect(0,820,1080,260);
   fitT(nameOf(),64,900,54,CHF,Y,640,2,"left");T(courseOf()||"PROFESSIONAL STUDENT",64,952,24,CHF,G[4],5,"left");
   T("08 09 10",1016,902,64,ARG,Y,0,"right");T("JAN 2027 · MALAPPURAM",1016,958,22,CHF,G[4],4,"right");
   c.fillStyle="#2f8a57";c.fillRect(64,1000,952,2);T("TO THE RIGHT GOAL, THROUGH THE RIGHT PATH",540,1036,18,CHF,G[3],7)}},
 {name:"Delegate pass",draw(){ // your conference pass, with the register QR
   c.fillStyle=G[0];c.fillRect(0,0,1080,1080);mark(960,120,420,[0,1,2,3,4],"#0b7a41",tick);mark(110,1000,360,[0,1,2],"#0b7a41",-tick);
   c.save();c.translate(540,560);c.rotate(-2.5*D2R);c.translate(-540,-560);
   c.fillStyle="#FFFDF2";c.beginPath();c.roundRect(170,120,740,890,34);c.fill();
   c.fillStyle=G[0];c.beginPath();c.roundRect(170,120,740,128,[34,34,0,0]);c.fill();
   T("DELEGATE",540,186,54,CHF,Y,22);
   PH={x:540,y:452,r:168};photo(PH.x,PH.y,PH.r,[G[0],10]);
   fitT(nameOf(),540,690,58,CHF,DK,640,1);T(courseOf()||"PROFESSIONAL STUDENT",540,744,24,CHF,G[1],4);
   c.fillStyle="#E2D9A8";c.fillRect(230,786,620,2);
   c.drawImage(LOGO,255,839,330,101);qr(704,808,170,DK,"#FFFDF2",1);T("REGISTER",789,992,15,CHF,G[1],4);
   c.restore()}},
 {name:"ഞാനുമുണ്ട്",draw(){ // Malayalam: "I'm in too"
   c.fillStyle=DK;c.fillRect(0,0,1080,1080);
   PH={x:540,y:400,r:230};mark(540,400,860,[0],G[1],tick);photo(PH.x,PH.y,PH.r,[Y,10]);
   T("ഞാനുമുണ്ട്",540,760,128,ML,Y);
   fitT(nameOf(),540,868,44,CHF,"#fff",760,3);
   T("30-ാമത് MSM PROFCON · മലപ്പുറം",540,948,30,ML,G[4]);T("2027 JANUARY 08 09 10",540,1004,22,CHF,G[2],6)}},
 {name:"Malappuram",draw(){ // see you in Malappuram: the n stand as hills behind you
   c.fillStyle=DK;c.fillRect(0,0,1080,1080);
   [[150,4.6,G[0]],[330,6.2,G[1]],[540,7.6,G[2]],[750,6.2,G[3]],[930,4.6,G[4]]].forEach(([x,s,col],i)=>{const b=Math.sin(tick*D2R*4+i)*6;c.save();c.translate(x,540-19.6*s+8+b);c.rotate(Math.PI);c.scale(s,s);c.fillStyle=col;c.fill(N);c.restore()});
   c.fillStyle=G[2];c.globalAlpha=.6;c.fillRect(0,540,1080,4);c.globalAlpha=1;
   PH={x:540,y:470,r:170};photo(PH.x,PH.y,PH.r,[Y,10]);
   fitT(nameOf(),540,716,52,CHF,"#fff",840,3);
   T("SEE YOU IN",540,800,30,CHF,G[4],12);T("MALAPPURAM",540,890,104,ARG,Y);
   T("08 09 10 JANUARY 2027 · 30TH MSM PROFCON",540,990,23,CHF,G[2],5)}},
];
let cur=0;

/* small pictures of all five, redrawn when the photo or the name changes */
const box=$("#designs");
D.forEach((d,i)=>{const b=document.createElement("button"),t=document.createElement("canvas"),n=document.createElement("span");b.type="button";t.width=t.height=200;t.setAttribute("aria-hidden","true");
  n.textContent=d.name;if(i===3)n.lang="ml";b.append(t,n);b.setAttribute("aria-pressed",i===0);b.onclick=()=>{cur=i;[...box.children].forEach((x,k)=>x.setAttribute("aria-pressed",k===i))};box.append(b)});
let stale=true;const touch=()=>{clearTimeout(touch.t);touch.t=setTimeout(()=>stale=true,250)};
function thumbs(){stale=false;const ph=PH;D.forEach((d,i)=>{c.globalAlpha=1;d.draw();const x=box.children[i].firstChild.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(cv,0,0,200,200)});PH=ph}
let lastT=performance.now();
function render(now){const dt=Math.min(.05,((now||performance.now())-lastT)/1000);lastT=now||performance.now();
  if(!calm||intro<99)tick=(tick+dt*(intro<99?11.25:7.5))%22.5;if(intro<99)intro+=dt;TA=cl((intro-.75)/.4);
  if(stale&&intro>=99&&!live)thumbs();
  c.globalAlpha=1;D[cur].draw();requestAnimationFrame(render)}
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const say=m=>{const e=$(".say");e.textContent=m;e.classList.add("on");clearTimeout(say.t);say.t=setTimeout(()=>e.classList.remove("on"),3600)};

/* camera: live, like a mirror */
let stream=null;
const reset=()=>{zoom=1;panX=panY=0;$("#zoom").value=1};
async function startCam(){
  try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:facing,width:{ideal:1280},height:{ideal:1280}},audio:false});
    vid.srcObject=stream;await vid.play();live=true;reset();$("#srcRow").hidden=true;$("#camRow").hidden=false;$("#stage").scrollIntoView({block:"nearest"});
  }catch(e){say("The camera is not available. Allow it in the browser, or choose a photo.")}}
function stopCam(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;live=false;$("#srcRow").hidden=false;$("#camRow").hidden=true}
$("#cam").onclick=startCam;$("#stop").onclick=stopCam;
$("#flip").onclick=async()=>{facing=facing==="user"?"environment":"user";stopCam();await startCam()};
$("#snap").onclick=()=>{const o=document.createElement("canvas");o.width=vid.videoWidth;o.height=vid.videoHeight;const x=o.getContext("2d");
  if(facing==="user"){x.translate(o.width,0);x.scale(-1,1)}x.drawImage(vid,0,0);img=o;stopCam();stale=true;hint()};
async function use(f){try{img=await createImageBitmap(f,{imageOrientation:"from-image"});reset();stale=true;hint();return true}catch(e){return false}}
$("#file").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f&&!await use(f))say("That file could not be opened. Try a JPG or PNG.")};
$("#zoom").oninput=e=>{zoom=+e.target.value;touch()};$("#name").oninput=$("#course").oninput=touch;
try{$("#name").value=localStorage.getItem("ps-sticker-name")||"";$("#course").value=localStorage.getItem("ps-sticker-course")||""}catch(e){}

/* drag to move, pinch to zoom */
function hint(){const h=$("#hint");h.classList.add("on");clearTimeout(hint.t);hint.t=setTimeout(()=>h.classList.remove("on"),2600)}
const pts=new Map();let start=null;
const stage=$("#stage");
const toCv=e=>{const b=cv.getBoundingClientRect();return [(e.clientX-b.left)*1080/b.width,(e.clientY-b.top)*1080/b.height]};
stage.addEventListener("pointerdown",e=>{if(!img&&!live){$("#file").click();return}stage.setPointerCapture(e.pointerId);pts.set(e.pointerId,toCv(e));start={panX,panY,zoom,pts:new Map(pts)}});
stage.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,toCv(e));
  const a=[...pts.values()],b=[...start.pts.values()];
  if(a.length===1&&b.length>=1){panX=start.panX+(a[0][0]-b[0][0])/PH.r;panY=start.panY+(a[0][1]-b[0][1])/PH.r}
  else if(a.length>=2&&b.length>=2){const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);zoom=Math.max(1,Math.min(3,start.zoom*d(a[0],a[1])/d(b[0],b[1])));$("#zoom").value=zoom}
  panX=Math.max(-1,Math.min(1,panX));panY=Math.max(-1,Math.min(1,panY))});
const end=e=>{pts.delete(e.pointerId);start={panX,panY,zoom,pts:new Map(pts)};touch()};
stage.addEventListener("pointerup",end);stage.addEventListener("pointercancel",end);


/* saving */
const file=ext=>`profcon-sticker-${(typed()||"me").toLowerCase().replace(/[^\wഀ-ൿ]+/g,"-")}.${ext}`;
function ready(){
  if(live)$("#snap").click();
  if(!img){say("Add your photo first.");$("#stage").scrollIntoView({block:"center",behavior:"smooth"});return false}
  if(!typed()){say("Add your name first.");$("#name").focus();return false}
  try{localStorage.setItem("ps-sticker-name",typed());localStorage.setItem("ps-sticker-course",$("#course").value.trim())}catch(e){}
  return true}
const png=()=>new Promise(r=>{D[cur].draw();cv.toBlob(r,"image/png")});
function keep(b,name){const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6000);say("Saved.")}
async function give(f){if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){/* closed the share sheet */}}else keep(f,f.name)}
$("#save").onclick=async()=>{if(ready())keep(await png(),file("png"))};
$("#share").onclick=async()=>{if(ready())give(new File([await png()],file("png"),{type:"image/png"}))};
/* video: the ring stamps in, your photo pops, the name fades up */
const VTYPES=['video/mp4;codecs=avc1.42E01E','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'];
$("#video").onclick=async()=>{
  if(!ready())return;
  const type=window.MediaRecorder&&cv.captureStream&&VTYPES.find(t=>MediaRecorder.isTypeSupported(t));
  if(!type){say("This browser cannot make videos. Save the picture instead.");return}
  const btn=$("#video"),st=cv.captureStream(30),rec=new MediaRecorder(st,{mimeType:type,videoBitsPerSecond:8e6}),chunks=[];
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};const done=new Promise(r=>rec.onstop=r);
  btn.disabled=true;btn.textContent="Making video…";$("#stage").scrollIntoView({block:"nearest",behavior:"smooth"});
  intro=0;rec.start(250);await new Promise(r=>setTimeout(r,6000));rec.stop();await done;st.getTracks().forEach(t=>t.stop());intro=99;
  btn.disabled=false;btn.textContent="Make video";
  const mt=type.split(";")[0];keep(new Blob(chunks,{type:mt}),file(mt.includes("mp4")?"mp4":"webm"))};

addEventListener("scroll",()=>$(".top").classList.toggle("away",scrollY>40),{passive:true});

/* the photo picked on the home page is already here (it stays on this device) */
(async()=>{try{const r=await(await caches.open("ps-hand")).match("/hand");if(r)await use(await r.blob())}catch(e){}})();
Promise.all([document.fonts.load(`700 40px ${ARG}`),document.fonts.load(`600 40px ${CHF}`),document.fonts.load('40px "Dhikk"',"മ"),LOGO.decode()].map(p=>p.catch(()=>{}))).then(()=>{stale=true;requestAnimationFrame(render)});
})();
