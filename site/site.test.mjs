import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { yap } from './yap.mjs';
import { bilgi, onceden, SAYFALAR } from './dosya/uyg.js';

const oku = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url))), gun = (n) => new Date(Date.now() + n * 864e5).toISOString();
const ilan = { id: 'ornek-1', kurum: 'Örnek <b>Kurum</b>', unvan: 'Zabıta "Memuru"', kadro: 5, statu: 'Memur', seviye: ['Önlisans'], kpss: 'P93', min: 60, bas: gun(-2), son: gun(3), dagilim: [['Zabıta', 3], ['İtfaiye', 2]], sart: ['<script>x</script>'], adim: ['a', 'b', 'c'], basvuru: 'https://www.turkiye.gov.tr/', kaynak: 'https://www.ornek.bel.tr/', kaynakAd: 'Örnek', iller: ['Ankara'] };
const veri = (i, arsiv = {}) => ({ ilanlar: { ...oku('ilanlar.json'), ilanlar: i }, takvim: oku('takvim.json'), duyuru: { guncelleme: gun(0), duyurular: [] }, puanlar: oku('site/dosya/puanlar.json'), tercih: oku('site/dosya/tercih.json'), arsiv });

test('gerçek listelerden bütün sayfalar kurulur', () => {
  const h = mkdtempSync(tmpdir() + '/site-'), l = oku('ilanlar.json').ilanlar;
  assert.ok(yap(h) >= l.length);
  const f = ['index.html', '404.html', ...SAYFALAR.filter((x) => x.yol !== '/').map((x) => x.yol.slice(1) + '.html'), ...l.map((i) => `ilan/${i.id}.html`)];
  for (const x of f) { const s = readFileSync(`${h}/${x}`, 'utf8'); assert.doesNotMatch(s, /undefined|NaN|Invalid Date|\[object|href="#(?!i-)|\{\{/, x); assert.match(s, /Resmî bir kurumun sitesi değildir/, x); }
  for (const x of ['s/stil.css', 's/uyg.js', 's/kural/kural.js', 's/tercih.json', 'robots.txt']) assert.ok(existsSync(`${h}/${x}`), x);
  for (const i of l) assert.ok(!readFileSync(`${h}/ilan/${i.id}.html`, 'utf8').includes('Bu ilan listede yok'), `${i.id} site kurallarından geçmedi`);
});
test('ilandaki yazı HTML olarak çalışmaz', () => {
  const s = onceden(veri([ilan]), 'ilan', 'ornek-1') + onceden(veri([ilan]), 'ana') + onceden(veri([ilan]), 'ilanlar');
  assert.doesNotMatch(s, /<script>x|<b>Kurum/);
  assert.match(bilgi('ilan', 'ornek-1')[0], /5 kişilik alım/);
});
test('resmî olmayan linke giden ilan hiç gösterilmez', () => assert.match(onceden(veri([ilan, { ...ilan, id: 'kotu', basvuru: 'https://kotu.com/' }]), 'ilan', 'kotu'), /listede yok/));
test('süresi dolan listeden çıkar, arşivdeki sayfa açılır', () => {
  const e = { ...ilan, id: 'eski-1', son: gun(-1) };
  assert.doesNotMatch(onceden(veri([ilan, e]), 'ilanlar'), /eski-1/);
  assert.match(onceden(veri([ilan], { 'eski-1': e }), 'ilan', 'eski-1'), /Süresi doldu/);
});
