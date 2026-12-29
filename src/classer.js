// Trouve le lieu d'une vidéo. Ordre : choix manuel, hashtags, préfixe du titre, titre, voyage en cours.
import { cle, colle, hashtags, nettoyerTitre } from './texte.js';

const jourParis = d => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date(d));
const noms = l => [l.nom, ...(l.alias || [])];

export function trouverLieu(video, { lieux, voyages = [], manuel } = {}) {
  if (manuel) return lieux[manuel] ? { lieu: manuel, par: 'manuel' } : { lieu: null, par: `lieu manuel inconnu : ${manuel}` };
  const liste = Object.entries(lieux);
  const titre = video.titre || '';

  // 1. Hashtags : la commune l'emporte sur le pays, le pays sur la région
  const tags = [...hashtags(titre), ...hashtags(video.description || '')].map(h => colle(h).replace(/\d+$/, ''));
  const vus = tags.flatMap(t => liste.filter(([id, l]) => colle(id) === t || noms(l).some(n => colle(n) === t)).map(([id]) => id));
  const parType = type => vus.find(id => lieux[id].type === type);
  const region = parType('region');
  const precis = parType('commune') || (region ? null : parType('pays'));
  if (precis) return { lieu: precis, par: 'hashtag' };

  // 2 et 3. Titre : en préfixe (« BAYEUX: ... »), puis après « à », « de », « en »...
  const t = ` ${cle(nettoyerTitre(titre))} `;
  const permis = liste.filter(([, l]) => l.type !== 'region' && !(region && l.type === 'pays'))
    .flatMap(([id, l]) => noms(l).map(n => [id, cle(n)])).sort((a, b) => b[1].length - a[1].length);
  const prefixe = permis.find(([, n]) => t.startsWith(` ${n} `));
  if (prefixe) return { lieu: prefixe[0], par: 'préfixe du titre' };
  const dedans = permis.find(([, n]) => ['a', 'de', 'd', 'du', 'des', 'en', 'au', 'aux'].some(p => t.includes(` ${p} ${n} `)));
  if (dedans) return { lieu: dedans[0], par: 'titre' };
  if (region) return { lieu: region, par: 'hashtag' };

  // 4. Voyage en cours, dates incluses, heure de Paris
  const jour = jourParis(video.publie);
  const voyage = voyages.find(v => lieux[v.lieu] && jour >= v.du && jour <= v.au);
  return voyage ? { lieu: voyage.lieu, par: 'voyage en cours' } : { lieu: null, par: 'inconnu' };
}

export function trouverThemes(texte, themes) {
  const t = ` ${cle(texte)} `;
  return Object.entries(themes).filter(([, m]) => m.some(x => t.includes(` ${x} `))).map(([n]) => n);
}
