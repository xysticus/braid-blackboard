# Les tubes de pierre dans la flaque (scène Blender)

Essai du 2026-12-02, demande de l'utilisateur : comme les créations de `../poly-ia-test` (bpy importé en Python dans l'environnement conda
`cad-env`, rendu Cycles sur la carte AMD par HIP), une scène Blender rendue en film : « des tubes surréalistes en pierre semi-précieuse dans
une flaque sur le sable ». Le film est celui des lacets de la page (lacets conformes détendus).

## La scène

- **Les tubes** : un par lacet, en malachite (bandes vertes concentriques), lapis-lazuli (bleu profond, veines de calcite, paillettes de pyrite
  dorées) et quartz rose (translucide, laiteux), puis améthyste claire, œil-de-tigre, turquoise, jade, cornaline pour les mots à plus de trois
  brins ; pierres polies (vernis de surface), dessin qui suit le tube (coordonnées UV de la courbe). Ils trempent dans la flaque (axe à 0,35
  rayon au-dessus de l'eau).
- **Le rayon varie le long du tube** : gros (16 px, 16 mm) là où le tube a de la place, mince où les brins se serrent. Il ne dépasse jamais
  46 % de la distance au brin voisin le plus proche (autre lacet, ou morceau éloigné du même lacet) : deux tubes ne se touchent pas ; ni la
  distance à une cheville moins son rayon et 1 px : un tube ne traverse jamais un trou. Lissé le long du tube (ouverture puis moyenne
  glissante) et sur trois images, toujours sous cette borne. Vérifié sur chaque image avant de construire la scène (sur `1 -2 1 -2` : plus
  petit jour entre deux tubes 0,28 px, entre un tube et une cheville 1 px, aucun contact).
- **Les trous** sont des chevilles d'or plantées dans la flaque (6 mm de rayon, tête ronde), qui suivent leur trou ; **le clou** une géode
  d'améthyste ouverte (écorce rugueuse, tapis de cristaux) d'où sortent les tubes : sous la géode, ils s'amincissent et plongent dans les
  cristaux.
- **Le décor** : une grille de sable de 1,8 m (4 mm) creusée d'une cuvette là où passent les tubes au fil du film (à 45 px près, rivage
  ondulé), sable ocre ridé par le vent, plus sombre et plus brillant mouillé ; au-delà, une étendue plate jusqu'à l'horizon ; l'eau, un plan
  au niveau 0 (transmission, indice 1,333, légère houle animée), qui ne fait pas d'ombre (sinon, pour Cycles, elle arrêtait le soleil et le
  fond de la flaque restait noir) ; un ciel à la Dalí (dégradé pêche à l'horizon, bleu profond au zénith) et un soleil bas venant de la
  gauche (18°, ombres longues) ; vue plongeante d'environ 48° (32 mm), choisie avec l'utilisateur (la première caméra, basse, montrait
  l'horizon), profondeur de champ, flou de mouvement.
- **Le vent soulève le sable** (particules de Blender, précalculées et enregistrées dans le .blend) : 200 000 grains de 1 à 2 mm (plus gros que
  nature : invisibles sinon à cette distance), partis du sable sec, portés au ras du sol par un vent turbulent venu de la gauche et des
  remous, qui disparaissent en retouchant le sable (posés, ils faisaient des cailloux). Les grains rebondissent sur une grille allégée,
  invisible (une ligne sur six) : la collision contre la grille complète (160 000 faces) se calcule sur un seul cœur, des dizaines de minutes
  pour quelques images. Pièges rencontrés : un départ des grains avant l'image 1 donnait des positions NaN ; un émetteur caché au rendu
  cache ses particules ; des particules ne heurtent pas leur propre émetteur.
- **Les tubes font des ondes dans l'eau** (`calcule_ondes`, numpy) : l'équation des ondes sur une grille de 3 mm (vitesse 0,25 m/s, dix
  sous-pas par image, viscosité, zone absorbante de 2 cm le long du rivage, faible rappel au calme) ; la source est l'eau déplacée par la
  section des tubes et des chevilles au niveau de l'eau (une cellule occupée monte, une cellule quittée se creuse), de moyenne nulle (sinon
  l'eau s'accumulait à mesure que les tubes s'allongent). Une carte de hauteur par image (PNG 16 bits, `sortie/ondes_<mot>/`, chemins
  relatifs au .blend : garder le dossier avec lui), lue par l'eau en relief, exagéré dix fois (vues de haut, des rides de quelques dixièmes
  de millimètre ne se voient pas). Les ondes passent sous les tubes au lieu d'être arrêtées par eux (invisible : les tubes les couvrent). Le
  moteur de Blender (Dynamic Paint) ne prend pas des courbes comme sources.
- **L'animation est dans le .blend, sans script** : chaque lacet est une courbe à nombre de points fixe (un point tous les 3 px sur sa plus
  grande longueur au fil du film), chaque image du film une clé de forme absolue (positions et rayons), parcourue linéairement (`eval_time`) ;
  les chevilles ont une clé de position par image. Le film tient 0,5 s sur sa première image et 1,5 s sur la dernière.

Échelle : 1 px de l'image de 800 × 800 = 1 mm.

## Fabriquer

```
node etude/blender/exporte_film.js "1 -2 1 -2" etude/blender/sortie/film_1_-2_1_-2.json     # le film des lacets (web/ardoise_lib.js)
conda activate cad-env
python etude/blender/mesure_film.py etude/blender/sortie/film_1_-2_1_-2.json                  # écarts entre brins, distance aux trous
python etude/blender/scene_tubes.py etude/blender/sortie/film_1_-2_1_-2.json etude/blender/sortie                    # la scène seule
python etude/blender/scene_tubes.py <film.json> etude/blender/sortie --image 100 --qualite rapide --format ecran      # une image d'essai
python etude/blender/scene_tubes.py <film.json> etude/blender/sortie --film --qualite medium --format hd             # le film
```

Options : `--sans-vent`, `--sans-ondes`, `--sans-precalcul` (le vent non précalculé, pour des essais de réglage).

Sorties (non suivies par git) dans `etude/blender/sortie/` : `tubes_<mot>.blend`, `ondes_<mot>/0001.png…` (les cartes des ondes, lues par le
.blend), `film_<mot>/0001.png…`, `tubes_<mot>.mp4` (AV1 par SVT-AV1, `-crf 30 -preset 10`, comme les autres films de l'ardoise ; le H.264 du premier film ne s'ouvrait pas dans le VLC de l'utilisateur). Le rendu d'un film interrompu reprend là où il s'était arrêté (les images déjà rendues ne sont pas refaites).

## Mesures

- Choix du mot : la plus petite distance entre deux brins (hors de l'éventail du clou) borne l'épaisseur des tubes ; `1 -2 1 -2` : 3 px,
  `1 -2 1` : 4,9 px, `1 2 1` : 7,6 px, `1 -2` : 8,2 px. D'où le rayon variable : avec un rayon fixe, `1 -2 1 -2` n'aurait que des fils de
  1,5 px.
- Rendu sur la Radeon RX 9060 XT (HIP, débruitage OpenImageDenoise sur le GPU) : 2,5 s par image en 1280 × 720 (32 échantillons), 11 s
  en 1920 × 1080 (96 échantillons), 14 s avec le vent et les ondes ; cartes des ondes en 8 s, vent précalculé en 39 s, scène en quelques
  secondes. Le film (241 images) : environ une heure.
