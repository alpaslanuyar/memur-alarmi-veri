// Alım haritası: hangi ilde kaç kadro var, önceki alımlarda kaç kişi alınmış, o ilde kira ve geçim nasıl. Ekrandan bağımsız kurallar; veri site/veri/harita.py ile kurulur.
export const DUZEY = ['Lise', 'Önlisans', 'Lisans'];
export const KIRA = [0, 15000, 17500, 20000, 25000];
export const FIYAT = [['', 'Fark etmez'], ['ucuz', 'Ucuz'], ['orta', 'Ucuz ve orta']];
export const EKONOMI = [['', 'Fark etmez'], ['guclu', 'Güçlü'], ['orta', 'Güçlü ve orta']];
// Sayı yerine herkesin anlayacağı söz: [söz, renk]. Renk g iyi, o orta, k zorlar.
export const kiraSoz = (n) => (n === null ? null : n <= 16000 ? ['Ucuz', 'g'] : n <= 22000 ? ['Orta', 'o'] : ['Pahalı', 'k']);
export const fiyatSoz = (f) => (f < 98 ? ['Ucuz', 'g'] : f < 102 ? ['Orta', 'o'] : ['Pahalı', 'k']);
export const ekonomiSoz = (s) => (s <= 27 ? ['Güçlü', 'g'] : s <= 54 ? ['Orta', 'o'] : ['Zayıf', 'k']);
export function haritaDenetle(v) {
  const n = Number.isInteger, l = Array.isArray;
  if (!v || !l(v.il) || v.il.length !== 81 || v.veri?.length !== 81 || v.cizim?.length !== 81 || !l(v.unvan) || !l(v.eski) || !/^[\d .]+$/.test(v.kutu)) return null;
  if (!v.cizim.every((c) => /^[MZ\d .-]+$/.test(c[0]) && c.slice(1).every(n)) || !v.veri.every((x) => (x[0] === null || x[0] > 0) && x[1] > 0 && x[2] > 0)) return null;
  if (!v.unvan.every((u) => DUZEY[u.d] && typeof u.tam === 'string' && u.kadro > 0 && l(u.g) && u.g.every((x) => v.eski[x[0]] && x[1] >= -1 && x[1] < 81 && x[2] > 0) && (u.bu === null || u.bu.every((x) => v.il[x[0]] && x[1] > 0)))) return null;
  const s = v.veri.map((x, k) => [x[2], k]).sort((a, b) => b[0] - a[0]), sira = []; s.forEach(([, k], i) => { sira[k] = i + 1; });
  return { ...v, sira };
}
// 100 metrekare evin aylık kirası, yüze yuvarlanır. Merkez Bankası bazı illere değer vermez: null.
export const kira = (H, k) => (H.veri[k][0] === null ? null : Math.round(H.veri[k][0]) * 100);
export const secili = (H, d, tam) => H.unvan.filter((u) => u.d === d && (!tam || u.tam === tam));
// Önceki alımlar: { ad, kisi, enAz }. il verilmezse Türkiye geneli.
export const gecmis = (H, l, il = null) => H.eski.map((ad, n) => { const s = l.flatMap((u) => u.g.filter((x) => x[0] === n && (il === null || x[1] === il))); return { ad, kisi: s.reduce((t, x) => t + x[2], 0), enAz: s.length ? Math.min(...s.map((x) => x[3])) : null }; });
export function iller(H, l, { kira: en = 0, fiyat = '', ekonomi = '' } = {}) {
  const var_ = l.length > 0 && l.every((u) => u.bu);
  return H.il.map((ad, k) => {
    const [, f] = H.veri[k], kr = kira(H, k), bu = var_ ? l.reduce((t, u) => t + (u.bu.find((x) => x[0] === k)?.[1] || 0), 0) : null, eski = gecmis(H, l, k).reduce((t, x) => t + x.kisi, 0);
    const uyar = (!en || (kr !== null && kr <= en)) && (!fiyat || f < (fiyat === 'ucuz' ? 98 : 102)) && (!ekonomi || H.sira[k] <= (ekonomi === 'guclu' ? 27 : 54));
    return { k, ad, bu, eski, kadro: bu ?? eski, kira: kr, fiyat: f, gelir: H.veri[k][2], sira: H.sira[k], uyar };
  });
}
// Kadro sayılarını beş eşit kalabalık gruba böler; [alt, üst] aralıkları döner. Harita yalnız kadroya göre boyanır.
export function dilim(l) {
  const v = l.map((x) => x.kadro).filter(Boolean).sort((a, b) => a - b), e = [];
  for (let i = 0; i < 5; i++) { const g = v.slice(Math.round(v.length * i / 5), Math.round(v.length * (i + 1) / 5)).filter((x) => !e.length || x > e.at(-1)[1]); if (g.length) e.push([g[0], g.at(-1)]); }
  return e;
}
export const renkNo = (x, d) => (x.kadro ? d.findIndex(([, u]) => x.kadro <= u) + 1 : 0);
// Haritaya sığması için kısaltılan il adları.
export const KISA = { 'Kahramanmaraş': 'K.Maraş', 'Afyonkarahisar': 'Afyon', 'Şanlıurfa': 'Ş.Urfa', 'Gümüşhane': 'Gümüşh.' };
export const SIRA = [['kadro', 'Kadrosu çok'], ['kira', 'Kirası ucuz'], ['fiyat', 'Hayatı ucuz'], ['ekonomi', 'Ekonomisi güçlü']];
export const sirala = (l, s) => [...l].sort((a, b) => (s === 'kira' ? (a.kira ?? 1e9) - (b.kira ?? 1e9) : s === 'fiyat' ? a.fiyat - b.fiyat : s === 'ekonomi' ? a.sira - b.sira : 0) || b.kadro - a.kadro || a.ad.localeCompare(b.ad, 'tr'));

