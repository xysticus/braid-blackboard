# Étude : dénouer, la tresse inverse sur l'automorphisme final, et les boucles

Étude du 2026-12-03 (demande de l'utilisateur), **faite le même jour** pour la page et le banc (Blender laissé de côté) : voir la fin. Le but : un film qui part de la fin, le méandre complet
qui se dénoue, pour accrocher l'attention dans les films « arty » publiés sur les réseaux sociaux ; puis la boucle complète, nouer puis
dénouer ou dénouer puis nouer. Deux questions : faut-il calculer quelque chose, ou suffit-il de monter les images à l'envers ? Et
l'option est-elle réservée au film exporté ?

## Décisions de l'utilisateur (2026-12-03)

- **Les sens** : *nouer*, *dénouer*, *nouer-dénouer*, *dénouer-nouer*.
- **Le défaut** : *dénouer-nouer* pour les tresses « arty » (les styles artistiques du banc) ; la page garde *nouer*.
- **Le format vertical** pour les réseaux sociaux (1080 × 1920), avec un **recadrage et un zoom au mieux**, proposés par l'export : un
  écran de téléphone sur Instagram est petit (§ 10).
- **Blender laissé de côté** pour cette demande (§ 4 reste comme note).
- **Les formats des styles** : Instagram refuse les GIF ; l'ASCII art (strict ou traits Unicode) garde donc l'export MP4 à côté du GIF ;
  le GIF reste le défaut du pixel art.
- **Le titre en *dénouer*** : le mot avec l'exposant négatif, w⁻¹ (par exemple (σ₁σ₂⁻¹)⁻¹, ou le mot inverse écrit lettre à lettre : à
  trancher à l'implémentation, § 9).
- **Le codec des MP4** : une option H.264, **par défaut** (Instagram le recommande) ; l'AV1 reste proposé (§ 11).

## 1. Les mathématiques : le film à l'envers est un vrai film de la tresse inverse

Le film d'un mot w part de l'identité de F_n (les lacets en demi-cercles, image clé 0) et finit sur l'automorphisme φ_w (le méandre
complet). Chaque image est un dessin des lacets, et deux images voisines sont isotopes dans le plan privé des trous : le film est une
isotopie des lacets qui suit le mouvement des trous.

Joué à l'envers :

- le mouvement des trous est retourné : la lettre σ_i (le demi-tour de la paire i, i + 1 dans le sens horaire) rejouée à l'envers est le
  demi-tour antihoraire de la même paire, partant des places échangées, c'est-à-dire σ_i⁻¹ ; le mot est lu de la dernière lettre à la
  première : c'est exactement le mouvement de w⁻¹ ;
- une isotopie retournée est une isotopie : les images restent des dessins justes, sans croisement ni trou sauté (ce sont les mêmes
  images) ;
- le film commence sur φ_w et finit sur l'identité.

Le film monté à l'envers est donc un film de la tresse inverse w⁻¹ agissant sur l'automorphisme final φ_w : ce n'est pas un trucage.
Ce n'est simplement pas celui qu'on obtiendrait en calculant le film de w⁻¹ vers l'avant à partir de φ_w (le mot w·w⁻¹, dont on
garderait la seconde moitié) :

