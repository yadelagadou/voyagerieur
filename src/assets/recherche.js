// Recherche interne : lit recherche.json, sans accents, sans envoyer la moindre donnée ailleurs.
const plat = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/gi, 'oe').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const VIDES = new Set('a au aux d de des du en et l la le les un une'.split(' '));
const racine = m => m.length > 3 ? m.replace(/[sx]$/, '') : m;

export function motsCherches(question) {
  const tous = plat(question).split(' ').filter(Boolean), utiles = tous.filter(m => !VIDES.has(m));
  return (utiles.length ? utiles : tous).map(racine);
}
// Chaque mot doit être trouvé au début d'un mot de la fiche. Le titre et le lieu comptent plus que le texte.
export function chercher(index, question) {
  const mots = motsCherches(question);
  if (!mots.length) return [];
  const dans = (texte, m) => ` ${texte}`.includes(` ${m}`);
  return index.map((v, rang) => {
    const titre = plat(v.t), lieu = plat(v.l || '');
    let points = 0;
    for (const m of mots) {
      const p = dans(lieu, m) ? 4 : dans(titre, m) ? 3 : dans(v.x, m) ? 1 : 0;
      if (!p) return null;
      points += p;
    }
    return { v, points, rang };
  }).filter(Boolean).sort((a, b) => b.points - a.points || a.rang - b.rang).map(r => r.v);
}

const formulaire = globalThis.document?.querySelector('form.chercher[data-index]');
if (formulaire) {
  const champ = formulaire.elements.q, bilan = document.querySelector('.bilan'), liste = document.querySelector('.trouvees');
  const el = (nom, classe, texte) => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte) e.textContent = texte; return e; };
  const carte = v => {
    const li = el('li'), a = el('a', 'vid'), photo = el('span', 'photo'), img = el('img');
    a.href = v.u;
    if (v.u.startsWith('https:')) { a.target = '_blank'; a.rel = 'noopener'; }
    if (v.l) a.append(el('span', v.p ? 'bleu' : 'entree', v.l));
    Object.assign(img, { loading: 'lazy', width: 480, height: 360, alt: `Vidéo : ${v.t}`, src: `https://i.ytimg.com/vi/${v.i}/hqdefault.jpg` });
    photo.append(img); a.append(photo, el('h3', '', v.t)); li.append(a);
    return li;
  };
  let index;
  const charger = () => index ||= fetch(formulaire.dataset.index).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { index = null; throw e; });
  const afficher = async () => {
    const q = champ.value.trim();
    history.replaceState(null, '', q ? `?q=${encodeURIComponent(q)}` : location.pathname);
    try {
      const fiches = await charger();
      if (q !== champ.value.trim()) return;
      const l = chercher(fiches, q);
      liste.replaceChildren(...l.slice(0, 60).map(carte));
      bilan.textContent = !q ? '' : l.length ? `${l.length} résultat${l.length > 1 ? 's' : ''} pour « ${q} »` : `Rien pour « ${q} ». Même la vache a cherché. Essayez une commune, un pays ou « caisses à savon ».`;
    } catch {
      liste.replaceChildren();
      bilan.textContent = 'La recherche ne répond pas. Vérifiez votre connexion, ou choisissez un panneau plus bas.';
    }
  };
  formulaire.addEventListener('submit', e => { e.preventDefault(); afficher(); });
  champ.addEventListener('input', afficher);
  champ.value = new URLSearchParams(location.search).get('q') || '';
  if (champ.value) afficher();
}
