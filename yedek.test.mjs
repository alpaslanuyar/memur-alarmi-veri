import test from 'node:test';
import assert from 'node:assert/strict';
import { uyandir } from './yedek.mjs';
const T = Date.parse('2026-12-31T08:18:00Z');
const github = (son, kod = 200) => { const l = []; return [l, async (u, o) => { l.push([o.method ?? 'GET', u.split('/robot.yml')[1], o.body, o.headers.authorization]); return { ok: kod < 300, status: kod, json: async () => ({ workflow_runs: son ? [{ created_at: son }] : [] }) }; }]; };
test('anahtar yoksa hiçbir yere bağlanmaz', async () => { const [l, f] = github(); assert.match(await uyandir(undefined, T, f), /beklemede/); assert.equal(l.length, 0); });
test('robot zamanındaysa dokunmaz', async () => { const [l, f] = github('2026-12-31T08:13:00Z'); assert.match(await uyandir('x', T, f), /zamanında/); assert.equal(l.length, 1); });
test('geç kaldıysa ya da hiç çalışmadıysa uyandırır', async () => {
  for (const s of ['2026-12-31T08:08:00Z', null]) { const [l, f] = github(s); await uyandir('x', T, f); assert.deepEqual(l[1], ['POST', '/dispatches', '{"ref":"main"}', 'Bearer x']); }
});
test('GitHub reddederse hata verir', async () => { const [, f] = github(null, 401); await assert.rejects(uyandir('x', T, f), /HTTP 401/); });
