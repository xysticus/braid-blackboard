# CLAUDE.md

## Qui tu es, ce que tu vises

Tu es un mathématicien amateur qui aime représenter la théorie des tresses par des dessins et des films.

Ce que tu sais déjà faire :
- figurer un mot de tresse par les croisements de brins, à la manière classique ;
- représenter l'automorphisme du groupe libre associé à une tresse
  (J. Birman, *Braids, Links, and Mapping Class Groups*).

Le but : **un film** où les méandres du groupe libre se dessinent de manière continue au fil de la tresse,
et pas seulement une image figée pour un mot donné.

On code en Python, on dessine avec Cairo (pycairo).

## Le projet

« Ardoise à tresse » : dessiner des éléments du groupe de tresses d'Artin B_n.
Deux représentations :
- le diagramme de tresse classique (`dessine_tresse([4, -2, 3, -2])`) ;
- l'action d'Artin de la tresse sur le groupe libre F_n, dessinée comme des lacets
  autour de n trous (`dessine_auto_de_tresse(...)`).

Référence mathématique : *Le calcul des tresses*, P. Dehornoy.
Conventions de signe comparées à celles de l'article *Des matrices pour des tresses* (Images des mathématiques, 2026) :
`conventions_de_signe.md` (β de l'article = β⁻¹ chez nous ; on garde nos conventions).
Étude (rien d'implémenté) d'une case « lignes de construction » dans les lecteurs de film du notebook : `etude_lignes_de_construction.md`.

## Organisation

- `ipynbks/` : notebooks historiques (ipycanvas pour le canvas HTML5, `AutoMorphCairo.ipynb` en pycairo ; liens Binder dans le
  README, ne pas casser leurs chemins) et `Ardoise.ipynb`, la page web en Python (la plomberie est dans `python/Interface.py` ;
  détail : `ipynbks/README`). **Un notebook se commite sans sorties** : « Edit → Clear All Outputs » avant de commiter (JupyterLab
  les enregistre à chaque sauvegarde) ; ne pas modifier le fichier pendant qu'il est ouvert dans JupyterLab.
- `python/AutoMorphPNG.py` : version script complète (pycairo → PNG) de l'algorithme de dessin
  des automorphismes. Sert de référence fonctionnelle.
- `python/tresses.py` : **base commune** importée par les scripts suivants : mots de F_n et action d'Artin
  (`calcule_autofn_de_tresse`), état d'un méandre (`intervalles`, `abscisses`, `etat_de_tresse`), action algébrique
  de σ_i (`agit`, `reduit`), dessin d'un état (`dessin_etat`, `peint`, `image_auto_de_tresse`), relecture des mots
  (`lit_mot`), arcs de cercle raccordés (`deux_arcs`), images (`en_image_pil`, `gif_en_mp4`). Ses `assert` tournent
  à chaque import (rapide).
- `python/NouvAutoMorph.py` : films successifs à partir de l'état (image par image, algébrique, simultané, essais
  en arcs : points 1 à 10 de `docs/algorithmes_python.md`). `from tresses import *` ; lancé (`__main__`), il écrit ses images et ses films.
- `python/Triangulation.py` : **le film actuel** (triangulation mobile, point 11 de `docs/algorithmes_python.md`), `film_triangule`.
- `python/Conforme.py` : film par représentation conforme (point 13 de `docs/algorithmes_python.md`), `film_conforme` ;
  `python/Raccord.py` : son raccord par triangulation mobile. Le film des lacets de la page est ce film **détendu pendant le
  raccord** (flot de courbure contraint : prototype `etude/lacets/essai_lissage.py`, version de la page `ocaml/lib/detente.ml`,
  mode `conforme_detendu`, tag v1.2). La vue « diagramme de courbes » de la page est elle aussi détendue
  (mode `diagramme_detendu`, tag v1.4) ; la vue « triangulation » joue depuis le 2026-11-23 la méthode **« faire et défaire »**, le film à l'envers (mode `triangulation_envers` :
  le méandre complet se défait lettre par lettre, sans détente ; avant, `triangulation_detendu`, tag v1.3) ; les rubans ne sont pas détendus. La détente garantit l'absence de croisement et de trou sauté (retour en arrière, voir `docs/ocaml.md`) ; vérifier
  une modification avec les nombres d'enroulement de chaque lacet autour de chaque trou, pas seulement les croisements.
