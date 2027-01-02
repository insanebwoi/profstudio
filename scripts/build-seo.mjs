// Writes the reading pages (profcon-2027, profcon-dp, profcon-posters, ml), 404.html and sitemap.xml into web/.
// Change the words here, then run: node scripts/build-seo.mjs
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const SITE = 'https://msmprofstudio.vercel.app/', WEB = new URL('../web/', import.meta.url), REG = 'https://profcon.msmkerala.in/register';
const MAP = 'https://www.google.com/maps/place/khayaal+palace/data=!4m2!3m1!1s0x3ba7cd0009f46127:0x71799e8d19525dc4';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const pub = { '@type': 'Organization', '@id': SITE + '#org', name: 'ProfStudio', url: SITE, logo: SITE + 'img/icon-512.png', sameAs: ['https://www.instagram.com/profcon.msm/'] };
const event = (lang) => ({ '@type': 'Event', '@id': SITE + 'profcon-2027.html#event', name: '30th Profcon', alternateName: ['Profcon 2027', '30th MSM Profcon', 'Professional Students International Conference', 'പ്രൊഫ്കോൺ 2027'],
  description: 'A three-day conference for professional students, organised every year by Mujahid Students Movement (MSM), Kerala. Theme: Beyond the Algorithm. Guided by Revelation.',
  startDate: '2027-01-08', endDate: '2027-01-10', eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
  location: { '@type': 'Place', name: 'Khayaal Palace', hasMap: MAP, address: { '@type': 'PostalAddress', addressLocality: 'Mankada', addressRegion: 'Kerala', addressCountry: 'IN' } },
  image: [SITE + 'img/share-2027.jpg', SITE + 'img/icon-512.png'], url: 'https://profcon.msmkerala.in/', organizer: { '@type': 'Organization', name: 'Mujahid Students Movement (MSM) Kerala', url: 'https://profcon.msmkerala.in/' } });

const nav = `<a href="studio.html#/assets">Profile pictures</a><a href="studio.html#/assets/reels">Reel frames</a><a href="./#stories">Stories</a><a href="sticker.html">Stickers</a><a href="studio.html#/findme">Find my photos</a><a href="studio.html#/highlights">Highlights</a><a href="studio.html#/programme">Programme</a>`;
const links = [['profcon-2027.html', '30th Profcon 2027'], ['profcon-dp.html', 'Profcon DP'], ['profcon-posters.html', 'Posters and wallpapers'], ['ml.html', 'മലയാളം', 'ml'], ['studio.html', 'Photo studio'], ['design.html', 'Design kit'], ['https://www.instagram.com/profcon.msm/', 'Instagram']];
export const footNav = (self) => links.map(([h, n, l]) => `<a href="${h}"${l ? ` lang="${l}" hreflang="${l}"` : ''}${h === self ? ' aria-current="page"' : ''}>${n}</a>`).join('');

function page({ file, lang = 'en', title, desc, share, alt, crumb, ld = [], alts = '', intro, body, abs = false, noindex }) {
  const url = SITE + file, graph = [{ '@type': 'WebPage', '@id': url, url, name: title, description: desc, inLanguage: lang, isPartOf: { '@id': SITE + '#site' }, publisher: { '@id': SITE + '#org' }, primaryImageOfPage: SITE + share, breadcrumb: { '@id': url + '#crumb' } },
    { '@type': 'BreadcrumbList', '@id': url + '#crumb', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'ProfStudio', item: SITE }, { '@type': 'ListItem', position: 2, name: crumb, item: url }] }, { '@type': 'WebSite', '@id': SITE + '#site', name: 'ProfStudio', url: SITE, publisher: { '@id': SITE + '#org' } }, pub, ...ld];
  const ml = lang === 'ml';
  let h = `<!doctype html>
<!-- written by scripts/build-seo.mjs: change the words there -->
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${url}">
${alts}<meta property="og:type" content="website">
<meta property="og:site_name" content="ProfStudio">
<meta property="og:locale" content="${ml ? 'ml_IN' : 'en_IN'}">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title.replace(' · ProfStudio', ''))}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}${share}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(alt)}">
<meta name="twitter:card" content="summary_large_image">`}
<meta name="theme-color" content="#FFDD00">
<link rel="icon" href="img/mark.svg">
<link rel="apple-touch-icon" href="img/apple-touch-icon.png">
<link rel="preload" href="fonts/ARG-Bold.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="home.css">
<link rel="stylesheet" href="info.css">
${noindex ? '' : `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
`}</head>
<body>
<a class="skip" href="#main">${ml ? 'ഉള്ളടക്കത്തിലേക്ക്' : 'Skip to content'}</a>
<header class="top">
  <a class="logo" href="./" aria-label="Home"><img src="img/home/lockup.svg" alt="30th MSM Profcon" width="164" height="50"></a>
  <nav class="glass menu" aria-label="Main">${nav}</nav>
  <a class="btn small" href="${REG}">Get my pass</a>
