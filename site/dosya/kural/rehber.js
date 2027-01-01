// Tercih rehberi: kişi bölümünü seçer, açık kadrolar o ilanın verisinden bulunur. Ekrandan bağımsız kurallar.
import { ILLER, kucuk, resmiLink, sade } from './kural.js';

export const TUR = { DEVLET: 'Devlet hastanesi', EAH: 'Eğitim ve araştırma', SEHIR: 'Şehir hastanesi', ADS: 'Ağız ve diş', ISM: 'Sağlık müdürlüğü', TSM: 'Toplum sağlığı', 112: '112', DIGER: 'Diğer' };
const metin = (s) => typeof s === 'string' && s.length > 0;
const yerGecerli = (y) => Array.isArray(y) && [y[0], y[1], y[2], y[3]].every(metin) && ILLER.includes(y[3]) && y[4] > 0 && Array.isArray(y[5]) && y[5].every(metin)
  && (y.length === 6 || (Array.isArray(y[6]) && y[6].every((g) => metin(g?.[0]) && g[1] > 0 && g[2] > 0) && typeof y[7] === 'number'));
export function rehberDenetle(v) {
  if (!v || !metin(v.ilan) || isNaN(new Date(v.guncelleme)) || !(v.enFazla > 0) || !resmiLink(v.site) || !resmiLink(v.kaynak)) return null;
  if (!Array.isArray(v.bolumler) || !v.bolumler.every((b) => metin(b?.ad) && metin(b.duzey) && metin(b.kod)) || !Array.isArray(v.unvanlar)) return null;
  // Kurum listesinde tek bozuk satır bile varsa o dosya kullanılmaz: eksik liste yanlış tercihe yol açar.
  return v.unvanlar.every((u) => metin(u?.duzey) && metin(u.ad) && metin(u.tam) && u.kadro > 0 && metin(u.puan) && (u.yer === undefined || (Array.isArray(u.yer) && u.yer.every(yerGecerli)))) ? v : null;
}
const yerYap = (u, y) => ({ kod: y[0], kurum: y[1], tur: y[2], il: y[3], kadro: y[4], nitelik: y[5], gecmis: y[6] || [], tahmin: u.tahmin ? y[7] : undefined, az: y[8] === 'il', unvan: u.ad });
// Seçim: { duzey, bolum: { ad, kod } } ya da { duzey, unvan: tam ad }. Hemşire iki düzeyde de var, bu yüzden düzey hep birlikte bakılır.
export function acikKadrolar(r, s) {
  const u = r.unvanlar.filter((x) => x.duzey === s.duzey && (s.bolum ? x.yer?.some((y) => y[5].includes(s.bolum.kod)) : x.tam === s.unvan));
  const yerler = u.flatMap((x) => (x.yer || []).filter((y) => !s.bolum || y[5].includes(s.bolum.kod)).map((y) => yerYap(x, y)));
  return { unvanlar: u, yerler, kadro: s.bolum ? yerler.reduce((t, y) => t + y.kadro, 0) : u.reduce((t, x) => t + x.kadro, 0), listeVar: u.some((x) => x.yer), tahminVar: yerler.some((y) => y.tahmin), puan: u[0]?.puan || '' };
}
export const bolumBul = (r, duzey, ara) => { const q = sade(ara); return q ? r.bolumler.filter((b) => b.duzey === duzey && sade(b.ad).includes(q)).sort((a, b) => sade(b.ad).startsWith(q) - sade(a.ad).startsWith(q) || a.ad.localeCompare(b.ad, 'tr')) : []; };
export const puanOku = (p) => { const n = parseFloat(String(p || '').replace(',', '.')); return n >= 50 && n <= 100 ? n : 0; };
export function kurumAra(yerler, { ara = '', iller = [], tur = '', sira = 'kadro' }) {
  const q = kucuk(ara.trim());
  return yerler.filter((y) => (!iller.length || iller.includes(y.il)) && (!tur || y.tur === tur) && (!q || kucuk(`${y.kurum} ${y.il} ${y.kod} ${y.unvan}`).includes(q)))
    .sort((a, b) => (sira === 'tahmin' ? (a.tahmin ?? 999) - (b.tahmin ?? 999) : sira === 'il' ? a.il.localeCompare(b.il, 'tr') : 0) || b.kadro - a.kadro || a.kurum.localeCompare(b.kurum, 'tr'));
}

