import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { generer, DOMAINE } from '../src/generer.js';
import { auditer, lire } from '../src/auditer.js';
import { construire } from '../src/construire.js';
import { CLE } from '../src/indexnow.js';

const data = n => JSON.parse(readFileSync(new URL(`./donnees/${n}.json`, import.meta.url)));
const reelles = { videos: data('videos'), lieux: data('lieux'), overrides: data('overrides'), voyages: data('voyages'), themes: data('themes'), accueil: data('accueil'), adresses: {}, etat: {} };
const ressources = new Set(readdirSync(new URL('../src/assets', import.meta.url), { recursive: true }).map(f => 'assets/' + f.replaceAll('\\', '/')));
const PROVISOIRE = 'https://yadelagadou.github.io/voyagerieur/';
const long = 'Une phrase bien réelle qui raconte la fête du village. '.repeat(8);
const id = n => String(n).padStart(11, 'x');
const avec = (videos, reste = {}) => ({ ...reelles, ...reste, videos: { ...reelles.videos, ...videos } });
const video = x => ({ titre: 'CAEN: la fête', publie: '2026-08-01T10:00:00Z', description: long, ...x });

for (const site of [DOMAINE, PROVISOIRE]) test(`vraies données sans blocage : ${site}`, () => {
  const s = generer(reelles, { site });
  assert.deepEqual(auditer(s, ressources).blocages, []);
  for (const [chemin, p] of s.pages) {
    const x = lire(p.html);
    assert.equal(x.canonicals[0], site + chemin);
    assert.equal(x.noindex, site === PROVISOIRE || !p.indexable, chemin);
    for (const l of x.liens.filter(l => l.startsWith('/'))) assert.ok(l.startsWith(new URL(site).pathname), l);
  }
  const plan = s.fichiers.get('sitemap.xml');
  assert.ok([...plan.matchAll(/<loc>(.*?)</g)].every(m => m[1].startsWith(site)));
  assert.equal(s.fichiers.get('robots.txt').includes('Sitemap:'), site === DOMAINE);
  assert.equal(s.fichiers.get(`${CLE}.txt`), site === DOMAINE ? CLE : undefined);
});
test('Brésil : hors Google tant que vide, puis référencé et premier des pays', () => {
  const vide = generer(reelles);
  assert.equal(vide.pages.get('monde/bresil/').indexable, false);
  assert.ok(!vide.fichiers.get('sitemap.xml').includes('bresil'));
  const plein = generer(avec({ [id(1)]: { titre: 'Monique', publie: '2027-01-05T10:00:00Z', description: '', short: true } }));
  assert.equal(plein.pages.get('monde/bresil/').indexable, true);
  assert.ok(plein.fichiers.get('sitemap.xml').includes('monde/bresil/'));
  assert.deepEqual(auditer(plein, ressources).blocages, []);
});
test('texte hostile échappé partout', () => {
  const s = generer(avec({ [id(1)]: video({ titre: 'CAEN: <script>alert(1)</script> "x" & y', description: `<img src=x onerror=alert(1)> </script> ${long}` }) }));
  for (const p of s.pages.values()) { assert.ok(!p.html.includes('<script>alert')); assert.ok(!/<img src=x/.test(p.html)); }
  assert.ok(!s.fichiers.get('flux.xml').includes('<script>'));
  assert.deepEqual(auditer(s, ressources).blocages, []);
});
test('récit d’un lieu : échappé, et liens seulement vers des pages qui existent', () => {
  const d = avec({ [id(1)]: video(), [id(2)]: video({ titre: 'CAEN: court', description: '' }) });
  d.lieux = { ...d.lieux, caen: { ...d.lieux.caen, recit: [['Rire <b>', `Voir [la fête](${id(1)}) et [rien](${id(9)}). [Court](${id(2)})`]] } };
  const h = generer(d).pages.get('normandie/caen/').html;
  assert.match(h, /<h2>Rire &lt;b&gt;<\/h2><p>Voir <a href="\/normandie\/caen\/[^"]+">la fête<\/a> et rien\. <a href="https:\/\/www\.youtube\.com\/watch\?v=[^"]+" target="_blank" rel="noopener">Court<\/a><\/p>/);
});

test('page Monde : toujours là, indexable, et reliée aux pays', () => {
  const vide = generer(avec({ [id(1)]: video() })).pages.get('monde/');
  assert.ok(vide?.indexable);
  const s = generer(avec({ [id(1)]: video({ titre: 'TIRANA: la fête' }) }));
  assert.match(s.pages.get('monde/').html, /href="\/monde\/albanie\/"/);
  assert.match(s.pages.get('monde/albanie/').html, /href="\/monde\/">Monde<\/a><\/li><li><span aria-current/);
});

