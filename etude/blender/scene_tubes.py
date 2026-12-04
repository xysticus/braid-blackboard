"""Les tubes de pierre dans la flaque : une scène Blender (Cycles) faite du film des lacets de l'ardoise (lacets conformes détendus, exportés
par exporte_film.js), à la manière des créations de ../poly-ia-test (bpy importé dans l'environnement conda cad-env, rendu sur la carte AMD
par HIP).

Les lacets sont des tubes surréalistes de pierres semi-précieuses (malachite, lapis-lazuli, quartz rose, …) couchés dans une flaque d'eau sur
le sable, sous un soleil bas ; les trous sont des chevilles d'or plantées dans la flaque, le clou une géode d'améthyste d'où sortent les tubes.
Le rayon d'un tube varie le long du tracé : gros là où il a de la place, mince où les brins se serrent ; il ne dépasse jamais 46 % de la
distance au brin voisin le plus proche (deux tubes ne se touchent pas) ni la distance à une cheville moins son rayon (un tube ne traverse pas
un trou) ; c'est vérifié sur chaque image avant de construire la scène. L'animation est dans le .blend lui-même, sans script : chaque lacet est
une courbe à nombre de points fixe, et chaque image du film une clé de forme absolue (positions et rayons), parcourue linéairement.

Échelle : 1 px de l'image de 800 × 800 = 1 mm.

Usage (environnement cad-env) :
  python etude/blender/scene_tubes.py film.json sortie/ [--image N | --film] [--qualite rapide|medium|lourd] [--format hd|ecran|carre]
Sans --image ni --film : la scène seule (sortie/tubes_<mot>.blend). --image N : une image du film (la N-ième, 1 = la première image clé).
--film : toutes les images (PNG, reprise possible), puis le MP4 (ffmpeg).
"""

import argparse
import json
import math
import shutil
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, minimum_filter1d, uniform_filter1d
from scipy.spatial import cKDTree

import bpy


# ---------------------------------------------------------------- réglages

PAS = 3.0                 # px entre deux points d'un tube (sur sa plus grande longueur au fil du film)
RAYON_MAX = 16.0          # px : le plus gros tube
PART_DE_L_ECART = 0.46    # rayon au plus 46 % de la distance au brin voisin : deux tubes voisins gardent 8 % de jour
RAYON_CHEVILLE = 6.0      # px : les chevilles d'or (les trous)
JOUR_CHEVILLE = 1.0       # px : entre un tube et une cheville
RAYON_GEODE = 72.0        # px : la géode (le clou) couvre l'éventail où tous les lacets se rejoignent
ENFONCEMENT = 0.35        # l'axe d'un tube est à 0,35 rayon au-dessus de l'eau : les tubes trempent dans la flaque
TENUE_DEBUT, TENUE_FIN = 12, 36   # images où le film reste sur sa première et sa dernière image
IMAGES_PAR_SECONDE = 24
QUALITES = {"rapide": 32, "medium": 96, "lourd": 256}
FORMATS = {"hd": (1920, 1080), "ecran": (1280, 720), "carre": (1080, 1080), "vertical": (1080, 1920)}

PIERRES = ["malachite", "lapis", "quartz_rose", "amethyste_claire", "oeil_de_tigre", "turquoise", "jade", "cornaline"]


# ---------------------------------------------------------------- géométrie (numpy)

def reechantillonne(points: np.ndarray, n: int) -> np.ndarray:
    """n points régulièrement espacés (abscisse curviligne) sur la polyligne"""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
    s = np.linspace(0, d[-1], n)
    return np.c_[np.interp(s, d, points[:, 0]), np.interp(s, d, points[:, 1])]


def bornes_des_rayons(lacets: list, trous: np.ndarray, clou: np.ndarray) -> list:
    """Pour chaque point de chaque lacet d'une image, le plus grand rayon permis : 46 % de la distance au point le plus proche d'un autre
    brin (un autre lacet, ou un morceau éloigné du même lacet), la distance à une cheville moins son rayon et le jour, RAYON_MAX. Dans
    l'éventail du clou (sous la géode), aucune borne entre brins : ils s'y rejoignent, cachés."""
    P = np.vstack(lacets)
    ident = np.concatenate([np.full(len(l), i) for i, l in enumerate(lacets)])
    abscisse = np.concatenate([np.r_[0, np.cumsum(np.hypot(*np.diff(l, axis=0).T))] for l in lacets])
    borne = np.full(len(P), RAYON_MAX)
    sous_la_geode = np.hypot(*(P - clou).T) < RAYON_GEODE
    a, b, d = paires_de_brins(P, ident, abscisse, ~sous_la_geode, RAYON_MAX / PART_DE_L_ECART)
    np.minimum.at(borne, a, PART_DE_L_ECART * d)
    np.minimum.at(borne, b, PART_DE_L_ECART * d)
    d_trous = np.min(np.hypot(P[:, None, 0] - trous[None, :, 0], P[:, None, 1] - trous[None, :, 1]), axis=1)
    borne = np.minimum(borne, d_trous - RAYON_CHEVILLE - JOUR_CHEVILLE)
    coupe = np.cumsum([len(l) for l in lacets])[:-1]
    return np.split(borne, coupe)


def paires_de_brins(P: np.ndarray, ident: np.ndarray, abscisse: np.ndarray, garde: np.ndarray, portee: float):
    """Les paires de points à moins de [portee] qui appartiennent à deux brins différents (deux lacets, ou deux morceaux d'un même lacet :
    leur écart le long du lacet est bien plus grand que leur distance), tous deux gardés ; et leurs distances."""
    paires = cKDTree(P).query_pairs(r=portee, output_type="ndarray")
    a, b = paires[:, 0], paires[:, 1]
    d = np.hypot(*(P[a] - P[b]).T)
    ok = garde[a] & garde[b] & ((ident[a] != ident[b]) | (np.abs(abscisse[a] - abscisse[b]) >= 2.5 * d + 2 * PAS))
    return a[ok], b[ok], d[ok]


def lisse_sous(borne: np.ndarray, largeur: int) -> np.ndarray:
    """Un rayon lisse qui ne dépasse jamais la borne : ouverture (érosion puis dilatation, toujours sous la borne), moyenne glissante, puis
    le minimum avec la borne."""
    ouvert = -minimum_filter1d(-minimum_filter1d(borne, largeur, mode="nearest"), largeur, mode="nearest")
    return np.minimum(borne, uniform_filter1d(ouvert, largeur, mode="nearest"))


