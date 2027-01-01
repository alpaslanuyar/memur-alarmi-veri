// Hem siteyi kuran yap.mjs hem de tarayıcı kullanır: ilanı HTML'e çeviren ortak parçalar.
export const E = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const K = (x) => x.toLocaleLowerCase('tr-TR');
export const S = (x) => Number(x).toLocaleString('tr-TR');
const TZ = 'Europe/Istanbul';
export const F = (d, o) => new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, ...o }).format(new Date(d));
export const G = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: TZ });
export const gun = (d) => F(d, { day: 'numeric', month: 'long' });
export const gunYil = (d) => F(d, { day: 'numeric', month: 'long', year: 'numeric' });
export const saat = (d) => F(d, { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
export const fark = (g, simdi) => Math.round((Date.parse(g) - Date.parse(G(simdi))) / 864e5);
export const kalan = (son, simdi) => {
  if (new Date(son) <= simdi) return 'süresi doldu';
  const n = fark(G(son), simdi);
  return n <= 0 ? 'bugün bitiyor' : n === 1 ? 'yarın bitiyor' : n + ' gün kaldı';
};
export const guvenli = (u) => { try { const a = new URL(u); return a.protocol === 'https:' ? a.href : '#'; } catch { return '#'; } };

export const acikMi = (i, simdi) => !i.iptal && new Date(i.son) > simdi;
export const sirala = (l) => [...l].sort((a, b) => new Date(a.son) - new Date(b.son) || b.kadro - a.kadro);
export const kpss = (i) => i.kpss === 'istenmiyor' ? 'KPSS yok' : /^P\d/.test(i.kpss) ? 'KPSS ' + i.kpss : i.kpss === 'önlisans' ? 'Önlisans KPSS puanı' : 'KPSS: ' + i.kpss;
const yer = (i) => !i.iller ? '' : i.iller.length > 3 ? i.iller.length + ' il' : i.iller.join(', ');

export const DUZEYLER = ['Hepsi', 'İlköğretim', 'Lise', 'Önlisans', 'Lisans', 'KPSS istemeyen'];
export const BOS = { ara: '', il: '', duzey: 'Hepsi', gun: '' };
export const suz = (ilanlar, d, simdi) => {
  const q = K(d.ara.trim());
  return sirala(ilanlar.filter((i) => acikMi(i, simdi)
    && (!q || K([i.kurum, i.unvan, i.statu, ...i.sart, ...i.dagilim.map((x) => x[0])].join(' ')).includes(q))
    && (!d.il || i.iller?.includes(d.il) || i.iller?.includes('Türkiye geneli'))
    && (d.duzey === 'Hepsi' || (d.duzey === 'KPSS istemeyen' ? i.kpss === 'istenmiyor' : i.seviye.includes(d.duzey)))
    && (!d.gun || G(i.son) === d.gun)));
};

export const satir = (i, alt) => `<a class="sat" href="/ilan/${E(i.id)}"><strong>${E(i.kurum)}</strong><em>${S(i.kadro)}<small>kişi</small></em><span>${E(i.unvan)}</span><span>${alt ?? [yer(i), i.seviye.join(', '), kpss(i)].filter(Boolean).map(E).join(', ')}</span></a>`;

// Ana sayfanın değişen parçaları. d: seçili süzme.
export function anaSayfa(ilanlar, d, simdi) {
  const acik = ilanlar.filter((i) => acikMi(i, simdi)), hepsi = suz(ilanlar, { ...d, gun: '' }, simdi), liste = d.gun ? suz(ilanlar, d, simdi) : hepsi;
  const say = {}, bugun = Date.parse(G(simdi)), gruplar = new Map();
  for (const i of hepsi) say[G(i.son)] = (say[G(i.son)] || 0) + 1;
  for (const i of liste) gruplar.set(G(i.son), [...(gruplar.get(G(i.son)) || []), i]);
  const enCok = Math.max(1, ...Object.values(say));
  return {
    baslik: `${S(acik.length)} açık ilan, ${S(acik.reduce((t, i) => t + i.kadro, 0))} kişilik alım`,
    duzey: DUZEYLER.map((x) => `<button type="button" aria-pressed="${x === d.duzey}">${x}</button>`).join(''),
    gunler: Array.from({ length: 42 }, (_, k) => {
      const t = new Date(bugun + k * 864e5), g = t.toISOString().slice(0, 10), n = say[g] || 0, no = t.getUTCDate();
      return `<button type="button" data-g="${g}"${n ? '' : ' disabled'} aria-pressed="${g === d.gun}" aria-label="${gun(t)}, ${n} ilan">${n ? `<b>${n}</b>` : ''}<i style="height:${n ? Math.round(8 + n / enCok * 92) : 2}px"></i><span>${no}<br>${k === 0 || no === 1 ? F(t, { month: 'short' }) : ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'][t.getUTCDay()]}</span></button>`;
    }).join(''),
    sayi: `${S(liste.length)} ilan, ${d.gun ? 'son günü ' + gun(d.gun) : 'son günü yakın olan üstte'}`,
    suzuldu: !!(d.ara || d.il || d.gun || d.duzey !== 'Hepsi'),
    liste: liste.length
      ? [...gruplar].map(([g, l]) => `<section class="grup"><h2>${gun(g)}<small class="${fark(g, simdi) <= 3 ? 'acil' : ''}">${F(g, { weekday: 'long' })}, ${kalan(l[0].son, simdi)}</small></h2><div>${l.map((i) => satir(i)).join('')}</div></section>`).join('')
      : '<div class="bos"><h2>Bu süzmeye uyan ilan yok</h2><p>Başka bir il ya da düzey seç, aradığın kelimeyi kısalt.</p></div>',
  };
}
