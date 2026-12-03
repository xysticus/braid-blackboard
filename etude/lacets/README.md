# Banc d'essai du film des lacets

Le banc d'essai des films de l'ardoise. Pas sur GitHub Pages (le workflow et `web/deploie.sh` ne copient que des fichiers de `web/`) ; copié à la main
sur un serveur personnel depuis le 2026-11-30 (une copie à plat, à refaire après chaque modification).

**Les options (2026-11-30)** : en cinq groupes. *Dessin* (construction, points, fantômes, tangentes), disponible dans tous les films ;
*Détente* (détendu, locale) ; *Informations (lacets conformes)* (arêtes du maillage, projection) ; *Algorithme du raccord (lacets conformes)*,
des boutons radio, un seul à la fois : maillage (celui de la page), souple, satellites, sans maillage, arcs libres, pur, régions (précalculé) ;
*Essai « pur »* (transformation, marqueurs, plein, pointillé), montré seulement avec lui ; les deux groupes des lacets conformes ne se
montrent qu'avec ce film, celui de la détente que si l'une de ses cases joue, le journal et la projection que si la case « projection » joue. Une case qui ne
joue pas dans le film ou avec les autres choix est grisée, et son titre dit pourquoi (`indisponible` dans `etude.js`). Lecture jusqu'à
50 images par seconde ; la durée du calcul du film s'affiche à la fin (« calculé en … »).

Une page, `index.html`, avec les mêmes tresses d'essai que la page publique et un seul film, celui des lacets (mode « conforme »), en 1600 × 1600 :

