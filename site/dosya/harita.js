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
