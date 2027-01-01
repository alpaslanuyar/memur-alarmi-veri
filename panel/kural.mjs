// Panelden gelen ilanı denetleyip listeye işler. Ağ yok, yalnızca veri; kontrol.py ve uygulamanın kurallarıyla aynı sonucu verir.
import { denetle, ILLER, izinliLink, resmiLink } from '../site/dosya/kural/kural.js';
import { KONULAR, kotuLink, yaziGecerli } from '../site/dosya/yazi.js';
import { adresDuzelt, aramaOku, kodDuzelt, MOTOR } from '../site/arama.mjs';

export const SEVIYE = ['İlköğretim', 'Lise', 'Önlisans', 'Lisans'];
export const KIME = ['herkes', 'ilkogretim', 'lise', 'onlisans', 'lisans'];
export class Hata extends Error {} // mesajı panelde aynen gösterilir
const dur = (m) => { throw new Hata(m); };
const temiz = (x, n = 200) => { const s = String(x ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim(); return s.length > n ? dur(`"${s.slice(0, 30)}…" çok uzun, en fazla ${n} harf olabilir.`) : s; };
const satirlar = (x, n, harf) => { const l = (Array.isArray(x) ? x : []).map((s) => temiz(s, harf)).filter(Boolean); return l.length > n ? dur(`En fazla ${n} satır yazabilirsin.`) : l; };
const zaman = (x, ad) => (/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(x ?? '') && !isNaN(new Date(x + ':00+03:00')) ? x + ':00+03:00' : dur(`${ad} boş ya da hatalı.`));
const tr = (d, o) => new Date(d).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul', ...o });
const sade = (x) => x.toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, (c) => 'cgiosuaiu'['çğıöşüâîû'.indexOf(c)]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esit = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const yaz = ({ ilanlar, ...ust }) => `${JSON.stringify(ust).slice(0, -1)},"ilanlar":[\n${ilanlar.map((i) => JSON.stringify(i)).join(',\n')}\n]}\n`;
const simdiYaz = (t) => tr(t).replace(' ', 'T') + '+03:00';
const ILAD = Object.fromEntries(ILLER.map((x) => [x.toLocaleLowerCase('tr-TR'), x]));

// v: ilanlar.json, g: formdan gelen, g.id varsa düzenleme. { v, i } döndürür, v değişmez.
export function ilanYaz(v, g, simdi = Date.now()) {
  const eski = g.id ? v.ilanlar.find((i) => i.id === g.id) ?? dur('Bu ilan listede yok, sayfayı yenile.') : null;
  const i = { kurum: temiz(g.kurum, 120) || dur('Kurum boş.'), unvan: temiz(g.unvan, 160) || dur('Unvan boş.'), kadro: Number(g.kadro), statu: temiz(g.statu, 60) || dur('Statü boş.') };
  if (!Number.isInteger(i.kadro) || i.kadro < 1 || i.kadro > 200000) dur('Kontenjan 1 ya da daha büyük bir sayı olmalı.');
  i.seviye = SEVIYE.filter((x) => g.seviye?.includes(x)); if (!i.seviye.length) dur('Öğrenim düzeyi seçilmedi.');
  i.kpss = temiz(g.kpss, 60) || dur('KPSS puan türü boş.'); i.min = Number(g.min || 0);
  if (!(i.min >= 0 && i.min <= 100)) dur('En az puan 0 ile 100 arasında olmalı.');
  if (i.kpss === 'istenmiyor' && i.min) dur('KPSS istenmiyorsa en az puan boş kalmalı.');
  i.bas = zaman(g.bas, 'Başvuru başlangıcı'); i.son = zaman(g.son, 'Son gün');
  if (new Date(i.bas) >= new Date(i.son)) dur('Son gün, başlangıçtan sonra olmalı.');
  if (!eski && new Date(i.son).getTime() <= simdi) dur('Bu ilanın süresi dolmuş, eklenmez.');
  const dag = satirlar(g.dagilim, 100, 160).map((s) => { const m = /^(.+?)\s*[:=]\s*(\d+)$/.exec(s); return m && +m[2] > 0 ? [m[1], +m[2]] : dur(`Dağılım satırı "${s}" yanlış. "Zabıta Memuru: 45" gibi yaz.`); });
  i.dagilim = dag.length ? dag : [[i.unvan, i.kadro]];
  const top = i.dagilim.reduce((t, d) => t + d[1], 0); if (top !== i.kadro) dur(`Dağılımın toplamı ${top}, kontenjan ${i.kadro}. İkisi aynı olmalı.`);
  i.sart = satirlar(g.sart, 40, 400); if (!i.sart.length) dur('En az bir şart yaz.');
  i.adim = satirlar(g.adim, 3, 200);
  if (!i.adim.length) i.adim = ['Resmî ilanı baştan sona oku', 'Belgelerini hazırla', 'Son günü beklemeden başvuruyu tamamla'];
  if (i.adim.length !== 3) dur('Başvuru adımları üç satır olmalı ya da hepsi boş kalmalı.');
  i.kaynak = temiz(g.kaynak, 500); i.basvuru = temiz(g.basvuru, 500) || i.kaynak;
  // Haber sitesi yalnızca robotun eklediği eski kayıtta kalabilir, panelden yenisi yazılmaz.
  if (!(resmiLink(i.kaynak) || (eski?.kaynak === i.kaynak && izinliLink(i.kaynak)))) dur('Resmî ilanın linki .gov.tr, .bel.tr, .edu.tr ya da .pol.tr olmalı.');
  if (!resmiLink(i.basvuru)) dur('Başvuru sayfası .gov.tr, .bel.tr, .edu.tr ya da .pol.tr olmalı.');
  i.kaynakAd = eski && eski.kaynak === i.kaynak ? eski.kaynakAd : i.kurum;
  const iller = satirlar(g.iller, 82, 40).map((x) => (x.toLocaleLowerCase('tr-TR') === 'türkiye geneli' ? 'Türkiye geneli' : ILAD[x.toLocaleLowerCase('tr-TR')] ?? dur(`"${x}" il adı değil.`)));
  const sinav = temiz(g.sinav, 10); if (sinav && (!/^20\d\d-\d\d-\d\d$/.test(sinav) || isNaN(new Date(sinav)))) dur('Sınav günü hatalı.');

  let y;
  if (eski) {
    y = { ...eski, ...i };
    for (const [k, x] of [['iller', iller.length && iller], ['sinav', sinav], ['tur', g.iskur && 'iskur']]) { if (x) y[k] = x; else delete y[k]; }
    if (eski.rehber && y.kadro !== eski.kadro) dur('Bu ilanın tercih rehberi var, kontenjanı panelden değişmez. Claude’a yaz, rehberle birlikte değişsin.');
    // Ayrıntılı eşleştirme eski şartlara göreydi: puan birlikte taşınır, öğrenim değiştiyse kaldırılır ("resmî ilandan kontrol et" yazar).
    if (y.grup && !esit([...eski.seviye].sort(), [...y.seviye].sort())) delete y.grup;
    else if (y.grup && y.min !== eski.min) y.grup = y.grup.map((x) => (x.min === eski.min ? { ...x, min: y.min } : x));
    if (esit(y, eski)) dur('Hiçbir şey değişmedi.');
  } else {
    if (v.ilanlar.some((x) => !x.iptal && sade(x.kurum) === sade(i.kurum) && sade(x.unvan) === sade(i.unvan) && new Date(x.son).getTime() === new Date(i.son).getTime())) dur('Bu ilan listede zaten var.');
    const t = tr(simdi);
    y = { id: `${sade(i.kurum).slice(0, 40)}-${sade(i.unvan).slice(0, 30)}-${Math.floor(simdi / 1000).toString(36)}`.replace(/-+/g, '-'), eklenme: t.slice(0, 10), eklenmeSaat: t.slice(11, 16), ...i, ...(iller.length ? { iller } : {}), ...(sinav ? { sinav } : {}), ...(g.iskur ? { tur: 'iskur' } : {}) };
  }
  if (!denetle({ guncelleme: v.guncelleme, ilanlar: [y] })) dur('İlan uygulamanın denetiminden geçmedi, alanları kontrol et.');
  const s = { ...v, guncelleme: simdiYaz(simdi), ilanlar: eski ? v.ilanlar.map((x) => (x === eski ? y : x)) : [...v.ilanlar, y] };
  if (!eski && g.beklenen) { if (!v.beklenen?.some((b) => b.id === g.beklenen)) dur('Beklenen alım bulunamadı.'); s.beklenen = v.beklenen.map((b) => (b.id === g.beklenen ? { ...b, ilan: y.id } : b)); }
  return { v: s, i: y };
}
export function iptalYaz(v, { id, iptal }, simdi = Date.now()) {
  const e = v.ilanlar.find((i) => i.id === id) ?? dur('Bu ilan listede yok, sayfayı yenile.');
  if (!!e.iptal === !!iptal) dur(iptal ? 'Bu ilan zaten iptal edilmiş.' : 'Bu ilan iptal edilmemiş.');
  const { iptal: _, ...i } = e, y = iptal ? { ...i, iptal: true } : i;
  return { v: { ...v, guncelleme: simdiYaz(simdi), ilanlar: v.ilanlar.map((x) => (x === e ? y : x)) }, i: y };
}
// Blog: yazilar.json. Yeni yazı en üste eklenir, adresi sonradan değişmez.
export const yazilariYaz = (v) => `{"yazilar":[\n${v.yazilar.map((y) => JSON.stringify(y)).join(',\n')}\n]}\n`;
export function yaziYaz(v, g, simdi = Date.now()) {
  const eski = g.id ? v.yazilar.find((y) => y.id === g.id) ?? dur('Bu yazı listede yok, sayfayı yenile.') : null, bugun = tr(simdi).slice(0, 10);
  const y = { baslik: temiz(g.baslik, 110) || dur('Başlık boş.'), ozet: temiz(g.ozet, 220) || dur('Özet boş.'), konu: KONULAR.includes(g.konu) ? g.konu : dur('Konu seçilmedi.'), govde: String(g.govde ?? '').replace(/\r/g, '').replace(/[^\P{Cc}\n]|\p{Cf}/gu, '').replace(/\n{3,}/g, '\n\n').trim() };
  if (y.govde.length < 200) dur('Yazı çok kısa, en az 200 harf yaz.');
  if (y.govde.length > 20000) dur('Yazı çok uzun, en fazla 20.000 harf olabilir.');
  const k = kotuLink(y.govde); if (k !== undefined) dur(`"${k.slice(0, 60)}" linki açılmaz. Yalnızca resmî siteler, izinli haber siteleri ve / ile başlayan kendi sayfalarımız olur.`);
  let s;
  if (eski) { s = { ...eski, ...y }; if (esit(s, eski)) dur('Hiçbir şey değişmedi.'); if (eski.tarih !== bugun) s.guncel = bugun; }
  else { const a = sade(y.baslik).slice(0, 80).replace(/-$/, '') || 'yazi'; let id = a, n = 2; while (v.yazilar.some((x) => x.id === id)) id = `${a}-${n++}`; s = { id, ...y, tarih: bugun, saat: tr(simdi).slice(11, 16) }; }
  if (!yaziGecerli(s)) dur('Yazı denetimden geçmedi, alanları kontrol et.');
  return { v: { yazilar: eski ? v.yazilar.map((x) => (x === eski ? s : x)) : [s, ...v.yazilar] }, i: s };
}
// Günlük yazıyı hazırlayan zamanlanmış görev çalışmadan önce bu ayara bakar.
export const ayarYaz = (v, { yapayBlog }) => (typeof yapayBlog !== 'boolean' ? dur('Ayar hatalı.') : { v: { ...v, yapayBlog }, i: { yapayBlog } });
// Site üyeliği. Açılınca tercih robotu giriş ister; Google anahtarı yoksa panel.mjs açtırmaz.
export const uyelikAc = (v, { ac }) => (typeof ac !== 'boolean' ? dur('Ayar hatalı.') : { v: { ...v, uyelik: ac }, i: { uyelik: ac } });
// Arama motorları. Alan adı olmadan hiçbiri açılmaz (arama.mjs). anahtar, Bing ve Yandex'e sayfa bildirirken kullanılır, bir kez üretilir.
export function aramaYaz(v, g) {
  const ham = String(g.adres ?? '').trim(), adres = adresDuzelt(ham), kod = {};
  if (ham && !adres) dur('Alan adını memuralarmi.com gibi yaz. Ücretsiz workers.dev adresi kullanılamaz.');
  for (const k of ['google', 'bing', 'yandex']) { const x = kodDuzelt(g.kod?.[k]); if (x === null) dur('Doğrulama kodunda yalnızca harf, rakam ve tire olabilir.'); kod[k] = x; }
  if (MOTOR.some((k) => typeof g[k] !== 'boolean')) dur('Ayar hatalı.');
  if (!adres && MOTOR.some((k) => g[k])) dur('Önce alan adını yaz. Alan adı olmadan arama motorları açılamaz.');
  const arama = { adres, ...Object.fromEntries(MOTOR.map((k) => [k, g[k]])), kod, anahtar: aramaOku(v).anahtar || crypto.randomUUID().replace(/-/g, '') };
  return { v: { ...v, arama }, i: arama };
}
export function yaziSil(v, { id }) {
  const y = v.yazilar.find((x) => x.id === id) ?? dur('Bu yazı listede yok, sayfayı yenile.');
  return { v: { yazilar: v.yazilar.filter((x) => x !== y) }, i: y };
}
export function bildirimYaz(g) {
  const baslik = temiz(g.baslik, 60), metin = temiz(g.metin, 240);
  if (!baslik || !metin) dur('Başlık ve mesaj boş olamaz.');
  if (!KIME.includes(g.kime)) dur('Kime gideceği seçilmedi.');
  return { ne: 'kendi-mesajim', baslik, metin, kime: g.kime };
}