- lecteur pas à pas : image précédente / suivante, une lettre en arrière / en avant, début, fin, curseur, saut à une image, lecture à 2, 5, 12 ou 25 images par seconde ; le numéro de l'image, la lettre (σᵢ) et le pas dans la lettre sont affichés ;
- lignes de construction (l'axe et la ligne brisée L–A–B–R, estompées pendant le raccord) ;
- tangentes aux arcs, aux points où un lacet coupe une ligne de construction (opacité > 0) : direction du segment de la polyligne du lacet qui traverse. Pendant le raccord (deux lignes de construction qui s'estompent l'une dans l'autre), les rencontres sur la ligne la plus claire (opacité ≤ 50 %) sont éphémères : un point fantôme (petit cercle gris clair, sans tangente, case « points fantômes » : il n'impose ni sa tangente ni sa position, l'arc l'induit) ; seule la ligne la plus foncée (et les lignes pleines : l'axe, A–B) impose sa tangente.

Le calcul est celui de `web/` (`web/travail.js` charge `web/ardoise_lib.js`, qu'on reconstruit par `web/construit.sh`). Voir la page :

```
python3 -m http.server          # à la racine du dépôt
# puis http://127.0.0.1:8000/etude/lacets/   (#mot dans l'adresse : /etude/lacets/#1 -2 ; ?image=N ouvre sur l'image N)
```

Clavier : ← et → (une image), Maj + ← et Maj + → (une lettre), Début, Fin, espace.

Case « maillage » : les arêtes de la triangulation du raccord (trous, clou, bord convexe hors de l'image), pendant le raccord seulement ; hors du raccord le dessin est conforme et il n'y a pas de maillage.

Case « arcs libres » : recalcule le film avec le mode `conforme_libre` (`Raccord.lignes ~sans_fantomes:true`) : pendant le raccord, les cordes ne passent plus par les pieds posés sur les arêtes de la plus claire des deux lignes de construction ; l'arc est induit par ses extrémités et ses tangentes ; un pied sur la ligne foncée impose sa position et sa tangente perpendiculaire à la ligne, sauf sur A–B, où seule la position est imposée (une tangente imposée y faisait des S quand la courbe arrive en oblique ; ne plus imposer non plus la position ajoutait des images douteuses). Sur la tresse chargée, le film sans la case reste préférable. Sans la case : le film de la page publique.

Case « sans maillage » (essai) : mode `conforme_sans_maillage` (`Raccord.lignes ~sans_maillage:true`) : pendant le raccord, les pieds posés sur les arêtes du maillage qui ne portent pas une ligne de construction sont retirés ; les repères restants (départ, arrivée, pieds sur A–B et sur la ligne foncée) sont reliés par des paires d'arcs, sans que rien ne les retienne : des arcs immenses sont possibles. Pour voir ce que la triangulation impose aux lacets.

Case « satellites » (essai) : mode `conforme_satellites` (`Raccord.raccord ~satellites:8`) : 8 sommets de plus, sur un cercle de rayon 30 % de la plus petite distance entre trous, autour de chacun des deux trous qui tournent ; ils les suivent. Le maillage a beaucoup d'arêtes courtes autour d'eux (case « maillage » pour les voir). Les mots relus et les croisements sont vérifiés comme pour les autres modes.

Case « pur » (essai, mode `conforme_pur`, `Conforme.dessin_pur`) : **la projection conforme seule**, sans maillage, sans raccord, sans détente.
À chaque image, les pieds des lacets (points rouges) sont posés sur la ligne brisée de construction : le départ sur L–A–B–R jusqu'à la
verticale (poids ½ du raccord), l'arrivée sur L–B–A–R ensuite (les lignes de construction passent d'une à l'autre d'un coup). Deux pieds
consécutifs sont reliés par un arc de cercle de la bonne courbure (flèche = aplatissement × demi-corde, comme la demi-ellipse des images
clés), du côté du haut ou du bas selon la parité, **sans souci des tangentes** ; les deux bouts descendent au clou en ligne droite. Les
croisements sont permis : l'essai sert à voir les erreurs de la projection seule (le compte des images douteuses s'affiche à la fin du
calcul ; `?pur` coche la case au départ). **Les deux phases sont confondues** : à chaque image, on dessine les cinq lignes de construction (L–A–B–R et L–B–A–R, à pleine opacité), le dessin du départ (trait plein, pieds rouges) et celui de l'arrivée (pointillés, pieds orange), même là où l'un n'existe pas encore ou plus (ligne brisée qui se recoupe). Le compte des images douteuses ne porte alors que sur le dessin du départ. Case « marqueurs » : le **trajet de chaque point** du départ à l'arrivée (disque = départ, cercle = arrivée, trait entre les deux), selon son rôle dans l'action de σ (`Tresses.agit_origines`, `Tresses.bigones`, `Conforme.trajets`) : rouge, il glisse avec son trou (hors du bloc qui tourne) ; orange, il tourne avec le bloc ; vert, il naît sur un arc qui entre dans le bloc ou en sort (il part de son point père) ; noir, il s'annule avec un voisin (bigone : les deux vont au milieu de leurs départs). Les points rouges et orange du plein et du pointillé ne sont alors plus tracés. Case « transformation » : **le lacet qui se transforme** de l'état k (plein) à l'état k+1 (pointillé), `Conforme.dessin_morph`. Chaque point de l'état non réduit après σ est à (1 − w) de son départ et w de son arrivée, w étant le temps de la lettre (0 : image clé de départ, 1 : image clé suivante) ; deux points consécutifs sont reliés par un arc de cercle dont le côté (à gauche ou à droite de la marche) passe de celui de l'état k à celui de l'état k+1 ; les points qui s'annulent en queue (ou en tête) de lacet se rétractent le long du lacet jusqu'à leur voisin survivant ; un point né qui s'annule avec un point ancien se fond dans lui ; sur la seconde moitié, le chemin qui passe par des points qui s'annulent est fondu, à égale longueur, dans l'arc direct entre leurs deux voisins survivants. Le trait épais en couleur est la transformation ; le plein et le pointillé sont estompés. À w = 0 on retrouve le plein, à w = 1 le pointillé (vérifié par la distance entre les deux courbes).
Avec « pur », les tangentes, les points et les fantômes sont décochés au départ (on peut les recocher) et les cases qui n'y jouent pas (maillage, sans maillage, satellites, projection, arcs libres, détendu, régions) sont grisées ; sans « pur », ce sont plein, pointillé, transformation et marqueurs. Le banc affiche `t` (0 : état k, 1 : état k+1) à côté du numéro de l'image. Avec « détendu » (coché par défaut), la transformation est détendue comme le film de la page (`Detente.detend`, intensité 4 t (1 − t) : nulle aux images clés) : les arcs s'écartent des trous et des autres lacets ; le calcul est réparti sur plusieurs workers (`filmPurDetenduParImages` dans `web/travail.js` : `2 3 1 4 3 2` en 17 s). Les images clés (début et fin de lettre) sont celles des arcs de cercle, non les images conformes.

## Essai : le raccord par régions, sans maillage (Python)

`essai_regions.py` (depuis la racine du dépôt) : à la verticale, le plan est coupé en quatre régions (le haut, le bas avec le
clou, les deux triangles L–Bas–T et R–T–Bas) et chaque morceau de lacet y est l'image d'un demi-cercle par la représentation
conforme de la région. `python etude/lacets/essai_regions.py "1 -2 1 -2" 2` écrit la comparaison avec le maillage à l'image du
milieu de la lettre 2 ; `python etude/lacets/essai_regions.py film "1 -2 1 -2" sortie.mp4 [fenetre=0.5] [rampe=0.25] [construction]`
écrit le film du raccord par régions (images dans `imgs/`, ignoré par git). Sur la tresse chargée, 5 images sur 432 ont des
croisements, toutes dans les rampes de mélange aux deux bouts de la fenêtre.

Dans la page du banc, la case « régions (précalculé) » joue ces images à la place du calcul OCaml, pour les mots dont le fichier
`regions/<mot>.json` existe (les lettres séparées par `_` : `1_-2_1_-2.json`). Elle est grisée sinon. Pour en fabriquer un :
`python etude/lacets/essai_regions.py exporte "1 -2 1 -2" etude/lacets/regions/1_-2_1_-2.json` (une minute pour 4 lettres, quatre
pour la tresse chargée, dont le fichier fait 11 Mo : il est ignoré par git). Ces films n'ont pas de journal ni de plans w : le
panneau « La projection » est masqué.

## Essai : le film détendu pendant le raccord (Python)

`essai_lissage.py` (depuis la racine du dépôt) : on garde le film conforme actuel, topologiquement juste, et on le détend
pendant la fenêtre du raccord par un court flot de courbure contraint. Chaque brin est rééchantillonné ; la tension (chaque
point va vers le milieu de ses voisins) arrondit les coins et efface les zigzags ; une répulsion entre brins (écart 6 px) et
entre brins et trous (12 px) garde les écarts et empêche les croisements ; elle s'éteint près du clou. L'intensité vaut
4 poids (1 − poids) : nulle aux bords de la fenêtre (images clés intactes, film continu), maximale au milieu.
`python etude/lacets/essai_lissage.py "1 -2 1 -2 1 -2" 264` compare une image ; `python etude/lacets/essai_lissage.py film
"1 -2 1 -2 1 -2"` écrit le film vérifié (`imgs/essai_lissage_film_*.mp4`). Réglages en arguments : `PAS=4 ITERATIONS=400
ECART=6 RAYON_TROU=12 …`. La détente est portée en OCaml (`ocaml/lib/detente.ml`, les mêmes points à 1e-6 près) : la case
« détendu » du banc la fait calculer par la page (mode `conforme_detendu`), pour n'importe quel mot.

## Le film de la triangulation « à l'envers »

Option « triangulation à l'envers » du sélecteur « film » (ou `?envers`) : on part du méandre complet (l'image n), on tire sur les brins
(les trous reculent d'une lettre, les brins se tendent sur le maillage) jusqu'aux brins du début, puis on **joue ce film à l'envers** : les
lacets font des chemins qui contournent des trous qui n'existent pas encore. OCaml (`triangulation_envers` dans `ocaml/web/ardoise_web.ml`)
calcule le film du mot suivi de son inverse (le méandre se construit, puis se défait ; `Film.cree` a besoin du mot entier) et ne rend que
le retour ; `filmEnvers` dans `web/travail.js` le renverse. La limite (6 brins, 14 lettres) porte sur le mot, pas sur le mot doublé. Calcul
très rapide : pas de détente (1 061 images pour la tresse chargée en 2,5 s).

## Cordes sur chevilles : la rétractation sans maillage

Option « cordes sur chevilles (rétractation) » du sélecteur « film » (ou `?cordes`) : même départ (le méandre complet du retour de « faire et
défaire »), mais les brins ne sont plus posés sur un maillage. Les lacets sont des **cordes** et les trous des **chevilles** : à chaque image
les trous reculent comme dans le film maillé, poussent les cordes (garde radiale de `Detente`), et la tension seule les rétracte le long
de leur propre chemin (`Detente.detend`, chaque image part de la précédente : calcul séquentiel, `filmCordes` dans `web/travail.js`, 11 s pour
459 images avec 30 itérations par image ; 36 s avec les 150 de la détente de la page, qui ne sont pas nécessaires ici). Les voisins ne remplissent pas expressément la place laissée : tous les lacets se tendent et laissent un vide. Mesuré sur `1 -2 1 -2` :
mêmes nombres d'enroulement que le film maillé sur 115 images échantillonnées sur 115 (une sur quatre), aucune erreur de détente. On joue le tout à l'envers.

Variante « cordes, tension locale » (`?cordeslocales`, réglage `portee` de `Detente`, exposé par `ardoise.detend_local`) : la tension
n'agit qu'à moins de 100 px d'un trou (elle s'éteint jusqu'à 200 px) ; le lacet **se referme derrière le trou** et garde sa forme ailleurs :
du vide seulement le long du passage des trous. Mêmes nombres d'enroulement que le film maillé (115 images sur 115), 40 s.

**Limite connue, voie laissée de côté (2026-11-24).** Sur `4 3 -1 -1 2 -4 1` (observé par l'utilisateur), **un trou traverse un lacet** avec les cordes sur
chevilles à 30 itérations par image : la garde contre les trous de `Detente` ne suffit pas quand un trou pousse plusieurs brins à la fois. Les
nombres d'enroulement n'ont été vérifiés que sur `1 -2 1 -2` et `2 3 1 4 3 2`. Les cordes sur chevilles (partout ou à tension locale) restent
dans le banc comme essai ; on ne les poursuit pas pour l'instant. La tresse chargée n'a pas été mesurée avec ces réglages.

## Rétractation : on tire sur les lacets (version simple)

Option « rétractation (on tire sur les lacets) » (ou `?retractation`), `filmRetraction` dans `web/travail.js`. Idée de l'utilisateur, purement
graphique : le méandre de l'image n est dessiné une fois pour toutes ; on tire sur les lacets **l'un après l'autre** (la durée de chacun est
proportionnelle à sa longueur). Chaque lacet est un ruban dont on efface le bout, à partir de l'arc qui passe au-dessus du trou qu'il enlace (la lettre
du milieu de son mot de F_n ; le plus petit arc, entre deux pieds sur l'axe, dont l'intervalle contient le trou), en remontant vers le clou **jusqu'à son arrivée sur l'axe** (le haut de ses deux descentes au clou, qui ne sont pas
retirées). Les deux brins du ruban sont raccordés par un bouchon en demi-cercle, du côté du bout (le brin de retour qui fait face au brin d'aller
est le point le plus proche, pris de façon monotone), et **le trou est le centre du bouchon** : le lacet se referme tout de suite après le trou. Rien
d'autre ne bouge ; on ne retrouve pas les lettres du mot (la version qui les retrouverait est à repenser). 240 images, lecture à l'envers : le
méandre se révèle lacet après lacet et les trous avancent dans leurs lacets.

**Le mot écrit par le mouvement des trous (2026-11-24).** Au départ du film joué, les trous sont alignés et dans l'ordre (vérifié : écart de hauteur de 0,04 à
0,09 px, trous des lacets 1 à n dans l'ordre croissant, sur six mots). Chaque fois que deux trous voisins échangent leur ordre selon l'axe, une
lettre s'écrit : σᵢ si le trou qui va vers la droite passe au-dessus (comme le demi-tour horaire de σᵢ dans le reste de la page), σᵢ⁻¹ s'il passe
au-dessous (positions interpolées entre deux images). Les lettres s'écrivent sous le film, de gauche à droite, à mesure qu'on le joue. À la fin
(`filmRetraction`), l'action du mot obtenu sur F_n (`ardoise.analyse`) est comparée à celle du mot d'origine : message « les méandres sont
égaux ». Mesuré : égaux sur 13 mots (dont `1 -2 1 -2 1 -2 3 -1 2`, 41 lettres, et `4 3 -1 -1 2 -4 1`) ; le mot obtenu n'est pas le mot
d'origine (`1 -2 1 -2` donne `2 1 2 2 -1 -1 -2 -2`) mais lui est équivalent. **Le méandre témoin (2026-11-25)** : à côté du film, un second panneau dessine par la méthode conforme le **mot en train d'être produit**, en même temps
qu'il est produit (le mot long est précalculé, ses lettres sont ajoutées au témoin à mesure qu'elles apparaissent sous le film) : avant la première lettre, le
dessin de départ ; une lettre commence à s'animer à l'image où elle apparaît et s'achève à l'image où la suivante apparaît (la dernière : à la fin du film ; des
lettres écrites à la même image s'enchaînent sans durée) ; le titre du panneau ne montre que les lettres déjà produites (`imageTemoin`, `motProduit` dans `etude.js` ;
les dates des lettres sont les paires [image, lettre] portées par l'image 0). À la fin du film les deux méandres se superposent à l'œil (vérifié sur `1 -2 1 -2`). Le film conforme du témoin se calcule dans un second worker, **sans les limites de mots** (`ardoise.sans_limites`, banc seulement)  ; plus de limite de longueur pour le témoin : il est égal au méandre de gauche, donc pas plus long à dessiner (la tresse chargée, 41 lettres écrites, se calcule en 12 s).

**Rétractation dans le désordre (2026-11-25).** Un panneau « Rétractation » sous le lecteur (visible avec ce film) : **ordre des lacets** (*naturel* : l'un après
l'autre par numéro ; *au hasard : lacets entiers* ; **au hasard : un brin, puis un autre, le trou va à la prochaine rencontre de l'axe** (`rencontres`) ; *au hasard : par morceaux arbitraires*), **graine** et « nouveau tirage » ;
`?ordre=morceaux&graine=N` rejoue un tirage. Par morceaux, chaque lacet est coupé en 2 à 5 morceaux de longueurs tirées (la part retirée va de 0 à 1 = arrivée
sur l'axe, jamais au-delà), les morceaux de tous les lacets sont entrelacés au hasard (l'ordre propre à chaque lacet est gardé), et le temps d'un morceau est
proportionnel à la longueur retirée : un lacet peut donc s'arrêter en route, avec son bouchon et son trou, pendant qu'on tire sur un autre
(`filmRetraction(mot, graine, ordreMode)` dans `web/travail.js`). Le message donne la graine, le nombre de tirages et l'ordre de départ. Chaque tirage écrit un **mot
différent** (`1 -2 1 -2` : `2 1 2 2 -1 -1 -2 -2` en naturel, `1 1 2 -1 -2 -2` par morceaux avec la graine 2…) mais les méandres sont **toujours égaux** : 150 tirages
essayés (6 mots, dont la tresse chargée et `4 3 -1 -1 2 -4 1` ; 72 par morceaux, 72 entiers, 6 naturels), 0 écart. Raison : le trou de chaque lacet ne se déplace que
dans son ruban, et les rubans de deux lacets ne se coupent pas ; les trajets des trous sont disjoints, et pour des trajets disjoints la tresse ne dépend pas du planning.
**Option « rencontres » (la voulue depuis le début)** : à chaque tirage on choisit un brin au hasard parmi ceux qui ne sont pas finis, et on amène son trou à la
**prochaine rencontre de ce brin avec l'axe** (un pied du lacet, de la pointe vers le clou) : le bouchon va de pied en pied, il ne s'arrête jamais au milieu d'un demi-plan
(entre deux pieds il est en mouvement, interpolé), et on change de brin quand on veut. Le temps d'un pas est proportionnel à sa longueur. 72 tirages (6 mots), 72 méandres
égaux, 69 mots différents obtenus (la graine 1 de `1 -2 1 -2` écrit le mot d'origine `1 -2 1 -2`).
**Lecture des lettres** : elle se fait sur le mouvement réel des trous, échantillonné en 40 sous-pas par image (`trousAu(t)` : le trou est le milieu des deux extrémités du
bouchon), et non plus sur des cordes entre images ; avec les cordes, 3 tirages par morceaux sur 40 donnaient des mots faux (signes de lettres perdus quand un trou
parcourt vite une spirale serrée).

## Les curseurs : on fait coulisser les trous soi-même (2026-11-25)

Option « curseurs : je fais coulisser les trous moi-même » du sélecteur « film » (ou `?curseurs`). Un curseur par lacet (même couleur) : de 0 (le lacet est
retiré jusqu'à son arrivée sur l'axe : l'état de départ, trous alignés dans l'ordre, mot vide) à son nombre de **rencontres de l'axe** (le lacet entier) ; **pas d'aimant** (essayé puis retiré à la demande de l'utilisateur : il gênait pour
faire glisser un trou depuis le départ, et on ne sait pas où le trou va aller). **Le méandre complet est dessiné en pâle**, aux couleurs des lacets, sous le dessin :
c'est sur lui que les trous évoluent (`etat.fantome`). Le mot s'écrit à mesure sous les curseurs, lu sur le mouvement
réel du trou comme dans le film ; en reculant un curseur, les lettres inverses s'écrivent et **une lettre qui défait la précédente l'efface** (σσ⁻¹, réduction libre
des paires adjacentes seulement). Le méandre témoin dessine à droite, par la méthode conforme, le méandre du mot écrit jusque-là (second worker, sans limites de
mots, 120 ms de délai). Quand tous les curseurs sont au bout, le méandre d'origine est comparé à celui du mot (« les méandres sont égaux »). Boutons « tout au départ » et
« tout au bout ». Le worker garde l'état (`demarreCurseurs` dans `web/travail.js`, messages `curseur`, `curseurs-zero`, `curseurs-plein`) ; la préparation des rubans est
partagée avec le film (`prepareRetraction`). Vérifié en Node : après 60 déplacements aléatoires en avant et en arrière puis « tout au bout », méandres égaux sur
`1 -2 1 -2`, `2 3 1 4 3 2`, `4 3 -1 -1 2 -4 1` et la tresse chargée.

## Le mouvement libre : on déplace les trous où on veut (2026-11-26)

Option « mouvement libre : je déplace les trous où je veux » du sélecteur « film » (ou `?libre`). Première activité pédagogique (`etude_idees_pedagogiques.md`, idée 2) : « mouvement libre »
= **sans contrainte de lacets**. 2 à 6 trous (champ « nombre de trous », 3 par défaut) alignés sur l'axe ; on les attrape à la souris ou au doigt (événements pointeur,
`touch-action: none`) et on les déplace n'importe où dans le plan ; **les trous ne laissent aucune trace** (un premier essai dessinait leur chemin en pâle : retiré à la demande de l'utilisateur) ; **quand on lâche un trou, il retombe (ou remonte) verticalement sur l'axe** en 220 ms, par le même calcul que le déplacement (distance minimale, lettres), **puis tous les trous glissent le long de l'axe vers leurs places équitables** en 300 ms (`repartitionLibre` : même ordre, donc aucune lettre ne s'écrit ni ne s'efface ; un nouveau geste l'interrompt) : on n'a plus à les remettre en place à la main. Quand un trou passe d'un côté à l'autre d'un voisin selon l'axe, une lettre s'écrit : σᵢ si celui
qui va vers la droite passe **au-dessus** (le demi-tour horaire de la page), σᵢ⁻¹ s'il passe **au-dessous** ; une lettre qui défait exactement la précédente l'efface (revenir par le même côté
défait la lettre, revenir par l'autre côté fait un tour complet : σ²). Les déplacements sont découpés en pas de 4 px pour ne manquer aucun échange ; un trou ne peut pas en traverser un autre (distance
minimale de 26). Le **méandre témoin évolue continûment** : un passage est « en cours » tant que le trou n'a pas fini de passer (de dx = +24 à dx = −24 de son voisin, en coordonnées 800) avec une avancée u de 0 à 1
(0,5 quand les deux trous sont l'un au-dessus de l'autre) ; le témoin montre alors l'image u du film conforme de cette lettre (48 images par lettre, calculées à la demande par le second worker avec
le mot validé comme départ, mises en cache), et la lettre s'écrit à u = 1 (le côté du passage est retenu au croisement). Si on revient en arrière avant u = 1, le méandre revient en arrière ; revenir
après u = 1 écrit la lettre inverse (par le même côté elle efface la précédente). Le mot ne s'écrit donc qu'une fois le passage fini. Le méandre du mot validé est un second type de demande (`fixe`).
**Précalcul (2026-11-26, car l'exercice est destiné à la page publique)** : dès qu'un mot est validé (et au départ), on calcule en arrière-plan le méandre du mot et les films de **toutes** les lettres σᵢ et σᵢ⁻¹ des
paires voisines, ceux des paires du trou tenu d'abord (file de priorités) ; quand un passage est avancé (u ≥ 0,25) on précalcule déjà pour le mot qui sera validé. Un groupe de 2 à 4 workers
(`NB_TEMOIN`, `appelTemoin`) travaille en parallèle ; chaque lettre est **24 images** (`PAS_TEMOIN`) calculées sans la vérification des croisements (`ardoise.film_lettres_rapide`, nouveau dans
`ocaml/web/ardoise_web.ml` : le `film_lettres` du film et de la page est inchangé) ; au plus 40 films de lettres en cache (mémoire). Mesures sous Firefox (4 trous) : les 6 films du mot vide sont prêts en 2,6 s,
ceux d'un nouveau mot en 1 à 2 s ; un geste fait moins de 1,5 s après une validation voit encore « calcul du méandre témoin… » (le cas courant, où le passage avance, est couvert par le précalcul du mot prédit).
Pour des mots longs (10 lettres et plus) un film de lettre prend plusieurs secondes : le précalcul de toutes les paires peut alors rester en retard. Code : `lanceLibre`, `deplaceLibre`, `montreLibre`
dans `etude/lacets/etude.js` ; aucun calcul côté worker pour le mouvement. Vérifié par événements synthétiques sous Firefox (trou qui passe au-dessus, retour par le dessus qui efface, passage au-dessous,
puis un second trou : mot `σ₂` et son méandre dessiné). Pas encore essayé à la main ni sur téléphone. Pas encore de « tourner autour de son voisin par des arcs de cercle » (geste d'un générateur) : le trou suit le pointeur. Le worker répond avec un identifiant (`id`) pour les messages `fixe` et `lettre` (`appelTemoin`). Le libellé est « mot écrit par le mouvement des trous » (et non « par les trous »).

## Le film de la triangulation

Le sélecteur « film » choisit entre les lacets conformes (vue 2 de la page), la triangulation (vue 3, `?triangulation`) et le
diagramme de courbes (vue 1, `?diagramme`, points fixes en gris). « détendu »
s'applique aux trois (pour la triangulation et le diagramme, sur toutes les images, avec l'écart de leurs brins) ; les cases qui ne concernent que les
lacets conformes (fantômes, maillage, sans maillage, satellites, projection, arcs libres, régions) sont grisées. Le banc crée son
worker avec `travail.js?v=<heure>` : il joue toujours les scripts du disque, pas ceux du cache du navigateur.

## Le raccord souple (2026-11-29)

Idée de l'utilisateur, case « souple » (ou `?souple`), mode `conforme_souple`. Avant et après le raccord, c'est le film conforme. Pendant le
raccord, plus de triangulation : chacun des deux dessins (état k sur L–A–B–R, état k + 1 sur L–B–A–R) est calculé par la carte conforme sur une
ligne qui se brise à chaque pied de L–A et de B–R (`Conforme.dessin_souple` : ces pieds deviennent des sommets de la ligne ; sans
déplacement, le dessin est celui du film conforme à 0,002 px près). Les pieds de A–B ne bougent pas (un pied qui tourne garde sa place : à
la fraction t de A vers B, il est à la fraction 1 − t de B vers A) et restent des points du segment : c'est autant de sommets en moins, et la
carte se calcule en un temps qui croît comme le cube du nombre de sommets. Chaque pied va vers son partenaire dans l'autre dessin, donné par l'action
de σ sur l'état (`Tresses.agit_origines`, `Tresses.bigones`) : un pied qui subsiste et son image se rejoignent à mi-chemin, un pied qui
s'annule s'approche de son partenaire d'annulation, un pied né part de son père (`ocaml/lib/raccord_souple.ml`). Au milieu du raccord, on
passe d'un dessin à l'autre. **Places réservées** (2026-11-30, demande de l'utilisateur : que les pieds ne restent pas tassés autour de la
verticale et anticipent les nouveaux) : sur chaque segment du bloc, les points de l'état k + 1 non réduit qui paraissent dans l'un des deux
dessins (ceux qui restent, qui vont disparaître ou naître) sont régulièrement répartis, et chaque pied vise sa place ; les pieds de A–B y
glissent le long du segment. **Garde-fous** (2026-11-30, après un défaut vu par l'utilisateur sur `1 -2 1 -2 1 -2 3 -1 2`, image 265 : les trous
sortaient des lacets) : Newton repart de zéro quand son erreur n'est pas un nombre fini (un NaN passait pour une convergence, la carte était
fausse et le film retombait sur le dessin figé du début du raccord) ; une image du raccord qui a des croisements est refaite avec les pieds 30 %
plus près de la ligne, et, si elle se croise encore, on prend l'autre dessin au même instant s'il est propre. Sur ce mot, la ligne monte
jusqu'à 71 sommets : 1 à 3 minutes par lettre chargée. Les pieds ne font que 85 % du chemin (tout à fait, deux pieds se confondraient et la carte ne se calculerait
plus) ; si la carte échoue, on recule de 30 %. `Conforme.cree ?jacobienne` réutilise la jacobienne de Newton d'une image à l'autre.

