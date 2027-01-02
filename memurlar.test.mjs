import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alimMi, ayir, ayniKurum, bizdeVar, karsilastir, mesajlar, oku } from './memurlar.mjs';

const SIMDI = Date.parse('2027-01-02T12:00:00Z');
const kart = (id, b, t = '2027-01-01T01:07:00+0300') => `<article class="card"> <time class="badge" datetime="${t}">x</time> <div> <h3><a href="/ilan/${id}/bir-ilan.html" title="x">${b}</a></h3> <p>Son ba&#x15F;vuru</p></div></article>`;
const biz = (kurum, kadro, o = {}) => ({ id: 'x', kurum, kadro, bas: '2027-02-15T00:00:00+03:00', eklenme: '2026-12-20', ...o });

test('sayfadaki ilanlar okunur, yabancı linkler alınmaz', () => {
  const l = oku(kart(87578, 'Akda&#x11F;madeni Belediyesi 2 Memur ve &#x130;tfaiye Eri Al&#x131;m &#x130;lan&#x131;') + kart(87578, 'yine') + kart(5, 'kısa no').replace('/ilan/5/', 'https://kotu.com/ilan/55555/'));
  assert.deepEqual(l, [{ id: '87578', baslik: 'Akdağmadeni Belediyesi 2 Memur ve İtfaiye Eri Alım İlanı', url: 'https://www.memurlar.net/ilan/87578/bir-ilan.html', eklenme: '2026-12-31T22:07:00.000Z' }]);
});
test('başlıktan kurum, kadro ve kişi çıkar', () => {
  for (const [b, ...x] of [
    ['Akdağmadeni Belediyesi 2 Memur ve İtfaiye Eri Alım İlanı', 'Akdağmadeni Belediyesi', '2 Memur ve İtfaiye Eri', 2],
    ['Karaman Ermenek Belediyesi 1 mimar ve 1 mühendis alacak', 'Karaman Ermenek Belediyesi', '1 mimar ve 1 mühendis', 2],
    ['Manisa Turgutlu Belediyesi mühendis alacak', 'Manisa Turgutlu Belediyesi', 'Mühendis', 0],
    ['Emniyet 38 kadrolu personel alacak: Avukat, psikolog, teknisyen', 'Emniyet Genel Müdürlüğü', '38 kadrolu personel: Avukat, psikolog, teknisyen', 38],
    ['Adalet Bakanlığı 1.000 Hâkim ve Savcı Yardımcısı Alım İlanı', 'Adalet Bakanlığı', '1.000 Hâkim ve Savcı Yardımcısı', 1000],
    ['TCDD Taşımacılık AŞ 171 Makinist İşçi Alım İlanı', 'TCDD Taşımacılık', '171 Makinist İşçi', 171],
    ['Milli Saraylar İdaresi Başkanlığı 10 Uzman Yardımcısı Alacak', 'Milli Saraylar İdaresi Başkanlığı', '10 Uzman Yardımcısı', 10],
    ['Örnek Belediyesi 2027 yılı zabıta memuru alım ilanı', 'Örnek Belediyesi', '2027 yılı zabıta memuru', 0],
  ]) assert.deepEqual(Object.values(ayir(b)), x, b);
});
test('akademik, kurs ve öğrenci duyurusu alınmaz, polis adayı alınır', () => {
  for (const b of ['Anadolu Üniversitesi Öğretim Üyesi Alım İlanı', 'Boğaziçi Üniversitesi Öğretim Elemanı Alım İlanı', 'X Üniversitesi yatay geçiş ilanı', 'X Lisesi öğrenci alacak', 'KPSS sonuçları']) assert.ok(!alimMi(b), b);
  for (const b of ['Emniyet POMEM 10.000 öğrenci alacak', 'X Üniversitesi 5 Sözleşmeli Personel Alım İlanı', 'Öğretmen alımı']) assert.ok(alimMi(b), b);
});
test('bizdeki ilan tanınır', () => {
  assert.ok(ayniKurum('Rize Pazar Belediyesi', 'Pazar (Rize) Belediyesi')); assert.ok(!ayniKurum('Erzurum Pazaryolu Belediyesi', 'Pazar (Rize) Belediyesi'));
  const d = { kurum: 'Karaman Ermenek Belediyesi', kisi: 2, eklenme: '2026-12-31T13:21:00Z' };
  assert.ok(bizdeVar(d, [biz('Ermenek Belediyesi', 2)])); assert.ok(!bizdeVar(d, [biz('Ermenek Belediyesi', 7)])); assert.ok(bizdeVar(d, [biz('Ermenek Belediyesi', 7, { eklenme: '2027-01-01' })]));
  assert.ok(bizdeVar({ ...d, kurum: 'Emniyet Genel Müdürlüğü', kisi: 38 }, [20, 5, 5, 8].map((n) => biz('Emniyet Genel Müdürlüğü', n))));
  assert.ok(!bizdeVar(d, [])); assert.ok(bizdeVar(d, [], [{ goster: true, kurum: 'Ermenek Belediyesi', goruldu: '2027-01-01T00:00:00Z' }]));
});
test('ilk çalışma bildirmez, sonra gelen bir kez bildirilir, listeye girince kalkar', () => {
  const a = oku(kart(10001, 'Örnek Belediyesi 3 memur alacak')), b = oku(kart(10002, 'Deneme Belediyesi 4 zabıta alacak') + kart(10003, 'X SYDV geçici 1 işçi alacak'));
  const s1 = karsilastir({ ilanlar: [] }, a, [], [], SIMDI); assert.equal(s1.bildir.length, 0); assert.ok(s1.ilanlar[0].goster);
  const s2 = karsilastir(s1, [...b, ...a], [], [], SIMDI); assert.deepEqual(s2.bildir.map((x) => x.id), ['10002']); assert.ok(s2.ilanlar.find((x) => x.id === '10003').isci);
  const s3 = karsilastir(s2, [...b, ...a], [], [], SIMDI); assert.equal(s3.bildir.length, 0); assert.ok(!s3.degisti);
  const s4 = karsilastir(s3, [...b, ...a], [biz('Deneme Belediyesi', 4)], [], SIMDI); assert.ok(s4.degisti); assert.ok(!s4.ilanlar.find((x) => x.id === '10002').goster);
  assert.ok(karsilastir(s3, [], [], [], SIMDI + 9 * 864e5).ilanlar.every((x) => !x.goster));
  assert.match(mesajlar(s2.bildir)[0].baslik, /^Yeni duyuruldu: Deneme Belediyesi$/);
});
test('kayıt dosyası geçerli', () => { const v = JSON.parse(readFileSync(new URL('memurlar.json', import.meta.url))); for (const x of v.ilanlar) assert.match(x.url, /^https:\/\/www\.memurlar\.net\/ilan\/\d+\/[a-z0-9-]+\.html$/); });