def prepare(film: dict) -> dict:
    """Les tubes de toutes les images : points (px), rayons (px), et les trous et le clou de chaque image ; vérifie qu'aucun tube n'en touche
    un autre ni une cheville."""
    images = film["images"]
    nb_lacets = len(images[0]["lacets"])
    longueurs = np.array([[np.hypot(*np.diff(np.array(l, float), axis=0).T).sum() for l in im["lacets"]] for im in images])
    nb_points = [int(math.ceil(longueurs[:, i].max() / PAS)) + 1 for i in range(nb_lacets)]
    points, bornes = [], []
    t0 = time.time()
    for k, im in enumerate(images):
        lacets = [reechantillonne(np.array(l, float), nb_points[i]) for i, l in enumerate(im["lacets"])]
        points.append(lacets)
        bornes.append(bornes_des_rayons(lacets, np.array(im["trous"], float), np.array(im["clou"], float)))
        if k % 20 == 0:
            print(f"rayons : image {k + 1}/{len(images)} ({time.time() - t0:.0f} s)", flush=True)
    # lissage le long du tube, puis dans le temps (trois images), toujours sous la borne de chaque image
    rayons = []
    for k in range(len(images)):
        rayons.append([lisse_sous(bornes[k][i], 9) for i in range(nb_lacets)])
    lisses = []
    for k in range(len(images)):
        voisines = [rayons[j] for j in (k - 1, k, k + 1) if 0 <= j < len(images)]
        lisses.append([np.minimum(bornes[k][i], np.mean([v[i] for v in voisines], axis=0)) for i in range(nb_lacets)])
    verifie(points, lisses, images)
    return {"points": points, "rayons": lisses, "nb_points": nb_points,
            "trous": [np.array(im["trous"], float) for im in images], "clou": np.array(images[0]["clou"], float)}


def verifie(points: list, rayons: list, images: list) -> None:
    """Sur chaque image : deux tubes (hors de la géode) ne se touchent pas, aucun tube ne touche une cheville."""
    pire_tubes, pire_chevilles, contacts = np.inf, np.inf, 0
    for k, im in enumerate(images):
        P = np.vstack(points[k])
        R = np.concatenate(rayons[k])
        ident = np.concatenate([np.full(len(l), i) for i, l in enumerate(points[k])])
        abscisse = np.concatenate([np.r_[0, np.cumsum(np.hypot(*np.diff(l, axis=0).T))] for l in points[k]])
        clou = np.array(im["clou"], float)
        hors = np.hypot(*(P - clou).T) >= RAYON_GEODE
        a, b, d = paires_de_brins(P, ident, abscisse, hors, 2 * RAYON_MAX + 1)
        if len(d):
            jour = d - R[a] - R[b]
            pire_tubes = min(pire_tubes, jour.min())
            contacts += int((jour < 0).sum())
        trous = np.array(im["trous"], float)
        jour_c = np.min(np.hypot(P[:, None, 0] - trous[None, :, 0], P[:, None, 1] - trous[None, :, 1]), axis=1) - R - RAYON_CHEVILLE
        pire_chevilles = min(pire_chevilles, jour_c.min())
        contacts += int((jour_c < 0).sum())
    print(f"vérification : plus petit jour entre deux tubes {pire_tubes:.2f} px, entre un tube et une cheville {pire_chevilles:.2f} px ; "
          f"contacts : {contacts}")
    if contacts:
        sys.exit("des tubes se touchent : scène non construite")


# ---------------------------------------------------------------- matériaux

def noeuds(materiau):
    materiau.use_nodes = True
    arbre = materiau.node_tree
    arbre.nodes.clear()
    return arbre, arbre.nodes, arbre.links


def rampe(nodes, couleurs: list, position=(0, 0)):
    r = nodes.new("ShaderNodeValToRGB")
    r.location = position
    els = r.color_ramp.elements
    while len(els) < len(couleurs):
        els.new(0.5)
    for el, (t, c) in zip(els, couleurs):
        el.position = t
        el.color = (*rgb(c), 1)
    return r


def rgb(c: str) -> tuple:
    """couleur hexadécimale sRGB -> linéaire"""
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


def pierre(nom: str, longueur_m: float):
    """Une pierre polie (vernis de surface : coat) dont le dessin suit le tube (coordonnées UV : u le long du tube, v autour)."""
    m = bpy.data.materials.new(nom)
    arbre, nodes, liens = noeuds(m)
    sortie = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], sortie.inputs["Surface"])
    bsdf.inputs["Coat Weight"].default_value = 0.5
    bsdf.inputs["Coat Roughness"].default_value = 0.05
    bsdf.inputs["Roughness"].default_value = 0.18
    coord = nodes.new("ShaderNodeTexCoord")
    # u (0 à 1 le long du tube) étiré à la longueur du tube, en centimètres : le dessin garde la même échelle sur tous les tubes
    uv = nodes.new("ShaderNodeMapping")
    uv.inputs["Scale"].default_value = (longueur_m * 100, 5.0, 1.0)   # autour du tube : environ 5 cm de tour pour les plus gros
    liens.new(coord.outputs["UV"], uv.inputs["Vector"])
    if nom == "malachite":   # bandes concentriques vert sombre et vert clair, ondulées
        bruit = nodes.new("ShaderNodeTexNoise"); bruit.inputs["Scale"].default_value = 1.2; bruit.inputs["Detail"].default_value = 4
        liens.new(uv.outputs[0], bruit.inputs["Vector"])
        onde = nodes.new("ShaderNodeTexWave"); onde.wave_type = "RINGS"; onde.inputs["Scale"].default_value = 0.9
        onde.inputs["Distortion"].default_value = 9.0; onde.inputs["Detail"].default_value = 3
        liens.new(uv.outputs[0], onde.inputs["Vector"])
        r = rampe(nodes, [(0.0, "#062b1a"), (0.35, "#0f5a35"), (0.55, "#1f8a52"), (0.8, "#5fcf8f"), (1.0, "#0b3f25")])
        liens.new(onde.outputs["Fac"], r.inputs[0])
        liens.new(r.outputs[0], bsdf.inputs["Base Color"])
    elif nom == "lapis":   # bleu profond marbré, veines de calcite, paillettes de pyrite dorées
        bruit = nodes.new("ShaderNodeTexNoise"); bruit.inputs["Scale"].default_value = 3.0; bruit.inputs["Detail"].default_value = 8
        liens.new(uv.outputs[0], bruit.inputs["Vector"])
        r = rampe(nodes, [(0.25, "#081048"), (0.45, "#14257e"), (0.62, "#2740a8"), (0.7, "#4a62c2"), (0.78, "#d6dae6")])
        veine = nodes.new("ShaderNodeTexWave"); veine.inputs["Scale"].default_value = 0.8; veine.inputs["Distortion"].default_value = 12.0
        veine.inputs["Detail"].default_value = 6
        liens.new(uv.outputs[0], veine.inputs["Vector"])
        mel_v = nodes.new("ShaderNodeMath"); mel_v.operation = "MULTIPLY_ADD"; mel_v.inputs[1].default_value = 0.35
        liens.new(veine.outputs["Fac"], mel_v.inputs[0]); liens.new(bruit.outputs["Fac"], mel_v.inputs[2])
        liens.new(mel_v.outputs[0], r.inputs[0])
        vor = nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 60.0
        liens.new(uv.outputs[0], vor.inputs["Vector"])
        seuil = nodes.new("ShaderNodeMath"); seuil.operation = "LESS_THAN"; seuil.inputs[1].default_value = 0.08
        liens.new(vor.outputs["Distance"], seuil.inputs[0])
        mel = nodes.new("ShaderNodeMix"); mel.data_type = "RGBA"
        liens.new(seuil.outputs[0], mel.inputs["Factor"]); liens.new(r.outputs[0], mel.inputs[6])
        mel.inputs[7].default_value = (*rgb("#d9b44a"), 1)
        liens.new(mel.outputs[2], bsdf.inputs["Base Color"])
        liens.new(seuil.outputs[0], bsdf.inputs["Metallic"])
    elif nom == "quartz_rose":   # rose laiteux, translucide, nuageux
        bruit = nodes.new("ShaderNodeTexNoise"); bruit.inputs["Scale"].default_value = 2.0; bruit.inputs["Detail"].default_value = 6
        liens.new(uv.outputs[0], bruit.inputs["Vector"])
        r = rampe(nodes, [(0.3, "#e98a9f"), (0.7, "#f5bfcb")])
        liens.new(bruit.outputs["Fac"], r.inputs[0])
        liens.new(r.outputs[0], bsdf.inputs["Base Color"])
        bsdf.inputs["Subsurface Weight"].default_value = 0.6
        bsdf.inputs["Subsurface Radius"].default_value = (0.004, 0.002, 0.002)
        bsdf.inputs["Transmission Weight"].default_value = 0.35
        bsdf.inputs["Roughness"].default_value = 0.12
    else:   # les autres pierres : un marbrure à deux tons
        tons = {"amethyste_claire": ("#7d4fa8", "#c9a8e6"), "oeil_de_tigre": ("#5a3510", "#d49a3a"), "turquoise": ("#2a9c94", "#8fd9cf"),
                "jade": ("#1f6b45", "#7cc49a"), "cornaline": ("#9a2f12", "#e0773a")}[nom]
        onde = nodes.new("ShaderNodeTexWave"); onde.inputs["Scale"].default_value = 1.5; onde.inputs["Distortion"].default_value = 6.0
        liens.new(uv.outputs[0], onde.inputs["Vector"])
        r = rampe(nodes, [(0.2, tons[0]), (0.8, tons[1])])
        liens.new(onde.outputs["Fac"], r.inputs[0])
        liens.new(r.outputs[0], bsdf.inputs["Base Color"])
    return m


