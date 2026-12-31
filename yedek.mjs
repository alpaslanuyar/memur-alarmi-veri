// Cloudflare'de çalışır (wrangler.jsonc). GitHub robotu zamanında çalışmadıysa onu uyandırır; ilan okumaz, bildirim göndermez.
// Gizli anahtar: GITHUB_ANAHTAR. Yalnızca bu depo için, yalnızca "Actions: Read and write" izinli GitHub anahtarı. Cloudflare panelinden girilir, depoya yazılmaz.
const ROBOT = 'https://api.github.com/repos/alpaslanuyar/memur-alarmi-veri/actions/workflows/robot.yml';
const ARA = 9 * 60000; // Son çalışma bundan yeniyse GitHub işini yapıyor demektir.

export async function uyandir(anahtar, simdi = Date.now(), al = fetch) {
  if (!anahtar) return 'GITHUB_ANAHTAR tanımlı değil, yedek beklemede';
  const iste = async (yol, o) => {
    const r = await al(ROBOT + yol, { ...o, signal: AbortSignal.timeout(20000), headers: { authorization: `Bearer ${anahtar}`, accept: 'application/vnd.github+json', 'user-agent': 'memur-alarmi-yedek', 'x-github-api-version': '2022-11-28' } });
    if (!r.ok) throw new Error(`GitHub ${yol.split('?')[0]}: HTTP ${r.status}`);
    return r;
  };
  const son = (await (await iste('/runs?per_page=1')).json()).workflow_runs[0];
  if (son && simdi - new Date(son.created_at).getTime() < ARA) return 'Robot zamanında çalışmış';
  await iste('/dispatches', { method: 'POST', body: '{"ref":"main"}' });
  return 'Robot geç kalmış, uyandırıldı';
}
export default {
  async scheduled(_, env) { console.log(await uyandir(env.GITHUB_ANAHTAR)); },
  // Listeler dosya olarak dağıtılır; olmayan bir adres sorulursa buraya düşer.
  fetch: () => new Response('Bulunamadı', { status: 404 }),
};