Vérifié (mots relus, croisements, `Film_conforme.film ~verifie`) : aucune anomalie sur `-1`, `1 -2 1 -2`, `2 3 1 4 3 2`,
`4 3 -1 -1 2 -4 1` ; plus grand déplacement entre deux images : 77 px sur `1 -2 1 -2` (71 px pour le film détendu), 110 px sur
`4 3 -1 -1 2 -4 1` (134 px), 37 px sur `2 3 1 4 3 2` (avec les places réservées ; 84 et 122 px avant). En OCaml natif, avec les trapèzes : 3 à 12 s par mot (8,5 s pour `1 -2 1 -2`, 12 s pour `4 3 -1 -1 2 -4 1` ; deux fois plus
quand les pieds de A–B étaient aussi des sommets). Le film détendu de la page n'est pas plus rapide : 7,9 s pour `1 -2 1 -2`, 23 s pour
`4 3 -1 -1 2 -4 1`, 118 s pour `1 -2 1 -2 1 -2 3 -1 2` en natif (mesures du 2026-11-30, `docs/page_web.md`).

**Gauss–Jacobi (2026-11-30).** La carte de Newton calcule les longueurs des côtés par quadrature de Gauss–Jacobi (`Conforme.cotes_gj`, 8 nœuds
par morceau) au lieu des trapèzes à 120 points, faux jusqu'à 22 % sur les petits côtés : 2,4 s pour `1 -2 1 -2`, 2,2 s pour `2 3 1 4 3 2`,
5,0 s pour `4 3 -1 -1 2 -4 1` ; la tresse chargée `1 -2 1 -2 1 -2 3 -1 2` en 117 s, lettre par lettre 0,2 / 0,3 / 0,5 / 1,3 / 4,9 / 19 / 62 / 18 / 9 s
(605 s et 193 s pour les lettres 6 et 7 avec les trapèzes) ; aucune anomalie ; sauts égaux ou plus petits (71 et 84 px au lieu de 110 et 84 sur
`4 3 -1 -1 2 -4 1`). Les distances entre antécédents se comptent depuis w_k, avec les écarts : comptées sur les positions w (voisines de 1000), les
écarts de 1e-13 s'arrondissaient à 0 et la lettre 7 de la tresse chargée tournait sans fin (corrigé le même jour). Les antécédents justes s'entassent (écarts jusqu'à 1e-9) : seuil de Newton 1e-7 et pas
raccourci tant que l'erreur ne baisse pas (sans cela, Newton oscille ou cale sur `1 -2 1 -2`). Le film conforme hors raccord souple garde les
trapèzes, comme le Python. Essayés et abandonnés avant : la méthode de Davis, des intégrales deux fois moins fines, la mémoire du recul.

**Images clés et interpolation (2026-11-30, abandonné, rien commité).** Le dessin souple toutes les N images seulement ; entre deux clés du même
dessin, chaque point des lacets en ligne droite, plus une correction autour des trous, et l'image refaite si ses mots ou ses croisements sont faux.
Au pas 2, 15 à 20 % de gagné ; au pas 4, plus lent, sauts jusqu'à 276 px et 2 anomalies sur `1 -2 1 -2`. Depuis Gauss–Jacobi, une image souple
coûte quelques centièmes de seconde ; les chères (jusqu'à 0,44 s) sont au changement de dessin, qui doit rester une image clé. Les repères du banc (points et tangentes sur les lignes de
construction) restent ceux des segments droits.

Essai abandonné le même jour : des arcs d'ellipse (demi-ellipses sur la corde, puis ellipses dont le trou contourné est un foyer) avec
tassement des pieds ; justes sur une lettre, faux sur les mots plus chargés (pieds écrasés contre les trous, descentes au clou qui se croisent).

## La détente locale (2026-11-30)

Remarque de l'utilisateur sur `1 -2 1 4 5 4` : pendant `4 5 4`, les croisements se font à droite, il y a la place, et pourtant la détente
faisait bouger la gauche du méandre. Mesuré autour des trous 1 et 2 : 16 à 23 px au milieu de chaque raccord, quand le film brut ne les
bouge pas (0,1 px). Case **« locale »** (`?locale`, mode `conforme_detendu_local`) : la détente n'agit qu'autour des deux trous qui tournent,
à pleine force à moins d'un écart entre eux, éteinte à 2,5 écarts (`Detente.detend ?zone`, `docs/ocaml.md`). La gauche fait alors exactement
comme le film brut ; près des trous qui tournent, le dessin est celui de la détente entière à 1 px près ; 0 anomalie (mots relus,
croisements) sur `1 -2 1 4 5 4`, `1 -2 1 -2`, `2 3 1 4 3 2`, `4 3 -1 -1 2 -4 1`. La détente ne parcourt que les points qui peuvent bouger :
dans Firefox (workers de la page), 5,9 s au lieu de 12,4 s pour `1 -2 1 4 5 4`, 8,7 s au lieu de 12,6 s pour `4 3 -1 -1 2 -4 1` ; rien à
gagner sur `1 -2 1 -2`, où presque tout est près des trous qui tournent. Pas encore dans la page publique.

## Les images clés des suffixes (2026-11-30)

Question de l'utilisateur : `calcule_autofn_de_tresse` lit le mot de droite à gauche, par conjugaisons locales ; ont-elles un sens
géométrique, pour avoir d'autres images clés ? Oui : après les j dernières lettres, on a l'automorphisme du **suffixe** de longueur j, et la
conjugaison locale (wᵢ, wᵢ₊₁) → (wᵢ wᵢ₊₁ wᵢ⁻¹, wᵢ) est un mouvement de Hurwitz : un demi-tour le long de l'arc qui longe le lacet i jusque près
du clou puis le lacet i+1 ; les deux trous au bout de ces lacets échangent leurs places en glissant le long de cet arc, le reste du méandre ne
bouge pas (le film actuel, lui, ajoute les lettres à droite et fait tourner deux trous voisins sur l'axe). Film **« images clés des suffixes »**
(`?suffixes`, `filmSuffixes` dans `web/travail.js`) : l'image k est le méandre conforme des k dernières lettres (précédées de σ_N σ_N⁻¹, qui
s'annule, pour garder le nombre de trous), sans animation entre elles.

**Les suffixes animés** (étape 2, film « suffixes animés : demi-tours le long des lacets », `?demitours`, `ocaml/lib/suffixes.ml`, mode
`suffixes_anime`) : sur la triangulation mobile (maillage grossier du film de la triangulation, lacets rangés le long des arêtes : un trou qui
bouge pousse les lacets, ne les traverse jamais). Pour chaque lettre σᵢ ajoutée à gauche, le trou p qu'entoure le lacet i longe ce lacet jusqu'à
20 px du clou, contourne le clou par l'angle vide entre les lacets i et i + 1 (celui du dessus : celui du dessous ferait tourner les trous
autour du clou), puis longe le lacet i + 1 jusqu'à la place de q ; q fait le chemin inverse, décalé d'un côté. Ensuite seulement, tous les
trous glissent sur l'axe vers les places du nouvel état (mêlé à l'échange, ce glissement décidait du sens à la place du décalage). Le côté
choisit σᵢ ou σᵢ⁻¹ : on essaie les deux et on garde celui dont les mots relus sont ceux de `calcule_autofn_de_tresse`. Un pas où un triangle se
retourne est coupé en deux, jusqu'à 12 fois. Mots justes à chaque lettre sur `1`, `-1`, `1 2`, `-1 -2`, `1 -2 1 -2`, `1 -2 1 4 5 4`,
`2 3 1 4 3 2`, `4 3 -1 -1 2 -4 1` et la tresse chargée ; les lignes brisées ne se croisent jamais ; seul l'arrondi des coudes se chevauche
sur l'image où deux trous se croisent de près (2 croisements sur une image de `-1`). En JavaScript : 1,7 s pour `1 -2 1 4 5 4`, 2,5 s pour
`4 3 -1 -1 2 -4 1`, 7,8 s pour la tresse chargée.