def materiau_or():
    m = bpy.data.materials.new("or")
    arbre, nodes, liens = noeuds(m)
    sortie = nodes.new("ShaderNodeOutputMaterial"); bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], sortie.inputs["Surface"])
    bsdf.inputs["Base Color"].default_value = (*rgb("#e8b24a"), 1)
    bsdf.inputs["Metallic"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.12
    return m


def materiau_sable():
    """Sable ocre, ridé par le vent (bandes ondulées en relief), grain fin ; plus sombre et plus brillant là où il est mouillé (sous l'eau et
    au bord de la flaque, d'après la hauteur)."""
    m = bpy.data.materials.new("sable")
    arbre, nodes, liens = noeuds(m)
    sortie = nodes.new("ShaderNodeOutputMaterial"); bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], sortie.inputs["Surface"])
    coord = nodes.new("ShaderNodeTexCoord")
    rides = nodes.new("ShaderNodeTexWave"); rides.inputs["Scale"].default_value = 9.0; rides.inputs["Distortion"].default_value = 4.0
    rides.inputs["Detail"].default_value = 2; rides.bands_direction = "Y"
    liens.new(coord.outputs["Object"], rides.inputs["Vector"])
    grain = nodes.new("ShaderNodeTexNoise"); grain.inputs["Scale"].default_value = 900.0; grain.inputs["Detail"].default_value = 2
    liens.new(coord.outputs["Object"], grain.inputs["Vector"])
    relief = nodes.new("ShaderNodeMath"); relief.operation = "MULTIPLY_ADD"
    liens.new(rides.outputs["Fac"], relief.inputs[0]); relief.inputs[1].default_value = 1.0
    liens.new(grain.outputs["Fac"], relief.inputs[2])
    bosse = nodes.new("ShaderNodeBump"); bosse.inputs["Strength"].default_value = 0.35; bosse.inputs["Distance"].default_value = 0.002
    liens.new(relief.outputs[0], bosse.inputs["Height"])
    liens.new(bosse.outputs[0], bsdf.inputs["Normal"])
    # le mouillé : hauteur (z de l'objet) sous 3 mm
    xyz = nodes.new("ShaderNodeSeparateXYZ"); liens.new(coord.outputs["Object"], xyz.inputs[0])
    mouille = nodes.new("ShaderNodeMapRange"); mouille.inputs["From Min"].default_value = 0.004; mouille.inputs["From Max"].default_value = 0.0
    liens.new(xyz.outputs["Z"], mouille.inputs["Value"])
    teinte = nodes.new("ShaderNodeMix"); teinte.data_type = "RGBA"
    liens.new(mouille.outputs[0], teinte.inputs["Factor"])
    sec = rampe(nodes, [(0.0, "#d4985a"), (1.0, "#ecbd82")])
    liens.new(grain.outputs["Fac"], sec.inputs[0])
    liens.new(sec.outputs[0], teinte.inputs[6])
    teinte.inputs[7].default_value = (*rgb("#a8743f"), 1)   # mouillé : plus sombre, sans faire de la flaque une tache
    liens.new(teinte.outputs[2], bsdf.inputs["Base Color"])
    rugo = nodes.new("ShaderNodeMapRange"); rugo.inputs["To Min"].default_value = 0.9; rugo.inputs["To Max"].default_value = 0.35
    liens.new(mouille.outputs[0], rugo.inputs["Value"]); liens.new(rugo.outputs[0], bsdf.inputs["Roughness"])
    return m


