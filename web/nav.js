/* The bar at the bottom of the screen on phones, the same on the home page and in the studio.
   Four tabs on frosted glass; the Profcon logo in the middle opens "Create": everything you can make. */
(() => {
  const studio = !!document.getElementById('view-findme'), home = !!document.getElementById('board');     // else: the sticker or course page
  const to = (h) => (studio ? '' : 'studio.html') + h;
  const words = {
    en: { bar: 'Main', home: 'Home', photos: 'Photos', create: 'Create', hl: 'Highlights', prog: 'Programme', make: 'What do you want to make?', close: 'Close',
      dp: 'Profile picture', dp_s: 'With your photo, or ready-made', group: 'Group DP', group_s: 'Big letters, your colour', wall: 'Wallpaper', wall_s: 'Six for your lock screen', reel: 'Reel frame', reel_s: 'Put your clip in a Profcon frame', story: 'Insta story', story_s: 'Eleven ready to post, six move', course: 'My course card', course_s: 'I’m going to Profcon, the way your course says it', card: 'Photo card', card_s: 'From the event photos you are in', stick: 'Sticker', stick_s: 'For WhatsApp, with your name' },
    ml: { bar: 'പ്രധാന മെനു', home: 'ഹോം', photos: 'ഫോട്ടോകൾ', create: 'ഉണ്ടാക്കാം', hl: 'ഹൈലൈറ്റ്സ്', prog: 'പരിപാടി', make: 'എന്താണ് ഉണ്ടാക്കേണ്ടത്?', close: 'അടയ്ക്കൂ',
      dp: 'പ്രൊഫൈൽ ചിത്രം', dp_s: 'നിങ്ങളുടെ ഫോട്ടോയുമായി, അല്ലെങ്കിൽ റെഡിമെയ്ഡ്', group: 'ഗ്രൂപ്പ് ഡിപി', group_s: 'വലിയ അക്ഷരം, ഇഷ്ടമുള്ള നിറം', wall: 'വാൾപേപ്പർ', wall_s: 'ലോക്ക് സ്ക്രീനിന് ആറെണ്ണം', reel: 'റീൽ ഫ്രെയിം', reel_s: 'നിങ്ങളുടെ വീഡിയോ Profcon ഫ്രെയിമിൽ', story: 'ഇൻസ്റ്റ സ്റ്റോറി', story_s: 'പോസ്റ്റ് ചെയ്യാൻ റെഡിയായ പതിനൊന്നെണ്ണം', course: 'എന്റെ കോഴ്സ് കാർഡ്', course_s: 'നിങ്ങളുടെ കോഴ്സിന്റെ ഭാഷയിൽ ഒരു Profcon കാർഡ്', card: 'ഫോട്ടോ കാർഡ്', card_s: 'നിങ്ങളുള്ള ഇവന്റ് ഫോട്ടോകളിൽ നിന്ന്', stick: 'സ്റ്റിക്കർ', stick_s: 'നിങ്ങളുടെ പേരുമായി, വാട്ട്സ്ആപ്പിന്' },
  };
  const lang = () => (studio && localStorage.getItem('ps-lang') === 'ml' ? 'ml' : 'en');     // the home page is in English
  const n = 'M-18.6-19.6V1a18.6 18.6 0 0 0 37.2 0V-19.6H7.15V1a7.15 7.15 0 0 1-14.3 0V-19.6Z';
  const ic = {
    home: '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>',
    photos: '<circle cx="12" cy="7.2" r="3.4"/><path d="M5.5 20v-2.5a6.5 6.5 0 0 1 13 0V20"/>',
    hl: '<path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8L7 19l1.100-5.500L4 9.700 9.600 9z"/>',
    prog: '<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10.500h16M8.500 3.500v4M15.500 3.500v4"/>',
  };
  const art = {
    dp: `<circle cx="0" cy="-15" r="8" fill="#FFDD00"/><path fill="#8DC63F" d="${n}" transform="translate(0 13) rotate(180) scale(.8)"/>`,
    group: '<circle r="27" fill="#006838"/><path d="M-25.500 9h51A27 27 0 0 1-25.500 9z" fill="#fff"/><path d="M-14 2v-16l7 9 7-9V2M5-14h13M11.500-14V2" fill="none" stroke="#FFDD00" stroke-width="5" stroke-linejoin="round"/>',
    wall: '<rect x="-14" y="-28" width="28" height="56" rx="8" fill="#FFDD00"/><circle cx="0" cy="4" r="6.500" fill="#006838"/><path d="M-14 9C-6 4 6 14 14 8V20a8 8 0 0 1-8 8H-6a8 8 0 0 1-8-8z" fill="#009444"/>',
    reel: `<path fill="#006838" d="${n}" transform="translate(0 -13) rotate(180) scale(.66)"/><path fill="#006838" d="${n}" transform="translate(0 12) scale(.66)"/><path fill="#fff" d="M-4-7v13l11-6.500z"/>`,
    story: `<rect x="-17" y="-28" width="34" height="56" rx="9" fill="#FFDD00"/><path d="M-10-20H-2M3-20h7" stroke="#006838" stroke-width="3" stroke-linecap="round"/><circle cx="0" cy="-5" r="5.500" fill="#006838"/><path fill="#006838" d="${n}" transform="translate(0 13) rotate(180) scale(.5)"/>`,
    course: `<g transform="rotate(-7)"><rect x="-22" y="-27" width="44" height="54" rx="8" fill="#fff"/><path d="M-22-19a8 8 0 0 1 8-8h28a8 8 0 0 1 8 8v6h-44z" fill="#39B54A"/><path d="M-13-3H13M-13 6H5" stroke="#006838" stroke-width="4" stroke-linecap="round"/><path d="m-2 16 5 5 10-11" fill="none" stroke="#006838" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    card: '<rect x="-21" y="-25" width="42" height="50" rx="8" fill="#FFDD00"/><rect x="-14" y="-18" width="28" height="26" rx="5" fill="#006838"/><path d="M-13 16H8" stroke="#006838" stroke-width="4" stroke-linecap="round"/>',
    stick: `<g transform="rotate(-14)"><path fill="#FFDD00" stroke="#fff" stroke-width="12" stroke-linejoin="round" d="${n}" transform="rotate(180)"/><path fill="#FFDD00" d="${n}" transform="rotate(180)"/></g>`,
  };
  const css = document.createElement('style');
  css.textContent = `
.pnav,.pmake,.pfab{display:none}
@media (max-width:860px){
.pnav{position:fixed;z-index:45;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));translate:-50% 0;width:min(100% - 20px,440px);height:62px;display:grid;grid-template-columns:repeat(5,1fr);align-items:center;padding:0 4px;border-radius:9999px;font:600 11px/1 "Cooper Hewitt","CH",system-ui,sans-serif;color:#00371b;isolation:isolate;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;box-shadow:0 10px 30px rgb(0 25 12/.16),0 1px 4px rgb(0 25 12/.08);transition:scale .4s cubic-bezier(.2,1.7,.4,1)}
.pnav .glass-bg{position:absolute;inset:0;z-index:-2;border-radius:inherit;pointer-events:none;background:linear-gradient(180deg,rgb(250 252 250/.78),rgb(255 255 255/.7));box-shadow:inset 0 0 0 1px rgb(255 255 255/.75),inset 0 1.5px 1px rgb(255 255 255/.95),0 0 0 .5px rgb(0 25 12/.1);-webkit-backdrop-filter:blur(16px) saturate(190%);backdrop-filter:blur(16px) saturate(190%)}
.pnav .pill{position:absolute;z-index:-1;left:0;top:4px;height:54px;width:0;border-radius:9999px;pointer-events:none;will-change:transform;--l:0}
.pnav .pill::before,.pnav .pill::after{content:"";position:absolute;inset:0;border-radius:inherit}
.pnav .pill::before{opacity:calc(1 - var(--l));background:rgb(0 30 15/.095)}
.pnav .pill::after{opacity:var(--l);background:linear-gradient(180deg,rgb(255 255 255/.5),rgb(255 255 255/.16));box-shadow:inset 0 0 0 1px rgb(255 255 255/.95),inset 0 3px 5px -1px #fff,inset 0 -5px 8px -4px rgb(0 40 20/.22),0 0 0 .5px rgb(0 25 12/.2),0 8px 22px rgb(0 25 12/.22)}
.pnav.press{scale:1.02}.pnav.press .pill{-webkit-backdrop-filter:blur(2px) saturate(150%);backdrop-filter:blur(2px) saturate(150%)}
.pnav a{display:grid;justify-items:center;align-content:center;gap:6px;height:54px;color:inherit;text-decoration:none;border-radius:9999px;-webkit-tap-highlight-color:transparent;min-width:0;white-space:nowrap}
.pnav svg.i{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.pnav a svg,.pnav a span{transition:transform .35s cubic-bezier(.2,1.6,.4,1)}.pnav a.lit svg{stroke-width:2.2;fill:currentColor;fill-opacity:.14}.pnav a.hot svg{transform:scale(1.16)}.pnav a.hot span{transform:scale(1.05)}
.pnav a:nth-of-type(3){grid-column:4}
.pfab{position:fixed;z-index:45;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));translate:-50% 0;width:72px;height:88px;border:0;padding:0 0 11px;background:none;display:grid;justify-items:center;align-content:end;gap:5px;font:600 11px/1 "Cooper Hewitt","CH",system-ui,sans-serif;color:#00371b;white-space:nowrap;-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.pfab i{box-sizing:border-box;width:62px;height:62px;border-radius:50%;background:#ffdd00;border:4px solid #fff;box-shadow:0 6px 16px rgb(0 104 56/.35);display:grid;place-items:center;transition:transform .35s cubic-bezier(.2,1.4,.4,1)}.pfab img{width:44px;height:44px;display:block;pointer-events:none}
.pfab:active i{transform:scale(1.08)}.pfab[aria-expanded=true] i{transform:rotate(90deg) scale(1.06)}
.pnav a:focus-visible,.pfab:focus-visible{outline:3px solid #009444;outline-offset:-3px}.pfab:focus-visible{outline:0}.pfab:focus-visible i{outline:3px solid #009444;outline-offset:2px}
@media (prefers-reduced-transparency:reduce){.pnav .glass-bg{background:#fff;-webkit-backdrop-filter:none;backdrop-filter:none}}
.pmake{position:fixed;inset:0;z-index:44;background:rgb(0 55 27/.45);align-items:end;padding:12px 10px calc(110px + env(safe-area-inset-bottom))}
.pmake.on{display:flex}
.pmake>div{box-sizing:border-box;max-height:100%;overflow-y:auto;overscroll-behavior:contain;width:min(100%,440px);margin:auto auto 0;background:#fff;border-radius:28px;padding:18px 14px 16px;animation:pup .28s cubic-bezier(.2,1.2,.4,1)}@keyframes pup{from{transform:translateY(40px);opacity:0}}
.pmake .x{float:right;width:40px;height:40px;margin:-8px -2px 0 8px;border:0;border-radius:50%;padding:0;display:grid;place-items:center;background:#eef3ef;color:#00371b}.pmake .x svg{width:20px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}.pmake h2{margin:0 6px 14px;font:700 21px/1.2 "All Round Gothic","CH","Cooper Hewitt",sans-serif;color:#006838}
.pmake ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pmake a{display:block;border-radius:22px;padding:9px 13px 12px;text-decoration:none;font:400 13.5px/1.35 "Cooper Hewitt","CH",sans-serif;height:100%}
.pmake a b{display:block;font:700 17px/1.2 "All Round Gothic","CH","Cooper Hewitt",sans-serif;margin:5px 0 2px}.pmake a svg{display:block;width:44px;height:44px;margin-left:-4px}
.pmake a:focus-visible{outline:3px solid #009444;outline-offset:2px}
body.in-live .pfab,body.in-live .pnav,body.in-live .pmake{display:none}
${studio ? `body{padding-bottom:calc(112px + env(safe-area-inset-bottom))}body.public .tabs{display:none}.toast{bottom:calc(112px + env(safe-area-inset-bottom))}.zip-bar{bottom:calc(112px + env(safe-area-inset-bottom))}` : ''}
}
@media (prefers-reduced-motion:reduce){.pmake>div{animation:none}.pnav,.pfab i,.pnav a svg,.pnav a span{transition:none}}`;
  document.head.append(css);
  const bar = document.createElement('nav'); bar.className = 'pnav';
  const sheet = document.createElement('div'); sheet.className = 'pmake'; sheet.id = 'pmake';
  const btn = document.createElement('button'); btn.className = 'pfab'; btn.type = 'button'; btn.setAttribute('aria-controls', 'pmake'); btn.setAttribute('aria-expanded', 'false');
  btn.onclick = () => open(!sheet.classList.contains('on'));
  function draw() {
    const w = words[lang()], item = (k, href, tab) => `<a href="${href}" data-t="${tab}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg><span>${w[k]}</span></a>`;
    bar.setAttribute('aria-label', w.bar);
    bar.innerHTML = '<i class="glass-bg"></i><i class="pill"></i>' + item('home', home ? '#main' : './', 'home') + item('photos', to('#/findme'), 'findme') + item('hl', to('#/highlights'), 'highlights') + item('prog', to('#/programme'), 'programme');
    btn.innerHTML = `<i><img src="img/mark.svg" alt="" draggable="false"></i><span>${w.create}</span>`;
    const make = [['dp', to('#/assets/dps'), '#006838', '#fff'], ['group', 'group.html', '#FFDD00', '#00371B'], ['wall', to('#/assets/wallpapers'), '#8DC63F', '#00371B'], ['course', 'course.html', '#D7DF23', '#00371B'], ['reel', to('#/assets/reels'), '#39B54A', '#00371B'], ['story', home ? '#stories' : './#stories', '#00371B', '#fff'], ['card', to('#/findme'), '#D7DF23', '#00371B'], ['stick', 'sticker.html', '#009444', '#fff']];
    sheet.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${w.make}"><button class="x" type="button" aria-label="${w.close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><h2>${w.make}</h2><ul>${make.map(([k, h, bg, fg]) => `<li><a href="${h}" data-k="${k}" style="background:${bg};color:${fg}"><svg viewBox="-32 -32 64 64" aria-hidden="true">${art[k]}</svg><b>${w[k]}</b>${w[`${k}_s`]}</a></li>`).join('')}</ul></div>`;
    S.x = null; sheet.querySelector('.x').onclick = () => { open(false); btn.focus({ preventScroll: true }); };
    mark();
  }
  function open(on) { sheet.classList.toggle('on', on); btn.setAttribute('aria-expanded', on); if (on) sheet.querySelector('a').focus({ preventScroll: true }); }
  function mark() {
    const now = studio ? (location.hash.replace(/^#\//, '').split(/[/?]/)[0] || 'findme') : home ? 'home' : '';
    tabs().forEach((a) => (a.dataset.t === now ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const on = tabs().find((a) => a.hasAttribute('aria-current'));
    if (on) aim(on); else { light(null); S.x = null; bar.querySelector('.pill').style.opacity = 0; }          // the library, stickers and cards have no tab
  }
  // ------------------------------------------------ the highlight is a drop of glass on a spring: it lifts under the finger, stretches as it moves and settles
  const still = matchMedia('(prefers-reduced-motion:reduce)'), tabs = () => [...bar.querySelectorAll('a')];
  const S = { x: null, v: 0, l: 0, vl: 0, to: 0, up: 0, raf: 0, at: 0 };
  const light = (tab) => tabs().forEach((t) => t.classList.toggle('lit', t === tab));
  function aim(tab, left) {
    if (left === undefined) { left = tab.offsetLeft; light(tab); }
    if (!tab.offsetWidth) return;                             // the bar is not on this screen
    Object.assign(bar.querySelector('.pill').style, { width: `${tab.offsetWidth}px`, opacity: 1 }); S.to = left;
    if (S.x === null) S.x = left;
    if (!S.raf) { S.at = performance.now(); S.raf = requestAnimationFrame(spring); }
  }
  function lift(on) { S.up = on ? 1 : 0; bar.classList.toggle('press', on); if (!on) tabs().forEach((t) => t.classList.remove('hot')); if (!S.raf) { S.at = performance.now(); S.raf = requestAnimationFrame(spring); } }
  function spring(now) {
    const pill = bar.querySelector('.pill');
    for (let ms = Math.min(now - S.at, 48); ms > 0; ms -= 4) { const d = Math.min(ms, 4) / 1000; S.v += ((S.to - S.x) * 430 - S.v * 27) * d; S.x += S.v * d; S.vl += ((S.up - S.l) * 520 - S.vl * 25) * d; S.l += S.vl * d; }
    S.at = now;
    const rest = still.matches || (Math.abs(S.to - S.x) + Math.abs(S.v) / 30 < .2 && Math.abs(S.up - S.l) + Math.abs(S.vl) / 30 < .01);
    if (rest) { S.x = S.to; S.l = S.up; S.v = S.vl = 0; }
    const pull = Math.min(Math.abs(S.v) / 3200, .26);
    pill.style.transform = `translateX(${S.x}px) scale(${1 + .15 * S.l + pull}, ${1 + .34 * S.l - pull * .55})`; pill.style.setProperty('--l', Math.min(Math.max(S.l, 0), 1));
    S.raf = rest ? 0 : requestAnimationFrame(spring);
  }
  function heat(tab) { light(tab); tabs().forEach((t) => t.classList.toggle('hot', t === tab)); }
  // a tap opens a tab; sliding along the bar and letting go does too
  let hold = null, slid = 0;
  bar.addEventListener('dragstart', (e) => e.preventDefault());
  bar.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });       // no text magnifier on a long press; it also stops the click, so a touch is opened below
  bar.addEventListener('pointerdown', (e) => {
    const tab = e.target.closest('a'); if (!tab || !e.isPrimary || e.button) return;
    hold = { id: e.pointerId, x0: e.clientX, on: false, tab };
    heat(tab); aim(tab); lift(true);
  });
  bar.addEventListener('pointermove', (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    if (!hold.on) { if (Math.abs(e.clientX - hold.x0) < 8) return; hold.on = true; bar.setPointerCapture(e.pointerId); }
    const all = tabs(), w = all[0].offsetWidth, x = e.clientX - bar.getBoundingClientRect().left;
    const left = Math.min(Math.max(x - w / 2, all[0].offsetLeft), all[all.length - 1].offsetLeft); aim(all[0], left);
    const tab = all.reduce((a, b) => (Math.abs(b.offsetLeft - left) < Math.abs(a.offsetLeft - left) ? b : a));
    if (tab !== hold.tab) { heat(tab); if (navigator.vibrate) navigator.vibrate(8); hold.tab = tab; }
  });
  /** Land on the tab first, then open it. Inside the studio the page changes at once. */
  function go(tab) {
    aim(tab); heat(tab); const here = tab.hasAttribute('aria-current') || tab.href.split('#')[0] === location.href.split('#')[0];
    setTimeout(() => lift(false), 130); setTimeout(() => tab.click(), still.matches || here ? 0 : 240);
  }
  const drop = (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const { on, tab } = hold; hold = null;
    if (e.type === 'pointercancel') { lift(false); mark(); return; }
    if (on || e.pointerType === 'touch') { slid = Date.now(); open(false); go(tab); } else setTimeout(() => { if (!hold) lift(false); }, 130);        // a mouse click: opened below
  };
  bar.addEventListener('pointerup', drop); bar.addEventListener('pointercancel', drop);
  bar.addEventListener('click', (e) => {
    if (!e.isTrusted) return;
    if (Date.now() - slid < 400) { e.preventDefault(); e.stopPropagation(); return; }                       // the finger let go after a slide: not a tap
    const tab = e.target.closest('a'); if (!tab || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); go(tab);
  }, true);
  addEventListener('pageshow', (e) => { if (e.persisted) { S.x = null; lift(false); mark(); } });                                                                              // back button: the highlight goes home

  addEventListener('resize', () => { S.x = null; mark(); });
  sheet.onclick = (e) => {
    const a = e.target.closest('a');
    if (a || e.target === sheet) open(false);
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.classList.contains('on')) { open(false); btn.focus(); } });
  addEventListener('hashchange', mark);
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#langBtn')) setTimeout(draw); });
  document.body.append(sheet, bar, btn); draw();
})();
