# Banc 3D des bijoux (local, jamais déployé)

Les styles « collier de perles » et « chaînettes en or » du banc des lacets, en 3D : le film des lacets posé sur un **plateau de velours incliné**
(comme un présentoir de bijoutier), **le clou (le fermoir) en haut**, les brins qui retombent ; dans le banc WebGL, les trous des chaînettes sont des épingles à
tête (pierre sertie) plantées dans le velours (plus de perle blanche pour le collier) ; le rendu Blender ne figure pas les trous du tout. Les lacets restent plans (rien ne se déforme) : la 3D sert au rendu, pas aux mathématiques.
Étape 1 (faite) : ce banc, avec des curseurs de caméra et de lumière, et l'enregistrement de la scène. Étape 2 (faite, 2026-12-03) :
`etude/blender/scene_bijoux.py` lit la scène (même chaîne que `scene_tubes.py` : Cycles, carte Intel Arc par oneAPI, sinon Radeon par HIP, sinon le
processeur ; perles et maillons en instances le long des lacets par un nœud de géométrie, velours à « sheen »).

## Lancer

Depuis la racine du dépôt : `python3 etude/bijoux3d/serveur.py` (port 8010 ; sert le dépôt et reçoit la scène), puis
`http://localhost:8010/etude/bijoux3d/index.html`. Réglages de départ dans l'URL : `?mot=1 -2 1&bijou=chainettes&image=60&azimut=20…`.

## Fichiers

- `vue.js` : le moteur WebGL 2 (sans dépendance) : velours à grain, perles nacrées, or, ombres de contact, instances.
- `page.js` : le film (`web/travail.js`, mode `conforme_detendu`), la mise en 3D, les curseurs, l'enregistrement.
  Les objets suivent les lacets écartés des trous (`Styles._interne.traitsEcartes` de `etude/lacets/styles.js` : aucun objet sur un trou).
  Repère de l'image → plateau : rotation d'un demi-tour du plan (le clou, en bas dans le film, passe en haut), 100 px du film = 1 unité.
- `serveur.py` : serveur local ; `POST /enregistre` écrit `sortie/scene.json` (et `scene_<bijou>_<mot>.json`), ignoré par git.
- `?capture` : la page recopie la toile dans une image (Firefox sans écran ne capture pas le WebGL directement).

## La scène enregistrée (`sortie/scene.json`)

`mot`, `style` (perles ou chainettes), `echelle`, `plateau` (inclinaison, largeur, hauteur, couleur du velours, base U V N), `camera` (azimut,
élévation, distance, focale, en degrés), `lumiere`, `couleurs`, et `images` (une sur deux) : pour chacune les lacets écartés des trous
(polylignes `[u, v]` sur le plateau, `idx` = couleur), les trous (`id`, `u`, `v`, `r`) et le clou, et la taille `f` des objets.

## Le rendu Blender

**Sous WSL, avec un Blender pour Windows** (la carte graphique n'est pas visible depuis WSL : le Blender Linux ou `bpy` en `pip` calculent sur le processeur,
2,5 fois plus lentement ; `scipy` doit être présent dans le Python du Blender). Depuis la racine du dépôt :
```
B=/mnt/c/<…>/blender-5.3.0-windows-x64/blender.exe; R=$(wslpath -w "$PWD")   # chemins Windows (UNC) pour Blender
"$B" -b -P "$R\\etude\\blender\\scene_bijoux.py" -- "$R\\etude\\bijoux3d\\sortie\\scene.json" "$R\\etude\\bijoux3d\\sortie\\" --image 40 --qualite medium --format ecran
```
(les arguments du script suivent `--` ; `--film` pour toutes les images puis le MP4 AV1 ; `--qualite rapide|medium|lourd`, `--format hd|ecran|carre|vertical`).
Le format `vertical` (1080 × 1920, pour Instagram) prend le champ de la vue du banc, resserré à 84 %, comme champ horizontal : les lacets remplissent la
largeur, le plateau déborde sur les côtés, des bandes noires restent en haut et en bas (le plateau est plus court que l'image). Pour un film en H.264 :
`ffmpeg -framerate 24 -i film_…/%04d.png -vf format=yuv420p -c:v libx264 -profile:v high -preset slow -crf 18 -movflags +faststart -an film_….mp4`.
Sorties : `bijoux_<bijou>_<mot>.blend`, PNG, `film_…/`, MP4. Caméra, lumière, inclinaison et velours sont ceux du banc : on règle dans le navigateur,
on enregistre, on rend. Mesures (Intel Arc Pro 140T, 1280 × 720, medium) : une image en 4 s (16 s la première fois : compilation des noyaux) ; le film
complet (624 images : le film dénouer-nouer de la scène, dont une image sur deux est enregistrée (289), plus des images de pause au début et à la fin) en 30 min. Si `ffmpeg` n'est pas dans le PATH de Windows, le script laisse les PNG :
`ffmpeg -framerate 24 -i film_…/%04d.png -pix_fmt yuv420p -c:v libsvtav1 -crf 30 -preset 10 film_….mp4` (côté WSL).
Sans Blender installé : un environnement conda en Python 3.11 avec `pip install bpy scipy pillow`, puis `python etude/blender/scene_bijoux.py <scene.json> <sortie>/ …` (processeur seulement).
