import test from 'node:test';
import assert from 'node:assert/strict';
import { degisen, haberVer } from './indexnow.mjs';
const V = { adres: 'https://ornek.com', anahtar: 'a'.repeat(32), motor: ['bing', 'yandex'], sayfa: { '/': '1', '/ilan/a': '2' } };
const depo = (d = {}) => ({ d, oku: async (m) => d[m], yaz: async (m, v) => { d[m] = v; } });
const agda = (kod) => { const l = []; return [l, async (u, o) => { l.push([u, JSON.parse(o.body)]); return { ok: kod < 300, status: kod }; }]; };
test('yalnız değişen sayfa', () => assert.deepEqual(degisen({ a: '1', b: '1', c: '1' }, { a: '1', b: '2', d: '1' }), ['b', 'd', 'c']));
test('kapalıyken hiçbir yere gitmez', async () => { const [l, f] = agda(200); assert.match(await haberVer(async () => ({ ok: false }), depo(), f), /kapalı/); assert.equal(l.length, 0); });
test('ilk seferde hepsi, sonra yalnız değişen gider', async () => {
  const [l, f] = agda(202), d = depo(), al = (v) => async () => ({ ok: true, json: async () => v });
  await haberVer(al(V), d, f); assert.deepEqual(l.map((x) => x[0]), ['https://www.bing.com/indexnow', 'https://yandex.com/indexnow']); assert.deepEqual(l[0][1].urlList, ['https://ornek.com/', 'https://ornek.com/ilan/a']); assert.equal(l[0][1].host, 'ornek.com');
  await haberVer(al(V), d, f); assert.equal(l.length, 2);
  await haberVer(al({ ...V, sayfa: { ...V.sayfa, '/ilan/b': '3' } }), d, f); assert.deepEqual(l[2][1].urlList, ['https://ornek.com/ilan/b']);
});
test('reddedilirse kaydedilmez, yeniden denenir', async () => { const [, f] = agda(429), d = depo(); await haberVer(async () => ({ ok: true, json: async () => V }), d, f); assert.deepEqual(d.d, {}); });
