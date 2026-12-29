// Génère, audite, et écarte les vidéos fautives au lieu de bloquer tout le site.
import { generer } from './generer.js';
import { auditer } from './auditer.js';

export function construire(donnees, options = {}, { ressources = new Set(), generateur = generer } = {}) {
  const exclues = new Map();
  for (;;) {
    const site = generateur(donnees, { ...options, exclues });
    const audit = auditer(site, ressources);
    const fautives = audit.blocages.map(b => [site.pages.get(b.page)?.id, b.message]).filter(([id]) => id && !exclues.has(id));
    if (!fautives.length) return { site, audit };
    for (const [id, message] of fautives) exclues.set(id, `page refusée par l'audit : ${message}`);
  }
}
