"""Noël : la scène des lacets en décor de fête (Blender, Cycles), à partir de la scène enregistrée par le banc 3D des bijoux
(etude/bijoux3d/sortie/scene.json : le mot, la caméra, les lumières, les lacets et les trous sont ceux du banc).

  - le lacet 0 est une suite de boules de Noël (quatorze sortes, sans lien entre elles, toutes différentes de leurs voisines) ;
  - le lacet 1 est une guirlande brillante dorée, le lacet 3 une guirlande de paillettes argentées ;
  - le lacet 2 est une guirlande de personnages : lutins, rennes, traîneaux, pères Noël et cadeaux ;
  - les trous sont de grosses boules décorées (rouge et or, bleu givré, miroir à facettes, bonbon) qui suivent le mouvement des trous ;
  - le clou, en haut, est l'étoile du sapin ;
  - le plateau est un lit d'aiguilles de sapin parsemé d'éclats d'or : une seule texture dense, dessinée en numpy (sortie/texture_sapin.png,
    couleur et relief), sans un objet de plus dans la scène ; le plan est élargi pour remplir le cadre.

Usage (comme scene_bijoux.py ; sous WSL, le Blender de Windows : voir etude/bijoux3d/README.md) :
  blender -b -P etude/blender/scene_noel.py -- etude/bijoux3d/sortie/scene.json etude/bijoux3d/sortie/ [--image N | --film] [--qualite …] [--format …]
Sorties : sortie/noel_<mot>.blend, PNG, film_noel_<mot>/, MP4.
"""

import math
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import mathutils
import numpy as np

import noel_modeles as nm
import scene_bijoux as sb
from scene_tubes import TENUE_DEBUT, TENUE_FIN, courbes_f, noeuds, rampe

DECALAGE_FOND = 3.0        # le plan déborde surtout vers le fond (haut du plateau) : une caméra basse voit loin
COTE_FOND = (15.0, 23.0)    # le lit d'aiguilles déborde largement du plateau (cadrage vertical comme à l'italienne)
ECHELLE_PERSONNAGES = 1.8   # les personnages sont plus grands que les boules : ils doivent se reconnaître
RAYON_GROSSES_BOULES = 0.25  # le lacet le plus proche d'un trou passe à 0,28 au plus près, à 0,4 d'ordinaire
ECHELLE_ETOILE = 1.0   # une petite étoile, sans pied (posée juste au-dessus du clou)
MARGE_LED = 0.2             # la guirlande de LED fait le tour du plateau, un peu en dehors
DISTANCE_MIROIR = 6.0       # distance de l'étoile au miroir
COTE_MIROIR = 6.0           # demi-côté du miroir
HAUTEUR_ETOILE = 0.85   # hauteur de son centre au-dessus du plateau (les personnages montent à 0,5)
TOURS_ETOILE = 1             # tours de l'étoile sur elle-même pendant le film (un nombre entier : le film boucle)
TOURS_BOULES = 2             # tours des grosses boules, du père Noël et du lutin
ARC_LAMPE = 65.0             # la lampe braquée sur l'étoile va de -ARC_LAMPE à +ARC_LAMPE degrés, puis revient
RAYON_ARC = 5.0              # rayon de cet arc de cercle autour de l'étoile
ORDRE_DES_BOULES = [0, 7, 3, 9, 5, 12, 1, 10, 6, 13, 2, 8, 4, 11]   # deux voisines ne se ressemblent jamais
ORDRE_DES_PERSONNAGES = ["lutin", "renne", "renne", "traineau", "pere_noel", "cadeau_rouge", "lutin", "cadeau_bleu", "pere_noel",
                         "cadeau_vert", "renne", "cadeau_violet"]


# ---------------------------------------------------------------- nœuds de géométrie

