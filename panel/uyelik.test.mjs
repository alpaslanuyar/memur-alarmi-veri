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
