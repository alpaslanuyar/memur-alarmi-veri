// Cloudflare zamanlayıcısında çalışır. Panelde Bing ya da Yandex açıksa değişen ve yeni sayfaları onlara bildirir (IndexNow). Google bu yolu kullanmaz, site haritasını okur.
// al: yayındaki indexnow.json'u okur (kapalıysa dosya yoktur). d: { oku(motor), yaz(motor, sayfalar) }, en son ne bildirildiğini tutar.
const UC = { bing: 'https://www.bing.com/indexnow', yandex: 'https://yandex.com/indexnow' };
export const degisen = (eski, yeni) => [...Object.keys(yeni).filter((k) => eski[k] !== yeni[k]), ...Object.keys(eski).filter((k) => !(k in yeni))];
export async function haberVer(al, d, iste = fetch) {
  const r = await al(); if (!r.ok) return 'Arama motorları kapalı';
  const v = await r.json(), s = [];
  for (const m of v.motor) {
    const e = await d.oku(m), l = degisen(e?.adres === v.adres ? e.sayfa : {}, v.sayfa).slice(0, 5000);
    if (!l.length) continue;
    const c = await iste(UC[m], { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(v.adres).host, key: v.anahtar, keyLocation: `${v.adres}/${v.anahtar}.txt`, urlList: l.map((x) => v.adres + x) }) });
    // Kaydedilmeyen gönderim bir sonraki turda yeniden denenir.
    if (c.ok) await d.yaz(m, { adres: v.adres, sayfa: v.sayfa });
    s.push(`${m}: ${l.length} sayfa, HTTP ${c.status}`);
  }
  return s.join('; ') || 'Arama motorlarına bildirilecek değişiklik yok';
}
