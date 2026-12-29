// npm run synchro : lit le flux YouTube et met à jour data/videos.json
// --alerte : échoue si le flux est en panne depuis plus de 24 h (dernière étape du workflow, pour l'e-mail)
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fusionner, panneLongue, telecharger, verifierVignettes } from '../src/flux.js';

const chemin = n => new URL(`../data/${n}.json`, import.meta.url);
const lire = n => JSON.parse(readFileSync(chemin(n), 'utf8').replace(/^\uFEFF/, ''));
const ecrire = (n, x) => writeFileSync(chemin(n), JSON.stringify(x, null, 2) + '\n');
const dire = t => { console.log(t); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, t + '\n\n'); };
const panne = existsSync(chemin('panne')) ? lire('panne') : null;

if (process.argv.includes('--alerte')) {
  if (panneLongue(panne)) { console.error(`Le flux YouTube est en panne depuis le ${panne.depuis} : ${panne.raison}. Le site reste en ligne, sans nouvelles vidéos.`); process.exitCode = 1; }
  else console.log('Rien à signaler.');
} else {
  const existantes = lire('videos');
  try {
    const flux = await telecharger(process.env.FLUX_URL || undefined);
    const { videos, ajoutees, modifiees, disparues } = fusionner(existantes, flux);
    const vignettes = await verifierVignettes(videos, flux.map(v => v.id));
    if (ajoutees.length || modifiees.length || vignettes) ecrire('videos', videos);
    if (panne) rmSync(chemin('panne'));
    dire(`Flux YouTube lu : ${flux.length} vidéos, ${ajoutees.length} nouvelle(s), ${modifiees.length} modifiée(s).`);
    for (const id of ajoutees) dire(`- Nouvelle : ${videos[id].titre.replace(/[\r\n<>[\]]/g, ' ')} (${id})`);
    for (const id of disparues) dire(`- Absente du flux, peut-être supprimée : ${id}. Pour la cacher : "masquer": true dans data/overrides.json`);
  } catch (e) {
    if (!panne) ecrire('panne', { depuis: new Date().toISOString(), raison: String(e.message).slice(0, 200) });
    dire(`Flux YouTube indisponible (${e.message}). Les ${Object.keys(existantes).length} vidéos connues sont conservées.`);
  }
}
