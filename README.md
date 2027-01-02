# Voyagerieur

Site statique de https://voyagerieur.com : des vidéos drôles, en Normandie et ailleurs.
Aucune dépendance, il faut seulement Node 22.

| Commande | Effet |
|---|---|
| `npm run voir` | Site local sur http://localhost:4321 |
| `npm run seo` | Génère `dist/`, audite et écrit `rapport-seo.md` |
| `npm run synchro` | Lit le flux YouTube et met à jour `data/videos.json` |
| `npm test` | Tests |

## Publication automatique
Le workflow **Publier le site** est prévu trois fois par heure (GitHub saute beaucoup de passages : compter quelques heures), à chaque modification de `main`, et à la demande :
onglet *Actions* > *Publier le site* > *Run workflow*. Le rapport SEO s'affiche dans le résumé de chaque passage.

GitHub peut retarder un passage planifié. Un passage raté est rattrapé par le suivant.

Après chaque publication, `scripts/indexnow.js` signale à Bing les pages nouvelles ou modifiées. En cas d'échec, simple avertissement : le site est publié quand même.

## Depuis le téléphone
Sur github.com, ouvrir le fichier dans `data/`, crayon, modifier, *Commit changes*. Le site se republie seul.

- **`voyages.json`** : pendant ces dates (incluses, heure de Paris), une vidéo sans lieu va dans ce pays.
- **`overrides.json`** : corrections à la main, par identifiant de vidéo. Exemple :
  ```json
  "abcdefghijk": { "titre": "Mon titre", "lieu": "bresil", "texte": ["Un paragraphe."], "infos": ["Entrée libre"], "masquer": false }
  ```
  Même film publié deux fois sur YouTube : `"memeQue": "ID de la vidéo à garder"` sur l'autre. Son ancienne adresse renvoie alors vers la bonne page.
- **`lieux.json`** : ajouter une commune ou un pays.

Une virgule oubliée ? La publication s'arrête, GitHub envoie un e-mail et le site en ligne ne change pas.

## Quand GitHub envoie un e-mail
Le site en ligne reste tel quel. Ouvrir le lien de l'e-mail : l'étape en rouge explique le problème.
- **Lire le flux YouTube** ne bloque jamais. Après 24 h de panne, la dernière étape échoue exprès pour prévenir.
- **Générer et auditer** : lire les lignes « BLOQUÉ » ou « illisible ».

## Workflow désactivé après une longue inactivité
Dans un dépôt public, GitHub désactive les tâches planifiées après 60 jours sans activité.
Pour réactiver : onglet *Actions* > *Publier le site* > *Enable workflow*.

## Adresse du site
La variable de dépôt `SITE_URL` (*Settings* > *Secrets and variables* > *Actions* > *Variables*) décide de tout.
- Absente : version provisoire https://yadelagadou.github.io/voyagerieur/, en `noindex`.
- `https://voyagerieur.com/` : version finale. Les adresses des pages sont alors figées dans `data/adresses.json`,
  qu'il ne faut ni supprimer ni modifier.

## Écrire les textes des pages

- **Récit d'un pays ou d'une commune** : champ `recit` dans `data/lieux.json`. Une liste de `["Titre", "Paragraphe", "Paragraphe"]`.
  Pour un lien vers une vidéo : `[texte du lien](ID de la vidéo)`. Il mène à la page de la vidéo, sinon à YouTube.
- **Vidéos conseillées à l'accueil** : liste `pourRire` dans `data/accueil.json` (des ID de vidéos qui ont une page).
- **Titre d'une vidéo sur le site** : champ `titre` dans `data/overrides.json`. L'adresse de la page ne change pas.

## Dossiers par thème

`data/dossiers.json` : une page par thème (galères de voyage, caisses à savon…). La clé est l’adresse : elle ne change plus.
Champs : `nom`, `rubrique` (`normandie` ou `monde`), `titre`, `plaque`, `description`, `recit`, `videos` (ID YouTube) et `theme`
(facultatif : ajoute toutes les vidéos de ce thème de `data/themes.json`).
Liens dans les textes : `[nom](ID de la vidéo)`, `[nom](/monde/egypte/)` ou `[nom](https://…)`.
