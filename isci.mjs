// Cloudflare Worker girişi (wrangler.jsonc). Siteyi ve listeleri Cloudflare dosya olarak dağıtır; buraya yalnızca /panel ve zamanlayıcı gelir.
import yedek from './yedek.mjs';
import { panel } from './panel/panel.mjs';
import sayfa from './panel/sayfa.html';
import giris from './panel/giris.html';

export default {
  scheduled: yedek.scheduled,
  fetch: (istek, env) => (/^\/panel(\/|$)/.test(new URL(istek.url).pathname) ? panel(istek, env, { sayfa, giris }) : yedek.fetch()),
};
