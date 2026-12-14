/* Drawing in the browser: the event frame on downloads, the "I was at" card and the
   person reel (a short vertical video). Photos load straight from Google's image host,
   which allows this (CORS), so nothing goes through a server. */
(() => {
  const GREEN = '#006838', GREEN2 = '#009444', YELLOW = '#FFDD00', INK = '#1d4a2c';
  const FONT = '"CH", "Noto Sans Malayalam", "Malayalam Sangam MN", system-ui, sans-serif';
  let fontsReady = null;
  const fonts = () => (fontsReady ||= Promise.all(['500', '700', '800'].map((w) => document.fonts.load(`${w} 40px CH`))).catch(() => {}));

  function loadImg(src) {
    return new Promise((res, rej) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.referrerPolicy = 'no-referrer';
      i.decoding = 'async';
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Could not load the photo.'));
      i.src = src;
    });
  }
  const marks = {};
  const mark = (mono) => (marks[mono ? 'm' : 'c'] ||= loadImg(mono ? 'img/mark-mono.svg' : 'img/mark.svg'));
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function fit(ctx, text, maxW, size, weight) {      // shrink the font until the text fits
    let s = size;
    do { ctx.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (ctx.measureText(text).width > maxW && s > 12);
    return s + 2;
  }
  function round(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  /** Source rectangle that fills w×h, centred on (fx, fy) (0..1) as far as the photo allows. */
  function coverRect(iw, ih, w, h, fx = 0.5, fy = 0.45, zoom = 1) {
    const s = Math.max(w / iw, h / ih) * zoom;
    const sw = w / s, sh = h / s;
    const sx = Math.min(Math.max(fx * iw - sw / 2, 0), iw - sw);
    const sy = Math.min(Math.max(fy * ih - sh / 2, 0), ih - sh);
    return [sx, sy, sw, sh];
  }
  const toBlob = (c, type = 'image/jpeg', q = 0.92) => new Promise((res) => c.toBlob(res, type, q));

  // ------------------------------------------------------------ frame on downloads
  /** A photo (Blob) with a slim event strip under it. */
  async function frame(blob, { event = 'Profcon', credit = '', site = '' } = {}) {
    await fonts();
    const bmp = await createImageBitmap(blob);
    const W = bmp.width, H = bmp.height;
    const sh = Math.round(Math.max(70, Math.min(W, H * 1.4) * 0.09));
    const c = canvas(W, H + sh), ctx = c.getContext('2d');
    ctx.drawImage(bmp, 0, 0);
    ctx.fillStyle = GREEN; ctx.fillRect(0, H, W, sh);
    ctx.fillStyle = YELLOW; ctx.fillRect(0, H, W, Math.max(3, Math.round(sh * 0.05)));
    const pad = sh * 0.2, r = (sh - pad * 2) / 2, cx = pad + r, cy = H + sh / 2 + sh * 0.02;
    ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    try { const m = await mark(false); ctx.drawImage(m, cx - r * 0.82, cy - r * 0.82, r * 1.64, r * 1.64); } catch (_) {}
    const x = cx + r + pad * 0.9;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = YELLOW;
    fit(ctx, event, W * 0.5, Math.round(sh * 0.34), 800);
    ctx.fillText(event, x, cy - sh * 0.02);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.font = `500 ${Math.round(sh * 0.19)}px ${FONT}`;
    ctx.fillText(site ? site.replace(/^https?:\/\//, '').replace(/\/$/, '') : 'ProfStudio', x, cy + sh * 0.25);
    if (credit) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff';
      fit(ctx, `Photo: ${credit}`, W * 0.4, Math.round(sh * 0.22), 600);
      ctx.fillText(`Photo: ${credit}`, W - pad * 1.2, cy + sh * 0.08);
    }
    return toBlob(c);
  }

  // ------------------------------------------------------------ "I was at" card
  /** 1080×1350 card (Instagram 4:5) built around the person's face in a photo. */
  /** Zoom that keeps the face large (about `widths` face widths across the frame). */
  function faceZoom(img, box, w, h, widths) {
    if (!box) return 1;
    const faceW = (box[2] - box[0]) * img.naturalWidth;
    const base = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    return Math.max(1, Math.min(2.6, w / (faceW * widths) / base));
  }
  // a photo item, or the visitor's own selfie (a data URL) for the profile picture
  const photoSrc = (photo) => photo.src || photo.u + 1600;

  /** Share image built around the person's face. format:
      post   1080×1350 (Instagram / WhatsApp post)
      status 1080×1920 (WhatsApp status / Instagram story)
      dp     1080×1080 profile picture: round photo + event ring, safe for a circle crop */
  async function card(photo, box, { event = 'Profcon', site = '', top = 'I was at', foot = 'Find your photos at', format = 'post' } = {}) {
    await fonts();
    if (format === 'dp') return dp(photo, box, { event, top });
    const story = format === 'status';
    const W = 1080, H = story ? 1920 : 1350, c = canvas(W, H), ctx = c.getContext('2d');
    ctx.fillStyle = YELLOW; ctx.fillRect(0, 0, W, H);
    const y0 = story ? 150 : 64;                     // stories: keep clear of the app's top bar
    try {
      const m = await mark(true);
      ctx.globalAlpha = 0.07; ctx.drawImage(m, W - 520, y0 - 324, 900, 900); ctx.globalAlpha = 1;
      const mc = await mark(false); ctx.drawImage(mc, 70, y0, 86, 86);
    } catch (_) {}
    ctx.fillStyle = GREEN; ctx.font = `700 30px ${FONT}`; ctx.textBaseline = 'middle';
    ctx.fillText('ProfStudio', 176, y0 + 43);
    const img = await loadImg(photoSrc(photo));
    const px = 70, py = y0 + 132, pw = W - 140, ph = story ? 1180 : 800;
    const fx = box ? (box[0] + box[2]) / 2 : 0.5, fy = box ? (box[1] + box[3]) / 2 : 0.45;
    const zoom = faceZoom(img, box, pw, ph, 3.2);
    ctx.save(); round(ctx, px, py, pw, ph, 36); ctx.clip();
    ctx.drawImage(img, ...coverRect(img.naturalWidth, img.naturalHeight, pw, ph, fx, fy, zoom), px, py, pw, ph);
    ctx.restore();
    ctx.lineWidth = 8; ctx.strokeStyle = GREEN; round(ctx, px, py, pw, ph, 36); ctx.stroke();
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = INK; ctx.font = `500 44px ${FONT}`;
    ctx.fillText(top, px, py + ph + 86);
    ctx.fillStyle = GREEN;
    fit(ctx, event, pw, 104, 800);
    ctx.fillText(event, px - 4, py + ph + 186);
    ctx.fillStyle = INK; ctx.font = `500 28px ${FONT}`;
    const s = site.replace(/^https?:\/\//, '').replace(/\/$/, '');
    ctx.fillText(s ? `${foot} ${s}` : foot, px, story ? H - 150 : H - 56);
    return c;
  }

  async function dp(photo, box, { event, top }) {
    const W = 1080, c = canvas(W, W), ctx = c.getContext('2d');
    const cx = 540, cy = 520, r = 420;
    ctx.fillStyle = YELLOW; ctx.fillRect(0, 0, W, W);
    try { const m = await mark(true); ctx.globalAlpha = 0.08; ctx.drawImage(m, -60, -60, 1200, 1200); ctx.globalAlpha = 1; } catch (_) {}
    // the event ring
    const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, '#39B54A'); g.addColorStop(0.5, GREEN2); g.addColorStop(1, GREEN);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r + 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, cy, r + 10, 0, Math.PI * 2); ctx.fill();
    const img = await loadImg(photoSrc(photo));
    const fx = box ? (box[0] + box[2]) / 2 : 0.5, fy = box ? (box[1] + box[3]) / 2 : 0.45;
    const zoom = faceZoom(img, box, 2 * r, 2 * r, 2.3);
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(img, ...coverRect(img.naturalWidth, img.naturalHeight, 2 * r, 2 * r, fx, fy - 0.02, zoom), cx - r, cy - r, 2 * r, 2 * r);
    ctx.restore();
    // badge with the mark at the top, ribbon with the words at the bottom (both inside a circle crop)
    try {
      const m = await mark(false);
      ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(cx, 112, 74, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = GREEN; ctx.stroke();
      ctx.drawImage(m, cx - 56, 56, 112, 112);
    } catch (_) {}
    const text = `${top} ${event}`;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    const size = fit(ctx, text, 500, 54, 800);
    const tw = ctx.measureText(text).width + 70, th = size + 44;
    ctx.fillStyle = GREEN; round(ctx, cx - tw / 2, 900 - th / 2, tw, th, th / 2); ctx.fill();
    ctx.fillStyle = YELLOW; ctx.font = `800 ${size}px ${FONT}`; ctx.fillText(text, cx, 902);
    ctx.textAlign = 'left';
    return c;
  }

  // ------------------------------------------------------------ person reel
  function pickType() {
    const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    return types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  }
  const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

  /** A ~15 s vertical (1080×1920) video of up to 8 photos of one person. */
  async function reel(items, { title = '', event = 'Profcon', site = '' } = {}, onProgress = () => {}) {
    const type = pickType();
    if (!type || !HTMLCanvasElement.prototype.captureStream) throw new Error('This browser cannot make videos. Try Chrome or Safari on a computer.');
    await fonts();
    onProgress('Loading photos…', 0);
    const shots = [];
    for (const it of items.slice(0, 8)) {
      try { shots.push({ img: await loadImg(it.u + 1600), box: it.box }); } catch (_) {}
    }
    if (!shots.length) throw new Error('Could not load the photos.');
    let logo = null, logoMono = null;
    try { logo = await mark(false); logoMono = await mark(true); } catch (_) {}
    const W = 1080, H = 1920, c = canvas(W, H), ctx = c.getContext('2d');
    const T0 = 1.8, PER = 1.75, FADE = 0.35, T1 = 2.2;
    const total = T0 + shots.length * PER + T1;
    const blurOK = 'filter' in ctx;

    function titleCard(a) {
      ctx.fillStyle = GREEN; ctx.fillRect(0, 0, W, H);
      if (logoMono) { ctx.globalAlpha = 0.08; ctx.drawImage(logoMono, -300, 900, 1400, 1400); ctx.globalAlpha = 1; }
      ctx.globalAlpha = Math.min(1, a * 3);
      if (logo) { ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(W / 2, 640, 120, 0, 7); ctx.fill(); ctx.drawImage(logo, W / 2 - 96, 544, 192, 192); }
      ctx.textAlign = 'center'; ctx.fillStyle = YELLOW;
      fit(ctx, title || event, W - 160, 120, 800); ctx.fillText(title || event, W / 2, 940);
      ctx.fillStyle = '#fff'; fit(ctx, event, W - 200, 54, 600); ctx.fillText(title ? event : 'ProfStudio', W / 2, 1030);
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
    function endCard(a) {
      ctx.fillStyle = YELLOW; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = Math.min(1, a * 3);
      if (logo) ctx.drawImage(logo, W / 2 - 150, 560, 300, 300);
      ctx.textAlign = 'center'; ctx.fillStyle = GREEN;
      fit(ctx, event, W - 160, 96, 800); ctx.fillText(event, W / 2, 1010);
      ctx.fillStyle = INK; ctx.font = `600 46px ${FONT}`; ctx.fillText('Find your photos', W / 2, 1110);
      const s = site.replace(/^https?:\/\//, '').replace(/\/$/, '');
      if (s) { ctx.font = `700 44px ${FONT}`; ctx.fillStyle = GREEN; ctx.fillText(s, W / 2, 1180); }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
    function shot(k, p, alpha) {
      const { img, box } = shots[k];
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const fx = box ? (box[0] + box[2]) / 2 : 0.5, fy = box ? (box[1] + box[3]) / 2 : 0.42;
      ctx.globalAlpha = alpha;
      const zoom = 1 + 0.1 * ease(p);
      if (iw / ih <= 0.8) {
        ctx.drawImage(img, ...coverRect(iw, ih, W, H, fx, fy, zoom), 0, 0, W, H);
      } else {                                           // wide photo: whole photo on a blurred copy of itself
        if (blurOK) ctx.filter = 'blur(36px) brightness(0.55)';
        ctx.drawImage(img, ...coverRect(iw, ih, W, H, fx, fy, 1.1), 0, 0, W, H);
        ctx.filter = 'none';
        if (!blurOK) { ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, W, H); }
        const h = Math.min(H * 0.62, (W / iw) * ih * 1.12);
        const w = W * 1.12;
        const [sx, sy, sw, sh] = coverRect(iw, ih, w, h, fx, fy, zoom);
        ctx.drawImage(img, sx, sy, sw, sh, (W - w) / 2, (H - h) / 2, w, h);
      }
      const g = ctx.createLinearGradient(0, H - 420, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)');
      ctx.fillStyle = g; ctx.fillRect(0, H - 420, W, 420);
      ctx.fillStyle = YELLOW; fit(ctx, title || event, W - 160, 64, 800); ctx.fillText(title || event, 70, H - 150);
      ctx.fillStyle = '#fff'; ctx.font = `600 38px ${FONT}`; ctx.fillText(title ? event : '', 70, H - 92);
      ctx.globalAlpha = 1;
    }
    function draw(t) {
      if (t < T0) return titleCard(t / T0);
      const ts = t - T0;
      const k = Math.floor(ts / PER);
      if (k >= shots.length) {
        shot(shots.length - 1, 1, 1);
        const a = Math.min(1, (ts - shots.length * PER) / FADE);
        ctx.globalAlpha = a; endCard(1); ctx.globalAlpha = 1;
        return;
      }
      const p = (ts - k * PER) / PER;
      if (k === 0 && ts < FADE) { titleCard(1); shot(0, p, ts / FADE); return; }
      shot(k, p, 1);
      const into = (ts - k * PER) - (PER - FADE);
      if (into > 0 && k + 1 < shots.length) shot(k + 1, 0, into / FADE);
    }

    draw(0);
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 9e6 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((res) => (rec.onstop = res));
    rec.start(250);
    const start = performance.now();
    await new Promise((res) => {
      const tick = () => {
        const t = (performance.now() - start) / 1000;
        draw(Math.min(t, total));
        onProgress('Recording the reel…', Math.min(1, t / total));
        if (t >= total) return res();
        setTimeout(tick, 1000 / 30);                      // keeps going in a background tab, unlike rAF
      };
      tick();
    });
    rec.stop();
    await done;
    const mime = type.split(';')[0];
    return { blob: new Blob(chunks, { type: mime }), ext: mime === 'video/mp4' ? 'mp4' : 'webm' };
  }

  window.Media = { frame, card, reel, toBlob, loadImg };
})();