def materiau_eau(ondes: Path | None = None, nb_images_scene: int = 0):
    m = bpy.data.materials.new("eau")
    arbre, nodes, liens = noeuds(m)
    sortie = nodes.new("ShaderNodeOutputMaterial"); bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], sortie.inputs["Surface"])
    bsdf.inputs["Base Color"].default_value = (*rgb("#bfe6e0"), 1)   # une eau à peine turquoise
    bsdf.inputs["Transmission Weight"].default_value = 1.0
    bsdf.inputs["Roughness"].default_value = 0.02
    bsdf.inputs["IOR"].default_value = 1.333
    coord = nodes.new("ShaderNodeTexCoord")
    vague = nodes.new("ShaderNodeTexNoise"); vague.noise_dimensions = "4D"; vague.inputs["Scale"].default_value = 18.0
    vague.inputs["Detail"].default_value = 3
    liens.new(coord.outputs["Object"], vague.inputs["Vector"])
    vague.inputs["W"].default_value = 0.0
    vague.inputs["W"].keyframe_insert("default_value", frame=1)
    vague.inputs["W"].default_value = 3.0
    vague.inputs["W"].keyframe_insert("default_value", frame=400)
    bosse = nodes.new("ShaderNodeBump"); bosse.inputs["Strength"].default_value = 0.08; bosse.inputs["Distance"].default_value = 0.0005
    liens.new(vague.outputs["Fac"], bosse.inputs["Height"]); liens.new(bosse.outputs[0], bsdf.inputs["Normal"])
    if ondes is not None:   # les ondes des tubes : une carte de hauteur par image (calcule_ondes), en relief sous la houle
        carte = nodes.new("ShaderNodeTexImage")
        image = bpy.data.images.load(str((ondes / "0001.png").resolve()))
        image.source = "SEQUENCE"
        image.colorspace_settings.name = "Non-Color"
        carte.image = image
        carte.image_user.frame_duration = nb_images_scene
        carte.image_user.frame_start = 1
        carte.image_user.use_auto_refresh = True
        carte.interpolation = "Cubic"
        liens.new(coord.outputs["UV"], carte.inputs["Vector"])
        relief = nodes.new("ShaderNodeBump"); relief.inputs["Strength"].default_value = 1.0
        # la carte va de −1,5 à +1,5 mm ; relief exagéré dix fois : vues de haut, des rides de quelques dixièmes de millimètre ne se voient pas
        relief.inputs["Distance"].default_value = 0.03
        liens.new(carte.outputs["Color"], relief.inputs["Height"])
        liens.new(relief.outputs[0], bosse.inputs["Normal"])
    return m


def materiaux_geode():
    """l'écorce rugueuse gris-brun, et les cristaux d'améthyste de l'intérieur (cellules de Voronoï en relief)"""
    ecorce = bpy.data.materials.new("geode_ecorce")
    arbre, nodes, liens = noeuds(ecorce)
    sortie = nodes.new("ShaderNodeOutputMaterial"); bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], sortie.inputs["Surface"])
    bruit = nodes.new("ShaderNodeTexNoise"); bruit.inputs["Scale"].default_value = 60.0; bruit.inputs["Detail"].default_value = 8
    r = rampe(nodes, [(0.3, "#4a4038"), (0.7, "#8a7a68")]); liens.new(bruit.outputs["Fac"], r.inputs[0])
    liens.new(r.outputs[0], bsdf.inputs["Base Color"]); bsdf.inputs["Roughness"].default_value = 0.85
    bosse = nodes.new("ShaderNodeBump"); bosse.inputs["Strength"].default_value = 0.8; bosse.inputs["Distance"].default_value = 0.002
    liens.new(bruit.outputs["Fac"], bosse.inputs["Height"]); liens.new(bosse.outputs[0], bsdf.inputs["Normal"])
    cristaux = bpy.data.materials.new("geode_cristaux")
    arbre, nodes, liens = noeuds(cristaux)
    sortie = nodes.new("ShaderNodeOutputMaterial"); bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], sortie.inputs["Surface"])
    coord = nodes.new("ShaderNodeTexCoord")
    vor = nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 260.0   # des facettes de 4 mm environ
    liens.new(coord.outputs["Object"], vor.inputs["Vector"])
    r = rampe(nodes, [(0.0, "#3a0f4a"), (0.35, "#8e3fae"), (0.7, "#d39ae0"), (1.0, "#f6e6f6")]); liens.new(vor.outputs["Distance"], r.inputs[0])
    liens.new(r.outputs[0], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.3   # assez rugueux pour ne pas refléter le ciel comme un miroir
    bosse = nodes.new("ShaderNodeBump"); bosse.inputs["Strength"].default_value = 1.0; bosse.inputs["Distance"].default_value = 0.002
    liens.new(vor.outputs["Distance"], bosse.inputs["Height"]); liens.new(bosse.outputs[0], bsdf.inputs["Normal"])
    return ecorce, cristaux


# ---------------------------------------------------------------- la scène

def vers_monde(p: np.ndarray, centre: np.ndarray) -> np.ndarray:
    """px de l'image (y vers le bas) -> mètres du monde (y vers le fond), 1 px = 1 mm"""
    return np.c_[(p[:, 0] - centre[0]) / 1000.0, (centre[1] - p[:, 1]) / 1000.0]


def construit_tubes(donnees: dict, centre: np.ndarray) -> list:
    clou = donnees["clou"]
    objets = []
    nb_images = len(donnees["points"])
    for i, n in enumerate(donnees["nb_points"]):
        longueur = max(np.hypot(*np.diff(donnees["points"][k][i], axis=0).T).sum() for k in range(nb_images)) / 1000.0
        courbe = bpy.data.curves.new(f"tube_{i + 1}", "CURVE")
        courbe.dimensions = "3D"
        courbe.bevel_depth = 0.001   # le rayon de chaque point est en millimètres
        courbe.bevel_resolution = 6
        courbe.use_fill_caps = True
        courbe.twist_mode = "MINIMUM"
        spline = courbe.splines.new("POLY")
        spline.points.add(n - 1)
        objet = bpy.data.objects.new(f"tube_{i + 1}", courbe)
        bpy.context.scene.collection.objects.link(objet)
        objet.data.materials.append(pierre(PIERRES[i % len(PIERRES)], longueur))

        def forme(k):
            p = donnees["points"][k][i]
            r = np.maximum(donnees["rayons"][k][i], 0.05)
            xy = vers_monde(p, centre)
            # sous la géode, le tube s'amincit et plonge dans les cristaux (caché par l'écorce)
            dc = np.hypot(*(p - clou).T)
            t = np.clip((dc / RAYON_GEODE - 0.35) / 0.65, 0.0, 1.0)
            r = np.minimum(r, np.maximum(0.6, RAYON_MAX * t * t * (3 - 2 * t)))
            plonge = np.clip(1.0 - dc / RAYON_GEODE, 0.0, 1.0) ** 0.7 * 0.05
            z = ENFONCEMENT * r / 1000.0 - plonge
            return xy, z, r

        xy, z, r = forme(0)
        for j, pt in enumerate(spline.points):
            pt.co = (xy[j, 0], xy[j, 1], z[j], 1.0)
            pt.radius = r[j]
        objet.shape_key_add(name="image_1", from_mix=False)
        cles = courbe.shape_keys
        cles.use_relative = False
        for k in range(1, nb_images):
            cle = objet.shape_key_add(name=f"image_{k + 1}", from_mix=False)
            xy, z, r = forme(k)
            co = np.c_[xy, z].ravel()
            cle.data.foreach_set("co", co)
            cle.data.foreach_set("radius", r)
        for cle in cles.key_blocks:
            cle.interpolation = "KEY_LINEAR"
        objets.append(objet)
    return objets


def anime_cles(objets: list, nb_images: int) -> None:
    """eval_time des clés absolues : 0 à la première image du film, 10 × (n − 1) à la dernière, linéaire ; tenue avant et après"""
    debut = 1 + TENUE_DEBUT
    for o in objets:
        cles = o.data.shape_keys
        espacement = cles.key_blocks[1].frame - cles.key_blocks[0].frame if len(cles.key_blocks) > 1 else 10
        cles.eval_time = cles.key_blocks[0].frame
        cles.keyframe_insert("eval_time", frame=debut)
        cles.eval_time = cles.key_blocks[0].frame + espacement * (nb_images - 1)
        cles.keyframe_insert("eval_time", frame=debut + nb_images - 1)
        for fc in courbes_f(cles):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"


def courbes_f(identifiant):
    """les F-courbes de l'animation d'un ID (Blender 5 : animation en couches, slots)"""
    anim = identifiant.animation_data
    if anim is None or anim.action is None:
        return []
    action = anim.action
    if hasattr(action, "fcurves") and len(getattr(action, "fcurves", [])):
        return list(action.fcurves)
    res = []
    for couche in getattr(action, "layers", []):
        for bande in couche.strips:
            for sac in bande.channelbags:
                res.extend(sac.fcurves)
    return res


def construit_chevilles(donnees: dict, centre: np.ndarray, nb_images: int) -> None:
    """une cheville d'or par trou : un cylindre à tête ronde, plantée dans la flaque, qui suit son trou"""
    or_ = materiau_or()
    r = RAYON_CHEVILLE / 1000.0
    debut = 1 + TENUE_DEBUT
    for t in range(len(donnees["trous"][0])):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=0.05, location=(0, 0, 0.0))
        tige = bpy.context.active_object
        tige.name = f"cheville_{t + 1}"
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r * 1.35, location=(0, 0, 0.025))
        tete = bpy.context.active_object
        tete.parent = tige
        for o in (tige, tete):
            o.data.materials.append(or_)
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.shade_smooth()
        for k in range(nb_images):
            x, y = vers_monde(donnees["trous"][k][t:t + 1], centre)[0]
            tige.location = (x, y, 0.0)
            tige.keyframe_insert("location", frame=debut + k)
        for fc in courbes_f(tige):
            for kp in fc.keyframe_points:
                kp.interpolation = "LINEAR"


