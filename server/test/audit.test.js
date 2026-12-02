import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startNodeServer } from '../src/node-server.js';
import { createPgliteDb } from '../src/db.js';
import { MockVerifier, createVerifier } from '../src/billing.js';

const quiet = { log() {}, warn() {}, error: console.error };
async function boot(extra = {}) {
  const env = { SETUP_TOKEN: 'kurulum-anahtari-123456', DATA_DIR: fs.mkdtempSync('/tmp/slotaudit-'), ...extra };
  const srv = await startNodeServer({ env, db: await createPgliteDb(), logger: quiet, quiet: true, allowDevMail: true,
    ...(extra.BILLING_MODE ? {} : { verifier: new MockVerifier() }),
    limitOverrides: { register: 1000, login: 1000, spin: 1000 } });
  await new Promise(r => srv.server.listen(0, r)); const base = `http://127.0.0.1:${srv.server.address().port}`;
  const api = async (method, p, body, token) => { const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json() }; };
  const reg = async (n) => (await api('POST', '/api/auth/register', { email: n + '@ornek.com', username: n, password: 'Sifre1234' })).body;
  return { srv, api, reg };
}

test('aynı anahtarla eşzamanlı 8 spin: bakiye yalnızca bir kez değişir, hepsi aynı sonucu döner', async () => {
  const { srv, api, reg } = await boot(); try {
    const u = await reg('esz1'); const t = u.token; const b0 = (await api('GET', '/api/me', null, t)).body.user.balance;
    const rs = await Promise.all(Array.from({ length: 8 }, () => api('POST', '/api/spin', { game: 'zeus', bet: 1000, key: 'ayni-anahtar' }, t)));
    for (const r of rs) assert.equal(r.status, 200, JSON.stringify(r.body));
    const wins = new Set(rs.map(r => r.body.win)); assert.equal(wins.size, 1);
    const b1 = (await api('GET', '/api/me', null, t)).body.user.balance;
    assert.equal(b1, b0 - 1000 + rs[0].body.win);
    const n = (await srv.db.q("SELECT count(*)::int n FROM slot.spins WHERE client_key='ayni-anahtar'"))[0].n; assert.equal(n, 1);
  } finally { srv.close(); }
});

test('ödeme kapalıyken (canlı varsayılanı) sahte belirteç jeton yüklemez', async () => {
  const { srv, api, reg } = await boot({ BILLING_MODE: 'disabled' }); try {
    const u = await reg('odeme1'); const t = u.token;
    const shop = await api('GET', '/api/shop', null, t); assert.equal(shop.body.testMode, false); assert.equal(shop.body.billingEnabled, false);
    const b0 = (await api('GET', '/api/me', null, t)).body.user.balance;
    const r = await api('POST', '/api/shop/verify', { productId: 'coins_small', purchaseToken: 'mock:purchased:x:1' }, t);
    assert.equal(r.status, 503); assert.equal(r.body.error, 'billing_disabled');
    assert.equal((await api('GET', '/api/me', null, t)).body.user.balance, b0);
  } finally { srv.close(); }
});

test('doğrulayıcı seçimi: yalnızca açıkça mock istenirse sahte doğrulayıcı', async () => {
  assert.ok(createVerifier({ billingMode: 'mock' }) instanceof MockVerifier);
  const d = createVerifier({ billingMode: 'disabled' }); assert.equal((await d.verify('coins_small', 'mock:purchased::1')).state, 'invalid');
});

test('aynı satın alma belirteci iki kez gönderilse de jeton bir kez eklenir', async () => {
  const { srv, api, reg } = await boot(); try {
    const u = await reg('odeme2'); const t = u.token; const shop = (await api('GET', '/api/shop', null, t)).body;
    const tok = `mock:purchased:${shop.billingAccountId}:abc`;
    const rs = await Promise.all([1, 2, 3].map(() => api('POST', '/api/shop/verify', { productId: 'coins_small', purchaseToken: tok }, t)));
    const credited = rs.filter(r => r.status === 200 && r.body.credited).length; assert.equal(credited, 1, JSON.stringify(rs.map(r => r.body)));
    const n = (await srv.db.q("SELECT count(*)::int n FROM slot.ledger WHERE type='purchase'"))[0].n; assert.equal(n, 1);
  } finally { srv.close(); }
});

test('aviator: tur bitince açıklanan çarpan ve tuz, önceden verilen sha256 taahhüdüyle eşleşir', async () => {
  const { srv, api, reg } = await boot(); try {
    const crypto = await import('node:crypto');
    const u = await reg('avci1'); const t = u.token;
    await api('GET', '/api/aviator/state', null, t);
    const rows = await srv.db.q('SELECT crash, salt, hash FROM slot.aviator_games');
    assert.ok(rows.length >= 1);
    for (const r of rows) {
      assert.match(r.salt, /^[0-9a-f]{16}$/);
      assert.equal(crypto.createHash('sha256').update(Number(r.crash).toFixed(2) + ':' + r.salt).digest('hex'), r.hash);
    }
  } finally { srv.close(); }
});