test('description courte : une carte sans page ; Short bien décrit : une page', () => {
  const s = generer(avec({ [id(1)]: video({ description: 'Trop court.' }), [id(2)]: video({ titre: 'CAEN: un Short', short: true }) }));
  assert.equal(s.adresses[id(1)], undefined);
  assert.ok(s.pages.get('normandie/caen/').html.includes(id(1)));
  assert.ok(s.pages.has(s.adresses[id(2)]));
});
test('une adresse publiée ne change plus, même si titre, lieu et description changent', () => {
  const adresses = { [id(1)]: 'normandie/caen/ancienne-adresse/' };
  const s = generer(avec({ [id(1)]: video({ titre: 'BAYEUX: autre chose', description: '' }) }, { adresses }));
  assert.equal(s.adresses[id(1)], 'normandie/caen/ancienne-adresse/');
  assert.ok(s.pages.has('normandie/caen/ancienne-adresse/'));
  assert.deepEqual(auditer(s, ressources).blocages, []);
});
test('mêmes titres et mêmes textes : pages distinctes, aucun blocage', () => {
  const s = generer(avec({ [id(1)]: video(), [id(2)]: video(), [id(3)]: video({ titre: 'BAYEUX: la fête' }), [id(4)]: video({ titre: 'Caen' }) }));
  assert.equal(new Set([1, 2, 3, 4].map(n => s.adresses[id(n)])).size, 4);
  assert.deepEqual(auditer(s, ressources).blocages, []);
});
test('vidéos inutilisables écartées, le reste est publié', () => {
  const s = generer(avec({ court: video(), [id(1)]: video({ titre: '🐄' }), [id(2)]: video({ publie: 'hier' }), [id(3)]: null }));
  assert.equal(s.ecartees.length, 4);
  assert.deepEqual(auditer(s, ressources).blocages, []);
});
test('une page vidéo refusée par l’audit est écartée sans bloquer le site', () => {
  const generateur = (d, o) => { const s = generer(d, o); const c = s.adresses[id(1)]; if (s.pages.has(c)) s.pages.get(c).html = s.pages.get(c).html.replace(/<h1[\s\S]*?<\/h1>/, ''); return s; };
  const { site, audit } = construire(avec({ [id(1)]: video() }), {}, { ressources, generateur });
  assert.deepEqual(audit.blocages, []);
  assert.equal(site.ecartees[0].id, id(1));
  assert.ok(site.pages.size > 30);
});
test('lastmod ne bouge que si le contenu change', () => {
  const a = generer(reelles, { maintenant: '2027-01-01T00:00:00Z' });
  const b = generer({ ...reelles, etat: a.etat }, { maintenant: '2027-01-02T00:00:00Z' });
  assert.deepEqual(b.etat, a.etat);
  const c = generer({ ...avec({ [id(1)]: video() }), etat: a.etat }, { maintenant: '2027-01-02T00:00:00Z' });
  assert.equal(c.etat['a-propos/'].modifie, '2027-01-01T00:00:00Z');
  assert.equal(c.etat[''].modifie, '2027-01-02T00:00:00Z');
});

