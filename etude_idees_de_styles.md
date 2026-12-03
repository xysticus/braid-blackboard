# Idées de styles artistiques pour les films

Liste tenue le 2026-12-03 (demande de l'utilisateur : « consigne tes idées »). Les styles sont dans `etude/lacets/styles.js` (banc d'essai :
`etude/lacets/README.md`). Un style complet a : un dessin des lacets (une matière, une manière de les distinguer), un traitement des trous
(jamais un lacet dessus : `traitsEcartes`, l'écarteur radial) et du clou, un titre dans la matière du style entre deux décors, des
générateurs qui défilent en bas (couleur du lacet dont le trou passe au-dessus), une taille réglable (menu « grain »), et le sens des films
(`web/programme.js`). Les exports vont vers Instagram : MP4 en H.264, vertical 1080 × 1920 recadré.

## Déjà faits

| Style | Matière | Les lacets se distinguent par | Date |
|---|---|---|---|
| ASCII art (strict ou traits Unicode) | caractères | la couleur | 2026-12-02 |
| Pixel art | gros pixels, ombres | la couleur | 2026-12-02 |
| Mosaïque romaine (Pompéi) | tesselles, frises de grecques | la teinte | 2026-12-02 |
| Pointillisme (Seurat) | touches rondes | la couleur | 2026-12-02 |
| Feutre sur un cahier | traits de feutre, réglure Seyès | la couleur | 2026-12-02 |
| Laine sur la table de la couturière | fils torsadés | la couleur | 2026-12-02 |
| Chambre à bulles | pointillés blancs sur fond sombre | **le pointillé** (tiret tiret, tiret point…) | 2026-12-03 |
| Allumettes | allumettes bout à bout | la couleur du soufre | 2026-12-03 |
| Collier de perles | perles | la couleur | 2026-12-03 |
| Chaînettes en or | maillons | la teinte de l'or | 2026-12-03 |
| Néon, oscilloscope, circuit imprimé, vannerie, vitrail, aquarelle | voir ci-dessous | | 2026-12-03 |

Les voies ferrées (train tracks) ont été écartées comme style : leur calcul est gardé pour une représentation mathématique (`etude/lacets/voie_ferree.js`).

## Faits le 2026-12-03 (suite)

- **Néon** : tubes de verre lumineux sur un mur de briques sombres, halo qui bave sur le mur ; une couleur de gaz par lacet ; trous en ampoules,
  clou en boîtier d'alimentation ; titre en enseigne, contour néon.
- **Oscilloscope** : traces de phosphore sur un écran quadrillé, avec la **persistance** : les images précédentes restent, atténuées, en traînée
  (le seul style qui montre le mouvement du film) ; une couleur de voie par lacet (vert, ambre, cyan…) ; trous en croix de graticule, clou en point
  de synchro ; titre et générateurs en police à chasse fixe.
- **Circuit imprimé** : pistes colorées comme les couches d'un logiciel de CAO (rouge, bleu, jaune, magenta…) sur une vraie carte : en fond, des
  bus de pistes à 45° et des composants (circuits intégrés, résistances, condensateurs, quartz, connecteurs, sérigraphie), sombres et discrets ; les trous sont
  des **vias** percés (collerette de cuivre, trou noir), le clou un connecteur à broches dorées ; titre et générateurs en sérigraphie, chaque
  générateur dessiné comme un composant à deux plots de la couleur de son lacet.
- **Vannerie** (idée de l'utilisateur) : une natte d'osier tressé ; les lacets sont des tresses d'osier teinté (naturel, brun, noir, brique,
  olive, paille…) ; **les trous sont des trous dans la vannerie** (une ouverture sombre au bord d'osier effiloché), **le clou un clou en bois**
  (une cheville à tête ronde, ses cernes) ; titre en lanières d'osier, frise de tressage.

- **Vitrail** : une verrière de losanges de verre profond cernés de plomb, éclairée par derrière ; les lacets sont des bandes de verre coloré serties
  dans le plomb (reflet, soudures) ; trous en rosaces de verre, clou en cabochon ; titre en verre ambré sur un panneau de plomb.
- **Aquarelle** : papier à grain, lavis translucides en multiplication (fleur d'eau, intensité qui varie, bords plus sombres où le pigment
  s'accumule) ; trous en gouttes de pigment, clou en tache de sépia ; titre et générateurs écrits au lavis.

- **Afficheur à LED** : une grille de LED rondes éteintes ; les lacets allument les LED qu'ils traversent (une couleur par lacet) ; trous en LED éteintes
  cernées d'un anneau blanc, clou en LED blanche ; titre et générateurs en points lumineux.

- **Point de croix** : une toile aida crème ; chaque case traversée par un lacet reçoit un point de croix (une couleur de fil par lacet) ; trous en œillets
  de laiton, clou en bouton de nacre ; titre, générateurs et frise brodés en points de croix.

## Idées pas encore faites

| Style | Le rendu | Les lacets se distinguent par | Trous et clou | Difficulté |
|---|---|---|---|---|
| **Light painting** | traces de lumière en pose longue, qui s'additionnent là où elles se croisent | la couleur de la lumière | trous en points d'accroche, clou en lampe | facile |
| **Papier découpé** | bandes de papier superposées avec ombres portées, en couches | la couleur du papier | trous en œillets, clou en bouton-pression | moyenne |
| **Gravure à l'eau-forte** | traits hachurés à la plume, encre sépia sur papier crème | la hachure (comme les pointillés de la chambre à bulles) | trous en taches d'encre, clou en cartouche | moyenne |
| **Tricot** | des mailles en V, rang après rang | la couleur de la laine | trous en boutonnières, clou en bouton | moyenne |
| **Constellations** | étoiles reliées par des lignes fines sur un ciel de nuit | la forme de l'étoile et le trait | trous en étoiles brillantes, clou en pôle | facile |
| **Plan de métro** | lignes de couleur à épaisseur constante, stations en ronds blancs | la couleur de la ligne | trous en stations, clou en terminus | difficile (les lignes de métro sont à 45° : il faudrait redessiner les lacets sans casser leur topologie) |

## Contraintes communes (pour ne rien casser)

- Un objet dessiné occupe une étendue E de part et d'autre de son axe : `traitsEcartes(image, rect, opts, E, rmin, rmax)` la réserve et rend les
  lacets écartés des trous ; la taille effective est `f` (grain × réduction quand deux trous se croisent de près).
- La couleur ou la forme propre à un trou doit suivre son **identité** (`image.ident`, `identiteDuTrou`), pas son rang (le rang suit la place).
- Titres : `lignesQuiTiennent` rapetisse puis coupe en deux lignes un titre trop long ; titre par défaut dans `TITRES_PAR_DEFAUT` (`etude.js`).
- Les bandeaux (titre, décors, générateurs) sont dans `HABILLAGES` (styles dessinés) ou dans la grille (ASCII, pixel art, mosaïque).
