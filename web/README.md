# Ardoise à tresse : la page web

Une page statique (HTML, CSS, JavaScript, canvas). On y écrit un mot de tresse (ou on en choisit un dans le menu « Tresses » : douze exemples, puis les tresses gardées par la personne) ; tout le haut de la
page est une seule carte, **« Mot courant »** : le champ de saisie, le mot en notation mathématique, les couleurs, l'état du mot (exemple fourni, enregistré dans
ses tresses, pas enregistré), la note de la tresse enregistrée, et les boutons « Tresses ▾ » (la liste, qui s'ouvre en menu, sous deux titres : « Exemples » et « Mes tresses ») et « Enregistrer ». Sous « Les méandres », le texte d'explication est
replié dans « Les coulisses ». La page montre :

1. le mot en notation mathématique, tel qu'il est écrit (MathML) ;
2. le diagramme de tresse classique, de haut en bas, avec à droite, en colonne, le générateur de chaque ligne (σ₁, σ₂⁻¹…) ;
3. l'action de la tresse sur le groupe libre F_n (l'image de chaque x_i) ;
4. les méandres en quatre modes, dans l'ordre lacets conformes, diagramme de courbes, rubans, lacets sur la triangulation mobile : d'abord
   une image fixe, puis le film, calculé en tâche de fond par un Web Worker qui la remplace. Les quatre films se calculent **l'un
   après l'autre** dans cet ordre (chacun occupe déjà tous les cœurs : `lanceCalculs` dans `ardoise.js`) ; les vues qui attendent
   montrent leur image fixe, calculée tout de suite par un petit worker (message `fixe`) ;
5. « Un peu de poésie » : l'escargot et le premier bouquet (films sans mot de tresse, lancés une fois au chargement).

L'en-tête porte un lien vers le projet sur GitHub (`https://github.com/xysticus/braid-blackboard`, classe `lien-projet`) ; le pied de
page en a un aussi (« Code source »), avec les licences (code sous MIT, textes et schémas sous CC BY 4.0).

Le calcul est celui de `ocaml/lib/`, compilé en JavaScript par js_of_ocaml (`ocaml/web/ardoise_web.ml` est le pont) ; un
film est une suite de polylignes redessinées sur le canvas, pas une vidéo. Étude et choix : `../etude_page_web.md`.

## Construire et voir

```
web/construit.sh                  # compile la bibliothèque : web/ardoise_lib.js (suivi par git : à relancer quand l'OCaml change)
cd web && python3 -m http.server  # puis http://localhost:8000/
```

Il faut un serveur : les Web Workers ne se chargent pas depuis `file://`. `construit.sh` demande js_of_ocaml dans le switch
opam de `ocaml/` (`opam install js_of_ocaml js_of_ocaml-compiler`, déclarés dans `ocaml/dune-project`).

## Publication

- **Test en local** : `web/construit.sh`, puis `python3 -m http.server` dans `web/`.
- **Serveur personnel** : `web/deploie.sh` construit `ardoise_lib.js` chez soi puis copie la page par rsync vers la cible donnée par
  la variable `CIBLE` ou par le fichier local `web/deploie.conf` (non suivi par git, voir le script) ; `web/deploie.sh -n` : essai
  à blanc. Avec Caddy, ajouter au bloc du site qui sert la page une règle de cache (fichiers sans empreinte, revérifiés à chaque
  visite) :

  ```
  	# Ardoise à tresse : fichiers sans empreinte, revérifiés à chaque visite (ETag)
  	@ardoise path /ardoise/*.js /ardoise/*.css /ardoise/*.svg
  	header @ardoise Cache-Control "no-cache"
  ```

  puis valider et recharger Caddy (`caddy validate`, `systemctl reload caddy`).
- **`git publie`** : pousse puis déploie sur le serveur personnel, d'une seule commande (`web/publie.sh` : `git push`, puis `deploie.sh`
  si le push a réussi). L'alias est local : `git config alias.publie '!sh web/publie.sh'` à refaire après un clone. Un simple
  `git push` met à jour GitHub Pages (workflow) mais pas le serveur personnel.
