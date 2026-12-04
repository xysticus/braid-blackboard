# Noël, version 2 : idées (rien d'implémenté)

Idées de l'utilisateur pour la suite de la scène de Noël (`etude/blender/scene_noel.py`, décrite dans `etude/bijoux3d/README.md`),
notées le 2026-12-04 pendant le rendu de la première version (commit `e630e0f`). À préparer dans un autre dossier de sortie, pour ne pas
écraser le film de la première version.

- Une caméra plus basse.
- Des éléments qui tournent sur eux-mêmes : le père Noël, le lutin, les boules des trous.
- L'étoile est réfléchissante et tourne.
- Un miroir au-dessus de la scène la reflète : la scène se reflète donc sur l'étoile.
- Une lumière braquée sur l'étoile pivote en arc de cercle au-dessus de la scène.
- De la neige sur les coins du plateau.
- Une guirlande de LED qui clignote, pour apporter de la vie, posée sur le pourtour du plateau (pas sur un lacet).

Points de la première version restés ouverts (constat, pas demandes) : la guirlande argentée ressemble à un ruban blanc ; les personnages sont
espacés ; le départ du collier de boules reste visible à côté de l'étoile ; le film entier n'avait pas encore été vérifié image par image.

Décidé : le pourtour de la guirlande de LED est celui du plateau de la scène enregistrée (9 × 7,65, le plateau du banc), dans le cadre ; les
aiguilles de sapin continuent au-delà. Le bord du plan élargi (15 × 17) est hors cadre en vertical.

## État au 2026-12-04 (fin de séance)

Fait dans `etude/blender/scene_noel.py` et `noel_modeles.py` (caméra à 22°, scène `scene_cam22.json` dans `etude/bijoux3d/sortie_v2/`, ignoré par git) :
caméra basse, étoile rouge chromée qui tourne, miroir invisible au-dessus, projecteur en arc, père Noël / lutin / boules des trous qui tournent,
neige dans les coins, guirlande de LED qui clignote sur le pourtour du plateau (`guirlande_de_led`, `ampoule`, `materiau_led`).

En cours, la neige : la première version formait de grandes plages blanches plates aux bords coupés net ; réduite à des congères (rayon 2,6,
bord qui s'estompe), mais avec la caméra basse les coins du plateau sont à peine dans le cadre vertical : il n'en reste que deux petites
taches à mi-hauteur, les coins du bas sont vides. À décider : faire déborder la neige du plateau, ou garder les coins fidèles et accepter
qu'elle se voie peu. À vérifier aussi : le clignotement des LED sur plusieurs images (40, 120, 300), la rotation du père Noël et du lutin
(pas vérifiée visuellement), le reflet de la scène sur l'étoile (faible : un métal rouge ne reflète que le canal rouge).

Film v1 (`noel_insta_1080x1920.mp4`, 528 images, rendu en 3548 s) : très bien, mais **il y a des saccades** (cause à chercher : images
rapides en interpolation, pas d'images intermédiaires aux changements de rythme, ou sauts du collier de boules ; l'écart 528 images au lieu
des 624 attendues est à expliquer).
