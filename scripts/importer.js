// npm run importer : lit toute la chaîne avec une clé API et écrit data/import.json, sans toucher au site.
// La clé est demandée au clavier, jamais affichée ni enregistrée.
import { readFileSync, writeFileSync } from 'node:fs';
import { lireChaine } from '../src/api.js';
import { trouverLieu } from '../src/classer.js';
import { enTexte, lireDescription } from '../src/texte.js';

const lire = n => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const demander = () => new Promise((ok, ko) => {
  if (!process.stdin.isTTY) return ko(new Error('lance cette commande dans un terminal'));
  process.stdout.write('Colle ta clé API YouTube, puis Entrée (rien ne s’affiche, c’est normal) : ');
  let s = '';
  process.stdin.setRawMode(true).setEncoding('utf8').resume().on('data', d => {
    for (const c of d) {
      if (c === '\u0003') { process.stdin.setRawMode(false); console.log('\nAnnulé.'); process.exit(1); }
      if (c === '\r' || c === '\n') { process.stdin.setRawMode(false).pause(); console.log(); return ok(s.replace(/[^\w-]/g, '')); }
      s = c === '\u007f' || c === '\b' ? s.slice(0, -1) : s + c;
    }
  });
});
try {
  const cle = await demander();
  if (cle.length < 30) throw new Error('cette clé semble trop courte');
  console.log('Lecture de la chaîne...');
  const { videos, ignorees } = await lireChaine(cle);
  writeFileSync(new URL('../data/import.json', import.meta.url), JSON.stringify(videos, null, 2) + '\n');
  const lieux = lire('lieux'), voyages = lire('voyages'), connues = lire('videos'), manuels = lire('overrides');
  const l = Object.entries(videos).map(([id, v]) => ({ id, ...v, lieu: trouverLieu(v, { lieux, voyages, manuel: manuels[id]?.lieu }).lieu }));
  const n = f => l.filter(f).length;
  console.log(`${l.length} vidéos lues, dont ${n(v => v.short)} Shorts et ${n(v => !v.short)} longues. ${ignorees.length} ignorée(s), non publiques.`);
  console.log(`${n(v => !connues[v.id])} absentes du site. ${n(v => v.lieu)} ont un lieu reconnu, ${n(v => !v.lieu)} n'en ont pas.`);
  console.log(`${n(v => enTexte(lireDescription(v.description, v.duree).blocs).length >= 300)} ont une description assez longue pour une page.`);
  console.log('Écrit dans data/import.json. Le site n\'a pas changé.');
} catch (e) { console.error(`Import impossible : ${e.message}`); process.exitCode = 1; }
