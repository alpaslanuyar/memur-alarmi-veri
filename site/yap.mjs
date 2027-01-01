// Web sitesini listelerden kurar: node site/yap.mjs yayin
// yayin.sh çağırır. Burada hata çıkarsa site eski haliyle kalmaz ama uygulamanın listeleri yine yayınlanır.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { acikMi, anaSayfa, BOS, E, F, fark, G, gun, gunYil, guvenli, K, kalan, kpss, S, saat, satir, sirala } from './dosya/ortak.js';

// Alan adı alınınca: ADRES değişir, ARAMADA true olur. O zamana kadar Google'a "listeleme" denir, yoksa ücretsiz adres listelenir ve sonra taşınması gerekir.
export const ADRES = 'https://memur-alarmi-veri.alpaslanuyar.workers.dev';
export const ARAMADA = false;

const SIMGE = '<svg viewBox="150 150 740 820" aria-hidden="true"><path fill="#fff" d="M168 385 537 293l30 120q-10 40 12 28a130 130 0 0 0 138 79l67 268a58 58 0 0 1-38 58L357 944a48 48 0 0 1-59-38z"/><path stroke="#0a49d6" stroke-width="40" stroke-linecap="round" d="m272 487 186-47M296 584l252-63M320 681l330-82M344 778l330-83"/><path fill="#ffcb2e" d="M707 192v-8a16 16 0 0 1 33 0v8a100 100 0 0 1 81 98c0 66 22 92 40 131H585c18-39 40-65 40-131a100 100 0 0 1 82-98zM695 441h57a36 36 0 1 1-57 0z"/></svg>';