- `.github/workflows/pages.yml` : le workflow GitHub Pages, lancé par chaque push sur `master` qui touche `web/` (et à la main :
  onglet Actions). Il copie seulement les fichiers de `web/` (dont `ardoise_lib.js`, suivi par git) : rien n'est compilé chez GitHub
  (la compilation d'OCaml y prenait 19 minutes). Pour que le JS publié soit toujours à jour, le hook `.githooks/pre-push` lance
  `web/construit.sh` avant chaque push et refuse de pousser si `ardoise_lib.js` a changé (à commiter, puis repousser). À activer
  une fois par clone : `git config core.hooksPath .githooks` ; `git push --no-verify` passe outre (à éviter).

Le film de la triangulation utilise le maillage grossier des films d'arcs (`Film.cree ~grossier:true`) : les arêtes partent
en étoile de chaque trou, les brins s'enroulent autour du trou contourné et partent du clou en éventail.
Son lecteur a une case **« construction »** (les lignes de construction) : elle trace ce maillage en gris (`#999`, 2,2 px) sous les lacets. Les
arêtes viennent du calcul (`image.construction` : des segments à plat, `aretes_a_plat` dans `ocaml/web/ardoise_web.ml`) et sont
tracées par `traceSegments` (`web/ardoise.js`) ; elles ne comptent pas dans le zoom arrière. La case garde son état quand le mot
change. Le film des **lacets** (conforme) a la même case : elle trace l'axe et la ligne brisée L–A–B–R, avec les fondus du raccord
(un « ? » à côté de la case, qui s'ouvre au survol, au clavier ou à l'appui, dit ce que sont ces lignes ; pendant le raccord, le dessin n'est plus fait sur cette ligne mais sur une triangulation mobile : les deux lignes de départ et
d'arrivée sont les références entre lesquelles on raccorde ; `image.opacites`, un nombre par segment ; `Conforme.aretes` et `Film_conforme.construction` en OCaml).
Pendant le raccord, le dessin des lacets est aussi **détendu** (`ocaml/lib/detente.ml`, mode de calcul `conforme_detendu`, `MODE_DE_CALCUL` dans
`web/ardoise.js`) : un court flot de courbure contraint arrondit les brins autour des trous qui tournent et efface les zigzags, une
répulsion garde leurs écarts ; l'intensité est nulle aux bords de la fenêtre (images clés inchangées). `web/travail.js` répartit cette
détente sur des workers auxiliaires, un par cœur (8 au plus), et rend les images dans l'ordre. La vue « triangulation » n'est plus détendue depuis
le 2026-11-23 : c'est la méthode « faire et défaire » : le film de la triangulation joué à l'envers (mode `triangulation_envers` : on part du méandre complet et on défait
les lettres une à une), très rapide et presque aussi propre ; l'ancienne version détendue (`triangulation_detendu`) reste dans le banc.
La vue « diagramme de courbes » l'est de même (mode `diagramme_detendu`), ses points fixes comptés comme des trous ; les bouts
des arcs restent sur leur trou. Les rubans ne le sont pas : la page n'en reçoit que les bords, qu'il faudrait reconstruire
après avoir détendu les arcs du centre. Les films du **diagramme de courbes** et des **rubans** ont aussi la case : elle trace les arêtes du maillage
sur lequel les arcs sont posés (au centre des rubans), et elles bougent avec les trous. Le zoom (`etendue`) compte les trous fixes des films d'arcs et ignore leur « clou »
factice hors du cadre, qui les faisait reculer à tort (diagramme et rubans). Étude : `etude_lignes_de_construction.md`.

## Les fichiers

- `index.html`, `ardoise.css`, `favicon.svg` (un croisement du diagramme de tresse) : la page ;
- `ardoise.js` : lecture du mot (`1 -2 3`, `σ1 σ2^-1`, `σ₁σ₂⁻¹`, `s1^3`), MathML, diagramme classique, lecteurs de films ;
- `exports.js` : le menu « ⤓ » de la barre de chaque lecteur : image en cours en PNG (1×, 2× ou 4×, fond transparent en option), SVG (polylignes
  simplifiées à 0,15 px, lignes de construction comprises) et données JSON, et, pour les vues d'un mot, un zip des images clés (une par début de
  lettre, plus la dernière : `cle-0.png`…) et le film MP4, H.264 par défaut ou AV1 (fabriqué image par image par l'encodeur vidéo du navigateur,
  WebCodecs : Firefox ou Chrome ; un codec absent est grisé ; progression et bouton Annuler ; `Échap` annule ; les pauses sont des images répétées), en
  carré ou en vertical 1080 × 1920 recadré (réseaux sociaux) ;
- `programme.js` : le sens des films (nouer, dénouer, nouer-dénouer, dénouer-nouer) : l'ordre des images, les lettres jouées, le titre, les pauses
  d'un export ; partagé avec le banc d'essai (`../etude_film_denoue.md`) ;
- `mp4.js` : l'emballeur MP4 du film (un flux AV1 ou H.264 ; la boîte `av1C` fabriquée à partir du nom du codec et de l'en-tête de séquence, la boîte
  `avcC` refaite à partir du SPS et du PPS de la première image clé ; mentions de droits) ; l'escargot et les iris n'ont que le PNG et le JSON, et leurs fichiers
  portent la licence CC BY 4.0 et le nom de l'auteur (`LICENCES.md`). Tout se fait dans le navigateur ;
