/* The bar at the bottom of the screen on phones, the same on the home page and in the studio.
   The ring in the middle opens "Create": everything you can make. */
(() => {
  const studio = !!document.getElementById('view-findme'), home = !!document.getElementById('board');     // else: the sticker page
  const to = (h) => (studio ? '' : 'studio.html') + h;
  const words = {
    en: { bar: 'Main', home: 'Home', photos: 'Photos', create: 'Create', hl: 'Highlights', prog: 'Programme', make: 'What do you want to make?', close: 'Close',
      dp: 'Profile picture', dp_s: 'Your face in the Profcon ring', reel: 'Reel frame', reel_s: 'Put your clip in a Profcon frame', story: 'Insta story', story_s: 'Eleven ready to post, six move', card: 'Photo card', card_s: 'From the event photos you are in', stick: 'Sticker', stick_s: 'For WhatsApp, with your name' },
    ml: { bar: 'പ്രധാന മെനു', home: 'ഹോം', photos: 'ഫോട്ടോകൾ', create: 'ഉണ്ടാക്കാം', hl: 'ഹൈലൈറ്റ്സ്', prog: 'പരിപാടി', make: 'എന്താണ് ഉണ്ടാക്കേണ്ടത്?', close: 'അടയ്ക്കൂ',
      dp: 'പ്രൊഫൈൽ ചിത്രം', dp_s: 'Profcon റിങ്ങിൽ നിങ്ങളുടെ മുഖം', reel: 'റീൽ ഫ്രെയിം', reel_s: 'നിങ്ങളുടെ വീഡിയോ Profcon ഫ്രെയിമിൽ', story: 'ഇൻസ്റ്റ സ്റ്റോറി', story_s: 'പോസ്റ്റ് ചെയ്യാൻ റെഡിയായ പതിനൊന്നെണ്ണം', card: 'ഫോട്ടോ കാർഡ്', card_s: 'നിങ്ങളുള്ള ഇവന്റ് ഫോട്ടോകളിൽ നിന്ന്', stick: 'സ്റ്റിക്കർ', stick_s: 'നിങ്ങളുടെ പേരുമായി, വാട്ട്സ്ആപ്പിന്' },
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
    reel: `<path fill="#006838" d="${n}" transform="translate(0 -13) rotate(180) scale(.66)"/><path fill="#006838" d="${n}" transform="translate(0 12) scale(.66)"/><path fill="#fff" d="M-4-7v13l11-6.500z"/>`,
    story: `<rect x="-17" y="-28" width="34" height="56" rx="9" fill="#FFDD00"/><path d="M-10-20H-2M3-20h7" stroke="#006838" stroke-width="3" stroke-linecap="round"/><circle cx="0" cy="-5" r="5.500" fill="#006838"/><path fill="#006838" d="${n}" transform="translate(0 13) rotate(180) scale(.5)"/>`,
    card: '<rect x="-21" y="-25" width="42" height="50" rx="8" fill="#FFDD00"/><rect x="-14" y="-18" width="28" height="26" rx="5" fill="#006838"/><path d="M-13 16H8" stroke="#006838" stroke-width="4" stroke-linecap="round"/>',
    stick: `<g transform="rotate(-14)"><path fill="#FFDD00" stroke="#fff" stroke-width="12" stroke-linejoin="round" d="${n}" transform="rotate(180)"/><path fill="#FFDD00" d="${n}" transform="rotate(180)"/></g>`,
  };
  const css = document.createElement('style');
  css.textContent = `
.pnav,.pmake{display:none}
@media (max-width:860px){
.pnav{position:fixed;z-index:45;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));translate:-50% 0;width:min(100% - 20px,440px);height:66px;display:grid;grid-template-columns:repeat(5,1fr);align-items:center;padding:0 6px;border-radius:9999px;font:600 11.5px/1 "Cooper Hewitt","CH",system-ui,sans-serif;color:#00371b;
background:linear-gradient(160deg,rgb(255 255 255/.75),rgb(255 255 255/.35) 45%,rgb(255 255 255/.55)),rgb(255 255 255/.5);border:1px solid rgb(255 255 255/.95);box-shadow:0 10px 30px rgb(20 40 30/.24),inset 0 1px 0 rgb(255 255 255/.95),inset 0 0 24px rgb(255 255 255/.18);-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%)}
.pnav a,.pnav button{display:grid;justify-items:center;align-content:center;gap:5px;height:56px;border:0;background:none;padding:0;font:inherit;color:inherit;text-decoration:none;border-radius:9999px;-webkit-tap-highlight-color:transparent;min-width:0}
.pnav svg.i{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.pnav a[aria-current=page]{color:#006838}.pnav a[aria-current=page] svg.i{fill:rgb(0 148 68/.22);stroke-width:2.2}
.pnav a span,.pnav button span{white-space:nowrap}
.pnav button{position:relative;height:66px;align-content:end;padding-bottom:10px}
.pnav button i{position:absolute;left:50%;bottom:27px;translate:-50% 0;width:62px;height:62px;border-radius:50%;background:#ffdd00;border:4px solid #fff;box-shadow:0 6px 16px rgb(0 104 56/.35);display:grid;place-items:center;transition:transform .35s cubic-bezier(.2,1.4,.4,1)}
.pnav button i img{width:46px;height:46px;display:block}.pnav button[aria-expanded=true] i{transform:rotate(90deg) scale(1.06)}
.pnav a:focus-visible,.pnav button:focus-visible{outline:3px solid #009444;outline-offset:-3px}
.pmake{position:fixed;inset:0;z-index:44;background:rgb(0 55 27/.45);align-items:end;padding:12px 10px calc(100px + env(safe-area-inset-bottom))}
.pmake.on{display:flex}
.pmake>div{width:min(100%,440px);margin:auto auto 0;background:#fff;border-radius:28px;padding:20px 16px 34px;animation:pup .28s cubic-bezier(.2,1.2,.4,1)}@keyframes pup{from{transform:translateY(40px);opacity:0}}
.pmake h2{margin:0 6px 14px;font:700 21px/1.2 "All Round Gothic","CH","Cooper Hewitt",sans-serif;color:#006838}
.pmake ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:8px}
.pmake a{display:block;border-radius:22px;padding:12px 14px 14px;text-decoration:none;font:400 13.5px/1.35 "Cooper Hewitt","CH",sans-serif;height:100%}
.pmake a b{display:block;font:700 17px/1.2 "All Round Gothic","CH","Cooper Hewitt",sans-serif;margin:8px 0 3px}.pmake a svg{display:block;width:64px;height:64px;margin-left:-4px}
.pmake li:last-child{grid-column:1/-1}.pmake li:last-child a{display:grid;grid-template-columns:64px 1fr;column-gap:12px;align-content:center}.pmake li:last-child svg{grid-row:1/3}.pmake li:last-child b{align-self:end;margin:0 0 3px}
.pmake a:focus-visible{outline:3px solid #009444;outline-offset:2px}
body.in-live .pnav,body.in-live .pmake{display:none}
${studio ? `body{padding-bottom:calc(92px + env(safe-area-inset-bottom))}body.public .tabs{display:none}.toast{bottom:calc(92px + env(safe-area-inset-bottom))}.zip-bar{bottom:calc(92px + env(safe-area-inset-bottom))}` : ''}
}
@media (prefers-reduced-motion:reduce){.pmake>div{animation:none}.pnav button i{transition:none}}`;
  document.head.append(css);
  const bar = document.createElement('nav'); bar.className = 'pnav';
  const sheet = document.createElement('div'); sheet.className = 'pmake'; sheet.id = 'pmake';
  let btn;
  function draw() {
    const w = words[lang()], item = (k, href, tab) => `<a href="${href}" data-t="${tab}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg><span>${w[k]}</span></a>`;
    bar.setAttribute('aria-label', w.bar);
    bar.innerHTML = item('home', home ? '#main' : './', 'home') + item('photos', to('#/findme'), 'findme')
      + `<button type="button" aria-expanded="false" aria-controls="pmake"><i><img src="img/mark.svg" alt=""></i><span>${w.create}</span></button>` + item('hl', to('#/highlights'), 'highlights') + item('prog', to('#/programme'), 'programme');
    const make = [['dp', to('#/assets/dp-ring'), '#006838', '#fff'], ['reel', to('#/assets/reels'), '#8DC63F', '#00371B'], ['story', home ? '#stories' : './#stories', '#00371B', '#fff'], ['card', to('#/findme'), '#D7DF23', '#00371B'], ['stick', 'sticker.html', '#009444', '#fff']];
    sheet.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${w.make}"><h2>${w.make}</h2><ul>${make.map(([k, h, bg, fg]) => `<li><a href="${h}" data-k="${k}" style="background:${bg};color:${fg}"><svg viewBox="-32 -32 64 64" aria-hidden="true">${art[k]}</svg><b>${w[k]}</b>${w[`${k}_s`]}</a></li>`).join('')}</ul></div>`;
    btn = bar.querySelector('button'); btn.onclick = () => open(!sheet.classList.contains('on'));
    mark();
  }
  function open(on) { sheet.classList.toggle('on', on); btn.setAttribute('aria-expanded', on); if (on) sheet.querySelector('a').focus({ preventScroll: true }); }
  function mark() {
    const now = studio ? (location.hash.replace(/^#\//, '').split(/[/?]/)[0] || 'findme') : home ? 'home' : '';
    bar.querySelectorAll('a').forEach((a) => (a.dataset.t === now ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  }
  sheet.onclick = (e) => {
    const a = e.target.closest('a');
    if (a && a.dataset.k === 'dp' && home) { e.preventDefault(); open(false); scrollTo({ top: 0 }); document.getElementById('file').click(); return; }   // the maker is right here
    if (a || e.target === sheet) open(false);
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.classList.contains('on')) { open(false); btn.focus(); } });
  addEventListener('hashchange', mark);
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#langBtn')) setTimeout(draw); });
  document.body.append(sheet, bar); draw();
})();
