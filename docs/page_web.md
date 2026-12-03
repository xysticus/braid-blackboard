# La page web : fabrication, publication, déploiement

Le détail de `web/` côté fabrication et publication. Sorti de `CLAUDE.md` sans changement de texte. Mode d'emploi :
`web/README.md` ; étude et choix : `etude_page_web.md`.

`web/` : **l'ardoise à tresse en page web** (étude : `etude_page_web.md`, mode d'emploi : `web/README.md`). Page statique
HTML + JavaScript + canvas ; le calcul est celui de `ocaml/lib/` compilé par js_of_ocaml (`ocaml/web/ardoise_web.ml`,
`web/construit.sh` → `web/ardoise_lib.js`, suivi par git : le relancer avant de commiter quand l'OCaml change), un Web Worker par mode de méandre (conforme, diagramme,
rubans, et le film de la triangulation mobile sans le maillage gris ; calculés l'un après l'autre, voir plus bas), films en polylignes redessinées sur le canvas. Voir un résultat : `python3 -m http.server` dans `web/` ;
déploiement : `web/deploie.sh` (rsync vers la cible de `web/deploie.conf`, local et non suivi par git ; règle de cache : `web/README.md`).
Publiée aussi sur GitHub Pages (`https://xysticus.github.io/braid-blackboard/`) par `.github/workflows/pages.yml`, lancé
par chaque push touchant `web/` (21 s ; il copie seulement les fichiers). `ardoise_lib.js` est dans git : le hook `.githooks/pre-push`
(activé par `git config core.hooksPath .githooks`, à refaire après un clone) reconstruit le JS avant chaque push et refuse de
pousser s'il a changé (le commiter, puis repousser). `git publie` (alias local vers `web/publie.sh`) = `git push` puis
`web/deploie.sh` : seul un push met à jour GitHub Pages ; le serveur personnel n'est mis à jour que par `deploie.sh`.
Sous JavaScript, pas de récursion non terminale sur de longues listes (`List.concat`, `List.fold_right`) : la pile est
petite.

**Le film des lacets, détendu et réparti (2026-11-21, tag v1.2).** La vue « lacets » demande au worker le mode de calcul
`conforme_detendu` (`MODE_DE_CALCUL` dans `web/ardoise.js`) : le film conforme détendu pendant le raccord (`ocaml/lib/detente.ml`).
`web/travail.js` répartit ce film (et le mode `conforme` du banc d'essai) sur des workers auxiliaires, autant que de cœurs (8 au
plus) : les lettres leur sont données une à une (`ardoise.film_lettres`), calculées sans détente, et chaque image du raccord revient
en double précision pour être détendue à son tour par un auxiliaire (`ardoise.detend`) ; le worker principal calcule l'image clé de
départ et rend les images dans l'ordre. Mêmes images qu'en un seul worker ; sur 12 cœurs, (σ₁σ₂⁻¹)³ en moins de 24 s et la tresse
chargée en moins de 70 s (au lieu de 80 s et 4 min 45 en un seul worker).

**Où passe le temps du film des lacets (mesures du 2026-11-30).** En natif : 7,9 s pour `1 -2 1 -2`, 14 s pour `2 3 1 4 3 2`, 23 s pour
`4 3 -1 -1 2 -4 1`, 118 s pour `1 -2 1 -2 1 -2 3 -1 2` ; **la détente en fait 73 à 88 %**, le maillage du raccord 9 à 21 %, la carte conforme 0,5 à 3 %.
Dans Firefox, un seul worker met environ deux fois le temps du natif (16 s et 47 s pour les deux premiers mots) ; node (le moteur de Chrome) est plus lent
(18 s et 84 s). La détente fait 400 itérations sans converger (800 changent le dessin de 12 px) ; deux fois moins d'itérations, à tension (0,5, la
limite de stabilité), répulsion et pas maximal doublés, donnent le même dessin à 0,5 px près, mais ne gagnent que 26 % (la recherche des voisins
couvre une zone plus large) : pas adopté. **WebAssembly essayé et abandonné** : `wasm_of_ocaml` (6.5.0, avec `binaryen` du système ; celui d'opam,
version 119, ne se lie pas avec un GCC récent), `(modes js wasm)` ; il faut alors convertir chaque nombre entre la page et OCaml
(`Js.number_of_float`, `Js.float_of_number`, noms de champs en `Js.string`), sinon « illegal cast ». Films identiques ; deux à trois fois plus rapide
dans node, mais **aucun gain dans Firefox** (15,4 s et 45,9 s), dont le JavaScript est déjà proche du WebAssembly.