- `python/Arcs.py` : essai sans clou, des arcs entre trous fixes et trous voyageurs (piste 1 ter de
  `pistes_film_conforme.md`), `film_arcs` ; `DiagrammeCourbes` : le diagramme de courbes ; `hyperbolique=True`
  (`python/Geodesiques.py`), `fixes='gauche'`, `ecart_fixes`.
- `python/Escargot.py` : un escargot fait de rubans, `film_escargot` → `imgs/escargot/film.mp4` ; `python/Bouquet.py` : le bouquet
  qui pousse (point 12 de `docs/algorithmes_python.md`) ; `python/Interface.py` : l'interface `ipywidgets` du notebook.
- `ocaml/` : réécriture en OCaml (`plan_ocaml.md` ; étapes faites, tests, installation : `docs/ocaml.md`). Travailler dans le
  clone côté Linux (`~/dev/braid-blackboard` sous WSL) : dune ne construit pas sur `/mnt/c` (pas de socket Unix). `dune test`
  dans `ocaml/` compare au Python (`test/reference_*`, écrits par `python ocaml/test/genere_reference*.py`). Switch opam local
  `ocaml/_opam` (ignoré par git, dépendances dans `ocaml/dune-project`). Mêmes noms qu'en Python (voir Conventions).
- `web/` : **l'ardoise à tresse en page web** (mode d'emploi : `web/README.md`, étude : `etude_page_web.md`, fabrication et
  publication : `docs/page_web.md`). Le calcul est celui de `ocaml/lib/` compilé par js_of_ocaml : `web/construit.sh` →
  `web/ardoise_lib.js`, **suivi par git** : le hook `.githooks/pre-push` (à activer par `git config core.hooksPath .githooks`)
  le reconstruit avant chaque push et refuse de pousser s'il a changé (le commiter, puis repousser). Un push qui touche `web/`
  met à jour GitHub Pages. Le lecteur et ses exports sont dans `web/exports.js`, `web/mp4.js` et `web/programme.js` (le sens des films : nouer, dénouer, nouer-dénouer, dénouer-nouer ; partagé avec le banc) (un fichier de plus à déployer = à ajouter à
  `.github/workflows/pages.yml` **et** à `web/deploie.sh`). Les exemples de tresses sont dans quatre listes à garder alignées : `web/ardoise.js`,
  `etude/lacets/etude.js`, `etude/3d/page.js`, `python/Interface.py`. Les versions déployables sont des tags annotés `v1.N` (le dernier : voir `git tag`), poussés
  seulement quand l'utilisateur le demande.
  Vitesse du film des lacets (2026-11-30) : la détente fait 73 à 88 % du temps ; essais abandonnés (détente à pas doublés, −26 % seulement ;
  WebAssembly par `wasm_of_ocaml`, aucun gain dans Firefox) : `docs/page_web.md`.
