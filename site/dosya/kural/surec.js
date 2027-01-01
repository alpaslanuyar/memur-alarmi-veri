// Başvuru takibi: başvurdun, sınav listesi, sınav, sonuç. Ekrandan bağımsızdır.
import { gunNo } from './gunluk.js';
export const ADIM = ['Başvurdun', 'Liste', 'Sınav', 'Sonuç'];
// kayit: { adim: 0-3, sinav: 'YYYY-AA-GG', bitti: 'kazandı' | 'olmadı' } Sınav günü ilanda varsa oradan gelir.
export function surec(i, k, simdi = Date.now()) {
  const adim = k?.adim || 0, gun = k?.sinav || i.sinav || null, kalan = gun ? gunNo(gun) - gunNo(simdi) : null;
  if (k?.bitti) return { adim: 4, t: k.bitti === 'kazandı' ? 'Kazandın, tebrikler' : 'Bu kez olmadı, yeni ilanlara bak' };
  if (adim === 0) return { adim: 1, gun, kalan, t: 'Sınava girecekler listesi bekleniyor' };
  if (adim === 1) return { adim: 2, gun, kalan, t: kalan === null ? 'Sınav günün belli olunca yaz' : kalan > 0 ? `Sınava ${kalan} gün kaldı` : kalan === 0 ? 'Sınavın bugün, başarılar' : 'Sınav günü geçti' };
  return { adim: 3, t: 'Sonuç bekleniyor' };
}
