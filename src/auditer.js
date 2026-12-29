// Auditeur SEO : relit le HTML produit, comme le ferait un moteur. Bloque ou avertit.
import { cle, mots } from './texte.js';

const decoder = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const attributs = balise => Object.fromEntries([...balise.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].slice(1).map(m => [m[1], decoder(m[2] ?? '')]));
const balises = (html, nom) => (html.match(new RegExp(`<${nom}\\b[^>]*>`, 'g')) || []).map(attributs);
const contenus = (html, nom) => [...html.matchAll(new RegExp(`<${nom}\\b[^>]*>([\\s\\S]*?)</${nom}>`, 'g'))].map(m => m[1]);
const texte = html => decoder(html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const OBLIGATOIRES = {
  VideoObject: ['name', 'description', 'thumbnailUrl', 'uploadDate', 'embedUrl'], BreadcrumbList: ['itemListElement'],
  Person: ['name', 'sameAs'], WebSite: ['name', 'url'],
};

export function lire(html) {
  const metas = balises(html, 'meta');
  const principal = contenus(html, 'main')[0] || '';
  return {
    titres: contenus(html, 'title').map(texte).filter(Boolean),
    descriptions: metas.filter(m => m.name === 'description').map(m => m.content.trim()).filter(Boolean),
    noindex: metas.some(m => m.name === 'robots' && /noindex/.test(m.content)),
    h1: contenus(html, 'h1').map(texte).filter(Boolean),
    canonicals: balises(html, 'link').filter(l => l.rel === 'canonical').map(l => l.href),
    langue: balises(html, 'html')[0]?.lang,
    images: balises(html, 'img'),
    liens: [...balises(html, 'a').map(a => a.href), ...balises(html, 'link').filter(l => l.rel !== 'canonical').map(l => l.href), ...balises(html, 'script').map(s => s.src)].filter(Boolean),
    ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])),
    jsonld: [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]),
    // le texte propre à la page, sans les listes de vidéos voisines
    texte: texte(principal.replace(/<section class="suite[\s\S]*?<\/section>/g, m => /<ul class="grille duo">/.test(m) ? m.replace(/<ul class="grille">[\s\S]*?<\/ul>/g, '') : (m.match(/<div class="texte">[\s\S]*?<\/div>/g) || []).join(' '))),
  };
}

const paquets = s => { const m = cle(s).split(' '); return new Set(m.slice(2).map((_, i) => m.slice(i, i + 3).join(' '))); };
const semblables = (a, b) => { if (a.size < 20 || b.size < 20) return 0; let n = 0; for (const x of a) if (b.has(x)) n++; return n / (a.size + b.size - n); };

