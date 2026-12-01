# OCaml : la réécriture, l'état des étapes et l'installation

Le détail de `ocaml/` (étapes 1 à 8 faites, tests, installation sous WSL et sous Fedora). Sorti de `CLAUDE.md` sans
changement de texte (la puce est devenue un paragraphe). Plan : `plan_ocaml.md` ; explications du code : `ocaml/explications.md`.

`ocaml/` : réécriture en OCaml (`plan_ocaml.md`), sous WSL. Étape 1 faite : `lib/tresses.ml` (lettres, mots
réduits en type privé `Reduit.t`, action d'Artin). Étape 2 faite : `lib/triangulation.ml` (`Maillage` en
structure persistante, arêtes et triangles en types privés rangés, noeuds de courbe en type somme,
`maillage_initial`). Étape 3 faite : `lib/film.ml` (mouvement des trous, `tend`, `polyligne` en congés, `mots` ;
`lit_mot` et `deux_arcs` dans `lib/tresses.ml`, points dans `lib/geometrie.ml`). Une lettre jouée en OCaml depuis
un état du Python redonne l'état suivant du Python à 1e-15 près ; 0,3 s pour les deux films d'essai (4,5 s en
Python). Étape 3 bis faite : le méandre dans `lib/tresses.ml` (`intervalles`, `compare_points`, `abscisses`,
`etat_de_tresse`, `agit`, `reduit`, `dessin_etat` sans ses options d'animation), `noeuds_de_polyligne` dans
`lib/triangulation.ml`, `Film.cree` (le `Film.__init__` du Python) : tout le film se calcule en OCaml.
Étape 5 faite (avant la 4) : `dessin/dessin.ml`, bibliothèque à part qui seule dépend de cairo2 (`peint`,
`cadre`, `film_triangule`), et `bin/films.ml` (`dune exec bin/films.exe` → `imgs/film_triangule_*_ocaml.mp4`,
identiques octet pour octet au Python, 6 s au lieu de 12 ; ffmpeg pris dans l'environnement conda). Les arêtes
grises sont tracées dans l'ordre rangé des deux côtés : là où elles se recouvrent, l'anticrénelage dépend de
l'ordre, et un pixel d'écart suffit à changer l'encodage AV1. cairo2 demande `sudo apt install libcairo2-dev
pkg-config`.
Étape 4 faite : `lib/raccord.ml` (`maillage_du_raccord`), `lib/arcs.ml` (`FilmArcs` et `DiagrammeCourbes` dans
un même type `Arcs.t`, sans la tension hyperbolique ; `Film.tend_courbes` et `Film.polyligne_de_courbe`
remplacent l'héritage), `bin/arcs.ml` → `imgs/<méthode>/film_*_ocaml.mp4`, identiques octet pour octet au
Python (21 s au lieu de 55). Étape 6 faite : `lib/escargot.ml` (chorégraphie libre, `deplace`), `Dessin.cadre_escargot`,
`bin/escargot.ml` → `imgs/escargot/film_ocaml.mp4`, identique octet pour octet au Python (4,5 s au lieu de 8,4). `Maillage.cherche_arete_a_retourner` parcourt les arêtes dans un ordre
déterministe, le même en Python et en OCaml (arêtes rangées) : l'ordre d'un set changeait les courbes quand
plusieurs arêtes étaient à retourner au même pas.
Étape 7 faite : le film conforme (`lib/conforme.ml` : carte de Schwarz–Christoffel et `Lettre` ; `lib/raccord.ml` :
`RaccordTriangule` ; `lib/film_conforme.ml` : la boucle et `nb_croisements` ; `Dessin.film_conforme`),
`bin/conforme.ml` → `imgs/conforme/film_*_ocaml.mp4`, identiques octet pour octet au Python (41 s au lieu de 1 min 35),
seulement avec le raccord par triangulation (le défaut).
Lignes de construction (2026-11-20, pour la page web) : `Conforme.aretes` (l'axe et L–A, A–B, B–R, L–B, A–R, comparée au Python
par `dune test`) et `Film_conforme.construction` (chaque image porte ses segments avec leur opacité, fondus du raccord compris) ;
le dessin Cairo et les MP4 ne les tracent pas.
Détente du raccord (2026-11-21) : `lib/detente.ml`, traduction de `detend` de `etude/lacets/essai_lissage.py` (rééchantillonnage,
tension, répulsion entre brins et trous, pas borné, voisins par une grille au lieu de paquets de distances : même ensemble de paires).
`Film_conforme.film ~detente` l'applique pendant le raccord avec l'intensité 4 poids (1 − poids) ; `~premiere ~lettres` ne calcule
qu'une partie du film (chaque lettre ne dépend que de son état de départ : la page en répartit les lettres sur plusieurs workers).
`test/test_detente.ml` : mêmes points que le Python à 1e-6 près sur deux images (`reference_detente.json`, écrit par
`genere_reference_detente.py`), et le film détendu de (σ₁σ₂⁻¹)³ sans anomalie. Le film non détendu et ses 83 tests sont inchangés.
Détente sans faille (2026-11-22, tag v1.3), en OCaml comme en Python : dilatation radiale de départ autour des trous (le dessin commence
hors de leur zone ; une boucle plus petite que le pas, rééchantillonnée, pouvait ne plus contenir son trou) ; barrière des trous et
anti-croisement entre brins par **retour à la position précédente** (un segment qui s'approcherait trop d'un trou, ou deux segments qui
se croiseraient, reprennent leur position d'avant : un dessin juste ne peut pas devenir faux ; pousser le segment le pouvait) ; retouche
des points au lieu du rééchantillonnage (découpe des segments longs par des points pris sur eux, fusion seulement si la corde ne
s'approche pas d'un trou, retouche refaite sans fusion si une corde a coupé un brin) ; voisins par une grille à listes chaînées (le tri
est lent sous JS). Réglages de la triangulation (`ardoise_web.ml`, `detend`) : écart du film, rayon des trous égal à l'écart,
répulsion 4, 150 itérations. Vérifié sur les deux tresses d'essai, triangulation et lacets conformes détendus : 0 croisement, 0 trou
traversé (nombres d'enroulement de chaque lacet autour de chaque trou, avant et après), 0 image douteuse.
Vitesse de la détente (2026-11-22) : les garde-fous coûtaient surtout l'anti-croisement, qui testait toutes les paires de points proches à
chaque itération. Un point ne bougeant que de `pas_max` par itération, deux segments ne peuvent se croiser avant la prochaine recherche
(toutes les 8 itérations) que s'ils sont à moins de 16 `pas_max` + 1 l'un de l'autre : on dresse cette liste de **segments candidats**,
par une grille sur les milieux des segments (chaque paire n'y est vue qu'une fois, sans table de hachage), et l'anti-croisement ne teste
qu'eux ; la répulsion entre brins n'a plus que les paires à moins de `ecart + 16 pas_max`. Mêmes décisions qu'avant (le test contre le
Python, qui teste toutes les paires, passe à 1e-6) ; image 769 de la triangulation de la chargée : 24 s → 3,6 s ; image 264 des lacets :
3,9 s → 1,5 s. Pas de `Float.hypot` ni de `**` dans les boucles chaudes sous js_of_ocaml (lents), pas d'allocation de listes par paire.
**La détente locale (2026-11-30, idée de l'utilisateur, banc d'essai seulement).** `Detente.detend ?zone:(a, b)`, a et b les deux trous
qui tournent : la force est entière à moins de `zone_pleine` = 1 écart |ab| du segment [a, b], s'éteint jusqu'à `zone_eteinte` = 2,5 écarts
(poids recalculé avec les voisins, toutes les 8 itérations) ; le reste du méandre ne bouge pas. Avec une zone, chaque passe ne parcourt que
les points qui peuvent bouger et les segments qui en ont un bout (`paires_proches_actives` pour les voisins) ; les points fixes restent des
obstacles (répulsion, barrière, croisements), les garanties sont les mêmes. Sans zone, le film est le même au bit près. `Film_conforme.film
~detente_locale`, champ `zone` des images du raccord, mode `conforme_detendu_local` (`ardoise.detend_zone` pour les workers).
La dilatation de départ laisse en place les bouts des courbes (2026-11-22, v1.4) : le diagramme de courbes est détendu lui aussi,
ses arcs finissant sur un trou ou un point fixe ; vérifié (0 croisement, 0 trou ni point fixe traversé : l'arc d'origine suivi de
l'arc détendu à l'envers n'entoure aucun obstacle).
Étape 8 faite : le premier bouquet (`lib/bouquet.ml` : la classe `Pousse` de `python/Bouquet.py`, `test/test_bouquet.ml`,
concordant à 1e-6 près ; 0,8 s au lieu de 30 s). L'escargot et le bouquet sont dans la page web (section « Un peu de
poésie »), dessinés en canvas par `web/ardoise.js` (le dessin Cairo n'est pas traduit pour le bouquet).
`dune test` dans `ocaml/` compare au Python (`test/reference_*`, écrits par
`python ocaml/test/genere_reference*.py`). Travailler dans le clone
côté Linux (`~/dev/braid-blackboard` sous WSL) : dune ne construit pas sur `/mnt/c` (pas de socket Unix). Le proxy
(`http_proxy`, `https_proxy`) est dans `~/.profile` de WSL, et dans `http.proxy` du git global de WSL (un
`wsl.exe bash -c` ne lit pas `~/.profile` : sans cela, `git push` restait bloqué). Switch opam local `ocaml/_opam` (ignoré par git) :
les dépendances sont déclarées dans `ocaml/dune-project` (dune en tire `ardoise.opam`), installation depuis
`ocaml/` par `opam switch create . ocaml-base-compiler.5.4.1 --deps-only --with-test --with-dev-setup` ; le hook
de shell d'opam choisit ce switch dans `ocaml/`. Le Python tourne dans le même clone (miniforge et l'environnement
`braid-blackboard` installés dans WSL).
Aussi installé sous Fedora (machine personnelle, 2026-11-17) : `sudo dnf install opam` (cairo-devel, pkgconf,
bubblewrap, gcc déjà présents), `opam init --bare --shell-setup --enable-shell-hook`, puis le même
`opam switch create .` dans `ocaml/`. `dune test` passe (40 tests) ; films de la triangulation et de l'escargot
identiques octet pour octet au Python avec le ffmpeg de conda (`FFMPEG=…/envs/braid-blackboard/bin/ffmpeg`).

**Newton de l'antécédent d'un point intérieur (2026-11-25).** `Conforme.antecedent` (l'antécédent du clou dans la carte du bas) pouvait
lever `Pas_de_convergence` alors que Newton oscillait à moins d'un pixel du but : sa précision est limitée quand le point est loin des sommets (0,08 px
pour le clou dans l'état de `4 3 -4 2 1`, lettre σ₁ à l'image 15). Il rend maintenant le meilleur point rencontré si l'erreur est sous 0,5 px, et
n'abandonne que sinon. Trouvé par le méandre témoin du banc d'essai (le mot `4 3 -4 2 1 -2 -2`, que les trous écrivent pour `4 3 -1 -1 2 -4 1`) ;
aucun changement quand Newton converge (les tests contre le Python passent).

**Le raccord souple (2026-11-29, banc d'essai, tag `banc-souple`).** Une variante du raccord du film conforme, sans triangulation
(`Film_conforme.film ~souple`, mode `conforme_souple`). `Conforme.dessin_souple` dessine un état sur une ligne brisée à chaque pied : les pieds
des morceaux du bloc choisis par `~sommets_sur` deviennent des sommets de la carte de Schwarz–Christoffel, et leurs antécédents sont ceux des
sommets (le raccord n'y met que les pieds de L–A et de B–R : ceux de A–B ne bougent pas, et chaque sommet coûte, le temps de la carte croissant
comme le cube de leur nombre) ; `~deplace` donne la place de chaque pied (sans lui, le dessin est celui de `dessin` à 0,002 px près). `lib/raccord_souple.ml` fait
aller chaque pied vers son partenaire dans l'autre dessin (partenaires par `Tresses.agit_origines` et `Tresses.bigones`), aux 85 % du chemin ;
on passe de l'état k à l'état k + 1 au milieu du raccord. `Conforme.cree ?jacobienne` garde la jacobienne de Newton d'un appel à l'autre et ne
la recalcule que si l'erreur ne baisse plus de moitié (le temps du raccord souple est divisé par deux) ; sans l'option, `cree` est inchangé
(les tests passent). Vérifié par `Film_conforme.film ~verifie` : aucune anomalie sur `-1`, `1 -2 1 -2`, `2 3 1 4 3 2`, `4 3 -1 -1 2 -4 1` ;
`Conforme.cree ~jacobi:true` (le seul dessin souple s'en sert) calcule les longueurs des côtés par Gauss–Jacobi (`cotes_gj` : 8 nœuds par
morceau, la singularité du sommet dans le poids, Gauss–Legendre par morceaux plus courts que leur distance aux autres antécédents), au lieu des
trapèzes à 120 points (faux jusqu'à 22 % sur les petits côtés voisins d'antécédents serrés) ; les antécédents justes s'entassent (écarts jusqu'à
1e-9) : seuil de Newton 1e-7 et pas raccourci tant que l'erreur ne baisse pas. Les distances entre antécédents se comptent depuis w_k, avec les écarts
(sur les positions w, des écarts de 1e-13 s'arrondissaient à 0 : boucle sans fin). 0,2 à 5 s par mot en natif (2,1 s pour `1 -2 1 -2`, 5,0 s pour
`4 3 -1 -1 2 -4 1`), 117 s pour `1 -2 1 -2 1 -2 3 -1 2` (62 s au lieu de 605 s pour sa lettre 6, 18 s au lieu de 193 s pour la lettre 7). Détail : `etude/lacets/README.md`.

**Les suffixes animés (2026-11-30 / 12-01, banc d'essai seulement).** `lib/suffixes.ml` : le mot lu de droite à gauche ; chaque lettre σᵢ
ajoutée à gauche est un demi-tour le long des lacets i et i + 1 (mouvement de Hurwitz), sur la triangulation mobile du film de la triangulation
(maillage grossier : `Maillage.deplace`, `valide`, `delaunay`, `Film.tend`) : p longe le lacet i, passe au-dessus du clou par l'angle vide entre
les deux lacets, longe le lacet i + 1 ; q fait le chemin inverse ; ils se croisent en un point de rencontre choisi là où les autres trous et le
clou sont le plus loin, par un demi-tour autour de leur milieu (rayon : la moitié de leur distance, borné par la place autour, au moins 14 à 40 px pour 800 de large), joué au ralenti, dans le sens que désignent
les mots relus (comparés à `calcule_autofn_de_tresse`) ; puis tous les trous glissent vers les places du nouvel état. Le chemin est tendu comme un fil (`tendre`) : un
raccourci est permis si la suite simplifiée de ses passages au-dessus des obstacles (demi-droites verticales montantes ; obstacles : le clou,
les autres trous et p et q eux-mêmes, les tours autour de p au départ et de q à l'arrivée ignorés) est celle du morceau qu'il remplace, et s'il
reste écarté du reste du chemin (sinon p et q se frôlent plusieurs fois). Vitesse constante : 6 px par image pour 800 de large, de 12 à 2 000
images par lettre ; chaque image porte sa lettre, son rang et le nombre d'images de sa lettre. Mode `suffixes_anime` (`suffixes_anime_entier` :
sans chemin tendu ; autres options en suffixes du mode : `_marge`, chemin tendu à 3 écarts des autres trous au lieu de 2 (avant le 2026-12-02 : 1,2 et 0,6) ; `_vif`, sans
ralenti ; `_croisserre`, `_croislarge`, rayon du croisement × 0,6 ou × 1,6 ; `_brinsserre`, `_brinslarge`, écart des brins × 0,7 ou × 1,4 ;
`_bissect`, bissectrices des angles obtus (`lib/bissectrices.ml`) ; `_traversees`, retournements par traversées, `Maillage.delaunay_par_traversees`,
plus de goulet mais environ trois fois plus lent ; `_adapte`, tension adaptée, `Film.tend ?adapte` : sur une arête saturée, marges et écarts
rétrécissent ensemble ; ces quatre derniers aussi pour les films de la triangulation ; combinaison conseillée : bissectrices et tension adaptée) de
`ardoise_web.ml` ; la page du banc les détend image par image si la case « détendu » est cochée (mode `…_detendu`,
`filmDetenduParImages` de `web/travail.js`), en partant de la ligne brisée de chaque image (`lacets_bruts`), sans croisement, plutôt que du
dessin aux coudes arrondis, dont les arrondis peuvent se chevaucher. Détail : `etude/lacets/README.md`.