def groupe_sequence(nom: str, sources: list, tan_objet, tournent: tuple = (), tours: float = 0.0, fin: int = 2, ame=None, ecarte=None, pas: float = 0.0):
    """maillage des objets du lacet (voir scene_bijoux.courbe_de_lacet) -> une instance par sommet, l'axe x de l'objet suivant la tangente ;
    l'instance numéro i est sources[i mod len(sources)] : les objets se suivent dans l'ordre de la liste (un nouveau-né prend le numéro suivant).
    Sans [tan_objet] (la guirlande de LED du bord) : l'entrée est une courbe, une instance toutes les [pas], et [ame] est un fil le long de la courbe"""
    g = bpy.data.node_groups.new(nom, "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n, liens = g.nodes, g.links
    entree, sortie = n.new("NodeGroupInput"), n.new("NodeGroupOutput")
    if tan_objet is not None:
        points, (tangente_champ, taille, present) = entree.outputs[0], sb.entrees_des_objets(g, tan_objet)
    else:
        resample = n.new("GeometryNodeResampleCurve")
        resample.inputs["Mode"].default_value = "Length"
        resample.inputs["Length"].default_value = pas
        liens.new(entree.outputs[0], resample.inputs["Curve"])
        points, taille, present = resample.outputs["Curve"], None, None
        tangente_champ = n.new("GeometryNodeInputTangent").outputs[0]
    classe = "FunctionNodeAlignRotationToVector" if hasattr(bpy.types, "FunctionNodeAlignRotationToVector") else "FunctionNodeAlignEulerToVector"
    aligne = n.new(classe)
    aligne.axis, aligne.pivot_axis = "X", "Z"
    liens.new(tangente_champ, aligne.inputs["Vector"])
    echelle = None
    if ecarte:   # (u, v, rayon) : les objets à moins de [rayon] du clou ne sont pas dessinés (ils s'empilaient au point de départ des lacets)
        cu, cv, rayon = ecarte
        position = n.new("GeometryNodeInputPosition")
        distance = n.new("ShaderNodeVectorMath")
        distance.operation = "DISTANCE"
        distance.inputs[1].default_value = (cu, cv, 0.0)
        liens.new(position.outputs[0], distance.inputs[0])
        echelle = n.new("ShaderNodeMath")   # la sélection : vrai loin du clou
        echelle.operation = "GREATER_THAN"
        echelle.inputs[1].default_value = rayon
        liens.new(distance.outputs["Value"], echelle.inputs[0])
    joint = n.new("GeometryNodeJoinGeometry")
    S = len(sources)
    indice = n.new("GeometryNodeInputIndex")
    reste = n.new("ShaderNodeMath")
    reste.operation = "MODULO"
    reste.inputs[1].default_value = float(S)
    liens.new(indice.outputs[0], reste.inputs[0])
    for s, source in enumerate(sources):
        info = n.new("GeometryNodeObjectInfo")
        info.transform_space = "ORIGINAL"
        info.inputs["Object"].default_value = source
        inst = n.new("GeometryNodeInstanceOnPoints")
        liens.new(points, inst.inputs["Points"])
        if taille is not None:
            liens.new(taille, inst.inputs["Scale"])
        liens.new(info.outputs["Geometry"], inst.inputs["Instance"])
        rotation = aligne.outputs[0]
        if s in tournent:   # cet objet tourne sur lui-même (autour de son axe vertical), chacun avec sa phase ; [tours] tours pendant le film
            temps = n.new("GeometryNodeInputSceneTime")
            avant = n.new("ShaderNodeMath")
            avant.operation = "SUBTRACT"
            avant.inputs[1].default_value = 1.0
            liens.new(temps.outputs["Frame"], avant.inputs[0])
            vitesse = n.new("ShaderNodeMath")
            vitesse.operation = "MULTIPLY"
            vitesse.inputs[1].default_value = 2 * math.pi * tours / max(1, fin - 1)
            liens.new(avant.outputs[0], vitesse.inputs[0])
            phase = n.new("ShaderNodeMath")
            phase.operation = "MULTIPLY"
            phase.inputs[1].default_value = 0.9
            liens.new(indice.outputs[0], phase.inputs[0])
            angle = n.new("ShaderNodeMath")
            angle.operation = "ADD"
            liens.new(vitesse.outputs[0], angle.inputs[0])
            liens.new(phase.outputs[0], angle.inputs[1])
            vecteur = n.new("ShaderNodeCombineXYZ")
            liens.new(angle.outputs[0], vecteur.inputs["Z"])
            tourne = n.new("FunctionNodeRotateRotation")
            tourne.rotation_space = "LOCAL"
            liens.new(aligne.outputs[0], tourne.inputs["Rotation"])
            liens.new(vecteur.outputs[0], tourne.inputs["Rotate By"])
            rotation = tourne.outputs[0]
        liens.new(rotation, inst.inputs["Rotation"])
        selection = present   # présent, loin du clou, et de cette source
        if echelle is not None and present is None:
            selection = echelle.outputs[0]
        elif echelle is not None:
            et0 = n.new("ShaderNodeMath"); et0.operation = "MULTIPLY"
            liens.new(present, et0.inputs[0]); liens.new(echelle.outputs[0], et0.inputs[1])
            selection = et0.outputs[0]
        if S == 1 and selection is not None:
            liens.new(selection, inst.inputs["Selection"])
        if S > 1:
            egal = n.new("ShaderNodeMath")
            egal.operation = "COMPARE"
            liens.new(reste.outputs[0], egal.inputs[0])
            egal.inputs[1].default_value = float(s)
            egal.inputs[2].default_value = 0.5
            et = n.new("ShaderNodeMath")
            et.operation = "MULTIPLY"
            liens.new(egal.outputs[0], et.inputs[0])
            if selection is not None:
                liens.new(selection, et.inputs[1])
            else:
                et.inputs[1].default_value = 1.0
            liens.new(et.outputs[0], inst.inputs["Selection"])
        liens.new(inst.outputs[0], joint.inputs[0])
    if ame is not None:   # (matériau, rayon) : un fil qui suit toute la courbe
        cercle = n.new("GeometryNodeCurvePrimitiveCircle")
        cercle.inputs["Resolution"].default_value = 8
        cercle.inputs["Radius"].default_value = ame[1]
        vers_maillage = n.new("GeometryNodeCurveToMesh")
        liens.new(entree.outputs[0], vers_maillage.inputs["Curve"])
        liens.new(cercle.outputs["Curve"], vers_maillage.inputs["Profile Curve"])
        materiau = n.new("GeometryNodeSetMaterial")
        materiau.inputs["Material"].default_value = ame[0]
        liens.new(vers_maillage.outputs["Mesh"], materiau.inputs["Geometry"])
        liens.new(materiau.outputs[0], joint.inputs[0])
    liens.new(joint.outputs[0], sortie.inputs[0])
    return g


# ---------------------------------------------------------------- le décor

def fin_du_film(donnees: dict) -> int:
    """la dernière image (voir scene_bijoux.main : les images de pause du début et de la fin comprises)"""
    return TENUE_DEBUT + int(math.ceil(donnees["images"][-1]["t"])) + 1 + TENUE_FIN


def tourne_sur_lui_meme(objet, donnees: dict, tours: float) -> None:
    """[tours] tours autour de l'axe z local de l'objet, d'un bout à l'autre du film (linéaire : le film boucle)"""
    objet.rotation_euler[2] = 0.0
    objet.keyframe_insert("rotation_euler", index=2, frame=1)
    objet.rotation_euler[2] = 2 * math.pi * tours
    objet.keyframe_insert("rotation_euler", index=2, frame=fin_du_film(donnees))
    anime_lineaire(objet)


def anime_lineaire(objet) -> None:
    for fc in courbes_f(objet):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"


def trace(img, rng, x, y, angle, longueur, col0, col1, haut, large: int) -> None:
    """dessine des segments (position, angle, longueur en pixels) dans [img] (hauteur, largeur, 4) : couleur de col0 à col1 le long du
    segment, hauteur [haut] en alpha ; chaque segment recouvre les précédents (algorithme du peintre)"""
    H, W = img.shape[:2]
    M = int(longueur.max() / 0.8) + 2
    t = np.linspace(0.0, 1.0, M, dtype=np.float32)[None, :]
    px = x[:, None] + np.cos(angle)[:, None] * longueur[:, None] * t
    py = y[:, None] + np.sin(angle)[:, None] * longueur[:, None] * t
    couleur = col0[:, None, :] * (1 - t[..., None]) + col1[:, None, :] * t[..., None]
    ix, iy = np.floor(px).astype(np.int64), np.floor(py).astype(np.int64)
    valeurs = np.concatenate([couleur, np.broadcast_to(haut[:, None, None], (len(x), M, 1))], axis=2).reshape(-1, 4)
    for dy in range(-(large - 1), 2):
        for dx in range(-(large - 1), 2):
            xx, yy = (ix + dx).ravel(), (iy + dy).ravel()
            ok = (xx >= 0) & (xx < W) & (yy >= 0) & (yy < H)
            bord = 0.75 if (dx in (-(large - 1), 1) or dy in (-(large - 1), 1)) and large > 1 else 1.0   # le bord d'une aiguille est un peu plus sombre
            v = valeurs[ok]
            img[yy[ok], xx[ok]] = np.concatenate([v[:, :3] * bord, v[:, 3:]], axis=1)


def texture_de_sapin(larg: float, haut: float, chemin: Path, centres: list, px_par_unite: float = 270.0, graine: int = 11) -> Path:
    """le lit d'aiguilles de sapin : un PNG (couleur en RVB, relief en alpha) dessiné ici, sans le moindre objet de plus dans la scène.
    Une couche sombre au fond, des brindilles, puis des gerbes de trois aiguilles qui divergent, de plus en plus claires ; chacune
    recouvre les précédentes, le relief suit cet ordre, et des éclats d'or finissent le tout."""
    if chemin.exists():
        return chemin
    from scipy.ndimage import gaussian_filter
    rng = np.random.default_rng(graine)
    W, H = int(larg * px_par_unite), int(haut * px_par_unite)
    img = np.zeros((H, W, 4), np.float32)
    img[..., :3] = (0.004, 0.02, 0.012)
    palette = np.array([rgb_lin(c) for c in ("#03281a", "#08492a", "#0f5c30", "#176c36", "#2a6a26", "#3c5a22")], np.float32)
    brun = np.array([rgb_lin(c) for c in ("#3a2614", "#5a3a1c", "#7a5222")], np.float32)
    n_gerbes = int(larg * haut * 1100)
    par_lot = 12000

    def gerbes(n, sombre, h_debut, h_fin):
        for debut in range(0, n, par_lot):
            m = min(par_lot, n - debut)
            hh = np.linspace(h_debut, h_fin, m, dtype=np.float32)          # plus tard = plus haut
            x, y = rng.uniform(0, W, m), rng.uniform(0, H, m)
            ang0 = rng.uniform(0, 2 * np.pi, m)
            echelle = rng.uniform(0.7, 1.4, m)
            teinte = palette[rng.integers(0, len(palette), m)]
            teinte = np.where(rng.random((m, 1)) < 0.06, brun[rng.integers(0, len(brun), m)], teinte)   # quelques aiguilles sèches
            for ecart, lon in ((-0.24, 0.36), (0.0, 0.46), (0.24, 0.38)):
                L = (lon * echelle * px_par_unite).astype(np.float32)
                c0, c1 = teinte * (0.35 if sombre else 0.55), teinte * (0.8 if sombre else 1.35)
                trace(img, rng, x.astype(np.float32), y.astype(np.float32), (ang0 + ecart).astype(np.float32), L, c0.astype(np.float32),
                      c1.astype(np.float32), hh, 1 if sombre else 2)

    gerbes(int(n_gerbes * 0.45), True, 0.05, 0.4)
    m = int(larg * haut * 0.7)           # les brindilles : plus larges, par-dessus la couche sombre
    x, y = rng.uniform(0, W, m).astype(np.float32), rng.uniform(0, H, m).astype(np.float32)
    trace(img, rng, x, y, rng.uniform(0, 2 * np.pi, m).astype(np.float32), (rng.uniform(0.6, 1.1, m) * px_par_unite).astype(np.float32),
          (brun[rng.integers(0, 3, m)] * 0.6).astype(np.float32), brun[rng.integers(0, 3, m)].astype(np.float32),
          np.full(m, 0.45, np.float32), 3)
    gerbes(int(n_gerbes * 0.8), False, 0.45, 1.0)
    # des éclats d'or, très petits, avec un peu de relief
    m = int(larg * haut * 25)
    x, y = rng.uniform(0, W, m).astype(np.float32), rng.uniform(0, H, m).astype(np.float32)
    or_ = np.array(rgb_lin("#ffd24a"), np.float32)
    trace(img, rng, x, y, np.zeros(m, np.float32), np.full(m, 1.5, np.float32), np.tile(or_ * 1.6, (m, 1)), np.tile(or_ * 1.6, (m, 1)),
          np.full(m, 1.0, np.float32), 2)
    # de grandes plages un peu plus claires ou plus sombres
    ombre = gaussian_filter(rng.random((H // 8, W // 8)).astype(np.float32), 18)
    ombre = (ombre - ombre.min()) / (ombre.max() - ombre.min())
    ombre = np.repeat(np.repeat(0.7 + 0.6 * ombre, 8, axis=0), 8, axis=1)
    ombre = np.pad(ombre, ((0, H - ombre.shape[0]), (0, W - ombre.shape[1])), mode="edge")
    img[..., :3] *= ombre[..., None]
    # de la neige dans les quatre coins du cadre (centres : leurs positions sur le plateau, voir coins_du_cadre) : des congères aux bords
    # irréguliers, blanc bleuté un peu pailleté, en relief (l'alpha monte) ; elles débordent du plateau, la caméra basse n'en voit que les coins du cadre
    y1 = DECALAGE_FOND + haut / 2
    neige = np.array(rgb_lin("#e9f0f8"), np.float32)
    R = 2.8
    for cu, cv in centres:
        if True:
            c0, c1 = max(0, int((cu + larg / 2 - R) * px_par_unite)), min(W, int((cu + larg / 2 + R) * px_par_unite))
            r0, r1 = max(0, int((y1 - (cv + R)) * px_par_unite)), min(H, int((y1 - (cv - R)) * px_par_unite))
            uu = -larg / 2 + np.arange(c0, c1) / px_par_unite
            vv = y1 - np.arange(r0, r1) / px_par_unite
            d = np.hypot(uu[None, :] - cu, vv[:, None] - cv)
            bruit = gaussian_filter(rng.random((r1 - r0, c1 - c0)).astype(np.float32), 14)
            bruit = (bruit - bruit.min()) / (bruit.max() - bruit.min())
            m = np.clip((np.exp(-(d / 1.4) ** 2) * 1.3 + (bruit - 0.5) * 1.0 - 0.4) * 3.0, 0.0, 1.0) * np.clip((R - d) / 0.8, 0.0, 1.0)
            m = np.minimum(gaussian_filter(m, 3), 0.9)   # jamais un blanc plat : on devine les aiguilles dessous
            creux = gaussian_filter(rng.random(m.shape).astype(np.float32), 6)
            creux = (creux - creux.min()) / (creux.max() - creux.min())
            gros = gaussian_filter(rng.random(m.shape).astype(np.float32), 22)
            gros = (gros - gros.min()) / (gros.max() - gros.min())
            haut_neige = 0.55 * creux + 0.45 * gros                                  # le relief de la neige : des bosses douces, des rides
            gy, gx = np.gradient(gaussian_filter(haut_neige, 2.0))
            relief = np.clip(-(gx * 0.7 + gy * 0.7) * 38.0, -0.5, 0.5)               # ombrage tiré du relief (lumière venant du haut à gauche), ombres bleutées
            brillant = np.clip(0.80 + 0.16 * haut_neige + 0.35 * relief, 0.45, 1.0) + 0.04 * rng.random(m.shape).astype(np.float32)
            boite = img[r0:r1, c0:c1]
            boite[..., :3] = boite[..., :3] * (1 - m[..., None]) + neige * brillant[..., None] * m[..., None]
            boite[..., 3] = boite[..., 3] * (1 - m) + (0.05 + 0.95 * haut_neige) * m   # le relief monte avec la neige (alpha = hauteur)
    img = np.clip(img, 0.0, 1.0)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    image = bpy.data.images.new("aiguilles_ecrite", W, H, alpha=True)
    image.colorspace_settings.name = "Non-Color"   # les octets du PNG sont écrits tels quels (ce sont des valeurs sRGB)
    image.alpha_mode = "CHANNEL_PACKED"
    image.pixels.foreach_set(img[::-1].ravel())     # Blender compte les lignes depuis le bas
    image.filepath_raw = str(chemin)
    image.file_format = "PNG"
    image.save()
    bpy.data.images.remove(image)
    return chemin


def rgb_lin(c: str) -> tuple:
    """couleur hexadécimale sRGB -> linéaire (les pixels du PNG sont en sRGB : on écrit donc la valeur sRGB, voir texture_de_sapin)"""
    return tuple(int(c[i:i + 2], 16) / 255 for i in (1, 3, 5))


def coins_du_cadre(donnees: dict, rentre: float = 0.6, aspect: float = 1080 / 1920) -> list:
    """les quatre coins du cadre vertical, projetés sur le plateau (u, v), ramenés de [rentre] vers le centre : là où la neige doit se voir"""
    c, pl = donnees["camera"], donnees["plateau"]
    az, el, d = math.radians(c["azimut"]), math.radians(c["elevation"]), c["distance"]
    oeil = np.array(sb.vers_blender((d * math.cos(el) * math.sin(az), d * math.sin(el), d * math.cos(el) * math.cos(az))))
    avant = -oeil / np.linalg.norm(oeil)
    droite = np.cross(avant, [0, 0, 1.0]); droite /= np.linalg.norm(droite)
    haut = np.cross(droite, avant)
    U, V, N = (np.array(sb.vers_blender(pl[k])) for k in "UVN")
    th = math.tan(math.radians(c["focale"] * 0.84) / 2)
    coins = []
    for x in (-1, 1):
        for y in (-1, 1):
            r = avant + x * th * droite + y * th / aspect * haut
            p = oeil - (oeil @ N) / (r @ N) * r
            u, v = float(p @ U), float(p @ V)
            coins.append((u - np.sign(u) * rentre, v - np.sign(v - DECALAGE_FOND / 2) * rentre))
    return coins


def fond_de_sapin(donnees: dict, parent, sortie: Path) -> None:
    larg, haut = COTE_FOND
    y0, y1 = DECALAGE_FOND - haut / 2, DECALAGE_FOND + haut / 2
    sommets = [(-larg / 2, y0, -0.01), (larg / 2, y0, -0.01), (larg / 2, y1, -0.01), (-larg / 2, y1, -0.01)]
    fichier = texture_de_sapin(larg, haut, sortie / f"texture_sapin_{larg:g}x{haut:g}_neige_cadre5.png",
                              coins_du_cadre(donnees))   # la taille dans le nom : une autre taille, une autre texture
    m = bpy.data.materials.new("lit_de_sapin")
    arbre, nodes, liens = noeuds(m)
    fin = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], fin.inputs["Surface"])
    coord = nodes.new("ShaderNodeTexCoord")
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(str(Path(fichier).resolve()))
    tex.image.colorspace_settings.name = "sRGB"
    tex.image.alpha_mode = "CHANNEL_PACKED"
    tex.interpolation = "Smart"
    liens.new(coord.outputs["Generated"], tex.inputs["Vector"])
    bosse = nodes.new("ShaderNodeBump")
    bosse.inputs["Strength"].default_value = 1.0
    bosse.inputs["Distance"].default_value = 0.035
    liens.new(tex.outputs["Alpha"], bosse.inputs["Height"])
    liens.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    liens.new(bosse.outputs[0], bsdf.inputs["Normal"])
    # des aiguilles vernies (reflets des petites lumières) ; la neige (les pixels clairs) reste mate
    luma = nodes.new("ShaderNodeRGBToBW")
    liens.new(tex.outputs["Color"], luma.inputs["Color"])
    rugosite = nodes.new("ShaderNodeMapRange")
    rugosite.inputs["From Min"].default_value, rugosite.inputs["From Max"].default_value = 0.5, 0.72
    rugosite.inputs["To Min"].default_value, rugosite.inputs["To Max"].default_value = 0.3, 0.85
    liens.new(luma.outputs[0], rugosite.inputs["Value"]); liens.new(rugosite.outputs[0], bsdf.inputs["Roughness"])
    reflet = nodes.new("ShaderNodeMapRange")
    reflet.inputs["From Min"].default_value, reflet.inputs["From Max"].default_value = 0.5, 0.72
    reflet.inputs["To Min"].default_value, reflet.inputs["To Max"].default_value = 0.7, 0.25
    liens.new(luma.outputs[0], reflet.inputs["Value"]); liens.new(reflet.outputs[0], bsdf.inputs["Specular IOR Level"])
    bsdf.inputs["Coat Weight"].default_value = 0.08          # un vernis léger sur les aiguilles
    bsdf.inputs["Coat Roughness"].default_value = 0.2
    sb.objet_de_maillage("fond_de_sapin", sommets, [(0, 1, 2, 3)], m, parent)


def pas_du_role(role: int, k: float) -> float:
    """l'écart entre deux objets d'un lacet, selon ce qu'il porte"""
    return (2.08 * nm.R_BOULE * k, 0.026 * k, 0.31 * k * ECHELLE_PERSONNAGES, 0.04 * k)[role]


def pas_des_lacets(donnees: dict) -> list:
    k = donnees["images"][0]["f"] / donnees["echelle"] / 0.02
    return [pas_du_role(lacet["idx"] % 4, k) for lacet in donnees["images"][0]["lacets"]]


def sources_du_role(role: int, k: float) -> tuple:
    """(objets sources dans l'ordre, pas entre deux instances, indices des sources qui tournent sur elles-mêmes) d'un lacet, selon ce qu'il porte"""
    if role == 0:
        return [nm.boule_de_noel(v).objet(f"boule_{v}", k) for v in ORDRE_DES_BOULES], 2.08 * nm.R_BOULE * k, ()
    if role == 1:
        return [nm.touffe_doree(v).objet(f"touffe_doree_{v}", k) for v in range(4)], 0.026 * k, ()
    if role == 2:
        faits = {"lutin": nm.lutin(), "renne": nm.renne(), "traineau": nm.traineau(), "pere_noel": nm.pere_noel(),
                 "cadeau_rouge": nm.cadeau("#c8102e", nm.OR), "cadeau_bleu": nm.cadeau("#2a5fd0", "#dcdce4"),
                 "cadeau_vert": nm.cadeau("#18803a", "#d01030"), "cadeau_violet": nm.cadeau("#7a2ab8", nm.OR)}
        objets = {nom: a.objet(f"perso_{nom}", k * ECHELLE_PERSONNAGES) for nom, a in faits.items()}
        tournent = tuple(i for i, nom in enumerate(ORDRE_DES_PERSONNAGES) if nom in ("pere_noel", "lutin"))
        return [objets[nom] for nom in ORDRE_DES_PERSONNAGES], 0.31 * k * ECHELLE_PERSONNAGES, tournent
    return [nm.paillettes_argent(v).objet(f"paillettes_{v}", k) for v in range(3)], 0.04 * k, ()


def boules_des_trous(donnees: dict, parent, k: float) -> None:
    images = donnees["images"]
    debut = 1 + TENUE_DEBUT
    for t in images[0]["trous"]:
        ident = t["id"]
        vide = bpy.data.objects.new(f"trou_{ident}", None)
        bpy.context.scene.collection.objects.link(vide)
        vide.parent = parent
        boule = nm.grosse_boule(ident, RAYON_GROSSES_BOULES * k).objet(f"grosse_boule_{ident}", 1.0, parent=vide, cache=False)
        tourne_sur_lui_meme(boule, donnees, TOURS_BOULES * (1 if ident % 2 == 0 else -1))   # deux dans un sens, deux dans l'autre
        for im in images:
            tr = next(x for x in im["trous"] if x["id"] == ident)
            vide.location = (tr["u"], tr["v"], 0.0)
            vide.keyframe_insert("location", frame=debut + im["t"])
        anime_lineaire(vide)


def miroir_au_dessus(centre, pos_cam, N, scene_centre) -> None:
    """un grand miroir au-dessus de la scène, placé là où l'étoile renvoie le regard de la caméra et incliné pour le renvoyer sur la scène :
    la scène se reflète sur l'étoile. Invisible de la caméra, et sans ombre (il ne cache pas les lampes)"""
    d = (centre - pos_cam).normalized()
    r = d - 2 * d.dot(N) * N                      # le rayon renvoyé par une facette parallèle au plateau
    milieu = centre + r * DISTANCE_MIROIR
    vers_scene = (scene_centre - milieu).normalized()
    normale = (vers_scene - r).normalized()       # la normale qui renvoie r vers la scène
    sommets = [(-COTE_MIROIR, -COTE_MIROIR, 0.0), (COTE_MIROIR, -COTE_MIROIR, 0.0), (COTE_MIROIR, COTE_MIROIR, 0.0), (-COTE_MIROIR, COTE_MIROIR, 0.0)]
    glace = sb.principled("miroir", "#ffffff", Metallic=1.0, Roughness=0.0)[0]
    o = sb.objet_de_maillage("miroir", sommets, [(0, 1, 2, 3)], glace)
    o.matrix_world = mathutils.Matrix.Translation(milieu) @ normale.to_track_quat("Z", "Y").to_matrix().to_4x4()
    o.visible_camera = bool(os.environ.get("NOEL_MIROIR_VISIBLE"))   # (essai : le rendre visible pour le régler)
    o.visible_shadow = False
    print("miroir :", tuple(round(x, 2) for x in milieu), "normale", tuple(round(x, 2) for x in normale), "r", tuple(round(x, 2) for x in r))


def lampe_en_arc(donnees: dict, centre) -> None:
    """un projecteur braqué sur l'étoile, qui va et vient en arc de cercle au-dessus de la scène (dans le plan vertical qui regarde la caméra)"""
    cible = bpy.data.objects.new("cible_etoile", None)
    bpy.context.scene.collection.objects.link(cible)
    cible.location = centre
    pivot = bpy.data.objects.new("pivot_projecteur", None)
    bpy.context.scene.collection.objects.link(pivot)
    pivot.location = centre
    projo = bpy.data.lights.new("projecteur_etoile", "SPOT")
    projo.energy = 1500.0
    projo.spot_size = math.radians(24)
    projo.spot_blend = 0.45
    projo.color = (1.0, 0.95, 0.85)
    projo.shadow_soft_size = 0.1
    o = bpy.data.objects.new("projecteur_etoile", projo)
    bpy.context.scene.collection.objects.link(o)
    o.parent = pivot
    o.location = (0.0, 0.0, RAYON_ARC)
    suit = o.constraints.new("TRACK_TO")
    suit.target = cible
    suit.track_axis = "TRACK_NEGATIVE_Z"
    suit.up_axis = "UP_Y"
    fin = fin_du_film(donnees)
    for image, angle in ((1, -ARC_LAMPE), ((1 + fin) // 2, ARC_LAMPE), (fin, -ARC_LAMPE)):   # aller, puis retour : le film boucle
        pivot.rotation_euler[1] = math.radians(angle)
        pivot.keyframe_insert("rotation_euler", index=1, frame=image)


def etoile_du_sapin(donnees: dict, parent, k: float) -> None:
    """l'étoile est parallèle au plateau (la pointe vers le haut du plateau), sur un long pied perpendiculaire au plateau ; son centre est sur
    le rayon de la caméra qui passe par le clou, à HAUTEUR_ETOILE au-dessus du plateau : vue de la caméra, elle recouvre le départ des lacets.
    Elle tourne sur elle-même, reflète la scène (miroir au-dessus) et un projecteur la balaie en arc de cercle."""
    pl, cam = donnees["plateau"], donnees["camera"]
    U, V, N = (mathutils.Vector(sb.vers_blender(pl[c])) for c in "UVN")
    az, el, d = math.radians(cam["azimut"]), math.radians(cam["elevation"]), cam["distance"]
    pos_cam = mathutils.Vector(sb.vers_blender((d * math.cos(el) * math.sin(az), d * math.sin(el), d * math.cos(el) * math.cos(az))))
    haut = HAUTEUR_ETOILE * k
    rotation = mathutils.Matrix.Identity(4)
    for col, vec in enumerate((U, V, N)):      # le repère du plateau : x = U, y = V (haut du plateau), z = normale
        for lig in range(3):
            rotation[lig][col] = vec[lig]
    for n, (u, v) in enumerate(donnees["images"][0]["clous"]):
        clou = u * U + v * V
        vers_cam = (pos_cam - clou).normalized()
        centre = clou + vers_cam * (haut / vers_cam.dot(N))
        base = centre - N * haut                # le pied de l'étoile, perpendiculaire au plateau
        # plus d'étoile (retirée à la demande de l'utilisateur) : la calotte dorée du clou reçoit seule le miroir, le projecteur en arc et les éclats
        miroir_au_dessus(centre, pos_cam, N, mathutils.Vector((0.0, 0.0, 0.0)))
        lampe_en_arc(donnees, centre)
        # de petites lampes vives autour de l'étoile : chacune allume une facette différente (des éclats, pas un aplat)
        for j, (dx, dy, dz, couleur, energie) in enumerate(((-1.4, 0.6, 1.2, (1.0, 0.95, 0.85), 90.0), (1.5, 0.9, 1.0, (0.85, 0.92, 1.0), 90.0),
                                                            (0.1, -1.6, 1.1, (1.0, 0.8, 0.5), 70.0), (0.0, 0.0, 1.8, (1.0, 1.0, 1.0), 120.0))):
            lampe = bpy.data.lights.new(f"eclat_etoile_{n + 1}_{j}", "POINT")
            lampe.energy = energie * k
            lampe.color = couleur
            lampe.shadow_soft_size = 0.04
            ol = bpy.data.objects.new(f"eclat_etoile_{n + 1}_{j}", lampe)
            bpy.context.scene.collection.objects.link(ol)
            ol.location = centre + dx * U + dy * V + dz * N


def rectangle_arrondi(a: float, b: float, rayon: float, n: int = 480) -> list:
    """n points régulièrement espacés d'un rectangle de demi-côtés a et b aux coins arrondis, de z = 0"""
    pas = 2 * math.pi * rayon / 4
    morceaux = []
    for (cx, cy, debut) in ((a - rayon, b - rayon, 0.0), (-(a - rayon), b - rayon, 90.0), (-(a - rayon), -(b - rayon), 180.0), (a - rayon, -(b - rayon), 270.0)):
        for i in range(30):
            t = math.radians(debut + 90.0 * i / 29)
            morceaux.append((cx + rayon * math.cos(t), cy + rayon * math.sin(t)))
    pts = np.array(morceaux + [morceaux[0]])
    from scene_tubes import reechantillonne
    return reechantillonne(pts, n + 1)[:-1]


def guirlande_de_led(donnees: dict, parent, k: float) -> None:
    """une guirlande de LED qui clignote (quatre couleurs, chacune sa phase) autour du plateau du banc : un fil et des ampoules"""
    pl = donnees["plateau"]
    fin = fin_du_film(donnees)
    pts = rectangle_arrondi(pl["largeur"] / 2 + MARGE_LED, pl["hauteur"] / 2 + MARGE_LED, 0.7)
    courbe = bpy.data.curves.new("guirlande_led", "CURVE")
    courbe.dimensions = "3D"
    spline = courbe.splines.new("POLY")
    spline.points.add(len(pts) - 1)
    spline.use_cyclic_u = True
    for pt, (x, y) in zip(spline.points, pts):
        pt.co = (x, y, 0.02, 1.0)
    objet = bpy.data.objects.new("guirlande_led", courbe)
    bpy.context.scene.collection.objects.link(objet)
    objet.parent = parent
    sources = [nm.ampoule(v, fin).objet(f"ampoule_{v}", k) for v in range(4)]
    fil = (nm.mat("fil_led", "#0c2a14", Roughness=0.5), 0.014 * k)
    mod = objet.modifiers.new("ampoules", "NODES")
    mod.node_group = groupe_sequence("guirlande_led", sources, None, ame=fil, pas=0.34 * k)


def construit_noel(donnees: dict, parent, sortie: Path) -> None:
    nm.MATERIAUX.clear()
    images = donnees["images"]
    k = images[0]["f"] / donnees["echelle"] / 0.02   # la taille des objets suit le facteur f du banc
    fond_de_sapin(donnees, parent, sortie)
    for i, lacet in enumerate(images[0]["lacets"]):
        sources, _, tournent = sources_du_role(lacet["idx"] % 4, k)
        cu, cv = images[0]["clous"][0]
        sb.courbe_de_lacet(i, donnees, parent, lambda tan, i=i, sources=sources, tournent=tournent, lacet=lacet: groupe_sequence(
            f"sequence_{i + 1}", sources, tan, tournent, TOURS_BOULES, fin_du_film(donnees), ecarte=(cu, cv, 0.8 * k) if lacet["idx"] % 4 == 2 else None))   # le lacet des sujets : pas ceux du clou
    boules_des_trous(donnees, parent, k)
    guirlande_de_led(donnees, parent, k)
    etoile_du_sapin(donnees, parent, k)


def ciel(donnees: dict) -> None:
    """le monde de studio de scene_bijoux.py, parsemé de petites lumières colorées (une guirlande lointaine) : elles se reflètent dans
    les boules"""
    monde = bpy.context.scene.world
    nodes, liens = monde.node_tree.nodes, monde.node_tree.links
    fond = next(x for x in nodes if x.bl_idname == "ShaderNodeBackground")
    sortie = next(x for x in nodes if x.bl_idname == "ShaderNodeOutputWorld")
    for lien in list(fond.inputs["Color"].links):   # plus de dégradé sombre : un ciel clair et chaud partout, où les métaux se reflètent
        liens.remove(lien)
    fond.inputs["Color"].default_value = (0.62, 0.58, 0.55, 1.0)
    fond.inputs["Strength"].default_value = 1.1
    coord = nodes.new("ShaderNodeTexCoord")
    voro = nodes.new("ShaderNodeTexVoronoi")
    voro.voronoi_dimensions = "3D"
    voro.inputs["Scale"].default_value = 9.0
    liens.new(coord.outputs["Generated"], voro.inputs["Vector"])
    masque = rampe(nodes, [(0.0, "#ffffff"), (0.06, "#000000")])
    masque.color_ramp.interpolation = "CONSTANT"
    liens.new(voro.outputs["Distance"], masque.inputs[0])
    couleur = nodes.new("ShaderNodeVectorMath")
    couleur.operation = "MULTIPLY"
    liens.new(voro.outputs["Color"], couleur.inputs[0])
    liens.new(masque.outputs[0], couleur.inputs[1])
    lumieres = nodes.new("ShaderNodeBackground")
    lumieres.inputs["Strength"].default_value = 30.0
    liens.new(couleur.outputs[0], lumieres.inputs[0])
    somme = nodes.new("ShaderNodeAddShader")
    liens.new(fond.outputs[0], somme.inputs[0])
    liens.new(lumieres.outputs[0], somme.inputs[1])
    liens.new(somme.outputs[0], sortie.inputs[0])
    bpy.context.scene.render.use_persistent_data = True   # un film : on garde les aiguilles en mémoire d'une image à l'autre


if __name__ == "__main__":
    sb.main(construit_noel, ciel, "noel", pas_des_lacets)
