import test from 'node:test';
import assert from 'node:assert/strict';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { govdeYap, haftalik, jwt, kendi, mesajlar, ozelMesajlar, sonGun } from './bildir.mjs';
const T = new Date('2026-12-31T09:00:00+03:00').getTime();
const ilan = (id, o = {}) => ({ id, kurum: 'Kurum ' + id, unvan: 'Memur', kadro: 1200, seviye: ['Lisans'], bas: '2027-01-04T08:00:00+03:00', son: '2027-01-08T17:00:00+03:00', ...o });
const L = (...ilanlar) => ({ ilanlar });
test('değişiklik yoksa bildirim yok', () => assert.deepEqual(mesajlar(L(ilan('a')), L(ilan('a', { kadro: 5 })), T), []));
test('süresi dolmuş yeni ilan bildirilmez', () => assert.deepEqual(mesajlar(L(), L(ilan('a', { son: '2026-12-30T17:00:00+03:00' })), T), []));
test('tek ilan', () => {
  const m = mesajlar(L(), L(ilan('a')), T);
  assert.deepEqual(m.map((x) => x.konu), ['ilan-hepsi', 'ilan-lisans']);
  assert.equal(m[0].govde, '1.200 kadro, Memur. Başvuru 4 Ocak - 8 Ocak.');
  assert.deepEqual(JSON.parse(govdeYap(m[0]).message.data.body), { id: 'a' });
});
test('çok ilan tek bildirimde', () => {
  const m = mesajlar(L(), L(ilan('a'), ilan('b'), ilan('c'), ilan('d', { seviye: ['Lise'] })), T);
  assert.equal(m[0].baslik, '4 yeni ilan var'); assert.match(m[0].govde, /ve 1 ilan daha$/); assert.equal(m[0].id, undefined); assert.deepEqual(JSON.parse(govdeYap(m[0]).message.data.body), { sayfa: 'yeni' });
  assert.equal(m.find((x) => x.konu === 'ilan-lise').id, 'd');
});
test('olağan dışı sayı durdurulur', () => assert.throws(() => mesajlar(L(), L(...Array.from({ length: 21 }, (_, k) => ilan('x' + k))), T)));
test('yarın son gün', () => {
  const y = { bas: '2026-12-20T08:00:00+03:00', son: '2027-01-01T23:59:00+03:00' };
  assert.deepEqual(sonGun(L(ilan('a')), T), []);
  const m = sonGun(L(ilan('a', y), ilan('b', { ...y, seviye: ['Lise'] }), ilan('c', { son: '2026-12-31T23:59:00+03:00' })), T);
  assert.equal(m[0].baslik, 'Yarın son gün: 2 ilan, 2.400 kadro');
  assert.equal(m.find((x) => x.konu === 'ilan-lise').id, 'b');
});
test('elle yazılan bildirim', () => {
  assert.equal(kendi('herkes', ' KPSS ', 'Başvurular  başladı').length, 5);
  assert.deepEqual(kendi('lise', 'A', 'B "tırnak" $(x)'), [{ konu: 'ilan-lise', baslik: 'A', govde: 'B "tırnak" $(x)' }]);
  for (const x of [['herkes', '', 'b'], ['herkes', 'a', ' '], ['herkes', 'a'.repeat(61), 'b'], ['baska', 'a', 'b']]) assert.throws(() => kendi(...x));
});
test('tüm veri alanları metin', () => { for (const v of Object.values(govdeYap({ konu: 'k', baslik: 'b', govde: 'g' }).message.data)) assert.equal(typeof v, 'string'); });
test('imza', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const [h, p, s] = jwt({ client_email: 'x', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }).split('.');
  assert.ok(createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, s, 'base64url'));
});
test('beklenen, değişen ve sonuç', () => {
  const b = (o) => ({ beklenen: [{ id: 'pomem', kisa: 'Polis', ...o }] }), a = ilan('a'), O = (e, y) => ozelMesajlar(e, y, T);
  assert.deepEqual(O({ ...L(a), ...b() }, { ...L(a, ilan('p', { kurum: 'Polis Akademisi' })), ...b({ ilan: 'p' }) }), [{ konu: 'beklenen-pomem', baslik: 'Polis ilanı çıktı', govde: 'Polis Akademisi, 1.200 kadro. Başvuru 4 Ocak - 8 Ocak.', id: 'p' }]);
  assert.deepEqual(O({ ...L(a), ...b({ ilan: 'a' }) }, { ...L(a), ...b({ ilan: 'a' }) }), []); assert.deepEqual(O(L(a), { ...L(a), ...b() }), []);
  const d = O(L(a), L(ilan('a', { son: '2027-01-15T17:00:00+03:00', kadro: 1300, kaynak: 'x', grup: [] })));
  assert.deepEqual(d, [{ konu: 'takip-a', baslik: 'İlan değişti: Kurum a', govde: 'Son gün uzadı: 15 Ocak, 17.00. Alınacak kişi 1.200 iken 1.300 oldu', id: 'a' }]);
  assert.equal(O(L(a), L(ilan('a', { iptal: true })))[0].baslik, 'İlan iptal edildi: Kurum a');
  assert.deepEqual(O(L(a), { ...L(a), sonuclar: [{ id: 'eski', kurum: 'TCDD' }] }).map((x) => [x.konu, x.baslik]), [['takip-eski', 'Sonuç açıklandı: TCDD']]);
  const cok = Array.from({ length: 11 }, (_, k) => 'c' + k); assert.deepEqual(O(L(...cok.map((x) => ilan(x))), L(...cok.map((x) => ilan(x, { kadro: 1 })))), []);
});
test('haftalık özet', () => {
  const h = haftalik(L(ilan('a', { eklenme: '2026-12-25' }), ilan('b', { eklenme: '2026-12-31', kadro: 5000 }), ilan('c', { eklenme: '2026-12-24' })), T);
  assert.deepEqual(h[0], { konu: 'ilan-hepsi', sayfa: 'yeni', baslik: 'Bu hafta 2 yeni ilan, 6.200 kadro', govde: 'En büyüğü Kurum b, 5.000 kişi. Sana uyanlara bak.' }); assert.equal(h.some((x) => x.konu === 'ilan-lise'), false);
});
