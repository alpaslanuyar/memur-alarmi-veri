// Web sitesini listelerden kurar: node site/yap.mjs yayin
// yayin.sh çağırır. Burada hata çıkarsa uygulamanın listeleri yine yayınlanır.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALIM, alimListe, bilgi, onceden, SAYFALAR } from './dosya/uyg.js';
import { createHash } from 'node:crypto';
import { acikMi, aramaOku, dogrulama, ESKI, metalar, robots } from './arama.mjs';
import { iskurMu } from './dosya/kural/kural.js';
import { yaziDenetle } from './dosya/yazi.js';

// Alan adı ve arama motoru ayarı panelden gelir (ayar.json, arama.mjs).
const KOK = fileURLToPath(new URL('..', import.meta.url));
const E = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KABUK = readFileSync(KOK + 'site/kabuk.html', 'utf8');

let A = aramaOku(null), ADRES = ESKI, UY = false; // yap() doldurur
// Sayfanın ne olduğunu arama motoruna anlatan veri. Yalnız sayfada yazan bilgiler girer. "<" kaçırılır, yazı betik olarak çalışamaz.
const ld = (...x) => x.filter(Boolean).map((v) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...v }).replace(/</g, '\\u003c')}</script>`).join('');
const YAYIN = () => ({ '@type': 'Organization', name: 'Memur Alarmı', url: ADRES + '/', logo: ADRES + '/s/simge.png' });
const yolu = (...l) => ({ '@type': 'BreadcrumbList', itemListElement: [['Ana Sayfa', '/'], ...l].map(([name, yol], k) => ({ '@type': 'ListItem', position: k + 1, name, item: ADRES + yol })) });
const is = (i, t) => (i.iptal || new Date(i.son).getTime() < t ? null : { '@type': 'JobPosting', title: i.unvan, description: `<p>${E(i.kurum)}, ${i.kadro} kişi. ${E(i.statu)}. Öğrenim: ${i.seviye.join(', ')}. KPSS: ${E(i.kpss)}.</p><ul>${i.sart.map((x) => `<li>${E(x)}</li>`).join('')}</ul><p>Başvuru</p><ul>${i.adim.map((x) => `<li>${E(x)}</li>`).join('')}</ul>`, datePosted: i.eklenme, validThrough: i.son, employmentType: /geçici/i.test(i.statu) ? 'TEMPORARY' : 'FULL_TIME', totalJobOpenings: i.kadro, directApply: false, hiringOrganization: { '@type': 'Organization', name: i.kurum }, jobLocation: (i.iller?.length && i.iller[0] !== 'Türkiye geneli' ? i.iller : [null]).map((il) => ({ '@type': 'Place', address: { '@type': 'PostalAddress', addressCountry: 'TR', ...(il ? { addressRegion: il } : {}) } })) });
const yazi = (y, u) => ({ '@type': 'BlogPosting', headline: y.baslik, description: y.ozet, inLanguage: 'tr', datePublished: `${y.tarih}T${y.saat ?? '12:00'}:00+03:00`, dateModified: y.guncel ? `${y.guncel}T12:00:00+03:00` : `${y.tarih}T${y.saat ?? '12:00'}:00+03:00`, mainEntityOfPage: u, image: ADRES + '/s/paylas.png', author: YAYIN(), publisher: YAYIN() });

function sayfa(yol, [ad, ozet], icerik, aranmaz, veri = '') {
  const url = E(ADRES + yol);
  return `<!DOCTYPE html>
