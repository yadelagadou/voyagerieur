// Transforme les données en pages. Aucune écriture sur disque ici : c'est plus simple à tester.
import { gabarits, esc, lienYoutube, vignette, YOUTUBE, INSTAGRAM } from './gabarits.js';
import { trouverLieu, trouverThemes } from './classer.js';
import { lireDescription, nettoyerTitre, enTexte, couper, slug, cle, hashtags } from './texte.js';
import { createHash } from 'node:crypto';
import { CLE } from './indexnow.js';

export const DOMAINE = 'https://voyagerieur.com/';
export const SEUIL = 300;
const ID = /^[\w-]{11}$/;
const recent = (a, b) => b.publie.localeCompare(a.publie) || a.id.localeCompare(b.id);
const duree = s => `PT${Math.floor(s / 3600) ? Math.floor(s / 3600) + 'H' : ''}${Math.floor(s / 60) % 60 ? Math.floor(s / 60) % 60 + 'M' : ''}${s % 60 || s < 60 ? s % 60 + 'S' : ''}`;

export function generer(d, { site = DOMAINE, maintenant = new Date().toISOString(), exclues = new Map(), son = false } = {}) {
  if (!site.endsWith('/')) site += '/';
  const provisoire = site !== DOMAINE;
  const lieux = Object.fromEntries(Object.entries(d.lieux).map(([id, l]) => [id, { a: `à ${l.nom}`, ...l, id }]));
  const g = gabarits({ site, noindexPartout: provisoire, son });
  const adresses = { ...d.adresses };
  const prises = new Set(Object.values(adresses));
  const ecartees = [], signalements = [], videos = [], regroupees = [];

  // 1. Fiches : une vidéo inutilisable est écartée, jamais bloquante
  for (const [id, x] of Object.entries(d.videos)) {
    const o = d.overrides[id] || {};
    const ecarter = raison => ecartees.push({ id, titre: x?.titre || '', raison });
    if (o.masquer) continue;
    // Même film publié deux fois sur YouTube : une seule fiche, l'ancienne adresse y renvoie
    if (o.memeQue && o.memeQue !== id && d.videos[o.memeQue] && !d.overrides[o.memeQue]?.masquer && !d.overrides[o.memeQue]?.memeQue && !exclues.has(o.memeQue)) { regroupees.push([id, o.memeQue]); continue; }
    if (exclues.has(id)) { ecarter(exclues.get(id)); continue; }
    if (!ID.test(id)) { ecarter('identifiant YouTube invalide'); continue; }
    if (!x || Number.isNaN(Date.parse(x.publie))) { ecarter('date de publication absente ou invalide'); continue; }
    const titre = o.titre || nettoyerTitre(x.titre || '');
    if (!/[\p{L}\p{N}]/u.test(titre)) { ecarter('titre vide'); continue; }
    const { lieu, par } = trouverLieu(x, { lieux, voyages: d.voyages, manuel: o.lieu || x.lieu });
    if (!lieu) signalements.push({ id, titre, message: par === 'inconnu' ? 'lieu inconnu : rangée dans « À classer »' : par });
    const tags = hashtags(`${x.titre} ${x.description || ''}`).map(cle);
    const lu = lireDescription(x.description, x.duree);
    const blocs = o.texte ? o.texte.map(p => ({ p })) : lu.blocs;
    const vertical = o.vertical ?? (x.short || tags.includes('vertical') || tags.includes('shorts') || false);
    videos.push({
      id, titre, publie: new Date(x.publie).toISOString(), duree: x.duree, hd: x.hd, sansPortrait: x.sansPortrait, vertical,
      short: x.short || tags.includes('shorts') || false,
      lieu: lieu ? lieux[lieu] : null, blocs, chapitres: lu.chapitres, infos: o.infos,
      resume: o.resume || (blocs.length ? couper(enTexte(blocs)) : ''),
      longueur: enTexte(blocs).length, ecrit: !!o.texte, sansPage: !!x.sansPage, adresse: o.adresse,
      themes: trouverThemes(`${x.titre} ${titre} ${tags.join(' ')}`, d.themes),
    });
  }
  videos.sort(recent);

  // 2. Adresses : une adresse déjà publiée ne change plus et sa page ne disparaît plus
  for (const v of [...videos].reverse()) {
    if (adresses[v.id]) { v.url = adresses[v.id]; if (!v.lieu) v.lieu = lieux[v.url.split('/')[1]] || null; if (v.lieu) continue; }
    delete v.url;
    if (!v.lieu || v.lieu.type === 'region' || !(v.ecrit || !v.sansPage && v.longueur >= SEUIL)) continue;
    const debut = `${v.lieu.type === 'pays' ? 'monde' : 'normandie'}/${v.lieu.id}/`;
    let nom = v.adresse || slug(v.titre) || v.id.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    let url = `${debut}${nom}/`;
    for (let n = 2; prises.has(url); n++) url = `${debut}${nom}-${n}/`;
    prises.add(url);
    adresses[v.id] = v.url = url;
  }

  // Un H1 par page, jamais deux fois le même : on précise le lieu, puis la date
  const h1 = new Set(['Voyagerieur', 'À propos', 'Mentions légales', 'Déviation', 'Sans panneau', 'Recherche', 'Monde', ...Object.values(lieux).map(l => l.nom)].map(cle));
  for (const v of [...videos].reverse().filter(v => v.url)) {
    const jour = new Date(v.publie).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
    const essais = [v.titre, `${v.titre} ${v.lieu.a}`, `${v.titre} (${jour})`, `${v.titre} (${jour}, ${v.id})`];
    v.titre = essais.find(t => !h1.has(cle(t)));
    h1.add(cle(v.titre));
  }

  // 3. Pages
  const pages = new Map();
  const titres = new Set(), descriptions = new Set();
  const unique = (deja, s, suffixe) => { let t = s; for (let n = 2; deja.has(t); n++) t = `${s} ${suffixe}${n > 2 ? ` ${n}` : ''}`; deja.add(t); return t; };
  const ariane = etapes => ({ '@type': 'BreadcrumbList', itemListElement: etapes.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site + u })) });
  const ajouter = (chemin, gabarit, { titre, description, fond, id, indexable = true, donnees = [], ...reste }) => {
    const suffixe = id ? `(${new Date(fond.publie).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })})` : '(suite)';
    titre = unique(titres, titre, suffixe);
    description = unique(descriptions, description, suffixe);
    const empreinte = createHash('sha256').update(JSON.stringify([titre, description, fond])).digest('hex').slice(0, 16);
    const avant = d.etat[chemin];
    const modifie = avant?.empreinte === empreinte ? avant.modifie : maintenant;
    pages.set(chemin, { chemin, id, indexable, empreinte, modifie, video: reste.v, html: g[gabarit]({ chemin, titre, description, indexable, donnees, ...reste }) });
  };

  const classees = videos.filter(v => v.lieu), enVrac = videos.filter(v => !v.lieu);
  const parLieu = new Map();
  for (const v of classees) parLieu.set(v.lieu.id, [...(parLieu.get(v.lieu.id) || []), v]);
  const normandes = classees.filter(v => v.lieu.type !== 'pays'), mondiales = classees.filter(v => v.lieu.type === 'pays');
  const longues = l => l.filter(v => !v.short || v.url);
  const proches = (v, n) => {
    const commun = x => x.themes.filter(t => v.themes.includes(t)).length;
    const pool = longues(v.lieu.type === 'pays' ? mondiales : normandes).filter(x => x.lieu.id !== v.lieu.id);
    return pool.sort((a, b) => commun(b) - commun(a) || !!b.url - !!a.url || recent(a, b)).slice(0, n);
  };
  const fondVideo = v => ({ id: v.id, titre: v.titre, publie: v.publie, blocs: v.blocs, infos: v.infos, chapitres: v.chapitres });
  const resumeListe = l => l.map(v => [v.id, v.titre, v.resume]);

  // Dossiers par thème (data/dossiers.json) : vidéos choisies, puis celles du même thème
  const dossiers = Object.entries(d.dossiers || {}).map(([id, x]) => {
    const choisies = (x.videos || []).map(i => videos.find(v => v.id === i && v.lieu)).filter(Boolean);
    const suite = x.theme ? (x.rubrique === 'normandie' ? normandes : mondiales).filter(v => v.themes.includes(x.theme) && !choisies.includes(v)) : [];
    return { ...x, id, chemin: `${id}/`, videos: [...choisies, ...suite] };
  }).filter(x => x.videos.length);
  const dossiersDe = l => dossiers.filter(x => x.videos.some(v => l.includes(v)));

  // Accueil
  const longuesNormandes = normandes.filter(v => !v.short);
  const une = longuesNormandes[0];
  const choisies = (d.accueil?.normandie || []).map(id => normandes.find(v => v.id === id)).filter(Boolean);
  const cartes = [...new Set([...choisies, ...longuesNormandes])].filter(v => v !== une).slice(0, 8);
  const pays = [...parLieu.entries()].filter(([id]) => lieux[id].type === 'pays')
    .map(([id, l]) => ({ lieu: lieux[id], derniere: longues(l)[0] || l[0], total: l.length }))
    .sort((a, b) => recent(a.derniere, b.derniere));
  const shorts = videos.filter(v => v.short).slice(0, 12);
  // Paroles de David (29/12/2026). Vidéos conseillées : « pourRire » dans data/accueil.json
  const pourRire = (d.accueil?.pourRire || []).map(id => videos.find(v => v.id === id && v.url)).filter(Boolean);
  const chemin0 = new URL(site).pathname;
  const presentation = `<div class="texte"><h2>Envie de rigoler un bon coup ?</h2>
<p>Voyagerieur, c’est le voyage avec humour : des vidéos drôles, filmées au smartphone, en Normandie et dans le monde. Je filme le monde tel qu’il est, avec ses galères et ses beautés.</p>
<p>Au début, je filmais pour garder des souvenirs, et pour faire marrer mes copains et ma famille. Les retours étaient bons, alors j’ai continué. <a href="${esc(chemin0)}a-propos/">Qui je suis</a></p>
${pourRire.length ? `<h3>Pour commencer</h3><ul>${pourRire.map(v => `<li><a href="${esc(chemin0 + v.url)}">${esc(v.titre)}</a></li>`).join('')}</ul>` : ''}</div>`;
  ajouter('', 'accueil', {
    titre: 'Voyagerieur : voyage et humour en vidéo, Normandie et monde',
    description: 'Envie de rigoler ? Des vidéos de voyage drôles, filmées au smartphone : fêtes de village en Normandie, galères et rencontres dans le monde entier.',
    fond: [une?.id, resumeListe(cartes), pays.map(p => [p.lieu.id, p.derniere.id, p.total]), resumeListe(shorts), presentation],
    donnees: [
      { '@type': 'WebSite', '@id': `${site}#site`, name: 'Voyagerieur', url: site, inLanguage: 'fr', publisher: { '@id': `${site}#david` } },
      { '@type': 'Person', '@id': `${site}#david`, name: 'David', alternateName: 'Voyagerieur', url: site, sameAs: [YOUTUBE, INSTAGRAM] },
    ],
    dossiers, une, normandie: cartes, pays, bresilVide: lieux.bresil && !parLieu.has('bresil'), shorts, enVrac: enVrac.length, presentation,
  });

  // Normandie, communes et pays
  const communes = [...parLieu.entries()].filter(([id]) => lieux[id].type === 'commune').map(([id, l]) => ({ lieu: lieux[id], videos: l }))
    .sort((a, b) => a.lieu.nom.localeCompare(b.lieu.nom, 'fr'));
  const dernieres = longuesNormandes.slice(0, 12);
  const sansCommune = (parLieu.get('normandie') || []).filter(v => !dernieres.includes(v));
  const vedettes = sansCommune.filter(v => !v.short), courtes = sansCommune.filter(v => v.short);
  // Paroles de David (29/12/2026). Une commune sans page reste en texte simple
  const versCommune = (id, nom) => parLieu.has(id) ? `<a href="${esc(new URL(site).pathname)}normandie/${id}/">${nom}</a>` : nom;
  const histoire = `<div class="texte"><h2>L’humour normand, version Yadelagadou</h2>
<p>Ici, l’humour normand, ce sont des vidéos drôles et rigolotes, filmées dans les fêtes, les foires et les villages de Normandie.</p>
<h2>Yadelagadou, ça vient d’où ?</h2>
<p>Au départ, Yadelagadou, c’est une chanson humoristique que j’ai écrite sur la Normandie. Elle a remporté son petit succès, alors je m’en suis servi comme rampe de lancement pour créer Yadelagadou TV. Et comme je suis un grand voyageur, j’ai fini par évoluer vers l’international, avec Voyagerieur. Yadelagadou est resté le nom de la partie normande.</p>
<p>C’est un peu l’histoire de ma vie de musicien, auteur et compositeur : j’ai commencé en Normandie.</p>
<h2>Mes expressions normandes préférées, et les plus drôles</h2>
<p>« Nom de dieu de bon dieu ! » Ça marche pour tout.</p>
<p>« Oh la vache ! », qui veut dire « incroyable ! ». Je l’utilise dans ma chanson Yadelagadou. Je ne suis pas sûr que l’origine soit vraiment normande, mais on l’utilise beaucoup ici.</p>
<p>« Il pleut comme vache qui pisse ! » Je suppose que vous comprenez la signification.</p>
<p>Et le fameux proverbe sur le Mont-Saint-Michel : « Le Couesnon dans sa folie a mis le Mont en Normandie. » Je l’ai découvert quand j’étais pianiste chez la Mère Poulard, dans les années 2010.</p>
<h2>Mes fêtes normandes préférées</h2>
<p>Les carnavals, comme à ${versCommune('granville', 'Granville')} ou à ${versCommune('caen', 'Caen')}, et les courses de caisses à savon, comme à ${versCommune('saint-lo', 'Saint-Lô')}, à ${versCommune('clecy', 'Clécy')} ou à ${versCommune('aunay-sur-odon', 'Aunay-sur-Odon')}. Les gens sont déguisés, donc dans le délire. Et une fois costumés, ils sont moins réticents devant la caméra, voire carrément intéressés par un passage sur YouTube.</p>
<p>Il y a aussi ceux qui refusent d’être filmés. Je le respecte et je le comprends, mais j’avoue que c’est frustrant !</p></div>`;
  ajouter('normandie/', 'normandie', {
    titre: 'Humour normand : vidéos drôles de Normandie | Yadelagadou',
    description: `L’humour normand en vidéo : ${communes.length} communes filmées au smartphone, des fêtes, des foires, des rencontres drôles et des expressions bien de chez nous.`,
    fond: [communes.map(c => [c.lieu.id, c.videos.length]), resumeListe(dernieres), resumeListe(sansCommune), histoire],
    donnees: [ariane([['Accueil', ''], ['Normandie', 'normandie/']])], dossiers: dossiers.filter(x => x.rubrique === 'normandie'), communes, dernieres, vedettes, courtes, histoire,
  });
  // Monde : toujours présente, même sans vidéo, car son adresse est publiée. Paroles de David (29/12/2026)
  const versMonde = (id, nom) => parLieu.has(id) ? `<a href="${esc(chemin0)}monde/${id}/">${nom}</a>` : nom;
  const nbPays = pays.filter(p => p.lieu.id !== 'paris').length;
  const recit = `<div class="texte"><h2>Pourquoi je filme mes voyages</h2>
<p>Mon premier voyage, c’était au ${versMonde('vietnam', 'Vietnam')}. J’y ai eu un déclic : la vie, on n’en a qu’une, et je veux parcourir le monde pendant que je le peux encore.</p>
<p>Au début, je filmais pour garder des souvenirs, et pour faire marrer mes copains et ma famille. Les retours étaient bons, alors j’ai continué. Je filme le monde tel qu’il est, vu d’un smartphone, avec ses galères et ses beautés.</p>
<h2>Le pays qui m’a le plus surpris</h2>
<p>C’est l’${versMonde('inde', 'Inde')}. En mode local et sans chichis, la vie y est dix fois moins chère qu’en France. Et quel choc de culture : les gens, les odeurs, les couleurs ! Un pays absolument stupéfiant.</p></div>`;
  // Une ligne par pays, tirée des titres « Ma plus grosse galère : … » de data/lieux.json
  const galeres = pays.flatMap(({ lieu }) => (lieu.recit || []).map(r => [].concat(r)[0].match(/^Ma plus grosse galère : (.+)$/)).filter(Boolean).slice(0, 1)
    .map(m => `<li><a href="${esc(chemin0)}monde/${lieu.id}/">${esc(lieu.nom)}</a> : ${esc(m[1])}</li>`));
  const blocGaleres = galeres.length > 1 ? `<div class="texte"><h2>Mes galères de voyage, pays par pays</h2>
<p>Les anecdotes de voyage les plus drôles sont souvent des galères… une fois rentré à la maison. Voici ma plus grosse dans chaque pays.</p>
<ul>${galeres.join('')}</ul></div>` : '';
  const longuesMondiales = mondiales.filter(v => !v.short).slice(0, 12);
  ajouter('monde/', 'monde', {
    titre: 'Vidéos de voyage drôles : le monde avec humour | Voyagerieur',
    description: `Des vidéos de voyage drôles${nbPays > 1 ? ` dans ${nbPays} pays` : ''}, filmées au smartphone : galères, rencontres et fous rires, pays par pays, avec Voyagerieur.`,
    fond: [pays.map(p => [p.lieu.id, p.derniere.id, p.total]), resumeListe(longuesMondiales), recit, blocGaleres],
    donnees: [ariane([['Accueil', ''], ['Monde', 'monde/']])], dossiers: dossiers.filter(x => x.rubrique === 'monde'), pays, bresilVide: lieux.bresil && !parLieu.has('bresil'), dernieres: longuesMondiales, recit: recit + blocGaleres,
  });
  // Des titres entiers seulement, tant qu'ils tiennent dans la description
  const avecTitres = (debut, l) => {
    let s = debut;
    for (const v of l.slice(0, 6)) { const t = `${s} ${v.titre}${/[.!?…]$/.test(v.titre) ? '' : '.'}`; if (t.length <= 155) s = t; }
    return couper(s);
  };
  // « recit » dans data/lieux.json : [titre, paragraphe, …], avec des liens [texte](ID de la vidéo) : sa page, sinon YouTube
  // Un paragraphe peut aussi être une liste : ["…", "…"]
  const raconter = recit => !recit?.length ? '' : `<div class="texte">${recit.map(([titre, ...p]) => `<h2>${esc(titre)}</h2>${p.map(t => Array.isArray(t) ? `<ul>${t.map(x => `<li>${lier(x)}</li>`).join('')}</ul>` : `<p>${lier(t)}</p>`).join('')}`).join('')}</div>`;
  const lier = t => esc(t).replace(/« /g, '«\u00a0').replace(/ (?=[:;!?»])/g, '\u00a0').replace(/\[([^\]]+)\]\((\/[\w/-]+\/|https:\/\/[^\s)]+|[\w-]{11})\)/g, (_, nom, id) => {
    if (id.startsWith('https://')) return `<a href="${id}" target="_blank" rel="noopener">${nom}</a>`;
    // Une page du site : lien seulement si elle existe, pour ne jamais bloquer la publication
    if (id.startsWith('/')) { const fin = id.split('/').at(-2); return parLieu.has(fin) || dossiers.some(x => x.id === fin) ? `<a href="${esc(chemin0 + id.slice(1))}">${nom}</a>` : nom; }
    const v = videos.find(x => x.id === id);
    return !v ? nom : v.url ? `<a href="${esc(chemin0 + v.url)}">${nom}</a>` : `<a href="${esc(lienYoutube(v))}" target="_blank" rel="noopener">${nom}</a>`;
  });
  const pageLieu = (lieu, l) => {
    const enPays = lieu.type === 'pays', chemin = `${enPays ? 'monde' : 'normandie'}/${lieu.id}/`;
    const principales = longues(l), petits = l.filter(v => !principales.includes(v));
    const intro = !l.length ? `Ouverture de la route en janvier 2027. Les vidéos tournées ${lieu.a} arriveront ici.`
      : lieu.intro || `${l.length > 1 ? `${l.length} vidéos tournées` : 'Une vidéo tournée'} ${lieu.a} par Voyagerieur, au smartphone et avec humour.`;
    ajouter(chemin, 'lieu', {
      titre: lieu.titre || [enPays ? `Voyage ${lieu.a} en vidéo, avec humour | Voyagerieur` : `${lieu.nom} en vidéo : l’humour normand avec Voyagerieur`, `${lieu.nom} en vidéo avec Voyagerieur`].find((t, i) => i || t.length <= 60),
      description: l.length ? avecTitres(intro, principales.length ? principales : petits) : intro,
      fond: [intro, resumeListe(l), ...(lieu.recit ? [lieu.recit] : [])], indexable: l.length > 0,
      donnees: [ariane([['Accueil', ''], enPays ? ['Monde', 'monde/'] : ['Normandie', 'normandie/'], [lieu.nom, chemin]])],
      dossiers: dossiersDe(l), lieu, intro, recit: l.length ? raconter(lieu.recit) : '', videos: principales, shorts: petits, voisines: proches({ lieu, themes: [...new Set(l.flatMap(v => v.themes))] }, 4),
    });
  };
  for (const [id, l] of parLieu) if (lieux[id].type !== 'region') pageLieu(lieux[id], l);
  if (lieux.bresil && !parLieu.has('bresil')) pageLieu(lieux.bresil, []);

  for (const x of dossiers) {
    const rubrique = x.rubrique === 'monde' ? ['Monde', 'monde/'] : ['Normandie', 'normandie/'];
    ajouter(x.chemin, 'dossier', {
      titre: x.titre, description: x.description, fond: [x.nom, x.plaque, x.recit, resumeListe(x.videos)],
      donnees: [ariane([['Accueil', ''], rubrique, [x.nom, x.chemin]])],
      dossier: x, rubrique, recit: raconter(x.recit), videos: longues(x.videos), shorts: x.videos.filter(v => v.short && !v.url).slice(0, 12), dossiers: dossiers.filter(y => y !== x),
    });
  }

  // Vidéos
  for (const v of classees.filter(v => v.url)) {
    const l = v.lieu, enPays = l.type === 'pays';
    const complet = cle(v.titre).includes(cle(l.nom)) || `${v.titre} | ${l.nom}`.length > 60 ? v.titre : `${v.titre} | ${l.nom}`;
    const urlLieu = l.type === 'region' ? 'normandie/' : `${enPays ? 'monde' : 'normandie'}/${l.id}/`;
    const [thumb] = vignette(v, true);
    ajouter(v.url, 'video', {
      dossiers: dossiersDe([v]), id: v.id, titre: complet, description: v.resume || `${v.titre}, une vidéo de Voyagerieur tournée ${l.a}.`, fond: fondVideo(v), v,
      donnees: [
        { '@type': 'VideoObject', name: v.titre, description: v.resume || v.titre, thumbnailUrl: [thumb], uploadDate: v.publie, embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`, url: site + v.url, inLanguage: 'fr', ...(v.duree ? { duration: duree(v.duree) } : {}) },
        ariane([['Accueil', ''], ...(l.type === 'region' ? [] : [enPays ? ['Monde', 'monde/'] : ['Normandie', 'normandie/']]), [l.nom, urlLieu], [v.titre, v.url]]),
      ],
      memeLieu: parLieu.get(l.id).filter(x => x !== v).sort((a, b) => !!b.url - !!a.url || recent(a, b)).slice(0, 4), ailleurs: proches(v, 4),
    });
  }

  // Pages fixes
  if (enVrac.length) ajouter('a-classer/', 'simple', {
    titre: 'Vidéos sans panneau | Voyagerieur', description: 'Les vidéos de Voyagerieur dont le lieu n’est pas encore indiqué.', indexable: false,
    fond: resumeListe(enVrac), h1: 'Sans panneau', contenu: '<p>Ces vidéos n’ont pas encore de lieu. Elles se regardent très bien quand même.</p>', videos: enVrac,
  });
  const panneaux = [...parLieu].filter(([id]) => lieux[id].type !== 'region').map(([id, l]) => ({ lieu: lieux[id], url: `${lieux[id].type === 'pays' ? 'monde' : 'normandie'}/${id}/`, total: l.length }))
    .sort((a, b) => a.lieu.nom.localeCompare(b.lieu.nom, 'fr'));
  ajouter('recherche/', 'recherche', {
    titre: 'Chercher une vidéo | Voyagerieur', description: 'Chercher une vidéo de Voyagerieur par commune, par pays ou par sujet.', indexable: false,
    fond: panneaux.map(p => [p.url, p.total]), lieux: panneaux,
  });
  const versPays = (id, nom) => parLieu.has(id) ? `<a href="${esc(new URL(site).pathname)}monde/${id}/">${nom}</a>` : nom;
  ajouter('a-propos/', 'simple', {
    titre: 'À propos de David, pianiste-chanteur et voyageur', description: 'Qui se cache derrière Voyagerieur et Yadelagadou ? David, pianiste-chanteur, un smartphone et une envie : parcourir le monde en faisant rire.', h1: 'À propos', fond: 'v2',
    donnees: [ariane([['Accueil', ''], ['À propos', 'a-propos/']])],
    // Paroles de David (29/12/2026)
    contenu: `<p>Moi c’est David. Je filme le monde tel qu’il est, vu d’un smartphone, avec ses galères et ses beautés.</p>
<h2>Pianiste, chanteur et voyageur</h2>
<p>Je suis pianiste-chanteur, et j’ai fait ce métier pratiquement toute ma vie, avec des hauts, mais aussi des bas en début de carrière. Comme tout le monde, quoi ! Mon truc, c’est la chanson, avec une préférence pour la chanson française : elle m’a toujours fait vibrer. J’ai conscience d’avoir cette chance immense : faire mon métier passion.</p>
<p>Mes chansons en clips sont comme moi, à tendance humoristique. Elles sont sur <a href="https://www.youtube.com/@davidvallet">ma chaîne musicale</a>.</p>
<h2>Pourquoi je filme mes voyages</h2>
<p>Mon premier voyage, c’était au ${versPays('vietnam', 'Vietnam')}. J’y ai eu un déclic : la vie, on n’en a qu’une, et je veux parcourir le monde pendant que je le peux encore.</p>
<p>Au début, je filmais pour garder des souvenirs, et pour faire marrer mes copains et ma famille. Les retours étaient bons, alors j’ai continué.</p>
<p>Le pays qui m’a le plus surpris, c’est l’${versPays('inde', 'Inde')}. En mode local et sans chichis, la vie y est dix fois moins chère qu’en France. Et quel choc de culture : les gens, les odeurs, les couleurs ! Un pays absolument stupéfiant.</p>
<h2>Voyagerieur et Yadelagadou</h2>
<p>Voyagerieur, c’est le nom de ma chaîne. <a href="${esc(new URL(site).pathname)}normandie/">Yadelagadou</a>, c’est sa partie normande : des fêtes de village, des foires, des caisses à savon et des vaches. Tout a commencé par une chanson.</p>
<h2>Me suivre et m’écrire</h2><ul><li><a href="${YOUTUBE}">Voyagerieur sur YouTube</a></li><li><a href="${INSTAGRAM}">Voyagerieur sur Instagram</a></li><li><a href="mailto:contact@voyagerieur.com">contact@voyagerieur.com</a></li></ul>`,
  });
  ajouter('mentions-legales/', 'simple', {
    titre: 'Mentions légales | Voyagerieur', description: 'Éditeur, hébergeur, vidéos YouTube et données personnelles : les mentions légales du site voyagerieur.com.', h1: 'Mentions légales', fond: 'v1',
    donnees: [ariane([['Accueil', ''], ['Mentions légales', 'mentions-legales/']])],
    contenu: `<h2>Éditeur</h2><p>Site personnel édité par David, à titre non professionnel. Contact : <a href="mailto:contact@voyagerieur.com">contact@voyagerieur.com</a>.</p>
<h2>Hébergeur</h2><p>GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p>
<h2>Vidéos et données personnelles</h2><p>Ce site ne dépose aucun cookie et ne mesure pas votre visite. Les vignettes viennent des serveurs de YouTube. Le lecteur YouTube ne se charge que si vous lancez une vidéo : les règles de confidentialité de Google s’appliquent alors.</p>`,
  });
  ajouter('404.html', 'simple', {
    titre: 'Page introuvable | Voyagerieur', description: 'Cette page n’existe pas ou plus.', indexable: false, h1: 'Déviation', fond: 'v1', avecRecherche: true,
    contenu: `<p>Oh la vache ! Cette page n’existe pas. Reprenez la route par <a href="${esc(new URL(site).pathname)}">l’accueil</a> ou par <a href="${esc(new URL(site).pathname)}normandie/">la Normandie</a>.</p>`,
  });

  // 4. Fichiers pour les moteurs et les lecteurs de flux
  const fichiers = new Map();
  // Anciennes adresses imprimées et favoris LIVE. PHP reste hébergé chez LWS.
  for (const nom of ['live.html', 'livechat.html', 'livebook.html', 'live-tv.html']) {
    if (pages.has(nom)) throw new Error('Adresse LIVE déjà utilisée : ' + nom);
    const url = 'https://live.voyagerieur.com/' + nom;
    fichiers.set(nom, `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">
<meta http-equiv="refresh" content="0;url=${url}"><title>Accéder à LIVE</title></head>
<body><p><a href="${url}">Ouvrir LIVE</a></p></body></html>`);
  }
  for (const [id, autre] of regroupees) {
    const v = videos.find(x => x.id === autre);
    if (!adresses[id] || !v?.lieu) continue;
    const url = esc(site + (v.url || `${v.lieu.type === 'pays' ? 'monde' : 'normandie'}/${v.lieu.id}/`));
    fichiers.set(adresses[id] + 'index.html', `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">${provisoire ? '<meta name="robots" content="noindex">' : ''}
<link rel="canonical" href="${url}"><meta http-equiv="refresh" content="0;url=${url}"><title>${esc(v.titre)}</title></head>
<body><p><a href="${url}">${esc(v.titre)}</a></p></body></html>`);
  }
  const xml = s => esc(s);
  fichiers.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${[...pages.values()].filter(p => p.indexable).map(p => {
    const v = p.video;
    return `<url><loc>${xml(site + p.chemin)}</loc><lastmod>${p.modifie}</lastmod>${v ? `<video:video><video:thumbnail_loc>${xml(vignette(v, true)[0])}</video:thumbnail_loc><video:title>${xml(v.titre)}</video:title><video:description>${xml(v.resume || v.titre)}</video:description><video:player_loc>https://www.youtube-nocookie.com/embed/${v.id}</video:player_loc>${v.duree ? `<video:duration>${v.duree}</video:duration>` : ''}<video:publication_date>${v.publie}</video:publication_date></video:video>` : ''}</url>`;
  }).join('\n')}
</urlset>
`);
  fichiers.set('robots.txt', provisoire ? 'User-agent: *\nAllow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
  if (!provisoire) fichiers.set(`${CLE}.txt`, CLE); // preuve demandée par IndexNow (Bing)
  // Index de la recherche : t titre, l lieu, p pays, u adresse, i vidéo, x texte sans accents
  fichiers.set('recherche.json', JSON.stringify([...dossiers.map(x => ({
    t: `Dossier : ${x.nom}`, ...(x.rubrique === 'monde' ? { p: 1 } : {}), u: new URL(site).pathname + x.chemin, i: x.videos[0].id, x: cle([x.nom, x.titre, x.plaque, x.description].join(' ')),
  })), ...videos.map(v => ({
    t: v.titre, ...(v.lieu ? { l: v.lieu.nom } : {}), ...(v.lieu?.type === 'pays' ? { p: 1 } : {}), u: v.url ? new URL(site).pathname + v.url : lienYoutube(v), i: v.id,
    x: cle([v.titre, v.lieu?.nom, v.lieu && v.lieu.type !== 'pays' ? 'normandie' : '', v.themes.join(' '), v.short ? 'short' : '', v.resume, enTexte(v.blocs)].filter(Boolean).join(' ')).slice(0, 1200),
  }))]));
  fichiers.set('flux.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Voyagerieur</title><link>${xml(site)}</link><description>Les dernières vidéos de Voyagerieur, en Normandie et ailleurs.</description><language>fr</language><atom:link href="${xml(site)}flux.xml" rel="self" type="application/rss+xml"/>
${videos.slice(0, 20).map(v => `<item><title>${xml(v.titre)}</title><link>${xml(v.url ? site + v.url : lienYoutube(v))}</link><guid isPermaLink="false">youtube:${v.id}</guid><pubDate>${new Date(v.publie).toUTCString()}</pubDate>${v.resume ? `<description>${xml(v.resume)}</description>` : ''}</item>`).join('\n')}
</channel></rss>
`);

  return {
    site, provisoire, pages, fichiers, ecartees, signalements,
    adresses: Object.fromEntries(Object.entries(adresses).sort()),
    etat: Object.fromEntries([...pages.values()].map(p => [p.chemin, { empreinte: p.empreinte, modifie: p.modifie }]).sort()),
  };
}
