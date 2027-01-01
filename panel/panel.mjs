// Yönetim paneli (Cloudflare Worker). Değişikliği GitHub'daki listeye yazar; site ve uygulama oradan yenilenir.
// İki kilidi vardır, biri açık değilse hiçbir şey göstermez: Cloudflare Access girişi ve PANEL_EPOSTA.
// Gizli değerler Cloudflare'den girilir, depoya yazılmaz:
//   PANEL_EPOSTA    panele girebilecek tek e-posta
//   GITHUB_ANAHTAR  yalnızca bu depo için, "Contents" ve "Actions" Read and write izinli GitHub anahtarı
import SAYFA from './sayfa.html';
import YAZI from '../site/dosya/figtree.woff2';
import YAZI2 from '../site/dosya/figtree-ext.woff2';
import { bildirimYaz, Hata, ilanYaz, iptalYaz, yaz } from './kural.mjs';

const DEPO = 'https://api.github.com/repos/alpaslanuyar/memur-alarmi-veri/', SITE = 'https://memur-alarmi-veri.alpaslanuyar.workers.dev';
const GENEL = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer' };
const json = (x, status = 200) => Response.json(x, { status, headers: GENEL });
const kapali = (m) => new Response(`<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Panel kapalı</title><body style="font:18px/1.5 system-ui;max-width:34em;margin:15vh auto;padding:0 20px"><h1>Panel kapalı</h1><p>${m}</p>`, { status: 403, headers: { ...GENEL, 'content-type': 'text/html; charset=utf-8' } });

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
  '/api/ilan': (gh, g) => kaydet(gh, (v) => ilanYaz(v, g), (i) => `Panel: ${i.kurum} ${g.id ? 'düzenlendi' : 'eklendi'}${sessiz(g)}`),
  '/api/iptal': (gh, g) => kaydet(gh, (v) => iptalYaz(v, g), (i) => `Panel: ${i.kurum} ${g.iptal ? 'iptal edildi' : 'iptali geri alındı'}${g.iptal ? '' : ' [sessiz]'}`),
  '/api/bildirim': async (gh, g) => {
    const r = await gh('actions/workflows/bildir.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: bildirimYaz(g) }) });
    if (!r.ok) throw new Error(`GitHub bildirim: HTTP ${r.status}`);
  },
};

export async function girebilir(env, ctx) {
  if (!ctx.access) return 'Cloudflare Access bu panelde henüz açık değil. Worker sayfasında Access sekmesinden aç.';
  if (!env.PANEL_EPOSTA) return 'PANEL_EPOSTA henüz girilmemiş.';
  const e = (await ctx.access.getIdentity())?.email;
  return typeof e === 'string' && e.trim().toLowerCase() === env.PANEL_EPOSTA.trim().toLowerCase() ? '' : 'Bu e-posta adresi panele giremez.';
}
export default {
  async fetch(istek, env, ctx) {
    const u = new URL(istek.url), red = await girebilir(env, ctx);
    if (red) return u.pathname.startsWith('/api/') ? json({ hata: red }, 403) : kapali(red);
    try {
      if (istek.method === 'GET') {
        if (u.pathname === '/') {
          const n = crypto.randomUUID();
          return new Response(SAYFA.replaceAll('{{N}}', n), { headers: { ...GENEL, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `default-src 'none'; script-src 'nonce-${n}'; style-src 'unsafe-inline'; font-src 'self'; connect-src 'self' ${SITE}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` } });
        }
        const f = { '/figtree.woff2': YAZI, '/figtree-ext.woff2': YAZI2 }[u.pathname];
        if (f) return new Response(f, { headers: { ...GENEL, 'content-type': 'font/woff2', 'cache-control': 'private, max-age=2592000' } });
        if (u.pathname === '/api/veri') return json(await veri(github(env)));
      }
      const is = istek.method === 'POST' && ISLER[u.pathname];
      if (!is) return json({ hata: 'Böyle bir sayfa yok.' }, 404);
      // Başka bir site, açık oturumu kullanarak buraya istek gönderemesin.
      if (istek.headers.get('origin') !== u.origin || !istek.headers.get('content-type')?.startsWith('application/json')) return json({ hata: 'İstek panelden gelmedi.' }, 403);
      const g = await istek.json().catch(() => null); if (!g || typeof g !== 'object') return json({ hata: 'Boş istek.' }, 400);
      return json({ tamam: true, ilan: await is(github(env), g) });
    } catch (e) {
      if (e instanceof Hata) return json({ hata: e.message }, 422);
      console.error(e); return json({ hata: 'GitHub şu an yanıt vermedi. Listeyi yenile, kayıt geçmediyse yeniden dene.' }, 502);
    }
  },
};
