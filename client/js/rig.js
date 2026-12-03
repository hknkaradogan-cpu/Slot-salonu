/* SPINOVA · Karakter rig'i (Zeus Imperator, SweetHeart Princess)
   Karakter, tasarım görselinden ayrılmış katmanlardan (gövde, baş, kol, kanat, saç) canvas üzerinde çizilir:
   nefes, baş/omuz hareketi, saç-sakal dalgası, göz kırpma, kanat çırpma, kol kaldırma.
   Efektler karakterin GERÇEK el / asa noktasından başlar (katman dönüşümüyle birlikte hesaplanır) ve
   yalnızca oyunun bildirdiği hedef hücrelere gider. Tüm koordinatlar tasarım görseli uzayındadır (1672×941),
   ekran boyutu değişse de aynı noktaya oturur. */
(function () {
  const W = 1672, H = 941;
  const META = { z_arm: [1564, 311, 108, 202], z_head: [1305, 55, 265, 335], z_torso: [1265, 255, 340, 276],
    p_wingL: [1249, 289, 153, 243], p_wingR: [1535, 422, 137, 175], p_head: [1393, 288, 195, 229], p_hair: [1211, 427, 235, 322], p_body: [1364, 439, 258, 253] };
  const CFG = {
    zeus: { order: ['z_torso', 'z_head', 'z_arm'], piv: { z_torso: [1440, 505], z_head: [1437, 318], z_arm: [1612, 494] },
      eyes: [[1417, 198], [1458, 198]], eyeR: [10, 4.5], lid: '#c58a6c', lash: '#3a2418', hand: [1626, 376], col: [127, 224, 255], beardY: 235 },
    peri: { order: ['p_wingL', 'p_wingR', 'p_hair', 'p_body', 'p_head'], piv: { p_wingL: [1388, 468], p_wingR: [1550, 478], p_hair: [1400, 470], p_body: [1490, 690], p_head: [1490, 482] },
      eyes: [[1477, 410], [1513, 421]], eyeR: [8, 4.5], lid: '#f3cdbf', lash: '#5a1c2c', hand: [1331, 438], col: [255, 122, 216] },
  };
  let R = null;
  const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  const lerp = (a, b, t) => a + (b - a) * t;

  function mount(box, id) {
    destroy(); const cfg = CFG[id]; if (!cfg) return null;
    const cv = document.createElement('canvas'); cv.className = 'rigcv'; box.appendChild(cv);
    R = { id, cfg, box, cv, c: cv.getContext('2d'), img: {}, t0: performance.now(), raf: 0, dpr: Math.min(1.5, devicePixelRatio || 1), slow: 0, frames: 0, ft: 0,
      st: { raise: 0, raiseT: 0, charge: 0.15, chargeT: 0.15, flap: 1, tilt: 0, tiltT: 0, joy: 0 }, fx: [], blinkAt: performance.now() + 1500, blink: 0, alive: true };
    for (const n of cfg.order) { const im = new Image(); im.src = `assets/rig/${n}.webp`; R.img[n] = im; }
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
    const s = R.st, id = R.id, b = Math.sin(t / 3600 * Math.PI * 2);
    const P = {};
    if (id === 'zeus') {
      P.z_torso = { sy: 1 + 0.009 * b, rot: 0, dx: 0, dy: 0 };
      const lift = (505 - 250) * 0.009 * b; // göğüs kalkınca baş da yükselir
      P.z_head = { rot: 0.012 * Math.sin(t / 2700) + s.tilt, dx: 0.8 * Math.sin(t / 3100), dy: -lift - s.raise * 3, sy: 1 };
      P.z_arm = { rot: -0.42 * ease(s.raise) + 0.018 * Math.sin(t / 1900), dx: 0, dy: -lift * 0.6, sy: 1 };
    } else {
      const f = Math.sin(t / 1000 * Math.PI * 2 / (1.15 / s.flap));
      P.p_wingL = { rot: -0.075 * f - 0.03, dx: 0, dy: 0, sy: 1 }; P.p_wingR = { rot: 0.07 * f + 0.02, dx: 0, dy: 0, sy: 1 };
      P.p_body = { sy: 1 + 0.008 * b, rot: 0, dx: 0, dy: 0 };
      const lift = (690 - 470) * 0.008 * b;
      P.p_hair = { rot: 0, dx: 0, dy: -lift * 0.5, sy: 1, wave: 2.6 };
      P.p_head = { rot: 0.02 * Math.sin(t / 2900) + s.tilt, dx: 0.6 * Math.sin(t / 3300), dy: -lift - s.joy * 4, sy: 1 };
    }
    return P;
  }
  function apply(m, piv, p) { // p uzayındaki noktayı katman dönüşümüyle taşı
    const [px, py] = piv; let x = p[0] - px, y = (p[1] - py) * (m.sy || 1);
    const c = Math.cos(m.rot || 0), s = Math.sin(m.rot || 0);
    return [px + x * c - y * s + (m.dx || 0), py + x * s + y * c + (m.dy || 0)];
  }
  // Efekt başlangıç noktası: Zeus'un avucu / prensesin asasının ucu (kolun anlık dönüşümüyle)
  function sourcePoint() {
    if (!R) return null; const P = pose(performance.now() - R.t0);
    const g = R.id === 'zeus' ? apply(P.z_arm, R.cfg.piv.z_arm, R.cfg.hand) : R.cfg.hand;
    return { g, ...toScreen(g) };
  }

  // ---------- çizim ----------
  function drawLayer(c, n, m, k, t) {
    const im = R.img[n]; if (!im.complete || !im.naturalWidth) return;
    const [x, y, w, h] = META[n], piv = R.cfg.piv[n];
    c.save(); c.translate(piv[0] * k + (m.dx || 0) * k, piv[1] * k + (m.dy || 0) * k); c.rotate(m.rot || 0); c.scale(1, m.sy || 1); c.translate(-piv[0] * k, -piv[1] * k);
    const wave = n === 'z_head' ? 1 : n === 'p_hair' ? m.wave : 0;
    if (wave && !R.slow) { // saç / sakal: yatay dilimler sinüsle hafifçe kayar (dalga aşağı doğru büyür)
      const sl = 6, nw = im.naturalWidth, nh = im.naturalHeight, sy = nh / h;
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
    const s = R.st, sp = R.id === 'zeus' ? apply(P.z_arm, R.cfg.piv.z_arm, R.cfg.hand) : R.cfg.hand;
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
        const src = R.cfg.hand, [tx, ty] = f.to, fl = Math.min(1, e / 0.45), q = ease(fl);
        const mx = (src[0] + tx) / 2, my = Math.min(src[1], ty) - 120 - f.arc;
        const bx = (1 - q) * (1 - q) * src[0] + 2 * (1 - q) * q * mx + q * q * tx, by = (1 - q) * (1 - q) * src[1] + 2 * (1 - q) * q * my + q * q * ty;
        f.trail.push([bx, by]); if (f.trail.length > 14) f.trail.shift();
        f.trail.forEach(([x, y], i) => { c.fillStyle = `rgba(255,${150 + i * 6},${220},${i / f.trail.length * 0.8})`; heart(c, x * k, y * k, (4 + i * 0.9) * k); });
        if (fl < 1) { const g0 = c.createRadialGradient(bx * k, by * k, 0, bx * k, by * k, 34 * k); g0.addColorStop(0, 'rgba(255,200,240,.9)'); g0.addColorStop(1, 'rgba(255,80,200,0)'); c.fillStyle = g0; c.beginPath(); c.arc(bx * k, by * k, 34 * k, 0, 7); c.fill(); c.fillStyle = '#fff'; heart(c, bx * k, by * k, 15 * k); }
        else { if (!f.hit) { f.hit = true; f.onHit && f.onHit(); } const b2 = (e - 0.45) / 0.55, a = 1 - b2;
          for (let i = 0; i < 10; i++) { const ang = i * 0.628 + f.seed, d = (10 + 60 * b2) * k; c.fillStyle = i % 2 ? `rgba(255,120,210,${a})` : `rgba(255,230,140,${a})`; heart(c, tx * k + Math.cos(ang) * d, ty * k + Math.sin(ang) * d, (8 + 6 * a) * k); }
          const g = c.createRadialGradient(tx * k, ty * k, 0, tx * k, ty * k, f.r * 1.4 * k); g.addColorStop(0, `rgba(255,210,240,${0.7 * a})`); g.addColorStop(1, 'rgba(255,90,200,0)'); c.fillStyle = g; c.beginPath(); c.arc(tx * k, ty * k, f.r * 1.4 * k, 0, 7); c.fill(); }
      } else if (f.kind === 'aura') { // zafer / bonus: karakterin çevresinde güç halkası
        const [x, y] = f.at, a = Math.sin(e * Math.PI), [r, g, b] = R.cfg.col;
        const gr = c.createRadialGradient(x * k, y * k, 10 * k, x * k, y * k, f.r * k * (0.8 + 0.4 * e)); gr.addColorStop(0, `rgba(${r},${g},${b},0)`); gr.addColorStop(0.75, `rgba(${r},${g},${b},${0.16 * a})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        c.fillStyle = gr; c.beginPath(); c.arc(x * k, y * k, f.r * k * 1.3, 0, 7); c.fill();
        if (R.id === 'peri') for (let i = 0; i < 14; i++) { const ang = i * 0.449 + e * 3, d = f.r * (0.5 + 0.5 * e) * k; c.fillStyle = `rgba(255,${140 + (i % 3) * 40},220,${a})`; heart(c, x * k + Math.cos(ang) * d, y * k + Math.sin(ang) * d * 0.8, 6 * k); }
      }
      c.restore(); return true;
    });
  }
  function loop() {
    if (!R || !R.alive) return;
    R.raf = requestAnimationFrame((now) => {
      if (!R) return; const dt = now - (R.last || now); R.last = now; if (!R.k) { resize(); if (!R.k) return loop(); }
      // düşük performans: ilk 90 karede ortalama kare süresi 40 ms'i aşarsa dilim efekti ve yüksek çözünürlük kapanır
      if (R.frames < 90) { R.frames++; R.ft += dt; if (R.frames === 90 && R.ft / 90 > 40) { R.slow = 1; resize(); } }
      const s = R.st; s.raise = lerp(s.raise, s.raiseT, 0.14); s.charge = lerp(s.charge, s.chargeT + 0.05 * Math.sin(now / 300), 0.12); s.tilt = lerp(s.tilt, s.tiltT, 0.1); s.joy *= 0.95; s.flap = lerp(s.flap, s.flapT || 1, 0.08);
      try {
        const c = R.c, k = R.k, t = now - R.t0, P = pose(t);
        c.clearRect(0, 0, R.cv.width, R.cv.height);
        for (const n of R.cfg.order) drawLayer(c, n, P[n], k, t);
        drawBlink(c, P, k); drawEnergy(c, P, k, t); drawFx(c, k, now);
      } catch (e) { if (!R.errLogged) { R.errLogged = 1; console.warn('rig', e && e.message); } }
      loop();
    });
  }
  const wait = (ms) => new Promise(r => setTimeout(r, ms));

  // ---------- oyun olayları ----------
  async function strike(targets, sp = 1) { // targets: [{x,y,r}] ekran pikseli; sonuç: ilk vuruşta çözülür
    if (!R || !targets.length) return; const s = R.st;
    if (R.id === 'zeus') { s.raiseT = 1; s.chargeT = 1; await wait(320 * sp); }
    else { s.chargeT = 1; s.flapT = 2.2; s.tiltT = -0.03; await wait(260 * sp); }
    let first; const hitP = new Promise(r => { first = r; setTimeout(r, 1500 * sp); }); // güvenlik: oyun akışı efekt yüzünden asla takılmaz
    targets.slice(0, 4).forEach((p, i) => {
      const to = fromScreen(p.x, p.y), r = (p.r || 40) * W / R.box.getBoundingClientRect().width;
      setTimeout(() => { if (!R) return first(); const src = sourcePoint();
        R.fx.push(R.id === 'zeus' ? { kind: 'bolt', t0: performance.now(), dur: 620 * sp, from: src.g, to, r, onHit: i === 0 ? first : null }
          : { kind: 'magic', t0: performance.now(), dur: 900 * sp, to, r, trail: [], arc: 40 * i, seed: Math.random() * 6, onHit: i === 0 ? first : null }); }, i * 110 * sp);
    });
    await hitP; setTimeout(() => { if (!R) return; s.raiseT = 0; s.chargeT = 0.15; s.flapT = 1; s.tiltT = 0; }, 420 * sp);
  }
  function react(kind) {
    if (!R) return; const s = R.st, big = kind === 'big';
    s.joy = big ? 2 : 1; s.tiltT = R.id === 'zeus' ? -0.02 : 0.05; setTimeout(() => R && (R.st.tiltT = 0), 700);
    if (R.id === 'zeus') { s.raiseT = 1; s.chargeT = 1; setTimeout(() => { if (R) { R.st.raiseT = 0; R.st.chargeT = 0.15; } }, big ? 1500 : 800); }
    else { s.flapT = big ? 3 : 2; s.chargeT = 1; setTimeout(() => { if (R) { R.st.flapT = 1; R.st.chargeT = 0.15; } }, big ? 1500 : 900); }
    R.fx.push({ kind: 'aura', t0: performance.now(), dur: big ? 1600 : 1000, at: R.id === 'zeus' ? [1450, 330] : [1480, 480], r: big ? 260 : 190 });
  }
  async function bonus(targets) { // Free Spin başlangıcı: karakterin özel gücü, scatter sembollerine gider
    if (!R) return; react('big'); await wait(400); await strike(targets || []); await wait(500);
  }
  function spin() { if (!R) return; R.st.chargeT = 0.55; setTimeout(() => R && (R.st.chargeT = 0.15), 600); }

  window.Rig = { mount, destroy, strike, react, bonus, spin, source: sourcePoint, active: () => !!R, _state: () => R && { id: R.id, st: { ...R.st }, fx: R.fx.length, slow: R.slow, src: sourcePoint() } };
})();
