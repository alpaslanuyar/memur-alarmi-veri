import test from 'node:test';
import assert from 'node:assert/strict';
import { UyeDefteri, ibanDogru } from './uyelik.mjs';
const depo = () => { const m = new Map(); return { get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { m.set(k, structuredClone(v)); }, delete: async (k) => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix))) }; };
const IBAN = 'TR33 0006 1005 1978 6457 8413 26', A = { acik: true, hediye: 1, paketler: [{ hak: 3, fiyat: '99,90' }, { hak: 1, fiyat: '49,99' }], alici: 'Örnek Kişi', iban: IBAN, banka: '' };
const kur = async () => { const u = new UyeDefteri(depo()); await u.ayarYaz(A); await u.giris({ id: '1', ad: 'Ayşe Örnek', eposta: 'a@example.com' }, 1); return u; };
const X = { ilan: 'i', kadro: 'b:1', ad: 'Röntgen', puan: 85.2 };
test('IBAN denetimi', () => { assert.ok(ibanDogru(IBAN)); assert.ok(!ibanDogru(IBAN.replace('26', '27'))); assert.ok(!ibanDogru('TR00')); });
test('ilk üyelikte bir ücretsiz hak; aynı liste ikinci kez hak düşürmez', async () => {
  const u = await kur(); assert.equal((await u.ben('1')).ben.hak, 1);
  assert.equal((await u.kullan('1', X, 2)).ben.hak, 0); assert.equal((await u.kullan('1', X, 3)).ben.liste.length, 1);
  assert.match((await u.kullan('1', { ...X, puan: 90 }, 4)).hata, /kalmadı/); await u.giris({ id: '1', ad: 'Ayşe', eposta: 'a@example.com' }, 5); assert.equal((await u.ben('1')).ben.hak, 0);
});
test('hesabını silip yeniden açana ücretsiz hak verilmez', async () => { const u = await kur(); await u.sil('1'); assert.equal((await u.ben('1')).ben, null); assert.equal((await u.giris({ id: '1', ad: 'A', eposta: '' }, 9)).ben.hak, 0); });
test('havale: onay bir kez hak verir, gelmeyen vermez', async () => {
  const u = await kur(); assert.ok((await u.odemeAc('1', { hak: 2 }, 2)).hata); const ilk = (await u.odemeAc('1', { hak: 1 }, 2)).odeme[0]; assert.equal(ilk.tutar, 49.99); const k = (await u.odemeAc('1', { hak: 3 }, 3)).odeme; assert.equal(k.length, 1); assert.equal(k[0].kod, ilk.kod); assert.equal(k[0].tutar, 99.9);
  assert.equal((await u.panel()).odemeler.length, 0); assert.ok((await u.gonderdim('1', { gonderen: 'Ay' }, 4)).hata);
  await u.gonderdim('1', { gonderen: 'Ayşe Örnek' }, 4); assert.ok((await u.sil('1')).hata);
  assert.equal(k[0].paket, 3); assert.ok((await u.onay({ kod: k[0].kod, geldi: true, sayi: 0 }, 'admin', 5)).hata); await u.onay({ kod: k[0].kod, geldi: true, sayi: 5 }, 'admin', 5); assert.ok((await u.onay({ kod: k[0].kod, geldi: true, sayi: 5 }, 'admin', 5)).hata); assert.equal((await u.ben('1')).ben.hak, 6);
  await u.odemeAc('1', { hak: 1 }, 6); const y = (await u.gonderdim('1', { gonderen: 'Ayşe Örnek' }, 7)).odeme.find((o) => o.durum === 'bekliyor'); await u.onay({ kod: y.kod, geldi: false }, 'admin', 8); assert.equal((await u.ben('1')).ben.hak, 6);
});
test('giriş yapmayana havale bilgisi verilmez', async () => { const u = await kur(); assert.equal((await u.ben(null)).ayar.iban, undefined); });
test('panelden elle hak ve ayar denetimi', async () => { const u = await kur(); assert.equal((await u.hak({ id: '1', sayi: 7 })).hak, 7); assert.equal((await u.hak({ id: '1', sayi: 0 })).hak, 0); assert.ok((await u.hak({ id: '1', sayi: -1 })).hata); assert.ok((await u.ayarYaz({ ...A, iban: '' })).hata); assert.ok((await u.ayarYaz({ ...A, paketler: [{ hak: 1, fiyat: 'x' }] })).hata); assert.ok((await u.ayarYaz({ ...A, paketler: [{ hak: 1, fiyat: 5 }, { hak: 1, fiyat: 9 }] })).hata); });
import { uye } from './uye.mjs';
import { panel } from './panel.mjs';
import { Defter } from './uyeler.mjs';
const ENV = { GOOGLE_KIMLIK: 'kimlik', GOOGLE_GIZLI: 'gizli' }, K = 'https://site.test', T = 1.8e12;
const sunucu = async (env = ENV) => {
  const d = new UyeDefteri(depo()); await d.ayarYaz(A); const site = (ne, ...x) => d[ne](...x), istek = (yol, g, cookie = '', ek = {}) => new Request(K + yol, g ? { method: 'POST', body: JSON.stringify(g), headers: { origin: K, 'content-type': 'application/json', cookie, ...ek } } : { headers: { cookie } });
  const bas = async () => { const r = await uye(istek('/uye/giris?don=/oneri'), env, site, T), u = new URL(r.headers.get('location')); return { u, c: r.headers.get('set-cookie').split(';')[0] }; };
  const don = async (u, c, ek = {}, state = u.searchParams.get('state')) => uye(istek(`/uye/donus?code=x&state=${state}`, null, c), env, site, T, async () => Response.json({ id_token: 'a.' + Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'kimlik', exp: T / 1000 + 60, nonce: u.searchParams.get('nonce'), sub: '123456789', name: 'Ayşe Örnek', email: 'a@example.com', ...ek })).toString('base64url') + '.c' }));
  return { d, site, istek, bas, don, api: async (yol, g, c, ek, t = T) => { const r = await uye(istek('/uye/api/' + yol, g, c, ek), env, site, t); return [r.status, await r.json(), r.headers.get('set-cookie')]; } };
};
test('Google ile giriş: geri dönüş, oturum ve üyenin işleri', async () => {
  const s = await sunucu(), { u, c } = await s.bas(); assert.equal(u.host, 'accounts.google.com'); assert.equal(u.searchParams.get('redirect_uri'), K + '/uye/donus'); assert.ok(!u.href.includes('gizli'));
  const r = await s.don(u, c); assert.equal(r.headers.get('location'), '/oneri'); const o = r.headers.getSetCookie().find((x) => x.startsWith('__Host-uye=')); assert.match(o, /HttpOnly; Secure; SameSite=Lax/); const ck = o.split(';')[0];
  assert.equal((await s.api('ben', {}, ck))[1].ben.ad, 'Ayşe Örnek'); assert.equal((await s.api('kullan', X, ck))[1].ben.hak, 0); assert.equal((await s.api('kullan', { ...X, puan: 70 }, ck))[0], 422);
  assert.equal((await s.api('ben', {}, ck.replace('123456789', '123456780')))[1].ben, null); assert.equal((await s.api('ben', {}, ck, {}, T + 31 * 864e5))[1].ben, null);
  assert.equal((await s.api('kullan', X, ck, { origin: 'https://kotu.test' }))[0], 403); assert.equal((await s.api('kullan', X, ''))[0], 401); assert.equal((await s.api('onay', { kod: 'x' }, ck))[0], 422);
  assert.match((await s.api('sil', {}, ck))[2], /Max-Age=0/);
});
test('sahte ya da başkasına ait Google cevabı oturum açmaz', async () => {
  const s = await sunucu(), { u, c } = await s.bas();
  for (const r of [await s.don(u, c, { aud: 'baska' }), await s.don(u, c, { nonce: 'x' }), await s.don(u, c, { exp: 1 }), await s.don(u, c, { iss: 'https://kotu.test' }), await s.don(u, c, {}, 'x'), await s.don(u, '')]) { assert.equal(r.headers.get('location'), '/giris?hata=1'); assert.ok(!r.headers.getSetCookie().some((x) => x.startsWith('__Host-uye='))); }
  assert.equal((await s.d.panel()).uyeler.length, 0); assert.match((await uye(s.istek('/uye/giris?don=https://kotu.test'), ENV, s.site, T)).headers.get('set-cookie'), /\.0;/);
});
test('Google anahtarı yokken üyelik kapalıdır', async () => { const s = await sunucu({}); assert.equal((await s.api('ben', {}))[0], 503); assert.equal((await uye(s.istek('/uye/giris'), {}, s.site, T)).headers.get('location'), '/giris'); });
test('panel: üyelik işlerini yalnızca yönetici yapar', async () => {
  const S = 'dogru-sifre-Uzun-2027', p = new Defter(depo()), d = new UyeDefteri(depo()), site = (ne, ...x) => d[ne](...x), iste = (yol, o = {}, env = {}) => panel(new Request(K + yol, { ...o, headers: { ...(o.method ? { origin: K } : {}), ...o.headers } }), { PANEL_SIFRE: S, ...env }, { sayfa: '', giris: '' }, p, T, site);
  const gir = async (ad, sifre) => (await iste('/panel/giris', { method: 'POST', body: new URLSearchParams({ ad, sifre }) })).headers.get('set-cookie').split(';')[0], api = async (cookie, yol, g, env) => { const r = await iste('/panel/api/' + yol, g ? { method: 'POST', body: JSON.stringify(g), headers: { cookie, 'content-type': 'application/json' } } : { headers: { cookie } }, env); return [r.status, await r.json()]; };
  const e = await p.ekle({ ad: 'ayse', rol: 'editor' }, T), ed = await gir('ayse', e.sifre), y = await gir('admin', S); await d.giris({ id: '1', ad: 'Ayşe', eposta: '' }, T);
  assert.equal((await api(ed, 'uyelik'))[0], 404); assert.equal((await api(ed, 'uye-hak', { id: '1', sayi: 9 }))[0], 403); assert.equal((await api(y, 'uyelik'))[1].google, false);
  assert.equal((await api(y, 'uyelik-ayar', A))[0], 200); assert.equal((await api(y, 'uye-hak', { id: '1', sayi: 9 }))[0], 200); assert.equal((await d.ben('1')).ben.hak, 9); assert.match((await api(y, 'uyelik-ac', { ac: true }))[1].hata, /Google/);
  assert.match((await p.liste()).kayit[0].is, /kalan hakkı 9/);
});
