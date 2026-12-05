// Destek bölümündeki yapay zeka asistanı (Claude). Anahtar yoksa ya da API hata verirse SSS'den kural tabanlı yanıt döner.
export const SUPPORT_FACTS = `
UYGULAMA: SPINOVA / BY-HKN 101 OKEY. Android uygulaması. Jetonlar yalnızca eğlence içindir; nakde, paraya ya da ödüle çevrilemez, oyuncular arası para transferi yoktur.
OYUNLAR: 101 Okey ve Düz Okey (botlu ya da gerçek oyunculu masalar, Yardımlı/Katlamalı/Rizikolu seçenekleri), Tavla, Aviator benzeri Avivasor, slotlar: Zeus, Kristal Peri (8 ve üzeri aynı sembol nerede olursa olsun patlar, düşen taşlar yeni kazanç yapabilir, çarpanlar toplanır), Mısır Hazineleri, Vegas Meyveleri, Ejderha Hazinesi, Korsan Hazinesi, Altın Şans.
SLOT İPUÇLARI: Ekrana dokunmak SPIN'e basmakla aynıdır; SPIN'e basılı tutunca otomatik spin açılır. Hız düğmesi (x1-x4) animasyon hızını değiştirir. Free Spin satın al ve Süper Free Spin satın al (başlangıç çarpanı x10, x12, x20, x25, x50, x100 ya da x1000) Zeus ve Peri'de vardır. Her spin sonunda toplam kazanç gösterilir. Teorik RTP yaklaşık %95; sonuçlar sunucuda denetlenebilir RNG ile belirlenir (Profil > Adil Oyun).
101 OKEY KURALLARI: 101 ve üzeri puanla seri (aynı renk ardışık) ya da 3-4 farklı renk aynı sayı perleriyle el açılır; ya da 5 çift ile çiftten açılır. El açtıktan sonra masadaki perlere taş işlenebilir. Okey (göstergenin bir üstü) joker yerine geçer; masadaki okey, yerine geçtiği gerçek taşla (perde eksik rengin aynı sayısı) değiştirilip alınabilir. Taş çekmek için ortadaki desteye ya da soldaki atılan taşa dokun; atmak için taşı sağ alttaki alana sürükle. Okeyi masada boş bir yere bırakmak onu kabul eden ilk pere işler. Yardımlı masada ıstakadaki işlenebilir taşlar işaretlenir. Menüden ses kapatılır, YouTube müzik açılır; 💬 düğmesiyle yazılı canlı sohbet ve basılı tutup konuşarak sesli mesaj gönderilir.
BONUS: Günlük/periyodik bonus son alımdan 6 saat sonra yenilenir; miktar seviyeye göre 5.000 jetondan başlayıp artar.
SEVİYE: Her 100 jetonluk bahis 1 XP. 2. seviye için 500 XP; sonraki her seviyede gereksinim 100 XP artar. 100. seviye son seviyedir.
SATIN ALMA: Ödeme Google Play onayı bekliyorsa jetonlar onaylanınca otomatik yüklenir. Sorun sürerse destek talebi açılmalı.
GÜNCELLEME: Ayarlar > Güncellemeleri denetle; uygulama içi güncelleme APK'yı indirir.
HESAP: Ziyaretçi ya da e-posta ile giriş. Şifre unutulursa giriş ekranındaki "Şifremi unuttum" kullanılır.
`.trim();

const SYSTEM = `Sen SPINOVA (BY-HKN 101 OKEY) uygulamasının Türkçe destek asistanısın. Oyuncunun yazdığı dilde, kısa ve samimi cevap ver (en fazla 5-6 cümle, gerekirse kısa madde).
Yalnızca bu uygulama ve oyunları hakkında yardım et; konu dışı sorularda kibarca oyuna yönlendir.
Bilmediğin ya da hesaba özel bir şey (eksik jeton, ödeme, ban, hata) sorulursa tahmin etme: aynı ekrandaki "Destek talebi oluştur" formundan talep açmasını söyle.
Asla kazanç garantisi verme, bahis stratejisi önerme; jetonların gerçek paraya çevrilemediğini gerektiğinde belirt. Kumar bağımlılığı belirtisi görürsen nazikçe ara vermesini öner.
Bilgiler:
${SUPPORT_FACTS}`;