</header>
<main class="info" id="main"${ml ? ' lang="ml"' : ''}>
${intro}
${body ? `<div class="sheet">${body}</div>` : ''}
</main>
<footer class="foot">
  <div class="wrap">
    <img class="foot-logo" src="img/home/lockup-yellow.svg" alt="30th MSM Profcon" width="260" height="80">
    <p>This is the fun side of Profcon, by the media team. Passes and official news are on <a href="https://profcon.msmkerala.in/">profcon.msmkerala.in</a>.</p>
    <nav aria-label="Footer">${footNav(file)}</nav>
  </div>
</footer>
<script src="nav.js"></script>
</body>
</html>
`;
  if (abs) h = h.replace(/(href|src)="(?!https?:|#|\/)(?:\.\/)?([^"]*)"/g, '$1="/$2"');      // 404 is shown at any address
  fs.writeFileSync(new URL(file, WEB), h);
}
const intro = (h1, p, acts, img) => `<section class="intro"><div class="wrap intro-in"><div><h1>${h1}</h1><p>${p}</p><p class="acts">${acts}</p></div>${img || ''}</div></section>`;
const btn = (h, n, c = '') => `<a class="btn${c}" href="${h}">${n}</a>`;
const facts = (a) => `<dl class="facts">${a.map(([t, d, s]) => `<div><dt>${t}</dt><dd>${d}${s ? `<small>${s}</small>` : ''}</dd></div>`).join('')}</dl>`;
const sec = (h, x) => `<section><h2>${h}</h2>${x}</section>`;
const ask = (a) => `<div class="ask">${a.map(([q, x]) => `<div><h3>${q}</h3><p>${x}</p></div>`).join('')}</div>`;
const ways = (a) => `<ul class="ways">${a.map(([h, n, s]) => `<li><a href="${h}">${n}<span>${s}</span></a></li>`).join('')}</ul>`;
const pics = (a, w, h) => `<ul class="pics">${a.map(([src, href, n, alt]) => `<li><a href="${href}"><img src="${src}" alt="${esc(alt)}" width="${w}" height="${h}" loading="lazy">${n}</a></li>`).join('')}</ul>`;
const both = `<link rel="alternate" hreflang="en" href="${SITE}profcon-2027.html">
<link rel="alternate" hreflang="ml" href="${SITE}ml.html">
<link rel="alternate" hreflang="x-default" href="${SITE}profcon-2027.html">
`;
const dp = (id, n, alt) => [`img/home/dp-${id}.webp`, `studio.html#/assets/ready-${id}`, n, alt];
const DPS = [dp('countmein', 'Count me in', 'Count me in, a ready-made 30th Profcon DP'), dp('light', 'Towards the light', 'Towards the light, a ready-made 30th Profcon DP'), dp('path', 'Right path', 'Right path, a ready-made 30th Profcon DP'), dp('pattern', 'Break the pattern', 'Break the pattern, a ready-made 30th Profcon DP'), dp('quilt', 'Quilt', 'Quilt, a ready-made 30th Profcon DP')];

