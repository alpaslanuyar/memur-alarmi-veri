// Geçmiş yerleştirmelerde düşük puanla dolan kadrolar. Kaynak ÖSYM'nin en küçük puan tabloları, dosya data/puanlar.json.
// liste satırı: [yıl, yerleştirme no, düzey, kurum, il ya da -1, unvan, yerleşen kişi, en küçük puan]
import { kucuk } from './kural.js';
export const ESIK = [["60'a kadar", 61], ["65'e kadar", 66], ["70'e kadar", 70]];
export const esikBul = (puan) => { const n = parseFloat(String(puan || '').replace(',', '.')), k = ESIK.findIndex(([, e]) => (n >= 50 ? n : 70) < e); return k < 0 ? 2 : k; };
export function puanDenetle(v) {
  const s = (x) => Array.isArray(x) && x.length > 0 && x.every((y) => typeof y === 'string'), n = Number.isInteger;
  if (!v || Number.isNaN(Date.parse(v.guncelleme)) || ![v.duzey, v.kurum, v.il, v.unvan].every(s) || !Array.isArray(v.enAz) || !v.enAz.length || !Array.isArray(v.liste)) return null;
  const l = v.liste.filter((x) => Array.isArray(x) && x.length === 8 && n(x[0]) && v.duzey[x[2]] && v.kurum[x[3]] && (x[4] === -1 || v.il[x[4]]) && v.unvan[x[5]] && x[6] > 0 && x[7] >= 40 && x[7] < 70);
  return l.length ? { ...v, liste: l } : null;
}
// Unvana göre toplar, en düşük puanla dolan üstte durur. ilkYil verilirse daha eski yıllar alınmaz.
export const sonYil = (v) => v.liste.reduce((t, x) => Math.max(t, x[0]), 0);
export function puanAra(v, duzey, esik, ara = '', ilkYil = 0) {
  const no = v.duzey.indexOf(duzey), k = kucuk(ara.trim()).split(/\s+/).filter(Boolean), g = new Map();
  for (const x of v.liste) {
    if (x[2] !== no || x[7] >= esik || x[0] < ilkYil) continue;
    const r = { yil: x[0], kurum: v.kurum[x[3]], il: x[4] < 0 ? '' : v.il[x[4]], kisi: x[6], puan: x[7] }, u = v.unvan[x[5]], metin = kucuk(`${u} ${r.kurum} ${r.il}`);
    if (!k.every((y) => metin.includes(y))) continue;
    if (!g.has(u)) g.set(u, { unvan: u, kisi: 0, enAz: 100, son: 0, satir: [] });
    const a = g.get(u); a.kisi += r.kisi; a.enAz = Math.min(a.enAz, r.puan); a.son = Math.max(a.son, r.yil); a.satir.push(r);
  }
  for (const a of g.values()) a.satir.sort((x, y) => x.puan - y.puan || y.yil - x.yil);
  return [...g.values()].sort((a, b) => a.enAz - b.enAz || b.son - a.son);
}
// Bu puanla bugün başvurulabilecek açık ilanlar. Taban puanı yazmayanlar alınmaz, çünkü yetip yetmeyeceği bilinmez.
export const acikOlan = (ilanlar, duzey, esik, simdi = Date.now()) => ilanlar.filter((i) => !i.iptal && new Date(i.son).getTime() > simdi && (i.grup || i.seviye.map((s) => ({ seviye: s, min: i.min }))).some((g) => g.seviye === duzey && (i.kpss === 'istenmiyor' || (g.min > 0 && g.min < esik)))).sort((a, b) => new Date(a.son) - new Date(b.son));