**Le chemin tendu** (même jour, remarque de l'utilisateur : sur `1 -2 1 -2 1 -2 3 -1 2 3 1 1 2 3`, le film semblait « travailler pour rien »
jusqu'à l'image 647). Le méandre se complique pourtant à chaque lettre (longueur des mots 4, 6, 8, 10, 22 … 108, 138) ; c'était le chemin des
trous, tout le long des lacets jusqu'au clou et retour, qui cachait le petit enroulement ajouté. Le chemin est maintenant tendu comme un fil
entre les autres trous et le clou (`Suffixes.tendre` : raccourcis en ligne droite qui passent à une marge des obstacles et n'en font le tour
d'aucun, nombres d'enroulement nuls) : 10 382 px → 356 px pour la dernière lettre de cette tresse. Les enroulements nuls ne suffisant pas
toujours, une lettre dont les mots relus sont faux reprend le chemin entier (4 lettres sur 14 sur cette tresse). Case **« chemin tendu »** (groupe « Suffixes animés », cochée par défaut ;
`?entier` la décoche, mode `suffixes_anime_entier`) pour comparer avec le chemin entier.

**Vitesse constante** (2026-12-01, demande de l'utilisateur : les dernières lettres, aux longs chemins, allaient bien plus vite que les
premières). Chaque lettre a un nombre d'images proportionnel à son chemin (6 px par image pour 800 de large, comme la triangulation), entre 12
et 600 ; chaque image porte sa lettre, son rang et le nombre d'images de la lettre (légende, sauts d'une lettre par Maj + flèche, progression
du calcul par lettres). Le chemin tendu a été revu en route : le critère des enroulements nuls laissait passer des raccourcis qui passaient de
l'autre côté du clou ; il est remplacé par un critère exact (la suite simplifiée des passages au-dessus des obstacles, sur les demi-droites
verticales montantes, est la même pour le raccourci et le morceau qu'il remplace). Et le raccourci doit rester écarté du reste du chemin :
sinon, deux tours autour du même trou se superposaient, et p et q s'y frôlaient plusieurs fois (enroulements en trop). Sur
`1 -2 1 -2 1 -2 3 -1 2 3 1 1 2 3` : 13 lettres sur 14 par le chemin tendu ; la dernière reprenait le chemin entier.

**Pourquoi la dernière lettre échouait** (même jour). Le mouvement des deux trous était propre (q tourne d'exactement ±π autour de p, jamais à
moins de 89 px hors du milieu) et aucun lacet ne changeait de trou pendant la lettre. C'est le chemin tendu qui n'était pas le bon arc : les
lacets i et i + 1 d'un méandre compliqué font des détours autour de p et de q eux-mêmes (passages du chemin entier :
`p,2,1,q,-1,2,1,q,-1,-2,1,-q,-1,-2,1,-q,-1,-2,-p,2,1,q,-1,2,1,q`, du chemin tendu : `2,1`) ; sans p ni q, les deux se simplifient en `2,1`,
mais l'arc du demi-tour garde ces détours. p et q sont maintenant des obstacles du chemin tendu ; seuls les tours autour de p au départ et de
q à l'arrivée sont ignorés (un arc qui s'enroule autour de son bout se déroule en faisant tourner ce bout sur lui-même). Toutes les lettres
passent alors par le chemin tendu (14 sur 14 sur cette tresse, 9 sur 9 sur la tresse chargée), mots justes sur dix mots ; le plafond monte à
1 000 images pour qu'aucun chemin tendu ne soit accéléré (la dernière lettre : 4 515 px, 752 images). 11 s en natif, 21 s en
JavaScript pour ses 14 lettres.

