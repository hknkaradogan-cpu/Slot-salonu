/* Sunucu istemcisi: oturum belirteci, zaman aşımı, çevrimdışı algılama ve yeniden deneme */
(function () {
  'use strict';
  const BASE = (window.SLOT_CONFIG && window.SLOT_CONFIG.apiBase) || '';
  let token = null;
  try { token = localStorage.getItem('slot_token'); } catch (e) {}
  const listeners = { offline: [], online: [], unauthorized: [] };
  let offline = false;
  const CB = { fails: 0, until: 0 };

  function setOffline(v) {
    if (v === offline) return; offline = v;
    (v ? listeners.offline : listeners.online).forEach(f => f());
  }
  class ApiError extends Error { constructor(status, code, message) { super(message || code); this.status = status; this.code = code; } }

  // Sunucu adresi yoksa ve APK içinden çalışıyorsa YEREL MOD (bkz. local.js)
  const LOCAL = !!(window.SLOT_CONFIG && window.SLOT_CONFIG.local) || (!BASE && location.host === 'appassets.androidplatform.net');
  async function request(method, path, body, opts = {}) {
    if (LOCAL) {
      try { setOffline(false); return await window.LocalApi.handle(method, path, body); }
      catch (e) { if (e.status === 401 && token && !opts.noAuthEvent) listeners.unauthorized.forEach(f => f()); throw new ApiError(e.status || 400, e.code || 'error', e.message); }
    }
    // Devre kesici: art arda ağ hatalarında arka plan istekleri (GET/yoklama) bekleme süresi dolana kadar ağa gitmez
    // (1→2→4→8→15 sn). Kullanıcı eylemleri (POST vb.) her zaman denenir. Sonsuz ve kontrolsüz istek döngüsü oluşmaz.
    if (method === 'GET' && !opts.force && CB.fails >= 2 && Date.now() < CB.until) throw new ApiError(0, 'network', 'Sunucuya ulaşılamıyor. Yeniden bağlanılıyor…');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), opts.timeout || 15000);
    let res; const t0 = performance.now();
    try {
      res = await fetch(BASE + path, {
        method, signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      clearTimeout(timer); CB.fails++; CB.until = Date.now() + Math.min(15000, 1000 * Math.pow(2, Math.min(4, CB.fails - 2))); setOffline(true);
      throw new ApiError(0, 'network', 'Sunucuya ulaşılamıyor. İnternet bağlantını kontrol et.');
    }
    clearTimeout(timer); CB.fails = 0; CB.until = 0; setOffline(false); NET.push(performance.now() - t0); if (NET.length > 200) NET.shift();
    let data = {};
    try { data = await res.json(); } catch (e) {}
    if (res.status === 401 && token && !opts.noAuthEvent) listeners.unauthorized.forEach(f => f());
    if (!res.ok) throw new ApiError(res.status, data.error || 'error', data.message || 'Bir hata oluştu.');
    return data;
  }
  /** Ağ hatasında aynı istek anahtarıyla otomatik yeniden dener (spin gibi idempotent işlemler için) */
  async function retrying(method, path, body, tries = 3) {
    let last;
    for (let i = 0; i < tries; i++) {
      try { return await request(method, path, body); } catch (e) { last = e; if (e.code !== 'network') throw e; if (i < tries - 1) await new Promise(r => setTimeout(r, 800 * (i + 1))); }
    }
    throw last;
  }
  // Ağ gecikmesi (istek→yanıt) arayüz gecikmesinden ayrı ölçülür; Ayarlar ve test raporu bunu kullanır
  const NET = [];
  const netStats = () => { if (!NET.length) return null; const a = NET.slice().sort((x, y) => x - y); return { n: a.length, p50: Math.round(a[a.length >> 1]), p95: Math.round(a[Math.floor(a.length * 0.95)]) }; };
  window.Api = { netStats,
    get: (p, o) => request('GET', p, null, o || {}), post: (p, b) => request('POST', p, b || {}), put: (p, b) => request('PUT', p, b || {}), del: (p) => request('DELETE', p),
    retrying, ApiError,
    setToken(t) { token = t; try { t ? localStorage.setItem('slot_token', t) : localStorage.removeItem('slot_token'); } catch (e) {} },
    hasToken: () => !!token, isOffline: () => offline, isLocal: () => LOCAL,
    on(ev, f) { listeners[ev].push(f); },
    uuid() { return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); },
  };
})();
