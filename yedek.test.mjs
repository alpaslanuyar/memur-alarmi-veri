import test from 'node:test';
import assert from 'node:assert/strict';
import { gunlukIsler, uyandir } from './yedek.mjs';
const T = Date.parse('2026-12-31T08:18:00Z');
const github = (son, kod = 200) => { const l = []; return [l, async (u, o) => { l.push([o.method ?? 'GET', u.split('/workflows/robot.yml')[1], o.body, o.headers.authorization]); return { ok: kod < 300, status: kod, json: async () => ({ workflow_runs: son ? [{ created_at: son }] : [] }) }; }]; };
test('anahtar yoksa hiçbir yere bağlanmaz', async () => { const [l, f] = github(); assert.match(await uyandir(undefined, T, f), /beklemede/); assert.equal(l.length, 0); });
test('robot zamanındaysa dokunmaz', async () => { const [l, f] = github('2026-12-31T08:13:00Z'); assert.match(await uyandir('x', T, f), /zamanında/); assert.equal(l.length, 1); });
test('geç kaldıysa ya da hiç çalışmadıysa uyandırır', async () => {
  for (const s of ['2026-12-31T08:08:00Z', null]) { const [l, f] = github(s); await uyandir('x', T, f); assert.deepEqual(l[1], ['POST', '/dispatches', '{"ref":"main"}', 'Bearer x']); }
});
test('GitHub reddederse hata verir', async () => { const [, f] = github(null, 401); await assert.rejects(uyandir('x', T, f), /HTTP 401/); });
test('akşam bildirimi saatinde bir kez başlar', async () => {
  const kur = (basliklar = []) => { const l = []; return [l, async (u, o) => { if (o.method === 'POST') l.push([u.split('/workflows/')[1], JSON.parse(o.body).inputs.ne]); else assert.match(u, /bildir\.yml\/runs\?.*created=%3E%3D2027-01-0\d$/); return { ok: true, status: 200, json: async () => ({ workflow_runs: basliklar.map((display_title) => ({ display_title })) }) }; }]; };
  const dene = async (t, b) => { const [l, f] = kur(b); assert.deepEqual(await gunlukIsler('x', Date.parse(t), f), l.map((x) => x[1])); return l; };
  assert.deepEqual(await dene('2027-01-01T15:58:20Z'), [['bildir.yml/dispatches', 'yarin-son-gun']]); // cuma 18.58
  assert.deepEqual(await dene('2027-01-01T16:08:20Z', ['Yeni ilan bildirimi', 'yarin-son-gun']), []);
  for (const t of ['2027-01-01T15:48:20Z', '2027-01-01T17:08:20Z', '2027-01-01T08:08:20Z']) assert.deepEqual(await dene(t), []);
  assert.deepEqual(await dene('2027-01-03T16:38:20Z', ['yarin-son-gun']), [['bildir.yml/dispatches', 'haftalik-ozet']]); // pazar 19.38
  assert.deepEqual(await dene('2027-01-04T17:08:20Z'), []); assert.deepEqual(await gunlukIsler(undefined), []);
});
