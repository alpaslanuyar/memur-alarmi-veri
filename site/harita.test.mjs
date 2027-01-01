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
test('her ilin hastane dosyası haritadaki sayıyla aynı', () => {
  H.il.forEach((ad, k) => { const I = M.ilDenetle(oku(`dosya/il/${k}.json`)); assert.ok(I, ad); for (const d of [1]) { const l = M.secili(H, d, ''), no = new Set(l.map((u) => H.unvan.indexOf(u))); assert.equal(M.kurumlar(I, no).reduce((t, y) => t + y.kadro, 0), M.iller(H, l)[k].bu, ad); } });
  // Çizimdeki her nokta haritanın içinde kalmalı; yanlış okunan çizim dışarı taşar.
  H.il.forEach((ad, k) => { const I = oku(`dosya/il/${k}.json`), [, , W, Y] = I.kutu.split(' ').map(Number); for (const [i, d] of I.ilce) for (const h of d.split('M').slice(1)) { const s = h.match(/-?\d+/g).map(Number); let [x, y] = s; for (let n = 2; n < s.length; n += 2) { x += s[n]; y += s[n + 1]; assert.ok(x >= 0 && x <= W + 2 && y >= 0 && y <= Y + 2, `${ad} ${i}`); } } });
  const I = oku(`dosya/il/${il('İstanbul')}.json`), ilce = (x) => I.ilce[I.yer.find((y) => y[0] === x)[2]]?.[0]; assert.equal(ilce('Kartal Dr. Lütfi Kırdar Şehir Hastanesi'), 'Kartal'); assert.equal(ilce('İstanbul Fatih Sultan Mehmet EAH'), undefined);
});
test('öneri: çok kişi alan yer önde, puan yetmeyen il önerilmez', () => {
  const l = M.secili(H, 1, 'Sağlık Teknikeri (Röntgen)'), a = M.iller(H, l), y = M.ilOner(H, l, a, 86, true); assert.ok(y.length > 10 && y.every((x) => !x.sans || x.sans[2] < 2)); assert.equal(y[0].sans[2], 0);
  assert.equal(M.ilOner(H, l, a, 60, true).filter((x) => x.sans).length, 0); assert.ok(M.ilOner(H, l, a, 0, true).every((x) => x.sans === null));
  const g = [{ enAz: 84 }, { enAz: 86 }, { enAz: null }]; assert.deepEqual([87, 85, 83, 70].map((p) => M.sans(p, g)[2]), [0, 1, 3, 4]); assert.equal(M.sans(90, [{ enAz: null }]), null); assert.equal(M.sans(90, [{ enAz: null }, { enAz: null }, { enAz: 80 }])[2], 1);
  const k = M.kurumlar(M.ilDenetle(oku(`dosya/il/${il('Konya')}.json`)), new Set([H.unvan.indexOf(l[0])])); assert.ok(k.every((x, n) => !n || x.kadro <= k[n - 1].kadro)); assert.equal(k.reduce((t, x) => t + x.kadro, 0), 31);
});
test('bozuk veri kullanılmaz', () => { assert.equal(M.haritaDenetle(null), null); assert.equal(M.haritaDenetle({ ...ham, cizim: [['"><script>', 1, 1, 1], ...ham.cizim.slice(1)] }), null); });
