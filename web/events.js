/* Everything on the way to the 30th Profcon, in one list. The road on the home page and the
   Programme page both read it, so a new date is added here once.
   Times are India time. Sources: profcon.msmkerala.in (the five meets) and the posters on
   instagram.com/campuskerala_msm and /profcon.msm (Pre Profcon). */
(() => {
  const campus = (at, en, ml, who, online) => ({ at, en, ml, who, kind: online ? 'online' : 'campus' });
  const meet = (day, en, forEn, forMl) => ({ at: `${day}T21:00`, en: `${en}, ${forEn}`, ml: `${en}, ${forMl}`, kind: 'meet' });
  const LIST = [
    meet('2026-12-21', 'Adala', 'law students’ meet', 'നിയമ വിദ്യാർത്ഥി സംഗമം'),
    meet('2026-12-22', 'Technox', 'engineering students’ meet', 'എൻജിനീയറിങ് വിദ്യാർത്ഥി സംഗമം'),
    meet('2026-12-23', 'Remedium', 'medical students’ meet', 'മെഡിക്കൽ വിദ്യാർത്ഥി സംഗമം'),
    meet('2026-12-24', 'Edify', 'teacher trainees’ meet', 'അധ്യാപക വിദ്യാർത്ഥി സംഗമം'),
    meet('2026-12-25', 'Mercado', 'business students’ meet', 'ബിസിനസ് വിദ്യാർത്ഥി സംഗമം'),
    campus('2026-12-30T16:30', 'KMCT Medical College, Mukkam', 'KMCT മെഡിക്കൽ കോളേജ്, മുക്കം', 'Nasim Rahman'),
    campus('2026-12-30T16:30', 'College of Engineering, Trivandrum', 'കോളേജ് ഓഫ് എൻജിനീയറിങ്, തിരുവനന്തപുരം', 'Fahad bin Rasheed'),
    campus('2026-12-31T16:30', 'TKM College of Engineering, Kollam', 'TKM കോളേജ് ഓഫ് എൻജിനീയറിങ്, കൊല്ലം', 'Fahad bin Rasheed'),
    campus('2027-01-01T16:30', 'Govt Medical College, Kozhikode', 'ഗവ. മെഡിക്കൽ കോളേജ്, കോഴിക്കോട്', 'Aseem Thennala'),
    campus('2027-01-04T17:00', 'NIT Calicut', 'NIT കാലിക്കറ്റ്', 'Fahad bin Rasheed'),
    campus('2027-01-05T16:30', 'MES Medical College, Perinthalmanna', 'MES മെഡിക്കൽ കോളേജ്, പെരിന്തൽമണ്ണ', 'Nasim Rahman'),
    campus('2027-01-05T21:00', 'Govt Medical College, Manjeri', 'ഗവ. മെഡിക്കൽ കോളേജ്, മഞ്ചേരി', 'Shibily Muhammed', true),
    campus('2027-01-06T21:00', 'NSS College of Engineering, Palakkad', 'NSS കോളേജ് ഓഫ് എൻജിനീയറിങ്, പാലക്കാട്', 'Nasim Rahman', true),
  ];
  const W = {
    en: { days: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], dec: 'Dec', jan: 'Jan', campus: 'On campus', online: 'Google Meet', meet: 'Online meet', reg: 'Get your pass online', with: (n) => `With ${n}`,
      more: (n) => `Show ${n} more`, less: 'Show less', next: 'Next', today: 'Today', open: 'Open now', road: 'On the way', main: '30th Profcon', where: 'Khayaal Palace, Mankada, Malappuram', soon: 'Friday to Sunday. Session times will be added here.', map: 'Open in Google Maps', cal: 'Add to calendar', pass: 'Get my pass', to: (d) => `to ${d}` },
    ml: { days: ['ഞായർ', 'തിങ്കൾ', 'ചൊവ്വ', 'ബുധൻ', 'വ്യാഴം', 'വെള്ളി', 'ശനി'], dec: 'ഡിസം', jan: 'ജനു', campus: 'ക്യാമ്പസിൽ', online: 'Google Meet', meet: 'ഓൺലൈൻ സംഗമം', reg: 'പാസ് ഓൺലൈനായി എടുക്കൂ', with: (n) => n,
      more: (n) => `${n} എണ്ണം കൂടി കാണാം`, less: 'ചുരുക്കി കാണാം', next: 'അടുത്തത്', today: 'ഇന്ന്', open: 'ഇപ്പോൾ', road: 'പ്രൊഫ്‌കോണിലേക്കുള്ള വഴി', main: '30-ാം പ്രൊഫ്‌കോൺ', where: 'ഖയാൽ പാലസ്, മങ്കട, മലപ്പുറം', soon: 'വെള്ളി മുതൽ ഞായർ വരെ. സെഷനുകളുടെ സമയം ഇവിടെ ചേർക്കും.', map: 'Google Maps-ൽ തുറക്കൂ', cal: 'കലണ്ടറിൽ ചേർക്കൂ', pass: 'പാസ് എടുക്കൂ', to: (d) => `– ${d}` },
  };
  const ms = (s) => Date.parse(`${s}:00+05:30`), dayOf = (t) => new Date(t + 198e5).toISOString().slice(0, 10);
  const clock = (s, ml) => { const h = +s.slice(11, 13), m = s.slice(14, 16), t = `${h % 12 || 12}${m === '00' ? '' : `.${m}`}`; return ml ? `${h < 19 ? 'വൈകിട്ട്' : 'രാത്രി'} ${t}` : `${t} ${h < 12 ? 'am' : 'pm'}`; };
  /** Each stop with its state for this moment: done, now, today, next or later. A talk counts as over two hours after it starts. */
  function list(now = Date.now()) {
    let first = true;
    return LIST.map((e) => {
      const a = ms(e.at), b = e.to ? ms(e.to) : a + 72e5;
      let state = now >= b ? 'done' : e.to && now >= a ? 'now' : dayOf(a) === dayOf(now) ? 'today' : 'later';
      if (!e.to && state !== 'done') { if (first && state === 'later') state = 'next'; first = false; }
      return { ...e, state };
    }).sort((a, b) => (b.state === 'done') - (a.state === 'done'));          // what is over comes first, the rest stays in order
  }
  function words(e, lang = 'en') {
    const w = W[lang] || W.en, ml = lang === 'ml', mon = e.at.slice(5, 7) === '12' ? w.dec : w.jan, day = w.days[new Date(`${e.at.slice(0, 10)}T00:00Z`).getUTCDay()];
    return { title: ml ? e.ml : e.en, num: e.at.slice(8, 10), mon: e.to ? w.to(`${+e.to.slice(8, 10)} ${mon}`) : mon,
      when: e.to ? w[e.kind] : e.kind === 'meet' ? `${w.meet}, ${day}` : `${day}, ${clock(e.at, ml)}`,
      more: e.kind === 'reg' ? e.by : e.kind === 'meet' ? '' : `${w[e.kind]} · ${w.with(e.who)}`,
      tag: { now: w.open, today: w.today, next: w.next }[e.state] || '' };
  }
  /** brief: for the narrow road on the home page, where the town gets its own line. */
  const row = (e, lang, brief) => { const t = words(e, lang), at = t.title.indexOf(', '); if (e.state === 'done') { const sub = at < 0 ? '' : t.title.slice(at + 2); if (at > 0) t.title = t.title.slice(0, at); t.when = sub.charAt(0).toUpperCase() + sub.slice(1); t.more = ''; } else if (brief && e.to) t.when = ''; else if (brief && e.who) { const [name, town] = t.title.split(', '), net = e.kind === 'online' ? ', online' : ''; t.title = name; t.when = t.when.replace(/^(\w{3})\w*/, '$1'); t.more = `${town || W[lang].campus}${net}<br>${e.who}`; } return `<li class="is-${e.state}"><time datetime="${e.at}+05:30"><b>${t.num}</b>${t.mon}</time><div><h3>${t.title}</h3><p>${t.tag ? `<span class="tag">${t.tag}</span>` : ''}${t.when}${t.more ? `<br>${t.more}` : ''}</p></div></li>`; };
  /** All the stops. Of the finished ones only the first and the last show, with a button between them for the rest. */
  const rows = (lang, brief, open) => {
    const all = list(), n = all.filter((e) => e.state === 'done').length, fold = n > 3, out = all.map((e, i) => (fold && !open && i > 0 && i < n - 1 ? '' : row(e, lang, brief)));
    if (fold) out.splice(1, 0, `<li class="is-more"><button type="button" aria-expanded="${!!open}">${open ? W[lang].less : W[lang].more(n - 2)}</button></li>`);
    return out.join('');
  };
  window.Events = { list, words, row, rows, W };
})();
