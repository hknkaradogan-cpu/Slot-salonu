/* "Oyun masası hazırlanıyor" ekranı. Taş dağıtımına geçmez; yalnızca bekleme/hazırlık görünümüdür.
   OkeyPrep.open({ room, name, level, avatar, mode, onLeave, onArrange }) · OkeyPrep.close() */
(function () {
  const W0 = 1672, H0 = 941;
  const P = { open: false, root: null };
  const LS = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };

  const motif = `<defs>
    <pattern id="prDam" width="170" height="170" patternUnits="userSpaceOnUse">
      <g fill="none" stroke="#7fe4ff" stroke-opacity=".20" stroke-width="3" stroke-linecap="round">
        <path id="prHalf" d="M85 6 C118 30 118 58 85 82 C52 58 52 30 85 6Z"/>
        <path d="M85 20 C104 36 104 52 85 68 C66 52 66 36 85 20Z"/>
        <path d="M85 82 C62 92 44 86 30 70 C22 60 28 48 40 50 C50 52 50 64 42 66"/>
        <path d="M85 82 C108 92 126 86 140 70 C148 60 142 48 130 50 C120 52 120 64 128 66"/>
        <path d="M85 82 C85 100 85 112 85 124"/>
        <path d="M85 124 C70 132 62 146 70 164 M85 124 C100 132 108 146 100 164"/>
      </g>
      <g fill="#7fe4ff" fill-opacity=".12"><circle cx="85" cy="44" r="7"/><circle cx="0" cy="0" r="9"/><circle cx="170" cy="0" r="9"/><circle cx="0" cy="170" r="9"/><circle cx="170" cy="170" r="9"/><circle cx="85" cy="126" r="5"/></g>
      <g transform="translate(85 85)" fill="none" stroke="#7fe4ff" stroke-opacity=".14" stroke-width="3"><path d="M-85 0 C-60 -20 -40 -20 -20 0 C-40 20 -60 20 -85 0Z M85 0 C60 -20 40 -20 20 0 C40 20 60 20 85 0Z"/></g>
    </pattern></defs><rect width="100%" height="100%" fill="url(#prDam)"/>`;

  const person = (c = '#cfe6ff') => `<svg viewBox="0 0 50 50"><circle cx="25" cy="16" r="10" fill="${c}"/><path d="M5 46c0-12 9-19 20-19s20 7 20 19z" fill="${c}"/></svg>`;
  const tea = `<svg class="prtea" viewBox="0 0 140 170" aria-hidden="true">
    <defs>
      <linearGradient id="ptT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0801c"/><stop offset=".35" stop-color="#b8260a"/><stop offset="1" stop-color="#5e0c04"/></linearGradient>
      <linearGradient id="ptG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".3" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
      <radialGradient id="ptS" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#dfe6ee"/></radialGradient>
    </defs>
    <g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-opacity=".75">
      <path class="prsteam" d="M52 62 C40 48 64 40 54 24 C48 14 56 8 58 2"/>
      <path class="prsteam b" d="M72 60 C60 44 84 36 74 20 C68 10 76 4 78 -2"/>
      <path class="prsteam c" d="M92 62 C82 48 104 40 94 26 C88 16 96 10 98 4"/>
    </g>
    <ellipse cx="70" cy="146" rx="62" ry="17" fill="url(#ptS)"/>
    <ellipse cx="70" cy="144" rx="62" ry="17" fill="none" stroke="#c9302c" stroke-width="3"/>
    <ellipse cx="70" cy="146" rx="42" ry="10" fill="none" stroke="#c9302c" stroke-width="2.5"/>
    <ellipse cx="70" cy="144" rx="30" ry="7" fill="#c9d1da"/>
    <path d="M30 70 C28 96 40 128 52 140 C64 146 76 146 88 140 C100 128 112 96 110 70Z" fill="url(#ptT)"/>
    <path d="M32 82 C34 110 44 130 54 138 L86 138 C96 130 106 110 108 82Z" fill="#7a1306" opacity=".35"/>
    <ellipse cx="70" cy="70" rx="40" ry="8" fill="#ffb35a"/><ellipse cx="70" cy="70" rx="38" ry="6.5" fill="#d2561a"/>
    <path d="M30 70 C28 96 40 128 52 140 C64 146 76 146 88 140 C100 128 112 96 110 70" fill="url(#ptG)" stroke="#fff" stroke-opacity=".55" stroke-width="2.5"/>
    <path class="prshine" d="M40 78 C40 98 46 116 54 128" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".6"/>
    <path d="M30 56 C28 66 30 70 30 70 L110 70 C110 70 112 66 110 56 C98 62 42 62 30 56Z" fill="#fff" fill-opacity=".22" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
  </svg>`;
  const wm = `<svg class="prwm" viewBox="0 0 520 330" aria-hidden="true">
    <defs><linearGradient id="pwG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a6"/><stop offset="1" stop-color="#b98a2a"/></linearGradient></defs>
    <g fill="url(#pwG)"><path d="M90 130 C40 100 20 60 30 20 C60 40 90 40 120 70 C100 80 96 100 90 130Z M430 130 C480 100 500 60 490 20 C460 40 430 40 400 70 C420 80 424 100 430 130Z"/>
    <path d="M230 40 L260 6 L290 40 L276 52 L260 30 L244 52Z"/></g>
    <text x="260" y="180" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-weight="900" font-size="150" fill="url(#pwG)">101</text>
    <text x="260" y="300" text-anchor="middle" font-family="Impact,'Arial Black',sans-serif" font-weight="900" font-size="150" fill="url(#pwG)" letter-spacing="6">OKEY</text></svg>`;
  const divider = `<svg class="prdiv" viewBox="0 0 540 24"><defs><linearGradient id="pdL" x1="0" x2="1"><stop offset="0" stop-color="#ffd56a" stop-opacity="0"/><stop offset=".5" stop-color="#ffd56a"/><stop offset="1" stop-color="#ffd56a" stop-opacity="0"/></linearGradient></defs><rect x="0" y="11" width="540" height="2" fill="url(#pdL)"/><g fill="#ffd56a" stroke="#ffd56a"><path d="M270 1 L283 12 L270 23 L257 12Z"/><path d="M236 6 L242 12 L236 18 L230 12Z" fill="none" stroke-width="2"/><path d="M304 6 L310 12 L304 18 L298 12Z" fill="none" stroke-width="2"/></g></svg>`;
  const ring = `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="11" fill="none" stroke="#fff" stroke-width="5"/><path d="M22 22 L30 30" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
  const star = `<svg viewBox="0 0 28 28"><path d="M14 2l3.7 7.6 8.3 1.2-6 5.9 1.4 8.3L14 21l-7.4 4 1.4-8.3-6-5.9 8.3-1.2z" fill="#ffc92b" stroke="#b9830a" stroke-width="1.2"/></svg>`;

  function build(o) {
    const room = o.room || (10000 + Math.floor(Math.random() * 89999));
    const name = o.name || LS('okeyName', 'Hakan K.');
    const lvl = o.level || 12, mode = o.mode || 'STANDART KATLAMASIZ';
    const av = o.avatar != null ? o.avatar : 0;
    return `<div class="prbg"><svg>${motif}</svg></div>
    <div class="prstage" id="prStage">
      <div class="prpill prroom">${ring}<span>Oda: ${room}</span></div>
      <div class="prpill prsig"><i></i><i></i><i></i></div>
      <div class="prpill prprof"><img class="prav" src="assets/av${av}.webp" alt=""><div><b>${name}</b><small>${star}Seviye ${lvl}</small></div></div>
      <button class="prmenu" id="prMenu" aria-label="Menü"><i></i><i></i><i></i></button>
      <div class="prpop" id="prPop"><button id="prLeave" class="x">⟵ Masadan Ayrıl</button></div>
      <div class="prside l">${person()}</div><div class="prside r">${person()}</div>
      <div class="prboard">${wm}${tea}
        <div class="prmsg">Sizin için oyun masası hazırlanıyor<span class="d">.</span><span class="d">.</span><span class="d">.</span></div>
        ${divider}<div class="prmode">${mode}</div><div class="prbar"></div></div>
      <div class="prpill prme"><img class="prav" src="assets/av${av}.webp" alt=""><b>${name}</b><div class="prbars"><i></i><i></i><i></i></div></div>
      <div class="prrack"><div class="tier t1"></div><div class="tier t2"></div><div class="lip"></div><div class="mark">BY-HKN</div><div class="cap l"><i style="top:26px"></i><i style="top:92px"></i><i style="top:158px"></i></div><div class="cap r"><i style="top:26px"></i><i style="top:92px"></i><i style="top:158px"></i></div><div class="base"></div></div>
      <button class="prbtn l" id="prPairs"><span>ÇİFT<br>DİZ</span></button>
      <button class="prbtn r" id="prRuns"><span>SERİ<br>DİZ</span></button>
      <div class="prtoast" id="prToast"></div>
    </div>`;
  }
  function fit() {
    const r = P.root; if (!r || !P.open) return;
    const W = innerWidth, H = innerHeight, k = Math.min(W / W0, H / H0);
    const st = r.querySelector('#prStage'); if (!st) return;
    const sw = W / k, top = (H - H0 * k) / 2;
    Object.assign(st.style, { width: sw + 'px', transform: `translate(0px,${top}px) scale(${k})` });
  }
  let tt = null;
  function toast(t) { const el = P.root && P.root.querySelector('#prToast'); if (!el) return; el.textContent = t; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 1800); }
  function snd(n) { try { window.Sound && Sound.play(n); } catch (e) { /* */ } }

  function open(o = {}) {
    P.opts = o;
    if (!P.root) { P.root = document.createElement('div'); P.root.id = 'prepRoot'; document.body.appendChild(P.root); }
    P.root.innerHTML = build(o); P.root.classList.add('show'); P.open = true;
    try { window.AndroidApp && AndroidApp.setOrientation('landscape'); } catch (e) { /* */ }
    fit(); addEventListener('resize', fit); setTimeout(fit, 300); setTimeout(fit, 1000);
    const q = s => P.root.querySelector(s), pop = q('#prPop');
    const toggle = (btn, key, label) => { btn.onclick = () => { snd('click'); const on = !btn.classList.contains('on'); P.root.querySelectorAll('.prbtn').forEach(b => b.classList.remove('on')); btn.classList.toggle('on', on); toast(on ? label + ' · taşlar dağıtılınca uygulanır' : 'Seçim kaldırıldı'); o.onArrange && o.onArrange(on ? key : null); }; };
    toggle(q('#prPairs'), 'pairs', 'ÇİFT DİZ'); toggle(q('#prRuns'), 'runs', 'SERİ DİZ');
    q('#prMenu').onclick = e => { e.stopPropagation(); snd('click'); pop.classList.toggle('show'); };
    P.root.onclick = e => { if (!e.target.closest('#prPop')) pop.classList.remove('show'); };
    q('#prLeave').onclick = () => { snd('click'); close(); o.onLeave && o.onLeave(); };
  }
  function close() { removeEventListener('resize', fit); P.open = false; if (P.root) { P.root.classList.remove('show'); P.root.innerHTML = ''; } }

  window.OkeyPrep = { tea, open, close, fit, toast, get isOpen() { return P.open; } };
  if (/[?&#]prep(=1)?\b/.test(location.search + location.hash)) addEventListener('load', () => setTimeout(() => open({ avatar: 3 }), 300));
})();