// ---- Öneri. Geçmişte tek kişilik yerler, çok kişi alanlardan birkaç puan daha yüksekten kapandı (ÖSYM 2024-2025); bu yüzden çok kişi alan öne gelir.
// Şans, puanı o ilde önceki alımların en düşük puanlarıyla karşılaştırır: [söz, renk, sıra]. Yeni sınavın puanları oynayabilir, kesin söz değildir.
export function sans(puan, gec) {
  const l = gec.map((x) => x.enAz).filter(Boolean); if (!puan || !l.length) return null;
  // 2025'te o ile alım yoksa eldeki puan eskidir, "yüksek" denmez.
  const yeni = gec.slice(0, 2).some((x) => x.enAz);
  return yeni && puan >= Math.max(...l) ? ['Şansın yüksek', 'g', 0] : puan >= Math.min(...l) ? ['Şansın var', 'o', 1] : puan >= Math.min(...l) - 1.5 ? ['Zor ama olabilir', 'k', 3] : ['Zor', 'k', 4];
}
export function ilOner(H, l, liste, puan, tek) {
  const pay = { Ucuz: 1.3, Orta: 1, 'Pahalı': 0.7 };
  return liste.filter((x) => x.uyar && x.kadro).map((x) => { const g = gecmis(H, l, x.k); return { ...x, g, sans: tek ? sans(puan, g) : null, deger: Math.sqrt(x.kadro) * (pay[kiraSoz(x.kira)?.[0]] ?? 0.9) }; })
    .filter((x) => (x.sans?.[2] ?? 2) < 3).sort((a, b) => (a.sans?.[2] ?? 2) - (b.sans?.[2] ?? 2) || b.deger - a.deger);
}
const TURLER = ['DEVLET', 'EAH', 'SEHIR', 'ADS', 'ISM', 'TSM', '112', 'DIGER'];
export function ilDenetle(v) {
  const l = Array.isArray, n = Number.isInteger;
  return v && /^[\d .]+$/.test(v.kutu) && l(v.ilce) && v.ilce.every((x) => typeof x[0] === 'string' && /^[Mlz\d .-]+$/.test(x[1]) && x.slice(2).every(n)) && l(v.yer) && v.yer.every((y) => typeof y[0] === 'string' && TURLER.includes(y[1]) && n(y[2]) && y[2] >= -1 && y[2] < v.ilce.length && l(y[3]) && y[3].every((z) => n(z[0]) && z[1] > 0)) ? v : null;
}
// Seçilen kadrolar için ildeki kurumlar, çok kişi alan üstte: { ad, tur, ilce, kadro, l: [[unvan sırası, kişi]] }
export const kurumlar = (I, no) => I.yer.map(([ad, tur, ilce, l]) => { const m = new Map(); for (const z of l) if (no.has(z[0])) m.set(z[0], (m.get(z[0]) || 0) + z[1]); const s = [...m].sort((a, b) => b[1] - a[1]); return { ad, tur, ilce, l: s, kadro: s.reduce((t, z) => t + z[1], 0) }; }).filter((y) => y.kadro).sort((a, b) => b.kadro - a.kadro || a.ad.localeCompare(b.ad, 'tr'));
export const kadroSoz = (n) => (n >= 5 ? ['Çok kişi alıyor', 'g'] : n > 1 ? ['Birkaç kişi alıyor', 'o'] : ['Tek kişilik', 'k']);
// Haritada en yakın iller; yakındaki çok alan ili önermek için.
export const yakin = (H, k, liste) => { const [, x, y] = H.cizim[k]; return liste.filter((z) => z.k !== k && z.kadro).map((z) => ({ ...z, u: Math.hypot(H.cizim[z.k][1] - x, H.cizim[z.k][2] - y) })).sort((a, b) => a.u - b.u).slice(0, 8).sort((a, b) => b.kadro - a.kadro).slice(0, 3); };