page({ file: 'profcon-2027.html', title: '30th Profcon 2027: dates, venue, theme and pass · ProfStudio', crumb: '30th Profcon 2027', share: 'img/share-2027.jpg', alt: '30th Profcon, 8 to 10 January 2027, Mankada', alts: both, ld: [event()],
  desc: '30th Profcon is on 8, 9 and 10 January 2027 at Khayaal Palace, Mankada, Malappuram. What Profcon is, this year’s theme, who it is for and how to get your pass.',
  intro: intro('<span>30th Profcon,</span> January 2027', 'Three days in Mankada with professional students from across Kerala and beyond, organised by Mujahid Students Movement (MSM).', btn(REG, 'Get my pass') + btn('profcon-30.ics', 'Add to calendar', ' line'), '<img src="img/icon-512.png" alt="30th Profcon ring" width="512" height="512">'),
  body: facts([['When', '8–10 January 2027', 'Friday, Saturday and Sunday'], ['Where', 'Khayaal Palace, Mankada', `Malappuram, Kerala. <a href="${MAP}">Open in Google Maps</a>`], ['Theme', 'Beyond the Algorithm. Guided by Revelation.'], ['For', 'Professional students', 'From Kerala and outside Kerala'], ['Organised by', 'MSM Kerala', 'Mujahid Students Movement'], ['Pass', 'Online registration', `<a href="${REG}">Get your delegate pass</a>`]])
    + sec('What is Profcon?', '<p>Profcon is the Professional Students International Conference, held every year by Mujahid Students Movement (MSM). The first one was in 1995. Students of medicine, engineering, law, teaching, business and other professional courses spend three days together and discuss student life and the questions of our time from an Islamic perspective.</p>')
    + sec('This year’s theme', '<p><strong>Beyond the Algorithm. Guided by Revelation.</strong> Feeds and recommendations shape how we think, learn and decide. The 30th Profcon asks students to look past them, and to anchor their choices, careers and character in the guidance of Revelation.</p>')
    + sec('Questions', ask([['When is Profcon 2027?', 'From Friday 8 January to Sunday 10 January 2027.'], ['Where is Profcon 2027?', `At Khayaal Palace in Mankada, Malappuram district, Kerala. <a href="${MAP}">See it on the map</a>.`], ['How do I register for Profcon?', `Fill in the form at <a href="${REG}">profcon.msmkerala.in/register</a>. You don’t need an account. Your pass comes to your WhatsApp.`], ['Who can come?', 'Profcon is for students of professional courses, from Kerala and outside it. The form asks for your campus, course and year of study.'], ['Where do I get a Profcon DP?', 'Make one with your own photo, or take a ready-made one, on the <a href="profcon-dp.html">Profcon DP page</a>.'], ['How do I find my photos from Profcon?', 'Open <a href="studio.html#/findme">Find my photos</a> and take a selfie. It looks for the event photos you are in.']]))
    + sec('Get ready for Profcon', ways([['profcon-dp.html', 'Profcon DP maker', 'With your photo, or ready-made'], ['studio.html#/assets/reels', 'Reel frames', 'Put your clip in a Profcon frame'], ['profcon-posters.html', 'Posters, stories and wallpapers', 'Save and share'], ['course.html', 'Course cards', '“I’m going to Profcon”, the way your course says it'], ['sticker.html', 'Sticker maker', 'Your face and name on a Profcon sticker'], ['studio.html#/programme', 'Programme', 'What is on, day by day']])) });

