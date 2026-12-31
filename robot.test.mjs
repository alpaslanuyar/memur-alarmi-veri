import test from 'node:test';
import assert from 'node:assert/strict';
import { alimMi, duyuruMesajlari, karsilastir, kurumAdi, oku, okunur } from './robot.mjs';
const T = new Date('2026-12-31T11:00:00+03:00').getTime();
const id = (n) => `${String(n).padStart(8, '0')}-1111-2222-3333-444444444444`;
const oge = (n, baslik, tur, bas, link = `https://kariyerkapisi.gov.tr/IlanDetay?i=${id(n)}`) => `<item><guid isPermaLink="true">${link}</guid><link>${link}</link><category>${tur}</category><title>${baslik}</title><pubDate>${bas}</pubDate></item>`;
const D = (n, o = {}) => ({ id: id(n), kurum: 'İnönü Üniversitesi', ad: 'Sözleşmeli Personel Alımı', tur: 'Sözleşmeli Personel İlanları', bas: '2027-01-03T21:01:00.000Z', ...o });
test('akış okunur, başka siteye giden link alınmaz', () => {
  const l = oku(`<rss><channel>${oge(1, 'İNÖNÜ ÜNİVERSİTESİ REKTÖRLÜĞÜ - 5 Sözleşmeli Personel &amp; Büro', 'Sözleşmeli Personel İlanları', 'Mon, 04 Jan 2027 00:01:00 +0300')}${oge(2, 'X - Y', 'B', 'Mon, 04 Jan 2027 00:01:00 +0300', 'https://kotu.example/IlanDetay?i=' + id(2))}${oge(1, 'tekrar - a', 'B', 'Mon, 04 Jan 2027 00:01:00 +0300')}${oge(3, 'X - Y', 'B', 'bozuk')}</channel></rss>`);
  assert.deepEqual(l, [D(1, { ad: '5 Sözleşmeli Personel & Büro' })]);
  assert.deepEqual(oku('<html>bakım</html>'), []);
});
test('kurum adı', () => {
  assert.equal(okunur('TÜRK PATENT VE MARKA KURUMU'), 'Türk Patent ve Marka Kurumu');
  assert.equal(okunur('TCDD Taşımacılık'), 'TCDD Taşımacılık'); assert.equal(okunur('IĞDIR ÜNİVERSİTESİ (TCDD)'), 'Iğdır Üniversitesi (TCDD)');
  assert.equal(kurumAdi('TÜRKİYE CUMHURİYETİ DEVLET DEMİRYOLLARI TAŞIMACILIK ANONİM ŞİRKETİ GENEL MÜDÜRLÜĞÜ'), 'TCDD Taşımacılık'); assert.equal(okunur('BAKANLIĞI-HAZİNE (657 S.K. 4/B)'), 'Bakanlığı-Hazine (657 S.K. 4/B)');
});
test('alım olmayanlar', () => {
  assert.ok(alimMi(D(1))); assert.ok(alimMi(D(1, { ad: 'Stajyer HTK Alım İlanı' })));
  for (const o of [{ tur: 'Yurt Dışı Eğitim İlanları' }, { tur: 'Belge Başvurusu İlanları' }, { ad: 'İcra Müdür Sınav Sonuçları' }, { ad: '8 Öğretim Üyesi Alımı' }]) assert.ok(!alimMi(D(1, o)));
});
test('ilk çalışmada kaydeder, bildirmez; sonra yalnız yeniyi bildirir', () => {
  const s = karsilastir({ duyurular: [] }, [D(1)], [], T); assert.equal(s.bildir.length, 0); assert.equal(s.duyurular.length, 1);
  const y = karsilastir(s, [D(1), D(2, { kurum: 'Danıştay Başkanlığı' })], [], T); assert.deepEqual(y.bildir.map((d) => d.id), [id(2)]);
  const z = karsilastir(y, [D(1), D(2)], [], T); assert.equal(z.degisti, false); assert.equal(z.bildir.length, 0);
});
test('listede zaten olan ilan tekrar bildirilmez, aynı günkü ikinci ilan bildirilir', () => {
  const e = { duyurular: [{ ...D(9, { kurum: 'Başka' }), goruldu: '2026-12-31T00:00:00Z' }] }, l = [{ kurum: 'İnönü Üniversitesi', bas: '2027-01-04T09:00:00+03:00' }];
  assert.equal(karsilastir(e, [D(1)], l, T).bildir.length, 0); assert.equal(karsilastir(e, [D(1), D(2)], l, T).bildir.length, 2);
});
test('ayrıntısı listeye girmeyen duyuru uygulamada görünür, girince kalkar', () => {
  const e = { duyurular: [{ ...D(1), goruldu: '2026-12-30T00:00:00Z' }, { ...D(3, { tur: 'Yurt Dışı Eğitim İlanları', kurum: 'SPK' }), goruldu: '2026-12-30T00:00:00Z' }] }, akis = [D(1), D(2), D(3, { tur: 'Yurt Dışı Eğitim İlanları', kurum: 'SPK' })], g = (s) => s.duyurular.filter((d) => d.goster).map((d) => d.id);
  const s = karsilastir(e, akis, [], T); assert.deepEqual(g(s), [id(1), id(2)]);
  const l = [{ kurum: 'İnönü Üniversitesi', bas: '2027-01-05T09:00:00+03:00' }], y = karsilastir(s, akis, l, T); assert.deepEqual(g(y), [id(2)]); assert.equal(y.degisti, true); assert.equal(y.bildir.length, 0);
  assert.equal(karsilastir(y, akis, l, T).degisti, false); assert.deepEqual(g(karsilastir(y, akis, [...l, l[0]], T)), []);
});
test('olağan dışı sayı bildirilmez, eski kayıt düşer', () => {
  const e = { duyurular: [{ ...D(99), goruldu: '2026-10-01T00:00:00Z' }] }, s = karsilastir(e, Array.from({ length: 16 }, (_, k) => D(k)), [], T);
  assert.ok(s.cok); assert.equal(s.bildir.length, 0); assert.equal(s.duyurular.length, 16);
});
test('mesajlar', () => {
  assert.deepEqual(duyuruMesajlari([D(1)], T), [{ konu: 'ilan-hepsi', sayfa: 'yeni', baslik: 'Yeni duyuruldu: İnönü Üniversitesi', govde: 'Sözleşmeli Personel Alımı. Başvuru 4 Ocak günü başlıyor.' }]);
  const m = duyuruMesajlari([D(1), D(2, { kurum: 'B' }), D(3, { kurum: 'C' }), D(5, { kurum: 'Ç' }), D(4, { tur: 'A Grubu Memur (Kariyer Meslek)', bas: '2026-12-30T06:00:00Z' })], T);
  assert.equal(m[0].baslik, '5 yeni alım duyuruldu'); assert.match(m[0].govde, /ve 1 kurum daha$/);
  assert.deepEqual([m[1].konu, m[1].govde], ['ilan-lisans', 'Sözleşmeli Personel Alımı. Başvuru başladı.']); assert.deepEqual(duyuruMesajlari([], T), []);
});