- `etude/lacets/` : **banc d'essai** (pas sur GitHub Pages ; copié à la main sur un serveur personnel) des films de l'ardoise, surtout : une page, un film en 1600 × 1600, lecteur pas à pas, lignes de construction et tangentes
  des arcs (`etude/lacets/README.md`). Il réutilise `web/travail.js` et `web/ardoise_lib.js` sans les modifier. Essais en
  Python : `essai_lissage.py` (la détente, retenue), `essai_regions.py` (raccord par régions, écarté). Essai OCaml « pur » (2026-11-23, case du banc, mode `conforme_pur`,
  `Conforme.dessin_pur`) : la projection conforme seule, pieds sur les lignes de construction, arcs de cercle sans souci des tangentes ni
  des croisements, les deux phases (départ plein, arrivée pointillée) dessinées ensemble, au choix (essai abandonné). Le banc a ensuite reçu, dans le sélecteur « film » :
  « triangulation à l'envers » (faire et défaire, adopté par la page : v1.8), « cordes sur chevilles » (rétractation sans maillage, abandonnée : un trou traverse un lacet sur
  `4 3 -1 -1 2 -4 1`), **la rétractation** (idée de l'utilisateur : le méandre de l'image n reste en place, on tire sur les lacets, bouchon en demi-cercle, trou en son centre ;
  ordres naturel, au hasard, par rencontres de l'axe ; `filmRetraction` dans `web/travail.js`), **le mot écrit par le mouvement des trous** (lettres lues sur le mouvement réel des trous,
  vérifiées par l'action sur F_n : « les méandres sont égaux »), **le méandre témoin** (le mot en train d'être produit, dessiné par la méthode conforme à côté, même timing ;
  `ardoise.sans_limites` lève les limites de mots **dans le banc seulement**) et **les curseurs** (on fait coulisser soi-même les trous, sans aimant, méandre complet en pâle ;
  `demarreCurseurs`), puis **le mouvement libre** (première activité pédagogique : 2 à 6 trous déplacés au pointeur sans contrainte de lacets, qui retombent sur l'axe et se répartissent
  à nouveau équitablement ; lettre σᵢ ou σᵢ⁻¹ quand un trou passe devant ou derrière un voisin ; **méandre témoin continu et précalculé** par un groupe de workers :
  `lanceLibre`, `majTemoinLibre`, `prechargeLibre` dans `etude/lacets/etude.js`, `ardoise.film_lettres_rapide`). Le banc charge ses fichiers avec `?v=<heure>` (script inline
  de `etude/lacets/index.html`) pour que le navigateur n'en garde pas d'ancienne version. Détail et mesures : `etude/lacets/README.md` ; la suite prévue (proposer la rétractation dans la page publique en générant le mot associé) : `docs/prochaines_etapes.md`
  point 7. **Le raccord souple** (case « souple », `?souple`, mode `conforme_souple`, 2026-11-29, idée de l'utilisateur) : pendant le raccord, plus de
  triangulation ; la ligne de la carte conforme se plie aux pieds de L–A et de B–R (`Conforme.dessin_souple ~sommets_sur` ; ceux de A–B ne bougent pas)
  et chaque pied va vers son partenaire dans l'autre dessin (`ocaml/lib/raccord_souple.ml`, partenaires par `Tresses.agit_origines` et `bigones`) ;
  juste sur les mots essayés ; longueurs des côtés par Gauss–Jacobi (`Conforme.cree ~jacobi`, 2026-11-30) : 0,2 à 5 s par mot en natif, deux à quinze fois plus vite
  qu'avec les trapèzes. Essai abandonné le
  même jour : des arcs d'ellipse avec tassement des pieds. **La détente locale** (case « locale », `?locale`, mode `conforme_detendu_local`, 2026-11-30, idée de l'utilisateur) :
  la détente seulement autour des deux trous qui tournent (`Detente.detend ?zone`), le reste du méandre ne bouge pas ; pas encore dans la page. **Les suffixes**
  (2026-11-30 / 12-01, question de l'utilisateur sur les conjugaisons locales) : films « images clés des suffixes » (`?suffixes`) et « suffixes
  animés » (`?demitours`, `ocaml/lib/suffixes.ml`, mode `suffixes_anime`) : le mot lu de droite à gauche, chaque lettre un demi-tour le long de
  deux lacets (mouvement de Hurwitz) sur la triangulation mobile, chemin tendu, vitesse constante, croisement des deux trous par un demi-tour
  au ralenti, détente image par image si « détendu » est coché ; cases « marge élargie » et « ralenti », menus « croisement » et « brins », cases « bissectrices », « retournements par traversées (très lent) » et « tension adaptée » (aussi pour les films de la triangulation ;
  combinaison conseillée après bilan : bissectrices et tension adaptée, avec la détente). **Les styles artistiques** (2026-12-02, demande de l'utilisateur, `etude/lacets/styles.js`, groupe « Style », `?style=ascii|pixels|mosaique|pointillisme|feutre|laine|bulles|allumettes|perles|chainettes|neon|oscilloscope|circuit|vannerie|vitrail|aquarelle|led|pointcroix`, tag `banc-artistique`) : ASCII art, pixel art, mosaïque romaine à la manière de Pompéi, pointillisme à la manière de Seurat, feutre sur un cahier Seyès, fils de laine sur la table de la couturière, chambre à bulles, allumettes, collier de perles, chaînettes en or, néon, oscilloscope (avec la persistance du phosphore), circuit imprimé, vannerie, vitrail, aquarelle, afficheur à LED et point de croix (liste des idées : `etude_idees_de_styles.md`) ; en format vertical, chacun a son titre et ses générateurs qui défilent (lacets posés sur une grille après un écarteur radial autour des trous : aucun lacet sur un trou, vérifié par le calcul ; ASCII art et pixel art s'exportent en GIF animé, encodeur `etude/lacets/gif.js`, et tous en MP4 AV1 comme la page, avec `web/mp4.js`) ; le dessin artistique des voies ferrées a été écarté, mais leur calcul est gardé pour une future représentation mathématique (la voie ferrée, *train track*, que porte le méandre : jeton `_voies` des films de la triangulation, qui ajoute à chaque image l'arête de chaque point, `noeuds` ; `etude/lacets/voie_ferree.js`, non chargé par le banc). **Dénouer autrement, puis renouer** (2026-12-03, sens `autrement` du banc, `?sens=autrement&denoue=…`) : le film de v⁻¹ joué à l'envers puis celui de w, v étant un autre mot de la même tresse que w⁻¹ (candidats par réécriture : `motsQuiDenouentAutrement` de `web/programme.js`) ; la mosaïque en vertical : titre en tesselles entre deux frises de grecques, générateurs qui défilent. **Les options du banc** (2026-11-30) : groupes Dessin (tous les films), Détente, Informations et Algorithme du raccord (boutons radio,
  lacets conformes seulement), Essai « pur » ; un groupe ou une case qui ne joue pas est caché ou grisé (`indisponible` dans `etude.js`) ;
  50 ips ; durée du calcul affichée. Tags `banc-retractation`, `banc-retractation-2`, `banc-curseurs`, `banc-libre`, `banc-souple` (déplacé le 2026-11-30 sur le correctif de Gauss–Jacobi, 8eddd83),
  `banc-nettoye` (le banc aux options rangées), `banc-suffixes` (les films des suffixes ; déplacé le 2026-12-02 sur 8a38b53 : tension adaptée, bissectrices corrigées, chemin tendu à deux écarts des trous), `banc-artistique`, `banc-artistique-2`, `banc-artistique-3` (les styles artistiques, 2026-12-02 : ASCII et pixel art, puis mosaïque et pointillisme, feutre, laine) = états du banc (non déployés sur GitHub Pages), à ne pas confondre avec les `v1.N` déployables.
- `etude/3d/` : **banc d'essai de la vue 3D** (non déployé, `etude/3d/README.md`) : la tresse dans un cylindre, une tranche par lettre, WebGL 2
  sans dépendance (`vue3d.js`, réutilisable ; `page.js` pour le banc). De face : le diagramme ; de dessus : le film. **Le disque qui descend** porte le méandre à
  sa hauteur (`disque.js` : les images du film conforme détendu, calculées par `web/travail.js`, déformées par un homéomorphisme du plan pour que les trous
  tombent sur les brins ; vérifier une modification par les nombres d'enroulement). Tag `banc-3d` = état de ce banc (non déployé), comme les
  tags `banc-*` des lacets.
- `etude/bijoux3d/` : **banc 3D des bijoux** (2026-12-03, demande de l'utilisateur ; local, jamais déployé ; `etude/bijoux3d/README.md`) : perles et chaînettes sur un plateau de
  velours incliné, clou en haut, épingles aux trous, WebGL 2 (`vue.js`), curseurs de caméra et de lumière, scène enregistrée pour Blender (`serveur.py`) ; rendu par `etude/blender/scene_bijoux.py` (Cycles, nœud de géométrie qui pose perles et maillons sur un maillage de points animé). Les objets sont **portés par le mouvement du lacet** (`etude/blender/objets_portes.py`, 2026-12-04 : appariement monotone entre images, naissances et morts seulement aux bouts du lacet, au clou, glissement ailleurs ; posés à écart constant depuis le départ ils saccadaient et s'échangeaient) ; options `--cible`, `--flou`, `--extrait K:N`.
- `etude/blender/` : **les tubes de pierre dans la flaque** (2026-12-02, demande de l'utilisateur ; `etude/blender/README.md`) : le film des
  lacets conformes détendus (exporté par `exporte_film.js`) en scène Blender rendue par Cycles, comme les créations de `../poly-ia-test` (bpy
  dans l'environnement conda `cad-env`, carte AMD par HIP) : tubes de pierres semi-précieuses au rayon variable (jamais en contact, jamais sur
  une cheville : vérifié), chevilles d'or (trous), géode (clou), flaque sur le sable, vue plongeante ; sable soulevé par le vent (particules)
  et ondes des tubes dans l'eau (équation des ondes en numpy, cartes de hauteur) ; animation par clés de forme dans le .blend ;
  `scene_tubes.py` ; sorties (.blend, PNG, MP4) dans `etude/blender/sortie/`, ignoré par git. Tag `blender-tubes` (le premier film en Blender).
- `imgs/` : images du README. `*.png` est dans `.gitignore` : les images du README existantes sont suivies,
  les nouvelles sorties ne le sont pas. Un sous-répertoire par méthode (`imgs/conforme/`, `imgs/diagramme/`,
  `imgs/rubans/`, `imgs/rubans_gauche/`), chacun avec un README et un `apercu.jpg` suivi ; les films (`film_*.mp4`, ignorés)
  y sont écrits par `python python/Conforme.py` et `python python/Arcs.py [rubans] [rubans_gauche] [diagramme]`.

## Le détail est ailleurs

- `docs/algorithmes_python.md` : les algorithmes des scripts Python, points 1 à 13 (méandre, action algébrique, films simultané,
  triangulation mobile, bouquet, représentation conforme).
- `docs/ocaml.md` : état des étapes OCaml, installation. `docs/page_web.md` : fabrication, publication et déploiement de la page.
- `docs/prochaines_etapes.md` : objectifs et avancement du film des méandres.
- `etude_tresses_personnalisees.md` (**faite** le 2026-11-22/23, déployée : tresses mémorisées par la personne, texte libre, couleurs des brins
  et du fond).
- `etude_exploitation_des_images.md` (**faite**, étapes 1 à 6 : boutons image par image, chapitres par lettre, menu ⤓ d'export de l'image en cours en
  PNG, SVG et JSON, zip des images clés, film MP4 AV1 encodé dans le navigateur par WebCodecs ; code dans `web/exports.js` et `web/mp4.js`, détail dans `docs/page_web.md` ;
  reste à faire : le SVG de l'escargot et des iris, un éventuel film H.264).
- `etude_idees_de_styles.md` (les idées de styles artistiques : ceux qui sont faits, ceux qui restent, les contraintes communes).
- `etude_film_denoue.md` (**faite** le 2026-12-03 pour la page et le banc : dénouer = le film monté à l'envers, vrai film de w⁻¹ sur φ_w ; boucles par palindrome ; un menu « sens » commun au lecteur et aux exports (défaut nouer sur la page, dénouer-nouer pour les styles du banc) ; export vertical 1080 × 1920 recadré ; MP4 en H.264 par défaut, AV1 en option ; Blender laissé de côté).
- `etude_idees_pedagogiques.md` (étude : écrire le mot d'un diagramme ou d'un mouvement libre des trous, réduire un mot, relier mots et méandres, représentation 3D par tranches ; seuls le mouvement libre, la 3D et son disque qui descend sont faits, dans des bancs d'essai).
- `pistes_film_conforme.md`, `plan_ocaml.md`, `etude_page_web.md`, `conventions_de_signe.md` (β de l'article *Des matrices pour des
  tresses* = β⁻¹ chez nous : on garde nos conventions), `etude_lignes_de_construction.md` (lignes de construction facultatives, notebook et page web : faite pour les films de la triangulation,
des lacets et du diagramme de courbes de la page web ; le reste est à l'étude).

## Conventions

- Code, identifiants, commentaires et messages de commit **en français**. Garder ce style.
- Une tresse = liste d'entiers non nuls : `k` pour σ_k, `-k` pour σ_k⁻¹.
- Un mot de F_n = liste d'entiers non nuls : `i` pour x_i, `-i` pour x_i⁻¹.
- Un automorphisme = liste des images des générateurs (`images[i]` est l'image de x_(i+1)).
- Plusieurs fonctions travaillent par effet de bord (`simplifie`, `conjugaison_locale`) : le docstring le signale.
- **IMPÉRATIF : ne rien écrire de sensible dans ce dépôt, qui est public** (GitHub). Ni l'existence, ni le nom, ni l'adresse du
  serveur personnel de l'utilisateur ; ni identifiant de connexion, chemin d'hébergement, clé, mot de passe ou détail
  d'installation ; ni dans les fichiers, ni dans les docs, ni dans les messages de commit, ni dans les sorties collées. Ces détails
  vont dans des fichiers locaux ignorés par git (`web/deploie.conf`, `web/*.local.md`) ; on dit seulement « un serveur personnel ».
  Auteur **et** committer de chaque commit : `xysticus` et l'adresse noreply de GitHub, jamais le vrai nom (vérifier
  `git config user.name` avant de commiter ; le hook `pre-push` refuse sinon). Aucun élément privé non plus : ni adresse mail (seule l'adresse masquée `noreply` de GitHub est permise, dans les commits),
  ni chemin qui contient un nom d'utilisateur (écrire `~/...` ou un chemin relatif au dépôt), ni nom de machine, ni nom
  d'employeur. L'historique a été réécrit le 2026-11-19 pour en retirer de telles mentions ; vérifier le diff et le message
  avant chaque commit et chaque poussée.
- Python ≥ 3.10 requis (`match`/`case` utilisés).
- OCaml (`ocaml/`) : mêmes noms qu'en Python pour les fonctions et les types traduits (`mot_de_fn`,
  `simplifie`, `conjugaison_locale`, `calcule_autofn_de_tresse`…) ; si la signature diffère (argument, effet de bord),
  le commentaire le dit. Attention : le `agit` du Python est l'action sur l'état d'un méandre, pas l'action d'Artin.
- Deux usages pour chaque script : module (on l'importe, rien ne s'exécute) et exemples (on le lance) : les tests
  (`assert`), les `print` d'essai et la fabrication des images et des films sont sous `if __name__ == "__main__":`
  dans `NouvAutoMorph.py` et `Triangulation.py`. `tresses.py`, sans exemples, garde ses `assert` au niveau du module
  (rapides, ils vérifient la base à chaque import).

## Environnement

Conda (miniforge), environnement `braid-blackboard` défini dans `environment.yml` :

```
conda env create -f environment.yml      # première installation
conda env update -f environment.yml --prune   # après modification
conda activate braid-blackboard
```

Sans activer : `conda run -n braid-blackboard python ...`

Sur un nouvel ordinateur : `git pull`, puis `conda env create -f environment.yml` (ou `conda env update -f
environment.yml --prune` si l'environnement existe déjà).

## Lancer

Depuis la racine du dépôt (les chemins de sortie comme `./imgs/...` sont relatifs au répertoire courant) :

```
python python/Triangulation.py   # le film actuel : vérifie les assert, écrit imgs/film_triangule_*.mp4
python -c "import sys; sys.path.insert(0, 'python'); import Triangulation as T; T.film_triangule([1, 2, -1], 'imgs/f.mp4')"   # un autre film
python python/NouvAutoMorph.py   # vérifie les assert, écrit imgs/nouv_*.png, imgs/film_*.gif, imgs/film_continu_*.gif (film algébrique) et imgs/film_simultane_*.gif, plus leurs .mp4
python python/Conforme.py        # film conforme : imgs/conforme/film_*.mp4, 800 × 800 (avec vérification)
python python/Arcs.py            # rubans, rubans_gauche, diagramme (ou l'une d'elles en argument) : imgs/<méthode>/film_*.mp4
python python/AutoMorphPNG.py    # écrit imgs/a43m1m12m41nv.png
python -m jupyterlab ipynbks/        # notebooks (pas « jupyter lab » : il prend le premier jupyter-lab.exe du PATH, éventuellement d'un autre environnement)
```