page({ file: 'profcon-dp.html', title: 'Profcon DP maker: 30th Profcon profile picture · ProfStudio', crumb: 'Profcon DP', share: 'img/share-dp.jpg', alt: 'Profcon DP maker with five ready-made profile pictures',
  desc: 'Make your 30th Profcon DP for WhatsApp and Instagram. Use your own photo or save a ready-made one. Free, no sign-up, and your photo stays on your phone.',
  ld: [{ '@type': 'WebApplication', name: 'Profcon DP maker', url: SITE + 'profcon-dp.html', applicationCategory: 'MultimediaApplication', operatingSystem: 'Any', browserRequirements: 'Needs JavaScript', isAccessibleForFree: true, inLanguage: ['en', 'ml'], image: SITE + 'img/share-dp.jpg', offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }, publisher: { '@id': SITE + '#org' } }],
  intro: intro('<span>Make your</span> Profcon DP', 'Put your photo in a 30th Profcon frame, or take a ready-made picture. Save it, then set it on WhatsApp and Instagram.', btn('./', 'Make my DP') + btn('studio.html#/assets', 'See every DP', ' line'), '<img src="img/home/dp-countmein.webp" alt="Count me in, a 30th Profcon DP" width="360" height="360" fetchpriority="high">'),
  body: sec('How to make a Profcon DP', '<ol class="steps"><li><h3>Add your photo</h3><p>Open <a href="./">the DP maker</a> and pick a picture from your phone.</p></li><li><h3>Move it into place</h3><p>Drag it until your face sits well in the frame.</p></li><li><h3>Save or share</h3><p>Save it as a picture, or share it straight to WhatsApp.</p></li></ol>')
    + sec('Ready-made Profcon DPs', '<p>No photo needed. These say you are coming, and there is a new one on <a href="./#today">Today’s DP</a> every day until Profcon.</p><br>' + pics(DPS, 360, 360))
    + sec('Questions', ask([['Is the Profcon DP maker free?', 'Yes. There is nothing to pay and no account to make.'], ['Is my photo uploaded?', 'No. The DP is made inside your browser and your photo stays on your phone.'], ['What size is the DP?', '1080 × 1080 pixels, a square that suits WhatsApp, Instagram and Facebook.'], ['Are there frames for videos too?', 'Yes. <a href="studio.html#/assets/reels">Reel frames</a> put your clip in a Profcon frame, ready for Reels or Status.']])) });

const st = (f, n, alt) => [`img/stories/${f}.webp`, './#stories', n, alt], wl = (f, n) => [`img/wallpapers/${f}-small.jpg`, 'studio.html#/assets/wallpapers', n, `${n}, a 30th Profcon phone wallpaper`];
page({ file: 'profcon-posters.html', title: 'Profcon 2027 posters, status and wallpapers · ProfStudio', crumb: 'Posters, status and wallpapers', share: 'img/share-posters.jpg', alt: '30th Profcon stories and phone wallpapers',
  desc: 'Save 30th Profcon posters, WhatsApp status and Instagram story pictures, and phone wallpapers. Share them with your batch before 8 January 2027.',
  intro: intro('<span>Profcon posters,</span> status and wallpapers', 'Pick one, save it, and send it to your batch group. Each poster comes with a caption you can copy.', btn('studio.html#/assets/posters', 'See the posters') + btn('./#stories', 'See the stories', ' line'), '<img class="tall" src="img/stories/profcon-ready.webp" alt="Am I Profcon ready? A 30th Profcon story with boxes to tick" width="540" height="960" fetchpriority="high">'),
  body: sec('Stories and status', '<p>Made for Instagram Stories and WhatsApp Status. Six more of them move.</p><br>' + pics([st('profcon-ready', 'Profcon ready?', 'Profcon ready, a 30th Profcon story'), st('put-yourself-in', 'Put yourself in', 'Put yourself in, a 30th Profcon story'), st('tag-your-gang', 'Tag your gang', 'Tag your gang, a 30th Profcon story'), st('which-guided', 'What guided you?', 'A question story on the 30th Profcon theme'), st('which-tile', 'Which tile are you?', 'Which tile are you, a 30th Profcon story')], 540, 960))
    + sec('Phone wallpapers', '<p>Six for your lock screen, with the Profcon dates and place in small letters.</p><br>' + pics([wl('one-lit', 'One lit'), wl('sunrise', 'Sunrise'), wl('sunrise-light', 'Sunrise, light'), wl('open-door', 'Open door'), wl('algorithm', 'Algorithm'), wl('dates', 'Dates')], 360, 780))
    + sec('More to make', ways([['profcon-dp.html', 'Profcon DP maker', 'With your photo, or ready-made'], ['studio.html#/assets/reels', 'Reel frames', 'Put your clip in a Profcon frame'], ['course.html', 'Course cards', '“I’m going to Profcon”, the way your course says it'], ['profcon-2027.html', 'About the 30th Profcon', 'Dates, venue, theme and pass']])) });

