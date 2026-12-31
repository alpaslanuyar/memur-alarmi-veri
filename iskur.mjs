// İŞKUR'un herkese açık arama sayfasından KAMU işçi ilanlarını okur, listede olmayanları ilanlar.json'a ekler. .github/workflows/robot.yml çalıştırır.
//   node iskur.mjs
// İŞKUR her il ve meslek için ayrı kayıt açar; aynı kurumun aynı gün biten kayıtları tek ilanda toplanır. Görülen kayıtlar iskur.json'da durur.
// Metinde açıkça yazmayan şart ilana yazılmaz, "ilandan kontrol et" denir.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ayni, coz, gunNo, kucuk, kurumAdi, okunur } from './robot.mjs';

const KOK = 'https://esube.iskur.gov.tr/Istihdam/', ARA = KOK + 'AcikIsIlanAra.aspx', GUN = 86400000;
const EN_COK = 15; // Bir çalışmada eklenecek ilan; kalanı sonraki çalışmada eklenir.
const ILLER = new Map(readFileSync(new URL('./kontrol.py', import.meta.url), 'utf8').match(/ILLER = set\("""([^"]+)/)[1].split(/\s+/).map((x) => [x.toLocaleUpperCase('tr-TR'), x]));
const duz = (x) => coz(x.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>|&nbsp;?/g, ' '));
// "Tren Makinisti(Demiryolu)" -> "Tren Makinisti (Demiryolu)"
const meslekAdi = (x) => okunur(x).replace(/\)\s*\(/g, ', ').replace(/(\S)\(/g, '$1 (');
const tekil = (l) => [...new Set(l)];

// ---- Sayfaları okuma
export function form(t) {
  const f = {}, nit = (x, a) => x.match(new RegExp(`\\b${a}="([^"]*)"`))?.[1];
  for (const [x] of t.matchAll(/<input[^>]+>/g)) if (nit(x, 'name') && /^(hidden|text)$/.test(nit(x, 'type') ?? '')) f[coz(nit(x, 'name'))] = (nit(x, 'value') ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  for (const [, ad, ic] of t.matchAll(/<select[^>]*name="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) f[coz(ad)] = (ic.match(/<option[^>]*selected[^>]*value="([^"]*)"/) ?? ic.match(/<option[^>]*value="([^"]*)"/))?.[1] ?? '';
  return f;
}
export function satirlar(t) {
  const l = [];
  for (const p of t.split('PopupJobDetails(').slice(1)) {
    const uid = p.match(/^&#39;\/Istihdam\/AcikIsIlanDetay\.aspx\?uiID=([\w%+/=-]{10,80})&#39;/)?.[1], ad = duz(p.match(/>([\s\S]*?)<\/a>/)?.[1] ?? '');
    const al = (k) => duz(p.match(new RegExp(`id="[^"]*${k}"[^>]*>([\\s\\S]*?)</span>`))?.[1] ?? '');
    if (/^\d{8,14}$/.test(ad)) { // Aynı kaydın ikinci linki: ilan numarası ve son gün
      const s = al('ctlSonBasvuruTarihi').match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
      if (l.length && s) Object.assign(l.at(-1), { no: ad, son: `${s[3]}-${s[2].padStart(2, '0')}-${s[1].padStart(2, '0')}` });
      continue;
    }
    const yer = al('ctlCalismaYeriDL').match(/^(\S+) Geneli Başvuru \(Çalışma Yeri: ([^/)]+)/);
    l.push({ uid, meslek: ad, kurum: al('ctlIsverenDL'), tur: al('ctlIsverenTurDL'), sure: al('ctlCalismaPeriyotDL'), kadro: Number(al('Label9')), alan: yer?.[1] ?? '', il: ILLER.get(yer?.[2].trim()) ?? '', ozel: p.match(/Images\/(engelli|eskihukumlu|tmy)\w*\.gif/i)?.[1].toLowerCase() ?? '' });
  }
  return l;
}
const DUZEY = [[/okur|ilkokul|ilköğretim|ortaokul/, 0], [/ortaöğretim|lise/, 1], [/önlisans/, 2], [/lisans|doktora/, 3]], SEVIYE = ['İlköğretim', 'Lise', 'Önlisans', 'Lisans'];
const duzey = (x) => DUZEY.find(([k]) => k.test(kucuk(x)))?.[1];
export function ayrinti(html) {
  const z = duz(html), g = z.search(/Genel Hususlar ve Özel Şartlar/), n = z.indexOf('Nitelik ve Beceriler', g), son = z.indexOf('İlan Geri Bildirim Formu', n);
  if (g < 0 || n < 0) return null;
  const metin = z.slice(g, n), k = metin.search(/yasal işlem yapma hakları saklıdır/), genel = k < 0 ? metin : metin.slice(0, k), ozel = k < 0 ? metin : metin.slice(k + 36), nitelik = z.slice(n, son < 0 ? n + 4000 : son);
  // Öğrenim ya düzey aralığı ya da bölüm listesi olarak yazılır.
  const bolum = [...html.matchAll(/id="([^"]*repeaterOgr[^"]*_ctl\d+_)ctl\w*OgrenimSeviyesiLabel"[^>]*>([^<]*)</g)].map(([, on, s]) => ({ s: duzey(s), ad: okunur(duz(html.match(new RegExp(`id="${on}ctl\\w*BolumAdiLabel"[^>]*>([^<]*)<`))?.[1] ?? '')) }));
  const a = duzey(nitelik.match(/En Az Öğrenim Seviyesi : (.+?)(?= En Fazla|$)/)?.[1] ?? ''), ust_ = nitelik.match(/En Fazla Öğrenim Seviyesi :\s*([^×]*)/)?.[1].trim(), b = ust_ === '' ? 3 : duzey(ust_ ?? ''); // Üst sınır boşsa yoktur.
  const seviye = {};
  if (bolum.length && bolum.every((x) => x.s !== undefined)) for (const x of bolum) (seviye[SEVIYE[x.s]] ??= []).push(/^fark ?etmez$/i.test(x.ad) ? '*' : x.ad);
  else if (a !== undefined && b !== undefined && a <= b) for (let i = a; i <= b; i++) seviye[SEVIYE[i]] = null;
  else return null;
  const o = kucuk(ozel), yas = o.match(/(\d{2})\s*[-–]\s*(\d{2})\s*yaş/), ust = [...o.matchAll(/(\d{2}) yaş(?:ından gün alma|ını (?:doldurma|geçme|tamamlama|aşma|bitirme))\p{L}*/gu)].map((m) => m[1]).find((x) => x > 25), ek = [];
  const yasVar = /yaş(?:ı|\s|,|\.)/.test(o.replace(/18 yaşını?\s+(?:tamamla|doldur|bitir)/g, ''));
  // Alım ya kurayla ya KPSS sırasıyla yapılır; hangisi olduğu genel hususların başlığında yazar.
  const baslik = kucuk(genel).slice(0, 250), kura = /doğrudan kuraya tabi/.test(baslik) ? 'KPSS yok, doğrudan noter kurasıyla alınır' : /kura ve kurum sınavına tabi/.test(baslik) ? 'KPSS yok, noter kurası ve kurumun sınavıyla alınır' : '', sinav = /\) sınava tabi/.test(baslik);
  if (yas) ek.push(`İlanda ${yas[1]}-${yas[2]} yaş şartı var`); else if (ust) ek.push(`İlanda üst yaş sınırı var: ${ust}`); else if (yasVar) ek.push('Yaş şartını ilandan kontrol et');
  const yil = nitelik.match(/Meslek Deneyim .*? (\d{1,2}) Yıl/)?.[1]; if (yil && yil !== '0') ek.push(`En az ${yil} yıl deneyim`);
  const arac = o.match(/\b([a-e]\d?e?) sınıfı (?:sürücü|ehliyet)/)?.[1], aracVar = /sürücü belge|sınıfı (?:sürücü|ehliyet)|ehliyeti olan/.test(o);
  if (aracVar) ek.push(arac ? `${arac.toUpperCase()} sınıfı ehliyet` : 'Ehliyet şartını ilandan kontrol et');
  if (/sertifika|yeterlilik belge|yeterliği belge|ustalık belge|kalfalık belge|myk|ateşçi/.test(o)) ek.push('Mesleki belge şartını ilandan kontrol et');
  const bolumsuz = Object.values(seviye).every((x) => !x);
  if (bolumsuz && /bölüm|fakülte|mezun|dalı/.test(o)) ek.push('Bölüm şartını ilandan kontrol et');
  const yalniz = /(?:sadece|yalnızca|yalnız) (?:erkek|bay )/.test(o) ? 'Erkek' : /(?:sadece|yalnızca|yalnız) (?:kadın|bayan)/.test(o) ? 'Kadın' : undefined;
  if (!yalniz && /erkek|kadın|bayan/.test(o)) ek.push('Cinsiyet şartını ilandan kontrol et');
  if (/boy(?:u|unun)?\s+(?:en az|\d{3})|boy ve kilo/.test(o)) ek.push('Boy ve kilo şartını ilandan kontrol et');
  return { seviye, kura, sinav: sinav && !kura, ek, cinsiyet: yalniz, ehliyetsiz: !aracVar && !/şoför|ehliyet(?!ine)/.test(o), acikBolum: bolumsuz && !/bölüm|fakülte|mezun|dalı/.test(o) };
}

// ---- İlan kaydı oluşturma
const harf = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const slug = (x) => kucuk(x).replace(/[çğıöşüâîû]/g, (c) => harf[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const OZEL = { engelli: 'engelli', eskihukumlu: 'eski hükümlü', tmy: 'eski hükümlü' };
export const grupla = (l) => Object.values(l.reduce((g, x) => { const a = [x.kurum, x.son, x.ozel, x.sure].join('|'); (g[a] ??= []).push(x); return g; }, {}));
const topla = (l, k) => Object.entries(l.reduce((t, x) => { t[k(x)] = (t[k(x)] ?? 0) + x.kadro; return t; }, {})).sort((a, b) => b[1] - a[1]);
const KPSS = { Lise: 'P94', 'Önlisans': 'P93', Lisans: 'P3' };
export function ilanYap(l, simdi, eski) { // l: aynı ilanın kayıtları, her birinde d: ayrıntı
  const [x] = l, ist = new Date(simdi).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }), kurum = kurumAdi(x.kurum), meslek = tekil(l.map((y) => meslekAdi(y.meslek))), ozel = OZEL[x.ozel];
  const seviye = SEVIYE.filter((s) => l.some((y) => s in y.d.seviye)), kpssli = l.some((y) => y.d.sinav), kura = l.every((y) => y.d.kura), iller = tekil(l.map((y) => y.il).filter(Boolean));
  const statu = kucuk(x.sure).startsWith('geçici') ? 'Geçici işçi' : 'Sürekli işçi', gunYazi = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(x.son));
  const alan = tekil(l.map((y) => kucuk(y.alan))), oturma = alan.length === 1 && { 'ülke': 'Ülke geneli başvuru', il: 'İl geneli başvuru, o ilde oturuyor olman gerekir', 'ilçe': 'İlçe geneli başvuru, o ilçede oturuyor olman gerekir' }[alan[0]];
  const ortak = l[0].d.ek.filter((e) => l.every((y) => y.d.ek.includes(e)));
  const grup = [], gor = {};
  for (const y of l) for (const s of SEVIYE.filter((k) => k in y.d.seviye)) {
    const g = { seviye: s, min: 0, ...(y.d.seviye[s]?.every(Boolean) ? { bolum: y.d.seviye[s].includes('*') ? ['*'] : tekil(y.d.seviye[s]).sort((a, b) => a.localeCompare(b, 'tr')) } : y.d.acikBolum ? { bolum: ['*'] } : {}), ...(y.d.cinsiyet ? { cinsiyet: y.d.cinsiyet } : {}), ...(y.d.ehliyetsiz ? { ehliyet: [] } : {}), ...(y.d.ek.length || ozel ? { ek: [...(ozel ? [`Yalnız ${ozel} adaylar için`] : []), ...y.d.ek] } : {}) };
    const a = JSON.stringify([meslekAdi(y.meslek), g]); if (gor[a]) continue; gor[a] = 1;
    grup.push(meslek.length > 1 ? { seviye: g.seviye, min: 0, ad: meslekAdi(y.meslek), ...g } : g);
  }
  return {
    id: eski?.id ?? `iskur-${slug(kurum)}-${x.son.replaceAll('-', '')}${ozel ? '-' + slug(ozel) : ''}${statu === 'Geçici işçi' ? '-gecici' : ''}${kpssli ? '-kpss' : ''}`,
    tur: 'iskur', eklenme: eski?.eklenme ?? ist.slice(0, 10), eklenmeSaat: eski?.eklenmeSaat ?? ist.slice(11, 16), kurum,
    unvan: (meslek.length <= 3 ? meslek.join(', ') : `${statu}, ${meslek.length} meslek`) + (ozel ? ` (${ozel})` : ''),
    kadro: l.reduce((t, y) => t + y.kadro, 0), statu, seviye,
    kpss: kpssli ? seviye.map((s) => KPSS[s]).filter(Boolean).join(', ') || 'ilanda yazıyor' : kura ? 'istenmiyor' : 'ilanda yazıyor', min: 0,
    bas: eski?.bas ?? `${ist.slice(0, 10)}T00:00:00+03:00`, son: `${x.son}T23:59:00+03:00`,
    dagilim: meslek.length > 1 ? topla(l, (y) => meslekAdi(y.meslek)) : iller.length > 1 && l.every((y) => y.il) ? topla(l, (y) => y.il) : [[meslek[0], l.reduce((t, y) => t + y.kadro, 0)]],
    sart: [kpssli ? 'KPSS sırasına göre alınır, puan türünü İŞKUR ilanından kontrol et' : kura ? l[0].d.kura : 'KPSS isteniyor mu, İŞKUR ilanından kontrol et', oturma || 'Nerede oturanların başvurabildiğini İŞKUR ilanından kontrol et', ...(ozel ? [`Yalnızca ${ozel} adaylar başvurabilir`] : []), ...ortak, ...(l.length > 1 ? ['Aynı kurumun aynı tarihli ilanlarından yalnızca birine başvurulur'] : []), 'Şartların tamamını ve son günün saatini İŞKUR ilanından oku'],
    adim: ["İŞKUR e-Şube'ye e-Devlet ile gir veya en yakın İŞKUR müdürlüğüne git", "Açık İş İlanları'nda işyeri türünü Kamu seç, ilanı bul", `${gunYazi} dolmadan başvuruyu tamamla`],
    basvuru: ARA, kaynak: l.length === 1 && x.uid ? `${KOK}AcikIsIlanDetay.aspx?uiID=${x.uid}` : ARA, kaynakAd: 'İŞKUR',
    ...(iller.length && l.every((y) => y.il) ? { iller } : {}), grup,
  };
}
// Hangi grupların ekleneceğini ya da yenileneceğini seçer.
export function sec(gruplar, liste, gorulen) {
  const ekle = [], tamam = [], uyari = [];
  const robotun = (i) => i.id.startsWith('iskur-');
  for (const g of gruplar) {
    if (g.every((x) => gorulen[x.no])) continue;
    const x = g[0], kurum = kurumAdi(x.kurum), aday = liste.filter((i) => i.tur === 'iskur' && gunNo(i.son) === x.son && ayni(i.kurum, kurum));
    const elle = aday.filter((i) => !robotun(i));
    if (elle.length) { // Elle ya da görevle eklenmiş; sayılar tutuyorsa aynı ilandır.
      const hepsi = gruplar.filter((h) => h[0].kurum === x.kurum && h[0].son === x.son).flat().reduce((t, y) => t + y.kadro, 0), var_ = elle.reduce((t, i) => t + i.kadro, 0);
      if (hepsi > var_) uyari.push(`${kurum}: listede ${var_}, İŞKUR'da ${hepsi} kişi`);
      tamam.push(...g); continue;
    }
    ekle.push(g);
  }
  return { ekle: ekle.sort((a, b) => a[0].son.localeCompare(b[0].son)).slice(0, EN_COK), tamam, uyari };
}

// ilanlar.json'da her ilan tek satırdadır.
export const yaz = ({ ilanlar, ...ust }) => `${JSON.stringify(ust).slice(0, -1)},"ilanlar":[\n${ilanlar.map((i) => JSON.stringify(i)).join(',\n')}\n]}\n`;

// ---- Ağ
let cerez = {};
async function al(u, veri) {
  for (let k = 0; ; k++) {
    await new Promise((r) => setTimeout(r, k ? 8000 : 700));
    try {
      const r = await fetch(u, { method: veri ? 'POST' : 'GET', body: veri && new URLSearchParams(veri), signal: AbortSignal.timeout(45000), headers: { 'user-agent': 'memur-alarmi-robot (+https://github.com/alpaslanuyar/memur-alarmi-veri)', cookie: Object.entries(cerez).map((x) => x.join('=')).join('; ') } });
      if (!r.ok || new URL(r.url).host !== 'esube.iskur.gov.tr') throw new Error(`HTTP ${r.status}`);
      for (const c of r.headers.getSetCookie()) { const [a, ...d] = c.split(';')[0].split('='); cerez[a] = d.join('='); }
      return await r.text();
    } catch (e) { if (k >= 2) throw e; }
  }
}
async function hepsi() {
  const iste = async (t, hedef) => al(ARA, { ...form(t), ctl04$IsyeriTuruRadios: 'kamuRadio', __EVENTTARGET: hedef, __EVENTARGUMENT: '' });
  let t = await iste(await al(ARA), 'ctl04$ctlAcikIsPageCommand$CommandItem_Search');
  const toplam = Number(t.match(/Toplam Kayıt:\s*(\d+)/)?.[1]), l = satirlar(t);
  if (!toplam) throw new Error('kamu araması sonuç vermedi ya da sayfa değişmiş');
  while (l.length < toplam && l.length < 1500) {
    t = await iste(t, 'ctl04$ctlDataPagerDetay$btnNext');
    const y = satirlar(t); if (!y.length || y[0].no === l.at(-y.length)?.no) throw new Error('sonraki sayfa açılmadı');
    l.push(...y);
  }
  const iyi = l.filter((x) => x.tur === 'Kamu' && x.no && x.uid && x.son && x.kadro > 0 && x.kurum);
  if (new Set(iyi.map((x) => x.no)).size !== toplam) throw new Error(`${toplam} kayıttan ${iyi.length} tanesi okunabildi`);
  return iyi;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const json = (f) => JSON.parse(readFileSync(f, 'utf8')), simdi = Date.now(), bugun = gunNo(simdi);
  try {
    const kayit = await hepsi(), durum = json('iskur.json'), v = json('ilanlar.json'), gruplar = grupla(kayit.filter((x) => x.son >= bugun)), s = sec(gruplar, v.ilanlar, durum.gorulen);
    console.log(`İŞKUR'da ${kayit.length} kamu kaydı, ${gruplar.length} ilan; ${s.ekle.length} eklenecek ya da yenilenecek, ${s.tamam.length} kayıt listede zaten var`);
    for (const u of s.uyari) console.log('::warning::' + u);
    const isle = [...s.tamam];
    for (const g of s.ekle) {
      for (const x of g) x.d = ayrinti(await al(`${KOK}AcikIsIlanDetay.aspx?uiID=${x.uid}`));
      if (g.some((x) => !x.d)) { console.log(`::warning::${g[0].kurum}: ayrıntı okunamadı, eklenmedi`); continue; }
      isle.push(...g);
      for (const h of [g.filter((x) => x.d.sinav), g.filter((x) => !x.d.sinav)].filter((h) => h.length)) { // KPSS'li ve kuralı alımlar ayrı ilandır.
        const id = ilanYap(h, simdi).id, k = v.ilanlar.findIndex((i) => i.id === id), i = ilanYap(h, simdi, v.ilanlar[k]);
        if (k < 0) v.ilanlar.push(i); else v.ilanlar[k] = i;
        console.log(`${k < 0 ? 'Eklendi' : 'Yenilendi'}: ${i.kurum} | ${i.unvan} | ${i.kadro} | ${i.kpss} | son ${i.son.slice(0, 10)}`);
        if (process.env.GOSTER) console.log('KAYIT ' + JSON.stringify(i));
      }
    }
    if (isle.length) {
      const esik = gunNo(simdi - 30 * GUN), gorulen = Object.fromEntries([...Object.entries(durum.gorulen).filter(([, son]) => son >= esik), ...isle.map((x) => [x.no, x.son])].sort());
      writeFileSync('iskur.json', JSON.stringify({ gorulen }).replace(/,/g, ',\n') + '\n');
      if (s.ekle.some((g) => isle.includes(g[0]))) {
        v.guncelleme = new Date(simdi + 3 * 3600000).toISOString().slice(0, 19) + '+03:00';
        writeFileSync('ilanlar.json', yaz(v));
      }
    }
  } catch (e) {
    // Kısa kesintiler sessiz geçilir; öğlen 12'de hâlâ okunamıyorsa iş hata verir ve GitHub e-posta atar.
    console.log(`::warning::İŞKUR okunamadı: ${e.message}`);
    process.exitCode = new Date().getUTCHours() === 9 ? 1 : 0;
  }
}
