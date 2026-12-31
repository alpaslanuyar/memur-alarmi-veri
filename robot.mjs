// Kariyer Kapısı'nın resmî ilan akışına bakar, yeni ilan görürse telefonlara bildirim gönderir. .github/workflows/robot.yml çalıştırır.
// Akışta son gün, kadro ve şartlar yazmaz; ilanın ayrıntısı ilanlar.json'a sonradan, resmî metinden eklenir.
//   node robot.mjs tara yeni.json     duyuru.json'u günceller, bildirilecekleri yeni.json'a yazar
//   node robot.mjs bildir yeni.json   bildirimleri gönderir
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gonder } from './bildir.mjs';

const AKIS = 'https://kariyerkapisi.gov.tr/rss';
const COK = 15; // Bir seferde bundan fazlası yeni görünüyorsa site değişmiştir; kaydedilir ama bildirilmez.
const GUN = 86400000;
export const gunNo = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
const gun = (d) => new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long' }).format(new Date(d));
export const kucuk = (x) => x.toLocaleLowerCase('tr-TR');
const kisalt = (x, n) => (x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x);
const HARF = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
export const coz = (x) => x.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  .replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(lt|gt|quot|apos|amp));/gi, (_, o, h, a) => (a ? HARF[a.toLowerCase()] : String.fromCodePoint(Math.min(o ? +o : parseInt(h, 16), 0x10ffff))))
  .replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();