page({ file: 'ml.html', lang: 'ml', title: '30-ാമത് പ്രൊഫ്കോൺ 2027: തീയതി, സ്ഥലം, പാസ് · ProfStudio', crumb: 'മലയാളം', share: 'img/share-2027.jpg', alt: '30-ാമത് പ്രൊഫ്കോൺ, 2027 ജനുവരി 8 മുതൽ 10 വരെ, മങ്കട', alts: both, ld: [event()],
  desc: '30-ാമത് പ്രൊഫ്കോൺ 2027 ജനുവരി 8, 9, 10 തീയതികളിൽ മലപ്പുറം മങ്കടയിലെ ഖയാൽ പാലസിൽ. പ്രമേയം, രജിസ്ട്രേഷൻ, ഡിപി, പോസ്റ്റർ, ഫോട്ടോകൾ എന്നിവയെല്ലാം ഇവിടെ.',
  intro: intro('മുപ്പതാമത് പ്രൊഫ്കോൺ', '2027 ജനുവരി 8, 9, 10 തീയതികളിൽ മങ്കടയിൽ. കേരളത്തിനകത്തും പുറത്തുമുള്ള പ്രൊഫഷണൽ വിദ്യാർത്ഥികൾ ഒന്നിക്കുന്ന മൂന്ന് ദിവസം.', btn(REG, 'പാസ് എടുക്കാം') + btn('./', 'ഡിപി ഉണ്ടാക്കാം', ' line'), '<img src="img/icon-512.png" alt="30-ാമത് പ്രൊഫ്കോൺ ലോഗോ" width="512" height="512">'),
  body: facts([['എപ്പോൾ', '2027 ജനുവരി 8–10', 'വെള്ളി, ശനി, ഞായർ'], ['എവിടെ', 'ഖയാൽ പാലസ്, മങ്കട', `മലപ്പുറം, കേരളം. <a href="${MAP}">ഗൂഗിൾ മാപ്പിൽ കാണാം</a>`], ['പ്രമേയം', 'Beyond the Algorithm. Guided by Revelation.', 'അൽഗോരിതത്തിന്റെ ലൂപ്പിലല്ല, ദിവ്യബോധനത്തിന്റെ തണലിൽ'], ['സംഘാടനം', 'എം.എസ്.എം കേരള', 'മുജാഹിദ് സ്റ്റുഡന്റ്സ് മൂവ്മെന്റ്']])
    + sec('എന്താണ് പ്രൊഫ്കോൺ?', '<p>പ്രൊഫഷണൽ വിദ്യാർത്ഥികൾക്കായി മുജാഹിദ് സ്റ്റുഡന്റ്സ് മൂവ്മെന്റ് (എം.എസ്.എം) എല്ലാ വർഷവും നടത്തുന്ന അന്താരാഷ്ട്ര സമ്മേളനമാണ് പ്രൊഫ്കോൺ. 1995-ലായിരുന്നു ആദ്യത്തേത്. മെഡിസിൻ, എഞ്ചിനീയറിംഗ്, നിയമം, അധ്യാപനം തുടങ്ങിയ കോഴ്സുകളിലെ വിദ്യാർത്ഥികൾ വിദ്യാർത്ഥി ജീവിതത്തിലെ വിഷയങ്ങൾ ഇസ്‌ലാമിക കാഴ്ചപ്പാടിൽ ചർച്ച ചെയ്യുന്നു.</p>')
    + sec('ചോദ്യങ്ങൾ', ask([['പ്രൊഫ്കോൺ 2027 എപ്പോഴാണ്?', '2027 ജനുവരി 8 വെള്ളിയാഴ്ച മുതൽ ജനുവരി 10 ഞായറാഴ്ച വരെ.'], ['എങ്ങനെ രജിസ്റ്റർ ചെയ്യാം?', `<a href="${REG}">profcon.msmkerala.in/register</a> എന്ന പേജിലെ ഫോം പൂരിപ്പിക്കുക. അക്കൗണ്ട് വേണ്ട. പാസ് വാട്സ്ആപ്പിൽ ലഭിക്കും.`], ['പ്രൊഫ്കോൺ ഡിപി എവിടെ കിട്ടും?', 'സ്വന്തം ഫോട്ടോ ചേർത്ത് <a href="./">ഡിപി ഉണ്ടാക്കാം</a>, അല്ലെങ്കിൽ <a href="profcon-dp.html">റെഡിമെയ്ഡ് ഡിപി</a> സേവ് ചെയ്യാം.'], ['എന്റെ ഫോട്ടോകൾ എങ്ങനെ കണ്ടെത്താം?', '<a href="studio.html#/findme">ഫോട്ടോ കണ്ടെത്താം</a> എന്ന പേജ് തുറന്ന് ഒരു സെൽഫി എടുക്കുക. നിങ്ങളുള്ള ഫോട്ടോകൾ അത് കണ്ടെത്തും.']]))
    + sec('പ്രൊഫ്കോണിന് ഒരുങ്ങാം', ways([['profcon-dp.html', 'പ്രൊഫ്കോൺ ഡിപി', 'വാട്സ്ആപ്പിനും ഇൻസ്റ്റഗ്രാമിനും'], ['studio.html#/assets/reels', 'റീൽ ഫ്രെയിമുകൾ', 'നിങ്ങളുടെ വീഡിയോ പ്രൊഫ്കോൺ ഫ്രെയിമിൽ'], ['profcon-posters.html', 'പോസ്റ്ററുകളും വാൾപേപ്പറുകളും', 'സേവ് ചെയ്യാം, ഷെയർ ചെയ്യാം'], ['profcon-2027.html', 'In English', 'About the 30th Profcon']])) });

