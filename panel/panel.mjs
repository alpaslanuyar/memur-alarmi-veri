// Yönetim paneli, sitenin /panel adresinde çalışır (isci.mjs). Değişikliği GitHub'daki listeye yazar; site ve uygulama oradan yenilenir.
// Gizli değerler Cloudflare'den girilir, depoya yazılmaz:
//   PANEL_SIFRE     en az 16 karakter, içinde harf ve rakam. Değişince açık oturumların hepsi kapanır.
//   GITHUB_ANAHTAR  yalnızca bu depo için, "Contents" ve "Actions" Read and write izinli GitHub anahtarı
// Siteye reklam ya da başka bir dış betik eklenmeden önce panel ayrı bir alt adrese (panel.alanadi) taşınmalı: aynı adresteki betik açık oturumu kullanabilir.
import { bildirimYaz, Hata, ilanYaz, iptalYaz, yaz } from './kural.mjs';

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
async function kaydet(gh, degistir, mesaj) {
  for (let k = 0; k < 4; k++) {
    const { sha, v } = await dosya(gh, 'ilanlar.json'), s = degistir(v);
    const r = await gh('contents/ilanlar.json', { method: 'PUT', body: JSON.stringify({ branch: 'main', sha, message: mesaj(s.i), content: b64(yaz(s.v)) }) });
    if (r.ok) return s.i;
    if (r.status !== 409) throw new Error(`GitHub kayıt: HTTP ${r.status}`);
  }
  throw new Hata('Liste o anda robot tarafından da değişti. Bir dakika sonra yeniden dene.');
}
async function veri(gh) {
  const son = async (yol) => (await (await gh(yol)).json()).workflow_runs?.[0];
  const [a, d, t, robot, bildir] = await Promise.all([dosya(gh, 'ilanlar.json'), dosya(gh, 'duyuru.json'), dosya(gh, 'takvim.json'), son('actions/workflows/robot.yml/runs?per_page=1&status=completed'), son('actions/workflows/bildir.yml/runs?per_page=1')]);
  const kisa = (r) => r && { t: r.run_started_at, sonuc: r.conclusion, durum: r.status, ad: r.display_title };
  return { guncelleme: a.v.guncelleme, ilanlar: a.v.ilanlar, beklenen: a.v.beklenen ?? [], sinavlar: t.v.sinavlar, bekleyen: d.v.duyurular.filter((x) => x.goster).map(({ id, kurum, ad, bas }) => ({ id, kurum, ad, bas })), robot: kisa(robot), bildir: kisa(bildir) };
}
const sessiz = (g) => (g.bildir === true ? '' : ' [sessiz]'); // bildir.yml bu işareti görünce bildirim göndermez
const ISLER = {
  '/panel/api/ilan': (gh, g) => kaydet(gh, (v) => ilanYaz(v, g), (i) => `Panel: ${i.kurum} ${g.id ? 'düzenlendi' : 'eklendi'}${sessiz(g)}`),
  '/panel/api/iptal': (gh, g) => kaydet(gh, (v) => iptalYaz(v, g), (i) => `Panel: ${i.kurum} ${g.iptal ? 'iptal edildi' : 'iptali geri alındı'}${g.iptal ? '' : ' [sessiz]'}`),
  '/panel/api/bildirim': async (gh, g) => {
    const r = await gh('actions/workflows/bildir.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: bildirimYaz(g) }) });
    if (!r.ok) throw new Error(`GitHub bildirim: HTTP ${r.status}`);
  },
};

// ---- Giriş
const SURE = 24 * 3600, CEREZ = '__Secure-panel', bayt = (x) => new TextEncoder().encode(x), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export const sifreUygun = (s) => typeof s === 'string' && s.length >= 16 && /\p{L}/u.test(s) && /\d/.test(s) && new Set(s).size >= 8;
async function imza(sifre, metin) { const k = await crypto.subtle.importKey('raw', bayt(sifre), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, bayt(metin))); }
// Karşılaştırma süresi kaç harfin tuttuğunu belli etmesin diye bütün uzunluk gezilir.
const esit = (a, b) => { let f = a.length ^ b.length; for (let k = 0; k < a.length; k++) f |= a.charCodeAt(k) ^ (b.charCodeAt(k) || 0); return f === 0; };
const oturumYap = async (sifre, t) => { const son = Math.floor(t / 1000) + SURE; return `${son}.${await imza(sifre, 'oturum ' + son)}`; };
async function oturumVar(istek, sifre, t) {
  const [, son, im] = new RegExp(`(?:^|;\\s*)${CEREZ}=(\\d{10})\\.([0-9a-f]{64})(?:;|$)`).exec(istek.headers.get('cookie') || '') ?? [];
  return !!son && +son > t / 1000 && esit(await imza(sifre, 'oturum ' + son), im);
}
const cerez = (deger, sure) => `${CEREZ}=${deger}; Path=/panel; Max-Age=${sure}; HttpOnly; Secure; SameSite=Strict`;
// Aynı adresten 15 dakikada 10 yanlış denemeden sonra bekletir. Sayaç Cloudflare'in o anki kopyasında durur; asıl koruma şifrenin uzunluğudur.
const YANLIS = new Map();
const kilitli = (ip, t) => { const l = (YANLIS.get(ip) ?? []).filter((x) => x > t - 9e5); if (l.length) YANLIS.set(ip, l); else YANLIS.delete(ip); return l.length >= 10; };
const yanlis = (ip, t) => { if (YANLIS.size > 5000) YANLIS.clear(); YANLIS.set(ip, [...(YANLIS.get(ip) ?? []), t]); };