**Détente et demi-tour au ralenti** (2026-12-01, demandes de l'utilisateur). La case « détendu » (groupe « Détente ») s'applique aussi aux
suffixes animés : chaque image du film de la triangulation est détendue à part, sur plusieurs workers (`filmDetenduParImages` de
`web/travail.js`, réglages de l'ancienne triangulation détendue : écart 6 px, 150 itérations) ; aucun trou sauté (mots relus aux images clés
inchangés), croisements presque tous dans l'éventail du clou. Sur `1 -2 1 -2 1 -2 3 -1 2`, les deux trous qui s'échangent se croisaient à 6
à 18 px : ils avancent maintenant l'un vers l'autre jusqu'à un point de rencontre choisi là où les autres trous et le clou sont le plus loin, y
font un demi-tour autour de leur milieu sur un cercle de 22 à 40 px de rayon, joué environ trois fois plus lentement, puis repartent (43 à
80 px entre eux) ; plafond à 2 000 images par lettre. 3 148 images pour cette tresse : 6,2 s de calcul dans Firefox sans détente, 2 min 18 s
avec. Le chemin peut encore longer un autre trou à 0,6 écart entre brins (12 à 30 px dans les méandres serrés).

**Marge élargie et ralenti en option** (2026-12-01, demande de l'utilisateur). Deux cases du groupe « Suffixes animés » : **marge élargie**
(`?marge`, mode `…_marge`) : le chemin tendu passe à 1,2 écart des autres trous (au moins 16 px pour 800 de large) au lieu de 0,6 écart ; sur
`1 -2 1 -2 1 -2 3 -1 2`, la distance minimale entre deux trous passe de 33 à 60 px, de 23 à 36, de 12 à 17 px selon les lettres (mots justes,
chemin tendu partout) ; **ralenti** (cochée ; `?vif` la décoche, mode `…_vif`) : le demi-tour des deux trous joué trois fois plus lentement.
Essai abandonné le même jour : des **rayons réguliers** autour des trous (couper les triangles de l'éventail dont l'angle au trou est grand,
puis tendre les lacets) ; coupés au côté opposé, les rayons longs faisaient onduler les lacets loin des trous ; coupés près du trou (un point
sur la bissectrice), plus aucun croisement, mais des lacets plus anguleux (segments plus courts, donc congés plus petits).

**Croisement et écart des brins au choix** (2026-12-01, demande de l'utilisateur). Deux menus du groupe « Suffixes animés », serré, moyen (le
réglage d'avant) ou large : **croisement** (`?croisement=serre|large`, modes `…_croisserre`, `…_croislarge`) : le rayon du demi-tour des deux
trous qui s'échangent × 0,6 ou × 1,6, borné par la place au point de rencontre ; **brins** (`?brins=serre|large`, `…_brinsserre`,
`…_brinslarge`) : l'écart que la tension garde entre deux brins × 0,7 ou × 1,4 (la détente suit : 4,2, 6 ou 8,4 px). Mots justes et lignes
brisées sans croisement pour chaque réglage. En réglant les deux sur « large », l'utilisateur a vu 38 croisements après la détente sur
`1 -2 1 -2 1 -2 3 -1 2`, et un nœud à l'image 1725 : l'arrondi d'un brin y mordait de quelques dixièmes de pixel sur le capuchon d'un trou
voisin, et la détente, qui suppose un dessin de départ sans croisement, nouait les deux brins. Chaque image des suffixes animés porte donc
aussi sa ligne brisée (`lacets_bruts`), qui ne se croise jamais, et la détente part d'elle : plus aucun croisement (700 images examinées en
natif ; dans le banc, 3 459 images détendues en 2 min 57 s).

**L'écart des brins pour la triangulation** (2026-12-01, demande de l'utilisateur). Le menu « brins » a son groupe, « Brins (triangulation,
suffixes animés) », et vaut aussi pour les films « triangulation » et « triangulation à l'envers » (modes `triangulation_brinsserre`,
`triangulation_envers_brinslarge`… ; `Film.lettre` et `Film.cree ?facteur_ecart`, 1 par défaut : les films de référence ne changent pas).
L'utilisateur, en « large » sur `1 -2 1 -2 1 -2 3 -1 2` : « à l'œil c'est bien parce que le méandre prend plus de place en hauteur », mais 20
croisements après la détente : faute de place sur l'axe, les coudes arrondis de deux brins voisins se chevauchent (10 images en natif, aucune
en ligne brisée) ; comme pour les suffixes animés, le film « triangulation » donne aussi sa ligne brisée (`lacets_bruts`) et la détente part
d'elle : plus aucun croisement (4 min 38 s de calcul détendu).

**Les bissectrices des angles obtus** (2026-12-01, idée de l'utilisateur, après l'échec des rayons réguliers). Case « bissectrices » du groupe
« Brins » (`?bissect`, suffixe `_bissect` du mode ; `ocaml/lib/bissectrices.ml`) : avant le dessin de chaque image des films « triangulation »,
« triangulation à l'envers » et des suffixes animés, chaque triangle de l'éventail d'un trou dont l'angle au trou dépasse 90° est coupé par la
bissectrice de cet angle jusqu'au côté opposé, puis les lacets sont tendus sur les arêtes qui passent à moins de trois écarts d'un trou.
Peu de coupes (1,6 à 3,2 par image), aucun croisement ; sur `1 -2 1 -2 1 -2 3 -1 2`, la dernière image n'a plus de coin pincé autour du trou de
gauche, les brins l'entourent à écart régulier. 11,7 s de calcul dans le banc au lieu de 2,7 s. Avec la détente : elle part de la ligne brisée d'après les coupes (demande de l'utilisateur : à la fin de
`1 -2 1 -2 1 -2 3 -1 2`, les brins rouges et bleus de gauche se resserraient) ; les brins entourent alors le trou à écart régulier. Vérifié
en natif sur trois mots, triangulation et suffixes animés : aucun croisement hors de l'éventail du clou, mots relus inchangés aux images clés.

**Les retournements par traversées** (2026-12-01). Sur la tresse très lourde `1 -2 1 -2 1 -2 3 -1 2 3 1 1 2 3` (suffixes animés, détente,
bissectrices, brins moyens), l'utilisateur voyait à l'image 3314 le lacet vert « casser » en haut à gauche. Vérifié en flottants : ni croisement
ni enroulement changé (nombres d'enroulement de chaque lacet autour de chaque trou) ; au zoom × 60, les brins restent distincts mais à quelques
centièmes de pixel : tout un faisceau longe une longue arête du maillage qu'il traverse en biais, la tension le tasse et la détente ne peut plus
l'écarter. Case « retournements par traversées (très lent) » du groupe « Brins » (`?traversees`, suffixe `_traversees` du mode) pour les
suffixes animés, la triangulation et la triangulation à l'envers : les arêtes sont aussi retournées pour que les brins en traversent moins
(`Maillage.delaunay_par_traversees`, `Film.lettre ?par_traversees`, `Suffixes.film ?par_traversees`). Les faisceaux suivent alors les arêtes :
l'utilisateur a vu le problème réglé. Juste (en natif sur la tresse lourde : aucune ligne brisée à croisement sur 3 820 images, enroulements
identiques en fin de lettre, aucun croisement hors de l'éventail après la détente), mais très lent : 34 s au lieu de 10 s en natif (sans
détente) ; dans le banc sur `1 -2 1 -2`, 33,9 s au lieu de 17,9 s (suffixes animés), 11,5 s au lieu de 7,4 s (triangulation). Le film change
un peu (3 820 images au lieu de 3 649 : le maillage décide du chemin) ; en fin de lettre très chargée, les brins ondulent davantage.

