// --avant : garde le plan du site encore en ligne, juste avant la publication
// sans option : après la publication, signale à Bing ce qui a changé
// Ne fait jamais échouer la publication : au pire, Bing passera de lui-même.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { DOMAINE } from '../src/generer.js';
import { CLE, changements, message } from '../src/indexnow.js';

const memoire = join(process.env.RUNNER_TEMP || tmpdir(), 'plan-avant.xml');
const lire = async chemin => {
  const r = await fetch(`${DOMAINE}${chemin}?${Date.now()}`, { signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${chemin} : réponse ${r.status}`);
  return r.text();
};
try {
  if ((process.env.SITE_URL || DOMAINE) !== DOMAINE) console.log('Adresse provisoire : rien à signaler.');
  else if (process.argv.includes('--avant')) {
    // Clé pas encore en ligne = premier envoi : tout le site sera signalé
    writeFileSync(memoire, await lire(`${CLE}.txt`) === null ? '' : await lire('sitemap.xml') || '');
  } else if (!existsSync(memoire)) console.log('Plan précédent inconnu : rien à signaler.');
  else {
    const urls = changements(readFileSync(memoire, 'utf8'), readFileSync(fileURLToPath(new URL('../dist/sitemap.xml', import.meta.url)), 'utf8'));
    if (!urls.length) console.log('Aucune page modifiée : rien à signaler.');
    else {
      for (let i = 0; i < 12 && (await lire(`${CLE}.txt`))?.trim() !== CLE; i++) await new Promise(f => setTimeout(f, 5000));
      const r = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' },
        body: JSON.stringify(message(DOMAINE, urls)), signal: AbortSignal.timeout(20000),
      });
      console.log(`${r.ok ? '' : '::warning::'}IndexNow : ${urls.length} page(s) signalée(s), réponse ${r.status}`);
    }
  }
} catch (e) { console.log(`::warning::IndexNow : ${e.message}`); }