def construit_geode(clou_monde: tuple) -> None:
    """une demi-géode ouverte : une sphère creusée d'une sphère plus petite (cristaux) et coupée par le haut"""
    ecorce, cristaux = materiaux_geode()
    R = RAYON_GEODE / 1000.0
    x, y = clou_monde
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=R, location=(x, y, -0.25 * R))
    geode = bpy.context.active_object
    geode.name = "geode"
    geode.scale = (1.0, 1.0, 0.85)
    geode.data.materials.append(ecorce)
    bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=R * 0.82, location=(x, y, -0.25 * R))
    creux = bpy.context.active_object
    creux.name = "geode_creux"
    creux.scale = (1.0, 1.0, 0.75)
    creux.data.materials.append(cristaux)
    creux.hide_render = True
    creux.display_type = "WIRE"
    bpy.ops.mesh.primitive_cube_add(size=2 * R * 1.2, location=(x, y, R * 1.2 + 0.016))
    capot = bpy.context.active_object
    capot.name = "geode_coupe"
    capot.hide_render = True
    capot.display_type = "WIRE"
    for cutter in (creux, capot):
        mod = geode.modifiers.new(f"creuse_{cutter.name}", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.solver = "EXACT"
        mod.object = cutter
        if hasattr(mod, "material_mode"):
            mod.material_mode = "TRANSFER"
    geode.data.materials.append(cristaux)
    # un tapis de cristaux au fond, sous les tubes qui y plongent
    # au-dessus de l'eau (niveau 0), qui sinon remplirait la géode et cacherait les cristaux ; les tubes y plongent dessous
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=R * 0.84, fill_type="NGON", location=(x, y, 0.005))
    fond = bpy.context.active_object
    fond.name = "geode_fond"
    fond.data.materials.append(cristaux)


def calcule_ondes(donnees: dict, centre: np.ndarray, hauteur_sable: np.ndarray, cote: float, dossier: Path, nb_images_scene: int) -> None:
    """Les ondes que font les tubes et les chevilles en bougeant dans l'eau : l'équation des ondes (vitesse 0,25 m/s, légère viscosité) sur une
    grille de 3 mm qui couvre la flaque, résolue par sauts de grenouille (dix sous-pas par image). La source : l'eau déplacée ; une cellule que
    la section d'un tube (ou d'une cheville) au niveau de l'eau vient occuper monte, une cellule qu'il quitte se creuse. L'eau s'arrête au
    rivage (hauteur nulle hors de l'eau), une zone de 2 cm le long du rivage absorbe les ondes. Une carte de hauteur par image de la scène,
    en PNG de 16 bits (0,5 = eau calme, ± 1,5 mm aux extrêmes), lue par l'eau en relief (materiau_eau)."""
    from PIL import Image
    from scipy.ndimage import zoom
    dossier.mkdir(parents=True, exist_ok=True)
    pas = 0.003
    n = int(round(cote / pas))
    sol = zoom(hauteur_sable, n / hauteur_sable.shape[0], order=1)[:n, :n]
    eau = sol < -0.0005
    rivage = distance_transform_edt(eau) * pas
    amortissement = 1.5 + 25.0 * np.clip(1 - rivage / 0.02, 0, 1)   # 1/s : la viscosité, plus forte le long du rivage
    disques = {}

    def occupation(k: int) -> np.ndarray:
        """la section des tubes et des chevilles au niveau de l'eau, sur la grille (l'axe d'un tube est à 0,35 rayon au-dessus de l'eau :
        sa section y est large de 0,937 rayon de chaque côté)"""
        occ = np.zeros((n, n), bool)
        pts = [vers_monde(p, centre) for p in donnees["points"][k]] + [vers_monde(donnees["trous"][k], centre)]
        rayons = [0.937 * np.maximum(r, 0) / 1000.0 for r in donnees["rayons"][k]] + [np.full(len(donnees["trous"][k]), RAYON_CHEVILLE / 1000.0)]
        P, R = np.vstack(pts), np.concatenate(rayons)
        ij = np.round((P + cote / 2) / pas).astype(int)
        rc = np.ceil(R / pas).astype(int)
        for rr in np.unique(rc):
            if rr <= 0:
                continue
            if rr not in disques:
                d = np.arange(-rr, rr + 1)
                dx, dy = np.meshgrid(d, d)
                disques[rr] = np.c_[dx[dx ** 2 + dy ** 2 <= rr * rr], dy[dx ** 2 + dy ** 2 <= rr * rr]]
            sel = ij[rc == rr]
            cases = (sel[:, None, :] + disques[rr][None]).reshape(-1, 2)
            ok = (cases >= 0).all(1) & (cases < n).all(1)
            occ[cases[ok, 1], cases[ok, 0]] = True
        return occ

    nb = len(donnees["points"])
    c, sous_pas, ips = 0.25, 10, IMAGES_PAR_SECONDE
    dt = 1.0 / ips / sous_pas
    k2 = (c * dt / pas) ** 2
    h = np.zeros((n, n)); h_avant = np.zeros((n, n))
    occ_avant = occupation(0).astype(float)
    t0 = time.time()
    for f in range(1, nb_images_scene + 1):
        k = min(max(f - 1 - TENUE_DEBUT, 0), nb - 1)
        occ = occupation(k).astype(float)
        source = 0.00015 * (occ - occ_avant)
        source[eau] -= source[eau].mean()   # le volume se conserve : l'eau déplacée par un tube qui s'allonge ne s'accumule pas
        source[~eau] = 0.0
        source /= sous_pas
        occ_avant = occ
        for _ in range(sous_pas):
            lap = np.zeros_like(h)
            lap[1:-1, 1:-1] = h[2:, 1:-1] + h[:-2, 1:-1] + h[1:-1, 2:] + h[1:-1, :-2] - 4 * h[1:-1, 1:-1]
            # un faible rappel (ω0 = 2π × 1,5 Hz, bien plus lent que les rides) ramène la surface au calme sans freiner les ondes
            nouveau = 2 * h - h_avant + k2 * lap - amortissement * dt * (h - h_avant) - (2 * np.pi * 1.5 * dt) ** 2 * h + source
            nouveau[~eau] = 0.0
            h_avant, h = h, nouveau
        image = np.clip(32768 + h / 0.0015 * 32767, 0, 65535).astype(np.uint16)
        Image.fromarray(np.flipud(image)).save(dossier / f"{f:04d}.png")   # ligne 0 de l'image = le haut (y le plus grand)
    print(f"ondes : {nb_images_scene} cartes de hauteur en {time.time() - t0:.0f} s, dans {dossier}")