const sayfa = (html, csp, status = 200, ek = {}) => new Response(html, { status, headers: { ...GENEL, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; ${csp}`, ...ek } });
// html: { sayfa, giris }, isci.mjs verir.
export async function panel(istek, env, html, t = Date.now()) {
  const u = new URL(istek.url), yol = u.pathname.replace(/\/$/, ''), sifre = env.PANEL_SIFRE, api = yol.startsWith('/panel/api/');
  const giris = (m, status) => sayfa(html.giris.replace('{{HATA}}', () => m), "form-action 'self'", status), git = (c) => new Response(null, { status: 303, headers: { ...GENEL, location: '/panel', 'set-cookie': c } });
  if (!sifreUygun(sifre)) return api ? json({ hata: 'Panel kapalı.' }, 403) : giris(sifre ? 'Panel kapalı: PANEL_SIFRE en az 16 karakter olmalı, içinde harf ve rakam bulunmalı.' : 'Panel kapalı: Cloudflare’de PANEL_SIFRE henüz girilmemiş.', 403);
  // Başka bir site, açık oturumu kullanarak buraya istek gönderemesin.
  if (istek.method === 'POST' && istek.headers.get('origin') !== u.origin) return json({ hata: 'İstek panelden gelmedi.' }, 403);
  if (yol === '/panel/giris' && istek.method === 'POST') {
    const ip = istek.headers.get('cf-connecting-ip') ?? '';
    if (kilitli(ip, t)) return giris('Çok fazla yanlış deneme oldu. 15 dakika sonra yeniden dene.', 429);
    const f = await istek.formData().catch(() => null), y = f?.get('sifre');
    if (typeof y === 'string' && y.length <= 200 && esit(await imza('giris', sifre), await imza('giris', y))) { YANLIS.delete(ip); return git(cerez(await oturumYap(sifre, t), SURE)); }
    yanlis(ip, t); return giris('Şifre yanlış.', 401);
  }
  if (yol === '/panel/cikis') return git(cerez('', 0));
  if (!(await oturumVar(istek, sifre, t))) return api ? json({ hata: 'Oturumun bitti. Sayfayı yenileyip yeniden gir.' }, 401) : giris('', 200);
  try {
    if (istek.method === 'GET') {
      if (yol === '/panel') { const n = crypto.randomUUID(); return sayfa(html.sayfa.replaceAll('{{N}}', n), `script-src 'nonce-${n}'; connect-src 'self'; form-action 'none'`); }
      if (yol === '/panel/api/veri') return json(await veri(github(env)));
    }
    const is = istek.method === 'POST' && ISLER[yol];
    if (!is) return json({ hata: 'Böyle bir sayfa yok.' }, 404);
    const g = istek.headers.get('content-type')?.startsWith('application/json') ? await istek.json().catch(() => null) : null; if (!g || typeof g !== 'object') return json({ hata: 'Boş istek.' }, 400);
    return json({ tamam: true, ilan: await is(github(env), g) });
  } catch (e) {
    if (e instanceof Hata) return json({ hata: e.message }, 422);
    console.error(e); return json({ hata: 'GitHub şu an yanıt vermedi. Listeyi yenile, kayıt geçmediyse yeniden dene.' }, 502);
  }
}
