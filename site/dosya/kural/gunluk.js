// "Bugün" bölümü: sana uyan ilanlar. Ekrandan bağımsızdır, testi test/gunluk.test.mjs.
import { durum, ildeMi, kucuk, uyum } from './kural.js';
const GUN = 864e5;
export const gunNo = (d) => Math.floor((new Date(d).getTime() + 3 * 36e5) / GUN); // Türkiye saatiyle gün
// Başvurusu açık olanlar önce, son günü en yakın olan en üstte.
export const sanaUyan = (ilanlar, p, simdi = Date.now()) => ilanlar
   // Engelli ve eski hükümlü kadroları herkese önerilmez, ilan listesinde görünür.
  .filter((i) => !/engelli|hükümlü/i.test(i.unvan) && durum(i, simdi).k !== 'bitti' && uyum(i, p)?.uygun && ildeMi(i, p.iller))
  .sort((a, b) => (durum(a, simdi).k === 'yakin') - (durum(b, simdi).k === 'yakin') || (durum(a, simdi).k === 'yakin' ? new Date(a.bas) - new Date(b.bas) : new Date(a.son) - new Date(b.son)));
// Kaydırmada ilk kart başvurusu açık en büyük alımdır, sonrakiler son gün sırasıyla gelir.
export function kaydirmaSirasi(uyan, n = 6, simdi = Date.now()) {
  const acik = uyan.filter((i) => durum(i, simdi).k === 'acik');
  const buyuk = acik.length ? acik.reduce((a, b) => (b.kadro > a.kadro ? b : a)) : null;
  return (buyuk ? [buyuk, ...uyan.filter((i) => i !== buyuk)] : uyan).slice(0, n);
}
// Öğrenimine uygun kadrolar; bölüm adına benzeyenler önce, sonra düşük puandan yükseğe.
export function tabanSirala(liste, p) {
  const b = kucuk(p.bolum || ''), kok = (ad) => kucuk(ad).split(/[^a-zçğıöşü]+/).some((w) => w.length > 3 && b.includes(w.slice(0, 6)));
  return liste.filter((x) => x[0] === p.seviye).map(([, ad, puan]) => ({ ad, puan, yakin: !!b && kok(ad) })).sort((x, y) => y.yakin - x.yakin || x.puan - y.puan);
}

// Reklam sıklığı: listede her 3, kaydırmalı alanda her 2 ilandan sonra bir. Sonuncudan sonra reklam konmaz.
export const REKLAM_ARA = 3, SLAYT_ARA = 2;
export const reklamSayisi = (adet, n) => Math.max(0, Math.ceil(adet / n) - 1);
// kac: elde olan reklam sayısı. Yetmezse kalan yerler boş bırakılmaz, ilanlar bitişik durur.
export const araya = (l, n, kac = Infinity) => l.flatMap((x, k) => { const sira = (k + 1) / n - 1; return Number.isInteger(sira) && k + 1 < l.length && sira < kac ? [x, { id: `reklam-${sira}`, reklam: true, sira }] : [x]; });