def construit_sable_et_eau(donnees: dict, centre: np.ndarray, ondes: Path | None = None, nb_images_scene: int = 0):
    """Le sable : une grille de 1,8 m de côté (4 mm) creusée d'une cuvette là où passent les tubes (à 45 px près, sur tout le film), au bord
    irrégulier ; au-delà, une grande étendue plate jusqu'à l'horizon. L'eau : un plan au niveau 0, visible seulement dans la cuvette."""
    cote, pas = 1.8, 0.004
    n = int(cote / pas) + 1
    xs = np.linspace(-cote / 2, cote / 2, n)
    # le masque : les points de tous les tubes (une image sur quatre), en coordonnées du monde
    occupe = np.zeros((n, n), bool)
    for k in range(0, len(donnees["points"]), 4):
        for p in donnees["points"][k]:
            xy = vers_monde(p, centre)
            ij = np.round((xy + cote / 2) / pas).astype(int)
            ok = (ij >= 0).all(1) & (ij < n).all(1)
            occupe[ij[ok, 1], ij[ok, 0]] = True
    for t in donnees["trous"][::4]:
        xy = vers_monde(t, centre)
        ij = np.round((xy + cote / 2) / pas).astype(int)
        occupe[ij[:, 1].clip(0, n - 1), ij[:, 0].clip(0, n - 1)] = True
    dist = distance_transform_edt(~occupe) * pas   # m jusqu'au tube le plus proche
    rng = np.random.default_rng(7)
    bruit = gaussian_filter(rng.standard_normal((n, n)), 18) * 60   # une ondulation lente du rivage
    s = np.clip(1.0 - (dist - 0.045 * (1 + 0.6 * bruit)) / 0.05, 0.0, 1.0)
    s = gaussian_filter(s, 3)
    hauteur = 0.006 - 0.022 * s   # sable sec à +6 mm, fond de la flaque à −16 mm, eau au niveau 0
    if ondes is not None:
        calcule_ondes(donnees, centre, hauteur, cote, ondes, nb_images_scene)
    sable = bpy.data.meshes.new("sable")
    X, Y = np.meshgrid(xs, xs)
    sommets = np.c_[X.ravel(), Y.ravel(), hauteur.ravel()]
    i, j = np.meshgrid(np.arange(n - 1), np.arange(n - 1))
    a = (j * n + i).ravel()
    faces = np.c_[a, a + 1, a + n + 1, a + n]
    sable.from_pydata(sommets.tolist(), [], faces.tolist())
    sable.shade_smooth()
    obj = bpy.data.objects.new("sable", sable)
    bpy.context.scene.collection.objects.link(obj)
    mat = materiau_sable()
    obj.data.materials.append(mat)
    # l'étendue autour, jusqu'à l'horizon : quatre grands quadrilatères à +6 mm autour de la grille
    L = 300.0
    c = cote / 2
    pts = [(-L, -L), (L, -L), (L, L), (-L, L), (-c, -c), (c, -c), (c, c), (-c, c)]
    loin = bpy.data.meshes.new("sable_lointain")
    loin.from_pydata([(x, y, 0.006) for x, y in pts], [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    o2 = bpy.data.objects.new("sable_lointain", loin)
    bpy.context.scene.collection.objects.link(o2)
    o2.data.materials.append(mat)
    bpy.ops.mesh.primitive_plane_add(size=cote, location=(0, 0, 0))
    eau = bpy.context.active_object
    eau.name = "eau"
    eau.data.materials.append(materiau_eau(ondes, nb_images_scene))
    # une surface d'eau parfaitement lisse arrête la lumière directe du soleil pour Cycles (elle ne passerait que par des caustiques,
    # introuvables pour un soleil presque ponctuel) : le fond de la flaque restait dans le noir. L'eau ne fait donc pas d'ombre.
    eau.visible_shadow = False
    # pour le vent : une grille allégée (une ligne sur six) aux mêmes hauteurs, invisible au rendu, contre laquelle les grains rebondissent
    # (la collision contre la grille complète, 160 000 faces, se calcule sur un seul cœur : des dizaines de minutes)
    k = 6
    hg = hauteur[::k, ::k]
    m = hg.shape[0]
    Xg, Yg = X[::k, ::k], Y[::k, ::k]
    i, j = np.meshgrid(np.arange(m - 1), np.arange(m - 1))
    a = (j * m + i).ravel()
    leger = bpy.data.meshes.new("sable_collision")
    leger.from_pydata(np.c_[Xg.ravel(), Yg.ravel(), hg.ravel()].tolist(), [], np.c_[a, a + 1, a + m + 1, a + m].tolist())
    proxy = bpy.data.objects.new("sable_collision", leger)
    bpy.context.scene.collection.objects.link(proxy)
    proxy.hide_render = True
    proxy.display_type = "WIRE"
    sec = proxy.vertex_groups.new(name="sable_sec")   # le sable sec (au-dessus de 3 mm) : d'où le vent soulève les grains
    sec.add(np.flatnonzero(hg.ravel() > 0.003).tolist(), 1.0, "REPLACE")
    return proxy


def construit_vent(sable, nb_images_scene: int) -> None:
    """Le vent soulève le sable : 200 000 grains (particules de 1 à 2 mm : plus gros que nature, sinon invisibles à cette distance) partent du sable sec, poussés par un vent turbulent venu de la
    gauche et une turbulence, filent au ras du sol en traînées, rebondissent sur le sable (obstacle) et retombent. Simulation précalculée
    (et enregistrée dans le .blend)."""
    grain = bpy.data.meshes.new("grain")
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.001, location=(0, 0, -1))
    modele = bpy.context.active_object
    modele.name = "grain_de_sable"
    mat = bpy.data.materials.new("grain")
    arbre, nodes, liens = noeuds(mat)
    sortie = nodes.new("ShaderNodeOutputMaterial"); bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], sortie.inputs["Surface"])
    bsdf.inputs["Base Color"].default_value = (*rgb("#f6dcae"), 1); bsdf.inputs["Roughness"].default_value = 0.6   # plus clair que le sable
    modele.data.materials.append(mat)
    modele.hide_render = False
    bpy.data.meshes.remove(grain)
    # les grains partent d'une copie invisible de la grille allégée, 1 mm au-dessus : la grille elle-même est l'obstacle (des particules ne
    # heurtent pas leur propre émetteur)
    emetteur = sable.copy()
    emetteur.data = sable.data.copy()
    emetteur.name = "vent_emetteur"
    bpy.context.scene.collection.objects.link(emetteur)
    emetteur.location.z = 0.003
    # visible au rendu (sinon ses particules ne le sont pas non plus), mais sans son maillage
    emetteur.hide_render = False
    emetteur.show_instancer_for_render = False
    emetteur.show_instancer_for_viewport = False
    mod = emetteur.modifiers.new("grains", "PARTICLE_SYSTEM")
    ps = mod.particle_system
    ps.vertex_group_density = "sable_sec"
    reg = ps.settings
    reg.name = "grains_de_sable"
    reg.count = 200000   # assez pour lire des voiles de sable (moins : quelques points perdus dans le sable)
    reg.frame_start, reg.frame_end = 1, nb_images_scene   # (un départ avant l'image 1 donnait des positions NaN)
    reg.lifetime, reg.lifetime_random = 25, 0.4   # en vol environ 830 grains par image × 25 images : une vingtaine de milliers à la fois
    reg.emit_from = "FACE"
    reg.normal_factor = 0.08
    reg.factor_random = 0.1
    reg.subframes = 2
    reg.physics_type = "NEWTON"
    reg.mass = 1.0
    reg.effector_weights.gravity = 0.03   # le vent et les remous les portent au ras du sol
    reg.render_type = "OBJECT"
    reg.instance_object = modele
    reg.particle_size = 1.0
    reg.size_random = 0.5
    reg.use_rotations = True
    reg.rotation_mode = "NONE"
    reg.display_percentage = 20
    modele.location = (0, 0, -1)   # le modèle lui-même, sous la scène
    bpy.ops.object.select_all(action="DESELECT")
    sable.select_set(True); bpy.context.view_layer.objects.active = sable
    bpy.ops.object.modifier_add(type="COLLISION")
    sable.collision.damping = 0.6
    sable.collision.friction_factor = 0.5
    sable.collision.thickness_outer = 0.002
    sable.collision.use_particle_kill = True   # un grain qui retombe disparaît (posés, ils faisaient des cailloux) : on ne voit que les grains en vol
    # le vent souffle selon le Z de l'objet : tourné vers +x
    bpy.ops.object.effector_add(type="WIND", location=(-1.0, 0.0, 0.05), rotation=(0.0, math.pi / 2, 0.08))
    vent = bpy.context.active_object
    vent.name = "vent"
    vent.field.strength = 3.0
    vent.field.flow = 0.5
    vent.field.noise = 2.0
    bpy.ops.object.effector_add(type="TURBULENCE", location=(0.0, 0.0, 0.0))
    remous = bpy.context.active_object
    remous.name = "remous"
    remous.field.strength = 0.6
    remous.field.size = 0.06
    remous.field.flow = 0.4


