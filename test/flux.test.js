import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fusionner, lireFlux, panneLongue, telecharger, toutLire, verifierVignettes } from '../src/flux.js';

const xml = readFileSync(new URL('./donnees/flux.xml', import.meta.url), 'utf8');
const reponse = (corps, status = 200) => ({ ok: status === 200, status, text: async () => corps });
const vite = { attendre: async () => {} };

test('vrai flux : 15 vidéos, Shorts reconnus au lien, entités décodées', () => {
  const l = lireFlux(xml);
  assert.equal(l.length, 15);
  assert.equal(l.filter(v => v.short).length, 14);
  assert.ok(l.every(v => !/&(amp|quot|#39);/.test(v.titre + v.description)));
});
test('flux vide, tronqué, HTML ou d’une autre chaîne : refusé', () => {
  for (const x of ['', '<html>Erreur</html>', xml.slice(0, 4000), xml.replace(/<entry>[\s\S]*<\/entry>/, ''), xml.replaceAll('UCc34U2mPCondPLKXtT1VGjg', 'UCautre')]) assert.throws(() => lireFlux(x));
});
test('téléchargement : nouvel essai après une erreur, puis abandon propre', async () => {
  let n = 0;
  assert.equal((await telecharger('x', { ...vite, requete: async () => (++n < 3 ? reponse('', 404) : reponse(xml)) })).length, 15);
  await assert.rejects(telecharger('x', { ...vite, requete: async () => reponse('', 500) }), /500/);
});
test('fusion : ajout sans doublon, mise à jour, rien n’est effacé', () => {
  const flux = lireFlux(xml), [premiere] = flux;
  const avant = { [premiere.id]: { titre: 'Ancien', publie: '2026-07-06T00:00:00.000Z', description: '', duree: 12, hd: true }, ancienne0000: { titre: 'Vieille', publie: '2020-01-01T00:00:00.000Z', description: '' } };
  const r = fusionner(avant, flux);
  assert.equal(Object.keys(r.videos).length, 16);
  assert.equal(r.ajoutees.length, 14);
  assert.deepEqual(r.modifiees, [premiere.id]);
  assert.equal(r.videos[premiere.id].duree, 12);
  assert.equal(r.videos[premiere.id].publie, '2026-07-06T00:00:00.000Z');
  assert.ok(r.videos.ancienne0000);
  const encore = fusionner(r.videos, flux);
  assert.deepEqual([encore.ajoutees, encore.modifiees], [[], []]);
  assert.equal(JSON.stringify(encore.videos), JSON.stringify(r.videos));
});
test('une vidéo récente absente du flux est signalée, pas effacée', () => {
  const r = fusionner({ disparue000: { titre: 'x', publie: '2026-07-06T23:00:00.000Z', description: '' } }, lireFlux(xml));
  assert.deepEqual(r.disparues, ['disparue000']);
  assert.ok(r.videos.disparue000);
});
test('vignettes : absence notée, panne réseau ignorée', async () => {
  const v = { a: { short: true }, b: {} };
  await verifierVignettes(v, ['a', 'b'], { requete: async () => reponse('', 404) });
  assert.deepEqual(v, { a: { short: true, sansPortrait: true }, b: {} });
  assert.equal(await verifierVignettes(v, ['a'], { requete: async () => { throw new Error('réseau'); } }), false);
  await verifierVignettes(v, ['a', 'b'], { requete: async () => reponse('') });
  assert.deepEqual(v, { a: { short: true, hd: true }, b: { hd: true } });
});
test('alerte seulement après 24 h de panne', () => {
  const t = Date.parse('2027-01-10T12:00:00Z');
  assert.equal(panneLongue(null, t), false);
  assert.equal(panneLongue({ depuis: '2027-01-10T00:00:00Z' }, t), false);
  assert.equal(panneLongue({ depuis: '2027-01-09T11:00:00Z' }, t), true);
});
test('listes complémentaires : les vidéos longues reviennent, leur panne ne bloque rien', async () => {
  const longue = xml.replace(/<entry>[\s\S]*<\/entry>/, m => m.slice(0, m.indexOf('</entry>') + 8).replace(/<yt:videoId>.*?</, '<yt:videoId>longue00000<').replace('/shorts/', '/watch?v='));
  const requete = async u => u === 'a' ? reponse(xml) : u === 'b' ? reponse(longue) : reponse('', 404);
  const r = await toutLire({}, 'a', ['b', 'c'], { ...vite, requete });
  assert.equal(r.ids.length, 16);
  assert.ok(r.videos.longue00000);
  assert.ok(r.ajoutees.includes('longue00000'));
  assert.equal(r.pannes.length, 1);
  assert.deepEqual(r.disparues, []);
  await assert.rejects(toutLire({}, 'c', ['b'], { ...vite, requete }), /404/);
});
