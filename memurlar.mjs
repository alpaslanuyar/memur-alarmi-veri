// Memurlar.net'in ilan listesine yarım saatte bir bakar; bizde olmayan alımı haber verir. .github/workflows/robot.yml çalıştırır.
// Yalnızca kurum, kadro ve kişi sayısı alınır, metin ve resim alınmaz. Şartları ve tarihleri sonradan ilan metnini okuyan kişi ekler: listedeki tarihler güvenilir değildir.
//   node memurlar.mjs tara yeni.json     memurlar.json'u günceller, bildirilecekleri yeni.json'a yazar
//   node memurlar.mjs bildir yeni.json   bildirimleri gönderir
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gonder } from './bildir.mjs';
import { coz, kucuk, kurumAdi } from './robot.mjs';

const LISTE = 'https://www.memurlar.net/son-dakika-ilanlar', GUN = 86400000, COK = 15, TUT = 150;
const kisalt = (x, n) => (x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x);
// Akademik kadrolar, kurs, öğrenci ve sonuç duyuruları listemizde yok. Polis ve asker adayı alımları öğrenci adıyla çıkar, onlar kalır.
const ATLA = /öğretim (üye|eleman|görevli)|akademik|araştırma görevlisi|doktora|yüksek lisans|yatay geçiş|sonuçlar|sonucu|özel okul|burs(u|lar| )|kurs(u|lar)|yabancı uyruklu/;
const ASKER = /pomem|pmyo|polis|jandarma|sahil güvenlik|astsubay|subay|erbaş/;
export const alimMi = (b) => { const k = kucuk(b); return !ATLA.test(k) && (!/öğrenci/.test(k) || ASKER.test(k)); };