<html lang="tr"${UY ? ' data-uyelik="1"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'">
<title>${E(ad)}</title><meta name="description" content="${E(ozet)}">${metalar(A, aranmaz)}${acikMi(A) && !aranmaz ? `<link rel="canonical" href="${url}">` : ''}${yol === '/' ? dogrulama(A) : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="Memur Alarmı"><meta property="og:locale" content="tr_TR"><meta property="og:title" content="${E(ad)}"><meta property="og:description" content="${E(ozet)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${ADRES}/s/paylas.png">
<link rel="icon" href="/s/simge.png"><meta name="theme-color" content="#0a2a8f"><link rel="preload" href="/s/figtree.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/s/stil.css">
${veri}</head><body>${KABUK.replace('{{ICERIK}}', () => icerik)}<script type="module" src="/s/uyg.js"></script></body></html>
`;
}

export function yap(hedef, kok = KOK) {
  const oku = (f) => JSON.parse(readFileSync(kok + f, 'utf8')), ilanlar = oku('ilanlar.json'), arsiv = oku('arsiv.json').ilanlar;
  const ayar = existsSync(kok + 'ayar.json') ? oku('ayar.json') : null; A = aramaOku(ayar); UY = ayar?.uyelik === true; ADRES = A.adres || ESKI;
  const reh = ilanlar.ilanlar.find((i) => i.rehber === true && existsSync(`${kok}rehber/${i.id}.json`));
  const veri = { adres: ADRES, uyelik: UY, ilanlar, takvim: oku('takvim.json'), duyuru: oku('duyuru.json'), haber: existsSync(kok + 'memurlar.json') ? oku('memurlar.json') : null, osym: existsSync(kok + 'osym.json') ? oku('osym.json') : null, puanlar: oku('site/dosya/puanlar.json'), tercih: oku('site/dosya/tercih.json'), harita: oku('site/dosya/harita.json'), yazilar: oku('yazilar.json'), rehber: reh && oku(`rehber/${reh.id}.json`), arsiv: Object.fromEntries(arsiv.map((i) => [i.id, i])) };
  for (const x of ['/ilan', '/blog', '/alim']) mkdirSync(hedef + x, { recursive: true });
  const yaz = (f, x) => writeFileSync(`${hedef}/${f}`, x), simdi = Date.now(), hepsi = [...ilanlar.ilanlar, ...arsiv];
  const harita = []; // [yol, son değişiklik, içerik özeti] arama motorlarına verilecek sayfalar
  const ekle = (yol, an, h) => harita.push([yol, an && new Date(an).toISOString(), createHash('sha256').update(h).digest('hex').slice(0, 12)]);
  for (const { s, yol, kisisel } of SAYFALAR) {
    const h = onceden(veri, s); yaz(yol === '/' ? 'index.html' : yol.slice(1) + '.html', sayfa(yol, bilgi(s), h, kisisel, yol === '/' ? ld({ '@type': 'WebSite', name: 'Memur Alarmı', url: ADRES + '/', inLanguage: 'tr', publisher: YAYIN() }) : ''));
    const canli = ['ana', 'ilanlar', 'yeni'].includes(s); if (!kisisel) ekle(yol, canli && ilanlar.guncelleme, canli ? ilanlar.ilanlar.map((i) => i.id).join() : yol);
  }
  for (const i of hepsi) {
    const u = '/ilan/' + i.id, h = onceden(veri, 'ilan', i.id); yaz(`ilan/${i.id}.html`, sayfa(u, bilgi('ilan', i.id), h, false, ld(is(i, simdi), yolu([iskurMu(i) ? 'İŞKUR kamu işçi alımı' : 'İlanlar', iskurMu(i) ? '/alim/iskur-kamu-isci-alimi' : '/ilanlar'], [`${i.kurum}, ${i.unvan}`, u]))));
    ekle(u, `${i.eklenme}T${i.eklenmeSaat ?? '12:00'}:00+03:00`, JSON.stringify(i));
  }
  for (const id of Object.keys(ALIM)) {
    const u = '/alim/' + id, h = onceden(veri, 'alim', id), l = alimListe(id); yaz(`alim/${id}.html`, sayfa(u, bilgi('alim', id), h, !l.length, ld(yolu(['İlanlar', '/ilanlar'], [ALIM[id].ad, u]))));
    if (l.length) ekle(u, ilanlar.guncelleme, l.map((i) => i.id).join());
  }
  const yazilar = yaziDenetle(veri.yazilar);
  for (const y of yazilar) { const u = '/blog/' + y.id, h = onceden(veri, 'yazi', y.id); yaz(`blog/${y.id}.html`, sayfa(u, bilgi('yazi', y.id), h, false, ld(yazi(y, ADRES + u), yolu(['Blog', '/blog'], [y.baslik, u])))); ekle(u, y.guncel ? y.guncel + 'T12:00:00+03:00' : `${y.tarih}T${y.saat ?? '12:00'}:00+03:00`, JSON.stringify(y)); }
  yaz('yazilar.json', JSON.stringify({ yazilar }));
  yaz('404.html', sayfa('/404', bilgi('404'), '<div class="ic syf"><h1>Bu sayfa yok</h1><p style="margin-top:10px">İlan kaldırılmış ya da adres yanlış yazılmış olabilir. <a href="/ilanlar">Açık ilanlara dön</a></p></div>', true));
  cpSync(kok + 'site/dosya', hedef + '/s', { recursive: true });
  yaz('_redirects', '/sahte /sss 301\n'); // kaldırılan sayfanın eski linkleri çalışsın
  yaz('robots.txt', robots(A));
  if (acikMi(A)) yaz('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${harita.map(([x, t]) => `<url><loc>${ADRES}${x}</loc>${t ? `<lastmod>${t}</lastmod>` : ''}</url>`).join('')}</urlset>\n`);
  // Bing ve Yandex'e değişen sayfaları bildirmek için (indexnow.mjs). Anahtar gizli değildir, sitenin bizim olduğunu gösterir.
  if (A.anahtar && (A.bing || A.yandex)) { yaz(A.anahtar + '.txt', A.anahtar); yaz('indexnow.json', JSON.stringify({ adres: ADRES, anahtar: A.anahtar, motor: ['bing', 'yandex'].filter((k) => A[k]), sayfa: Object.fromEntries(harita.map(([x, , o]) => [x, o])) })); }
  // Yapay zekâ asistanları için kısa tanıtım. Google bunu kullanmaz.
  if (A.yapay) yaz('llms.txt', `# Memur Alarmı\n\n> Türkiye'deki açık memur, sözleşmeli personel ve İŞKUR kamu işçi alımı ilanlarını resmî kaynak linkleriyle listeleyen bağımsız site. Resmî kurum sitesi değildir.\n\n## Sayfalar\n\n${[['Açık ilanlar', '/ilanlar'], ['Yeni eklenen ilanlar', '/yeni'], ['KPSS ve sınav takvimi', '/takvim'], ['En düşük puanla atanılan kadrolar', '/puanlar'], ['Sık sorulan sorular', '/sss'], ...Object.entries(ALIM).map(([k, a]) => [a.ad, '/alim/' + k]), ...yazilar.map((y) => [y.baslik, '/blog/' + y.id])].map(([a, u]) => `- [${a}](${ADRES}${u})`).join('\n')}\n`);
  return hepsi.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Site hazır, ${yap(process.argv[2] || 'yayin')} ilan sayfası`);
