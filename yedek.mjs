// Cloudflare'de çalışır (wrangler.jsonc). GitHub robotu zamanında çalışmadıysa onu uyandırır, akşam ve pazar bildirimlerini başlatır; ilan okumaz.
// Gizli anahtar: GITHUB_ANAHTAR. Yalnızca bu depo için, yalnızca "Actions: Read and write" izinli GitHub anahtarı. Cloudflare panelinden girilir, depoya yazılmaz.
const DEPO = 'https://api.github.com/repos/alpaslanuyar/memur-alarmi-veri/actions/workflows/';
const ARA = 9 * 60000; // Son çalışma bundan yeniyse GitHub işini yapıyor demektir.

const baglan = (anahtar, al) => async (yol, o) => {
  const r = await al(DEPO + yol, { ...o, signal: AbortSignal.timeout(20000), headers: { authorization: `Bearer ${anahtar}`, accept: 'application/vnd.github+json', 'user-agent': 'memur-alarmi-yedek', 'x-github-api-version': '2022-11-28' } });
  if (!r.ok) throw new Error(`GitHub ${yol.split('?')[0]}: HTTP ${r.status}`);
  return r;
};
// Günlük işler, UTC. Türkiye 3 saat ileride: 18.53-20.00 ve pazar 19.37-21.00. İlk uygun turda başlar, o gün bir kez başladıysa tekrar başlamaz.
const ISLER = [{ ne: 'yarin-son-gun', ilk: 15 * 60 + 53, son: 17 * 60 }, { ne: 'haftalik-ozet', ilk: 16 * 60 + 37, son: 18 * 60, gun: 0 }];
export async function gunlukIsler(anahtar, simdi = Date.now(), al = fetch) {
  if (!anahtar) return [];
  const iste = baglan(anahtar, al), d = new Date(simdi), dk = d.getUTCHours() * 60 + d.getUTCMinutes(), yapilan = [];
  for (const i of ISLER) {
    if (dk < i.ilk || dk >= i.son || (i.gun !== undefined && d.getUTCDay() !== i.gun)) continue;
    const gunBasi = d.toISOString().slice(0, 10);
    const l = (await (await iste(`bildir.yml/runs?event=workflow_dispatch&per_page=50&created=${encodeURIComponent('>=' + gunBasi)}`)).json()).workflow_runs;
    if (l.some((x) => x.display_title === i.ne)) continue;
    await iste('bildir.yml/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main', inputs: { ne: i.ne } }) });
    yapilan.push(i.ne);
  }
  return yapilan;
}
export async function uyandir(anahtar, simdi = Date.now(), al = fetch) {
  if (!anahtar) return 'GITHUB_ANAHTAR tanımlı değil, yedek beklemede';
  const iste = baglan(anahtar, al), son = (await (await iste('robot.yml/runs?per_page=1')).json()).workflow_runs[0];
  if (son && simdi - new Date(son.created_at).getTime() < ARA) return 'Robot zamanında çalışmış';
  await iste('robot.yml/dispatches', { method: 'POST', body: '{"ref":"main"}' });
  return 'Robot geç kalmış, uyandırıldı';
}
export default {
  // Biri hata verse de diğeri çalışır; hata Cloudflare'in kaydında görünür.
  async scheduled(_, env) {
    const s = await Promise.allSettled([uyandir(env.GITHUB_ANAHTAR), gunlukIsler(env.GITHUB_ANAHTAR)]);
    for (const x of s) console.log(x.value ?? String(x.reason));
    const h = s.find((x) => x.status === 'rejected'); if (h) throw h.reason;
  },
  // Listeler dosya olarak dağıtılır; olmayan bir adres sorulursa buraya düşer.
  fetch: () => new Response('Bulunamadı', { status: 404 }),
};
