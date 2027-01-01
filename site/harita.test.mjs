import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from './dosya/harita.js';
const oku = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8')), ham = oku('dosya/harita.json'), H = M.haritaDenetle(ham), il = (x) => H.il.indexOf(x);
test('veri tam ve rehberle aynı', () => {
  assert.ok(H); const r = oku(`../rehber/${H.ilan}.json`);
  for (const u of r.unvanlar) { const x = H.unvan.find((y) => y.tam === u.tam && M.DUZEY[y.d] === u.duzey); assert.equal(x?.kadro, u.kadro, u.tam); assert.equal(!!x.bu, !!u.yer); if (u.yer) assert.equal(x.bu.reduce((t, y) => t + y[1], 0), u.kadro); }
});
test('önceki alım sayıları ÖSYM tablolarıyla aynı', () => {
  const r = M.secili(H, 1, 'Sağlık Teknikeri (Röntgen)'), g = M.gecmis(H, r); assert.deepEqual(g.map((x) => x.kisi), [917, 963, 1200]); assert.equal(g[0].enAz, 83.77);
  assert.equal(M.gecmis(H, M.secili(H, 2, 'Hemşire'))[0].kisi, 5598);
});
test('şartlar ili eler, kira verisi olmayan il kira şartına uymaz', () => {
  const l = M.secili(H, 1, ''), a = M.iller(H, l, { kira: 20000, fiyat: 'ucuz', ekonomi: 'orta' }).filter((x) => x.uyar);
  assert.ok(a.length > 5 && a.every((x) => x.kira && x.kira <= 20000 && x.fiyat < 98 && x.sira <= 54)); assert.equal(M.kira(H, il('Tunceli')), null); assert.equal(M.kira(H, il('İstanbul')), 47500);
  assert.equal(M.iller(H, l).filter((x) => x.uyar).length, 81); assert.equal(M.iller(H, M.secili(H, 2, 'Hemşire'))[0].bu, null);
});
test('renk dilimleri bütün illeri kapsar', () => { const l = M.iller(H, M.secili(H, 1, '')), d = M.dilim(l); assert.equal(d.length, 5); for (const x of l) assert.ok(M.renkNo(x, d) >= (x.kadro ? 1 : 0)); assert.equal(M.sirala(l, 'kira')[0].ad, 'Ağrı'); assert.deepEqual([M.fiyatSoz(97.5)[0], M.kiraSoz(19100)[0], M.ekonomiSoz(80)[0], M.kiraSoz(null)], ['Ucuz', 'Orta', 'Zayıf', null]); });
test('kadrosu olan her ilin sayısı haritada yazar', async () => { const { onceden } = await import('./dosya/uyg.js'), v = (f) => oku('../' + f), h = onceden({ ilanlar: v('ilanlar.json'), takvim: v('takvim.json'), duyuru: v('duyuru.json'), osym: null, puanlar: oku('dosya/puanlar.json'), tercih: oku('dosya/tercih.json'), yazilar: v('yazilar.json'), harita: ham }, 'harita'); assert.match(h, /<text[^>]*>2\.560<\/text>/); assert.equal((h.match(/<g class=/g) || []).length, 81); });
test('bozuk veri kullanılmaz', () => { assert.equal(M.haritaDenetle(null), null); assert.equal(M.haritaDenetle({ ...ham, cizim: [['"><script>', 1, 1, 1], ...ham.cizim.slice(1)] }), null); });
