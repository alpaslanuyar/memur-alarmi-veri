// Yönetim paneli, sitenin /panel adresinde çalışır (isci.mjs). Değişikliği GitHub'daki listeye yazar; site ve uygulama oradan yenilenir.
// Gizli değerler Cloudflare'den girilir, depoya yazılmaz:
//   PANEL_SIFRE     "admin" kullanıcısının şifresi. En az 16 karakter, içinde harf ve rakam. Değişince açık oturumların hepsi kapanır.
//   GITHUB_ANAHTAR  yalnızca bu depo için, "Contents" ve "Actions" Read and write izinli GitHub anahtarı
// Siteye reklam ya da başka bir dış betik eklenmeden önce panel ayrı bir alt adrese (panel.alanadi) taşınmalı: aynı adresteki betik açık oturumu kullanabilir.
import { adDuzelt, esit, sifreUygun } from './uyeler.mjs';
import { googleVar } from './uye.mjs';
import { aramaYaz, ayarYaz, bildirimYaz, Hata, ilanYaz, iptalYaz, uyelikAc, yaz, yazilariYaz, yaziSil, yaziYaz } from './kural.mjs';

const DEPO = 'https://api.github.com/repos/alpaslanuyar/memur-alarmi-veri/';
const GENEL = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'same-origin', 'x-robots-tag': 'noindex' };
const json = (x, status = 200) => Response.json(x, { status, headers: GENEL });
const github = (env) => async (yol, o = {}) => {
  if (!env.GITHUB_ANAHTAR) throw new Hata('GITHUB_ANAHTAR henüz girilmemiş.');
  const r = await fetch(DEPO + yol, { ...o, signal: AbortSignal.timeout(20000), headers: { authorization: `Bearer ${env.GITHUB_ANAHTAR}`, accept: 'application/vnd.github+json', 'user-agent': 'memur-alarmi-panel', 'x-github-api-version': '2022-11-28' } });
  if (r.status === 401) throw new Hata('GitHub anahtarının süresi dolmuş ya da yanlış. Yenisini Cloudflare’e gir.');
  if (r.status === 403 || (r.status === 404 && o.method)) throw new Hata('GitHub anahtarının izni eksik: Contents ve Actions "Read and write" olmalı.');
  return r;
};
async function dosya(gh, ad) {
  const r = await gh(`contents/${ad}?ref=main`);
  if (!r.ok) throw new Error(`GitHub ${ad}: HTTP ${r.status}`);
  const { content, sha } = await r.json();
  return { sha, v: JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content.replace(/\s/g, '')), (c) => c.charCodeAt(0)))) };
}
const b64 = (s) => { const b = new TextEncoder().encode(s); let x = ''; for (let k = 0; k < b.length; k += 8192) x += String.fromCharCode(...b.subarray(k, k + 8192)); return btoa(x); };
// Robot aynı anda listeyi değiştirdiyse GitHub 409 döner; en yeni liste okunup yeniden denenir, kimsenin değişikliği ezilmez.
async function kaydet(gh, degistir, mesaj, ad = 'ilanlar.json', cevir = yaz) {
  for (let k = 0; k < 4; k++) {
    const { sha, v } = await dosya(gh, ad), s = degistir(v);
    const r = await gh(`contents/${ad}`, { method: 'PUT', body: JSON.stringify({ branch: 'main', sha, message: mesaj(s.i), content: b64(cevir(s.v)) }) });
    if (r.ok) return s.i;
    if (r.status !== 409) throw new Error(`GitHub kayıt: HTTP ${r.status}`);
  }
  throw new Hata('Liste o anda robot tarafından da değişti. Bir dakika sonra yeniden dene.');
}
async function veri(gh) {
  const son = async (yol) => (await (await gh(yol)).json()).workflow_runs?.[0];
  const [a, y, ayar, d, t, robot, bildir] = await Promise.all([dosya(gh, 'ilanlar.json'), dosya(gh, 'yazilar.json'), dosya(gh, 'ayar.json'), dosya(gh, 'duyuru.json'), dosya(gh, 'takvim.json'), son('actions/workflows/robot.yml/runs?per_page=1&status=completed'), son('actions/workflows/bildir.yml/runs?per_page=1')]);
  const kisa = (r) => r && { t: r.run_started_at, sonuc: r.conclusion, durum: r.status, ad: r.display_title };
  return { guncelleme: a.v.guncelleme, ilanlar: a.v.ilanlar, beklenen: a.v.beklenen ?? [], yazilar: y.v.yazilar, ayar: ayar.v, sinavlar: t.v.sinavlar, bekleyen: d.v.duyurular.filter((x) => x.goster).map(({ id, kurum, ad, bas }) => ({ id, kurum, ad, bas })), robot: kisa(robot), bildir: kisa(bildir) };
}
const sessiz = (g) => (g.bildir === true ? '' : ' [sessiz]'); // bildir.yml bu işareti görünce bildirim göndermez
// Her iş panelde "Son işlemler"e yazılacak bir cümle döndürür. uye: uyeler.mjs, b: { ad, rol }.
const YON = ['yonetici'], HERKES = ['yonetici', 'editor'];
const kisi = (ne, yazi) => async ({ uye, g, b, t }) => { const c = await uye[ne](g, ne === 'sil' ? b.ad : t); if (c.hata) throw new Hata(c.hata); return { c, is: yazi(c.ad) }; };
const uyeIs = (ne, yazi) => async ({ site, g, b, t }) => { const c = await site(ne, g, b.ad, t); if (c.hata) throw new Hata(c.hata); return { c, is: yazi(c, g) }; };
const ISLER = {
  '/panel/api/odeme': [YON, uyeIs('onay', (c, g) => (g.geldi === true ? `${c.ad} için ödemeyi onayladı, ${g.sayi} hak verdi` : `${c.ad} için ödeme gelmedi dedi`))],
  '/panel/api/uye-hak': [YON, uyeIs('hak', (c) => `${c.ad} için kalan hakkı ${c.hak} yaptı`)],
  '/panel/api/uyelik-ayar': [YON, uyeIs('ayarYaz', () => 'paketleri ve havale bilgilerini değiştirdi')],
  '/panel/api/uyelik-ac': [YON, async ({ gh, env, g }) => {
    if (g.ac === true && !googleVar(env)) throw new Hata('Önce Google giriş anahtarlarını Cloudflare’e gir.');
    const ayar = await kaydet(gh, (v) => uyelikAc(v, g), (x) => `Panel: site üyeliği ${x.uyelik ? 'açıldı' : 'kapatıldı'}`, 'ayar.json', (v) => JSON.stringify(v) + '\n'); return { c: { ayar }, is: `site üyeliğini ${ayar.uyelik ? 'açtı' : 'kapattı'}` };
  }],
  '/panel/api/ilan': [HERKES, async ({ gh, g }) => { const ilan = await kaydet(gh, (v) => ilanYaz(v, g), (i) => `Panel: ${i.kurum} ${g.id ? 'düzenlendi' : 'eklendi'}${sessiz(g)}`); return { c: { ilan }, is: `${ilan.kurum} ilanını ${g.id ? 'düzenledi' : 'ekledi'}` }; }],
  '/panel/api/iptal': [HERKES, async ({ gh, g }) => { const ilan = await kaydet(gh, (v) => iptalYaz(v, g), (i) => `Panel: ${i.kurum} ${g.iptal ? 'iptal edildi' : 'iptali geri alındı'}${g.iptal ? '' : ' [sessiz]'}`); return { c: { ilan }, is: `${ilan.kurum} ilanını ${g.iptal ? 'iptal etti' : 'yeniden açtı'}` }; }],
  '/panel/api/yazi': [HERKES, async ({ gh, g }) => { const yazi = await kaydet(gh, (v) => yaziYaz(v, g), (y) => `Panel: blog yazısı ${g.id ? 'düzenlendi' : 'eklendi'}, ${y.id}`, 'yazilar.json', yazilariYaz); return { c: { yazi }, is: `"${yazi.baslik}" yazısını ${g.id ? 'düzenledi' : 'ekledi'}` }; }],
  '/panel/api/yazi-sil': [HERKES, async ({ gh, g }) => { const yazi = await kaydet(gh, (v) => yaziSil(v, g), (y) => `Panel: blog yazısı silindi, ${y.id}`, 'yazilar.json', yazilariYaz); return { c: { silinen: yazi.id }, is: `"${yazi.baslik}" yazısını sildi` }; }],
  '/panel/api/ayar': [YON, async ({ gh, g }) => { const ayar = await kaydet(gh, (v) => ayarYaz(v, g), (x) => `Panel: yapay zekâ blogu ${x.yapayBlog ? 'açıldı' : 'kapatıldı'}`, 'ayar.json', (v) => JSON.stringify(v) + '\n'); return { c: { ayar }, is: `yapay zekâ blogunu ${ayar.yapayBlog ? 'açtı' : 'kapattı'}` }; }],
  '/panel/api/arama': [YON, async ({ gh, g }) => { const ad = { google: 'Google', bing: 'Bing', yandex: 'Yandex', yapay: 'yapay zekâ aramaları' }, acik = (x) => Object.keys(ad).filter((k) => x[k]).map((k) => ad[k]).join(', ') || 'hepsi kapalı'; const arama = await kaydet(gh, (v) => aramaYaz(v, g), (x) => `Panel: arama motorları, ${acik(x)}`, 'ayar.json', (v) => JSON.stringify(v) + '\n'); return { c: { arama }, is: `arama motoru ayarını değiştirdi: ${acik(arama)}` }; }],
  '/panel/api/bildirim': [YON, async ({ gh, g }) => {
    const m = bildirimYaz(g), r = await gh('actions/workflows/bildir.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: m }) });
    if (!r.ok) throw new Error(`GitHub bildirim: HTTP ${r.status}`);
    return { c: {}, is: `bildirim gönderdi: ${m.baslik}` };
  }],
  '/panel/api/kisi-ekle': [YON, kisi('ekle', (x) => `${x} kullanıcısını ekledi`)],
  '/panel/api/kisi-sifre': [YON, kisi('yenile', (x) => `${x} kullanıcısının şifresini yeniledi`)],
  '/panel/api/kisi-sil': [YON, kisi('sil', (x) => `${x} kullanıcısını sildi`)],
};

// ---- Giriş
const SURE = 24 * 3600, CEREZ = '__Secure-panel', bayt = (x) => new TextEncoder().encode(x), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function imza(sifre, metin) { const k = await crypto.subtle.importKey('raw', bayt(sifre), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, bayt(metin))); }
// Çerez: bitiş|kullanıcı|sürüm|imza. İmza PANEL_SIFRE ile atılır, elle değiştirilemez.
async function oturumYap(sifre, ad, surum, t) { const m = `${Math.floor(t / 1000) + SURE}|${ad}|${surum}`; return `${m}|${await imza(sifre, 'oturum ' + m)}`; }
async function oturum(istek, sifre, uye, t) {
  const [, m, son, ad, surum, im] = new RegExp(`(?:^|;\\s*)${CEREZ}=((\\d{10})\\|([a-z0-9._-]{3,30})\\|([a-z0-9]{1,8}))\\|([0-9a-f]{64})(?:;|$)`).exec(istek.headers.get('cookie') || '') ?? [];
  if (!m || +son <= t / 1000 || !esit(await imza(sifre, 'oturum ' + m), im)) return null;
  const rol = ad === 'admin' ? 'yonetici' : await uye.rol(ad, surum);
  return rol ? { ad, rol } : null;
}
const cerez = (deger, sure) => `${CEREZ}=${deger}; Path=/panel; Max-Age=${sure}; HttpOnly; Secure; SameSite=Strict`;