const agirlik = (y) => Math.sqrt(y.kadro) + (y.az ? 0 : 1);
const saglam = (y) => !y.az && y.kadro >= 4;
function sec(adaylar, n, iller, tamamla) {
  const al = [], var_ = new Set(), koy = (y) => { if (al.length < n && !var_.has(y.kod)) { var_.add(y.kod); al.push(y); } };
  if (iller.length) { adaylar.filter((y) => iller.includes(y.il)).forEach(koy); if (!tamamla) return al; } else {
    const say = {};
    for (const y of adaylar) if ((say[y.il] || 0) < 3) { say[y.il] = (say[y.il] || 0) + 1; koy(y); } // aynı ilden önce en çok 3
  }
  adaylar.forEach(koy);
  return al;
}
export const GRUP = [['dene', 'Önce bunları dene', 8], ['hedef', 'Asıl hedefin', 12], ['guvenli', 'Daha güvenli yerler', 10]];
export function oner(yerler, puan, { iller = [], tamamla = true, enFazla = 30 } = {}) {
  const sirali = [...yerler].sort((a, b) => agirlik(b) - agirlik(a)), t = sirali.filter((y) => y.tahmin);
  if (!t.length) return { tur: 'kadro', liste: sec([...yerler].sort((a, b) => b.kadro - a.kadro), enFazla, iller, tamamla) };
  const s = Math.round(puan * 100), e = (y) => Math.round(y.tahmin * 100);
  if (t.every((y) => e(y) > s)) return { tur: 'alti', liste: sec([...t].sort((a, b) => e(a) - e(b) || agirlik(b) - agirlik(a)), enFazla, iller, tamamla) };
  const g = {
    dene: t.filter((y) => e(y) > s && e(y) <= s + 100),
    hedef: t.filter((y) => e(y) > s - 100 && e(y) <= s),
    guvenli: t.filter((y) => e(y) <= s - 100).sort((a, b) => saglam(b) - saglam(a) || agirlik(b) - agirlik(a)),
  };
  const l = Object.fromEntries(GRUP.map(([k, , n]) => [k, sec(g[k], n, iller, tamamla)]));
  // Yüksek puanda ilk iki grup boş kalabilir; kalan yer güvenli kurumlarla dolar.
  l.guvenli = sec(g.guvenli, enFazla - l.dene.length - l.hedef.length > 10 ? enFazla - l.dene.length - l.hedef.length : 10, iller, tamamla);
  return { tur: 'tahmin', ...l, liste: [...l.dene, ...l.hedef, ...l.guvenli] };
}

// Tercih listesi ilanın verisinden bağımsız saklanır: ilan kalksa da kişinin listesi okunur.
const ozet = (y) => ({ kod: y.kod, kurum: y.kurum, il: y.il, kadro: y.kadro, unvan: y.unvan });
export function ekle(liste, yerler, enFazla) {
  const yeni = yerler.filter((y) => !liste.some((x) => x.kod === y.kod)).map(ozet), bos = Math.max(0, enFazla - liste.length);
  return { liste: [...liste, ...yeni.slice(0, bos)], sigmayan: Math.max(0, yeni.length - bos) };
}
export function tasi(liste, a, b) { const l = [...liste], [x] = l.splice(a, 1); l.splice(Math.max(0, Math.min(l.length, b)), 0, x); return l; }
export const listeMetni = (l) => l.map((y, n) => `${n + 1}. ${y.kod} ${y.kurum}, ${y.il}`).join('\n');
const kac = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const listeHtml = (baslik, l) => `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><style>@page{margin:16mm}body{font-family:sans-serif;color:#0B1B4A;font-size:12pt}h1{font-size:18pt}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6pt 4pt;border-bottom:1px solid #C3D0EA}tr{page-break-inside:avoid}</style></head><body><h1>${kac(baslik)}</h1><table><tr><th>Sıra</th><th>ÖSYM kodu</th><th>Kurum</th><th>İl</th><th>Kadro</th></tr>${l.map((y, n) => `<tr><td>${n + 1}</td><td>${kac(y.kod)}</td><td>${kac(y.kurum)}</td><td>${kac(y.il)}</td><td>${y.kadro}</td></tr>`).join('')}</table><p>Göndermeden önce ÖSYM kılavuzunu kontrol et. Memur Alarmı resmi kurum uygulaması değildir.</p></body></html>`;