- **lacets conformes** : mêmes images clés (le dessin d'un état est canonique, `dessin_etat`) ; seules les images du raccord
  diffèrent, parce que la détente (un flot de courbure, qui dissipe) n'est pas réversible ;
- **triangulation** : le maillage dépend du chemin (retournements d'arêtes, tension), le retour calculé n'est pas l'aller retourné.

Aucun des deux n'est plus juste que l'autre : mêmes garanties, même automorphisme à chaque image clé. Le calcul vers l'avant coûterait
le double (le mot w·w⁻¹ ; pour les lacets conformes, la détente fait déjà 73 à 88 % du temps) sans rien apporter à l'œil, sauf dans un
cas : la physique simulée de la scène Blender (§ 4).

## 2. Ce qui existe déjà

- **La vue « triangulation » de la page** est déjà un film à l'envers, la méthode « faire et défaire » (`filmEnvers` de `web/travail.js`,
  v1.8) : on calcule w·w⁻¹, on garde le retour (le méandre complet qui se défait lettre par lettre) et on le joue à l'envers. Pour elle,
  « dénouer » consiste à jouer le retour dans l'ordre du calcul : un vrai dénouement calculé vers l'avant, sans calcul de plus.
- **Le banc** retourne déjà plusieurs films (rétractation, cordes sur chevilles), chapitres comptés depuis la fin compris
  (`retour[0].chapitres = chapitres.map((c) => dernier - c).reverse()` dans `web/travail.js`).
- **L'export MP4 de la page** (`exporteFilm` de `web/exports.js`) construit déjà un *programme* : la liste des images du film, chacune
  avec sa durée, les pauses étant des images répétées (0,5 s sur la première, 1,5 s sur la dernière). Le sens de lecture n'est qu'un autre
  programme.
- **La scène Blender** : `tubes_1_-2_1_-2_envers.mp4` (2026-12-03), les images rendues remontées à l'envers ; le vent et les ondes y
  sont aussi à l'envers (le sable remonte le vent, les ondes convergent vers les tubes).

## 3. Les films du projet

| Film | Où il est calculé | Dénouer par montage | Particularité |
|---|---|---|---|
| Lacets conformes détendus (page, banc) | `ardoise_lib.js` | oui | le cas courant |
| Diagramme de courbes détendu (page, banc) | `ardoise_lib.js` | oui | |
| Triangulation (page) | `filmEnvers`, déjà retourné | oui : jouer le retour tel que calculé | « dénouer » est l'ordre naturel du calcul |
| Rubans, arcs (page, banc) | `ardoise_lib.js` | oui | |
| Suffixes animés, images clés des suffixes (banc) | `suffixes.ml` | oui | le mot y est déjà lu de droite à gauche : bien nommer les sens |
| Rétractation, cordes (banc) | `travail.js`, déjà retournés | oui | idem triangulation |
| Escargot, iris (page) | sans mot de tresse | à l'envers, oui ; « dénouer » n'a pas de sens | hors sujet |
| Curseurs, mouvement libre (banc) | interactifs | non | hors sujet |
| Styles artistiques (banc : ASCII, pixel, mosaïque, pointillisme, feutre, laine) | un dessin des images du film | oui | GIF et MP4 suivent le programme |
| Films Python (`imgs/`) | scripts, `gif_en_mp4` | oui | à l'assemblage |
| Tubes de pierre (Blender) | rendu de `scene_tubes.py` | voir § 4 | le vent et les ondes sont simulés |

## 4. La scène Blender : retourner la géométrie, pas les images

Les images rendues retournées retournent aussi la physique. Mieux : retourner le film des lacets *avant* la scène (les images du JSON
de `exporte_film.js`, ou une option `--sens` de `scene_tubes.py`), puis simuler et rendre. Les tubes se dénouent (la même isotopie,
retournée : juste, § 1), et le vent et les ondes, simulés vers l'avant sur ce mouvement, restent dans le bon sens : les ondes partent des
tubes qui bougent. Prix : un nouveau rendu (environ une heure pour `1 -2 1 -2` en HD) ; les rayons des tubes et leur vérification ne
changent pas (mêmes images).

## 5. Ce qui change au montage, au-delà de l'ordre des images

- **Les étiquettes** : à l'envers, les images de la lettre k (σ_i) montrent σ_i⁻¹ ; les lettres se comptent depuis la fin ; le titre
  dit « w⁻¹ » ou « w, dénoué ». Les boutons de chapitre (`Lecteur` de `web/ardoise.js`) portent les lettres de w⁻¹, dans l'ordre du
  film.
- **Les pauses** : la règle actuelle (0,5 s sur la première image, 1,5 s sur la dernière) devient « la pause longue sur le méandre
  complet » : en dénouer, 1,5 s au début, le temps d'accrocher le regard, et 0,5 s à la fin.
- **L'image fixe** (aperçu, vignette) : en dénouer, c'est la première image, le méandre complet, déjà l'image fixe des vues de la page :
  une bonne vignette pour les réseaux.

## 6. Les boucles

- **Par montage** : un palindrome. Nouer puis dénouer : images 0 à n, puis n − 1 à 1 (sans répéter les extrémités) ; dénouer puis
  nouer : n à 0, puis 1 à n − 1. La vidéo, rejouée en boucle par les plateformes, n'a aucune couture : l'image d'après la dernière est la
  première. Durée doublée, aucun calcul ; une pause à chaque extrémité (longue sur le méandre complet, courte sur l'identité).
- **Par calcul** (w·w⁻¹ en entier) : le retour diffère de l'aller (§ 1). Pour les lacets conformes, la dernière image est l'image clé de
  l'identité, canonique : la boucle n'a pas de couture non plus. Pour la triangulation, l'état final du maillage n'est pas celui du
  départ : saut visible au point de boucle. Le montage est donc préférable partout.
- **Blender** : la géométrie en palindrome, simulée vers l'avant (§ 4), sur deux fois plus d'images. Les ondes retombent au calme
  pendant les pauses : couture invisible. Le vent est stationnaire, mais la position des grains saute au point de boucle (statistiquement
  pareille) ; parades : simuler un tour de plus avant le film et garder le second (régime établi), ou un fondu enchaîné d'une demi-seconde
  au point de boucle.

## 7. Réservé à l'export ? Non : une option du lecteur, commune aux exports

Recommandation : un réglage **« sens »** à quatre valeurs (*nouer*, l'actuel, par défaut ; *dénouer* ; *nouer puis dénouer* ; *dénouer
puis nouer*), porté par le lecteur et utilisé tel quel par les exports :

- **ce que montre le lecteur est ce qui sera exporté** : un seul programme (liste des images, durées, étiquettes, chapitres) partagé par
  le lecteur, l'export MP4 de la page (`exporteFilm` en a déjà un) et, dans le banc, les exports GIF et MP4 des styles ; sinon on exporte
  à l'aveugle ;
- **coût nul** : les images sont déjà calculées, seul leur ordre change ; aucun calcul OCaml, aucune garantie mathématique en jeu ;
- **un intérêt propre sur la page** : partir du méandre et voir la tresse inverse le défaire lettre par lettre, c'est aussi une manière de
  lire un automorphisme (on reconnaît les lettres en les défaisant) ;
- **rien ne change pour qui ne touche à rien** : défaut *nouer* ; pour la vue « triangulation », le programme s'applique au film déjà
  retourné (*dénouer* y annule le retournement de `filmEnvers`).

Hors de la page : `gif_en_mp4` (Python) peut prendre l'ordre des images (facultatif) ; Blender prend `--sens` sur la géométrie avant la
simulation (§ 4), avec un nouveau rendu.

## 8. Plan

1. **Le module de programme d'images** (sens, boucles, pauses, étiquettes, chapitres), partagé par la page et le banc.
2. **Page** : un menu « sens » près des exports (défaut *nouer*) ; le lecteur et `exporteFilm` suivent le programme ; l'option de format
   vertical recadré (§ 10) dans l'export MP4. Vérifications : export relu par ffprobe (nombre d'images, ordre : la première image de
   *dénouer* est la dernière de *nouer*) ; boucle sans couture (l'image d'après la dernière est la première) ; étiquettes et chapitres de
   w⁻¹ ; cadre vertical contenant toutes les images du film (aucun lacet ni trou coupé).
3. **Banc** : le même menu (défaut *dénouer-nouer* pour les styles artistiques), le lecteur, les exports GIF (pixel art, par défaut) et MP4
   (tous les styles, dont l'ASCII art pour Instagram), le format vertical recadré.
4. **Python** (facultatif) : l'ordre des images à l'assemblage. Blender : laissé de côté.

## 9. Questions ouvertes

- Réglées le 2026-12-03 : les noms des sens, le défaut des films arty (*dénouer-nouer*), le format vertical (ci-dessous).
- Réglé : le titre en *dénouer* porte l'exposant négatif. Reste la graphie : (w)⁻¹ en bloc, par exemple (σ₁σ₂⁻¹σ₁σ₂⁻¹)⁻¹, qui rappelle le mot
  de départ, ou le mot inverse développé, σ₂σ₁⁻¹σ₂σ₁⁻¹, qui est ce que le film joue lettre à lettre ; proposition : le bloc dans le titre, le
  mot développé sur les boutons de chapitre.
- Réglé : H.264 par défaut pour les MP4, AV1 en option (§ 11).

## 10. Le format vertical recadré et zoomé

Les films sont calculés dans un carré de 800 × 800 (lacets, trous, clou), où le méandre occupe environ 670 × 630 au plus ; un téléphone
affiche du 9:16, petit. L'export proposera « vertical 1080 × 1920, recadré au mieux » :

- **Le cadre** : la boîte englobante de tout ce qui est dessiné (lacets, trous, clou, au trait près), réunie sur **toutes les images du
  film** (le cadre ne bouge pas : une caméra qui suivrait le méandre ferait des à-coups et changerait l'échelle des brins), plus une marge de
  4 %. Le zoom est le plus grand qui fait tenir ce cadre dans la largeur de 1080 (le méandre est plus large que haut) ; on centre.
- **Un dessin net** : la page et le banc redessinent chaque image à l'échelle de l'export (vectoriel : traits, disques) au lieu
  d'agrandir des pixels ; l'épaisseur des traits suit le zoom. Pour le pixel art et l'ASCII art, la grille se pose sur le cadre recadré :
  plus de cases sur le méandre, même règle des trous (l'écarteur garde les lacets hors des cases des trous) ; la mosaïque, le pointillisme,
  le feutre et la laine de même.
- **La place qui reste** (le méandre, plus large que haut, laisse environ 900 px de hauteur libre) : le fond du style, et deux bandeaux
  facultatifs, le mot en haut (σ₁σ₂⁻¹…, la lettre en cours soulignée) et le générique en bas (« Ardoise à tresse — xysticus — CC BY
  4.0 », comme l'escargot et les iris). Une piste à essayer : le diagramme de tresse classique dans la bande du bas, la lettre en cours
  mise en évidence, qui se lit avec le méandre.
- **Le carré** reste proposé (l'export actuel), et l'image fixe aussi, en vertical.

## 11. Le codec des MP4 : H.264 par défaut, AV1 en option

Instagram recommande le H.264 ; l'AV1 (les exports actuels de la page et du banc) y est peut-être refusé ou mal réencodé. Décision :
H.264 par défaut, AV1 proposé. Le H.264 ne s'ouvrait pas dans le VLC de l'utilisateur (paquets de Fedora), d'où l'option AV1.

- **Dans le navigateur** (page, banc) : le même encodeur WebCodecs, avec `codec: 'avc1.640028'` (profil High, niveau 4.0 : jusqu'à
  1920 × 1080 et 1080 × 1920) ou `avc1.42E028` (profil Baseline) si le navigateur ne propose que lui, et `avc: { format: 'avc' }` : la
  description `avcC` (SPS, PPS) arrive avec la première image (`decoderConfig.description`). `web/mp4.js` emballe aujourd'hui l'AV1
  (boîtes `av01` et `av1C`) : il lui faut la variante `avc1` et `avcC` ; le reste du conteneur (pistes, échantillons, images clés, mentions)
  ne change pas.
- **Essai du 2026-12-03** (Firefox 161, Fedora 44 : dépôt `fedora-cisco-openh264` activé, paquets `openh264` et `mozilla-openh264`
  installés) : `isConfigSupported` accepte `avc1.640028` (High), `avc1.4D4028` (Main), `avc1.42E028` et `avc1.42001f` (Baseline) en
  1080 × 1920 et en 1920 × 1080, comme l'AV1 ; un vrai encodage de 10 images en `avc1.640028` 1080 × 1920 rend ses 10 images et une
  description `avcC` de 33 octets. L'encodage H.264 marche donc dans le navigateur de l'utilisateur. (Le VLC de l'utilisateur ne lisait pas
  le H.264 : c'est le décodage de son lecteur, pas l'encodage ; l'option AV1 reste pour regarder les films sur place.)
- **Disponibilité** : Firefox encode le H.264 par la bibliothèque OpenH264 du système (sous Fedora, le dépôt `fedora-cisco-openh264`) ;
  on le demande par `VideoEncoder.isConfigSupported`, comme pour l'AV1 aujourd'hui (`SAIT_FAIRE_DE_L_AV1`), et on grise l'option absente en
  disant pourquoi. Si le H.264 manque, l'AV1 devient le défaut de fait.
- **Débit** : le H.264 demande environ deux fois le débit de l'AV1 pour la même qualité ; `bitrate` réglé en conséquence (environ 8 Mbit/s
  en 1080 × 1920).
- **Vérifications** : le fichier relu par ffprobe (`codec_name=h264`, profil, dimensions, nombre d'images) et décodé par ffmpeg ; un envoi
  sur Instagram par l'utilisateur, en vertical.
- **Hors navigateur** (films Python, Blender : non concernés par cette demande) : ffmpeg avec `libopenh264` (le ffmpeg de Fedora n'a pas
  `libx264`).

## 12. Ce qui est fait (2026-12-03)

- `web/programme.js` : `ordreDesImages`, `lettresJouees`, `titreDuSens` (le mot inverse en bloc, (w)⁻¹), `programmeDuFilm` (pauses : 1,5 s sur le
  méandre complet, 0,5 s sur l'identité, à chaque passage).
- **Page** : menu « Sens des films » sous le mot (défaut *nouer*, `?sens=`, gardé dans le navigateur) ; le lecteur joue l'ordre du sens, les chapitres
  portent les lettres jouées et le titre ; l'export MP4 suit le même programme, en carré ou en **vertical 1080 × 1920 recadré** (titre et mention en
  option), en **H.264 par défaut** ou en AV1. `avcC` refaite à partir de la première image clé (celle de Firefox est fautive).
- **Banc** : menu « sens » (défaut *dénouer-nouer* pour les styles artistiques tant qu'on ne l'a pas choisi, *nouer* sinon ; `?sens=`) ; les images
  sont rangées dans l'ordre du sens à la fin du calcul (`etat.calcul` garde l'ordre du calcul) ; exports GIF et MP4 des styles dans le sens choisi,
  pauses comprises, en carré ou en vertical recadré (`?format=vertical`), MP4 en H.264 par défaut ou en AV1 (`?codec=av1`) ; le méandre témoin de la
  rétractation ne joue qu'en *nouer*. Les bandeaux (titre, mention) ne sont pas mis dans les exports du banc.
- Vérifié dans Firefox 161 (Fedora 44) : page (dénouer-nouer vertical H.264, 241 images ; nouer carré AV1, 146 ; dénouer 1600 × 1600 H.264) et banc
  (pixel art en GIF vertical, 241 images en 555 × 987 ; mosaïque en MP4 vertical H.264, 241 images), relus par ffprobe, décodés sans erreur.
- Reste : l'envoi sur Instagram (par l'utilisateur) ; les films Python (facultatif) ; Blender (laissé de côté).

## 13. Dénouer autrement, puis renouer (2026-12-03, banc)

Demande de l'utilisateur : un aller-retour dont le dénouement passe par d'autres mouvements que le nouement retourné. Un film calculé part
toujours de l'identité ; le sens *dénouer* finit toujours sur l'identité : aucun des deux ne fait « méandre de w → identité → méandre de w ».
Solution : deux films, celui de v⁻¹ joué à l'envers (v⁻¹ est la même tresse que w : il part du méandre de w, et le défait par les mouvements de
v), puis celui de w ; v est un mot de la même tresse que w⁻¹, écrit autrement (|w| + 2 lettres, trouvé par réécriture avec les relations de
tresse : `motsQuiDenouentAutrement`). Dans les lacets conformes, l'image d'un état ne dépend que de l'état : le film boucle sans couture. Fait
dans le banc (sens `autrement`) ; la page pourra suivre (le même module, un bouton près du mot).

