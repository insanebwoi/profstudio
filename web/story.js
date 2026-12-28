/* The animated stories, drawn live: a few KB instead of videos. The MP4s in img/stories are the same 15 seconds, for saving and sharing.
   path: a dot leaves its loop, follows one road past the three days and lands in the ring
   pause: a feed freezes, and the pause sign becomes the n
   since: the years count up from 1995, every year adds an n
   place: a quilt of students, then a ring with one place open
   days: 08, 09 and 10, each filling the screen
   dp: a Gen M DP flips over into a Profcon one */
window.ProfconStory=(cv,which='path')=>{
const x=cv.getContext('2d'),G=['#006838','#009444','#39B54A','#8DC63F','#D7DF23'],Y='#FFDD00',DK='#00371B',LONG=15;
let words=null;
const RS=[1,.666,.441,.285,.183],OFF=[2.1,13.1,14.6,3,15.1];
const N=(()=>{const w=37.2,h=39.2,q=11.45,o=w/2,i=o-q,a=-h/2,b=h/2-o;return new Path2D(`M${-o},${a}V${b}A${o},${o} 0 0 0 ${o},${b}V${a}H${i}V${b}A${i},${i} 0 0 1 ${-i},${b}V${a}Z`)})();
const cl=v=>Math.max(0,Math.min(1,v)),pr=(t,a,b)=>cl((t-a)/(b-a)),io=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2,out=p=>1-Math.pow(1-p,4),back=p=>p<=0?0:p>=1?1:1+2.5*Math.pow(p-1,3)+1.5*Math.pow(p-1,2),L=(a,b,p)=>a+(b-a)*p;
const rnd=n=>{const v=Math.sin(n*127.1+11.7)*43758.5453;return v-Math.floor(v)};
const mix=(a,b,t)=>{const p=(c,i)=>parseInt(c.substr(1+i*2,2),16);return `rgb(${[0,1,2].map(i=>Math.round(L(p(a,i),p(b,i),t)))})`};
const seats=[];RS.forEach((s,j)=>{for(let i=0;i<16;i++)seats.push({j,i,s,d:OFF[j]+i*22.5,n:seats.length})});
function line(s,X,y,size,font,col,p,q=0,al='left'){            // each line rises out of its own baseline, and leaves upwards
  if(p<=0||q>=1)return;x.save();x.font=font.replace('$',size);x.textAlign=al;x.beginPath();x.rect(0,y-size*.98,1080,size*1.32);x.clip();x.fillStyle=col;x.fillText(s,X,y+(1-out(p))*size*1.35-q*q*size*1.4);x.restore()}
const B='700 $px "All Round Gothic"',R='400 $px "All Round Gothic"',M='400 $px Dhikk';
function wave(y,amp,ph,col){x.fillStyle=col;x.beginPath();x.moveTo(0,1920);x.lineTo(0,y);for(let i=0;i<=1080;i+=12)x.lineTo(i,y+Math.sin(i/1080*5.2+ph)*amp);x.lineTo(1080,1920);x.fill()}
// ---- the right path. The road is one long world, 5000 units tall, that the camera travels down
const ROAD='M270 1130A270 270 0 0 1 810 1130A270 270 0 0 1 270 1130A270 270 0 0 1 810 1130V1900A120 120 0 0 1 690 2020H390A120 120 0 0 0 270 2140V2640A120 120 0 0 0 390 2760H690A120 120 0 0 1 810 2880V3380A120 120 0 0 1 690 3500H390A120 120 0 0 0 270 3620V4120A120 120 0 0 0 390 4240H420A120 120 0 0 1 540 4360V4470';
let way=null,line2,LEN,LOOP=270*Math.PI*3,trip;
function setWay(){way=document.createElementNS('http://www.w3.org/2000/svg','path');way.setAttribute('d',ROAD);LEN=way.getTotalLength();line2=new Path2D(ROAD);
  // speed: gets going, circles, then an even walk that slows down at the end
  trip=[0];const w=t=>io(pr(t,.2,.9))*(t<2.9?1:L(1,.93,pr(t,2.9,3.4)))*(1-.75*pr(t,8,8.7));for(let i=1;i<=900;i++)trip.push(trip[i-1]+w(i/100));const k=LEN/trip[870];trip=trip.map(v=>Math.min(LEN,v*k))}
const gone=t=>{const f=Math.min(899,t*100),i=Math.floor(f);return L(trip[i],trip[i+1],f-i)};
function arcTile(X,y,s,bg,a,b,turn){x.save();x.translate(X+s/2,y+s/2);x.beginPath();x.roundRect(-s/2,-s/2,s,s,s*.15);x.clip();x.fillStyle=bg;x.fillRect(-s/2,-s/2,s,s);x.rotate(turn*Math.PI/2);
  x.fillStyle=a;x.beginPath();x.arc(-s/2,-s/2,s*.96,0,7);x.fill();x.fillStyle=b;x.beginPath();x.arc(-s/2,-s/2,s*.48,0,7);x.fill();x.restore()}
function drawPath(t){
  if(!way)setWay();
  const S=cv.width/1080;x.setTransform(S,0,0,S,0,0);x.globalAlpha=1;
  const g=gone(t),me=way.getPointAtLength(g),free=pr(g,LOOP-60,LOOP+500);
  // the camera waits at the loop, then keeps the dot a little above the middle; at the end it lets the road roll away
  let cam=Math.max(0,me.y-L(1130,840,io(free)));if(g<LOOP)cam=0;
  const land=io(pr(t,8.55,9.15));cam=L(cam,4100,land)+io(pr(t,10.7,11.6))*1300;
  x.fillStyle=Y;x.fillRect(0,0,1080,1920);
  x.save();x.translate(0,-cam);
  const edge=1520,lip=(off)=>{x.beginPath();x.moveTo(0,-10);for(let i=0;i<=1080;i+=12)x.lineTo(i,edge+off+Math.sin(i/1080*5.2+t*1.3)*52);x.lineTo(1080,-10);x.closePath()};
  if(cam<edge+100){x.fillStyle='#fff';lip(16);x.fill();x.fillStyle=DK;lip(0);x.fill()}
  // the road: pale ahead, green where the dot has been
  x.lineCap='round';x.lineJoin='round';const road=(c,w)=>{x.strokeStyle=c;x.lineWidth=w;x.stroke(line2)};
  if(cam<4700){road('#EBC600',78);if(cam<edge+100){x.save();lip(0);x.clip();road('#0B4A2A',78);x.restore()}
    x.setLineDash([g,LEN+100]);road('#009444',78);x.setLineDash([22,28]);road('rgb(255 221 0/.9)',5);x.setLineDash([])}
  // three days, three pieces of the quilt
  [[400,2180,'08','Friday',G[0],Y,['#8DC63F',G[1],DK]],[60,2920,'09','Saturday',G[1],'#fff',[DK,'#8DC63F',Y]],[400,3660,'10','Sunday',G[2],DK,['#D7DF23',G[0],G[2]]]].forEach(([X,y,d,day,bg,fg,q],i)=>{
    const a=pr(me.y,y-330,y+190)*(g>LOOP?1:0),p=back(pr(a,0,.8));if(p<=0||cam>y+500||cam<y-1950)return;
    [[X,p],[X+320,back(pr(a,.2,1))]].forEach(([xx,k],n)=>{if(k<=0)return;x.save();x.translate(xx+150,y+150);x.scale(k,k);
      if(n===(i===1?1:0)){x.fillStyle=bg;x.beginPath();x.roundRect(-150,-150,300,300,46);x.fill();x.fillStyle=fg;x.font='700 178px "All Round Gothic"';x.textAlign='center';x.fillText(d,0,63)}
      else arcTile(-150,-150,300,q[0],q[1],q[2],(i===1?0:1)+io(pr(me.y,y+60,y+420)));x.restore()});
    line(day,X+(i===1?320:0),y+392,76,B,G[0],pr(a,.45,1))});
  line('Take the',80,1745,112,R,G[0],pr(cam,330,560));line('right path.',80,1866,114,B,G[0],pr(cam,430,680));
  x.restore();
  // the loop
  const o1=pr(g,LOOP-420,LOOP-60);line('Going round',80,400,136,R,'#fff',pr(t,.1,.7),o1);line('in circles?',80,548,150,B,Y,pr(t,.3,.9),o1);
  // the goal: the ring opens around the dot, then becomes the logo
  const m=io(pr(t,10.7,11.7)),k=L(900,860/822*245.6,m)/245.6,cx=L(540,110+(380.5-256)*860/822,m),cy=L(900,440+(390.3-264)*860/822,m),turn=io(pr(t,8.8,11.7))*45+io(pr(t,12.6,14.8))*22.5;
  for(const n of seats){const q=back(pr(t,8.95+(4-n.j)*.13+((n.i*5)%16)*.012,9.4+(4-n.j)*.13+((n.i*5)%16)*.012));if(q<=0)continue;
    const a=(n.d+turn*(n.j%2?-1:1))*Math.PI/180,rr=103.2*n.s*k*L(.6,1,q);x.save();x.translate(cx+rr*Math.cos(a),cy+rr*Math.sin(a));x.rotate(a+Math.PI/2);x.scale(n.s*k*q,n.s*k*q);x.fillStyle=G[n.j];x.fill(N);x.restore()}
  // the dot itself
  const dot=(1-pr(t,10.7,11.1))*back(pr(t,0,.45))*L(1,.8,land);if(dot>0){const hop=Math.sin(Math.PI*land)*70;x.fillStyle=Y;x.strokeStyle=DK;x.lineWidth=11;x.beginPath();x.arc(me.x+hop,L(me.y-cam,900,land),46*dot,0,7);x.fill();x.stroke()}
  const o2=pr(t,10.45,10.8);line('To the right goal,',540,1480,80,R,G[0],pr(t,9.35,9.95),o2,'center');line('through the right path.',540,1576,80,B,G[0],pr(t,9.55,10.15),o2,'center');
  // the last card
  const w=io(pr(t,11.4,12.1));if(w>0&&words){x.save();x.beginPath();x.rect(372,400,700*w,340);x.clip();x.drawImage(words,110,440);x.restore()}
  [[G[0],G[1],Y],['#8DC63F',DK,'#D7DF23'],[DK,'#39B54A',G[0]],['#D7DF23',G[0],'#8DC63F']].forEach((c,i)=>{const p=back(pr(t,11.7+i*.09,12.2+i*.09));if(p<=0)return;x.save();x.translate(110+101.5+i*219,875);x.scale(p,p);arcTile(-101.5,-101.5,203,c[0],c[1],c[2],i+io(pr(t,12.7+i*.35,13.4+i*.35)));x.restore()});
  line('8, 9, 10 January 2027',110,1092,76,B,G[0],pr(t,12,12.5));line('Khayaal Palace, Mankada',110,1166,48,'600 $px "Cooper Hewitt"',DK,pr(t,12.1,12.6));
  const b=back(pr(t,12.3,12.8));if(b>0){x.save();x.translate(540,1300);x.scale(b,b);x.fillStyle=G[0];x.beginPath();x.roundRect(-430,-64,860,128,64);x.fill();x.fillStyle=Y;x.font='700 58px "All Round Gothic"';x.textAlign='center';x.fillText('Get your pass',0,20);x.restore();
    x.save();x.globalAlpha=pr(t,12.5,12.9);x.fillStyle=DK;x.font='600 42px "Cooper Hewitt"';x.textAlign='center';x.fillText('profcon.msmkerala.in/register',540,1432);x.restore()}
  const h=out(pr(t,11.8,12.6));if(h>0){const y=L(2040,1580,h);wave(y-14,38,1.1+t*.35,'#fff');wave(y,38,1.1+t*.35,G[0])}
}
// ---- shared by the four below
const seat=(n,cx,cy,k,turn=0)=>{const a=(n.d+turn*(n.j%2?-1:1))*Math.PI/180,r=103.2*n.s*k;return{x:cx+r*Math.cos(a),y:cy+r*Math.sin(a),a:a+Math.PI/2,s:n.s*k}};
const put=(X,y,a,k,c)=>{if(k<=0)return;x.save();x.translate(X,y);x.rotate(a);x.scale(k,k);x.fillStyle=c;x.fill(N);x.restore()};
const title=(a,b,c1,c2,t,on,off,size=150)=>{const q=pr(t,off,off+.35);line(a,80,400,size*.91,R,c1,pr(t,on,on+.6),q);line(b,80,400+size*.99,size,B,c2,pr(t,on+.15,on+.75),q)};
const box=(X,y,w,h,r,c)=>{x.fillStyle=c;x.beginPath();x.roundRect(X,y,w,h,r);x.fill()};
const fill=c=>{x.fillStyle=c;x.fillRect(0,0,1080,1920)};
let pale=null;                                                   // the letters in yellow, for dark cards
// the last card: the ring shrinks into the logo, then the dates, the place and the pass. a = when it starts
function card(t,a,from,dark,dates,[act,link]=['Get your pass','profcon.msmkerala.in/register']){
  const m=io(pr(t,a,a+1)),k=L(from.D,860/822*245.6,m)/245.6,cx=L(540,110+(380.5-256)*860/822,m),cy=L(from.y,440+(390.3-264)*860/822,m),turn=from.turn+io(pr(t,a,a+1))*(45-from.turn%22.5)+io(pr(t,a+2,14.8))*22.5;
  for(const n of seats){const q=from.q?from.q(n):1,p=seat(n,cx,cy,k,turn);put(p.x,p.y,p.a,p.s*q,dark?Y:G[n.j])}
  if(t<a)return;
  let w=words;if(dark&&words){if(!pale){pale=document.createElement('canvas');pale.width=860;pale.height=264;const c=pale.getContext('2d');c.drawImage(words,0,0);c.globalCompositeOperation='source-in';c.fillStyle=Y;c.fillRect(0,0,860,264)}w=pale}
  const h=out(pr(t,a+1.1,a+1.9));if(h>0){const y=L(2040,1590,h);wave(y-14,38,1.1+t*.35,'#fff');wave(y,38,1.1+t*.35,dark?G[1]:G[0])}
  const v=io(pr(t,a+.7,a+1.4));if(v>0&&w){x.save();x.beginPath();x.rect(372,400,700*v,340);x.clip();x.drawImage(w,110,440);x.restore()}
  const d=dates?38:0;
  if(!dates)[[G[0],G[1],Y],['#8DC63F',DK,'#D7DF23'],[dark?G[0]:DK,'#39B54A',dark?Y:G[0]],['#D7DF23',G[0],'#8DC63F']].forEach((c,i)=>{const p=back(pr(t,a+1+i*.09,a+1.5+i*.09));if(p<=0)return;x.save();x.translate(110+101.5+i*219,875);x.scale(p,p);arcTile(-101.5,-101.5,203,c[0],c[1],c[2],i+io(pr(t,a+2+i*.35,a+2.7+i*.35)));x.restore()});
  line(dates?'January 2027':'8, 9, 10 January 2027',110,1092+d,76,B,dark?Y:G[0],pr(t,a+1.3,a+1.8));line('Khayaal Palace, Mankada',110,1166+d,48,'600 $px "Cooper Hewitt"',dark?'#fff':DK,pr(t,a+1.4,a+1.9));
  const b=back(pr(t,a+1.6,a+2.1));if(b>0){x.save();x.translate(540,1300+d);x.scale(b,b);box(-430,-64,860,128,64,dark?Y:G[0]);x.fillStyle=dark?DK:Y;x.font='700 58px "All Round Gothic"';x.textAlign='center';x.fillText(act,0,20);x.restore();
    x.save();x.globalAlpha=pr(t,a+1.8,a+2.2);x.fillStyle=dark?'#fff':DK;x.font='600 42px "Cooper Hewitt"';x.textAlign='center';x.fillText(link,540,1432+d);x.restore()}
}
const HOME=seats.find(n=>n.j===0&&n.i===4);                      // the place at the bottom of the ring, where the n stands upright

// ---- press pause
const FEED=['For you','Trending now','One more reel','Watch next','You may like','New for you','Live now','Suggested'];
function drawPause(t){
  fill(DK);
  const stop=3.7,u=Math.min(t,stop),sc=u*330+Math.pow(u/stop,3)*2600,dim=pr(t,stop,stop+.35),left=io(pr(t,5.1,5.7));
  if(left<1){x.save();x.beginPath();x.rect(0,640,1080,1280);x.clip();x.globalAlpha=(1-dim*.72)*(1-left);
    for(let i=Math.floor((sc-300)/196);i<sc/196+8;i++){const y=700+i*196-sc,j=((i%8)+8)%8,wide=[860,740,800,680,780,860,620,720][j];box(110+(i%2?920-60-wide:0),y,wide,164,46,['#0B4A2A',G[0],'#0B4A2A',G[1]][((i%4)+4)%4]);
      x.fillStyle=i%3?'#8DC63F':Y;x.beginPath();x.arc(110+(i%2?860-wide:0)+88,y+82,44,0,7);x.fill();x.fillStyle='#fff';x.font='700 54px "All Round Gothic"';x.fillText(FEED[j],110+(i%2?860-wide:0)+164,y+101)}
    x.restore()}
  // the pause sign is the two legs of the n; then the arch closes over them
  const go=io(pr(t,6,7.1)),wipe=io(pr(t,5.9,6.9)),k=860/245.6,at=seat(HOME,540,1130,k),X=L(540,at.x,go),y=L(1080,at.y,go),s=L(14,k,go),a=L(Math.PI,at.a,go);
  const sign=c=>{if(t>7.12)return;const q=back(pr(t,stop,stop+.4));if(q<=0)return;x.save();x.translate(X,y);x.rotate(a);x.scale(s*L(1.5,1,cl(q)),s*L(1.5,1,cl(q)));x.globalAlpha=pr(t,stop,stop+.12);const up=io(pr(t,5.3,5.85)),h=L(33,20.6,io(pr(t,5,5.3)));x.fillStyle=c;if(up<=0){x.fillRect(-18.6,-19.6,11.45,h);x.fillRect(7.15,-19.6,11.45,h)}else{x.beginPath();x.rect(-30,-30,60,31+up*32);x.clip();x.fill(N)}x.restore()};
  sign(Y);
  if(wipe>0){x.save();x.beginPath();x.arc(540,1080,wipe*1500,0,7);x.clip();fill(Y);sign(G[0]);x.restore()}
  title('Your feed','never stops.','#fff',Y,t,.05,3.55);title('Press','pause.','#fff',Y,t,3.95,5.75);title('Three days','to think.',G[0],G[0],t,7.3,10.25);
  if(t>7.1)card(t,10.6,{y:1130,D:860,turn:io(pr(t,8.8,10.6))*22.5,q:n=>{if(n===HOME)return 1;const far=n.j===0?Math.min(Math.abs(n.i-4),16-Math.abs(n.i-4))*.085:.55+n.j*.13+n.i*.01;return back(pr(t,7.1+far,7.5+far))}});
}

// ---- since 1995
const YEARS=[...Array(33).keys()].map(i=>1995+i);
function drawSince(t){
  fill(G[0]);const wipe=io(pr(t,5.75,6.75)),k=940/245.6,cy=1130,i=Math.round(io(pr(t,1.9,5.3))*32),grow=io(pr(t,1.15,1.8));
  let yr=YEARS[i];if(String(yr).includes('4'))yr--;               // the display font has no 4; the count is far too quick to see it
  const two=seats.filter(n=>n.j<2).sort((p,q)=>p.i-q.i||p.j-q.j);    // 32 places for 32 years
  const scene=(c1,c2)=>{two.forEach((n,z)=>{const at0=1.9+3.4*(z+1)/32,q=back(pr(i,z,z+1)>=1?pr(t,at0-.25,at0+.15):0),p=seat(n,540,cy,k,io(pr(t,6.6,8.4))*22.5);put(p.x,p.y,p.a,p.s*q,c1(n))});
    const c=back(pr(t,6.05,6.6)),txt=(s,size,col,z)=>{if(z<=0)return;x.save();x.translate(540,cy);x.scale(z,z);x.font=`700 ${size}px "All Round Gothic"`;x.textAlign='center';x.fillStyle=col;x.fillText(s,0,size*.355);x.restore()};
    txt(String(yr),L(400,160,grow),c2,pr(t,0,.05)*back(pr(t,.15,.65))*(1-pr(t,5.8,6.05)));txt('30',300,c2,c*(1-io(pr(t,8.5,8.85))))};
  if(t<8.9)scene(()=>Y,'#fff');
  if(wipe>0){x.save();x.beginPath();x.arc(540,cy,wipe*1550,0,7);x.clip();fill(Y);if(t<8.9)scene(n=>G[n.j],G[0]);x.restore()}
  title('Where it','began.','#fff',Y,t,.3,1.75);title('Year after','year.','#fff',Y,t,2.3,5.4);title('This is','the 30th.',G[0],G[0],t,6.5,10.25);
  if(t>=8.9)card(t,10.6,{y:cy,D:940,turn:22.5,q:n=>n.j<2?1:back(pr(t,8.9+(n.j-2)*.14+n.i*.012,9.3+(n.j-2)*.14+n.i*.012))});
}

// ---- your place
const WHO=['doctors','engineers','teachers','lawyers','founders'],SKIN=[[G[0],Y,'#8DC63F'],['#8DC63F',G[0],DK],['#D7DF23',G[1],G[0]],[G[1],'#fff','#D7DF23'],[Y,G[0],G[1]],['#0B4A2A','#39B54A',Y]];
function drawPlace(t){
  fill(DK);
  if(t<5.6)for(let r=0;r<8;r++)for(let c=0;c<4;c++){if(r>1&&r<4)continue;const z=r*4+c,wt=Math.abs(r-2.5)*.11+rnd(z)*.25,p=back(pr(t,.05+wt,.5+wt))*(1-io(pr(t,4.35+rnd(z+50)*.6,4.75+rnd(z+50)*.6)));if(p<=0)continue;
    const beat=Math.floor(t/.78+rnd(z+9)),S=SKIN[Math.floor(rnd(z*3+7)*6)],hop=Math.abs(Math.sin((t/.78+rnd(z+9))*Math.PI))*14;x.save();x.translate(c*270+135,r*270+135);x.scale(p,p);box(-129,-129,258,258,38,S[0]);x.beginPath();x.roundRect(-129,-129,258,258,38);x.clip();
    if((z*7)%5===1)arcTile(-129,-129,258,S[0],S[1],S[2],beat);else{x.fillStyle=S[1];x.beginPath();x.arc(0,-52-hop,31,0,7);x.fill();put(0,60-hop*.4,Math.PI,3.15,S[2])}x.restore()}
  // who is coming
  const o=pr(t,4.2,4.5);line('Future',80,770,136,R,'#fff',pr(t,.3,.9),o);WHO.forEach((w,i)=>{const a=.5+i*.76;line(w,80,928,156,B,Y,pr(t,a,a+.4),i<4?pr(t,a+.66,a+.86):o)});
  // the ring with one place open
  const D=880,cy=1130,k=D/245.6,p=seat(HOME,540,cy,k),fly=io(pr(t,7.5,8.3)),lit=n=>pr(t,8.25+(Math.min(Math.abs(n.i-4),16-Math.abs(n.i-4)))*.06+n.j*.08,8.5+(Math.min(Math.abs(n.i-4),16-Math.abs(n.i-4)))*.06+n.j*.08);
  if(t>4.9&&t<10.6){for(const n of seats){if(n===HOME)continue;const a=4.95+n.j*.12+rnd(n.n)*.4,q=back(pr(t,a,a+.45)),z=seat(n,540,cy,k);put(z.x,z.y,z.a,z.s*q,mix(['#0B6B3B','#0F8246','#2C9A4B','#6A9F39','#9DA62A'][n.j],Y,lit(n)))}
    const g=pr(t,5.7,6.1)*(1-pr(t,8.1,8.3));if(g>0){x.save();x.globalAlpha=g*(.65+.35*Math.sin(t*7));x.translate(p.x,p.y);x.rotate(p.a);x.scale(p.s,p.s);x.strokeStyle=Y;x.lineWidth=2.2;x.setLineDash([3.6,4]);x.lineCap='round';x.stroke(N);x.restore()}
    if(fly>0){const s=L(9,p.s,fly);put(L(540,p.x,fly),L(2150,p.y,fly),L(Math.PI*1.35,p.a,fly),s*(1+.12*Math.sin(Math.PI*pr(t,8.25,8.55))),Y)}}
  title('One place','is yours.','#fff',Y,t,5.5,8.55);title('Come and','take it.','#fff',Y,t,8.9,10.25);
  if(t>=10.6)card(t,10.6,{y:cy,D,turn:0},true);
}

// ---- three days
const DAY=[['08','Friday',G[0],Y,'#fff',G[1],DK],['09','Saturday','#39B54A',DK,DK,'#8DC63F',G[0]],['10','Sunday',DK,Y,'#fff',G[0],'#8DC63F']];
function drawDays(t){
  fill(Y);
  // a quilt strip keeps turning under the first line
  const q=1-io(pr(t,1.9,2.4));if(t<2.5)[0,1,2,3,4,5].forEach(i=>{const p=back(pr(t,.2+i*.07,.65+i*.07));if(p<=0)return;x.save();x.translate(230+(i%3)*310,990+Math.floor(i/3)*310);x.scale(p,p);const c=[[G[0],G[1],'#D7DF23'],['#8DC63F',DK,Y],[DK,'#39B54A',G[0]],['#D7DF23',G[0],'#8DC63F'],[G[1],'#8DC63F',DK],['#fff',G[0],Y]][i];arcTile(-145,-145,290,c[0],c[1],c[2],i+io(pr(t,.8+(i%3)*.15,1.3+(i%3)*.15))+io(pr(t,1.4+(i%3)*.1,1.9+(i%3)*.1)));x.restore()});
  title('Keep three','days free.',G[0],G[0],t,.05,1.85+q*0);
  const sh=io(pr(t,8.4,9.3));
  DAY.forEach(([d,name,bg,fg,nm,a1,a2],i)=>{const a=2+i*2.13,p=io(pr(t,a,a+.6));if(p<=0)return;const e=t-a;
    const w=L(1080,260,sh),h=L(1920,260,sh),X=L(i===1?1080*(1-p):0,110+i*300,sh),y=L(i===1?0:(i?-1:1)*1920*(1-p),770,sh);
    x.save();x.beginPath();x.roundRect(X,y,w,h,64*sh);x.clip();x.fillStyle=bg;x.fillRect(X,y,w,h);x.translate(X,y);
    if(sh<1){x.save();x.globalAlpha=1-sh;const spin=io(pr(e,.5,1.1))+io(pr(e,1.3,1.9)),big=(cx,cy,z)=>{x.save();x.translate(cx,cy);x.rotate((z+spin)*Math.PI/2);x.beginPath();x.rect(-270,-270,540,540);x.clip();x.fillStyle=a1;x.beginPath();x.arc(-270,-270,520,0,7);x.fill();x.fillStyle=a2;x.beginPath();x.arc(-270,-270,260,0,7);x.fill();x.restore()};
      big(i===1?270:810,270,i===1?1:0);big(i===1?810:270,1650,i===1?3:2);x.restore()}
    const s=L(760,150,sh);x.fillStyle=mix(fg==='#fff'?'#FFFFFF':fg,i===1?DK:Y,sh);x.font=`700 ${s}px "All Round Gothic"`;x.textAlign='center';x.fillText(d,w/2,L(1185,130+53,sh)+(1-out(pr(e,.25,.85)))*300*(1-sh));x.restore();
    if(sh<.05&&p>.3)line(name,i===1?80:1000,1345,136,B,nm,pr(e,.6,1.1)*(p),pr(t,i<2?a+2.1:8.3,i<2?a+2.4:8.45),i===1?'left':'right')});
  title('See you','in Mankada.',G[0],G[0],t,9.2,10.4);
  if(t>=10.6)card(t,10.6,{y:900,D:20,turn:0,q:()=>pr(t,10.6,11.2)},false,true);
}
// ---- change your DP
let dps=null;                                                    // img/dp-switch.webp: Gen M's DP, then Profcon's
const sweep=(p,c)=>{if(p<=0)return;const X=L(1500,-420,p);x.fillStyle=c;x.beginPath();x.moveTo(X+400,0);x.lineTo(1080+500,0);x.lineTo(1080+500,1920);x.lineTo(X,1920);x.closePath();x.fill()};
function drawDP(t){
  const V='#5A63AD',CR='#E6EDA9',cy=1175,R0=372;
  fill(V);sweep(io(pr(t,4.4,5.5)),G[0]);sweep(io(pr(t,10,10.8)),Y);
  title('Hey,','Gen M.','#fff',CR,t,.15,2.05);title('Time for','a new DP.','#fff',CR,t,2.3,4.25);
  title('Change','your DP.','#fff',Y,t,5.3,7.45);title('A new one','every day.','#fff',Y,t,7.7,10);
  // ten n's around it, one for each day
  const gone=1-io(pr(t,10.15,10.6));
  for(let i=0;i<10;i++){const a=(i*36-90)*Math.PI/180,q=back(pr(t,5.45+i*.05,5.9+i*.05))*gone,on=pr(t,8+i*.19,8.2+i*.19),hop=1+.35*Math.sin(Math.PI*pr(t,8+i*.19,8.4+i*.19));put(540+461*Math.cos(a),cy+461*Math.sin(a),a+Math.PI/2,2.35*q*hop,mix('#11804C',Y,on))}
  // the DP is a coin: Gen M on one side, Profcon on the other
  const s=back(pr(t,.55,1.15))*gone;
  if(s>0){const turn=io(pr(t,4.4,5.6))*3*Math.PI,cs=Math.cos(turn),ours=cs<0,shake=Math.sin(t*34)*.05*Math.sin(Math.PI*pr(t,2.9,4.1)),beat=t>8&&t<10.1?1+.028*Math.abs(Math.sin((t-8)/.19*Math.PI)):1+.012*Math.sin(t*2.4);
    x.save();x.translate(540,cy-90*Math.sin(Math.PI*pr(t,4.4,5.6)));x.rotate(shake);x.scale(s*beat*Math.max(.03,Math.abs(cs)),s*beat);
    x.fillStyle=ours?Y:CR;x.beginPath();x.arc(0,0,R0+15,0,7);x.fill();x.beginPath();x.arc(0,0,R0,0,7);x.clip();if(dps)x.drawImage(dps,ours?640:0,0,640,640,-R0,-R0,R0*2,R0*2);x.restore()}
  if(t>10.25)card(t,11.1,{y:cy,D:800,turn:0,q:n=>back(pr(t,10.3+n.j*.05+rnd(n.n)*.15,10.65+n.j*.05+rnd(n.n)*.15))},false,false,['Get your DP','msmprofstudio.vercel.app']);
}
const film={dp:drawDP,path:drawPath,pause:drawPause,since:drawSince,place:drawPlace,days:drawDays}[which];
const draw=t=>{const S=cv.width/1080;x.setTransform(S,0,0,S,0,0);x.globalAlpha=1;film(t)};      // every film is drawn on a 1080 wide page
let t=0,last=0,raf=0,seen=false;
const size=()=>{if(!cv.isConnected&&cv.width===1080)return;const w=Math.round(Math.min(1080,cv.clientWidth*Math.min(devicePixelRatio||1,2)))||450;if(cv.width!==w){cv.width=w;cv.height=Math.round(w*16/9)}};
const show=()=>{size();draw(t)};
const step=now=>{t=(t+Math.min(.1,(now-last)/1000))%LONG;last=now;show();raf=requestAnimationFrame(step)};
// the logo's letters, without its ring (the ring is the one that moves)
const ready=Promise.all([which==='dp'&&(async()=>{const i=new Image();i.src='img/dp-switch.webp';await i.decode();dps=i})(),fetch('img/home/lockup.svg').then(r=>r.text()).then(async s=>{const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s.replace(/<g fill="#[0-9a-f]+">[^]*?<\/g>/gi,''));await im.decode();
  const c=document.createElement('canvas');c.width=860;c.height=264;c.getContext('2d').drawImage(im,0,0,860,860*252/822);words=c}),
  ...[['700 50px "All Round Gothic"'],['400 50px "All Round Gothic"'],['600 50px "Cooper Hewitt"'],['50px Dhikk','മ']].map(a=>document.fonts.load(...a))].map(p=>p&&p.catch(()=>{}))).then(()=>{if(seen&&!raf)show()});
return{ready,get paused(){return !raf},at(s){seen=true;t=s;show()},play(){if(raf)return;seen=true;last=performance.now();raf=requestAnimationFrame(step)},pause(){cancelAnimationFrame(raf);raf=0}};
};
