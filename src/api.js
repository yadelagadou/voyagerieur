// Lecture complète de la chaîne par l'API YouTube. Sert à l'import, jamais au fonctionnement du site.
import { CHAINE } from './flux.js';

const API = 'https://www.googleapis.com/youtube/v3/';
export const secondes = iso => { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : undefined; };

export async function lireChaine(cleApi, { requete = fetch } = {}) {
  // La clé passe dans un en-tête : elle n'apparaît dans aucune adresse ni aucun message d'erreur
  const appeler = async (nom, parametres) => {
    const r = await requete(`${API}${nom}?${new URLSearchParams(parametres)}`, { headers: { 'x-goog-api-key': cleApi }, signal: AbortSignal.timeout(20000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`YouTube a répondu ${r.status} : ${String(j.error?.message || 'sans explication').replaceAll(cleApi, '***')}`);
    return j;
  };
  const liste = async prefixe => {
    const ids = [];
    for (let page = ''; page !== undefined;) {
      const j = await appeler('playlistItems', { part: 'contentDetails', playlistId: prefixe + CHAINE.slice(2), maxResults: 50, ...(page ? { pageToken: page } : {}) });
      ids.push(...(j.items || []).map(x => x.contentDetails.videoId));
      page = j.nextPageToken;
    }
    return ids;
  };
  const [toutes, courtes] = await Promise.all([liste('UU'), liste('UUSH')]);
  const ids = [...new Set([...toutes, ...courtes])], shorts = new Set(courtes), videos = {}, ignorees = [];
  if (!ids.length) throw new Error('aucune vidéo reçue');
  for (let i = 0; i < ids.length; i += 50) {
    const j = await appeler('videos', { part: 'snippet,contentDetails,status', id: ids.slice(i, i + 50).join(','), maxResults: 50 });
    for (const v of j.items || []) {
      if (v.snippet.channelId !== CHAINE || v.status?.privacyStatus !== 'public' || v.snippet.liveBroadcastContent === 'upcoming') { ignorees.push(v.id); continue; }
      const duree = secondes(v.contentDetails?.duration);
      videos[v.id] = { titre: v.snippet.title, publie: new Date(v.snippet.publishedAt).toISOString(), description: v.snippet.description || '', ...(shorts.has(v.id) ? { short: true } : {}), ...(duree ? { duree } : {}) };
    }
  }
  return { videos, ignorees };
}
