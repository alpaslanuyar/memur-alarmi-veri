import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { bildirimYaz, ilanYaz, iptalYaz, yaz } from './kural.mjs';
import { panel, sifreUygun } from './panel.mjs';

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

const S = 'dogru-sifre-Uzun-2027', A = 'https://site.test', H = { sayfa: 'PANEL {{N}}', giris: 'GIRIS {{HATA}}' };
const iste = (yol, o = {}, env = { PANEL_SIFRE: S }, t = T) => panel(new Request(A + yol, { ...o, headers: { ...(o.method === 'POST' ? { origin: A } : {}), ...o.headers } }), env, H, t);
const gir = (sifre, ip = '1.1.1.1', ek = {}, t = T) => iste('/panel/giris', { method: 'POST', body: new URLSearchParams({ sifre }), headers: { 'cf-connecting-ip': ip, ...ek } }, undefined, t);
test('şifre yoksa ya da zayıfsa panel hiç açılmaz', async () => {
  for (const x of [undefined, '', 'kisa1', 'uzunamarakamsizsifre', '1111111111111111a']) { assert.equal(sifreUygun(x), false); assert.equal((await iste('/panel', {}, { PANEL_SIFRE: x })).status, 403); assert.equal((await iste('/panel/api/veri', {}, { PANEL_SIFRE: x })).status, 403); }
});
test('girişsiz veri gitmez, doğru şifreyle 24 saat açılır', async () => {
  assert.match(await (await iste('/panel')).text(), /^GIRIS/); assert.equal((await iste('/panel/api/veri')).status, 401); assert.equal((await iste('/panel/api/bildirim', { method: 'POST', body: '{}' })).status, 401);
  assert.equal((await gir(S + 'x')).status, 401); assert.equal((await gir('')).status, 401);
  const r = await gir(S), c = r.headers.get('set-cookie'); assert.equal(r.status, 303); assert.match(c, /HttpOnly; Secure; SameSite=Strict/); assert.ok(!c.includes(S));
  const cookie = c.split(';')[0], ac = async (x, t, env) => (await (await iste('/panel', { headers: { cookie: x } }, env, t)).text()).startsWith('PANEL');
  assert.ok(await ac(cookie, T)); assert.ok(await ac('a=b; ' + cookie, T + 23 * 36e5)); assert.ok(!(await ac(cookie, T + 25 * 36e5)));
  assert.ok(!(await ac(cookie, T, { PANEL_SIFRE: S + '9' }))); assert.ok(!(await ac(cookie.replace(/=(\d)/, '=9'), T))); assert.ok(!(await ac(cookie.slice(0, -1) + (cookie.endsWith('0') ? '1' : '0'), T)));
});
test('başka siteden istek ve çok deneme durdurulur', async () => {
  assert.equal((await gir(S, '2.2.2.2', { origin: 'https://kotu.test' })).status, 403);
  for (let k = 0; k < 10; k++) await gir('yanlis', '3.3.3.3');
  assert.equal((await gir(S, '3.3.3.3')).status, 429); assert.equal((await gir(S, '4.4.4.4')).status, 303); assert.equal((await gir(S, '3.3.3.3', {}, T + 16 * 6e4)).status, 303);
});