**La tension adaptée** (2026-12-01). D'où venait le goulet : le maillage garde ses 32 triangles du début à la fin d'un film, alors que
les noeuds des brins sur les arêtes passent de 34 à 652 sur la tresse lourde (jusqu'à 59 brins sur une arête). Mesuré sans unité, en écarts
de la tension : une arête est saturée quand elle porte plus de brins que sa longueur × le sinus de l'angle des brins ÷ l'écart ; la tension
rétrécissait alors les écarts entre brins mais gardait aux bouts de l'arête une marge d'un écart (au plus 30 % de l'arête), et les brins
s'entassaient au milieu (0,097 écart au lieu de 0,2 environ sur une arête de 0,9 écart à quatre brins). Case « tension adaptée » du groupe
« Brins » (`?adapte`, suffixe `_adapte` du mode ; `Film.tend`, `Film.lettre` et `Suffixes.film ?adapte`, faux par défaut) : marges et écarts
rétrécissent ensemble, les brins se répartissent sur toute l'arête. Pire écart doublé, plus de goulet à l'image 3314, même vitesse.

**Bilan des mécanismes** (2026-12-01, question de l'utilisateur : « est-ce qu'on n'a pas des mécanismes en trop ? »). En natif, sur les neuf
mots de vérification, suffixes animés et triangulation, quatre combinaisons (tension actuelle ou adaptée, avec ou sans bissectrices ; les
retournements par traversées, trop lents, sont laissés de côté) ; mesures en écarts : écart minimal entre brins voisins sur les arêtes, images
sous 0,5 écart, lignes brisées qui se croisent, et après la détente (une quarantaine d'images par film) distance minimale entre brins hors de
l'éventail du clou.
- La tension adaptée réduit les brins tassés partout (tresse lourde : 1 283 → 448 images sous 0,5 écart en suffixes animés, 32 → 0 en
  triangulation) ; après la détente, l'effet est net pour les suffixes animés (distance minimale 0,001 → 0,79 écart sur
  `1 -2 1 -2 1 -2 3 -1 2`, 0,06 → 0,50 sur la tresse lourde). Aucun coût, aucune ligne brisée qui se croise.
- Les bissectrices n'améliorent pas ces mesures (elles créent de courtes arêtes près des trous), mais à l'œil elles restent utiles : à la fin
  de `1 -2 1 -2 1 -2 3 -1 2` en triangulation, sans elles les brins rouges et bleus sont pincés contre le deuxième trou, même avec la tension
  adaptée ; avec elles ils l'entourent régulièrement. Les deux se complètent (arêtes saturées / coins autour des trous). Leur coût (calcul
  des lignes × 3 à 4) est négligeable devant la détente (tresse lourde en suffixes animés : 15 s contre une vingtaine de minutes en natif).
- La détente reste indispensable (elle arrondit les brins et règle leur écart partout, pas seulement sur les arêtes). À 75 itérations au lieu
  de 150 : distances presque identiques, 1,7 fois plus rapide, mais quelques images de plus avec un croisement ; piste à juger à l'œil.
- **Combinaison conseillée** (indiquée dans le groupe « Brins ») : brins moyens, bissectrices et tension adaptée, avec la détente. Rien n'est
  retiré du banc.
- Restent ouverts, quelle que soit la combinaison : sur `1 -2 1 4 5 4`, 15 à 21 images dont la ligne brisée se croise à plus de 40 px du clou
  (peut-être un éventail plus large avec six trous, non vérifié) ; en triangulation, sur les deux tresses les plus lourdes, deux brins presque
  collés quelque part après la détente ; sur `4 3 -1 -1 2 -4 1`, distance minimale nulle ou presque dans toutes les combinaisons.

**Rayon du croisement, compteur, détente plus rapide** (2026-12-01). Suffixes animés : le rayon du demi-tour des deux trous vise, comme dans
le film de la triangulation, la moitié de leur distance, borné par la place autour et par le chemin, réduit tant que son cercle passe à moins
de deux écarts (au moins 14 px) d'un autre trou, du clou ou d'un bord, jamais sous l'ancien rayon ; une lettre qui échoue est rejouée avec
l'ancien. Le compteur de croisements après la détente écarte l'éventail du clou (40 px au lieu de 12) : les centaines de croisements signalés
sur `1 -2 1 4 5 4` y étaient tous. Détente : la recherche des voisins est refaite quand un point s'est éloigné de 8 pas de sa place à la
dernière recherche, et non plus toutes les 8 itérations : 1,4 à 1,6 fois plus rapide, mêmes garanties, même dessin.

**Bissectrices corrigées et accélérées** (2026-12-01). Image 3812 de la tresse lourde (suffixes animés sans détente, bissectrices, tension
adaptée) : des lacets partaient loin d'un coup pour une seule image. Une coupe dont le pied tombait tout près d'un bout du côté créait une
arête minuscule, et la tension y envoyait les noeuds au loin. Les coupes à moins d'un écart d'un bout de côté sont refusées ; la tension qui
suit ne touche que les arêtes proches d'un trou (`Film.tend ?aretes`), et refuse sur une arête tout déplacement de plus de deux écarts ; les
passes s'arrêtent quand plus rien ne bouge (0,02 px). `Film.tend` lui-même est plus rapide (table des arêtes, comparaison explicite), aux
mêmes résultats.

**Marge du chemin tendu : deux écarts** (2026-12-02, question de l'utilisateur : « pourquoi les trous se passent si près ? »). Sur la tresse
lourde, la lettre 13 fait un chemin de 2 729 px : en longeant à 0,6 écart les trous qu'il contourne, il les frôlait (9 px en brins larges).
Le chemin tendu passe maintenant à deux écarts au moins des autres trous (au moins 20 px pour 800 de large), trois avec la marge élargie
(au moins 30 px). Distance minimale entre deux trous, brins moyens / larges, avant → après : tresse lourde 6 / 9 → 12 / 12 px ;
`1 -2 1 -2 1 -2 3 -1 2` 11 / 14 → 22 / 27 ; `1 -2 1 -2` 24 / 34 → 58 / 70 ; `1 -2 1 4 5 4` 21 / 37 → 41 / 56 ; `2 3 1 4 3 2` 20 / 22 → 46 / 53 ;
`4 3 -1 -1 2 -4 1` 16 / 14 → 25 / 29. Trois ou quatre écarts par défaut font pire par endroits (les chemins se rapprochent ailleurs).
Enroulements inchangés, aucune anomalie. Reste sur la tresse lourde un passage à 12 px à la dernière lettre, d'une autre cause.

## Les styles artistiques (2026-12-02)

Demande de l'utilisateur : des essais « à vocation plus artistique que mathématique », où les chevauchements de brins comptent peu mais où
un lacet ne passe jamais sur un trou ; des couleurs douces, sans couleurs primaires, sur un fond assorti. Deux sont gardés, l'ASCII art et le
pixel art : groupe « Style » du banc (menu `style`, `?style=ascii|pixels`, `?jeu=traits`, `?grain=fin|gros`) ; tout le dessin est dans
`styles.js`, qui part des images que le banc reçoit déjà, sans nouveau calcul. Tag `banc-artistique`.

**Les voies ferrées : le dessin artistique écarté, le calcul gardé.** Troisième essai du même jour, écarté pour l'artistique (« ce sera sans
doute une nouvelle représentation mathématique ») : les faisceaux de la triangulation dessinés en voies, avec ballast, traverses, rails et
gares. Le calcul reste, pour plus tard : jeton `_voies` des films de la triangulation (triangulation, à l'envers, suffixes animés), qui ajoute
à chaque image l'arête du maillage de chaque point (`noeuds`, `ardoise_web.ml`) et la ligne brisée (`lacets_bruts`) ; `voie_ferree.js`
(non chargé par le banc, utilisable sous node) en tire la voie ferrée (*train track*) que porte le méandre. Deux points consécutifs d'un lacet
sont dans un même triangle ; les morceaux qui relient les deux mêmes arêtes forment un faisceau de brins parallèles (des arcs normaux) : une
branche. Sur une arête, les brins liés par un faisceau d'un côté ou de l'autre forment un groupe (union-find), resserré autour de son milieu
(étendue 3,2 √k pour k brins) : là où un faisceau se partage d'un triangle à l'autre, les branches partent de l'intérieur de la voie, comme à
un aiguillage (`faisceaux`). La médiane de chaque branche est un arc de Bézier aux tangentes des brins (Catmull–Rom), ou la corde droite s'il
passe à moins de 4 px d'un trou (`voie`) ; sa demi-largeur ne dépasse jamais 0,45 fois la distance au trou le plus proche (`cotesVoie`) : sur
six mots (dont la tresse lourde), en triangulation et en suffixes animés (17 000 images environ), aucun trou sous une voie. Impasses du même
jour : chaque faisceau aussi large que ses brins sur l'arête (des éventails, pas des voies) ; les branches centrées chacune sur leurs brins
sans resserrement (les aiguillages se décrochaient) ; les brins extrêmes cherchés à chaque bout (ils pouvaient s'échanger : voie tordue en
nœud papillon).

**L'ASCII art** (tous les films à lacets ; au plus 5 brins et 8 lettres ; 4 et 6 au premier essai). Les lacets dessinés sont posés sur une grille de caractères (84
colonnes, 110 en fin, 60 en gros ; police à chasse fixe, case 1,17 fois plus haute que large), après un *écarteur* : autour de chaque trou,
l'application radiale d ↦ R + d (D − R) / D jusqu'à D = 2 R (l'identité au-delà), croissante, égale à R au trou : un homéomorphisme du plan
privé du trou, qui garde l'ordre des brins et ne fait passer aucun brin de l'autre côté ; disques d'influence disjoints (D au plus 0,45 fois
la distance au trou le plus proche). Avec R = 1,5 case (plus que la diagonale √2 d'une case), aucun lacet ne partage la case d'un trou ; pour
que R garde cette valeur même quand deux trous se croisent, la grille est affinée pour tout le film quand il le faut (deux trous toujours à
plus de 3,7 cases ; une remarque le dit). Deux jeux : ASCII strict (`- | / \` selon la direction, `.` et `'` aux tournants, `+` quand deux
lacets se partagent une case ; coins en L retirés, les marches deviennent des diagonales) et traits Unicode (chemins par les côtés des cases,
`─ │ ╭ ╮ ╰ ╯`, croisements `┼ ├ …`, trous en disques). Fond anthracite, grain discret, lacets pêche, menthe, lavande, beurre, rose, ciel,
sauge, ambre. Bouton « copier le texte » : l'image en cours dans le presse-papiers.

**Le pixel art** (tous les films à lacets ; au plus 5 brins et 10 lettres). Même écarteur (R = 3,8 cases) sur une grille de gros pixels
(6 px, 4 en fin, 9 en gros), traits d'un pixel « parfaits » (sans coins en L), ombre d'un pixel en bas à droite dans un ton foncé de la
couleur du lacet ; fond nuit tramé (Bayer 4 × 4) avec des étoiles fixes ; trous en fosse sombre au bord crème (rapetissés quand l'écarteur a
moins de place : leur bord reste à plus de √2 case de tout lacet) ; clou en losange doré. Vérifié sur les mêmes films, grains fin, moyen et
gros : aucun pixel de lacet sous un trou.

**Le pixel art en GIF animé** (2026-12-02, demande de l'utilisateur). Bouton « ⤓ GIF » du groupe « Style » en pixel art : tout le film,
redessiné image par image avec le même dessin, agrandi sans lissage d'un facteur entier (environ 600 px de côté), à la vitesse de lecture
choisie (délai d'au moins 2 centièmes de seconde : 50 ips est la limite des navigateurs), en boucle. Encodeur sans dépendance (`gif.js`) :
palette globale sans perte (une trentaine de couleurs), et chaque image après la première n'enregistre que le rectangle qui a changé, ses
pixels inchangés étant transparents (le fond étoilé ne bouge pas). Sur `1 -2 1 4 -3` en grain fin (241 images) : 600 × 600, 1,5 Mo, 1,6 s
d'encodage en natif ; relu par PIL, identique au pixel près aux images du banc.
Le même bouton exporte l'ASCII art (demande de l'utilisateur, même jour) : chaque image dessinée en caractères sur une toile hors écran de
600 px de large (même grille que dans le banc), puis ramenée à une palette fixe de 89 couleurs (le fond et huit nuances de chaque couleur du
style : le lissage du texte ne crée que ces nuances) ; même mot : 600 × 600, 241 images, 0,8 Mo. Les deux exports vérifiés dans Firefox
(GIF relu par PIL : taille, nombre d'images, délai, boucle).

**La mosaïque romaine** (2026-12-02, demande de l'utilisateur : « la version mosaïque romaine de Pompéi », fond en mosaïque beige neutre,
artisanal, petits carreaux texturés ; `?style=mosaique`, au plus 5 brins et 10 lettres). Chaque lacet est une rangée de tesselles posées
le long du trait, une par tesselle de longueur (opus vermiculatum), bordée de part et d'autre d'une rangée de tesselles du fond qui suit son
contour (l'andamento) ; le fond est une grille de tesselles beiges (opus tessellatum), coupées net au bord de ce contour par une bande de
mortier. Tout est un peu irrégulier, de façon stable d'une image à l'autre (position, angle, taille, coins, sept nuances de chaque teinte) ;
joints de mortier gris-beige, liserés clair et sombre en biseau sur les bords de chaque tesselle, grain de pierre (bruit doux à deux
échelles, en lumière douce) sur le tout. Palette pompéienne de terres : rouge pompéien, ocre jaune, bleu ardoise, vert olive, pourpre, terre
de Sienne, noir, ocre rouge ; trous en rosaces sombres (un cœur et sept pétales), clou en losange de terre cuite à cœur d'ocre. Grain : 7 px
par tesselle (5 en fin, 10 en gros) ; le fond et le grain sont dessinés une fois par taille. Environ 45 ms par image dans Firefox. Même
écarteur que le pixel art (R = 2,2 tesselles) : la rosace (rayon R − 0,75) ne touche jamais une tesselle de lacet (demi-diagonale au plus
0,72) ; les tesselles rapetissent pour tout le film si deux trous passent à moins de 2,9 tesselles l'un de l'autre (une remarque le dit).
Vérifié par le calcul sur cinq mots, trois films et deux grains : aucun contact.

**Les styles en vidéo MP4** (2026-12-02, demande de l'utilisateur : l'export « comme avec les lacets normaux »). Bouton « ⤓ MP4 » du groupe
« Style » (ASCII art, pixel art, mosaïque) : comme l'export de la page publique, AV1 encodé dans le navigateur par WebCodecs et emballé par
`web/mp4.js` (que le banc charge désormais), 1000 × 1000, à la vitesse de lecture, 0,5 s sur la première image et 1,5 s sur la dernière
(images répétées), une image clé toutes les 50, le mot en commentaire. La mosaïque, trop riche en couleurs pour un GIF, n'a que celui-là.
Sur `1 -2 1 4 -3` en mosaïque : 290 images, 11,6 s, 7,1 Mo (vérifié dans Firefox, relu par ffprobe et ffmpeg).

**Le pointillisme** (2026-12-02, idée de l'utilisateur : « la version pointilliste façon Seurat » ; `?style=pointillisme`, au plus 5 brins et
10 lettres, export MP4). Rien que des touches rondes (des disques à bord adouci, préparés une fois par couleur et par taille). Chaque lacet est
une bande de touches le long du trait (deux touches tous les 0,6 unité, unité 2 px), mêlant sa couleur (55 %), une teinte plus claire, une
couleur voisine et quelques touches de la complémentaire (10 %) : le mélange optique de la division des tons. Fond clair, plus bleu et
lavande en haut (un ciel), plus vert et jaune en bas (une herbe), et la bordure peinte en touches que Seurat mettait à ses toiles (fond peint
une fois par taille). Trous en cœurs d'outremer sombre entourés d'un halo clair (l'irradiation que Seurat peignait autour des ombres), clou
en groupe de touches orangées. Même écarteur que les autres styles (R = 7,5 unités) : les touches d'un lacet restent hors du cœur d'un trou ;
tout rapetisse pour le film entier si deux trous passent à moins de 22 px. Vérifié par le calcul sur quatre mots et trois films : aucun
contact. Environ 26 ms par image dans Firefox ; sur `1 -2 1 4 -3`, MP4 de 290 images, 11,6 s, 7,8 Mo.

**Le feutre sur un cahier** (2026-12-02, idée de l'utilisateur ; `?style=feutre`, au plus 5 brins et 10 lettres, export MP4). Une page de
cahier d'écolier à réglure Seyès (grands carreaux de 32 px, lignes fines tous les 8 px, marge rose, papier à peine grenu ; dessinée une fois
par cadrage). Les lacets sont des traits de feutre aux couleurs de trousse (turquoise, framboise, orange, vert pomme, violet, rose, bleu,
marron) : encre un peu transparente posée en multiplication (elle fonce aux croisements et laisse voir la réglure), trois passages décalés
pour la fibre du feutre, un petit tremblé de la main (deux sinus de l'abscisse curviligne, stable d'une image à l'autre), une goutte d'encre
aux deux bouts. Trous en petits ronds au feutre noir, clou en croix. Même écarteur (unité 2 px, R = 4 unités) : le trait, tremblé et gouttes
compris, reste à plus d'un pixel du rond ; traits et ronds s'affinent pour le film entier si deux trous passent à moins de 18 px. Vérifié
par le calcul sur quatre mots et trois films : aucun contact. Environ 21 ms par image dans Firefox.

**La laine sur la table de la couturière** (2026-12-02, idée de l'utilisateur ; `?style=laine`, au plus 5 brins et 10 lettres, export MP4).
La table : des planches de bois clair de 110 px (veinage ondulé, un nœud par planche, rainures, fibre, léger vernis), peinte une fois par
cadrage. Les fils : un brin de 6,5 px dans un halo de duvet, torsadé (spires en biais tous les 3,2 px, sombres avec un liseré clair), des poils
qui dépassent, une ombre portée sur le bois (un fil qui passe sur un autre y jette son ombre) ; couleurs de pelotes (moutarde, rouille, vert
sapin, bleu pétrole, prune, vieux rose, écru, gris). Les trous sont des épingles à tête de verre vues de dessus (reflet, ombre), le clou un
bouton de nacre à quatre trous. Même écarteur (unité 2 px, R = 5,75 unités) : la laine, poils et duvet compris, reste à plus d'un pixel de la
tête d'épingle ; tout s'affine pour le film entier si deux trous passent trop près (facteur (0,391 q − 1,2) / 7,55 pour une distance q).
Vérifié par le calcul sur quatre mots et trois films : aucun contact. Environ 29 ms par image dans Firefox.

**Dénouer autrement, puis renouer ; la mosaïque en vertical** (2026-12-03, demande de l'utilisateur, `../../etude_film_denoue.md`). Menu
« sens » du banc : *dénouer autrement, puis renouer* (`?sens=autrement`). On part du méandre complet de w, un mot v de la même tresse que
w⁻¹, écrit autrement, le défait par d'autres mouvements, puis w le renoue : deux films calculés l'un après l'autre (`calculeAutrement`), celui
de v⁻¹ (la même tresse que w : il part du méandre de w) joué à l'envers, puis celui de w, raccordés à l'identité ; dans les lacets conformes,
la dernière image est la première, le film boucle sans couture. Champ « mot qui dénoue » (`?denoue=…`, vérifié : même action sur F_n que w⁻¹,
par `ardoise.analyse`, la bibliothèque étant aussi chargée par la page) et menu de trois candidats, trouvés par réécriture avec les relations
de tresse (`motsQuiDenouentAutrement` de `web/programme.js` : parcours en largeur, mots de |w| + 2 lettres, pas de simples échanges de lettres
éloignées, un par classe de commutation ; moins de 2 ms par mot). Pour `1 -2 1 4 -3` : en 5 lettres, w⁻¹ n'a que ses réarrangements par
commutation ; en 7, `-1 -2 3 2 3 -1 -4` (choisi par l'utilisateur), `-1 2 3 2 -3 -4 -1`, `-1 3 -1 -2 1 2 -4` (recherche exhaustive), et les
candidats du parcours, `1 3 -1 -4 -1 2 -1`, `-1 3 1 -4 -1 2 -1`, `-4 -3 4 3 -1 2 -1` ; le film : 577 images (337 + 240), 12 lettres jouées.
Format vertical : la fenêtre montre l'aperçu de l'export (le cadre 9:16, bandes grises autour) ; la mosaïque y reçoit, dans la place libre,
en haut le titre en tesselles (champ « titre » du groupe Style, `?titre=…`, « Mosaïque » par défaut ; une police à empattements rastérisée à
une case par pixel, élargie de 25 %, avec une rangée de plus au-dessus et au-dessous : au moins 8 rangées, lisible en grain gros) entre deux
frises de grecques desserrées d'une tesselle autour du texte (l'ensemble remonté de 2 tesselles, le méandre descendu de 4 : il se dégage du titre), en bas les générateurs joués qui défilent (la lettre en cours au milieu, soulignée d'or ; chaque générateur de la couleur du trou qui passe
au-dessus pendant son demi-tour, c'est-à-dire du lacet dont la pointe entoure ce trou : à gauche pour σᵢ, qui tourne dans le sens horaire à l'écran, à
droite pour σᵢ⁻¹ ; la place du trou d'un lacet est la lettre du milieu de l'image de son générateur, `couleursDesGenerateurs` dans `etude.js`) ; grain « très gros » (16 px pour la
mosaïque, 12 pour le pixel art, 44 colonnes pour l'ASCII art).

**Le schéma vertical pour tous les styles, et quatre nouveaux styles** (2026-12-03, demande de l'utilisateur ; le film vertical en H.264 est
accepté par Instagram). En format vertical, chaque style a son titre en haut, dans sa matière, entre deux décors, et ses générateurs qui
défilent en bas, chacun de la couleur du lacet dont le trou passe au-dessus, la lettre en cours mise en évidence : ASCII art (grosses lettres
de █ ou de #, lignes ═◆═ ou =*=, générateurs en caractères soulignés de ▀ ou ^, le tout dans le texte copié), pixel art (lettres de pixels
ombrées, frises en zigzag), Seurat (lettres en touches, guirlandes de points), feutre (écriture au feutre, vagues, la lettre en cours
entourée), laine (lettres en fil de laine, fil ondulé), et les nouveaux styles. Un titre trop long rapetisse pour tenir dans la largeur, puis passe sur deux lignes, coupées à l'espace le plus proche du milieu, s'il
devenait illisible (`lignesQuiTiennent`, `enLignes`). Titres par défaut, modifiables (champ « titre ») : Mosaïque,
ASCII, Pixel, Seurat, Cahier, Couturière, Chambre à bulles (Particules s'il ne tient pas), Allumettes, Perles, Bijouterie.
- **Chambre à bulles** (`?style=bulles`) : traces fines et blanches en pointillés de bulles sur fond sombre, un pointillé par lacet (tiret
  tiret, tiret point, point point…) ; trous en vertex d'où partent deux courtes spirales, clou en point d'impact ; générateurs soulignés du
  pointillé de leur lacet.
- **Allumettes** (`?style=allumettes`) : des allumettes bout à bout, la tête en avant, la couleur du soufre par lacet ; trous en têtes
  brûlées, clou en grattoir ; une flamme au-dessus du générateur en cours.
- **Collier de perles** (`?style=perles`) : une perle de couleur après l'autre sur un fil, une couleur par lacet ; trous en grosses perles
  nacrées, clou en fermoir d'or.
- **Chaînettes en or** (`?style=chainettes`) : des maillons alternés à plat et de chant, un or par lacet (jaune, rose, blanc, rouge, vert…) ;
  trous en pierres serties, clou en mousqueton.
Les quatre posent leurs objets sur les lacets écartés des trous (`traitsEcartes` : le même écarteur, unité 2 f px ; l'étendue d'un objet de
part et d'autre de son axe est réservée, les objets droits sont des cordes raccourcies là où la ligne tourne fort, flèche au plus 0,6 px) :
aucun objet ne touche un trou ; tout s'affine pour le film entier si deux trous se croisent de près.

**La taille des objets, et l'identité des trous** (2026-12-03, demandes de l'utilisateur).
- Le menu « grain » (fin, moyen, gros, très gros) règle aussi la taille des perles, des maillons, des allumettes et l'épaisseur des traces de
  la chambre à bulles, comme la taille des tesselles de la mosaïque : un facteur 0,7 / 1 / 1,45 / 2 sur tout ce qui est dessiné (`GRAIN_OBJETS`,
  `traitsEcartes`), et la même réduction automatique pour tout le film quand deux trous se croisent de près, à partir de la taille choisie. Vérifié
  par le calcul sur trois films, quatre styles et quatre grains : la plus petite marge entre un point de lacet et un trou (étendue de l'objet et
  rayon du trou déduits) reste au moins de 1,8 px, jusqu'au grain « très gros ».
- Les trous changeaient de couleur en bijouterie (et leurs têtes en laine) : leur couleur dépendait de leur rang dans l'image, rangé par PLACE de
  gauche à droite, donc deux trous qui s'échangent se passaient leurs couleurs. `Styles.identifieLesTrous` (appelé à la fin du calcul, sur l'ordre
  du calcul) suit chaque trou d'une image à l'autre par l'affectation de coût minimal entre les positions de deux images voisines, et pose
  `image.ident` (l'identité du trou de chaque rang) ; la couleur d'une pierre ou d'une tête d'épingle, l'angle des pétales d'une rosace, la fente du
  rond au feutre, la phase des spirales et le semis des touches suivent cette identité. Mesuré sur le film de `1 -2 1 4 -3` (couleur au centre
  de la pierre de chaque trou) : l'écart à la moyenne passe de 93–182 à 36–46 (le bruit de la mesure). Vérifié aussi : la permutation finale
  des identités est celle de la tresse (lacets conformes, triangulation et suffixes animés) et aucun trou ne bouge de plus de 14 px d'une image à
  l'autre. Piège : dans les lacets conformes, le tableau des trous d'une image suit les places d'avant l'échange jusqu'à l'image clé suivante :
  sur la dernière image, il n'est pas rangé de gauche à droite.

**Quatre styles de plus : néon, oscilloscope, circuit imprimé, vannerie** (2026-12-03, demande de l'utilisateur ; la liste des idées est dans
`../../etude_idees_de_styles.md`). `?style=neon|oscilloscope|circuit|vannerie` ; titres par défaut Néon, Oscilloscope, Circuit imprimé, Vannerie ;
la taille se règle par le menu « grain » comme pour les autres styles d'objets (même `traitsEcartes`, même réduction pour tout le film quand deux
trous se croisent de près).
- **Néon** : tubes de verre lumineux (trois halos qui s'ajoutent au mur, un tube coloré, un cœur presque blanc, des pinces sombres) sur un mur de
  briques sombres ; une couleur de gaz par lacet ; trous en ampoules, clou en boîtier d'alimentation (une diode rouge) ; titre en contour de tube,
  décors en tubes droits, générateurs en lettres lumineuses.
- **Oscilloscope** : traces de phosphore (halo, trace, cœur pâle) sur un quadrillage, une voie par lacet (vert, ambre, cyan, jaune, magenta…) ;
  **persistance** : les huit images précédentes, une toutes les deux (`precedentesDe`), restent dessinées de plus en plus pâles (en addition de
  lumière, de 0,5 à 0,03) ; le banc les donne à `dessine` (`opts.precedentes`) et l'export aussi ; les traînées sont découpées autour des trous
  courants (aucune trace fantôme sur un trou) ; trous en croix de graticule, clou en point de synchronisation ; titre et générateurs en police à
  chasse fixe, règle graduée, crochets de curseur autour du générateur en cours.
- **Circuit imprimé** : pistes colorées comme des couches de CAO (rouge, bleu, jaune, magenta, vert, orange, cyan, blanc) sur un vernis vert ; trous
  en vias (collerette de cuivre, trou noir), clou en connecteur à cinq broches dorées ; titre en sérigraphie dans un cadre aux coins coupés, rangée
  de pastilles, générateurs dessinés comme des composants à deux plots de la couleur du lacet. **Le fond est une vraie carte** (demande de
  l'utilisateur, « des pistes et des composants en fond ») : des bus de pistes parallèles à 45° qui partent des circuits intégrés, et, sur une grille
  de cases de 120 px, des circuits intégrés (boîtier noir, broches, repère de la broche 1, cadre et nom en sérigraphie), des groupes de résistances
  et de condensateurs, des condensateurs chimiques, des quartz, des connecteurs, des points de test ; tout reste sombre et discret, les plots du
  fond sont carrés et sans trou (les seuls trous brillants sont les vias) ; dessiné une fois par cadrage (`carteDuCircuit`) ; le titre et les
  générateurs sont posés sur une plaque de vernis.
- **Vannerie** (idée de l'utilisateur) : une natte d'osier tressé (brins de paille horizontaux et verticaux, dessus et dessous alternés, fibres,
  ombre aux bouts, le tressage suit le grain) ; les lacets sont des tresses d'osier teinté (brun, noir, brique, olive, blanc pelé, ocre…),
  des lanières en chevrons sur une âme sombre ; **les trous sont des trous dans la vannerie** (une ouverture sombre, seize brins coupés
  effilochés au bord) ; **le clou, un clou en bois** (tête ronde, cernes, fente) ; le titre et les générateurs sont en lanières d'osier clair sur
  un bandeau d'osier sombre, entre des frises de chevrons.
Le cache de `traitsEcartes` (les 16 dernières images) évite de recalculer les huit images de la traînée à chaque image. Vérifié par le calcul sur trois
films et les quatre grains : la plus petite marge entre un lacet et un trou reste d'au moins 1,8 px (la vannerie réduit sa taille pour tout le film,
aux gros grains, quand deux trous se croisent de près).

**Deux styles de plus : vitrail et aquarelle** (2026-12-03, « fais-en deux autres » ; choisis dans la liste de `../../etude_idees_de_styles.md` pour leurs
registres opposés, lumineux et sombre contre clair et translucide). `?style=vitrail|aquarelle` ; titres par défaut Vitrail et Aquarelle ; taille par le
menu « grain » (le vitrail agrandit aussi ses losanges).
- **Vitrail** : une verrière de losanges de verre profond (teinte, dégradé et reflet par losange) cernés de plomb, éclairée par derrière (un
  dégradé chaud en haut, froid en bas) ; les lacets sont des bandes de verre coloré (rubis, cobalt, ambre, émeraude, améthyste, orange, turquoise,
  rose) serties dans le plomb, avec un reflet, un filet sombre et des soudures brillantes ; les trous sont des rosaces (un cercle de plomb, six
  pétales de verre qui tournent avec l'identité du trou, un cœur ambré), le clou un cabochon de verre ambré dans sa sertissure ; titre en verre
  ambré sur un panneau de plomb, décor en rangée de petits losanges de verre, générateurs en verre de la couleur du lacet, un losange sous le
  générateur en cours.
- **Aquarelle** : un papier à grain (bruit fin et fibres, auréoles d'eau à peine visibles, éclaboussures près des bords) ; chaque lacet est un lavis
  translucide en multiplication : une fleur d'eau très pâle, le lavis d'un seul trait, de longues retouches plus étroites et plus pâles qui font
  varier l'intensité, des bords plus sombres où le pigment s'accumule (la polyligne décalée, `decalePoly`) ; les trous sont des gouttes de pigment
  foncé au bord plus dense et au reflet clair, le clou une tache de sépia ; titre et générateurs écrits au lavis (italique, deux passages décalés,
  un trait de pigment), coups de pinceau ondulés pour les décors, un coup de pinceau sous le générateur en cours. Premier essai écarté : le lavis
  par tronçons laissait des traits transverses visibles aux raccords, comme les barreaux d'une échelle.
Vérifié par le calcul sur trois films et les quatre grains : la plus petite marge entre un lacet et un trou reste d'au moins 1,8 px.

**L'afficheur à LED** (2026-12-03, un style facile ; `?style=led`, titre par défaut Afficheur, taille par le menu « grain » : 7 px par LED, 14 au grain
« très gros »). Un panneau d'affichage : une grille de petites LED rondes éteintes sur fond noir (dessinée une fois par cadrage) ; les lacets allument
les LED qu'ils traversent (une couleur par lacet, un halo, un cœur presque blanc), par le même écarteur et les mêmes cases que le pixel art ; les
trous sont des LED éteintes cernées d'un anneau blanc, le clou une LED blanche ; titre, générateurs et décor (une rangée de LED en chenillard) écrits en
points lumineux. Vérifié par le calcul sur trois films et trois tailles : aucune LED allumée ne touche un anneau (marge d'au moins 0,19 cellule) ; un
premier anneau, trop grand, mordait de 0,11 cellule au gros grain avec des trous très proches : il laisse maintenant la place d'une LED entière.

**Le point de croix** (2026-12-03, demande de l'utilisateur ; `?style=pointcroix`, titre par défaut « Point de croix », taille par le menu « grain » :
8 px par case, 16 au grain « très gros »). Une toile aida crème (tissage par blocs de fils, petits trous aux coins des cases, dessinée une fois par
cadrage) ; chaque case traversée par un lacet reçoit un point de croix, deux brins de coton en X (celui du dessous plus sombre, celui du dessus plus
clair avec un reflet, ombres sur la toile), une couleur de fil par lacet ; mêmes cases et même écarteur que le pixel art et l'afficheur à LED ; les
trous sont des œillets de laiton (un anneau, un trou sombre), le clou un bouton de nacre à quatre trous ; titre, générateurs et frise (un zigzag de
points de deux couleurs) sont brodés en points de croix, une rangée de points sous le générateur en cours. Vérifié par le calcul sur trois films et
quatre tailles de case : aucun point de croix ne touche un œillet (marge d'au moins 0,26 case au grain « très gros »). Au gros grain, avec des trous très
proches, l'anneau mordait de 0,02 à 0,48 case : il laisse maintenant la place d'un point entier, et la case rapetisse pour tout le film quand deux
trous se croisent de près (16 px → 11,5 px au pire ; une remarque le dit). Piège : le centre d'une case peut être jusqu'à 0,71 case plus près du trou
que le point que l'écarteur a repoussé ; un premier calcul de la case l'oubliait.
