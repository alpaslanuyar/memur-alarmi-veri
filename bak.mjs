import { form } from './iskur.mjs';
import { coz } from './robot.mjs';
let c = {};
const al = async (u, v) => { await new Promise((r) => setTimeout(r, 900)); try { const r = await fetch(u, { method: v ? 'POST' : 'GET', body: v && new URLSearchParams(v), signal: AbortSignal.timeout(45000), headers: { cookie: Object.entries(c).map((x) => x.join('=')).join('; ') } }); for (const x of r.headers.getSetCookie()) { const [a, ...d] = x.split(';')[0].split('='); c[a] = d.join('='); } return { k: r.status, u: r.url, t: await r.text() }; } catch (e) { return { k: String(e), u, t: '' }; } };
const duz = (x) => coz(x.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>|&nbsp;?/g, ' '));

const secenek = (t, ad) => [...(t.match(new RegExp(`<select[^>]*name="[^"]*${ad}"[^>]*>([\\s\\S]*?)</select>`))?.[1] ?? '').matchAll(/<option[^>]*value="([^"]*)"[^>]*>([^<]*)/g)].map((m) => [m[1], coz(m[2])]).filter((x) => x[0]);
for (const [ad, u] of [['TYP', 'https://esube.iskur.gov.tr/Typ/TypArama.aspx'], ['IUP', 'https://esube.iskur.gov.tr/Istihdam/IstIupArama.aspx']]) {
  const r = await al(u); console.log('S', ad, r.k, r.u, r.t.length, 'captcha', /captcha/i.test(r.t)); if (r.k !== 200) continue;
  const f = form(r.t), adlar = Object.keys(f).filter((x) => !/__|hdnMenu/.test(x)); console.log('F', adlar.join(' '), '| selects', [...r.t.matchAll(/<select[^>]*name="([^"]+)"/g)].map((m) => m[1]).join(' '));
  const ara = [...r.t.matchAll(/__doPostBack\(&#39;([^&]+)&#39;/g)].map((m) => m[1]).find((x) => /Search/.test(x)); const ilAd = [...r.t.matchAll(/<select[^>]*name="([^"]+)"/g)].map((m) => m[1]).find((x) => /Il$/i.test(x)); console.log('F ara', ara, ilAd);
  const iller = secenek(r.t, ilAd?.split('$').pop() ?? '-'); console.log('F il', iller.length, JSON.stringify(iller.slice(0, 3)));
  const say = {}; let ornek = 0;
  for (const [k, il] of iller) {
    const q = await al(u, { ...f, [ilAd]: k, __EVENTTARGET: ara, __EVENTARGUMENT: '' }), e = duz(q.t), n = Number(e.match(/Toplam Kayıt\s*:?\s*(\d+)/)?.[1] ?? NaN), tr = [...q.t.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map((m) => duz(m[1])).filter((x) => /\d{2}\.\d{2}\.20\d\d|\d{1,2}\.\d{2}\.20\d\d/.test(x));
    say[il] = isNaN(n) ? tr.length : n;
    if (tr.length && ornek < 4) { ornek++; console.log('ORNEK', ad, il, q.t.length, 'satir', tr.length); for (const x of tr.slice(0, 4)) console.log('R', x.slice(0, 420)); console.log('D', JSON.stringify([...new Set([...q.t.matchAll(/[\w./]*\.aspx\?\w+=/g)].map((m) => m[0]))].slice(0, 8)), 'sayfa', e.match(/.{0,60}Sonraki.{0,80}/)?.[0]); const b = [...q.t.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => duz(m[1])).filter(Boolean); console.log('B', b.join(' | ')); }
    else if (!tr.length && !ornek && Object.keys(say).length === 1) console.log('BOS', il, e.match(/&times;(.{0,200})/)?.[1], q.t.length);
  }
  console.log('SAYI', ad, Object.values(say).reduce((a, b) => a + b, 0), JSON.stringify(Object.fromEntries(Object.entries(say).filter((x) => x[1]))));
}
