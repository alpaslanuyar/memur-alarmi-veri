import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { ana, ilan, yap } from './yap.mjs';
import { anaSayfa, BOS, suz } from './dosya/ortak.js';

const simdi = Date.parse('2027-01-01T10:00:00+03:00');
const ornek = { id: 'ornek-1', kurum: 'Örnek <b>Kurum</b>', unvan: 'Zabıta "Memuru"', kadro: 5, statu: 'Memur', seviye: ['Önlisans'], kpss: 'P93', min: 60, bas: '2027-01-02T00:00:00+03:00', son: '2027-01-04T17:00:00+03:00', dagilim: [['Zabıta', 3], ['İtfaiye', 2]], sart: ['<script>x</script>'], adim: ['a', 'b', 'c'], basvuru: 'https://www.turkiye.gov.tr', kaynak: 'javascript:alert(1)', iller: ['Ankara'] };
const bos = { ilanlar: [ornek], beklenen: [] }, takvim = { sinavlar: [] };

test('gerçek listelerden bütün sayfalar kurulur', () => {
  const h = mkdtempSync(tmpdir() + '/site-'), n = yap(h);
  const l = JSON.parse(readFileSync(new URL('../ilanlar.json', import.meta.url))).ilanlar;
  assert.ok(n >= l.length);
  for (const f of ['index.html', 'tercih.html', '404.html', 'robots.txt', 's/stil.css', 's/tercih.json', ...l.map((i) => `ilan/${i.id}.html`)]) assert.ok(existsSync(`${h}/${f}`), f);
  for (const f of ['index.html', ...l.map((i) => `ilan/${i.id}.html`)]) assert.doesNotMatch(readFileSync(`${h}/${f}`, 'utf8'), /undefined|NaN|Invalid Date|\[object/, f);
});
test('ilandaki yazı HTML olarak çalışmaz, https olmayan link açılmaz', () => {
  const s = ilan(ornek, [ornek], simdi);
  assert.doesNotMatch(s, /<script>x|<b>Kurum|javascript:/);
  assert.match(s, /3 gün kaldı/);
  assert.doesNotMatch(ana(bos, takvim, simdi), /<b>Kurum/);
});
test('süresi dolan ve iptal edilen ilan listeden çıkar, sayfası uyarır', () => {
  const gec = Date.parse('2027-01-04T17:00:01+03:00');
  assert.equal(suz([ornek], BOS, gec).length, 0);
  assert.equal(suz([{ ...ornek, iptal: true }], BOS, simdi).length, 0);
  assert.match(ilan(ornek, [ornek], gec), /<p class="doldu" data-bitis="[^"]+">/);
  assert.match(ilan(ornek, [ornek], simdi), /<p class="doldu" data-bitis="[^"]+" hidden>/);
  assert.match(ilan({ ...ornek, iptal: true }, [], simdi), /iptal edildi/);
});
test('süzme: arama, il, öğrenim ve gün', () => {
  const say = (d) => suz([ornek], { ...BOS, ...d }, simdi).length;
  assert.deepEqual([{ ara: 'ZABITA' }, { ara: 'hemşire' }, { il: 'Ankara' }, { il: 'İzmir' }, { duzey: 'Önlisans' }, { duzey: 'Lise' }, { gun: '2027-01-04' }, { gun: '2027-01-05' }].map(say), [1, 0, 1, 0, 1, 0, 1, 0]);
  assert.match(anaSayfa([], BOS, simdi).liste, /uyan ilan yok/);
});
