// Lit le flux YouTube et met à jour les vidéos. N'efface jamais rien.
export const CHAINE = 'UCc34U2mPCondPLKXtT1VGjg';
export const FLUX = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHAINE}`;

// Le flux principal mélange tout : une série de Shorts en chasse les vidéos longues. Ces deux listes complètent.
export const COMPLEMENTS = ['UULF', 'UUSH'].map(p => `https://www.youtube.com/feeds/videos.xml?playlist_id=${p}${CHAINE.slice(2)}`);

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decoder = s => s.replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1').replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => {
  if (n) return ENTITES[n] ?? m;
  const c = parseInt(h || d, h ? 16 : 10);
  return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : '';
});
const champ = (x, nom) => { const m = x.match(new RegExp(`<${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</${nom}>`)); return m ? decoder(m[1].trim()) : null; };

export function lireFlux(xml) {
  if (!/<feed[\s>]/.test(xml) || !/<\/feed>\s*$/.test(xml)) throw new Error('réponse illisible ou incomplète');
  if (!xml.includes(CHAINE)) throw new Error('ce flux n’est pas celui de la chaîne');
  const videos = xml.split('<entry>').slice(1).map(e => ({
    id: champ(e, 'yt:videoId'), titre: champ(e, 'title'), publie: champ(e, 'published'),
    description: champ(e, 'media:description'), short: /<link rel="alternate" href="[^"]*\/shorts\//.test(e),
  })).filter(v => /^[\w-]{11}$/.test(v.id || '') && v.titre && !Number.isNaN(Date.parse(v.publie)));
  if (!videos.length) throw new Error('flux vide');
  return videos;
}

export async function telecharger(url = FLUX, { requete = fetch, essais = 4, attendre = n => new Promise(ok => setTimeout(ok, n * 5000)) } = {}) {
  let erreur;
  for (let n = 1; n <= essais; n++) {
    try {
      const r = await requete(url, { signal: AbortSignal.timeout(20000), headers: { 'accept-language': 'fr' } });
      if (!r.ok) throw new Error(`YouTube a répondu ${r.status}`);
      return lireFlux(await r.text());
    } catch (e) { erreur = e; if (n < essais) await attendre(n); }
  }
  throw erreur;
}

/** Ajoute les nouvelles vidéos et actualise celles encore dans le flux. */
export function fusionner(existantes, flux) {
  const videos = { ...existantes }, ajoutees = [], modifiees = [];
  for (const { id, titre, publie, description, short } of flux) {
    const avant = videos[id];
    if (!avant) {
      videos[id] = { titre, publie: new Date(publie).toISOString(), description: description ?? '', ...(short ? { short: true } : {}) };
      ajoutees.push(id);
      continue;
    }
    const apres = { ...avant, titre, description: description ?? avant.description, ...(short ? { short: true } : {}) };
    if (JSON.stringify(apres) !== JSON.stringify(avant)) { videos[id] = apres; modifiees.push(id); }
  }
  const tri = Object.fromEntries(Object.entries(videos).sort((a, b) => String(b[1]?.publie).localeCompare(String(a[1]?.publie)) || a[0].localeCompare(b[0])));
  // plus récente que la fin du flux mais absente : sans doute supprimée ou passée en privé
  const fin = flux.map(v => new Date(v.publie).toISOString()).sort()[0], vus = new Set(flux.map(v => v.id));
  const disparues = Object.entries(existantes).filter(([id, v]) => v?.publie > fin && !vus.has(id)).map(([id]) => id);
  return { videos: tri, ajoutees, modifiees, disparues };
}

/** Flux principal obligatoire, compléments facultatifs : leur panne ne bloque rien. */
export async function toutLire(existantes, principal, complements, options) {
  const flux = await telecharger(principal, options);
  const r = fusionner(existantes, flux), ids = new Set(flux.map(v => v.id)), pannes = [];
  for (const url of complements) {
    try {
      const plus = await telecharger(url, { ...options, essais: 2 });
      const s = fusionner(r.videos, plus);
      plus.forEach(v => ids.add(v.id));
      r.videos = s.videos;
      r.ajoutees.push(...s.ajoutees);
      r.modifiees = [...new Set([...r.modifiees, ...s.modifiees])];
    } catch (e) { pannes.push(e.message); }
  }
  return { ...r, ids: [...ids], pannes };
}

/** Vérifie quelles vignettes existent, pour ne jamais afficher une image cassée. */
export async function verifierVignettes(videos, ids, { requete = fetch } = {}) {
  const existe = async u => { const r = await requete(u, { method: 'HEAD', signal: AbortSignal.timeout(10000) }); if (r.ok) return true; if (r.status === 404) return false; throw new Error(String(r.status)); };
  let change = false;
  for (const id of ids) {
    const v = videos[id];
    try {
      const hd = v.hd || (await existe(`https://i.ytimg.com/vi_webp/${id}/maxresdefault.webp`) && await existe(`https://i.ytimg.com/vi_webp/${id}/sddefault.webp`));
      if (hd && !v.hd) { v.hd = true; change = true; }
      if (v.short) {
        const portrait = await existe(`https://i.ytimg.com/vi/${id}/oardefault.jpg`);
        if (!portrait && !v.sansPortrait) { v.sansPortrait = true; change = true; }
        if (portrait && v.sansPortrait) { delete v.sansPortrait; change = true; }
      }
    } catch { /* on réessaiera au prochain passage */ }
  }
  return change;
}

/** Une panne courte est sans gravité ; au-delà de 24 h, David doit être prévenu. */
export const panneLongue = (panne, maintenant = Date.now()) => !!panne?.depuis && maintenant - Date.parse(panne.depuis) > 24 * 3600e3;
