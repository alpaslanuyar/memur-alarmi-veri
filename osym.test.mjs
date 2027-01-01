import test from 'node:test';
import assert from 'node:assert/strict';
import { karsilastir, mesajlar, oku } from './osym.mjs';
const T = new Date('2026-12-28T15:00:00+03:00').getTime();
const ana = (tarih, slug, ad) => `<li class="announcement-item"><span class="announcement-date">\n ${tarih}\n </span>\n<a href="/${slug}"\n title="${ad}">\n ${ad}\n </a></li>`;
const yil = (tarih, uzun, slug, ad) => `<a class="duyuru-list-item" href="/${slug}" data-search-text="${ad} ${tarih} ${uzun}" title="${ad}"><div><span>${uzun.split(' ')[0]}</span><span>${uzun.split(' ').slice(1).join(' ')}</span></div><div><span>${ad}</span><svg><path d="M9"/></svg></div></a>`;
const KPSS = 'KPSS-2026/2: Baz&#x131; Kamu Kurum ve Kurulu&#x15F;lar&#x131;n&#x131;n Kadro ve Pozisyonlar&#x131;na Yerle&#x15F;tirme Sonu&#xE7;lar&#x131; A&#xE7;&#x131;kland&#x131;';
test('ana sayfa ve yıl sayfası aynı okunur', () => {
  const b = { id: 'kpss-20262-aciklandi', ad: 'KPSS-2026/2', ek: 'Bazı Kamu Kurum ve Kuruluşlarının Kadro ve Pozisyonlarına Yerleştirme', tur: 'yerlestirme', tarih: '2026-12-28', url: 'https://www.osym.gov.tr/kpss-20262-aciklandi' };
  assert.deepEqual(oku(ana('28.12.2026', 'kpss-20262-aciklandi', KPSS)), [b]);
  assert.deepEqual(oku(yil('28.12.2026', '28 Aral&#x131;k 2026', 'kpss-20262-aciklandi', KPSS)), [b]);
});
test('sonuç olmayan ve ilgisiz sınavlar alınmaz', () => {
  const ad = (x) => oku(ana('25.12.2026', 'a', x)).map((y) => [y.ad, y.tur]);
  assert.deepEqual(ad('2026-İcra Sınavı Sınav Sonuçları Açıklandı'), [['2026-İcra Sınavı', 'sinav']]);
  assert.deepEqual(ad('2026-KPSS Lisans Sınavı (Genel Yetenek-Genel Kültür ve Alan Bilgisi): Sınav Sonuçları Açıklandı'), [['2026-KPSS Lisans Sınavı', 'sinav']]);
  for (const x of ['2026-GUY/2: Sınav Sonuçları Açıklandı', '2026-YDS/2: Sınav Sonuçları Açıklandı', '2026-KPSS Ortaöğretim Sınavı: Sınav Sonuçları Açıklandı']) assert.equal(ad(x).length, 1, x);
  for (const x of ['2026-İcra Sınavı Cevap Kâğıtları ve Aday Cevapları Erişime Açıldı', '2026-EUS: Yerleştirme Sonuçları Açıklandı', '2026-DUS 2. Dönem: Yerleştirme Sonuçları Açıklandı', 'e-YDS 2026/12 (İngilizce): Sınav Sonuçları Açıklandı', '2026-YÖK-YKDS: Sınav Sonuçları Açıklandı', '2026-ALES/3: Sınav Sonuçları Açıklandı', '2026-YKS Sonuçları Açıklandı', '2026-EUS ve 2026-STS Eczacılık: Sınav Sonuçları Açıklandı', 'Sınav Sonuçları 19 Kasım&#39;da Açıklanacak']) assert.equal(ad(x).length, 0, x);
  assert.deepEqual(oku('<html>bakım</html>'), []);
});
test('ilk çalışma sessizdir, sonra yalnız taze sonuç bildirilir', () => {
  const S = (id, tarih) => ({ id, ad: id, tur: 'sinav', tarih, url: 'https://www.osym.gov.tr/' + id });
  const ilk = karsilastir([], [S('a', '2026-12-28')], T); assert.deepEqual([ilk.bildir.length, ilk.degisti], [0, true]);
  const s = karsilastir(ilk.sonuclar, [S('b', '2026-12-28'), S('eski', '2026-10-30'), S('a', '2026-12-28')], T); assert.deepEqual(s.bildir.map((x) => x.id), ['b']); assert.equal(s.sonuclar.length, 3);
  const ayni = karsilastir(s.sonuclar, [S('b', '2026-12-28')], T); assert.deepEqual([ayni.bildir.length, ayni.degisti], [0, false]);
  assert.equal(karsilastir(s.sonuclar, [1, 2, 3, 4, 5].map((x) => S('c' + x, '2026-12-28')), T).bildir.length, 0);
  assert.equal(karsilastir(Array.from({ length: 12 }, (_, x) => S('d' + x, '2026-12-20')), [S('cok-eski', '2026-01-07')], T).degisti, false);
});
test('bildirim yazısı', () => {
  const [a, b] = mesajlar([{ ad: 'KPSS-2026/2', ek: 'Bazı Kurumların Kadrolarına Yerleştirme', tur: 'yerlestirme' }, { ad: '2026-KPSS Lisans Sınavı', tur: 'sinav' }]);
  assert.deepEqual([a.konu, a.sayfa, a.baslik, a.govde], ['osym-sonuc', 'takvim', 'Tercih sonucu açıklandı: KPSS-2026/2', 'Bazı Kurumların Kadrolarına Yerleştirme. Sonucuna bakmak için dokun.']);
  assert.deepEqual([b.baslik, b.govde], ['Sonuç açıklandı: 2026-KPSS Lisans Sınavı', 'Sonucuna bakmak için dokun.']);
});