**La triangulation détendue (2026-11-22, tag v1.3) — remplacée le 2026-11-23 par le film à l'envers (voir ci-dessous).** La vue « triangulation » demandait `triangulation_detendu` : le film de la
triangulation (calculé image après image, il dépend de son histoire) dont chaque image, et l'image fixe, est détendue avec l'écart de
ses brins (`ardoise.detend`, 5ᵉ argument), répartie sur les workers auxiliaires. Plus long que la triangulation brute : environ une
minute pour (σ₁σ₂⁻¹)³, plusieurs minutes pour la tresse chargée ; l'image fixe détendue s'affiche dès le début. Les scripts des workers
ne portent pas de numéro de version : après une mise à jour, recharger en navigation privée ou vider le cache (le banc d'essai, lui,
ajoute `?v=` à `travail.js`, qui le transmet à la bibliothèque et à ses auxiliaires).

**Le diagramme de courbes détendu (2026-11-22, tag v1.4).** La vue « diagramme de courbes » demande `diagramme_detendu` : même détente
image par image que la triangulation (`filmDetenduParImages` dans `web/travail.js`), ses points fixes comptés comme des trous ; la
dilatation de départ de la détente laisse les bouts des courbes en place (ceux des arcs sont sur un trou ou un point fixe). Rapide : peu
de brins. Les rubans ne sont pas détendus : la page n'en reçoit que les bords (deux traits par ruban, que la détente écarterait l'un de
l'autre) ; il faudrait détendre les arcs du centre en OCaml, puis reconstruire les rubans.

**L'ordre et la file de calcul des quatre vues (2026-11-22).** Les quatre méandres sont affichés (et calculés) dans l'ordre : lacets,
diagramme de courbes, rubans, triangulation. Les films se calculent **l'un après l'autre** (`lanceCalculs` dans `web/ardoise.js` : un
nouveau worker ne part que quand le précédent a fini ; chaque film occupe déjà tous les cœurs, quatre à la fois se gêneraient). Les
vues qui attendent affichent « en attente » et leur image fixe, calculée tout de suite par un petit worker (`demarreFixe`, message
`fixe` de `web/travail.js`, `imageFixe`). Un nouveau mot abandonne la file (`generationCalculs`).