def construit_lumiere_et_camera(centre_monde=(0.0, 0.0)) -> None:
    """Un ciel à la Dalí (un dégradé : pêche à l'horizon, bleu profond au zénith), un soleil bas venant de la gauche et un peu du fond (ombres
    longues), une caméra haute en vue plongeante."""
    import mathutils
    monde = bpy.data.worlds.new("ciel")
    bpy.context.scene.world = monde
    monde.use_nodes = True
    nodes, liens = monde.node_tree.nodes, monde.node_tree.links
    nodes.clear()
    coord = nodes.new("ShaderNodeTexCoord")
    xyz = nodes.new("ShaderNodeSeparateXYZ")
    liens.new(coord.outputs["Generated"], xyz.inputs[0])
    degrade = rampe(nodes, [(0.0, "#8a6a4a"), (0.5, "#f8d6a6"), (0.515, "#f2c396"), (0.55, "#c4c6cc"), (0.6, "#7ba6d6"), (0.75, "#3a6aad"), (1.0, "#1d3f7a")])
    liens.new(xyz.outputs["Z"], degrade.inputs[0])   # Generated du monde : la direction, z de -1 à 1, ramené à 0..1 par la rampe
    vers01 = nodes.new("ShaderNodeMapRange"); vers01.inputs["From Min"].default_value = -1.0; vers01.inputs["From Max"].default_value = 1.0
    liens.new(xyz.outputs["Z"], vers01.inputs["Value"]); liens.new(vers01.outputs[0], degrade.inputs[0])
    fond = nodes.new("ShaderNodeBackground"); fond.inputs["Strength"].default_value = 0.9
    sortie = nodes.new("ShaderNodeOutputWorld")
    liens.new(degrade.outputs[0], fond.inputs[0]); liens.new(fond.outputs[0], sortie.inputs[0])
    soleil = bpy.data.lights.new("soleil", "SUN")
    soleil.energy = 5.0
    soleil.angle = math.radians(0.6)
    soleil.color = rgb("#ffd6a0")
    os_ = bpy.data.objects.new("soleil", soleil)
    bpy.context.scene.collection.objects.link(os_)
    elevation = math.radians(18)
    vers_le_soleil = mathutils.Vector((-0.97 * math.cos(elevation), 0.25 * math.cos(elevation), math.sin(elevation))).normalized()
    os_.rotation_euler = vers_le_soleil.to_track_quat("Z", "Y").to_euler()   # la lampe éclaire selon son -Z
    cam = bpy.data.cameras.new("camera")
    cam.lens = 32
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 5.6
    oc = bpy.data.objects.new("camera", cam)
    bpy.context.scene.collection.objects.link(oc)
    bpy.context.scene.camera = oc
    oc.location = (0.0, -0.88, 0.92)   # vue plongeante (environ 48°) : le méandre se lit en entier, un peu de relief
    cible = bpy.data.objects.new("cible", None)
    bpy.context.scene.collection.objects.link(cible)
    cible.location = (centre_monde[0], centre_monde[1] - 0.07, 0.0)
    contrainte = oc.constraints.new("TRACK_TO")
    contrainte.target = cible
    contrainte.track_axis = "TRACK_NEGATIVE_Z"
    contrainte.up_axis = "UP_Y"
    cam.dof.focus_distance = 1.3   # la flaque


