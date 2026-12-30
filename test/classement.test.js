import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trouverLieu } from '../src/classer.js';
import { lireDescription, nettoyerTitre, enTexte, couper, slug, listeDeMotsCles } from '../src/texte.js';

const data = n => JSON.parse(readFileSync(new URL(`./donnees/${n}.json`, import.meta.url)));
const lieux = data('lieux'), voyages = data('voyages');
const lieu = (titre, description = '', publie = '2026-07-01T10:00:00Z', manuel) => trouverLieu({ titre, description, publie }, { lieux, voyages, manuel }).lieu;

test('hashtag de commune, de pays, avec accents ou année', () => {
  assert.equal(lieu('Une vidéo', '#normandie #falaise'), 'falaise');
  assert.equal(lieu('Une vidéo #Brésil'), 'bresil');
  assert.equal(lieu('Une vidéo', '#Philippines2026'), 'philippines');
  assert.equal(lieu('Une vidéo', '#SaintLo'), 'saint-lo');
});
test('préfixe du titre, puis lieu dans le titre', () => {
  assert.equal(lieu('BAYEUX: Médiévales'), 'bayeux');
  assert.equal(lieu('🎉 CLECY Caisses à savon', '#Normandie'), 'clecy');
  assert.equal(lieu('Tracteurs à Seulline !', '#Normandie'), 'seulline');
  assert.equal(lieu('Au bord des falaises'), null);
});
test('le choix manuel gagne, un lieu manuel inconnu est signalé', () => {
  assert.equal(lieu('BAYEUX: x', '#caen', undefined, 'lessay'), 'lessay');
  assert.equal(lieu('BAYEUX: x', '', undefined, 'atlantide'), null);
});
test('voyage au Brésil : dates incluses, heure de Paris', () => {
  const l = d => lieu('Monique', '', d);
  assert.equal(l('2027-01-03T22:59:59Z'), null);        // 3 janvier 23:59 à Paris
  assert.equal(l('2027-01-03T23:00:00Z'), 'bresil');    // 4 janvier 00:00 à Paris
  assert.equal(l('2027-01-28T22:59:59Z'), 'bresil');
  assert.equal(l('2027-01-28T23:00:00Z'), null);
});
test('pendant le voyage, #normandie et un autre lieu restent prioritaires', () => {
  assert.equal(lieu('Souvenir', '#normandie', '2027-01-10T12:00:00Z'), 'normandie');
  assert.equal(lieu('CAEN: souvenir', '', '2027-01-10T12:00:00Z'), 'caen');
});
test('titres : emojis, hashtags et ponctuation', () => {
  assert.equal(nettoyerTitre('🚗 La fête !! 🇫🇷 #normandie'), 'La fête !');
  assert.equal(nettoyerTitre('Une Poule avec des Lunettes ?! 😱'), 'Une Poule avec des Lunettes ?!');
  assert.equal(nettoyerTitre('🐄🐄'), '');
});
test('description : appels, liens, mots-clés et hashtags retirés', () => {
  const { blocs } = lireDescription('Une vraie phrase sur la fête. Abonne-toi vite !\nhttps://youtu.be/x\nMots-clés & Tags\nFalaise, Normandie, vlog, fête, voyage France, humour\n#a #b');
  assert.deepEqual(blocs, [{ p: 'Une vraie phrase sur la fête.' }]);
});
test('description : listes et chapitres', () => {
  const r = lireDescription('Au programme :\n✅ Un marché\n✅ Une plage\n0:00 Début\n0:30 Milieu\n1:00 Fin\n99:00 Trop loin', 120);
  assert.deepEqual(r.blocs, [{ p: 'Au programme :' }, { ul: ['Un marché', 'Une plage'] }]);
  assert.deepEqual(r.chapitres.map(c => c[0]), [0, 30, 60]);
});
test('textes courts, adresses et mots-clés', () => {
  assert.ok(couper('mot '.repeat(100)).length <= 156);
  assert.equal(slug('L’Été à Saint-Lô : ça roule !'), 'l-ete-a-saint-lo-ca-roule');
  assert.ok(slug('mot '.repeat(50)).length <= 60);
  assert.ok(listeDeMotsCles('Falaise, Normandie, vlog, fête, voyage France'));
  assert.ok(!listeDeMotsCles('Hier, à Falaise, nous avons croisé un magicien qui jonglait, puis un âne.'));
  assert.equal(enTexte([{ p: 'A.' }, { ul: ['b', 'c'] }]), 'A. b, c.');
});
test('mots-clés écrits un par ligne : écartés, une vraie phrase reste', () => {
  const cles = 'sidi bou said\nvisiter sidi bou said\nplus beau village tunisie\nvoyage tunis\nvlog tunisie\nmusique tunisienne\nruelles bleues tunisie';
  assert.deepEqual(lireDescription(cles).blocs, []);
  assert.equal(enTexte(lireDescription('Un village au bord de la mer.\n' + cles).blocs), 'Un village au bord de la mer.');
});
test('restes de description et phrases en anglais : écartés, le français reste', () => {
  const d = 'Me voici à Kep, chez les pêcheurs.\n***Sommaire***\nhumour en voyage\nKep Cambodge 2024\nSuivez mes aventures sur :\nSite web : exemple.com\nInstagram : @voyagerieur\nJoin me on this journey through the market with my smartphone.\nLe marché est à deux pas de la plage.';
  assert.equal(enTexte(lireDescription(d).blocs), 'Me voici à Kep, chez les pêcheurs. Le marché est à deux pas de la plage.');
  assert.equal(enTexte(lireDescription('Je filme la fête de Caen en 2026.').blocs), 'Je filme la fête de Caen en 2026.');
});
test('accent isolé, dièse seul et guillemet orphelin', () => {
  assert.equal(nettoyerTitre('Nuit d´enfer à Chicago # #chicago'), 'Nuit d’enfer à Chicago');
  assert.equal(enTexte(lireDescription('"Bienvenue à San Juan, la ville la plus animée !').blocs), 'Bienvenue à San Juan, la ville la plus animée !');
});
test('drapeau au milieu du titre : remplacé par une ponctuation', () => {
  assert.equal(nettoyerTitre('Siquijor 🇵🇭 Le poisson qui sourit'), 'Siquijor : Le poisson qui sourit');
  assert.equal(nettoyerTitre('Dumaguete, Philippines 🇵🇭 Ma technique : je déconnecte'), 'Dumaguete, Philippines – Ma technique : je déconnecte');
  assert.equal(nettoyerTitre('Quoi, Nabeul ? 🇹🇳 Tunisie'), 'Quoi, Nabeul ? Tunisie');
});

test('titre entièrement entre guillemets : sans guillemets', () => assert.equal(nettoyerTitre('"Quand le Chien Prend le Guidon 🐶"'), 'Quand le Chien Prend le Guidon'));

test('la ligne « Toutes mes vidéos » de YouTube ne s’affiche jamais, même collée ou répétée', () => {
  const ligne = '🐄 Toutes mes vidéos, ville par ville et pays par pays : https://voyagerieur.com';
  const texte = 'Une balade à Nabeul, entre le marché aux poissons et la médina.';
  const attendu = lireDescription(texte);
  assert.deepEqual(lireDescription(`${texte} ${[ligne, ligne, ligne, ligne].join(' ')}`), attendu);
  assert.deepEqual(lireDescription(`${texte}\n\n${ligne}`), attendu);
});