test('bağlı kuruluşun ya da belediyenin ilanı listedeyse duyurusu ayrıca gösterilmez', () => {
  const d = (n, kurum, ad, bas) => ({ id: `00000000-0000-4000-8000-00000000000${n}`, kurum, ad, tur: 'Sözleşmeli Personel İlanları', bas });
  const akis = [d(1, 'Kültür ve Turizm Bakanlığı', 'Kapadokya Alan Başkanlığı 15 Sürekli İşçi Personel Alım İlanı', '2026-12-27T21:00:00Z'), d(2, 'Tekirdağ Büyükşehir Belediye Başkanlığı', 'Memur Alım İlanı', '2027-02-01T05:00:00Z'), d(3, 'Danıştay Başkanlığı', 'Personel Alımı', '2027-01-03T21:01:00Z')];
  const ilanlar = [{ kurum: 'Kapadokya Alan Başkanlığı', bas: '2026-12-28T00:00:00+03:00' }, { kurum: 'Tekirdağ Büyükşehir Belediyesi', bas: '2027-02-01T00:00:00+03:00' }];
  const s = karsilastir({ duyurular: [] }, akis, ilanlar, Date.parse('2026-12-31T12:00:00Z'));
  assert.deepEqual(s.duyurular.filter((x) => x.goster).map((x) => x.kurum), ['Danıştay Başkanlığı']);
});
