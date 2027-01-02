// npm run generer : construit le site dans dist/ et écrit rapport-seo.md
// SITE_URL : adresse du site. Tout ce qui n'est pas https://voyagerieur.com/ sort en noindex.
// --enregistrer : fige les adresses et les dates (réservé à la publication)
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construire } from '../src/construire.js';
import { rapport } from '../src/auditer.js';
import { DOMAINE } from '../src/generer.js';

const racine = fileURLToPath(new URL('..', import.meta.url));
const lire = (nom, defaut) => {
  const f = join(racine, 'data', nom + '.json');
  if (!existsSync(f) && defaut) return defaut;
  try { return JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { console.error(`data/${nom}.json est illisible : ${e.message}`); process.exit(1); }
};
const donnees = {
  videos: lire('videos'), lieux: lire('lieux'), overrides: lire('overrides', {}), voyages: lire('voyages', []), themes: lire('themes', {}),
  accueil: lire('accueil', {}), dossiers: lire('dossiers', {}), adresses: lire('adresses', {}), etat: lire('etat', {}),
};
if (!Object.keys(donnees.videos).length) { console.error('data/videos.json est vide : publication refusée.'); process.exit(1); }
const assets = join(racine, 'src', 'assets');
const ressources = new Set(readdirSync(assets, { recursive: true }).map(f => 'assets/' + f.replaceAll('\\', '/')));
const maintenant = new Date().toISOString();
const resume = t => { if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, t + '\n'); };
const { site, audit } = construire(donnees, { site: process.env.SITE_URL || DOMAINE, maintenant, son: ressources.has('assets/meuh.mp3') }, { ressources });

const texteRapport = rapport(site, audit, maintenant);
writeFileSync(join(racine, 'rapport-seo.md'), texteRapport);
resume(texteRapport);
console.log(`${site.pages.size} pages pour ${site.site}${site.provisoire ? ' (noindex)' : ''}, ${audit.avertissements.length} avertissement(s), ${site.ecartees.length} vidéo(s) écartée(s), ${site.signalements.length} à classer.`);
if (audit.blocages.length) {
  audit.blocages.slice(0, 20).forEach(b => console.error(`BLOQUÉ /${b.page} : ${b.message}`));
  console.error('Publication bloquée. dist/ n\'a pas été modifié. Détails dans rapport-seo.md');
  process.exit(1);
}
// On construit à côté, puis on remplace : dist/ n'est jamais à moitié écrit
const neuf = join(racine, 'dist-neuf'), dist = join(racine, 'dist');
rmSync(neuf, { recursive: true, force: true });
const ecrire = (chemin, contenu) => { const f = join(neuf, chemin); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, contenu); };
for (const [c, p] of site.pages) ecrire(c === '' || c.endsWith('/') ? c + 'index.html' : c, p.html);
for (const [c, t] of site.fichiers) ecrire(c, t);
cpSync(assets, join(neuf, 'assets'), { recursive: true });
rmSync(dist, { recursive: true, force: true });
renameSync(neuf, dist);
if (process.argv.includes('--enregistrer')) {
  if (site.provisoire) console.log('Adresse provisoire : adresses et dates non enregistrées.');
  else for (const nom of ['adresses', 'etat']) writeFileSync(join(racine, 'data', nom + '.json'), JSON.stringify(site[nom], null, 2) + '\n');
}
console.log('Site écrit dans dist/, rapport dans rapport-seo.md');
