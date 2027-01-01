import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { bildirimYaz, ilanYaz, iptalYaz, yaz } from './kural.mjs';

const KOK = fileURLToPath(new URL('..', import.meta.url)), V = JSON.parse(readFileSync(KOK + 'ilanlar.json', 'utf8')), T = Date.now();
const gun = (n) => new Date(T + n * 864e5 + 108e5).toISOString().slice(0, 16);
const G = { kurum: 'Çiğli  Belediyesi', unvan: 'Zabıta Memuru', kadro: '5', statu: 'Kadrolu memur (657)', seviye: ['Lisans', 'Önlisans'], kpss: 'P3, P93', min: '70', bas: gun(1), son: gun(5), sart: ['KPSS en az 70', ''], dagilim: [], adim: [], iller: ['izmir'], kaynak: 'https://www.cigli.bel.tr/ilan' };
// Yayını durduran gerçek denetim: panelin yazdığı liste kontrol.py'den geçmeli.
function kontrol(v) { const d = mkdtempSync(tmpdir() + '/panel-'); for (const f of ['kontrol.py', 'arsiv.json', 'takvim.json', 'rehber']) cpSync(KOK + f, `${d}/${f}`, { recursive: true }); writeFileSync(d + '/ilanlar.json', yaz(v)); execFileSync('python3', ['kontrol.py'], { cwd: d, stdio: 'pipe' }); }

test('yeni ilan eklenir ve kontrol.py’den geçer', () => {
  const { v, i } = ilanYaz(V, { ...G, beklenen: V.beklenen[0].id }, T);
  assert.match(i.id, /^cigli-belediyesi-zabita-memuru-[a-z0-9]+$/);
  assert.deepEqual([i.kurum, i.iller, i.dagilim, i.seviye, i.basvuru, i.adim.length], ['Çiğli Belediyesi', ['İzmir'], [['Zabıta Memuru', 5]], ['Önlisans', 'Lisans'], G.kaynak, 3]);
  assert.equal(v.ilanlar.length, V.ilanlar.length + 1); assert.equal(v.beklenen[0].ilan, i.id); assert.notEqual(V.beklenen[0].ilan, i.id);
  kontrol(v); assert.throws(() => ilanYaz(v, G, T), /zaten var/);
});
test('hatalı alan yayına gitmez', () => {
  for (const [d, m] of [[{ kaynak: 'https://x.gov.tr@kotu.com/' }, /linki/], [{ kaynak: 'https://www.memurlar.net/1' }, /linki/], [{ basvuru: 'http://a.gov.tr' }, /Başvuru sayfası/], [{ kadro: 0 }, /Kontenjan/], [{ kadro: 1.5 }, /Kontenjan/], [{ seviye: ['Doktora'] }, /Öğrenim/], [{ son: gun(0) }, /sonra/], [{ bas: gun(-3), son: gun(-1) }, /dolmuş/], [{ iller: ['Londra'] }, /il adı/], [{ dagilim: ['Zabıta: 3'] }, /toplamı 3/], [{ dagilim: ['Zabıta'] }, /Dağılım satırı/], [{ kpss: 'istenmiyor' }, /İŞKUR/], [{ min: 'abc' }, /puan/], [{ sart: ['a'.repeat(500)] }, /uzun/], [{ adim: ['a'] }, /üç satır/], [{ id: 'yok' }, /listede yok/]])
    assert.throws(() => ilanYaz(V, { ...G, ...d }, T), m);
});
test('her ilan açılıp kaydedilince yalnızca değişen alan değişir', () => {
  const ist = (d) => new Date(new Date(d).getTime() + 108e5).toISOString().slice(0, 16);
  for (const i of V.ilanlar) {
    const g = { ...i, bas: ist(i.bas), son: ist(i.son), dagilim: i.dagilim.map((d) => `${d[0]}: ${d[1]}`), iskur: i.tur === 'iskur' };
    assert.throws(() => ilanYaz(V, g, T), /Hiçbir şey değişmedi/, i.id);
    const { v, i: y } = ilanYaz(V, { ...g, sart: [...i.sart, 'Yeni şart'] }, T);
    assert.deepEqual({ ...y, sart: i.sart }, i); if (i === V.ilanlar[0]) kontrol(v);
  }
});
test('puan ve öğrenim değişince eşleştirme alanları da uyar', () => {
  const i = V.ilanlar.find((x) => x.id === 'bursa-zabita-2027') ?? V.ilanlar.find((x) => x.grup && x.seviye.length > 1 && x.min && !x.rehber && !x.tur);
  const g = { ...i, bas: i.bas.slice(0, 16), son: i.son.slice(0, 16), dagilim: i.dagilim.map((d) => `${d[0]}: ${d[1]}`) };
  const a = ilanYaz(V, { ...g, min: i.min + 1 }, T); assert.ok(a.i.grup.every((x, k) => x.min === (i.grup[k].min === i.min ? i.min + 1 : i.grup[k].min))); kontrol(a.v);
  const b = ilanYaz(V, { ...g, seviye: [i.seviye[0]] }, T); assert.equal(b.i.grup, undefined); kontrol(b.v);
});
test('iptal ve geri alma', () => {
  const a = iptalYaz(V, { id: V.ilanlar.find((i) => !i.iptal).id, iptal: true }, T); assert.equal(a.i.iptal, true); kontrol(a.v);
  assert.throws(() => iptalYaz(a.v, { id: a.i.id, iptal: true }), /zaten/);
  assert.deepEqual(iptalYaz(a.v, { id: a.i.id, iptal: false }, T).v.ilanlar, V.ilanlar);
});
test('bildirim metni', () => {
  assert.deepEqual(bildirimYaz({ baslik: ' a\nb ', metin: 'm', kime: 'lise' }), { ne: 'kendi-mesajim', baslik: 'a b', metin: 'm', kime: 'lise' });
  for (const g of [{ baslik: '', metin: 'x', kime: 'lise' }, { baslik: 'x'.repeat(61), metin: 'x', kime: 'lise' }, { baslik: 'x', metin: 'x', kime: 'deneme' }]) assert.throws(() => bildirimYaz(g));
});