- `travail.js` : le Web Worker (image fixe, puis images du film envoyées une à une) ;
- `ardoise_lib.js` : produit par `construit.sh`, suivi par git (quelque 167 Ko) ;
- `schemas/*.svg` : les schémas des infobulles (un « ? » près de chaque titre, au survol ou au clavier), copies de `imgs/schemas/` ; `?aide=triangulation` ouvre une bulle sans survol (captures).

Les méandres qui sortent du cadre (une tresse chargée, à la triangulation) sont recadrés : zoom arrière seulement, une même
vue pour tout le film (`vueDe` dans `ardoise.js`), calculée sur toutes ses images dès que le film est fini.

`index.html?fin` : pas de lecture automatique, les films s'arrêtent sur leur dernière image (pour les captures d'écran) ;
`?construction` : la case « construction » est cochée au départ.

Limites affichées sous le champ (« Limites de la page », repliées sous la carte « Mot courant » ; un avertissement apparaît, sous le mot, seulement quand le mot dépasse les limites des vues « lacets » et « triangulation ») ; un mot qui dépasse la page
(8 brins, 40 lettres) donne une erreur et grise les résultats, qui restent ceux du dernier mot valide ; un mot qui dépasse les vues « lacets » et
« triangulation » (6 brins, 14 lettres) y affiche un message au lieu de lancer le calcul. Infobulles : au toucher, un appui sur « ? »
les ouvre, un appui ailleurs, Échap ou un défilement les ferment (le survol n'y existe pas).

Adaptation aux petits écrans (`ardoise.css`, deux seuils : 1000 px, une seule colonne ; 640 px, marges réduites, exemples sur deux colonnes,
commandes de lecture plus grandes, infobulle en feuille collée en bas de l'écran) ; testée à 390 px de large.

## Le lecteur, les chapitres et les exports

**Le sens des films** (menu « Sens des films » sous le mot, `?sens=…`, le dernier choix est gardé dans le navigateur) : *nouer* (le film tel qu'il est
calculé, par défaut), *dénouer* (le même film à l'envers : la tresse inverse w⁻¹ agissant sur le méandre complet, un vrai film de w⁻¹), *nouer-dénouer*
et *dénouer-nouer* (des allers-retours, qui se rejouent en boucle sans couture). Rien n'est recalculé : seul l'ordre des images change, pour les quatre
vues d'un mot (pas pour l'escargot et les iris), dans le lecteur comme dans le film exporté. Les chapitres suivent : en dénouer, les boutons portent les
lettres de w⁻¹ (σ₂σ₁⁻¹ pour σ₁σ₂⁻¹), précédés du titre (σ₁σ₂⁻¹)⁻¹. Raisons et détail : `../etude_film_denoue.md`.

Chaque film (lacets, diagramme, rubans, triangulation, escargot, iris) a la même barre sous le cadre :

- `|◀` et `▶|` avancent d'une image (l'appui prolongé répète ; ← / → au clavier quand le cadre a le focus) ; ⏸ / ▶ lance ou arrête ; la glissière ; la case
  « construction » (lignes de construction, quand la vue en a) ; « image k / n » ;
- **les chapitres** (les quatre vues d'un mot) : une rangée de boutons, un par lettre (σ₁, σ₂⁻¹…). Un clic met en pause et amène à l'**image de départ de
  la lettre** ; la lettre en cours est en surbrillance ; des repères sur la glissière marquent les débuts de chapitre ; Maj + ← / → saute de lettre en
  lettre. OCaml donne les débuts (champ `chapitres` de l'image 0 : `avec_chapitres` dans `ocaml/web/ardoise_web.ml`) ;
- **⤓ exporter** l'image en cours : *Image PNG* (1×, 2× ou 4× la taille du cadre, fond transparent en option), *Image SVG* (les quatre vues d'un mot),
  *Données JSON* (les polylignes), *Images clés (zip)* (une image par début de lettre, plus la dernière ; les vues d'un mot) et *Film MP4* :
  format carré (800 × 800 ou 1600 × 1600) ou **vertical 1080 × 1920, recadré** (pour les réseaux sociaux : le cadre est l'étendue du méandre sur tout
  le film, zoomé au mieux dans la largeur ; « titre et mention » ajoute le mot en haut, avec l'exposant négatif en dénouer, et « Créé avec Ardoise à
  tresse » en bas), codec **H.264** (par défaut : Instagram, la plupart des lecteurs) ou **AV1** (plus léger), dans le sens choisi (pause longue sur le
  méandre complet, courte sur l'identité). Tout est fabriqué par le navigateur ; un codec que le navigateur ne sait pas faire est grisé (le H.264 de
  Firefox sous Fedora : le paquet `mozilla-openh264`). Sous Windows, certains lecteurs ne lisent pas l'AV1 sans l'« extension vidéo AV1 » : VLC et
  les navigateurs, si ; sous Fedora, le VLC des dépôts officiels ne lit pas forcément le H.264.

Les exports de l'escargot et des iris portent la licence CC BY 4.0 et le nom de l'auteur (`../LICENCES.md`). Les fichiers : `exports.js`, `mp4.js` (ci-dessous).
Décisions et raisons : `../etude_exploitation_des_images.md` ; détail technique : `../docs/page_web.md`.

## Tresses mémorisées et personnalisées

Les 12 exemples sont suivis des tresses de la personne (étude : `etude_tresses_personnalisees.md`), gardées dans le navigateur
(`localStorage`, clé `ardoise.tresses`, version 1 ; tout accès est protégé par un `try/catch`, la page marche sans). **Rien n'est enregistré
sans un clic sur « Enregistrer »** (carte « Mot courant ») : taper un mot ou appuyer sur Entrée ne fait que le montrer. Le bouton est grisé quand le mot est
déjà enregistré. Un exemple fourni enregistré apporte sa légende comme note. Un clic sur une carte du menu « Tresses » ne fait que la sélectionner ; ⧉ duplique
n'importe quelle carte ; ✕ efface une carte personnelle après confirmation en ligne. La **note** libre (100 signes) d'une tresse enregistrée se lit sous son
nom dans la liste et se modifie dans la carte « Mot courant » (Entrée valide, Échap annule). Les pastilles de cette carte (une par brin, plus un carré pour le fond)
changent les couleurs de la tresse **enregistrée** seulement, sans jamais en créer une ; sur un exemple ou un mot non enregistré, elles sont grisées
(« Enregistrer pour la colorer »).
Un avertissement ⚠ signale un brin trop proche du fond. 30 entrées au plus. « Exporter mes tresses » / « Importer… » : un fichier JSON
(version 1), entièrement validé avant d'être pris (sinon refusé avec la raison), identifiants régénérés, doublons exacts sautés, jamais
de HTML. Les couleurs ne demandent aucun recalcul : les films sont déjà des polylignes, que `dessineImage` redessine.

## Limites

8 brins et 40 lettres au plus pour la page ; les films des lacets (conforme : de 0,4 à 2 s par lettre ; triangulation :
rapide, mais jusqu'à 1 300 images et 30 Mo en mémoire) sont limités à 6 brins et 14 lettres. Le film de la triangulation
essaie 2, 4 puis 8 sous-pas par image (un triangle plat peut se retourner à 2) et, si tout échoue, le dit dans le panneau :
moins d'un mot aléatoire sur cent dans les limites ne passe pas (0 sur 900 dans un essai, 2 sur 300 dans un autre), aucun des
12 exemples. Ces limites sont dans `ardoise.js` et `ocaml/web/ardoise_web.ml`.

Sous JavaScript la pile est petite : pas de récursion non terminale sur des listes de la taille d'une polyligne
(`List.concat` dans `lit_mot` l'a fait déborder ; remplacé par `List.concat_map`).
