// Arama motoru ayarları: ayar.json içindeki "arama". Panelden değişir, site kurulurken yap.mjs okur, zamanlayıcı (bing-yandex.mjs) Bing ve Yandex'e haber verir.
// Alan adı girilmeden hiçbiri açılamaz: ücretsiz workers.dev adresi aramalara girerse sonradan alan adına taşımak sıralamayı bozar.
export const MOTOR = ['google', 'bing', 'yandex', 'yapay'];
export const KAPALI = { adres: '', google: false, bing: false, yandex: false, yapay: false, kod: { google: '', bing: '', yandex: '' }, anahtar: '' };
export const ESKI = 'https://memur-alarmi-veri.alpaslanuyar.workers.dev';
// Yapay zekâ aramalarının okuyucuları (ChatGPT, Claude, Perplexity). Google'ın yapay zekâ özetleri Google ayarına bağlıdır.
const YAPAY = ['OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot', 'PerplexityBot', 'Perplexity-User'];
export const adresDuzelt = (x) => { const m = /^(?:https?:\/\/)?((?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24})\/?$/.exec(String(x ?? '').trim().toLowerCase()); return m && !m[1].endsWith('.workers.dev') ? 'https://' + m[1] : ''; };
// Google "google123.html" ya da bütün <meta> satırı yapıştırılsa da yalnız kod alınır.
export const kodDuzelt = (x) => { const s = String(x ?? '').trim(), k = /content\s*=\s*["']([^"']+)["']/i.exec(s)?.[1] ?? s; return /^[\w-]{0,100}$/.test(k) ? k : null; };
export function aramaOku(ayar) {
  const a = ayar?.arama ?? {}, adres = adresDuzelt(a.adres);
  const o = { ...KAPALI, adres, anahtar: /^[a-f0-9]{32}$/.test(a.anahtar ?? '') ? a.anahtar : '', kod: Object.fromEntries(['google', 'bing', 'yandex'].map((k) => [k, kodDuzelt(a.kod?.[k]) || ''])) };
  for (const k of MOTOR) o[k] = !!adres && a[k] === true;
  return o;
}
export const acikMi = (a) => a.google || a.bing || a.yandex;
// Sayfa başlığındaki satırlar. Hepsi kapalıysa herkese "listeleme" denir; bazısı açıksa yalnız kapalı olana denir.
export function metalar(a, kisisel) {
  if (kisisel || !acikMi(a)) return '<meta name="robots" content="noindex">';
  return '<meta name="robots" content="max-image-preview:large">' + [['google', 'googlebot'], ['bing', 'bingbot'], ['yandex', 'yandex']].filter(([k]) => !a[k]).map(([, ad]) => `<meta name="${ad}" content="noindex">`).join('');
}
export const dogrulama = (a) => [['google', 'google-site-verification'], ['bing', 'msvalidate.01'], ['yandex', 'yandex-verification']].filter(([k]) => a.kod[k]).map(([k, ad]) => `<meta name="${ad}" content="${a.kod[k]}">`).join('');
export const robots = (a) => `User-agent: *\nAllow: /\n${a.yapay ? '' : `\n${YAPAY.map((x) => `User-agent: ${x}`).join('\n')}\nDisallow: /\n`}${acikMi(a) ? `\nSitemap: ${a.adres}/sitemap.xml\n` : ''}`;