const sayfa = (html, csp, status = 200, ek = {}) => new Response(html, { status, headers: { ...GENEL, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; ${csp}`, ...ek } });
// html: { sayfa, giris }, uye: kullanıcı defteri; ikisini de isci.mjs verir.
// site: üyelik işlerini yapan işlev (uyelik.mjs).
export async function panel(istek, env, html, uye, t = Date.now(), site = null) {
  const u = new URL(istek.url), yol = u.pathname.replace(/\/$/, ''), sifre = env.PANEL_SIFRE, api = yol.startsWith('/panel/api/');
  const giris = (m, status) => sayfa(html.giris.replace('{{HATA}}', () => m), "form-action 'self'", status), git = (c) => new Response(null, { status: 303, headers: { ...GENEL, location: '/panel', 'set-cookie': c } });
  if (!sifreUygun(sifre)) return api ? json({ hata: 'Panel kapalı.' }, 403) : giris(sifre ? 'Panel kapalı: PANEL_SIFRE en az 16 karakter olmalı, içinde harf ve rakam bulunmalı.' : 'Panel kapalı: Cloudflare’de PANEL_SIFRE henüz girilmemiş.', 403);
  // Başka bir site, açık oturumu kullanarak buraya istek gönderemesin.
  if (istek.method === 'POST' && istek.headers.get('origin') !== u.origin) return json({ hata: 'İstek panelden gelmedi.' }, 403);
  if (yol === '/panel/giris' && istek.method === 'POST') {
    const ip = istek.headers.get('cf-connecting-ip') ?? '', f = await istek.formData().catch(() => null), ad = adDuzelt(f?.get('ad')), y = f?.get('sifre');
    if (!(await uye.dene(ip, t))) return giris('Çok fazla yanlış deneme oldu. 15 dakika sonra yeniden dene.', 429);
    const k = typeof y !== 'string' || !y || y.length > 200 ? null : ad === 'admin' ? (esit(await imza('giris', sifre), await imza('giris', y)) ? { surum: '0' } : null) : await uye.dogru(ad, y);
    if (!k) return giris('Kullanıcı adı ya da şifre yanlış.', 401);
    await uye.girdi(ad, ip, t); return git(cerez(await oturumYap(sifre, ad, k.surum, t), SURE));
  }
  if (yol === '/panel/cikis') return git(cerez('', 0));
  const b = await oturum(istek, sifre, uye, t);
  if (!b) return api ? json({ hata: 'Oturumun bitti. Sayfayı yenileyip yeniden gir.' }, 401) : giris('', 200);
  try {
    if (istek.method === 'GET') {
      if (yol === '/panel') { const n = crypto.randomUUID(); return sayfa(html.sayfa.replaceAll('{{N}}', n), `script-src 'nonce-${n}' ${u.origin}/s/; connect-src 'self'; form-action 'none'`); }
      if (yol === '/panel/api/veri') return json({ ...(await veri(github(env))), ben: b });
      if (yol === '/panel/api/uyelik' && b.rol === 'yonetici') return json({ ...(await site('panel')), google: googleVar(env) });
      if (yol === '/panel/api/kisiler' && b.rol === 'yonetici') return json(await uye.liste());
    }
    const is = istek.method === 'POST' && ISLER[yol];
    if (!is) return json({ hata: 'Böyle bir sayfa yok.' }, 404);
    if (!is[0].includes(b.rol)) return json({ hata: 'Bu işi yalnızca yönetici yapabilir.' }, 403);
    const g = istek.headers.get('content-type')?.startsWith('application/json') ? await istek.json().catch(() => null) : null; if (!g || typeof g !== 'object') return json({ hata: 'Boş istek.' }, 400);
    const { c, is: yazi } = await is[1]({ gh: github(env), env, uye, site, g, b, t });
    await uye.yaz(b.ad, yazi, t).catch((e) => console.error(e)); // iş bitti, kayıt tutulamazsa da sonuç bozulmaz
    return json({ tamam: true, ...c });
  } catch (e) {
    if (e instanceof Hata) return json({ hata: e.message }, 422);
    console.error(e); return json({ hata: 'GitHub şu an yanıt vermedi. Listeyi yenile, kayıt geçmediyse yeniden dene.' }, 502);
  }
}
