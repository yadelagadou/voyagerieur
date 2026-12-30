// IndexNow : prévient Bing (et les moteurs partenaires) des pages nouvelles ou modifiées.
// La clé est publique par principe : le moteur la relit sur le site pour vérifier l'envoi.
export const CLE = '354e1e5cf82d84a3c9088a82ffbaba13';

const lirePlan = xml => new Map([...(xml || '').matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]*)<\/lastmod>/g)]
  .map(m => [m[1].replaceAll('&amp;', '&'), m[2]]));

// Adresses nouvelles, modifiées ou retirées entre deux plans du site
export function changements(avant, apres) {
  const a = lirePlan(avant), b = lirePlan(apres);
  return [...[...b].filter(([u, date]) => a.get(u) !== date).map(([u]) => u), ...[...a.keys()].filter(u => !b.has(u))];
}
export const message = (site, urls) => ({ host: new URL(site).host, key: CLE, keyLocation: `${site}${CLE}.txt`, urlList: urls.slice(0, 10000) });
