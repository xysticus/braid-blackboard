# Banc 3D des bijoux (local, jamais déployé)

Les styles « collier de perles » et « chaînettes en or » du banc des lacets, en 3D : le film des lacets posé sur un **plateau de velours incliné**
(comme un présentoir de bijoutier), **le clou (le fermoir) en haut**, les brins qui retombent ; les trous sont des épingles à tête (nacrée ou pierre
sertie) plantées dans le velours. Les lacets restent plans (rien ne se déforme) : la 3D sert au rendu, pas aux mathématiques.
Étape 1 (faite) : ce banc, avec des curseurs de caméra et de lumière, et l'enregistrement de la scène. Étape 2 (faite, 2026-12-03) :
`etude/blender/scene_bijoux.py` lit la scène (même chaîne que `scene_tubes.py` : Cycles, carte AMD par HIP ; perles et maillons en instances le long
des lacets par un nœud de géométrie, velours à « sheen »).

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

Depuis la racine du dépôt (environnement `cad-env`) :
`conda run -n cad-env python etude/blender/scene_bijoux.py etude/bijoux3d/sortie/scene.json etude/bijoux3d/sortie/ --image 40 --qualite medium --format ecran`
(`--film` pour toutes les images puis le MP4 AV1 ; `--qualite rapide|medium|lourd`, `--format hd|ecran|carre`). Sorties : `bijoux_<bijou>_<mot>.blend`,
PNG, `film_…/`, MP4. Caméra, lumière, inclinaison et velours sont ceux du banc : on règle dans le navigateur, on enregistre, on rend.
Une image à 1280 × 720 prend environ 2 s.