// Tamamı büyük harfli kurum adını okunur yapar: "İNÖNÜ ÜNİVERSİTESİ" -> "İnönü Üniversitesi". Kısaltmalara dokunmaz.
const KISALTMA = new Set(['TCDD', 'DHMİ', 'TİKA', 'SPK', 'BDDK', 'TRT', 'TÜBİTAK', 'TÜİK', 'TSE', 'PTT', 'MTA', 'TKİ', 'TTK', 'TPAO', 'BOTAŞ', 'TEİAŞ', 'TEDAŞ', 'EÜAŞ', 'TMO', 'ÖSYM', 'YÖK', 'SGK', 'KGM', 'DSİ', 'MSB', 'AFAD', 'KOSGEB', 'RTÜK', 'EPDK', 'BTK', 'TMSF', 'KVKK', 'İKA', 'A.Ş.', 'T.C.', 'ARFF']);
// Listede kısa adıyla duran kurumlar. Hem bildirim kısa olur hem listedeki ilanla eşleşir.
const KISA = [[/devlet demiryolları taşımacılık|tcdd taşımacılık/, 'TCDD Taşımacılık'], [/devlet demiryolları/, 'TCDD'], [/devlet hava meydanları/, 'DHMİ'], [/türkiye şeker fabrikaları/, 'Türkşeker'], [/türk işbirliği ve koordinasyon/, 'TİKA'], [/yükseköğretim kurulu/, 'YÖK'], [/sermaye piyasası kurulu/, 'SPK']];
export const kurumAdi = (x) => KISA.find(([k]) => k.test(kucuk(x)))?.[1] ?? okunur(x.replace(/GENELMÜDÜR/, 'GENEL MÜDÜR')).replace(/ Rektörlüğü$/, '').replace(/ Belediye Başkanlığı$/, ' Belediyesi');
export const okunur = (x) => (x !== x.toLocaleUpperCase('tr-TR') ? x : x.split(' ').map((s) => {
  if (KISALTMA.has(s.replace(/[(),]/g, ''))) return s;
  const k = kucuk(s);
  return ['ve', 'ile', 'için'].includes(k) ? k : k.replace(/(^|[^\p{L}'’])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('tr-TR'));
}).join(' '));

export function oku(xml) {
  const l = [];
  for (const [, ic] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const al = (e) => coz(ic.match(new RegExp(`<${e}\\b[^>]*>([\\s\\S]*?)</${e}>`))?.[1] ?? '');
    const id = al('link').match(/^https:\/\/kariyerkapisi\.gov\.tr\/IlanDetay\/?\?i=([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i)?.[1].toLowerCase();
    const bas = new Date(al('pubDate')), baslik = al('title');
    if (!id || !baslik || isNaN(bas) || l.some((x) => x.id === id)) continue;
    const [, k, a] = baslik.match(/^(.+?)\s+[-–]\s+(.+)$/) ?? [null, 'Kariyer Kapısı', baslik];
    const tur = [...ic.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/g)].map((x) => coz(x[1])).join(', ');
    l.push({ id, kurum: kisalt(kurumAdi(k), 90), ad: kisalt(okunur(a), 160), tur: kisalt(tur, 90), bas: bas.toISOString() });
  }
  return l;
}
// Personel alımı olmayanlar ve listeye almadığımız akademik kadrolar bildirilmez.
export const alimMi = (d) => !/yurt dışı eğitim|belge başvurusu|(^|,\s*)staj|akademik|öğretim/.test(kucuk(d.tur))
  && !/sonuç|öğretim (üyesi|görevlisi|elemanı)|araştırma görevlisi/.test(kucuk(d.ad));
// Aynı kurumun aynı gün başlayan ilanı listede zaten varsa bildirimi daha önce gitmiştir.
const sade = (x) => kucuk(x).replace(/^t\.c\.\s*/, '').replace(/\s+/g, ' ').replace(/ belediye başkanlığı$/, ' belediyesi').trim();
export const ayni = (a, b) => { const [x, y] = [sade(a), sade(b)]; return x.length > 2 && y.length > 2 && (x.includes(y) || y.includes(x)); };
export function karsilastir(eski, akis, ilanlar, simdi = Date.now()) {
  const bilinen = new Set(eski.duyurular.map((d) => d.id));
  const ilk = akis.filter((d) => !bilinen.has(d.id)).map((d) => ({ ...d, goruldu: new Date(simdi).toISOString() }));
  const acik = new Set(akis.map((d) => d.id));
  const kalan = eski.duyurular.filter((d) => acik.has(d.id) || new Date(d.goruldu).getTime() > simdi - 60 * GUN);
  const es = (l, d) => l.filter((x) => ayni(x.kurum, d.kurum) && gunNo(x.bas) === gunNo(d.bas)).length;
  // goster: uygulamanın "Yeni ilanlar" ekranında, ayrıntısı listeye girene kadar görünür.
  // Bağlı kuruluşun ilanı akışta bakanlık adıyla gelir, kuruluşun adı başlıktadır.
  const kurumu = (x, d) => ayni(x.kurum, d.kurum) || (sade(x.kurum).length > 8 && sade(d.ad).includes(sade(x.kurum)));
  const yakin = (l, d) => l.filter((x) => kurumu(x, d) && Math.abs(new Date(x.bas) - new Date(d.bas)) <= 1.5 * GUN), sira = (a, b) => new Date(b.goruldu) - new Date(a.goruldu);
  const hepsi = [...kalan, ...ilk], alim = hepsi.filter((d) => acik.has(d.id) && alimMi(d));
  const gorunen = new Set(alim.filter((d) => yakin(alim, d).sort(sira).slice(0, Math.max(0, yakin(alim, d).length - yakin(ilanlar, d).length)).includes(d)).map((d) => d.id));
  const duyurular = hepsi.map(({ goster, ...d }) => (gorunen.has(d.id) ? { ...d, goster: true } : d));
  const bildir = ilk.filter((d) => alimMi(d) && es(ilanlar, d) < es(akis, d));
  return { duyurular, ilk, degisti: JSON.stringify(duyurular) !== JSON.stringify(eski.duyurular), bildir: eski.duyurular.length && bildir.length <= COK ? bildir : [], cok: bildir.length > COK };
}
// Akış öğrenim düzeyini yazmaz. Yalnızca A grubu kadrolar kesin olarak lisans ister; diğerlerinde "Bana uygun" seçenlere ayrıntı eklenince haber gider.
export function duyuruMesajlari(l, simdi = Date.now()) {
  return [['ilan-hepsi', l], ['ilan-lisans', l.filter((d) => /a grubu/.test(kucuk(d.tur)))]].flatMap(([konu, x]) => {
    if (!x.length) return [];
    if (x.length === 1) {
      const d = x[0], g = gun(d.bas);
      return [{ konu, sayfa: 'yeni', baslik: kisalt(`Yeni duyuruldu: ${d.kurum}`, 90), govde: `${d.ad}. ${new Date(d.bas).getTime() > simdi ? `Başvuru ${g} günü başlıyor.` : 'Başvuru başladı.'}` }];
    }
    const ad = [...new Set(x.map((d) => kisalt(d.kurum, 50)))];
    return [{ konu, sayfa: 'yeni', baslik: `${x.length} yeni alım duyuruldu`, govde: ad.slice(0, 3).join(', ') + (ad.length > 3 ? ` ve ${ad.length - 3} kurum daha` : '') }];
  });
}

async function indir() {
  let hata;
  for (let k = 0; k < 3; k++) {
    if (k) await new Promise((r) => setTimeout(r, 10000));
    try {
      const r = await fetch(AKIS, { signal: AbortSignal.timeout(30000), redirect: 'error' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const l = oku(await r.text());
      if (!l.length) throw new Error('akış boş ya da biçimi değişmiş');
      return l;
    } catch (e) { hata = e; }
  }
  throw hata;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [is, dosya] = process.argv.slice(2), json = (f) => JSON.parse(readFileSync(f, 'utf8'));
  if (is === 'tara') {
    let akis;
    try { akis = await indir(); } catch (e) {
      // Kısa kesintiler sessiz geçilir. Öğlen 12'de hâlâ açılmıyorsa iş hata verir, GitHub depo sahibine e-posta atar.
      console.log(`::warning::Kariyer Kapısı akışı okunamadı: ${e.message}`);
      writeFileSync(dosya, '[]');
      process.exit(new Date().getUTCHours() === 9 ? 1 : 0);
    }
    const s = karsilastir(json('duyuru.json'), akis, json('ilanlar.json').ilanlar);
    if (s.cok) console.log('::warning::Bir seferde çok fazla yeni ilan göründü. Kaydedildi, bildirim gönderilmedi.');
    if (s.degisti) writeFileSync('duyuru.json', `{"guncelleme": ${JSON.stringify(new Date().toISOString())}, "duyurular": [\n${s.duyurular.map((d) => JSON.stringify(d)).join(',\n')}\n]}\n`);
    writeFileSync(dosya, JSON.stringify(s.bildir));
    console.log(`Akışta ${akis.length} ilan, ${s.ilk.length} yeni, ${s.bildir.length} bildirilecek`);
    for (const d of s.ilk) console.log(`  ${d.kurum} | ${d.ad} | ${d.tur} | ${gunNo(d.bas)}`);
  } else if (is === 'bildir') {
    const m = duyuruMesajlari(json(dosya));
    if (!m.length) console.log('Bildirilecek ilan yok');
    else if (!process.env.FIREBASE_ANAHTAR) { console.log('FIREBASE_ANAHTAR yok, gönderilmedi. Giderse şunlar gider:'); console.log(m); }
    else await gonder(m);
  }
}