// Chaque règle de blocage doit vraiment bloquer
const PAGE = 'normandie/falaise/';
const casser = (f, chemin = PAGE) => { const s = generer(reelles); const p = s.pages.get(chemin); p.html = f(p.html, s); return auditer(s, ressources).blocages.map(b => b.message).join('\n'); };
for (const [nom, f, attendu] of [
  ['title absent', h => h.replace(/<title>.*?<\/title>/, ''), /title absent/],
  ['title en double', (h, s) => h.replace(/<title>.*?<\/title>/, s.pages.get('').html.match(/<title>.*?<\/title>/)[0]), /title en double/],
  ['description absente', h => h.replace(/<meta name="description"[^>]*>/, ''), /description absent/],
  ['description en double', (h, s) => h.replace(/<meta name="description"[^>]*>/, s.pages.get('').html.match(/<meta name="description"[^>]*>/)[0]), /description en double/],
  ['H1 absent', h => h.replace(/<h1>[\s\S]*?<\/h1>/, ''), /H1 absent/],
  ['deux H1', h => h.replace('</main>', '<h1>Encore</h1></main>'), /2 H1/],
  ['H1 en double', (h, s) => h.replace(/<h1>[\s\S]*?<\/h1>/, s.pages.get('normandie/lessay/').html.match(/<h1>[\s\S]*?<\/h1>/)[0]), /H1 en double/],
  ['canonical absent', h => h.replace(/<link rel="canonical"[^>]*>/, ''), /canonical absent/],
  ['canonical faux', h => h.replace(/(<link rel="canonical" href=")[^"]*/, '$1https://exemple.fr/'), /canonical inattendu/],
  ['lien cassé', h => h.replace('</main>', '<a href="/nulle-part/">x</a></main>'), /lien interne cassé/],
  ['ancre cassée', h => h.replace('</main>', '<a href="/#rien">x</a></main>'), /ancre introuvable/],
  ['JSON-LD illisible', h => h.replace('{"@context"', '{"@context'), /JSON-LD illisible/],
  ['JSON-LD incomplet', h => h.replace('"itemListElement"', '"autre"'), /JSON-LD BreadcrumbList incomplet/],
  ['image sans alt', h => h.replace(/ alt="[^"]*"/, ''), /image sans alt/],
  ['image sans dimensions', h => h.replace(/ width="\d+" height="\d+"/, ''), /image sans dimensions/],
  ['noindex dans le sitemap', h => h.replace('</title>', '</title><meta name="robots" content="noindex">'), /noindex présente dans le sitemap/],
]) test(`blocage : ${nom}`, () => assert.match(casser(f), attendu));
test('blocage : page orpheline', () => {
  const s = generer(reelles);
  s.pages.set('seule/', { ...s.pages.get('a-propos/'), chemin: 'seule/' });
  assert.ok(auditer(s, ressources).blocages.some(b => b.page === 'seule/' && b.message === 'page orpheline'));
});
test('avertissements sans blocage : texte court et textes trop semblables', () => {
  const autre = 'Le magicien sort une colombe de son chapeau pendant que la fanfare joue devant la mairie et que les enfants rient aux éclats sous les lampions rouges. '.repeat(3);
  const r = auditer(generer(avec({ [id(1)]: video({ description: autre }), [id(2)]: video({ titre: 'BAYEUX: bis', description: autre }) })), ressources);
  assert.deepEqual(r.blocages, []);
  assert.ok(r.avertissements.some(a => /très proche/.test(a.message)));
  assert.ok(r.avertissements.some(a => /texte court/.test(a.message)));
});
test('page Normandie : les plus récentes d’abord, même sans commune précise', () => {
  const h = generer(avec({ [id(1)]: video({ titre: 'Un grand jour', description: '#normandie', publie: '2026-12-01T10:00:00Z' }) })).pages.get('normandie/').html;
  const debut = h.indexOf('Les dernières vidéos');
  assert.ok(debut > 0 && h.indexOf('Un grand jour', debut) < h.indexOf('Rallye Paris-Trouville', debut));
});
test('même film publié deux fois : une seule fiche, l’ancienne adresse y renvoie', () => {
  const videos = { [id(1)]: video({ titre: 'CAEN: le film' }), [id(2)]: video({ titre: 'CAEN: le film encore' }) };
  const adresses = { [id(1)]: 'normandie/caen/le-film/', [id(2)]: 'normandie/caen/le-film-encore/' };
  const overrides = { ...reelles.overrides, [id(2)]: { memeQue: id(1) } };
  const s = generer(avec(videos, { overrides, adresses }));
  assert.ok(s.pages.has('normandie/caen/le-film/'));
  assert.ok(!s.pages.has('normandie/caen/le-film-encore/'));
  assert.ok(s.fichiers.get('normandie/caen/le-film-encore/index.html').includes(`url=${DOMAINE}normandie/caen/le-film/"`));
  assert.ok(!s.fichiers.get('sitemap.xml').includes('le-film-encore'));
  assert.ok(!s.fichiers.get('recherche.json').includes(id(2)));
  assert.equal(s.adresses[id(2)], adresses[id(2)]);
  assert.deepEqual(auditer(s, ressources).blocages, []);
  // vidéo principale disparue : la deuxième garde sa page
  const seule = generer(avec({ [id(2)]: videos[id(2)] }, { overrides, adresses }));
  assert.ok(seule.pages.has('normandie/caen/le-film-encore/'));
});

test('dossier : page référencée, liens sûrs, thème suivi et vidéos absentes ignorées', () => {
  const dossiers = { essai: { nom: 'Essai', rubrique: 'normandie', theme: 'carnaval', titre: 'Un dossier', plaque: 'Une plaque', description: 'Un dossier d’essai.', videos: [id(1), 'absente0000'],
    recit: [['Titre', `Voir [le film](${id(1)}), [Caen](/normandie/caen/) et [nulle part](/normandie/inconnue/).`, ['<b>un</b>', '[dehors](https://example.org/)']]] }, vide: { nom: 'Vide', videos: [] } };
  const s = generer(avec({ [id(1)]: video(), [id(2)]: video({ titre: 'CAEN: le carnaval' }) }, { dossiers }));
  assert.deepEqual(auditer(s, ressources).blocages, []);
  const h = s.pages.get('essai/').html;
  assert.ok(h.includes('href="/normandie/caen/">Caen</a>') && h.includes('et nulle part.') && h.includes('&lt;b&gt;un') && h.includes('href="https://example.org/"'));
  assert.ok(h.includes(id(2)) && !h.includes('absente0000') && !s.pages.has('vide/'));
  assert.ok(s.fichiers.get('sitemap.xml').includes('/essai/') && s.pages.get('').html.includes('href="/essai/"'));
});
