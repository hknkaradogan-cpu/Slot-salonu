/* SPINOVA · Karakter rig'i (Zeus Imperator, SweetHeart Princess)
   Karakter, tasarım görselinden ayrılmış katmanlardan (gövde, baş, kol, kanat, saç) canvas üzerinde çizilir:
   nefes, baş/omuz hareketi, saç-sakal dalgası, göz kırpma, kanat çırpma, kol kaldırma.
   Efektler karakterin GERÇEK el / asa noktasından başlar (katman dönüşümüyle birlikte hesaplanır) ve
   yalnızca oyunun bildirdiği hedef hücrelere gider. Tüm koordinatlar tasarım görseli uzayındadır (1672×941),
   ekran boyutu değişse de aynı noktaya oturur. */
(function () {
  let W = 1672, H = 941;
  const META = { zeus_arm: [1704, 228, 135, 489], peri_arm: [1327, 292, 97, 225] };
  // Tasarım görselleri değiştirilmeden kullanılır: karakter katmanlara bölünmez, yalnızca efekt katmanı çizilir.
  // hand = Zeus'un yıldırım tutan eli / prensesin asasının ucu (tasarım görseli koordinatı).
  // Tasarım görseli değiştirilmeden kullanılır; yalnızca karakterin yıldırım/asa tutan kolu ayrı katmandır.
  // Kol dirsekten/omuzdan döner: boşta hafifçe salınır, X çarpanı geldiğinde kalkar ve gücü elinden fırlatır.
  const CFG = {
    zeus: { W: 1870, H: 841, order: ['zeus_arm'], piv: { zeus_arm: [1742, 500] }, eyes: [], hand: [1790, 372], col: [127, 224, 255], raiseRot: -0.32, raiseDy: -18, aura: [1640, 470], auraR: 230 },
    peri: { W: 1672, H: 941, order: ['peri_arm'], piv: { peri_arm: [1404, 326] }, eyes: [], hand: [1380, 342], col: [255, 122, 216], raiseRot: 0.4, raiseDy: -18, aura: [1480, 520], auraR: 220 },
  };
  let R = null;
  const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  const lerp = (a, b, t) => a + (b - a) * t;

  function mount(box, id) {
    destroy(); const cfg = CFG[id]; if (!cfg) return null; W = cfg.W; H = cfg.H;
    const cv = document.createElement('canvas'); cv.className = 'rigcv'; box.appendChild(cv);
    R = { id, cfg, box, cv, c: cv.getContext('2d'), img: {}, t0: performance.now(), raf: 0, dpr: Math.min(1.5, devicePixelRatio || 1), slow: 0, frames: 0, ft: 0,
      st: { raise: 0, raiseT: 0, charge: 0.15, chargeT: 0.15, flap: 1, tilt: 0, tiltT: 0, joy: 0, flash: 0, ring: 0 }, fx: [], blinkAt: performance.now() + 1500, blink: 0, alive: true };
    R.sil = {};
    for (const n of cfg.order) { const im = new Image(); im.onload = () => { // güç anında gövdeyi saran parlama için renkli siluet
        const cv2 = document.createElement('canvas'); cv2.width = im.naturalWidth; cv2.height = im.naturalHeight; const c2 = cv2.getContext('2d');
        c2.drawImage(im, 0, 0); c2.globalCompositeOperation = 'source-in'; c2.fillStyle = id === 'zeus' ? 'rgb(150,225,255)' : 'rgb(255,170,230)'; c2.fillRect(0, 0, cv2.width, cv2.height);
        if (R) R.sil[n] = cv2; }; im.src = `assets/rig2/${n}.webp`; R.img[n] = im; }
    resize(); R.ro = new ResizeObserver(resize); R.ro.observe(box);
    R.vis = () => { if (!R) return; if (document.hidden) cancelAnimationFrame(R.raf); else loop(); }; document.addEventListener('visibilitychange', R.vis);
    loop(); return R;
  }
  function destroy() {
    if (!R) return; R.alive = false; cancelAnimationFrame(R.raf); R.ro && R.ro.disconnect(); document.removeEventListener('visibilitychange', R.vis);
    R.cv.remove(); R.fx.forEach(f => f.done && f.done()); R = null;
  }
  function resize() {
    if (!R) return; const w = R.box.clientWidth, h = R.box.clientHeight; if (!w || !h) return;
    const d = R.slow ? 1 : R.dpr; R.cv.width = Math.round(w * d); R.cv.height = Math.round(h * d); R.k = R.cv.width / W;
  }
  // tasarım koordinatı (gx,gy) → ekran pikseli
  function toScreen(p) { const r = R.box.getBoundingClientRect(); return { x: r.left + p[0] * r.width / W, y: r.top + p[1] * r.height / H }; }
  function fromScreen(x, y) { const r = R.box.getBoundingClientRect(); return [(x - r.left) * W / r.width, (y - r.top) * H / r.height]; }

  // ---------- katman dönüşümleri (bir yerde hesaplanır: çizim ve efekt başlangıcı aynı matrisi kullanır) ----------
  function pose(t) {
    const s = R.st, n = R.cfg.order[0], idle = Math.sin(t / 1700) * 0.025 + Math.sin(t / 900) * 0.008;
    return { [n]: { rot: idle + R.cfg.raiseRot * ease(s.raise), dx: 0, dy: R.cfg.raiseDy * ease(s.raise) + Math.sin(t / 1300) * 1.5, sy: 1 } };
  }
  function apply(m, piv, p) { // p uzayındaki noktayı katman dönüşümüyle taşı
    const [px, py] = piv; let x = p[0] - px, y = (p[1] - py) * (m.sy || 1);
    const c = Math.cos(m.rot || 0), s = Math.sin(m.rot || 0);
    return [px + x * c - y * s + (m.dx || 0), py + x * s + y * c + (m.dy || 0)];
  }
  // Efekt başlangıç noktası: Zeus'un avucu / prensesin asasının ucu (kolun anlık dönüşümüyle)
  function sourcePoint() {
    if (!R) return null; const P = pose(performance.now() - R.t0);
    const n = R.cfg.order[0]; const g = apply(P[n], R.cfg.piv[n], R.cfg.hand);
    return { g, ...toScreen(g) };
  }

  // ---------- çizim ----------
  function drawLayer(c, n, m, k, t, src) {
    const im = src || R.img[n]; if (!src && (!im.complete || !im.naturalWidth)) return;
    const [x, y, w, h] = META[n], piv = R.cfg.piv[n];
    c.save(); c.translate(piv[0] * k + (m.dx || 0) * k, piv[1] * k + (m.dy || 0) * k); c.rotate(m.rot || 0); c.scale(1, m.sy || 1); c.translate(-piv[0] * k, -piv[1] * k);
    const wave = 0;
    if (wave && !R.slow) { // saç / sakal: yatay dilimler sinüsle hafifçe kayar (dalga aşağı doğru büyür)
      const sl = 6, nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height, sy = nh / h;
      for (let yy = 0; yy < h; yy += sl) {
        const gy = y + yy; let a;
        if (n === 'z_head') a = gy < R.cfg.beardY ? 0.25 : 0.25 + 1.6 * Math.min(1, (gy - R.cfg.beardY) / 80);
        else a = wave * Math.min(1, yy / h * 1.6);
        const off = a * Math.sin(t / 520 + gy * 0.045);
        c.drawImage(im, 0, yy * sy, nw, sl * sy, (x + off) * k, gy * k, w * k, sl * k + 0.6);
      }
    } else c.drawImage(im, x * k, y * k, w * k, h * k);
    c.restore();
  }
  function drawBlink(c, P, k) {
    const now = performance.now();
    if (now > R.blinkAt) { R.blink = now; R.blinkAt = now + 2400 + Math.random() * 2600; }
    const e = (now - R.blink) / 150; if (e < 0 || e > 1) return;
    if (!R.cfg.eyes.length) return;
    const close = Math.sin(e * Math.PI); const hn = R.id === 'zeus' ? 'z_head' : 'p_head', m = P[hn], piv = R.cfg.piv[hn];
    for (const eye of R.cfg.eyes) {
      const [ex, ey] = apply(m, piv, eye), [rx, ry] = R.cfg.eyeR;
      c.save(); c.translate(ex * k, ey * k); c.rotate(m.rot || 0);
      // üst göz kapağı yukarıdan iner; alt kenarında kirpik çizgisi
      const top = -ry * k, bot = top + 2 * ry * k * close;
      c.fillStyle = R.cfg.lid; c.beginPath(); c.ellipse(0, (top + bot) / 2, rx * k, Math.max(0.5, (bot - top) / 2), 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = R.cfg.lash; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(-rx * k, bot); c.quadraticCurveTo(0, bot + 1.5 * k, rx * k, bot); c.stroke();
      c.restore();
    }
  }
  function drawEnergy(c, P, k, t) {
    const s = R.st, n0 = R.cfg.order[0], sp = apply(P[n0], R.cfg.piv[n0], R.cfg.hand);
    const [r, g, b] = R.cfg.col, ch = s.charge, x = sp[0] * k, y = sp[1] * k, rad = (14 + 46 * ch + 3 * Math.sin(t / 90)) * k;
    const gr = c.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(255,255,255,${0.55 + 0.45 * ch})`); gr.addColorStop(0.35, `rgba(${r},${g},${b},${0.35 + 0.5 * ch})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill();
    if (R.id === 'zeus' && ch > 0.25) { // elin çevresinde çatırdayan kıvılcımlar
      c.strokeStyle = `rgba(210,245,255,${ch})`; c.lineWidth = 1.6 * k;
      for (let i = 0; i < 2 + ch * 5; i++) { const a = Math.random() * 6.28, L = (18 + Math.random() * 40 * ch) * k; c.beginPath(); c.moveTo(x, y); let px = x, py = y;
        for (let j = 1; j <= 4; j++) { px = x + Math.cos(a) * L * j / 4 + (Math.random() - .5) * 8 * k; py = y + Math.sin(a) * L * j / 4 + (Math.random() - .5) * 8 * k; c.lineTo(px, py); } c.stroke(); }
    }
    if (R.id === 'peri') { // asanın ucunda dönen kalp parıltıları
      c.fillStyle = `rgba(255,220,245,${0.5 + 0.5 * ch})`;
      for (let i = 0; i < 4; i++) { const a = t / 600 + i * 1.57, d = (16 + 12 * ch) * k; heart(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, (3 + 3 * ch) * k); }
    }
    c.globalCompositeOperation = 'source-over';
  }
  function bodyCrackle(c, k, a) { // Zeus'un gövdesi üzerinde kısa elektrik dalları (yalnız gövde sınırları içinde)
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const x0 = 1330 + Math.random() * 280, y0 = 120 + Math.random() * 380; let x = x0, y = y0; c.beginPath(); c.moveTo(x * k, y * k);
      for (let j = 0; j < 5; j++) { x += (Math.random() - .5) * 46; y += (Math.random() - .3) * 40; c.lineTo(x * k, y * k); }
      c.strokeStyle = `rgba(120,200,255,${0.5 * a})`; c.lineWidth = 6 * k; c.stroke(); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 2 * k; c.stroke(); }
    c.restore();
  }
  function drawRing(c, k, t, back) { // prensesin etrafında dönen sihir halkası (arka yarı gövdenin arkasında, ön yarı önünde)
    const a = R.st.ring, cx = R.cfg.aura[0] * k, cy = R.cfg.aura[1] * k, rx = 190 * k, ry = 58 * k, rot = t / 380;
    c.save(); c.globalCompositeOperation = 'lighter'; c.translate(cx, cy); c.rotate(-0.22);
    for (let i = 0; i < 40; i++) { const ang = rot + i * 0.06, sn = Math.sin(ang); if (back ? sn > 0 : sn <= 0) continue;
      const x = Math.cos(ang) * rx, y = sn * ry, al = a * (1 - i / 40);
      c.fillStyle = `rgba(255,${190 + (i % 3) * 20},240,${al})`; c.beginPath(); c.arc(x, y, (9 - i * 0.18) * k, 0, 7); c.fill(); }
    c.restore();
  }
  function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.4, x, y - s * 0.45); c.bezierCurveTo(x + s * 0.6, y - s * 1.4, x + s * 1.6, y - s * 0.2, x, y + s * 0.9); c.fill(); }
  function jag(x1, y1, x2, y2, n, amp) { const pts = [[x1, y1]]; for (let i = 1; i < n; i++) { const t = i / n, nx = -(y2 - y1), ny = x2 - x1, L = Math.hypot(nx, ny) || 1, o = (Math.random() - .5) * amp * Math.sin(t * Math.PI); pts.push([x1 + (x2 - x1) * t + nx / L * o, y1 + (y2 - y1) * t + ny / L * o]); } pts.push([x2, y2]); return pts; }
  function drawFx(c, k, now) {
    R.fx = R.fx.filter(f => {
      const e = (now - f.t0) / f.dur; if (e >= 1) { f.done && f.done(); return false; }
      c.save(); c.globalCompositeOperation = 'lighter';
      if (f.kind === 'bolt') { // el → hedef: yıldırım ilerler, hedefte elektrik
        const src = sourcePoint(); const [sx, sy] = src ? src.g : f.from; const [tx, ty] = f.to;
        const grow = Math.min(1, e / 0.35); if (!f.pts || now - f.jt > 45) { f.pts = jag(sx, sy, tx, ty, 14, 70); f.jt = now; }
        const n = Math.max(2, Math.round(f.pts.length * grow)), a = e < 0.7 ? 1 : 1 - (e - 0.7) / 0.3;
        for (const [lw, col] of [[24, `rgba(80,170,255,${0.3 * a})`], [10, `rgba(150,225,255,${0.75 * a})`], [3.5, `rgba(255,255,255,${a})`]]) {
          c.strokeStyle = col; c.lineWidth = lw * k; c.lineJoin = 'round'; c.beginPath(); f.pts.slice(0, n).forEach(([x, y], i) => i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)); c.stroke(); }
        if (grow >= 1) { if (!f.hit) { f.hit = true; f.onHit && f.onHit(); }
          const rr = f.r * (0.8 + 0.4 * Math.random()); c.strokeStyle = `rgba(200,240,255,${a})`; c.lineWidth = 2 * k;
          for (let i = 0; i < 6; i++) { const q = Math.random() * 6.28; c.beginPath(); c.moveTo(tx * k, ty * k); c.lineTo((tx + Math.cos(q) * rr) * k, (ty + Math.sin(q) * rr) * k); c.stroke(); }
          const g = c.createRadialGradient(tx * k, ty * k, 0, tx * k, ty * k, f.r * 1.3 * k); g.addColorStop(0, `rgba(220,245,255,${0.7 * a})`); g.addColorStop(1, 'rgba(80,170,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(tx * k, ty * k, f.r * 1.3 * k, 0, 7); c.fill(); }
      } else if (f.kind === 'magic') { // asa ucu → hedef: kalp enerjisi kavisle uçar, hedefte kalp patlaması
        const sp0 = sourcePoint(), src = sp0 ? sp0.g : R.cfg.hand, [tx, ty] = f.to, fl = Math.min(1, e / 0.45), q = ease(fl);
        const mx = (src[0] + tx) / 2, my = Math.min(src[1], ty) - 120 - f.arc;
        const bx = (1 - q) * (1 - q) * src[0] + 2 * (1 - q) * q * mx + q * q * tx, by = (1 - q) * (1 - q) * src[1] + 2 * (1 - q) * q * my + q * q * ty;
        f.trail.push([bx, by]); if (f.trail.length > 14) f.trail.shift();
        { // asadan hedefe parlayan pembe büyü ışını (uçuş boyunca)
          const a0 = fl < 1 ? 1 : Math.max(0, 1 - (e - 0.45) / 0.3); c.lineCap = 'round';
          for (const [lw, col] of [[30, `rgba(255,80,200,${0.28 * a0})`], [13, `rgba(255,160,230,${0.75 * a0})`], [4, `rgba(255,255,255,${a0})`]]) {
            c.strokeStyle = col; c.lineWidth = lw * k; c.beginPath(); c.moveTo(src[0] * k, src[1] * k);
            for (let j = 1; j <= 16; j++) { const u = q * j / 16; c.lineTo(((1 - u) * (1 - u) * src[0] + 2 * (1 - u) * u * mx + u * u * tx) * k, ((1 - u) * (1 - u) * src[1] + 2 * (1 - u) * u * my + u * u * ty) * k); } c.stroke(); }
        }
        f.trail.forEach(([x, y], i) => { c.fillStyle = `rgba(255,${150 + i * 6},${220},${i / f.trail.length * 0.8})`; heart(c, x * k, y * k, (7 + i * 1.4) * k); });
        if (fl < 1) { const g0 = c.createRadialGradient(bx * k, by * k, 0, bx * k, by * k, 34 * k); g0.addColorStop(0, 'rgba(255,200,240,.9)'); g0.addColorStop(1, 'rgba(255,80,200,0)'); c.fillStyle = g0; c.beginPath(); c.arc(bx * k, by * k, 34 * k, 0, 7); c.fill(); c.fillStyle = '#fff'; heart(c, bx * k, by * k, 24 * k); }
        else { if (!f.hit) { f.hit = true; f.onHit && f.onHit(); } const b2 = (e - 0.45) / 0.55, a = 1 - b2;
          for (let i = 0; i < 10; i++) { const ang = i * 0.628 + f.seed, d = (10 + 60 * b2) * k; c.fillStyle = i % 2 ? `rgba(255,120,210,${a})` : `rgba(255,230,140,${a})`; heart(c, tx * k + Math.cos(ang) * d, ty * k + Math.sin(ang) * d, (8 + 6 * a) * k); }
          const g = c.createRadialGradient(tx * k, ty * k, 0, tx * k, ty * k, f.r * 1.4 * k); g.addColorStop(0, `rgba(255,210,240,${0.7 * a})`); g.addColorStop(1, 'rgba(255,90,200,0)'); c.fillStyle = g; c.beginPath(); c.arc(tx * k, ty * k, f.r * 1.4 * k, 0, 7); c.fill(); }
      } else if (f.kind === 'skybolt') { // Zeus zaferi: kaldırdığı elinden göğe çatallanan yıldırımlar
        const src = sourcePoint(); if (!f.pts || now - f.jt > 60) { const [sx, sy] = src ? src.g : f.to; f.pts = jag(sx, sy, f.to[0], f.to[1], 12, 90); f.jt = now; }
        const a = e < 0.15 ? e / 0.15 : 1 - (e - 0.15) / 0.85;
        for (const [lw, col] of [[22, `rgba(80,170,255,${0.3 * a})`], [9, `rgba(160,225,255,${0.8 * a})`], [3, `rgba(255,255,255,${a})`]]) {
          c.strokeStyle = col; c.lineWidth = lw * k; c.lineJoin = 'round'; c.beginPath(); f.pts.forEach(([x, y], i) => i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)); c.stroke(); }
      } else if (f.kind === 'aura') { // zafer / bonus: karakterin çevresinde güç halkası
        const [x, y] = f.at, a = Math.sin(e * Math.PI), [r, g, b] = R.cfg.col;
        const gr = c.createRadialGradient(x * k, y * k, 10 * k, x * k, y * k, f.r * k * (0.8 + 0.4 * e)); gr.addColorStop(0, `rgba(${r},${g},${b},0)`); gr.addColorStop(0.75, `rgba(${r},${g},${b},${0.16 * a})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        c.fillStyle = gr; c.beginPath(); c.arc(x * k, y * k, f.r * k * 1.3, 0, 7); c.fill();
        if (R.id === 'peri') for (let i = 0; i < 14; i++) { const ang = i * 0.449 + e * 3, d = f.r * (0.5 + 0.5 * e) * k; c.fillStyle = `rgba(255,${140 + (i % 3) * 40},220,${a})`; heart(c, x * k + Math.cos(ang) * d, y * k + Math.sin(ang) * d * 0.8, 6 * k); }
      }
      c.restore(); return true;
    });
  }

  // Boşta: karakter kendiliğinden asasını/elini kaldırır, yıldırım / büyü kıvılcımı çakar (canlı görünüm)
  function idleRaise() {
    const s = R.st, t0 = performance.now(); R.busyUntil = t0 + 1300; s.raiseT = 1; s.chargeT = 1;
    if (R.id === 'zeus') setTimeout(() => { if (!R) return; s.flash = 0.8; for (let i = 0; i < 2; i++) setTimeout(() => R && R.fx.push({ kind: 'skybolt', t0: performance.now(), dur: 360, to: [R.cfg.hand[0] - 70 - Math.random() * 240, Math.random() * 90] }), i * 120); }, 150);
    else { s.flapT = 2; s.ringT = 0.9; setTimeout(() => R && R.fx.push({ kind: 'aura', t0: performance.now(), dur: 800, at: R.cfg.aura, r: R.cfg.auraR * 0.8 }), 120); }
    setTimeout(() => { if (!R || performance.now() < R.busyUntil - 40) return; s.raiseT = 0; s.chargeT = 0.15; s.flapT = 1; s.ringT = 0; }, 950);
  }
  function loop() {
    if (!R || !R.alive) return;
    R.raf = requestAnimationFrame((now) => {
      if (!R) return; const dt = now - (R.last || now); R.last = now; if (!R.k) { resize(); if (!R.k) return loop(); }
      // düşük performans: ilk 90 karede ortalama kare süresi 40 ms'i aşarsa dilim efekti ve yüksek çözünürlük kapanır
      if (R.frames < 90) { R.frames++; R.ft += dt; if (R.frames === 90 && R.ft / 90 > 40) { R.slow = 1; resize(); } }
      if (now > (R.idleAt || 0)) { R.idleAt = now + 3600 + Math.random() * 3000; if (!document.hidden && now > (R.busyUntil || 0)) idleRaise(); }
      const s = R.st; s.raise = lerp(s.raise, s.raiseT, 0.14); s.charge = lerp(s.charge, s.chargeT + 0.05 * Math.sin(now / 300), 0.12); s.tilt = lerp(s.tilt, s.tiltT, 0.1); s.joy *= 0.95; s.flash *= 0.93; s.ring = lerp(s.ring, s.ringT || 0, 0.06); s.flap = lerp(s.flap, s.flapT || 1, 0.08);
      try {
        const c = R.c, k = R.k, t = now - R.t0, P = pose(t);
        c.clearRect(0, 0, R.cv.width, R.cv.height);
        if (R.id === 'peri' && R.st.ring > 0.01) drawRing(c, k, t, true);
        for (const n of R.cfg.order) drawLayer(c, n, P[n], k, t);
        if (false && R.st.flash > 0.02) { // güç anı: karakterin tamamı (yalnız kendisi) parlar, titrer
          const fl = R.st.flash * (R.id === 'zeus' ? 0.55 + 0.45 * Math.random() : 0.8);
          c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, fl * (R.id === 'zeus' ? 0.95 : 0.55));
          for (const n of R.cfg.order) if (R.sil[n] && !(R.id === 'peri' && /wing/.test(n))) drawLayer(c, n, P[n], k, t, R.sil[n]);
          c.restore();
        }
        if (R.id === 'peri' && R.st.ring > 0.01) drawRing(c, k, t, false);
        drawBlink(c, P, k); drawEnergy(c, P, k, t); drawFx(c, k, now);
      } catch (e) { if (!R.errLogged) { R.errLogged = 1; console.warn('rig', e && e.message); } }
      loop();
    });
  }
  const wait = (ms) => new Promise(r => setTimeout(r, ms));

  // ---------- oyun olayları ----------
  async function strike(targets, sp = 1) { // targets: [{x,y,r}] ekran pikseli; sonuç: ilk vuruşta çözülür
    if (!R || !targets.length) return; const s = R.st;
    R.busyUntil = performance.now() + 2200; s.raiseT = 1; s.chargeT = 1; await wait(170 * sp); s.flash = R.id === 'zeus' ? 1 : 0.6; if (R.id === 'peri') s.ringT = 0.7;
    let first; const hitP = new Promise(r => { first = r; setTimeout(r, 1500 * sp); }); // güvenlik: oyun akışı efekt yüzünden asla takılmaz
    targets.slice(0, 4).forEach((p, i) => {
      const to = fromScreen(p.x, p.y), r = (p.r || 40) * W / R.box.getBoundingClientRect().width;
      setTimeout(() => { if (!R) return first(); const src = sourcePoint();
        R.fx.push(R.id === 'zeus' ? { kind: 'bolt', t0: performance.now(), dur: 380 * sp, from: src.g, to, r, onHit: i === 0 ? first : null }
          : { kind: 'magic', t0: performance.now(), dur: 560 * sp, to, r, trail: [], arc: 40 * i, seed: Math.random() * 6, onHit: i === 0 ? first : null }); }, i * 70 * sp);
    });
    await hitP; setTimeout(() => { if (!R) return; s.raiseT = 0; s.chargeT = 0.15; s.flapT = 1; s.tiltT = 0; s.ringT = 0; }, 240 * sp);
  }
  function react(kind) {
    if (!R) return; const s = R.st, big = kind === 'big'; R.busyUntil = performance.now() + (big ? 2000 : 1300);
    s.joy = big ? 2 : 1; s.tiltT = R.id === 'zeus' ? -0.02 : 0.05; setTimeout(() => R && (R.st.tiltT = 0), 700);
    if (R.id === 'zeus') { s.raiseT = 1; s.chargeT = 1; s.flash = big ? 1.3 : 1;
      const n = big ? 4 : 2; for (let i = 0; i < n; i++) setTimeout(() => { if (!R) return; R.st.flash = Math.max(R.st.flash, 0.9); R.fx.push({ kind: 'skybolt', t0: performance.now(), dur: 520, to: [R.cfg.hand[0] - 120 - Math.random() * 200, Math.random() * 60] }); }, 180 + i * 260);
      setTimeout(() => { if (R) { R.st.raiseT = 0; R.st.chargeT = 0.15; } }, big ? 1700 : 1000); }
    else { s.flapT = big ? 3 : 2; s.chargeT = 1; s.ringT = 1; s.flash = 0.8; setTimeout(() => { if (R) { R.st.flapT = 1; R.st.chargeT = 0.15; R.st.ringT = 0; } }, big ? 1800 : 1100); }
    R.fx.push({ kind: 'aura', t0: performance.now(), dur: big ? 1600 : 1000, at: R.cfg.aura, r: big ? R.cfg.auraR * 1.3 : R.cfg.auraR });
  }
  async function bonus(targets) { // Free Spin başlangıcı: karakterin özel gücü, scatter sembollerine gider
    if (!R) return; react('big'); await wait(400); await strike(targets || []); await wait(500);
  }
  function spin() { if (!R) return; R.st.chargeT = 0.55; setTimeout(() => R && (R.st.chargeT = 0.15), 600); }

  window.Rig = { mount, destroy, strike, react, bonus, spin, source: sourcePoint, active: () => !!R, _state: () => R && { id: R.id, st: { ...R.st }, fx: R.fx.length, slow: R.slow, src: sourcePoint() } };
})();