export function auditer({ site, provisoire, pages, fichiers }, ressources = new Set()) {
  const blocages = [], avertissements = [];
  const bloquer = (page, message) => blocages.push({ page, message });
  const avertir = (page, message) => avertissements.push({ page, message });
  const base = new URL(site).pathname;
  const lues = new Map([...pages].map(([c, p]) => [c, lire(p.html)]));
  const doublons = { title: new Map(), description: new Map(), canonical: new Map(), H1: new Map() };
  const voisins = new Map();

  for (const [c, p] of pages) {
    const x = lues.get(c);
    for (const [nom, l] of [['title', x.titres], ['description', x.descriptions], ['H1', x.h1], ['canonical', x.canonicals]]) {
      if (!l.length) bloquer(c, `${nom} absent`);
      else if (l.length > 1) bloquer(c, `${l.length} ${nom} sur la même page`);
      else {
        const k = nom === 'H1' ? cle(l[0]) : l[0];
        doublons[nom].set(k, [...(doublons[nom].get(k) || []), c]);
      }
    }
    if (x.canonicals[0] && x.canonicals[0] !== site + c) bloquer(c, `canonical inattendu : ${x.canonicals[0]}`);
    if (x.langue !== 'fr') bloquer(c, 'langue de la page absente (lang="fr")');
    if (x.noindex !== (provisoire || !p.indexable)) bloquer(c, x.noindex ? 'noindex sur une page à référencer' : 'noindex manquant');
    x.images.forEach(i => { if (!i.alt?.trim()) bloquer(c, `image sans alt : ${i.src}`); if (!(+i.width > 0 && +i.height > 0)) bloquer(c, `image sans dimensions : ${i.src}`); });
    for (const brut of x.jsonld) {
      try {
        const j = JSON.parse(brut);
        const manque = j['@context'] !== 'https://schema.org' ? ['@context'] : !OBLIGATOIRES[j['@type']] ? ['@type connu'] : OBLIGATOIRES[j['@type']].filter(k => !j[k] || !j[k].length);
        if (j.uploadDate && Number.isNaN(Date.parse(j.uploadDate))) manque.push('uploadDate valide');
        if (manque.length) bloquer(c, `JSON-LD ${j['@type'] || ''} incomplet : ${manque.join(', ')}`);
      } catch { bloquer(c, 'JSON-LD illisible'); }
    }
    if (p.video && !x.jsonld.some(j => j.includes('"VideoObject"'))) bloquer(c, 'JSON-LD VideoObject absent');

    const cibles = new Set();
    for (const l of x.liens) {
      if (/^(mailto|tel):/.test(l)) continue;
      let u; try { u = new URL(l, site + c); } catch { bloquer(c, `lien invalide : ${l}`); continue; }
      if (u.origin !== new URL(site).origin) continue;
      if (!u.pathname.startsWith(base)) { bloquer(c, `lien hors du site : ${l}`); continue; }
      const cible = decodeURIComponent(u.pathname.slice(base.length));
      if (pages.has(cible)) {
        cibles.add(cible);
        if (u.hash && !lues.get(cible).ids.has(decodeURIComponent(u.hash.slice(1)))) bloquer(c, `ancre introuvable : ${l}`);
      } else if (!fichiers.has(cible) && !ressources.has(cible)) bloquer(c, `lien interne cassé : ${l}`);
    }
    voisins.set(c, cibles);

    if (p.indexable) {
      const n = mots(x.texte).length;
      if (n < 150) avertir(c, `texte court : ${n} mots (viser 150)`);
      if (x.titres[0]?.length > 60) avertir(c, `title long : ${x.titres[0].length} caractères (viser 60)`);
      if (x.descriptions[0]?.length > 155) avertir(c, `description longue : ${x.descriptions[0].length} caractères (viser 155)`);
      const morceaux = (x.descriptions[0] || '').split(',');
      if (morceaux.length >= 5 && mots(x.descriptions[0]).length / morceaux.length <= 3) avertir(c, 'description réduite à une liste de mots-clés');
    }
  }
  for (const [nom, m] of Object.entries(doublons)) for (const [valeur, l] of m) l.slice(1).forEach(c => bloquer(c, `${nom} en double avec /${l[0]} : ${valeur}`));

  // Pages orphelines : on suit les liens depuis l'accueil
  const vues = new Set(['']), file = [''];
  while (file.length) for (const c of voisins.get(file.shift()) || []) if (!vues.has(c)) { vues.add(c); file.push(c); }
  for (const [c, p] of pages) if (p.indexable && !vues.has(c)) bloquer(c, 'page orpheline');

  // Sitemap
  const plan = new Set([...(fichiers.get('sitemap.xml') || '').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => decoder(m[1])));
  for (const u of plan) {
    const c = u.startsWith(site) ? u.slice(site.length) : null;
    if (c === null || !pages.has(c)) bloquer('sitemap.xml', `adresse inconnue : ${u}`);
    else if (!pages.get(c).indexable || (!provisoire && lues.get(c).noindex)) bloquer(c, 'page noindex présente dans le sitemap');
  }
  for (const [c, p] of pages) if (p.indexable && !plan.has(site + c)) bloquer(c, 'page absente du sitemap');

  const empreintes = [...pages].filter(([, p]) => p.video).map(([c]) => [c, paquets(lues.get(c).texte)]);
  empreintes.forEach(([a, x], i) => empreintes.slice(i + 1).forEach(([b, y]) => { const s = semblables(x, y); if (s > 0.5) avertir(b, `texte très proche de /${a} (${Math.round(s * 100)} %)`); }));

  const notes = [...pages.keys()].map(c => {
    const b = blocages.filter(x => x.page === c).length, a = avertissements.filter(x => x.page === c).length;
    return { page: c, note: Math.max(0, 100 - 40 * b - 8 * a), indexable: pages.get(c).indexable };
  });
  return { blocages, avertissements, notes };
}

export function rapport({ site, provisoire, ecartees, signalements }, { blocages, avertissements, notes }, maintenant) {
  const propre = s => String(s).replace(/[|\r\n<>`]/g, ' ');
  const liste = (l, f) => l.length ? l.map(x => `- ${f(x)}`).join('\n') : 'Rien à signaler.';
  const moyenne = Math.round(notes.reduce((n, x) => n + x.note, 0) / (notes.length || 1));
  return `# Rapport SEO

${maintenant.slice(0, 10)}, ${site}${provisoire ? ' (version provisoire, non indexée)' : ''}

**${blocages.length ? 'Publication bloquée' : 'Publication autorisée'}** : ${notes.length} pages, note moyenne ${moyenne}/100, ${blocages.length} blocage(s), ${avertissements.length} avertissement(s).

## Blocages
${liste(blocages, x => `/${propre(x.page)} : ${propre(x.message)}`)}

## Vidéos écartées
${liste(ecartees, x => `${propre(x.id)} ${propre(x.titre)} : ${propre(x.raison)}`)}

## Vidéos à classer
${liste(signalements, x => `[${propre(x.titre).replace(/[[\]]/g, ' ')}](https://youtu.be/${propre(x.id)}) : ${propre(x.message)}`)}

## Avertissements
${liste(avertissements, x => `/${propre(x.page)} : ${propre(x.message)}`)}

## Notes
| Page | Note | Référencée |
|---|---|---|
${[...notes].sort((a, b) => a.note - b.note || a.page.localeCompare(b.page)).map(n => `| /${propre(n.page)} | ${n.note} | ${n.indexable ? 'oui' : 'non'} |`).join('\n')}
`;
}
