// Web sitesini listelerden kurar: node site/yap.mjs yayin
// yayin.sh çağırır. Burada hata çıkarsa uygulamanın listeleri yine yayınlanır.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bilgi, onceden, SAYFALAR } from './dosya/uyg.js';
import { yaziDenetle } from './dosya/yazi.js';

// Alan adı alınınca: ADRES değişir, ARAMADA true olur. O zamana kadar Google'a "listeleme" denir, yoksa ücretsiz adres listelenir ve sonra taşınması gerekir.
export const ADRES = 'https://memur-alarmi-veri.alpaslanuyar.workers.dev';
export const ARAMADA = false;
const KOK = fileURLToPath(new URL('..', import.meta.url));
const E = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KABUK = readFileSync(KOK + 'site/kabuk.html', 'utf8');

function sayfa(yol, [ad, ozet], icerik, aranmaz) {
  const url = E(ADRES + yol);
  return `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'">
<title>${E(ad)}</title><meta name="description" content="${E(ozet)}">${ARAMADA && !aranmaz ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:site_name" content="Memur Alarmı"><meta property="og:locale" content="tr_TR"><meta property="og:title" content="${E(ad)}"><meta property="og:description" content="${E(ozet)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${ADRES}/s/paylas.png">
<link rel="icon" href="/s/simge.png"><meta name="theme-color" content="#0a2a8f"><link rel="preload" href="/s/figtree.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/s/stil.css">
</head><body>${KABUK.replace('{{ICERIK}}', () => icerik)}<script type="module" src="/s/uyg.js"></script></body></html>
`;
}

export function yap(hedef, kok = KOK) {
  const oku = (f) => JSON.parse(readFileSync(kok + f, 'utf8')), ilanlar = oku('ilanlar.json'), arsiv = oku('arsiv.json').ilanlar;
  const reh = ilanlar.ilanlar.find((i) => i.rehber === true && existsSync(`${kok}rehber/${i.id}.json`));
  const veri = { ilanlar, takvim: oku('takvim.json'), duyuru: oku('duyuru.json'), osym: existsSync(kok + 'osym.json') ? oku('osym.json') : null, puanlar: oku('site/dosya/puanlar.json'), tercih: oku('site/dosya/tercih.json'), yazilar: oku('yazilar.json'), rehber: reh && oku(`rehber/${reh.id}.json`), arsiv: Object.fromEntries(arsiv.map((i) => [i.id, i])) };
  for (const x of ['/ilan', '/blog']) mkdirSync(hedef + x, { recursive: true });
  const yaz = (f, x) => writeFileSync(`${hedef}/${f}`, x), ids = [...ilanlar.ilanlar, ...arsiv].map((i) => i.id);
  for (const { s, yol, kisisel } of SAYFALAR) yaz(yol === '/' ? 'index.html' : yol.slice(1) + '.html', sayfa(yol, bilgi(s), onceden(veri, s), kisisel));
  for (const id of ids) { const h = onceden(veri, 'ilan', id); yaz(`ilan/${id}.html`, sayfa('/ilan/' + id, bilgi('ilan', id), h)); }
  const yazilar = yaziDenetle(veri.yazilar);
  for (const { id } of yazilar) { const h = onceden(veri, 'yazi', id); yaz(`blog/${id}.html`, sayfa('/blog/' + id, bilgi('yazi', id), h)); }
  yaz('yazilar.json', JSON.stringify({ yazilar }));
  yaz('404.html', sayfa('/404', bilgi('404'), '<div class="ic syf"><h1>Bu sayfa yok</h1><p style="margin-top:10px">İlan kaldırılmış ya da adres yanlış yazılmış olabilir. <a href="/ilanlar">Açık ilanlara dön</a></p></div>', true));
  cpSync(kok + 'site/dosya', hedef + '/s', { recursive: true });
  yaz('_redirects', '/sahte /sss 301\n'); // kaldırılan sayfanın eski linkleri çalışsın
  yaz('robots.txt', `User-agent: *\nAllow: /\n${ARAMADA ? `Sitemap: ${ADRES}/sitemap.xml\n` : ''}`);
  if (ARAMADA) yaz('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...SAYFALAR.filter((x) => !x.kisisel).map((x) => x.yol), ...ids.map((id) => '/ilan/' + id), ...yazilar.map((y) => '/blog/' + y.id)].map((x) => `<url><loc>${ADRES}${x}</loc></url>`).join('')}</urlset>\n`);
  return ids.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Site hazır, ${yap(process.argv[2] || 'yayin')} ilan sayfası`);
