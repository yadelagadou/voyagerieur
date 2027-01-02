// Gabarits HTML. Tout texte venant des données passe par esc().
import { vache, boue, herbe, triangle, loupe } from './dessins.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const YOUTUBE = 'https://www.youtube.com/@voyagerieur';
export const INSTAGRAM = 'https://www.instagram.com/voyagerieur/';
const CHAINE = 'https://www.youtube.com/channel/UCc34U2mPCondPLKXtT1VGjg?sub_confirmation=1';
const EXT = 'target="_blank" rel="noopener"';
export const lienYoutube = (v, t) => `https://www.youtube.com/${v.short ? 'shorts/' : 'watch?v='}${v.id}${t && !v.short ? `&t=${t}s` : ''}`;
export const vignette = (v, grande) => v.vertical && !v.sansPortrait ? [`https://i.ytimg.com/vi/${v.id}/oardefault.jpg`, 405, 720]
  : grande && v.hd ? [`https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`, 1280, 720] : [`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, 480, 360];
const date = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
const abo = (classe = '') => `<a class="fleche jaune ${classe}" href="${CHAINE}" ${EXT}>S’abonner${classe ? '' : ' sur YouTube'}</a>`;
const nombre = n => `${n} vidéo${n > 1 ? 's' : ''}`;

export function gabarits({ site, noindexPartout, son = false }) {
  const base = new URL(site).pathname;
  const image = (v, { grande = false, paresse = true } = {}) => {
    const [src, w, h] = vignette(v, grande);
    // « hd » garantit que ces deux tailles WebP existent chez YouTube : bien plus légères que le JPEG
    const webp = grande && v.hd && !v.vertical ? n => `https://i.ytimg.com/vi_webp/${v.id}/${n}.webp` : null;
    return `<img src="${webp ? webp('maxresdefault') : src}"${webp ? ` srcset="${webp('sddefault')} 640w, ${webp('maxresdefault')} 1280w" sizes="(min-width: 900px) 750px, 60vw"` : ''} alt="${esc(v.alt || `Vidéo : ${v.titre}`)}" width="${w}" height="${h}"${paresse ? ' loading="lazy"' : ' fetchpriority="high"'}>`;
  };
  const lien = v => v.url ? `href="${base}${v.url}"` : `href="${esc(lienYoutube(v))}" ${EXT}`;
  const panneau = l => l.type === 'pays' ? 'bleu' : 'entree';

  const chercher = (index = '') => `<form class="chercher" role="search" action="${base}recherche/"${index && ` data-index="${base}${index}"`}><label for="q">Une commune, un pays, une bêtise</label><span><input id="q" name="q" type="search" autocomplete="off" enterkeyhint="search"><button class="fleche">Chercher</button></span></form>`;

  function page({ chemin, titre, description, sortie, corps, indexable = true, donnees = [], vue, script }) {
    const url = site + chemin;
    const json = donnees.map(d => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...d }).replace(/</g, '\\u003c')}</script>`).join('\n');
    const [img, w, h] = vue ? vignette(vue, true) : [];
    return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titre)}</title>
<meta name="description" content="${esc(description)}">
${noindexPartout || !indexable ? '<meta name="robots" content="noindex">\n' : ''}<link rel="canonical" href="${esc(url)}">
<meta property="og:site_name" content="Voyagerieur">
<meta property="og:locale" content="fr_FR">
<meta property="og:type" content="${vue && donnees.some(d => d['@type'] === 'VideoObject') ? 'video.other' : 'website'}">
<meta property="og:title" content="${esc(titre)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
${img ? `<meta property="og:image" content="${img}">\n<meta property="og:image:width" content="${w}">\n<meta property="og:image:height" content="${h}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${base}assets/icone.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="Voyagerieur" href="${base}flux.xml">
<link rel="preconnect" href="https://i.ytimg.com">
<link rel="preload" href="${base}assets/polices/overpass.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}assets/style.css">
<script type="module" src="${base}assets/site.js"></script>${script ? `\n<script type="module" src="${base}assets/${script}"></script>` : ''}
${json}
</head>
<body>
<a class="eviter" href="#contenu">Aller au contenu</a>
<header><div class="cadre"><a class="logo" href="${base}">Voyagerieur</a>
<nav aria-label="Principale"><ul><li><a class="fleche" href="${base}normandie/">Normandie</a></li><li><a class="fleche" href="${base}monde/">Monde</a></li><li><a class="fleche" href="${base}#shorts">Shorts</a></li></ul></nav><a class="loupe" href="${base}recherche/" aria-label="Chercher une vidéo">${loupe}</a>${abo('abo')}</div></header>
<main id="contenu">
${corps}
</main>
<footer><div class="cadre mat"><p class="entree sortie">${esc(sortie)}</p><p class="plaque">Vous partez déjà ? Abonnez-vous avant, c’est gratuit.</p>${abo()}</div>${herbe}</footer>
<div class="bas"><div class="cadre"><a href="mailto:contact@voyagerieur.com">contact@voyagerieur.com</a><a href="${INSTAGRAM}" ${EXT}>Instagram</a><a href="${base}a-propos/">À propos</a><a href="${base}mentions-legales/">Mentions légales</a></div></div>
</body>
</html>
`;
  }

  const carte = v => `<li><a class="vid" ${lien(v)}>${v.lieu ? `<span class="${panneau(v.lieu)}">${esc(v.lieu.nom)}</span>` : ''}<span class="photo">${image({ ...v, vertical: false })}</span><h3>${esc(v.titre)}</h3></a></li>`;
  const grille = l => `<ul class="grille">${l.map(carte).join('')}</ul>`;
  const bande = (l, nom) => `<div class="bande" tabindex="0" role="region" aria-label="${esc(nom)}">${l.map(v => `<a ${lien(v)}>${image(v)}${esc(v.titre)}</a>`).join('')}</div>`;
  const fil = etapes => `<nav class="fil" aria-label="Fil d’Ariane"><ol>${etapes.map(([nom, url]) => `<li>${url == null ? `<span aria-current="page">${esc(nom)}</span>` : `<a href="${base}${url}">${esc(nom)}</a>`}</li>`).join('')}</ol></nav>`;
  const blocs = b => b.map(x => x.ul ? `<ul>${x.ul.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : `<p>${esc(x.p)}</p>`).join('');

  const listeDossiers = (l, titre) => l?.length ? `<h2>${esc(titre)}</h2><ul class="communes">${l.map(x => `<li><a class="${x.rubrique === 'monde' ? 'bleu' : 'entree'}" href="${base}${x.chemin}">${esc(x.nom)}</a></li>`).join('')}</ul>` : '';

  const paysEnGrille = (pays, bresilVide) => `<ul class="grille">${pays.map(({ lieu, derniere, total }) => `<li><a class="pays" href="${base}monde/${lieu.id}/"><span><strong>${esc(lieu.nom)}</strong><span class="photo">${image({ ...derniere, vertical: false })}</span><h3>${esc(derniere.titre)}</h3>${total > 1 ? `<span class="nb">${nombre(total)}</span>` : ''}</span></a></li>`).join('')}${bresilVide ? `<li class="travaux"><a href="${base}monde/bresil/"><strong>Brésil</strong><span>Ouverture de la route en janvier 2027.</span></a></li>` : ''}</ul>`;

  return {
    accueil: ({ dossiers, une, normandie, pays, bresilVide, shorts, enVrac, presentation = '', ...p }) => page({
      ...p, sortie: 'Voyagerieur', vue: une,
      corps: `<section class="hero"><div class="cadre">
<div class="mat"><h1><span class="entree nom">Voyagerieur${boue('width:22%;right:-5%;bottom:-24%')}${boue('width:12%;left:3%;bottom:-16%;transform:rotate(70deg)')}</span> <span class="plaque">Voyage et humour : des vidéos drôles, en Normandie et ailleurs</span></h1>${abo()}</div>
<div class="mat danger-mat"><button class="meuh" type="button" aria-label="Faire meugler la vache"${son ? ` data-son="${base}assets/meuh.mp3"` : ''}>${triangle}${vache}</button><p class="plaque dit" aria-live="polite">Oh la vache !</p></div>
</div>${herbe}</section>
<section class="normandie" id="normandie"><div class="cadre"><div class="brun"><h2>Yadelagadou, la Normandie</h2><p>Fêtes de village, foires et caisses à savon. Prévoir des bottes.</p></div>
${une ? `<a class="une" ${lien(une)}><span class="photo">${image(une, { grande: true })}</span><span><span class="entree">${esc(une.lieu.nom)}</span><h3>${esc(une.titre)}</h3></span></a>` : ''}
${grille(normandie)}<p class="toutes"><a class="fleche" href="${base}normandie/">Toute la Normandie</a></p></div></section>
<section class="monde" id="monde"><div class="ligne"></div><div class="cadre"><h2>Le monde, toutes directions</h2>${paysEnGrille(pays, bresilVide)}<p class="toutes"><a class="fleche" href="${base}monde/">Tous les voyages</a></p></div></section>
${dossiers?.length ? `<section class="suite"><div class="cadre">${listeDossiers(dossiers, 'Suivez votre envie')}</div></section>` : ''}
${presentation ? `<section class="recit"><div class="cadre">${presentation}</div></section>` : ''}
${shorts.length ? `<section class="shorts" id="shorts"><div class="cadre"><h2>Shorts, voie rapide</h2>${bande(shorts, 'Shorts')}${enVrac ? `<p class="toutes"><a class="fleche" href="${base}a-classer/">Vidéos sans panneau</a></p>` : ''}</div></section>` : '<div id="shorts"></div>'}`,
    }),

    normandie: ({ dossiers, communes, dernieres, vedettes, courtes, histoire = '', ...p }) => page({
      ...p, sortie: 'Normandie', vue: dernieres[0] || vedettes[0],
      corps: `<section class="scene"><div class="cadre">${fil([['Accueil', ''], ['Normandie']])}<div class="mat"><div class="brun"><h1 class="titre">Yadelagadou, l’humour normand en vidéo</h1><p>Fêtes de village, foires et caisses à savon. Prévoir des bottes.</p></div></div></div>${herbe}</section>
<section class="suite"><div class="cadre"><h2>Commune par commune</h2><ul class="communes">${communes.map(({ lieu, videos }) => `<li><a class="entree" href="${base}normandie/${lieu.id}/">${esc(lieu.nom)}</a> <span>${nombre(videos.length)}</span></li>`).join('')}</ul>
${listeDossiers(dossiers, 'La Normandie par envie')}
<h2>Les dernières vidéos</h2>${grille(dernieres)}
${histoire}
${vedettes.length ? `<h2>Partout en Normandie</h2>${grille(vedettes)}` : ''}${courtes.length ? `<h2>Les Shorts en Normandie</h2>${bande(courtes, 'Shorts en Normandie')}` : ''}</div></section>`,
    }),

    monde: ({ dossiers, pays, bresilVide, dernieres, recit, ...p }) => page({
      ...p, sortie: 'Monde', vue: dernieres[0],
      corps: `<section class="scene"><div class="cadre">${fil([['Accueil', ''], ['Monde']])}<div class="mat"><h1><span class="bleu nom">Monde${boue('width:20%;right:-6%;bottom:-22%')}</span> <span class="plaque">Des vidéos de voyage drôles, pays par pays</span></h1></div></div>${herbe}</section>
<section class="monde"><div class="ligne"></div><div class="cadre"><h2>Toutes directions</h2>${paysEnGrille(pays, bresilVide)}</div></section>
${dossiers?.length ? `<section class="suite"><div class="cadre">${listeDossiers(dossiers, 'Le monde par envie')}</div></section>` : ''}
<section class="recit"><div class="cadre">${recit}</div></section>
${dernieres.length ? `<section class="suite"><div class="cadre"><h2>Les dernières vidéos de voyage</h2>${grille(dernieres)}</div></section>` : ''}`,
    }),

    lieu: ({ dossiers, lieu, intro, recit = '', videos, shorts, voisines, ...p }) => page({
      ...p, sortie: lieu.nom, vue: videos[0] || shorts[0],
      corps: `<section class="scene"><div class="cadre">${fil([['Accueil', ''], lieu.type === 'pays' ? ['Monde', 'monde/'] : ['Normandie', 'normandie/'], [lieu.nom]])}
<div class="mat"><h1><span class="${panneau(lieu)} nom">${esc(lieu.nom)}${boue('width:20%;right:-6%;bottom:-22%')}</span> <span class="plaque">${lieu.type === 'pays' ? `Voyage et humour ${esc(lieu.a)}` : 'L’humour normand, en vidéo'}</span></h1><p class="plaque">${esc(intro)}</p></div></div>${herbe}</section>
<section class="suite"><div class="cadre">${videos.length ? `<h2>Les vidéos tournées ${esc(lieu.a)}</h2><ul class="grille duo">${videos.map((v, i) => `<li><a class="vid" ${lien(v)}><span class="photo">${image({ ...v, vertical: false }, { grande: true, paresse: i > 1 })}</span><h3>${esc(v.titre)}</h3></a>${v.resume ? `<p>${esc(v.resume)}</p>` : ''}</li>`).join('')}</ul>` : ''}
${recit}
${shorts.length ? `<h2>Les Shorts ${esc(lieu.a)}</h2>${bande(shorts, `Shorts ${lieu.a}`)}` : ''}
${listeDossiers(dossiers, 'À voir aussi par envie')}
${voisines.length ? `<h2>${lieu.type === 'pays' ? 'Ailleurs dans le monde' : 'Ailleurs en Normandie'}</h2>${grille(voisines)}` : ''}</div></section>`,
    }),

    dossier: ({ dossier, rubrique, recit, videos, shorts, dossiers, ...p }) => page({
      ...p, sortie: dossier.nom, vue: videos[0] || shorts[0],
      corps: `<section class="scene"><div class="cadre">${fil([['Accueil', ''], rubrique, [dossier.nom]])}
<div class="mat"><h1><span class="${dossier.rubrique === 'monde' ? 'bleu' : 'entree'} nom petit">${esc(dossier.nom)}</span> <span class="plaque">${esc(dossier.plaque)}</span></h1></div></div>${herbe}</section>
<section class="recit"><div class="cadre">${recit}</div></section>
<section class="suite"><div class="cadre">${videos.length ? `<h2>Les vidéos</h2>${grille(videos)}` : ''}${shorts.length ? `<h2>Les Shorts</h2>${bande(shorts, `Shorts : ${dossier.nom}`)}` : ''}${listeDossiers(dossiers, 'Changer d’envie')}</div></section>`,
    }),

    video: ({ dossiers, v, memeLieu, ailleurs, ...p }) => {
      const l = v.lieu, region = l.type === 'region', pays = l.type === 'pays';
      const urlLieu = region ? 'normandie/' : `${pays ? 'monde' : 'normandie'}/${l.id}/`;
      const signe = `<a class="${panneau(l)}" href="${base}${urlLieu}">${esc(l.nom)}</a>`;
      const ariane = fil([['Accueil', ''], ...(region ? [] : [pays ? ['Monde', 'monde/'] : ['Normandie', 'normandie/']]), [l.nom, urlLieu], [v.titre]]);
      const lecteur = `<a class="ecran" href="${esc(lienYoutube(v))}" data-id="${v.id}" data-titre="${esc(v.titre)}">${image(v, { grande: true, paresse: false })}<span class="lire">Lire la vidéo</span></a>`;
      const actions = `<div class="actions">${abo()}<a class="fleche" href="${esc(lienYoutube(v))}" ${EXT}>Voir sur YouTube</a></div>`;
      const quand = `<p class="date">Publiée le <time datetime="${esc(v.publie)}">${date(v.publie)}</time></p>`;
      const infos = v.infos?.length ? `<aside class="infos"><h2>Infos pratiques</h2>${v.infos.map(i => `<p>${esc(i)}</p>`).join('')}</aside>` : '';
      const chapitres = v.chapitres.length ? `<div><h2>Aller directement à</h2><ul class="chapitres">${v.chapitres.map(([t, nom]) => `<li><a href="${esc(lienYoutube(v, t))}" data-debut="${t}"><b>${t >= 3600 ? `${Math.floor(t / 3600)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}` : Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</b><span>${esc(nom)}</span></a></li>`).join('')}</ul></div>` : '';
      const aussi = dossiers?.length ? `<p>Dans la même veine : ${dossiers.map(x => `<a href="${base}${x.chemin}">${esc(x.nom.toLowerCase())}</a>`).join(', ')}.</p>` : '';
      const suite = memeLieu.length || ailleurs.length ? `<section class="suite${v.vertical && infos ? ' colle' : ''}"><div class="cadre">${memeLieu.length ? `<h2>Aussi ${esc(l.a)}</h2>${grille(memeLieu)}` : ''}${ailleurs.length ? `<h2>${pays ? 'Ailleurs dans le monde' : 'Ailleurs en Normandie'}</h2>${grille(ailleurs)}` : ''}</div></section>` : '';
      return page({
        ...p, sortie: l.nom, vue: v,
        corps: v.vertical
          ? `<section class="scene haut"><div class="cadre">${ariane}</div><div class="cadre deux"><div class="affiche">${lecteur}</div><div>${signe}<h1 class="titre">${esc(v.titre)}</h1>${actions}<div class="texte">${blocs(v.blocs)}${aussi}${quand}</div></div></div>${herbe}</section>
${infos ? `<section class="suite"><div class="cadre">${infos}</div></section>` : ''}${suite}`
          : `<section class="scene large"><div class="cadre">${ariane}${signe}<h1 class="titre">${esc(v.titre)}</h1><div class="affiche">${lecteur}</div></div>${herbe}</section>
<section class="recit"><div class="cadre"><div class="texte">${blocs(v.blocs)}${aussi}${quand}${actions}</div>${chapitres || infos ? `<div class="cote">${chapitres}${infos}</div>` : ''}</div></section>${suite}`,
      });
    },

    recherche: ({ lieux, ...p }) => page({
      ...p, sortie: 'Recherche', script: 'recherche.js',
      corps: `<section class="scene"><div class="cadre">${fil([['Accueil', ''], ['Recherche']])}<div class="mat"><h1><span class="entree nom petit">Recherche</span></h1>${chercher('recherche.json')}</div></div>${herbe}</section>
<section class="suite"><div class="cadre"><p class="bilan" role="status"></p><ul class="grille trouvees"></ul><h2>Ou suivez les panneaux</h2><ul class="communes">${lieux.map(({ lieu, url, total }) => `<li><a class="${panneau(lieu)}" href="${base}${url}">${esc(lieu.nom)}</a> <span>${nombre(total)}</span></li>`).join('')}</ul></div></section>`,
    }),

    simple: ({ h1, contenu, suite = '', videos, avecRecherche, ...p }) => page({
      ...p, sortie: h1,
      corps: `<section class="scene"><div class="cadre">${fil([['Accueil', ''], [h1]])}<div class="mat"><h1><span class="entree nom petit">${esc(h1)}</span></h1></div></div>${herbe}</section>
<section class="recit"><div class="cadre"><div class="texte">${contenu}${suite}${avecRecherche ? chercher() : ''}</div></div></section>${videos?.length ? `<section class="suite"><div class="cadre">${grille(videos)}</div></section>` : ''}`,
    }),
  };
}
