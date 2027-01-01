import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { aramaYaz, ayarYaz, bildirimYaz, ilanYaz, iptalYaz, yaz, yazilariYaz, yaziSil, yaziYaz } from './kural.mjs';
import { panel } from './panel.mjs';
import { Defter, sifreUret, sifreUygun } from './uyeler.mjs';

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
  for (const [d, m] of [[{ kaynak: 'https://x.gov.tr@kotu.com/' }, /linki/], [{ kaynak: 'https://www.memurlar.net/1' }, /linki/], [{ basvuru: 'http://a.gov.tr' }, /Başvuru sayfası/], [{ kadro: 0 }, /Kontenjan/], [{ kadro: 1.5 }, /Kontenjan/], [{ seviye: ['Doktora'] }, /Öğrenim/], [{ son: gun(0) }, /sonra/], [{ bas: gun(-3), son: gun(-1) }, /dolmuş/], [{ iller: ['Londra'] }, /il adı/], [{ dagilim: ['Zabıta: 3'] }, /toplamı 3/], [{ dagilim: ['Zabıta'] }, /Dağılım satırı/], [{ kpss: 'istenmiyor' }, /KPSS istenmiyorsa/], [{ min: 'abc' }, /puan/], [{ sart: ['a'.repeat(500)] }, /uzun/], [{ adim: ['a'] }, /üç satır/], [{ id: 'yok' }, /listede yok/]])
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

