// Nettoyage des textes YouTube, uniquement avec des règles.
const PICTO = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}\uFE0F\u200D\u20E3]/gu;

export const sansAccent = s => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').toLowerCase();
export const cle = s => sansAccent(s).replace(/[^a-z0-9]+/g, ' ').trim();
export const colle = s => cle(s).replace(/ /g, '');
export const slug = (s, max = 60) => {
  const t = cle(s).replace(/ /g, '-');
  return t.length <= max ? t : t.slice(0, max + 1).replace(/-[^-]*$/, '').slice(0, max);
};
export const hashtags = s => (s.match(/#[\p{L}\p{N}_]+/gu) || []).map(h => h.slice(1));
export const mots = s => s.split(/\s+/).filter(m => /[\p{L}\p{N}]/u.test(m));

const typo = s => s.replace(/[ \t\u00a0]+/g, ' ').replace(/([!?])\1+/g, '$1').replace(/'/g, '’').replace(/(\p{L}’)\s+(?=\p{L})/gu, '$1').replace(/["“”]([^"“”]+)["“”]/g, '« $1 »').replace(/\s+([.,…])/g, '$1').replace(/\s*([!?]+|[;:])(?=\s|$)/g, ' $1').replace(/(\p{L}{2}):(?=\p{L})/gu, '$1 : ').replace(/^[\s:|,–-]+/, '').trim();
const sansDecor = s => s.replace(/\s*[´`]\s*/g, '’').replace(/\bhttps?:\/\/\S+/gi, ' ').replace(/#[\p{L}\p{N}_]+/gu, ' ').replace(PICTO, ' ').replace(/[♪♫♬•✦★☆►▶]+/gu, ' ').replace(/_{2,}/g, ' ').replace(/(^|\s)#(?=\s|$)/g, '$1');

// « Siquijor 🇵🇭 Le poisson » : un drapeau entre deux morceaux de titre tient lieu de ponctuation
const DRAPEAU = /(?<=[\p{L}\p{N}])\s*(?:\p{Regional_Indicator}{2}\s*)+(?=\p{Lu})/gu;

export function nettoyerTitre(brut) {
  brut = brut.replace(DRAPEAU, (_, i) => (brut.slice(i).includes(':') ? ' – ' : ' : '));
  let t = typo(sansDecor(brut).replace(/["“”«»]/g, m => (brut.split(m).length % 2 ? m : ' ')));
  t = t.replace(/^«\s*([^«»]*?)\s*»$/, '$1').replace(/\s+»/g, ' »'); // titre entièrement entre guillemets
  return t.replace(/\s*[|–-]\s*$/, '').trim();
}

export const listeDeMotsCles = s => {
  const p = s.split(',').map(x => x.trim()).filter(Boolean);
  return p.length >= 5 && p.reduce((n, x) => n + mots(x).length, 0) / p.length <= 3.2 && !/[.!?…]\s+\p{Lu}/u.test(s);
};

const APPEL = /\b(abonn\p{L}*|lik(?:er|ez|e)|partagez|partager et|laissez un commentaire|en commentaires?|inscris-toi)\b/iu;
const RUBRIQUE = /^(mots[- ]?cles?|tags?|chapitres?|timestamps?|description|hashtags?|sommaire|fin)\b/;
// Restes habituels : liens vers les réseaux, étiquettes « Kep Cambodge 2024 », accroches répétées
const RESTE = /^(site web|instagram|facebook|tiktok|suivez (mes aventures|moi) sur|(humour en voyage|voyage humoristique)$|(\S+ ){1,5}20\d\d$)/;
const compter = (s, liste) => cle(s).split(' ').filter(m => liste.has(m)).length;
const EN = new Set('the and of to with my you your is this for from we our be'.split(' ')), FR = new Set('le la les des et un une du dans je vous pour est avec sur qui au'.split(' '));
const anglais = p => compter(p, EN) >= 2 && compter(p, EN) > compter(p, FR);
const CHAPITRE = /^\W*((?:\d{1,2}:)?\d{1,2}:\d{2})\s*(?:[-–—:|]\s*)?(.+)$/u;
const secondes = t => t.split(':').reduce((n, x) => n * 60 + Number(x), 0);
const phrases = s => s.match(/[^.!?…]+(?:[.!?…]+["»”)]*|$)\s*/gu) || [];

/** Description YouTube -> { blocs: [{p}|{ul}], chapitres: [[secondes, nom]] } */
// Ligne ajoutée par David à la fin de ses descriptions : YouTube la colle parfois au dernier paragraphe, ou plusieurs fois
const LIGNE_SITE = /(?:🐄\s*)?Toutes mes vidéos, ville par ville et pays par pays\s*:?\s*(?:https?:\/\/)?(?:www\.)?voyagerieur\.com\/?/giu;
export function lireDescription(brut = '', duree) {
  brut = brut.replace(LIGNE_SITE, '\n');
  const chapitres = [];
  const lignes = [];
  for (const ligne of brut.replace(/\r/g, '').split('\n')) {
    const c = ligne.match(CHAPITRE);
    if (c) {
      const nom = typo(sansDecor(c[2]));
      if (nom) chapitres.push([secondes(c[1]), nom]);
      lignes.push({ t: '' });
      continue;
    }
    const puce = /^\s*(?:[•\-–*]|\p{Extended_Pictographic}|\p{Regional_Indicator})/u.test(ligne);
    const sansAppel = phrases(sansDecor(ligne)).filter(p => !APPEL.test(p) && !anglais(p) && !listeDeMotsCles(p) && !/\[[^\]]*lien[^\]]*\]/i.test(p)).join('');
    let t = typo(sansAppel.replace(/(^|\s)@[\w.]+/g, ' ').replace(/(?:,\s*){2,}/g, ' '));
    if (!/\p{L}{2}/u.test(t) || RUBRIQUE.test(cle(t)) && mots(t).length <= 4 || RESTE.test(cle(t)) || listeDeMotsCles(t)) t = '';
    if ((t.match(/"/g) || []).length === 1) t = t.replace(/^"\s*|\s*"$/, '');
    lignes.push({ t, puce, vide: !ligne.trim() });
  }
  // une longue suite de bouts de phrase sans majuscule ni ponctuation : des mots-clés, un par ligne
  const motCle = l => l?.t && !l.puce && /^\p{Ll}/u.test(l.t) && !/[.!?…:,]/.test(l.t) && mots(l.t).length <= 6;
  for (let i = 0; i < lignes.length; i++) {
    let j = i;
    while (motCle(lignes[j])) j++;
    if (j - i >= 6) for (let k = i; k < j; k++) lignes[k].t = '';
    i = Math.max(i, j - 1);
  }
  const blocs = [];
  for (let i = 0; i < lignes.length; i++) {
    const { t } = lignes[i];
    if (!t) continue;
    const court = l => l.t && l.t.length < 110 && !/[.!?…:]$/.test(l.t);
    const apresTitre = /:$/.test(blocs.at(-1)?.p || '');
    if (court(lignes[i]) && (lignes[i].puce || apresTitre)) {
      const ul = [];
      let j = i;
      for (; j < lignes.length && (court(lignes[j]) || lignes[j].vide); j++) {
        if (lignes[j].vide && ul.length && !(lignes[j + 1] && court(lignes[j + 1]) && (lignes[j + 1].puce || apresTitre))) break;
        if (lignes[j].t) ul.push(lignes[j].t);
      }
      if (ul.length > 1) { blocs.push({ ul }); i = j - 1; continue; }
    }
    const avant = blocs.at(-1);
    if (avant?.p && (/,$/.test(avant.p) || /^\p{Ll}/u.test(t) && !/[.!?…:]$/.test(avant.p))) avant.p += ' ' + t;
    else blocs.push({ p: t });
  }
  // un titre « Au programme : » sans rien derrière ne sert à rien
  const utiles = blocs.filter((b, i) => !(b.p && /:$/.test(b.p) && b.p.length < 60 && !blocs[i + 1]?.ul));
  const ok = chapitres.filter(([s], i) => (!duree || s < duree) && (i === 0 || s > chapitres[i - 1][0]));
  return { blocs: utiles, chapitres: ok.length >= 3 && ok[0][0] === 0 ? ok : [] };
}

export const enTexte = blocs => blocs.map(b => b.p || b.ul.join(', ') + '.').join(' ');

export function couper(s, max = 155) {
  if (s.length <= max) return s;
  let r = '';
  for (const p of phrases(s)) { if ((r + p).trim().length > max) break; r += p; }
  if (r.trim().length >= 70) return r.trim();
  return s.slice(0, max).replace(/\s+\S*$/, '').replace(/[\s,;:–-]+$/, '') + '…';
}
