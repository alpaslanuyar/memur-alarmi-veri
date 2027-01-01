// Takip edilen ilanda ne değişti. iz: ilanın telefonda en son görülen hali. Ekrandan bağımsızdır.
import { saat, sayi, tarih } from './kural.js';
export const iz = (i) => ({ bas: i.bas, son: i.son, kadro: i.kadro, min: i.min, sart: i.sart, iptal: i.iptal === true });
const an = (d) => `${tarih(d)}, ${saat(d)}`;
export function degisim(e, i) {
  const y = iz(i), l = [];
  if (y.iptal && !e.iptal) return ['İlan iptal edildi'];
  if (new Date(y.son) > new Date(e.son)) l.push(`Son gün uzadı: ${an(y.son)}`);
  else if (new Date(y.son) < new Date(e.son)) l.push(`Son gün öne alındı: ${an(y.son)}`);
  if (new Date(y.bas).getTime() !== new Date(e.bas).getTime()) l.push(`Başlangıç değişti: ${an(y.bas)}`);
  if (y.kadro !== e.kadro) l.push(`Alınacak kişi ${sayi(e.kadro)} iken ${sayi(y.kadro)} oldu`);
  if (y.min !== e.min) l.push(`En az puan ${e.min} iken ${y.min} oldu`);
  if (JSON.stringify(y.sart) !== JSON.stringify(e.sart)) l.push('Şartlar güncellendi');
  return l;
}
// Takip edilenleri listeyle karşılaştırır; değişiklik yoksa null döner.
export function izle(kisi, ilanlar, simdi = Date.now()) {
  const izler = { ...kisi.iz }, degisti = { ...kisi.degisti }; let fark = false;
  for (const i of ilanlar) {
    if (!kisi.takip.includes(i.id) && !kisi.basvuru.includes(i.id)) continue;
    const e = izler[i.id], l = e ? degisim(e, i) : [];
    if (!e || JSON.stringify(e) !== JSON.stringify(iz(i))) { izler[i.id] = iz(i); fark = true; }
    if (l.length) degisti[i.id] = { l, zaman: simdi };
  }
  return fark ? { iz: izler, degisti } : null;
}