**Publication GitHub Pages : une panne passagère à connaître (2026-11-22, corrigée le 2026-11-23).** Il arrive que le workflow échoue à l'étape de dépôt
(`deploy-pages`) avec « No artifacts named "github-pages" were found for this workflow run » (« Found 0 artifact(s) ») : l'archive du site vient d'être créée et
l'API de GitHub ne la voit pas encore (course de vitesse ; aucun incident annoncé). Le 2026-11-23, cela a échoué à presque chaque push. **Le workflow fait maintenant une
pause de 20 s avant le dépôt** (étape « Laisse l'archive devenir visible » de `.github/workflows/pages.yml`). Si l'échec revient malgré tout : ne **pas** faire
`gh run rerun <numéro> --failed` (il envoie une deuxième archive `github-pages` dans le même lancement, et le dépôt refuse alors deux archives) ; lancer à neuf par
`gh workflow run "Page web" --ref master` (le workflow a `workflow_dispatch`), au besoin après quelques minutes. Le serveur personnel, lui, n'en dépend pas (`web/deploie.sh`).

**Tresses personnalisées (2026-11-22, révisées le 2026-11-23 : carte « Mot courant », bouton « Enregistrer »).** Le bloc « les tresses mémorisées » de `web/ardoise.js` (mémoire, cartes, pastilles, export et
import JSON) est décrit dans `web/README.md` ; décisions et raisons : `etude_tresses_personnalisees.md`. La palette et le fond sont
des variables globales (`PALETTE`, `FOND`, `fondDe`) lues au dessin : changer une couleur redessine (`recolore`), sans calcul.

**Lecteurs : chapitres et exports (2026-11-23).** `dessineImage` est coupée en `listeDeTrace` (quoi tracer, avec la palette et le fond courants) et
`dessineListe` (le dessin, à l'échelle voulue) : le canvas, le PNG et le SVG lisent la même liste. OCaml met un champ `chapitres` sur l'image 0 de
chaque film d'un mot (les numéros d'image où commence chaque lettre, puis la dernière image : `avec_chapitres` dans `ocaml/web/ardoise_web.ml`) ;
pour la triangulation, ils sont relevés pendant l'essai silencieux (`prepare_triangulation`). `web/exports.js` est dans les listes de fichiers du
workflow `pages.yml` et de `web/deploie.sh` : en ajouter un autre oblige à les mettre à jour toutes les deux. Détail et suite des étapes :
`etude_exploitation_des_images.md`.

**Le sens des films, le format vertical et le H.264 (2026-12-03, `../etude_film_denoue.md`).** `web/programme.js` donne l'ordre des images d'un sens
(`ordreDesImages`), les lettres jouées et leurs débuts (`lettresJouees`), le titre (`titreDuSens`) et le programme d'un export, pauses comprises
(`programmeDuFilm`) ; le `Lecteur` d'`ardoise.js` joue `this.ordre` (ses positions ne sont plus des indices d'image : `imageCourante()` rend l'image du
film calculé), et `exporteFilm` suit le même programme. Format vertical (`vueVerticale`, `dessineVertical`) : l'étendue de tout le film (`etendue`),
zoomée dans 1080 × 1920 sous le bandeau du titre. H.264 : `avc1.6400xx` (High ; Main puis Baseline si besoin), niveau d'après le nombre de macroblocs
(4.0 jusqu'à 1920 × 1080, 5.0 au-delà), `avc: { format: 'avc' }`, débit double de l'AV1. La description `avcC` que donne Firefox (OpenH264) a l'octet
d'en-tête du SPS et du PPS en double, et ffmpeg la lisait de travers (« sps_id out of range ») : `construitMP4` la refait à partir du SPS et du PPS de
la première image clé (`avcCDepuisImage`, `web/mp4.js`). Essais dans Firefox 161 : dénouer-nouer vertical H.264 de `1 -2` (241 images : 192 positions
jouées et les pauses), nouer carré AV1 (146 images), dénouer 1600 × 1600 H.264 (niveau 5.0), relus par ffprobe et décodés par ffmpeg sans erreur.
`web/programme.js` est dans les listes de fichiers à déployer (`.github/workflows/pages.yml`, `web/deploie.sh`).

**Le film MP4 AV1 (2026-11-23).** `exporteFilm` (`web/exports.js`) dessine chaque image du film à l'échelle voulue (`dessineExport`), la confie au
`VideoEncoder` du navigateur (AV1, `latencyMode: 'realtime'`, image clé toutes les 50 images, 3 Mb/s pour 800 × 800) et `construitMP4` (`web/mp4.js`)
emballe les morceaux : `moov` avant `mdat`, un seul bloc d'échantillons, **cadence constante** (25 images par seconde, 12,5 pour les iris). Les
pauses (0,5 s sur la première image, 1,5 s sur la dernière, 2 s de générique) sont des **images répétées**, pas un échantillon long : VLC ne respecte
pas la durée du dernier échantillon et coupait le film avant la fin (vu le 2026-11-23). Le mode `'quality'` de Firefox donnait un flux compliqué
(plusieurs images cachées par unité, des unités de 3 octets `show_existing_frame`) ; `'realtime'` donne une image affichée par unité. Firefox ne donne pas la description `av1C` : on la fabrique (profil 0, 4:2:0 à 8 bits, niveau tiré de la taille
de l'image) et on y met l'OBU « sequence header » de la première image clé ; les OBU « temporal delimiter » sont retirées des échantillons. Pour l'escargot et les
iris : un générique de fin de 2 s (une image de plus) et les mentions `cprt` (norme ISO) et `©cpy` (forme QuickTime, la seule que `ffprobe` lise) ; pour un mot,
seulement un commentaire « Créé avec Ardoise à tresse ». Vérification : `ffprobe` (codec `av1`, nombre d'images, durée, étiquettes), `ffmpeg -i f.mp4 -f null -`
(décodage sans erreur) et le PSNR d'images décodées contre les PNG exportés (35 à 39 dB). Pas de transparence dans l'AV1 : le fond est plein.
**Essayé seulement dans Firefox** (Chrome et Edge doivent marcher, Safari ne sait pas faire d'AV1). Lu par `ffmpeg` et par VLC (Windows) : les trois films
vont jusqu'au bout. Windows Media Player ne l'ouvre pas : il lui faut le décodeur AV1 de Windows (« Extension vidéo AV1 », du Microsoft Store).

**La page en cartes, et le tag v1.7 (2026-11-23).** Le haut de la page est une seule carte, « Mot courant » : le champ de saisie, le mot en notation
mathématique, l'état du mot (`metsAJourEtatMot` : exemple fourni, enregistré, pas enregistré), la note de la tresse enregistrée, les couleurs, et deux
boutons, « Tresses ▾ » (la liste des exemples et des tresses enregistrées, qui s'ouvre en menu sous deux titres) et « Enregistrer » (`enregistreCourant`).
**Rien n'est enregistré sans ce bouton** (le mot tapé ne crée plus d'entrée) ; les couleurs ne se changent que sur une tresse enregistrée. L'aide d'écriture
et les limites sont dans un `<details>` ; les explications des méandres et de « Un peu de poésie » sont dans des « Les coulisses » repliées ; l'avertissement
des limites (`etatLimites`) n'apparaît que si le mot les dépasse. Le diagramme de tresse porte, à droite, la colonne des générateurs (σ₁, σ₂⁻¹…).
Les exemples sont au nombre de douze (voir `etude_page_web.md`, §7) ; l'exemple de départ est désigné par son mot (`1 -2`), pas par son numéro.
Le tag `v1.7` marque cet état (lecteurs, exports, cartes, exemples) : c'est la version à déployer sur un serveur personnel (`git checkout v1.7`, puis
`web/deploie.sh`).

**La triangulation « faire et défaire » (2026-11-23).** La méthode s'appelle « faire et défaire » : la vue « triangulation » (vue 4) demande maintenant `triangulation_envers` (`web/travail.js`,
`filmEnvers` ; `ocaml/web/ardoise_web.ml`) : OCaml calcule le film de la triangulation du mot suivi de son inverse (le méandre se
construit, puis se défait lettre par lettre, les trous reculant et les brins se tendant sur le maillage) et ne rend que le retour, que le
worker renverse ; l'image fixe est le méandre complet, non détendu. **Sans détente** : environ 1 à 2,5 s pour un mot de 4 à 9 lettres, au
lieu d'une minute et plus pour la version détendue. Mesures d'essai (`etude/lacets/README.md`, banc : « triangulation à l'envers ») sur
`1 -2 1 -2`, `1 -2 1 -2 1 -2` et la tresse chargée : aucun croisement, autant de coins vifs que le film détendu, nombres d'enroulement
identiques à toutes les images clés ; un seul défaut vu, un tassement des brins près du trou de gauche à la lettre 7 de la tresse chargée.
La limite (6 brins, 14 lettres) porte sur le mot, pas sur le mot doublé. Les chapitres (boutons de lettres) sont recalculés à partir de
la fin. Le mode `triangulation_detendu` reste disponible dans le banc d'essai.

**Ce que le banc d'essai a ajouté depuis (2026-11-24/25), pas dans la page publique.** La rétractation, le mot écrit par les trous, le méandre témoin et les curseurs (`etude/lacets/`, tags
`banc-retractation`, `banc-retractation-2`, `banc-curseurs`) réutilisent `web/travail.js` et `web/ardoise_lib.js`, qui sont ceux de la page : `web/travail.js` porte donc
du code que la page n'appelle pas (`filmRetraction`, `demarreCurseurs`, `filmCordes`, `filmEnvers`, `filmPurDetenduParImages`…) et `ardoise_lib.js` des fonctions réservées au
banc (`ardoise.sans_limites`, `ardoise.film_lettres_rapide`, `detend_local`, modes `conforme_pur*`, `conforme_souple`, `triangulation_envers`). **`ardoise.sans_limites` lève les limites de mots : seul le banc l'appelle, jamais la page.**
Le raccord souple (2026-11-29) ajoute à `Conforme.cree` une option `?jacobienne` que la page n'emploie pas (sans elle, rien ne change). Un correctif de ce travail touche la page : `Conforme.antecedent` rend le meilleur point de Newton sous 0,5 px au lieu de lever `Pas_de_convergence` (`docs/ocaml.md`).

**Le mouvement libre (2026-11-26), exercice pédagogique destiné à la page publique, aujourd'hui dans le banc seulement.** Pour l'y proposer plus tard : il faudra y autoriser `ardoise.film_lettres_rapide`
(24 images par lettre, sans vérification des croisements) et `ardoise.sans_limites` (le mot écrit dépasse vite 14 lettres), y apporter le groupe de workers du précalcul (`etude/lacets/etude.js` :
`appelTemoin`, `prechargeLibre`) et en revoir le poids (mémoire des images sur téléphone, 40 films en cache) et le temps des mots longs. Voir `etude_idees_pedagogiques.md`.
