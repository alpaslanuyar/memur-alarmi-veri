import { form } from './iskur.mjs';
import { coz } from './robot.mjs';
let c = {};
const al = async (u, v) => { await new Promise((r) => setTimeout(r, 900)); try { const r = await fetch(u, { method: v ? 'POST' : 'GET', body: v && new URLSearchParams(v), signal: AbortSignal.timeout(45000), headers: { cookie: Object.entries(c).map((x) => x.join('=')).join('; ') } }); for (const x of r.headers.getSetCookie()) { const [a, ...d] = x.split(';')[0].split('='); c[a] = d.join('='); } return { k: r.status, u: r.url, t: await r.text() }; } catch (e) { return { k: String(e), u, t: '' }; } };
const duz = (x) => coz(x.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>|&nbsp;?/g, ' '));
const gor = new Set();
for (const s of ['https://www.iskur.gov.tr/', 'https://esube.iskur.gov.tr/', 'https://esube.iskur.gov.tr/Istihdam/IstIupArama.aspx']) { const { k, t } = await al(s); console.log('S', s, k, t.length);
  for (const [, h, a] of t.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) if (/typ|toplum|iup|uyum|genc|kurs/i.test(h + a) && /esube|aspx|program/i.test(h) && !gor.has(h)) { gor.add(h); console.log('L', h.slice(0, 150), '|', duz(a).slice(0, 80)); } }
for (const u of ['https://esube.iskur.gov.tr/Istihdam/IstIupArama.aspx', 'https://esube.iskur.gov.tr/Istihdam/IstTypArama.aspx', 'https://esube.iskur.gov.tr/Istihdam/TypArama.aspx']) {
  const r = await al(u); console.log('S', u, r.k, r.u, r.t.length, 'captcha', /captcha/i.test(r.t)); if (r.k !== 200) continue;
  for (const [x] of r.t.matchAll(/<(?:input|select|button)[^>]+>/g)) { const n = x.match(/name="([^"]+)"/)?.[1]; if (n && !/__VIEW|__EVENT|hdnMenu/.test(n)) console.log('F', n, x.match(/type="([^"]+)"/)?.[1] ?? 'select', (x.match(/value="([^"]*)"/)?.[1] ?? '').slice(0, 40)); }
  const h = [...new Set([...r.t.matchAll(/__doPostBack\(&#39;([^&]+)&#39;/g)].map((m) => m[1]))]; console.log('H', h.slice(0, 20));
  const d = duz(r.t); console.log('T', d.slice(0, 200), '...', d.slice(-900));
  const ara = h.find((x) => /Search|Ara$|btnAra/i.test(x));
  if (ara) { const q = await al(u, { ...form(r.t), __EVENTTARGET: ara, __EVENTARGUMENT: '' }), e = duz(q.t); console.log('S sonuc', q.k, q.t.length, e.match(/Toplam Kayıt:?\s*\d+/)?.[0], ara); const i = e.search(/Sırala|Toplam Kayıt|Kontenjan|Son Başvuru/); console.log('R', e.slice(Math.max(0, i - 300), i + 2600)); console.log('D', [...new Set([...q.t.matchAll(/[\w/]*Detay\w*\.aspx\?\w+=/g)].map((m) => m[0]))]); }
}
