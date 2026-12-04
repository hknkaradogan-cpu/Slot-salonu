// YouTube müzik: bağlantı (video ya da oynatma listesi) yapıştır, küçük oynatıcıda çalsın. Yerleşik müzik çalarken kapatılır.
(function () {
  const { $, esc, toast, modal, closeModal } = window.UI;
  const KEY = 'slot_yt';
  let box = null, cur = null;
  try { cur = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { cur = null; }
  const parse = (u) => {
    u = String(u || '').trim(); if (!u) return null;
    let m = u.match(/[?&]list=([A-Za-z0-9_-]{10,})/); if (m) return { list: m[1] };
    m = u.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/) || u.match(/^([A-Za-z0-9_-]{11})$/); if (m) return { id: m[1] };
    return null;
  };
  const src = (c) => 'https://www.youtube.com/embed/' + (c.list ? 'videoseries?list=' + c.list : c.id + '?loop=1&playlist=' + c.id) + (c.list ? '&' : '&') + 'autoplay=1&playsinline=1&rel=0&modestbranding=1';
  function ensure() {
    if (box) return box;
    box = document.createElement('div'); box.id = 'ytBox';
    box.innerHTML = '<div class="ythd"><span>▶ YouTube</span><button id="ytMin">–</button><button id="ytX">✕</button></div><iframe allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
    document.body.appendChild(box);
    $('#ytX', box).onclick = pause; $('#ytMin', box).onclick = () => box.classList.toggle('min');
    return box;
  }
  function play(c) {
    cur = c; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* */ }
    window.Sound && Sound.set('music', false); // oyun müziği kapanır, YouTube çalar
    const b = ensure(); b.classList.remove('min'); b.style.display = 'block'; $('iframe', b).src = src(c);
  }
  function pause() { if (!box) return; $('iframe', box).src = 'about:blank'; box.style.display = 'none'; }
  function open() {
    modal(`<h3 class="gold">▶ YouTube Müzik</h3><p class="small muted">Bir YouTube video ya da oynatma listesi bağlantısı yapıştır; küçük oynatıcıda çalar, oyunu kapatmadan dinlersin.</p>
      <input id="ytIn" class="input" placeholder="https://www.youtube.com/watch?v=…" value="${cur ? esc(cur.list ? 'https://www.youtube.com/playlist?list=' + cur.list : 'https://youtu.be/' + cur.id) : ''}" style="width:100%;margin:6px 0">
      <div class="row" style="gap:8px"><button class="btn green block" id="ytGo">▶ Çal</button><button class="btn red block" id="ytStop">⏹ Durdur</button></div>
      <div class="row wrap" style="gap:6px;margin-top:8px"><button class="btn ghost sm" data-yt="https://www.youtube.com/watch?v=jfKfPfyJRdk">Lo-fi radyo</button><button class="btn ghost sm" data-yt="https://www.youtube.com/watch?v=5qap5aO4i9A">Chill beats</button></div>`, {
      onOpen(m) {
        const go = (u) => { const c = parse(u); if (!c) return toast('Geçerli bir YouTube bağlantısı yapıştır.', true); closeModal(); play(c); };
        $('#ytGo', m).onclick = () => go($('#ytIn', m).value); $('#ytStop', m).onclick = () => { closeModal(); pause(); window.Sound && Sound.set('music', true); };
        m.querySelectorAll('[data-yt]').forEach(b => b.onclick = () => go(b.dataset.yt));
      },
    });
  }
  window.YTMusic = { open, play, pause, current: () => cur };
})();