// Başlıktan kurum, kadro ve kişi sayısı: "Manisa Turgutlu Belediyesi mühendis alacak" -> Manisa Turgutlu Belediyesi, Mühendis
const KURUM = /^.*(?:Belediyesi|Belediye Başkanlığı|Bakanlığı|Üniversitesi|Rektörlüğü|Müdürlüğü|Başkanlığı|Kurumu|Kurulu|Ajansı|İdaresi|Birliği|Vakfı|Komutanlığı|Odası|Enstitüsü|Hastanesi|Mahkemesi|SYDV|AŞ|A\.Ş\.?)(?=[\s:,]|$)/;
const TAM = { Emniyet: 'Emniyet Genel Müdürlüğü', EGM: 'Emniyet Genel Müdürlüğü', MSB: 'Milli Savunma Bakanlığı', KKK: 'Kara Kuvvetleri Komutanlığı' };
export function ayir(baslik) {
  const b = baslik.replace(/\s+/g, ' ').trim(), ilkSayi = b.search(/(?<=\s)\d/), on = ilkSayi > 0 ? b.slice(0, ilkSayi) : b;
  const ham = on.match(KURUM)?.[0] ?? (ilkSayi > 0 ? on.trim() : '');
  if (!ham) return { kurum: kisalt(b, 90), ad: 'Personel alımı', kisi: 0 };
  const kalan = b.slice(ham.length).trim();
  const kisi = [...kalan.matchAll(/(?<![\d.,/-])\d{1,3}(?:\.\d{3})+(?!\d)|(?<![\d.,/-])\d{1,5}(?![\d./-])/g)].map((m) => +m[0].replace(/\./g, '')).filter((n) => n < 2020 || n > 2035).reduce((t, n) => t + n, 0);
  let ad = kalan.replace(/^[\s:,-]+/, '').replace(/\s*([Aa]lım(ı)?( [Yy]apacak| [İi]lanı| [Dd]uyurusu)?|[Aa]lacak|[Aa]lıyor|[İi]lanı)(?=\s*(:|$))/gu, '').replace(/\s+/g, ' ').replace(/[\s:,]+$/, '').trim();
  if (/^[\d.]+$/.test(ad) || !ad) ad = kisi ? `${ad} personel` : 'Personel alımı';
  return { kurum: kisalt(kurumAdi(TAM[ham] ?? ham.replace(/ A\.?Ş\.?$/, '')), 90), ad: kisalt(ad[0].toLocaleUpperCase('tr-TR') + ad.slice(1), 120), kisi };
}
export function oku(html) {
  const l = [];
  for (const [ic] of html.matchAll(/<article\b[\s\S]*?<\/article>/g)) {
    const [, yol, id] = ic.match(/<h3\b[^>]*>\s*<a\b[^>]*href="(\/ilan\/(\d{4,8})\/[a-z0-9-]{1,200}\.html)"/) ?? [];
    const baslik = coz((ic.match(/<h3\b[^>]*>\s*<a\b[^>]*>([\s\S]*?)<\/a>/)?.[1] ?? '').replace(/<[^>]*>/g, '')), an = new Date((ic.match(/<time\b[^>]*datetime="([^"]{10,35})"/)?.[1] ?? '').replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
    if (id && baslik && !isNaN(an) && !l.some((x) => x.id === id)) l.push({ id, baslik, url: 'https://www.memurlar.net' + yol, eklenme: an.toISOString() });
  }
  return l;
}

// Aynı alım bizde var mı. Kurum adının başında il olabilir: "Karaman Ermenek Belediyesi" = "Ermenek Belediyesi".
const sade = (x) => ` ${kucuk(x).replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\d]+/gu, ' ').replace(/ belediye başkanlığı/, ' belediyesi').trim()} `;
export const ayniKurum = (a, b) => { const [x, y] = [sade(a), sade(b)]; return x.length > 4 && y.length > 4 && (x.includes(y) || y.includes(x)); };
export function bizdeVar(d, ilanlar, duyurular = []) {
  const an = new Date(d.eklenme).getTime(), l = ilanlar.filter((x) => ayniKurum(x.kurum, d.kurum)), top = (f) => l.filter(f).reduce((t, x) => t + x.kadro, 0);
  // Kişi sayısı tutuyorsa (tek ilanda, aynı gün başlayanlarda veya toplamda) ya da kurumun ilanı yeni eklendiyse aynı alımdır.
  if (l.some((x) => !d.kisi || x.kadro === d.kisi || top((y) => y.bas === x.bas) === d.kisi || new Date(`${x.eklenme}T12:00:00+03:00`).getTime() > an - 3 * GUN)) return true;
  return duyurular.some((x) => x.goster && ayniKurum(x.kurum, d.kurum) && Math.abs(new Date(x.goruldu) - an) < 5 * GUN);
}
export function karsilastir(eski, liste, ilanlar, duyurular = [], simdi = Date.now()) {
  const bilinen = new Set(eski.ilanlar.map((x) => x.id));
  const ilk = liste.filter((x) => !bilinen.has(x.id) && alimMi(x.baslik)).map(({ baslik, ...x }) => ({ ...x, ...ayir(baslik), ...(/işçi/.test(kucuk(baslik)) ? { isci: true } : {}), goruldu: new Date(simdi).toISOString() }));
  // goster: sitede "Şartlar hazırlanıyor" diye görünür, ayrıntısı listeye girince kalkar. İşçi ilanlarını İŞKUR robotu zaten haber verir.
  const yeni = [...ilk, ...eski.ilanlar].slice(0, TUT).map(({ goster, ...x }) => (!x.isci && simdi - new Date(x.eklenme) < 7 * GUN && !bizdeVar(x, ilanlar, duyurular) ? { ...x, goster: true } : x));
  const bildir = yeni.filter((x) => x.goster && !bilinen.has(x.id) && simdi - new Date(x.eklenme) < 2 * GUN);
  return { ilanlar: yeni, ilk, degisti: JSON.stringify(yeni) !== JSON.stringify(eski.ilanlar), bildir: eski.ilanlar.length && bildir.length <= COK ? bildir : [], cok: bildir.length > COK };
}
export function mesajlar(l) {
  if (!l.length) return [];
  if (l.length === 1) return [{ konu: 'ilan-hepsi', sayfa: 'yeni', baslik: kisalt(`Yeni duyuruldu: ${l[0].kurum}`, 90), govde: `${l[0].ad}. Başvuru şartları ve tarihleri hazırlanıyor.` }];
  const ad = [...new Set(l.map((d) => kisalt(d.kurum, 50)))];
  return [{ konu: 'ilan-hepsi', sayfa: 'yeni', baslik: `${l.length} yeni alım duyuruldu`, govde: ad.slice(0, 3).join(', ') + (ad.length > 3 ? ` ve ${ad.length - 3} kurum daha` : '') }];
}

async function indir() {
  const r = await fetch(LISTE, { signal: AbortSignal.timeout(30000), headers: { 'user-agent': 'memur-alarmi-robot (+https://github.com/alpaslanuyar/memur-alarmi-veri)' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const l = oku(await r.text());
  if (l.length < 5) throw new Error('ilan listesi gelmedi ya da biçimi değişmiş');
  return l;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [is, dosya] = process.argv.slice(2), json = (f) => JSON.parse(readFileSync(f, 'utf8'));
  if (is === 'tara') {
    writeFileSync(dosya, '[]');
    // Robot 10 dakikada bir çalışır, bu siteye yarım saatte bir girilir. Engellenirse zorlanmaz, sonraki turda yeniden bakılır.
    if (new Date().getUTCMinutes() % 30 >= 10 && !process.env.HEMEN) { console.log('Bu tur sırası değil'); process.exit(0); }
    let l;
    try { l = await indir(); } catch (e) { console.log(`::warning::Memurlar.net listesi okunamadı: ${e.message}`); process.exit(0); }
    const s = karsilastir(json('memurlar.json'), l, json('ilanlar.json').ilanlar, json('duyuru.json').duyurular);
    if (s.cok) console.log('::warning::Memurlar.net listesinde bir seferde çok fazla yeni ilan göründü. Kaydedildi, bildirim gönderilmedi.');
    if (s.degisti) writeFileSync('memurlar.json', `{"guncelleme": ${JSON.stringify(new Date().toISOString())}, "ilanlar": [\n${s.ilanlar.map((d) => JSON.stringify(d)).join(',\n')}\n]}\n`);
    writeFileSync(dosya, JSON.stringify(s.bildir));
    console.log(`Memurlar.net listesinde ${l.length} ilan, ${s.ilk.length} yeni, ${s.bildir.length} bildirilecek`);
    for (const d of s.ilanlar.filter((x) => s.ilk.some((y) => y.id === x.id))) console.log(`  ${d.goster ? 'BİZDE YOK' : d.isci ? 'işçi' : 'bizde var'} | ${d.kurum} | ${d.ad} | ${d.kisi}`);
  } else if (is === 'bildir') {
    const m = mesajlar(json(dosya));
    if (!m.length) console.log('Bildirilecek ilan yok');
    else if (!process.env.FIREBASE_ANAHTAR) { console.log('FIREBASE_ANAHTAR yok, gönderilmedi. Giderse şunlar gider:'); console.log(m); }
    else await gonder(m);
  }
}
