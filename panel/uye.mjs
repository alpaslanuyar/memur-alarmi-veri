// Sitenin /uye adresleri: Google ile giriş ve üyenin kendi işleri (isci.mjs çağırır). Kurallar ve kayıtlar uyelik.mjs'de.
// Cloudflare'den "Secret" olarak girilir, depoya yazılmaz:
//   GOOGLE_KIMLIK  Google Cloud'daki web istemcisinin kimliği (...apps.googleusercontent.com)
//   GOOGLE_GIZLI   aynı istemcinin gizli anahtarı. Değişirse bütün üyeler yeniden giriş yapar.
// Sayfaya Google betiği eklenmez; kişi Google'ın kendi sayfasına gidip döner.
import { esit } from './uyeler.mjs';
const GENEL = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-robots-tag': 'noindex' };
const json = (x, status = 200) => Response.json(x, { status, headers: GENEL });
const SURE = 30 * 86400, OTURUM = '__Host-uye', GIRIS = '__Host-uyegiris', bayt = (x) => new TextEncoder().encode(x);
const imza = async (gizli, m) => { const k = await crypto.subtle.importKey('raw', bayt('uye-oturum ' + gizli), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, bayt(m)))].map((x) => x.toString(16).padStart(2, '0')).join(''); };
const cerezOku = (istek, ad) => (istek.headers.get('cookie') || '').split(/;\s*/).find((x) => x.startsWith(ad + '='))?.slice(ad.length + 1) ?? '';
const cerez = (ad, v, sure) => `${ad}=${v}; Path=/; Max-Age=${sure}; HttpOnly; Secure; SameSite=Lax`;
const git = (yol, ...c) => { const h = new Headers({ ...GENEL, location: yol }); c.forEach((x) => h.append('set-cookie', x)); return new Response(null, { status: 303, headers: h }); };
const DON = ['/hesabim', '/oneri', '/hak-al', '/tercih-rehberi']; // girişten sonra dönülebilecek sayfalar
export const googleVar = (env) => !!(env.GOOGLE_KIMLIK && env.GOOGLE_GIZLI);

async function kim(istek, env, t) {
  const m = /^((\d{10})\.(\d{5,30}))\.([0-9a-f]{64})$/.exec(cerezOku(istek, OTURUM));
  return m && +m[2] > t / 1000 && esit(await imza(env.GOOGLE_GIZLI, m[1]), m[4]) ? m[3] : null;
}
// Kimlik belgesi Google'dan doğrudan, gizli anahtarla alındığı için imzası ayrıca denetlenmez; kime ve ne için verildiği denetlenir.
async function googleSor(env, kod, donus, nonce, t, al) {
  const r = await al('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(15000), body: new URLSearchParams({ code: kod, client_id: env.GOOGLE_KIMLIK, client_secret: env.GOOGLE_GIZLI, redirect_uri: donus, grant_type: 'authorization_code' }) });
  if (!r.ok) throw new Error(`Google giriş: HTTP ${r.status}`);
  const k = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob((await r.json()).id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(k.iss) || k.aud !== env.GOOGLE_KIMLIK || !(k.exp > t / 1000) || k.nonce !== nonce || !/^\d{5,30}$/.test(k.sub)) throw new Error('Google kimliği doğrulanamadı');
  return { id: k.sub, ad: k.name || k.email || 'Üye', eposta: k.email || '' };
}
// site(ne, ...bilgi): uyelik.mjs'deki işi yapar.
export async function uye(istek, env, site, t = Date.now(), al = fetch) {
  const u = new URL(istek.url), yol = u.pathname, donus = u.origin + '/uye/donus';
  if (!googleVar(env)) return yol.startsWith('/uye/api/') ? json({ hata: 'Üyelik henüz açılmadı.' }, 503) : git('/giris');
  if (istek.method === 'GET' && yol === '/uye/giris') {
    const s = crypto.randomUUID(), n = crypto.randomUUID(), d = DON.includes(u.searchParams.get('don')) ? u.searchParams.get('don') : '/hesabim';
    return git('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: env.GOOGLE_KIMLIK, response_type: 'code', scope: 'openid email profile', redirect_uri: donus, state: s, nonce: n, prompt: 'select_account' }), cerez(GIRIS, `${s}.${n}.${DON.indexOf(d)}`, 600));
  }
  if (istek.method === 'GET' && yol === '/uye/donus') {
    const [s, n, d] = cerezOku(istek, GIRIS).split('.'), sil = cerez(GIRIS, '', 0);
    if (!s || !n || !esit(u.searchParams.get('state') || '', s) || !u.searchParams.get('code')) return git('/giris?hata=1', sil);
    try {
      const k = await googleSor(env, u.searchParams.get('code'), donus, n, t, al); await site('giris', k, t);
      const m = `${Math.floor(t / 1000) + SURE}.${k.id}`; return git(DON[d] || '/hesabim', sil, cerez(OTURUM, `${m}.${await imza(env.GOOGLE_GIZLI, m)}`, SURE));
    } catch (e) { console.error(e); return git('/giris?hata=1', sil); }
  }
  if (istek.method !== 'POST' || !yol.startsWith('/uye/api/')) return git('/');
  // Başka bir site, açık oturumu kullanarak buraya istek gönderemesin.
  if (istek.headers.get('origin') !== u.origin || !istek.headers.get('content-type')?.startsWith('application/json')) return json({ hata: 'İstek siteden gelmedi.' }, 403);
  const is = yol.slice(9), id = await kim(istek, env, t), y = await istek.text(); let g;
  try { g = y.length > 2000 ? null : JSON.parse(y); } catch { g = null; } if (!g || typeof g !== 'object') return json({ hata: 'Boş istek.' }, 400);
  const kapat = (c) => { const r = json(c); r.headers.append('set-cookie', cerez(OTURUM, '', 0)); return r; };
  if (is === 'ben') return json(await site('ben', id)); if (is === 'cikis') return kapat(await site('ben', null));
  if (!id) return json({ hata: 'Önce giriş yap.' }, 401);
  const c = is === 'kullan' ? await site('kullan', id, g, t) : is === 'odeme-ac' ? await site('odemeAc', id, g, t) : is === 'gonderdim' ? await site('gonderdim', id, g, t) : is === 'sil' ? await site('sil', id) : { hata: 'Böyle bir iş yok.' };
  return c.hata ? json(c, 422) : is === 'sil' ? kapat(c) : json(c);
}
