/* On-device face scan for "Find me".
   The selfie never leaves the phone: the face is found (SCRFD 500M) and turned into
   512 numbers (MobileFaceNet) right here with ONNX Runtime Web, and only those numbers
   are sent to /api/scan. Same models and maths as the studio's indexer. */
(() => {
  const ORT_VER = '1.31.1';
  const ORT_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/`;
  const DST = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];
  const DET = 640, STRIDES = [8, 16, 32];
  let ready = null;

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load the face scanner. Check your connection.'));
      document.head.append(s);
    });
  }

  async function init(onProgress) {
    if (ready) return ready;
    ready = (async () => {
      onProgress && onProgress('Loading face scanner…');
      if (!window.ort) await loadScript(`${ORT_CDN}ort.wasm.min.js`);
      ort.env.wasm.wasmPaths = ORT_CDN;
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
      const opt = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
      const [det, rec] = await Promise.all([
        ort.InferenceSession.create('models/det_500m.onnx', opt),
        ort.InferenceSession.create('models/w600k_mbf.onnx', opt),
      ]);
      return { det, rec };
    })();
    ready.catch(() => { ready = null; });
    return ready;
  }

  // ---------- image in, upright, at most 1280 px
  async function toCanvas(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (_) {
      const url = URL.createObjectURL(file);
      bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read that photo.')); i.src = url; });
    }
    const w0 = bmp.width, h0 = bmp.height, k = Math.min(1, 1280 / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }

  // ---------- detection
  function nms(boxes, scores, thr) {
    const order = scores.map((s, i) => i).sort((a, b) => scores[b] - scores[a]);
    const keep = [];
    const area = (b) => (b[2] - b[0] + 1) * (b[3] - b[1] + 1);
    while (order.length) {
      const i = order.shift(); keep.push(i);
      for (let j = order.length - 1; j >= 0; j--) {
        const a = boxes[i], b = boxes[order[j]];
        const iw = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0]) + 1);
        const ih = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]) + 1);
        const inter = iw * ih;
        if (inter / (area(a) + area(b) - inter) > thr) order.splice(j, 1);
      }
    }
    return keep;
  }

  async function detect(det, canvas) {
    const scale = DET / Math.max(canvas.width, canvas.height);
    const nw = Math.round(canvas.width * scale), nh = Math.round(canvas.height * scale);
    const c = document.createElement('canvas'); c.width = DET; c.height = DET;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, DET, DET);
    ctx.drawImage(canvas, 0, 0, nw, nh);
    const px = ctx.getImageData(0, 0, DET, DET).data;
    const n = DET * DET, input = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      input[i] = (px[i * 4] - 127.5) / 128;
      input[n + i] = (px[i * 4 + 1] - 127.5) / 128;
      input[2 * n + i] = (px[i * 4 + 2] - 127.5) / 128;
    }
    const out = await det.run({ [det.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, DET, DET]) });
    const o = det.outputNames.map((k) => out[k].data);
    const boxes = [], kpss = [], scores = [];
    STRIDES.forEach((st, si) => {
      const sc = o[si], bb = o[si + 3], kp = o[si + 6];
      const fw = DET / st;
      for (let i = 0; i < sc.length; i++) {
        if (sc[i] < 0.5) continue;
        const cell = Math.floor(i / 2), cx = (cell % fw) * st, cy = Math.floor(cell / fw) * st;
        boxes.push([(cx - bb[i * 4] * st) / scale, (cy - bb[i * 4 + 1] * st) / scale,
          (cx + bb[i * 4 + 2] * st) / scale, (cy + bb[i * 4 + 3] * st) / scale]);
        const k = [];
        for (let j = 0; j < 5; j++) k.push([(cx + kp[i * 10 + j * 2] * st) / scale, (cy + kp[i * 10 + j * 2 + 1] * st) / scale]);
        kpss.push(k); scores.push(sc[i]);
      }
    });
    return nms(boxes, scores, 0.4).map((i) => ({ box: boxes[i], kps: kpss[i], score: scores[i] }))
      .filter((f) => Math.min(f.box[2] - f.box[0], f.box[3] - f.box[1]) >= 24)
      .sort((a, b) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]));
  }

  // ---------- alignment (2D similarity, least squares = Umeyama without reflection)
  function similarity(src) {
    let sx = 0, sy = 0, dx = 0, dy = 0;
    for (let i = 0; i < 5; i++) { sx += src[i][0]; sy += src[i][1]; dx += DST[i][0]; dy += DST[i][1]; }
    sx /= 5; sy /= 5; dx /= 5; dy /= 5;
    let num1 = 0, num2 = 0, den = 0;
    for (let i = 0; i < 5; i++) {
      const ax = src[i][0] - sx, ay = src[i][1] - sy, bx = DST[i][0] - dx, by = DST[i][1] - dy;
      num1 += ax * bx + ay * by; num2 += ax * by - ay * bx; den += ax * ax + ay * ay;
    }
    const a = num1 / den, b = num2 / den;
    return [a, b, dx - (a * sx - b * sy), dy - (b * sx + a * sy)];
  }

  async function embed(rec, canvas, kps) {
    const [a, b, tx, ty] = similarity(kps);
    const c = document.createElement('canvas'); c.width = 112; c.height = 112;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 112, 112);
    ctx.imageSmoothingQuality = 'high';
    ctx.setTransform(a, b, -b, a, tx, ty);
    ctx.drawImage(canvas, 0, 0);
    const px = ctx.getImageData(0, 0, 112, 112).data;
    const n = 112 * 112, input = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      input[i] = (px[i * 4] - 127.5) / 127.5;
      input[n + i] = (px[i * 4 + 1] - 127.5) / 127.5;
      input[2 * n + i] = (px[i * 4 + 2] - 127.5) / 127.5;
    }
    const out = await rec.run({ [rec.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, 112, 112]) });
    const e = Array.from(out[rec.outputNames[0]].data);
    const norm = Math.hypot(...e) || 1;
    return e.map((v) => v / norm);
  }

  /** file → { width, height, faces: [{ box (0..1), emb }] }, biggest face first */
  async function scan(file, onProgress) {
    const { det, rec } = await init(onProgress);
    onProgress && onProgress('Finding your face…');
    const canvas = await toCanvas(file);
    const faces = (await detect(det, canvas)).slice(0, 6);
    const W = canvas.width, H = canvas.height;
    const out = [];
    for (const f of faces) {
      out.push({ box: [f.box[0] / W, f.box[1] / H, f.box[2] / W, f.box[3] / H], score: f.score, emb: await embed(rec, canvas, f.kps) });
    }
    return { width: W, height: H, faces: out, canvas };
  }

  window.FaceScan = { init, scan };
})();
