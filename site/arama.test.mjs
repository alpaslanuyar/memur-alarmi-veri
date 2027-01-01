import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { adresDuzelt, aramaOku, kodDuzelt, metalar, robots } from './arama.mjs';
import { aramaYaz } from '../panel/kural.mjs';
import { yap } from './yap.mjs';
const KOK = fileURLToPath(new URL('..', import.meta.url)), HEP = { adres: 'ornek.com', google: true, bing: true, yandex: false, yapay: true, kod: { google: 'abc-1', bing: '', yandex: '' } };
function kur(arama) {
  const k = mkdtempSync(tmpdir() + '/kok-') + '/', h = mkdtempSync(tmpdir() + '/yayin-');
  for (const f of readdirSync(KOK)) if (f.endsWith('.json') || f === 'rehber' || f === 'site') cpSync(KOK + f, k + f, { recursive: true });
  writeFileSync(k + 'ayar.json', JSON.stringify(arama ? aramaYaz({ yapayBlog: true }, arama).v : { yapayBlog: true })); yap(h, k);
  return (f) => (existsSync(`${h}/${f}`) ? readFileSync(`${h}/${f}`, 'utf8') : null);
}
test('alan adı ve kod düzeltilir', () => {
  for (const x of ['memuralarmi.com', 'https://MemurAlarmi.com/', ' http://memuralarmi.com ']) assert.equal(adresDuzelt(x), 'https://memuralarmi.com');
  for (const x of ['', 'memur', 'x.workers.dev', 'a.com/yol', 'javascript:alert(1)', '"><b>.com', 'a b.com']) assert.equal(adresDuzelt(x), '', x);
  assert.equal(kodDuzelt('<meta name="google-site-verification" content="Ab_c-9" />'), 'Ab_c-9'); assert.equal(kodDuzelt('"><script>'), null);
});
test('alan adı olmadan açılmaz', () => {
  assert.throws(() => aramaYaz({}, { ...HEP, adres: '' }), /Önce alan adını/); assert.throws(() => aramaYaz({}, { ...HEP, adres: 'a.workers.dev' }), /workers\.dev/); assert.throws(() => aramaYaz({}, { ...HEP, google: 'evet' }), /hatalı/);
  assert.equal(aramaOku({ arama: { google: true } }).google, false);
  const a = aramaYaz({ yapayBlog: true }, HEP), b = aramaYaz(a.v, { ...HEP, google: false }); assert.equal(a.v.yapayBlog, true); assert.match(a.i.anahtar, /^[a-f0-9]{32}$/); assert.equal(b.i.anahtar, a.i.anahtar);
});
test('her motor ayrı açılır', () => {
  const a = aramaOku({ arama: HEP }); assert.match(metalar(a), /name="yandex" content="noindex"/); assert.doesNotMatch(metalar(a), /googlebot|bingbot|name="robots" content="noindex/); assert.match(metalar(a, true), /name="robots" content="noindex"/);
  assert.doesNotMatch(robots(a), /GPTBot/); assert.match(robots({ ...a, yapay: false }), /GPTBot[\s\S]*Disallow: \//);
});
test('kapalıyken hiçbir sayfa listelenmez', () => {
  const o = kur(); for (const f of ['index.html', 'ilanlar.html', 'sss.html', 'alim/lise-mezunu-memur-alimi.html']) { assert.match(o(f), /name="robots" content="noindex"/, f); assert.doesNotMatch(o(f), /rel="canonical"/, f); }
  for (const f of ['sitemap.xml', 'indexnow.json', 'llms.txt']) assert.equal(o(f), null, f); assert.doesNotMatch(o('robots.txt'), /Sitemap/);
});
test('açılınca alan adı, site haritası ve doğrulama yazılır', () => {
  const o = kur(HEP), ana = o('index.html'), v = JSON.parse(o('indexnow.json')), id = JSON.parse(readFileSync(KOK + 'ilanlar.json')).ilanlar.find((i) => new Date(i.son) > new Date()).id, s = o(`ilan/${id}.html`);
  assert.match(ana, /google-site-verification" content="abc-1"/); assert.doesNotMatch(ana, /name="robots" content="noindex/); assert.match(ana, /canonical" href="https:&#47;&#47;ornek.com&#47;"|canonical" href="https:\/\/ornek.com\/"/);
  assert.match(o('sitemap.xml'), new RegExp(`<loc>https://ornek.com/ilan/${id}</loc><lastmod>20`)); assert.doesNotMatch(o('sitemap.xml'), /\/profil|workers\.dev/); assert.deepEqual(v.motor, ['bing']); assert.equal(o(v.anahtar + '.txt'), v.anahtar); assert.match(o('llms.txt'), /ornek.com\/sss/);
  assert.match(o('profil.html'), /name="robots" content="noindex"/); assert.doesNotMatch(s, /workers\.dev/);
  const l = [...s.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1])), j = l.find((x) => x['@type'] === 'JobPosting'); assert.ok(j.title && j.datePosted && j.validThrough && j.hiringOrganization.name && j.jobLocation[0].address.addressCountry === 'TR');
});