def configure_rendu(qualite: str, format_: str) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    # carte graphique : Intel Arc (oneAPI), sinon Radeon (HIP), sinon le processeur
    gpu = False
    for type_, marque in (("ONEAPI", "Arc"), ("HIP", "Radeon")):
        try:
            prefs.compute_device_type = type_
            prefs.get_devices()
        except (TypeError, ValueError):   # ce Blender n'a pas ce moteur de calcul
            continue
        for d in prefs.devices:
            d.use = d.type == type_ and marque in d.name
            gpu |= d.use
        if gpu:
            break
    scene.cycles.device = "GPU" if gpu else "CPU"
    try:
        prefs.use_hiprt = prefs.compute_device_type == "HIP"
    except AttributeError:
        pass
    print("rendu sur", [d.name for d in prefs.devices if d.use] or ["CPU"])
    scene.cycles.samples = QUALITES[qualite]
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_use_gpu = True
    scene.cycles.max_bounces = 10
    scene.cycles.transmission_bounces = 8
    scene.cycles.sample_clamp_indirect = 6.0
    scene.cycles.blur_glossy = 1.0
    scene.render.resolution_x, scene.render.resolution_y = FORMATS[format_]
    scene.render.resolution_percentage = 100
    scene.render.fps = IMAGES_PAR_SECONDE
    scene.view_settings.view_transform = "AgX"
    looks = [e.identifier for e in scene.view_settings.bl_rna.properties["look"].enum_items]
    scene.view_settings.look = next((l for l in ("AgX - Punchy", "AgX - Medium High Contrast") if l in looks), "None")
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.5


def vues_en_camera() -> None:
    for ecran in bpy.data.screens:
        for zone in ecran.areas:
            if zone.type == "VIEW_3D":
                vue = zone.spaces.active
                vue.region_3d.view_perspective = "CAMERA"
                vue.clip_start = 0.001


def assemble(dossier: Path, video: Path) -> None:
    if shutil.which("ffmpeg") is None:
        print("ffmpeg introuvable : images dans", dossier)
        return
    # AV1 (SVT-AV1), comme les autres films de l'ardoise (ENCODEUR de python/tresses.py) et les exports de la page
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(IMAGES_PAR_SECONDE), "-i", str(dossier / "%04d.png"),
                    "-pix_fmt", "yuv420p", "-c:v", "libsvtav1", "-crf", "30", "-preset", "10", str(video)], check=True)
    print("film :", video)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("film")
    ap.add_argument("sortie")
    ap.add_argument("--image", type=int)
    ap.add_argument("--film", action="store_true", dest="tout")
    ap.add_argument("--qualite", default="medium", choices=QUALITES)
    ap.add_argument("--format", default="hd", choices=FORMATS)
    ap.add_argument("--sans-vent", action="store_false", dest="vent", help="sans le sable soulevé par le vent")
    ap.add_argument("--sans-precalcul", action="store_false", dest="precalcul", help="le vent n'est pas précalculé (essais de réglage)")
    ap.add_argument("--sans-ondes", action="store_false", dest="ondes", help="sans les ondes des tubes dans l'eau")
    args = ap.parse_args()
    film = json.load(open(args.film))
    mot = "_".join(str(x) for x in film["mot"])
    sortie = Path(args.sortie)
    sortie.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    donnees = prepare(film)
    print(f"tubes préparés en {time.time() - t0:.0f} s")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    tous = np.vstack([p for im in donnees["points"] for p in im])
    centre = np.array([(tous[:, 0].min() + tous[:, 0].max()) / 2, (tous[:, 1].min() + tous[:, 1].max()) / 2])
    nb = len(donnees["points"])
    nb_scene = TENUE_DEBUT + nb + TENUE_FIN
    sable = construit_sable_et_eau(donnees, centre, (sortie / f"ondes_{mot}").resolve() if args.ondes else None, nb_scene)
    objets = construit_tubes(donnees, centre)
    anime_cles(objets, nb)
    construit_chevilles(donnees, centre, nb)
    construit_geode(tuple(vers_monde(donnees["clou"][None, :], centre)[0]))
    construit_lumiere_et_camera()
    configure_rendu(args.qualite, args.format)
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, TENUE_DEBUT + nb + TENUE_FIN
    if args.vent:
        construit_vent(sable, scene.frame_end)
        if args.precalcul:
            t1 = time.time()
            with bpy.context.temp_override(scene=scene):
                bpy.ops.ptcache.bake_all(bake=True)
            print(f"vent précalculé en {time.time() - t1:.0f} s")
    vues_en_camera()
    blend = sortie / f"tubes_{mot}.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend.resolve()))
    bpy.ops.file.make_paths_relative()   # les cartes des ondes, à côté du .blend : le dossier se déplace avec lui
    bpy.ops.wm.save_mainfile()
    print(f"scène : {blend} ({time.time() - t0:.0f} s)")

    if args.image is not None:
        scene.frame_set(TENUE_DEBUT + args.image)
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = str((sortie / f"tubes_{mot}_{args.image:04d}.png").resolve())
        t1 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"image {args.image} rendue en {time.time() - t1:.1f} s : {scene.render.filepath}")
    if args.tout:
        dossier = (sortie / f"film_{mot}").resolve()
        dossier.mkdir(exist_ok=True)
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = str(dossier / "####")
        scene.render.use_overwrite = False
        scene.render.use_placeholder = True
        t1 = time.time()
        bpy.ops.render.render(animation=True)
        print(f"film rendu en {time.time() - t1:.0f} s")
        assemble(dossier, sortie / f"tubes_{mot}.mp4")


if __name__ == "__main__":
    main()
