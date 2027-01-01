import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { yap } from './yap.mjs';
import { ALIM, bilgi, onceden, SAYFALAR } from './dosya/uyg.js';
import { govdeHtml, kotuLink, yaziDenetle } from './dosya/yazi.js';

const oku = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url))), gun = (n) => new Date(Date.now() + n * 864e5).toISOString();
const ilan = { id: 'ornek-1', kurum: 'Örnek <b>Kurum</b>', unvan: 'Zabıta "Memuru"', kadro: 5, statu: 'Memur', seviye: ['Önlisans'], kpss: 'P93', min: 60, bas: gun(-2), son: gun(3), dagilim: [['Zabıta', 3], ['İtfaiye', 2]], sart: ['<script>x</script>'], adim: ['a', 'b', 'c'], basvuru: 'https://www.turkiye.gov.tr/', kaynak: 'https://www.ornek.bel.tr/', kaynakAd: 'Örnek', iller: ['Ankara'] };
const veri = (i, arsiv = {}) => ({ ilanlar: { ...oku('ilanlar.json'), ilanlar: i }, takvim: oku('takvim.json'), duyuru: { guncelleme: gun(0), duyurular: [] }, puanlar: oku('site/dosya/puanlar.json'), tercih: oku('site/dosya/tercih.json'), yazilar: oku('yazilar.json'), arsiv });

test('gerçek listelerden bütün sayfalar kurulur', () => {
  const h = mkdtempSync(tmpdir() + '/site-'), l = oku('ilanlar.json').ilanlar;
  assert.ok(yap(h) >= l.length);
  const f = ['index.html', '404.html', ...Object.keys(ALIM).map((x) => `alim/${x}.html`), ...SAYFALAR.filter((x) => x.yol !== '/').map((x) => x.yol.slice(1) + '.html'), ...l.map((i) => `ilan/${i.id}.html`), ...oku('yazilar.json').yazilar.map((y) => `blog/${y.id}.html`)];
  for (const x of f) { const s = readFileSync(`${h}/${x}`, 'utf8'); assert.doesNotMatch(s, /undefined|NaN|Invalid Date|\[object|href="#(?!i-)|\{\{/, x); assert.match(s, /Resmî bir kurumun sitesi değildir/, x); }
  for (const x of ['s/stil.css', 's/uyg.js', 's/kural/kural.js', 's/tercih.json', 'robots.txt']) assert.ok(existsSync(`${h}/${x}`), x);
  for (const i of l) assert.ok(!readFileSync(`${h}/ilan/${i.id}.html`, 'utf8').includes('Bu ilan listede yok'), `${i.id} site kurallarından geçmedi`);
});
test('ilandaki yazı HTML olarak çalışmaz', () => {
  const s = onceden(veri([ilan]), 'ilan', 'ornek-1') + onceden(veri([ilan]), 'ana') + onceden(veri([ilan]), 'ilanlar');
  assert.doesNotMatch(s, /<script>x|<b>Kurum/);
  assert.match(bilgi('ilan', 'ornek-1')[0], /personel alımı 20\d\d: 5 kişi/);
});
test('resmî olmayan linke giden ilan hiç gösterilmez', () => assert.match(onceden(veri([ilan, { ...ilan, id: 'kotu', basvuru: 'https://kotu.com/' }]), 'ilan', 'kotu'), /listede yok/));
test('süresi dolan listeden çıkar, arşivdeki sayfa açılır', () => {
  const e = { ...ilan, id: 'eski-1', son: gun(-1) };
  assert.doesNotMatch(onceden(veri([ilan, e]), 'ilanlar'), /eski-1/);
  assert.match(onceden(veri([ilan], { 'eski-1': e }), 'ilan', 'eski-1'), /Süresi doldu/);
});
test('blog yazıları geçerli, iç linkleri var olan sayfalara gider', () => {
  const l = oku('yazilar.json').yazilar, yollar = [...SAYFALAR.map((x) => x.yol), ...Object.keys(ALIM).map((x) => '/alim/' + x), ...l.map((y) => '/blog/' + y.id), ...[...oku('ilanlar.json').ilanlar, ...oku('arsiv.json').ilanlar].map((i) => '/ilan/' + i.id)];
  assert.equal(yaziDenetle({ yazilar: l }).length, l.length);
  for (const y of l) { assert.equal(kotuLink(y.govde), undefined, y.id); for (const m of y.govde.matchAll(/\]\((\/[^)]*)\)/g)) assert.ok(yollar.includes(m[1]), `${y.id}: ${m[1]}`); }
});
test('blog yazısında yabancı kod ve izinsiz link çalışmaz', () => {
  const h = govdeHtml('<script>x</script>\n\n## Baş<b>\n\n- **a**\n- [b](javascript:alert(1)) [c](https://kotu.com/) [d](//kotu.com) [e](/ilanlar) [f](https://www.osym.gov.tr/)\n\n1. bir');
  assert.doesNotMatch(h, /<script|href="javascript|href="[^"]*kotu/); assert.match(h, /<li><b>a<\/b><\/li>/); assert.match(h, /<a href="\/ilanlar">e<\/a>/); assert.match(h, /href="https:\/\/www.osym.gov.tr\/" target="_blank" rel="noopener">f/); assert.match(h, /<ol><li>bir/);
  assert.equal(kotuLink('[x](https://kotu.com/a)'), 'https://kotu.com/a');
});