const FALLBACK = [
  [/nakit|para(ya)?\s*çevir|çek(im|ebilir)|banka|iban/i, 'Jetonlar yalnızca uygulama içinde eğlence amaçlıdır; nakde, paraya ya da ödüle çevrilemez.'],
  [/satın|ödeme|google play|yüklenmedi|gelmedi/i, 'Ödeme Google Play onayı bekliyor olabilir; onaylanınca jetonlar otomatik yüklenir. Sorun sürerse aşağıdaki formdan destek talebi aç.'],
  [/bonus|hediye/i, 'Bonus son aldığın andan 6 saat sonra yenilenir; miktar seviyene göre 5.000 jetondan başlayıp artar.'],
  [/seviye|xp|level/i, 'Her 100 jetonluk bahis 1 XP kazandırır. 2. seviye için 500 XP gerekir, sonraki her seviyede gereksinim 100 XP artar.'],
  [/okey|işle|per|çift|101/i, '101 Okey\'de 101 ve üzeri puanla ya da 5 çiftle el açarsın; açtıktan sonra masadaki perlere taş işleyebilirsin. Okey joker yerine geçer, masadaki okeyi yerine geçtiği gerçek taşla değiştirip alabilirsin.'],
  [/slot|spin|patla|çarpan|zeus|peri/i, 'Zeus ve Kristal Peri\'de aynı sembolden 8 ve üzeri olunca hepsi patlar; ekrana dokunmak spin yapar, SPIN\'e basılı tutmak otomatik spini açar.'],
  [/ses|müzik|youtube/i, 'Okey masasında menüden "Sesi Kapat" efekt ve müziği birlikte kapatır; "YouTube Müzik" ile bağlantı yapıştırıp müzik dinleyebilirsin.'],
  [/güncelle/i, 'Ayarlar > Güncellemeleri denetle ile yeni sürümü indirebilirsin.'],
];
function fallback(q) {
  const hit = FALLBACK.find(([re]) => re.test(q));
  return (hit ? hit[1] : 'Bu konuda kesin bilgi veremiyorum.') + ' Daha fazla yardım için aşağıdaki "Destek talebi oluştur" formunu kullanabilirsin.';
}

export function createAiSupport(cfg, log = console) {
  const key = cfg.aiKey, model = cfg.aiModel || 'claude-haiku-5-5';
  return {
    enabled: !!key,
    async answer(history) {
      const msgs = (Array.isArray(history) ? history : []).slice(-10)
        .map(m => ({ role: m && m.role === 'assistant' ? 'assistant' : 'user', content: String((m && m.content) || '').slice(0, 1000) }))
        .filter(m => m.content.trim());
      while (msgs.length && msgs[0].role !== 'user') msgs.shift();
      const last = msgs.length ? msgs[msgs.length - 1] : null;
      if (!last || last.role !== 'user') return { reply: 'Sorunu yazar mısın?', ai: false };
      if (!key) return { reply: fallback(last.content), ai: false };
      try {
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
          body: JSON.stringify({ model, max_tokens: 400, system: SYSTEM, messages: msgs }),
          signal: AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
        });
        if (!r.ok) throw new Error('anthropic ' + r.status + ' ' + (await r.text()).slice(0, 200));
        const j = await r.json(); const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
        return { reply: text || fallback(last.content), ai: !!text };
      } catch (e) { log.warn && log.warn('ai support', e.message); return { reply: fallback(last.content), ai: false }; }
    },
  };
}