function sayfa({ yol, ad, ozet, govde, betik }) {
  const url = ADRES + yol;
  return `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'">
<title>${E(ad)}</title><meta name="description" content="${E(ozet)}">${ARAMADA && yol !== '/404' ? `<link rel="canonical" href="${E(url)}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:site_name" content="Memur Alarmı"><meta property="og:locale" content="tr_TR"><meta property="og:title" content="${E(ad)}"><meta property="og:description" content="${E(ozet)}"><meta property="og:url" content="${E(url)}"><meta property="og:image" content="${ADRES}/s/paylas.png">
<link rel="icon" href="/s/simge.png"><meta name="theme-color" content="#0a49d6"><link rel="preload" href="/s/archivo.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/s/stil.css">
</head><body>
<header class="ust"><div class="ic"><a class="logo" href="/">${SIMGE}Memur Alarmı</a>
<nav aria-label="Ana menü"><a href="/">İlanlar</a><a href="/#beklenen">Beklenen alımlar</a><a href="/#takvim">KPSS takvimi</a><a href="/tercih">Tercih robotu</a></nav></div></header>
${govde}
<footer class="alt"><div class="ic"><p><b>Resmî bir kurumun sitesi değildir.</b> İlanların kaynağı ilgili kurumların resmî sayfalarıdır. Başvurmadan önce resmî ilanı oku.</p><p>Bu site e-Devlet veya ÖSYM şifreni istemez. <a href="/gizlilik">Gizlilik</a></p></div></footer>
${betik ? `<script type="module" src="/s/${betik}"></script>\n` : ''}</body></html>
`;
}

const aralik = (a, b) => a === b ? gun(a) : a.slice(0, 7) === b.slice(0, 7) ? F(a, { day: 'numeric' }) + '-' + gun(b) : gun(a) + ' - ' + gun(b);

export function ana(v, takvim, simdi) {
  const p = anaSayfa(v.ilanlar, BOS, simdi);
  const iller = [...new Set(v.ilanlar.filter((i) => acikMi(i, simdi)).flatMap((i) => i.iller || []))].filter((x) => x !== 'Türkiye geneli').sort((a, b) => a.localeCompare(b, 'tr'));
  const sinavlar = takvim.sinavlar.filter((s) => s.asama.some((x) => fark(x[2], simdi) >= 0));
  return sayfa({
    yol: '/', betik: 'ana.js', ad: 'Memur Alarmı: açık memur, sözleşmeli ve işçi alımı ilanları',
    ozet: `${p.baslik}. Son gününe göre sıralı, kuruma, ile ve öğrenim düzeyine göre süz.`,
    govde: `<main>
<section class="giris"><div class="ic"><h1 id="bas">${p.baslik}</h1>
<div class="ara"><input id="ara" type="search" placeholder="Kurum, meslek ya da şart ara" aria-label="İlan ara" autocomplete="off"><select id="il" aria-label="İl"><option value="">Bütün iller</option>${iller.map((x) => `<option>${E(x)}</option>`).join('')}</select></div>
<div class="cip" id="duzey" role="group" aria-label="Öğrenim düzeyi">${p.duzey}</div>
<div class="gunler"><p>Hangi gün kaç ilan bitiyor? Güne bas, o günün ilanlarını gör.</p><div class="ser"><div class="cub" id="cub">${p.gunler}</div></div></div></div></section>
<section class="ic"><div class="sonuc"><span id="say" aria-live="polite">${p.sayi}</span><button type="button" id="temiz" hidden>Süzmeyi kaldır</button></div><div id="liste">${p.liste}</div></section>
<section class="bant" id="beklenen"><div class="ic"><h2>Beklenen alımlar</h2><div class="iki">${v.beklenen.map((b) => `<article><h3>${E(b.ad)}</h3><p>${E(b.gecen)}</p>${b.ilan ? `<a href="/ilan/${E(b.ilan)}">İlanı çıktı, aç</a>` : `<a href="${E(guvenli(b.sayfa))}" rel="noopener">${E(b.kurum)} sayfası</a>`}</article>`).join('')}</div></div></section>
<section class="ic" id="takvim" style="padding-block:52px"><h2>KPSS ve sınav takvimi</h2><div class="sin">${sinavlar.map((s) => `<div><h3>${E(s.ad)}</h3><dl>${s.asama.map(([a, x, y]) => `<div data-bitis="${y}"><dt>${E(a)}</dt><dd>${aralik(x, y)}</dd></div>`).join('')}</dl></div>`).join('')}</div></section>
<section class="uyg"><div class="ic"><div><h2>Son günü kaçırma</h2><p>Takip ettiğin ilanın son gününden önce telefonun haber versin. Uygulama Google Play'e çıkınca indirme düğmesi burada olacak.</p></div><span class="dg" style="background:#0b1b4a;cursor:default">Yakında Google Play'de</span></div></section>
</main>`,
  });
}

export function ilan(i, hepsi, simdi) {
  const acik = acikMi(i, simdi), enCok = Math.max(...i.dagilim.map((x) => x[1])), D = [...i.dagilim].sort((a, b) => b[1] - a[1]);
  const ilk = (x) => K(x).split(' ')[0];
  const benzer = sirala(hepsi.filter((x) => x.id !== i.id && acikMi(x, simdi)))
    .map((x) => [x, (x.iller?.some((y) => i.iller?.includes(y)) ? 1 : 0) + (ilk(x.unvan) === ilk(i.unvan) ? 3 : 0) + (x.seviye.some((y) => i.seviye.includes(y)) ? 1 : 0)])
    .sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
  const uyari = i.iptal ? '<p class="doldu">Bu ilan iptal edildi.</p>' : `<p class="doldu" data-bitis="${E(i.son)}"${acik ? ' hidden' : ''}>Bu ilanın başvuru süresi doldu.</p>`;
  return sayfa({
    yol: '/ilan/' + i.id, betik: 'ilan.js', ad: `${i.kurum} ${S(i.kadro)} kişilik alım: ${i.unvan} | Memur Alarmı`,
    ozet: `Son gün ${gunYil(i.son)} ${saat(i.son)}. ${i.seviye.join(', ')}. ${kpss(i)}. Şartlar, kadro dağılımı ve resmî ilan linki.`,
    govde: `<main><div class="ds"><div class="ic"><a href="/">Bütün ilanlar</a><h1>${E(i.kurum)}: ${S(i.kadro)} kişilik alım</h1><p class="yl">${E(i.unvan)}</p>
<dl class="oz"><div><dt>Başvuru başlangıcı</dt><dd>${gunYil(i.bas)} ${saat(i.bas)}</dd></div><div><dt>Son gün</dt><dd class="sy">${gunYil(i.son)} ${saat(i.son)}${i.iptal ? '' : `, <span data-son="${E(i.son)}">${kalan(i.son, simdi)}</span>`}</dd></div><div><dt>Öğrenim</dt><dd>${E(i.seviye.join(', '))}</dd></div><div><dt>KPSS</dt><dd>${E(i.kpss === 'istenmiyor' ? 'İstenmiyor' : kpss(i).replace(/^KPSS:? /, ''))}${i.min ? ', en az ' + S(i.min) : ''}</dd></div></dl>${uyari}</div></div>
<div class="ic dv"><div><section><h2>Şartlar</h2><ul>${i.sart.map((x) => `<li>${E(x)}</li>`).join('')}</ul></section>
${D.length > 1 ? `<section><h2>Kadro dağılımı</h2>${D.map((x) => `<div class="cb"><span>${E(x[0])}</span><b>${S(x[1])}</b><i style="width:${Math.max(1, Math.round(x[1] / enCok * 100))}%"></i></div>`).join('')}</section>` : ''}
<section><h2>Nasıl başvurulur</h2><ol>${i.adim.map((x) => `<li>${E(x)}</li>`).join('')}</ol></section>${i.iller ? `<section><h2>Görev yeri</h2><p>${E(i.iller.join(', '))}</p></section>` : ''}</div>
<aside class="yn">${i.iptal ? '' : `<a class="dg sr" href="${E(guvenli(i.basvuru))}" rel="noopener">Başvuru sayfasını aç</a>`}<a class="dg cz" href="${E(guvenli(i.kaynak))}" rel="noopener">Resmî ilanı oku</a><button type="button" class="dg cz" id="paylas" hidden>Paylaş</button><p>Kaynak: ${E(i.kaynakAd || 'resmî ilan')}. Statü: ${E(i.statu)}.</p>${benzer.length ? `<h2 style="font-size:19px;margin-bottom:6px">Benzer ilanlar</h2>${benzer.map((x) => satir(x, `<span data-son="${E(x.son)}">${kalan(x.son, simdi)}</span>`)).join('')}` : ''}</aside></div></main>`,
  });
}

export const tercih = () => sayfa({
  yol: '/tercih', betik: 'tercih.js', ad: 'KPSS tercih robotu: puanın nerelere yetiyordu? | Memur Alarmı',
  ozet: 'KPSS puanını yaz, 2024-2026 ÖSYM merkezi yerleştirmelerinde hangi kadrolara yettiğini gör. Kurum, unvan ve ile göre süz.',
  govde: `<main><section class="ds" style="padding-bottom:0"><div class="ic"><h1 style="margin-top:0">Puanın nerelere yetiyordu?</h1><p>2024-2026 ÖSYM yerleştirmelerindeki en düşük puanlarla karşılaştırır.</p>
<div class="tr"><label>KPSS puanın<input class="pu1" id="t-puan" inputmode="decimal" value="78,5" maxlength="7" autocomplete="off"></label><label>Öğrenim<select id="t-duz"><option value="2">Lisans</option><option value="1">Önlisans</option><option value="0">Lise</option></select></label><label>Unvan veya kurum<input id="t-ara" type="search" list="t-l" placeholder="Hemşire, tekniker, Tarım"><datalist id="t-l"></datalist></label><label>İl<select id="t-il"><option value="">Bütün iller</option></select></label></div>
<div class="oz2" id="t-oz" aria-live="polite"></div></div></section>
<section class="ic"><p class="ac">Bu bir garanti değil. Kadrolar belirli bölümleri ister, tabloda bölüm yazmaz: tercihten önce kılavuzdaki nitelik kodlarına bak. Puanlar her dönem değişir. Yazdığın puan cihazından çıkmaz. Kaynak: <a href="https://www.osym.gov.tr/SinavGrubu/Menu/341" rel="noopener">ÖSYM yerleştirme sonuçları</a>.</p><div id="t-liste"><p>Puanlar yükleniyor.</p></div><p style="text-align:center;padding:24px 0 50px"><button type="button" class="dg cz" id="t-cok" hidden>Daha fazla göster</button></p></section></main>`,
});

const yok = () => sayfa({ yol: '/404', ad: 'Sayfa bulunamadı | Memur Alarmı', ozet: 'Aradığın sayfa yok.', govde: '<main class="ic" style="padding-block:70px"><h1 style="font-size:36px;margin-bottom:14px">Bu sayfa yok</h1><p>İlan kaldırılmış ya da adres yanlış yazılmış olabilir. <a href="/">Açık ilanlara dön</a></p></main>' });

export function yap(hedef, kok = new URL('..', import.meta.url).pathname, simdi = Date.now()) {
  const oku = (f) => JSON.parse(readFileSync(kok + f, 'utf8'));
  const v = oku('ilanlar.json'), hepsi = [...v.ilanlar, ...oku('arsiv.json').ilanlar];
  mkdirSync(hedef + '/ilan', { recursive: true }); mkdirSync(hedef + '/s', { recursive: true });
  const yaz = (f, x) => writeFileSync(`${hedef}/${f}`, x);
  yaz('index.html', ana(v, oku('takvim.json'), simdi)); yaz('tercih.html', tercih()); yaz('404.html', yok());
  for (const i of hepsi) yaz(`ilan/${i.id}.html`, ilan(i, v.ilanlar, simdi));
  for (const f of readdirSync(kok + 'site/dosya')) copyFileSync(`${kok}site/dosya/${f}`, `${hedef}/s/${f}`);
  yaz('robots.txt', `User-agent: *\nAllow: /\n${ARAMADA ? `Sitemap: ${ADRES}/sitemap.xml\n` : ''}`);
  if (ARAMADA) yaz('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/tercih', ...hepsi.map((i) => '/ilan/' + i.id)].map((x) => `<url><loc>${ADRES}${x}</loc></url>`).join('')}</urlset>\n`);
  return hepsi.length;
}
if (import.meta.url === 'file://' + process.argv[1]) console.log(`Site hazır, ${yap(process.argv[2] || 'yayin')} ilan sayfası`);
