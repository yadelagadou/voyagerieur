import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generer, DOMAINE } from '../src/generer.js';
import { chercher } from '../src/assets/recherche.js';

const data = n => JSON.parse(readFileSync(new URL(`./donnees/${n}.json`, import.meta.url)));
const donnees = { videos: data('videos'), lieux: data('lieux'), overrides: data('overrides'), voyages: data('voyages'), themes: data('themes'), accueil: data('accueil'), adresses: {}, etat: {} };
const index = site => JSON.parse(generer(donnees, { site }).fichiers.get('recherche.json'));
const fiches = index(DOMAINE), ids = q => chercher(fiches, q).map(v => v.i);

test('accents, majuscules, pluriels, mots vides et mot incomplet', () => {
  assert.ok(ids('Clécy').length);
  assert.deepEqual(ids('CLECY'), ids('Clécy'));
  assert.ok(ids('caisse à savon').length > 1);
  assert.deepEqual(ids('les caisses a savon'), ids('caisse à savon'));
  assert.ok(ids('sain').length);
});
test('tous les mots comptent, le lieu passe devant', () => {
  assert.equal(chercher(fiches, 'savon clécy')[0].l, 'Clécy');
  assert.equal(chercher(fiches, 'falaise')[0].l, 'Falaise');
});
test('question vide, inconnue ou bizarre : aucun résultat, aucune erreur', () => {
  for (const q of ['', '  ', '?!', 'zzzz', '<script>', '(((', '🐄']) assert.deepEqual(ids(q), [], q);
});
test('adresses justes dans le sous-dossier et à la racine', () => {
  for (const site of [DOMAINE, 'https://yadelagadou.github.io/voyagerieur/']) {
    const { pages } = generer(donnees, { site }), base = new URL(site).pathname;
    for (const v of index(site)) if (!v.u.startsWith('https://www.youtube.com/')) assert.ok(v.u.startsWith(base) && pages.has(v.u.slice(base.length)), v.u);
  }
});
test('page de recherche : utile sans JavaScript, hors Google et hors sitemap', () => {
  const s = generer(donnees), p = s.pages.get('recherche/');
  assert.equal(p.indexable, false);
  assert.ok(!s.fichiers.get('sitemap.xml').includes('recherche'));
  assert.match(p.html, /href="\/normandie\/clecy\/"/);
});
