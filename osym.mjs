// ÖSYM'nin duyuru sayfasına bakar, yeni "sonuçları açıklandı" duyurusu görürse telefonlara haber verir. .github/workflows/robot.yml çalıştırır.
// AİS ve sonuç sayfası şifre ister, onlara girilmez; sınav ve tercih (yerleştirme) sonuçları bu herkese açık sayfada da duyurulur.
//   node osym.mjs tara yeni.json     osym.json'u günceller, bildirilecekleri yeni.json'a yazar
//   node osym.mjs bildir yeni.json   bildirimleri gönderir
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gonder } from './bildir.mjs';
import { coz, gunNo, kucuk } from './robot.mjs';

// Ana sayfada son 10 duyuru var, her tur ona bakılır. Yıl sayfası hepsini taşır, saatte bir bakılır. Yılsız /Duyurular/Index haftalarca eski kalabiliyor, kullanılmaz.
const ANA = 'https://www.osym.gov.tr/', YIL = (d) => `${ANA}Duyurular/Index/${gunNo(d).slice(0, 4)}`;
const GUN = 86400000, TUT = 12, COK = 4; // Bir seferde 4'ten fazla yeni sonuç olağan dışıdır, bildirilmez.
// Memurlukla ilgisi olmayan sınavlar: üniversiteye giriş, tıp ve diş uzmanlığı, lisansüstü, elektronik dil sınavları.
const DISI = /(^|[^\p{L}])(yks|dgs|ales|msü|tus|dus|eus|ydus|sts|yös|tr-yös|yökdil|e-yds|e-tep|özyes|özel yetenek|iyös|seviye tespit|ykds|hazırlık sınıf\p{L}*|doktora|öğrenci\p{L}*)(?!\p{L})/u;

export function oku(html) {
  const l = [];
  for (const m of html.matchAll(/<a\b[^>]*\bhref="\s*(\/[a-z0-9][\w\-/%.]*)\s*"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const ad = coz(m[2].replace(/<[^>]*>/g, ' ')).replace(/^\d{1,2} \p{L}+ 20\d\d /u, ''), k = kucuk(ad);
    if (ad.length > 300 || !/sonuçları\s+açıklandı$/.test(k) || DISI.test(k)) continue;
    // Tarih yıl sayfasında bağlantının kendi etiketinde, ana sayfada hemen önündeki kutudadır.
    const T = /\b(\d\d)\.(\d\d)\.(20\d\d)\b/g, t = [...m[0].slice(0, m[0].indexOf('>')).matchAll(T)].pop() ?? [...html.slice(Math.max(0, m.index - 300), m.index).matchAll(T)].pop();
    const id = m[1].slice(1).toLowerCase().slice(0, 160);
    if (!t || l.some((x) => x.id === id)) continue;
    const [bas, ...son] = ad.replace(/\s*:?\s*(sınav\s+)?sonuçları\s+açıklandı$/iu, '').split(/:\s+/), ek = son.join(': ');
    l.push({ id, ad: bas.replace(/\s*\([^)]*\)/g, '').trim(), ...(ek && !/^yerleştirme$/iu.test(ek) ? { ek } : {}), tur: /yerleştirme\s+sonuçları/.test(k) ? 'yerlestirme' : 'sinav', tarih: `${t[3]}-${t[2]}-${t[1]}`, url: ANA.slice(0, -1) + m[1] });
  }
  return l.sort((a, b) => b.tarih.localeCompare(a.tarih));
}
export function karsilastir(eski, yeni, simdi = Date.now()) {
  const var_ = new Set(eski.map((x) => x.id)), ilk = yeni.filter((x) => !var_.has(x.id));
  const taze = ilk.filter((x) => x.tarih >= gunNo(simdi - 2 * GUN) && x.tarih <= gunNo(simdi));
  const sonuclar = [...ilk.map((x) => ({ ...x, goruldu: new Date(simdi).toISOString() })), ...eski].sort((a, b) => b.tarih.localeCompare(a.tarih)).slice(0, TUT);
  return { sonuclar, degisti: ilk.some((x) => sonuclar.some((y) => y.id === x.id)), bildir: eski.length && taze.length <= COK ? taze : [] };
}
const kisalt = (x, n) => (x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x);
export const mesajlar = (l) => l.map((x) => ({ konu: 'osym-sonuc', sayfa: 'takvim', baslik: kisalt(`${x.tur === 'yerlestirme' ? 'Tercih sonucu' : 'Sonuç'} açıklandı: ${x.ad}`, 90), govde: `${x.ek ? kisalt(x.ek, 110) + '. ' : ''}Sonucuna bakmak için dokun.` }));

async function indir(adres) {
  let hata;
  for (let k = 0; k < 2; k++) {
    if (k) await new Promise((r) => setTimeout(r, 10000));
    try {
      const r = await fetch(adres, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const t = await r.text();
      if (!/\/Duyurular\//i.test(t) || t.length < 20000) throw new Error('duyuru sayfası gelmedi');
      return oku(t);
    } catch (e) { hata = e; }
  }
  throw hata;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [is, dosya] = process.argv.slice(2), json = (f) => JSON.parse(readFileSync(f, 'utf8'));
  if (is === 'tara') {
    let l;
    try {
      l = await indir(ANA);
      if (!existsSync('osym.json') || new Date().getUTCMinutes() < 10) { const y = await indir(YIL(Date.now())).catch(() => []); l = [...l, ...y.filter((x) => !l.some((z) => z.id === x.id))].sort((a, b) => b.tarih.localeCompare(a.tarih)); }
    } catch (e) {
      console.log(`::warning::ÖSYM duyuruları okunamadı: ${e.message}`);
      writeFileSync(dosya, '[]');
      process.exit(new Date().getUTCHours() === 9 ? 1 : 0); // Öğlen 12'de hâlâ okunamıyorsa GitHub e-posta atar.
    }
    const s = karsilastir(existsSync('osym.json') ? json('osym.json').sonuclar : [], l);
    if (s.degisti) writeFileSync('osym.json', `{"guncelleme": ${JSON.stringify(new Date().toISOString())}, "sonuclar": [\n${s.sonuclar.map((x) => JSON.stringify(x)).join(',\n')}\n]}\n`);
    writeFileSync(dosya, JSON.stringify(s.bildir));
    console.log(`ÖSYM'de ${l.length} sonuç duyurusu, ${s.bildir.length} bildirilecek`);
    for (const x of l.slice(0, 12)) console.log(`  ${x.tarih} | ${x.tur} | ${x.ad} | ${x.ek ?? ''}`);
  } else if (is === 'bildir') {
    const m = mesajlar(json(dosya));
    if (!m.length) console.log('Bildirilecek sonuç yok');
    else if (!process.env.FIREBASE_ANAHTAR) { console.log('FIREBASE_ANAHTAR yok, gönderilmedi. Giderse şunlar gider:'); console.log(m); }
    else await gonder(m);
  }
}