page({ file: '404.html', title: 'Page not found · ProfStudio', desc: 'This page is not here.', share: '', alt: '', crumb: '', noindex: true, abs: true,
  intro: intro('This page is not here', 'The link may be old or mistyped. These are the places people usually want.', btn('./', 'Make my DP') + btn('studio.html#/findme', 'Find my photos', ' line') + btn('profcon-2027.html', 'About Profcon', ' line')), body: '' });

// the sitemap: last change of each page from git, and the pictures worth finding in image search
const MAPPED = [['', ['img/share.jpg', 'img/home/dp-countmein.webp', 'img/home/dp-light.webp', 'img/home/dp-path.webp', 'img/home/dp-pattern.webp', 'img/home/dp-quilt.webp'], 'index.html'], ['profcon-2027.html', ['img/share-2027.jpg']], ['ml.html', ['img/share-2027.jpg']], ['profcon-dp.html', ['img/share-dp.jpg', ...DPS.map((d) => d[0])]],
  ['profcon-posters.html', ['img/share-posters.jpg', ...['profcon-ready', 'put-yourself-in', 'tag-your-gang', 'which-guided', 'which-tile'].map((x) => `img/stories/${x}.jpg`), ...['one-lit', 'sunrise', 'sunrise-light', 'open-door', 'algorithm', 'dates'].map((x) => `img/wallpapers/${x}.jpg`)]], ['course.html', ['img/course-share.jpg']], ['group.html', ['img/group-share.jpg']], ['sticker.html', []], ['studio.html', []], ['design.html', []]];
const day = (f) => { let d = ''; try { if (!execSync(`git status --porcelain web/${f}`).length) d = execSync(`git log -1 --format=%cs -- web/${f}`) + ''; } catch {} return d.trim() || new Date().toISOString().slice(0, 10); };
fs.writeFileSync(new URL('sitemap.xml', WEB), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${MAPPED.map(([p, im, f]) => `<url><loc>${SITE}${p}</loc><lastmod>${day(f || p)}</lastmod>${im.map((i) => `<image:image><image:loc>${SITE}${i}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);
