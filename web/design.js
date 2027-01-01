/* The designers' page: shows the right logo for the ground you pick, and copies colours and words. */
(() => {
  const $ = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)];
  const NAME = { logo: 'Full logo', ring: 'Ring', msm: 'MSM Keralam' }, COLOR = { yellow: 'color', white: 'color', green: 'yellow', photo: 'white' };
  const TELL = { color: 'Use the colour one here.', yellow: 'Use the yellow one here.', white: 'Use the white one here.', green: 'Use the green one here.' };
  let mark = 'logo', on = 'yellow';
  function show() {
    const c = mark === 'msm' ? (on === 'green' || on === 'photo' ? 'white' : 'green') : COLOR[on], file = `kit/logo/${mark === 'msm' ? 'msm-keralam' : `profcon-30-${mark}`}-${c}`;
    $('#ground').dataset.on = on; $('#mark').src = `${file}.svg`; $('#mark').alt = `${NAME[mark]}, ${c === 'color' ? 'in colour' : c}`; $('#tell').textContent = TELL[c];
    all('#markDl a').forEach((a) => { const e = a.textContent; a.href = `${file}.${e.toLowerCase()}`; a.setAttribute('aria-label', `${NAME[mark]}, ${c === 'color' ? 'colour' : c}, ${e}`); });
    all('.pick button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mark === mark)); all('.grounds button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.on === on));
  }
  all('.pick button').forEach((b) => (b.onclick = () => { mark = b.dataset.mark; show(); }));
  all('.grounds button').forEach((b) => (b.onclick = () => { on = b.dataset.on; show(); }));
  show();
  addEventListener('scroll', () => $('.top').classList.toggle('away', scrollY > 40), { passive: true });

  const say = (m) => { let e = $('.say'); if (!e) { e = document.createElement('p'); e.className = 'say'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = m; e.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => e.classList.remove('on'), 2200); };
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); } catch (_) {          // older phones and in-app browsers
      const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      const ok = document.execCommand('copy'); t.remove(); if (!ok) { say('Could not copy here'); return; }
    }
    say(done);
  }
  all('[data-copy]').forEach((b) => (b.onclick = () => copy(b.dataset.copy, b.dataset.copy[0] === '#' ? `${b.dataset.copy} copied` : 'Copied')));
  // the team's fonts: the ZIP is encrypted, and the PIN opens it here in the browser (made by scripts/lock-fonts.mjs)
  $('#lock').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#lock button'), tell = (m, bad) => { $('#pinSay').textContent = m; $('#pin').setAttribute('aria-invalid', !!bad); };
    const pin = $('#pin').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (btn.disabled) return;
    btn.disabled = true; tell('Checking the PIN…');
    try {
      const r = await fetch('team-fonts.locked', { cache: 'no-cache' }); if (!r.ok) throw new Error('load');
      const f = new Uint8Array(await r.arrayBuffer()), S = crypto.subtle;
      const base = await S.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
      const key = await S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: f.slice(0, 16), iterations: 1000000 }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const zip = await S.decrypt({ name: 'AES-GCM', iv: f.slice(16, 28) }, key, f.slice(28)).catch(() => { throw new Error('pin'); });
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([zip], { type: 'application/zip' })); a.download = 'profcon-30-fonts.zip';
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      $('#pin').value = ''; tell('Unlocked. The ZIP is in your downloads.');
    } catch (err) {
      if (err.message === 'pin') { tell('That PIN is not right. Check it and try again.', true); $('#pin').select(); } else tell('Could not get the fonts. Check your internet and try again.', true);
    }
    btn.disabled = false;
  };
  $('#all').onclick = () => copy(all('.words button').map((b) => `${b.querySelector('small').textContent}: ${b.dataset.copy}`).join('\n'), 'All copied');
})();