test('blog yazısı eklenir, düzenlenir, silinir', () => {
  const B = JSON.parse(readFileSync(KOK + 'yazilar.json', 'utf8')), g = { baslik: 'Örnek  Yazı: KPSS’siz', konu: 'KPSS', ozet: 'Kısa özet.', govde: 'a'.repeat(210) + '\r\n\r\n\r\n[İlanlar](/ilanlar)' };
  const a = yaziYaz(B, g, T); assert.match(a.i.id, /^ornek-yazi-kpss-siz$/); assert.match(a.i.saat, /^\d\d:\d\d$/); assert.equal(a.v.yazilar.length, B.yazilar.length + 1); assert.deepEqual(JSON.parse(yazilariYaz(a.v)), a.v); assert.ok(!/\r|\n{3}/.test(a.i.govde));
  assert.equal(yaziYaz(a.v, g, T).i.id, 'ornek-yazi-kpss-siz-2');
  const b = yaziYaz(a.v, { ...a.i, ozet: 'Yeni özet.' }, T + 2 * 864e5); assert.equal(b.i.id, a.i.id); assert.equal(b.i.tarih, a.i.tarih); assert.ok(b.i.guncel > b.i.tarih); assert.throws(() => yaziYaz(a.v, a.i, T), /Hiçbir şey/);
  assert.deepEqual(yaziSil(a.v, a.i).v, B); assert.deepEqual(ayarYaz({ x: 1 }, { yapayBlog: false }).v, { x: 1, yapayBlog: false }); assert.throws(() => ayarYaz({}, { yapayBlog: 'evet' }));
  for (const [d, m] of [[{ baslik: '' }, /Başlık/], [{ konu: 'Yok' }, /Konu/], [{ govde: 'kısa' }, /kısa/], [{ govde: g.govde + ' [x](https://kotu.com/)' }, /linki açılmaz/], [{ id: 'yok' }, /listede yok/]]) assert.throws(() => yaziYaz(B, { ...g, ...d }, T), m);
});
// Durable Object deposunun yerine geçen basit bir Map.
const depo = () => { const m = new Map(); return { get: async (k) => structuredClone(m.get(k)), put: async (k, v) => void m.set(k, structuredClone(v)), delete: async (k) => m.delete(k), list: async ({ prefix }) => new Map([...m].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1))) }; };
const S = 'dogru-sifre-Uzun-2027', A = 'https://site.test', H = { sayfa: 'PANEL {{N}}', giris: 'GIRIS {{HATA}}' };
function kur(sifre = S) {
  const uye = new Defter(depo()), iste = (yol, o = {}, t = T, env = { PANEL_SIFRE: sifre }) => panel(new Request(A + yol, { ...o, headers: { ...(o.method === 'POST' ? { origin: A } : {}), ...o.headers } }), env, H, uye, t);
  const gir = (ad, s, ip = '1.1.1.1', ek = {}, t = T) => iste('/panel/giris', { method: 'POST', body: new URLSearchParams({ ad, sifre: s }), headers: { 'cf-connecting-ip': ip, ...ek } }, t);
  const cerez = async (...x) => { const r = await gir(...x); assert.equal(r.status, 303); return r.headers.get('set-cookie').split(';')[0]; };
  const api = async (cookie, yol, g, t) => { const r = await iste('/panel/api/' + yol, g ? { method: 'POST', body: JSON.stringify(g), headers: { cookie, 'content-type': 'application/json' } } : { headers: { cookie } }, t); return [r.status, await r.json()]; };
  const ac = async (cookie, t, env) => (await (await iste('/panel', { headers: { cookie } }, t, env)).text()).startsWith('PANEL');
  return { uye, iste, gir, cerez, api, ac };
}
test('şifre yoksa ya da zayıfsa panel hiç açılmaz', async () => {
  for (const x of ['', 'kisa1', 'uzunamarakamsizsifre', '1111111111111111a']) { const { iste } = kur(x); assert.equal(sifreUygun(x), false); assert.equal((await iste('/panel')).status, 403); assert.equal((await iste('/panel/api/veri')).status, 403); }
});
test('girişsiz veri gitmez, doğru şifreyle 24 saat açılır', async () => {
  const { iste, gir, ac, cerez } = kur();
  assert.match(await (await iste('/panel')).text(), /^GIRIS/); for (const y of ['veri', 'kisiler']) assert.equal((await iste('/panel/api/' + y)).status, 401); assert.equal((await iste('/panel/api/kisi-ekle', { method: 'POST', body: '{}' })).status, 401);
  for (const [a, s] of [['admin', S + 'x'], ['admin', ''], ['', S], ['ayse', S]]) assert.equal((await gir(a, s)).status, 401);
  const c = (await gir(' Admin ', S)).headers.get('set-cookie'); assert.match(c, /HttpOnly; Secure; SameSite=Strict/); assert.ok(!c.includes(S));
  const k = await cerez('admin', S); assert.ok(await ac(k)); assert.ok(await ac('a=b; ' + k, T + 23 * 36e5)); assert.ok(!(await ac(k, T + 25 * 36e5))); assert.ok(!(await ac(k, T, { PANEL_SIFRE: S + '9' })));
  for (const x of [k.replace(/=(\d)/, '=9'), k.slice(0, -1) + (k.endsWith('0') ? '1' : '0')]) assert.ok(!(await ac(x)));
});
test('başka siteden istek ve çok deneme durdurulur', async () => {
  const { gir } = kur(); assert.equal((await gir('admin', S, '2.2.2.2', { origin: 'https://kotu.test' })).status, 403);
  for (let k = 0; k < 10; k++) assert.equal((await gir('admin', 'yanlis', '3.3.3.3')).status, 401);
  assert.equal((await gir('admin', S, '3.3.3.3')).status, 429); assert.equal((await gir('admin', S, '4.4.4.4')).status, 303); assert.equal((await gir('admin', S, '3.3.3.3', {}, T + 16 * 6e4)).status, 303);
});
test('kullanıcı eklenir, yetkisi kadar iş yapar, silinince hemen çıkar', async () => {
  const { uye, cerez, api, ac, gir } = kur(), y = await cerez('admin', S);
  for (const [g, m] of [[{ ad: 'Ayşe', rol: 'editor' }, /Türkçe/], [{ ad: 'admin', rol: 'editor' }, /zaten var/], [{ ad: 'ayse', rol: 'patron' }, /Yetki/], [{ ad: 'ayse', rol: 'editor', sifre: 'kisa1' }, /en az 12/]]) { const [k, x] = await api(y, 'kisi-ekle', g); assert.equal(k, 422); assert.match(x.hata, m); }
  const [, { sifre }] = await api(y, 'kisi-ekle', { ad: 'Ayse', rol: 'editor' }); assert.ok(sifreUygun(sifre)); assert.match((await api(y, 'kisi-ekle', { ad: 'ayse', rol: 'editor' }))[1].hata, /zaten var/);
  const a = await cerez('ayse', sifre); assert.ok(await ac(a)); assert.equal((await gir('ayse', sifre + 'x')).status, 401);
  for (const [yol, g] of [['bildirim', { baslik: 'a', metin: 'b', kime: 'herkes' }], ['kisi-ekle', { ad: 'ali', rol: 'yonetici' }], ['kisi-sil', { ad: 'ayse' }]]) assert.equal((await api(a, yol, g))[0], 403);
  assert.equal((await api(a, 'kisiler'))[0], 404); assert.ok(!(await ac(a.replace('|ayse|', '|admin|'))));
  const [, l] = await api(y, 'kisiler'); assert.deepEqual(l.kisiler.map((x) => [x.ad, x.rol]), [['ayse', 'editor']]); assert.match(l.kayit[0].is, /ayse kullanıcısını ekledi/); assert.ok(!JSON.stringify(l).includes(sifre) && !/ozet|tuz/.test(JSON.stringify(l)));
  const [, n] = await api(y, 'kisi-sifre', { ad: 'ayse' }); assert.notEqual(n.sifre, sifre); assert.ok(!(await ac(a))); assert.equal((await gir('ayse', sifre)).status, 401);
  const b = await cerez('ayse', n.sifre); assert.ok(await ac(b)); assert.equal((await api(y, 'kisi-sil', { ad: 'ayse' }))[0], 200); assert.ok(!(await ac(b))); assert.equal((await api(y, 'kisi-sil', { ad: 'ayse' }))[0], 422);
  await api(y, 'kisi-ekle', { ad: 'veli', rol: 'yonetici', sifre: 'veli-kendi-2027' }); const v = await cerez('veli', 'veli-kendi-2027'); assert.match((await api(v, 'kisi-sil', { ad: 'veli' }))[1].hata, /Kendi/); assert.equal((await api(v, 'kisiler'))[0], 200);
  assert.equal(new Set(Array.from({ length: 50 }, sifreUret)).size, 50); assert.equal(await uye.rol('yok', 'x'), null);
});
