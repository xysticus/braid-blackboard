"""Les bijoux sur leur présentoir de velours : une scène Blender (Cycles) faite de la scène enregistrée par le banc 3D (etude/bijoux3d/,
bouton « enregistrer la scène pour Blender » → etude/bijoux3d/sortie/scene.json), comme scene_tubes.py l'est du film des lacets.

Le collier de perles (ou les chaînettes d'or) est posé sur un plateau de velours incliné, le fermoir (le clou) en haut ; les trous ne sont pas
figurés (ni épingle ni perle). La caméra, la lumière, l'inclinaison et la couleur du velours sont ceux du banc.
Tout est construit dans le repère du plateau (x vers la droite, y vers le haut du plateau, z sa normale), sous un objet vide « plateau » qui
porte l'inclinaison. Chaque lacet est une courbe à nombre de points fixe, une clé de forme par image enregistrée (comme les tubes) ; un
nœud de géométrie (Resample Curve en longueur, puis Instance on Points aligné sur la tangente) y répartit les perles ou les maillons : leur
nombre suit la longueur du lacet.

Usage (Blender 5, depuis WSL le Blender de Windows : voir etude/bijoux3d/README.md ; formats hd, ecran, carre, vertical) :
  blender -b -P etude/blender/scene_bijoux.py -- etude/bijoux3d/sortie/scene.json etude/bijoux3d/sortie/ [--image N | --film] [--qualite …] [--format …]
Sans --image ni --film : la scène seule (sortie/bijoux_<bijou>_<mot>.blend). --image N : la N-ième image enregistrée (1 = la première).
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

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import mathutils
import objets_portes
from scene_tubes import (FORMATS, IMAGES_PAR_SECONDE, QUALITES, TENUE_DEBUT, TENUE_FIN, assemble, configure_rendu, courbes_f, noeuds, rampe, reechantillonne, rgb,
                         vues_en_camera)

NB_POINTS = 600   # points d'une courbe de lacet (fixe d'une image à l'autre)
ECHELLE_BLENDER = 1.0   # une unité du banc = une unité Blender


def vers_blender(v) -> tuple:
    """repère WebGL du banc (y en haut, z vers la caméra) -> Blender (z en haut, y vers le fond)"""
    return (v[0], -v[2], v[1])


# ---------------------------------------------------------------- matériaux

def principled(nom: str, couleur: str, **entrees):
    m = bpy.data.materials.new(nom)
    arbre, nodes, liens = noeuds(m)
    sortie = nodes.new("ShaderNodeOutputMaterial"); bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    liens.new(bsdf.outputs[0], sortie.inputs["Surface"])
    bsdf.inputs["Base Color"].default_value = (*rgb(couleur), 1)
    for k, v in entrees.items():
        k = k.replace("_", " ")
        if k.endswith("couleur"):
            bsdf.inputs[k.replace(" couleur", "")].default_value = (*rgb(v), 1)
        else:
            bsdf.inputs[k].default_value = v
    return m, bsdf, nodes, liens


def materiau_velours(couleur: str):
    """du velours : un grain fin en relief, et le lustre des poils qui accroche la lumière rasante (Sheen)"""
    m, bsdf, nodes, liens = principled("velours", couleur, Roughness=0.85)
    clair = [min(1.0, c * 0.5 + 0.2) for c in rgb(couleur)]
    for nom, val in (("Sheen Weight", 0.6), ("Sheen Roughness", 0.4), ("Specular IOR Level", 0.15)):
        bsdf.inputs[nom].default_value = val
    bsdf.inputs["Sheen Tint"].default_value = (*clair, 1)
    bruit = nodes.new("ShaderNodeTexNoise"); bruit.inputs["Scale"].default_value = 900.0; bruit.inputs["Detail"].default_value = 3.0
    bosse = nodes.new("ShaderNodeBump"); bosse.inputs["Strength"].default_value = 0.25; bosse.inputs["Distance"].default_value = 0.004
    liens.new(bruit.outputs["Fac"], bosse.inputs["Height"]); liens.new(bosse.outputs[0], bsdf.inputs["Normal"])
    # le velours s'éclaircit en frôlant (lustre) : un mélange selon l'angle de vue
    poids = nodes.new("ShaderNodeLayerWeight"); poids.inputs["Blend"].default_value = 0.35
    rampe_ = rampe(nodes, [(0.0, couleur), (1.0, "#" + "".join(f"{int(min(1, (c ** (1 / 2.2)) * 1.3 + 0.02) * 255):02x}" for c in rgb(couleur)))])
    liens.new(poids.outputs["Facing"], rampe_.inputs[0]); liens.new(rampe_.outputs[0], bsdf.inputs["Base Color"])
    return m


def materiau_perle(couleur: str):
    m, bsdf, *_ = principled("perle", couleur, Roughness=0.22)
    bsdf.inputs["Coat Weight"].default_value = 0.5
    bsdf.inputs["Coat Roughness"].default_value = 0.05
    bsdf.inputs["Sheen Weight"].default_value = 0.15
    return m


def materiau_or(couleur: str = "#d4af37"):
    m, bsdf, *_ = principled("or_" + couleur[1:], couleur, Metallic=1.0, Roughness=0.14)
    return m


# ---------------------------------------------------------------- maillages

def maillon(a: float, b: float, rt: float, plan: str, centre: tuple, nu: int = 64, nv: int = 14):
    """un tube de rayon rt le long d'une ellipse de demi-axes a (en x) et b, dans le plan xy ou xz ; (sommets, faces)"""
    pts = []
    for i in range(nu):
        u = 2 * math.pi * i / nu
        px, py = a * math.cos(u), b * math.sin(u)
        ln = math.hypot(b * math.cos(u), a * math.sin(u))
        nx, ny = b * math.cos(u) / ln, a * math.sin(u) / ln
        for j in range(nv):
            w = 2 * math.pi * j / nv
            c, s = math.cos(w), math.sin(w)
            qx, qy, qz = px + rt * c * nx, py + rt * c * ny, rt * s   # qz : l'épaisseur du tube, hors du plan de l'ellipse
            pts.append((qx, qy, qz) if plan == "xy" else (qx, qz, qy))
    faces = [(i * nv + j, i * nv + (j + 1) % nv, ((i + 1) % nu) * nv + (j + 1) % nv, ((i + 1) % nu) * nv + j) for i in range(nu) for j in range(nv)]
    return [(x + centre[0], y + centre[1], z + centre[2]) for x, y, z in pts], faces


def objet_de_maillage(nom: str, sommets: list, faces: list, materiau, parent=None, cache: bool = False):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(sommets, [], faces)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(materiau)
    if parent is not None:
        o.parent = parent
    if cache:
        o.hide_render = True
        o.hide_viewport = True
    return o


def objet_primitive(fabrique, nom: str, materiau, parent=None, **kw):
    fabrique(**kw)
    o = bpy.context.active_object
    o.name = nom
    o.data.materials.append(materiau)
    bpy.ops.object.shade_smooth()
    if parent is not None:
        o.parent = parent
    return o


# ---------------------------------------------------------------- les lacets : une courbe, un nœud de géométrie

def entrees_des_objets(g, tan_objet):
    """les champs des objets portés par le lacet (voir objets_portes.py) : le maillage « tangentes » du lacet donne, au sommet de même indice que
    le point, la tangente (x, y) et l'échelle (z : 0 absent, 1 présent). Rend (tangente, échelle en vecteur, présent)"""
    n, liens = g.nodes, g.links
    info = n.new("GeometryNodeObjectInfo"); info.transform_space = "ORIGINAL"; info.inputs["Object"].default_value = tan_objet
    position = n.new("GeometryNodeInputPosition")
    indice = n.new("GeometryNodeInputIndex")
    echantillon = n.new("GeometryNodeSampleIndex"); echantillon.data_type = "FLOAT_VECTOR"; echantillon.domain = "POINT"
    liens.new(info.outputs["Geometry"], echantillon.inputs["Geometry"])
    liens.new(position.outputs[0], next(x for x in echantillon.inputs if x.name == "Value" and x.enabled))
    liens.new(indice.outputs[0], echantillon.inputs["Index"])
    separe = n.new("ShaderNodeSeparateXYZ")
    liens.new(next(x for x in echantillon.outputs if x.name == "Value" and x.enabled), separe.inputs[0])
    tangente = n.new("ShaderNodeCombineXYZ")
    liens.new(separe.outputs["X"], tangente.inputs["X"]); liens.new(separe.outputs["Y"], tangente.inputs["Y"])
    taille = n.new("ShaderNodeCombineXYZ")
    for axe in "XYZ":
        liens.new(separe.outputs["Z"], taille.inputs[axe])
    present = n.new("ShaderNodeMath"); present.operation = "GREATER_THAN"; present.inputs[1].default_value = 0.01
    liens.new(separe.outputs["Z"], present.inputs[0])
    return tangente.outputs[0], taille.outputs[0], present.outputs[0]


def groupe_de_repartition(nom: str, source, tan_objet):
    """maillage des objets du lacet -> instances de [source] posées sur chacun, l'axe x de la source suivant la tangente (rotation autour de z)"""
    g = bpy.data.node_groups.new(nom, "GeometryNodeTree")
    g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    n, liens = g.nodes, g.links
    entree = n.new("NodeGroupInput"); sortie = n.new("NodeGroupOutput")
    info = n.new("GeometryNodeObjectInfo"); info.transform_space = "ORIGINAL"; info.inputs["Object"].default_value = source
    inst = n.new("GeometryNodeInstanceOnPoints")
    tangente, taille, present = entrees_des_objets(g, tan_objet)
    classe = "FunctionNodeAlignRotationToVector" if hasattr(bpy.types, "FunctionNodeAlignRotationToVector") else "FunctionNodeAlignEulerToVector"
    aligne = n.new(classe)
    aligne.axis = "X"; aligne.pivot_axis = "Z"
    liens.new(entree.outputs[0], inst.inputs["Points"])
    liens.new(info.outputs["Geometry"], inst.inputs["Instance"])
    liens.new(tangente, aligne.inputs["Vector"])
    liens.new(aligne.outputs[0], inst.inputs["Rotation"])
    liens.new(taille, inst.inputs["Scale"])
    liens.new(present, inst.inputs["Selection"])
    liens.new(inst.outputs[0], sortie.inputs[0])
    return g


def cles_de_formes(objet, formes: np.ndarray, donnees: dict) -> None:
    """une clé de forme absolue par image enregistrée (formes : (images, points, 3)), jouées par eval_time à l'instant « t » de chaque image"""
    debut = 1 + TENUE_DEBUT
    objet.shape_key_add(name="image_1", from_mix=False)
    cles = objet.data.shape_keys
    cles.use_relative = False
    for k in range(1, len(formes)):
        cle = objet.shape_key_add(name=f"image_{k + 1}", from_mix=False)
        cle.data.foreach_set("co", formes[k].ravel())
    for cle in cles.key_blocks:
        cle.interpolation = "KEY_LINEAR"
    for k, im in enumerate(donnees["images"]):   # l'image k du film est à debut + t ; les clés sont à pas_images images l'une de l'autre
        cles.eval_time = cles.key_blocks[k].frame
        cles.keyframe_insert("eval_time", frame=debut + im["t"])
    for fc in courbes_f(cles):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"


def courbe_de_lacet(i: int, donnees: dict, parent, fabrique):
    """les objets du lacet i : un maillage de points (un par objet, jamais rendu) qui porte le nœud de géométrie [fabrique](objet des tangentes),
    et un maillage « tangentes » de même nombre de sommets (tangente en x et y, échelle en z). Une clé de forme par image enregistrée.
    Les objets sont portés par le mouvement du lacet (objets_portes.py), ils ne glissent pas le long de lui."""
    r = donnees["_portes"][i]
    M, T = r["nombre"], len(donnees["images"])
    posn = np.concatenate([r["pos"], np.zeros((M, T, 1))], axis=2).transpose(1, 0, 2)
    tang = np.concatenate([r["tan"], r["echelle"][:, :, None]], axis=2).transpose(1, 0, 2)
    objets = []
    for nom, formes in (("tangentes", tang), ("objets", posn)):
        maillage = bpy.data.meshes.new(f"{nom}_{i + 1}")
        maillage.from_pydata(formes[0].tolist(), [], [])
        objet = bpy.data.objects.new(f"{nom}_{i + 1}", maillage)
        bpy.context.scene.collection.objects.link(objet)
        objet.parent = parent
        objets.append(objet)
        cles_de_formes(objet, formes, donnees)
    mod = objets[1].modifiers.new("repartition", "NODES")
    mod.node_group = fabrique(objets[0])
    return objets[1]


def construit_lacets(donnees: dict, parent, perles: bool) -> None:
    images = donnees["images"]
    couleurs = donnees["couleurs"]["perles" if perles else "ors"]
    f = images[0]["f"] / donnees["echelle"]   # la taille des objets (en unités) ne change pas au fil du film
    n_lacets = len(images[0]["lacets"])
    debut, pas_images = 1 + TENUE_DEBUT, donnees["pas_images"]
    for i in range(n_lacets):
        idx = images[0]["lacets"][i]["idx"]
        coul = couleurs[idx % len(couleurs)]
        if perles:
            r = 3.3 * f
            sommets, faces = None, None
            bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=(0, 0, 0))
            source = bpy.context.active_object
            source.data.transform(mathutils.Matrix.Translation((0, 0, r)))   # la perle repose sur le velours : sa géométrie est posée dans son propre repère (Object Info, espace ORIGINAL, ignore la position de l'objet)
            source.name = f"perle_{i + 1}"; source.data.materials.append(materiau_perle(coul)); bpy.ops.object.shade_smooth()
            source.hide_render = True; source.hide_viewport = True
        else:
            pas_m = 6.0 * f
            a, b, rt = 0.8 * pas_m, 0.42 * pas_m, 0.13 * pas_m   # vérifié : ni deux maillons de même sorte qui se touchent, ni un maillon à plat qui coupe son voisin de chant
            s1, f1 = maillon(a, b, rt, "xy", (0, 0, 3.2 * rt))        # à plat, posé sur les barres basses des maillons de chant voisins (le bout du maillon passe dans leur trou)
            s2, f2 = maillon(a, b, rt, "xz", (pas_m, 0, b + rt))        # de chant, sa barre basse sur le velours ; ses bouts passent dans les trous des maillons à plat
            source = objet_de_maillage(f"maillons_{i + 1}", s1 + s2, f1 + [tuple(j + len(s1) for j in fa) for fa in f2], materiau_or(coul), cache=True)
        courbe_de_lacet(i, donnees, parent, lambda tan, i=i, source=source: groupe_de_repartition(f"repartition_{i + 1}", source, tan))


# ---------------------------------------------------------------- fermoir, velours, éclairage

def construit_fermoir(donnees: dict, parent) -> None:
    f = donnees["images"][0]["f"] / donnees["echelle"]
    R = 6 * f
    or_ = materiau_or()
    for n, (u, v) in enumerate(donnees["images"][0]["clous"]):
        objet_primitive(bpy.ops.mesh.primitive_torus_add, f"fermoir_anneau_{n + 1}", or_, parent, major_radius=R, minor_radius=0.26 * R,
                        major_segments=48, minor_segments=16, location=(u, v, R * 1.4), rotation=(math.pi / 2, 0, 0))
        boite = objet_primitive(bpy.ops.mesh.primitive_cube_add, f"fermoir_boite_{n + 1}", or_, parent, size=1.0, location=(u, v + R * 1.2, 0.07))
        boite.scale = (0.22, 0.16, 0.1)
        bv = boite.modifiers.new("arrondi", "BEVEL"); bv.width = 0.02; bv.segments = 3


def construit_velours(donnees: dict, parent) -> None:
    pl = donnees["plateau"]
    o = objet_primitive(bpy.ops.mesh.primitive_cube_add, "velours", materiau_velours(pl["velours"]), parent, size=1.0, location=(0, 0, -0.15))
    o.scale = (pl["largeur"], pl["hauteur"], 0.3)
    bv = o.modifiers.new("bord", "BEVEL"); bv.width = 0.05; bv.segments = 4
    # un trait de bois sombre autour du plateau : le présentoir
    cadre = bpy.data.materials.new("bois"); cadre.diffuse_color = (0.02, 0.015, 0.012, 1)


def construit_lumiere_et_camera(donnees: dict) -> None:
    cam_d, lum = donnees["camera"], donnees["lumiere"]
    scene = bpy.context.scene
    # le monde : un studio sombre, lumineux seulement vers le haut (les reflets de l'or et des perles)
    monde = bpy.data.worlds.new("studio")
    scene.world = monde
    monde.use_nodes = True
    nodes, liens = monde.node_tree.nodes, monde.node_tree.links
    nodes.clear()
    coord = nodes.new("ShaderNodeTexCoord"); sep = nodes.new("ShaderNodeSeparateXYZ")
    liens.new(coord.outputs["Generated"], sep.inputs[0])
    vers01 = nodes.new("ShaderNodeMapRange"); vers01.inputs["From Min"].default_value = -1.0; vers01.inputs["From Max"].default_value = 1.0
    liens.new(sep.outputs["Z"], vers01.inputs["Value"])
    degrade = rampe(nodes, [(0.0, "#050507"), (0.45, "#0b0b10"), (0.7, "#3a3a46"), (1.0, "#9a9aa8")])
    liens.new(vers01.outputs[0], degrade.inputs[0])
    fond = nodes.new("ShaderNodeBackground"); fond.inputs["Strength"].default_value = 0.6
    sortie = nodes.new("ShaderNodeOutputWorld")
    liens.new(degrade.outputs[0], fond.inputs[0]); liens.new(fond.outputs[0], sortie.inputs[0])
    # la lumière du banc : une lampe douce de cette direction (rapport à la caméra, comme dans la vue WebGL)
    a, h = math.radians(lum["azimut"]), math.radians(lum["hauteur"])
    vers_lampe = mathutils.Vector(vers_blender((math.cos(h) * math.sin(a), math.sin(h), math.cos(h) * math.cos(a))))
    soleil = bpy.data.lights.new("lampe", "SUN")
    soleil.energy = 4.0 * lum["intensite"]
    soleil.angle = math.radians(6)
    soleil.color = rgb("#fff1dc")
    os_ = bpy.data.objects.new("lampe", soleil)
    scene.collection.objects.link(os_)
    os_.rotation_euler = vers_lampe.normalized().to_track_quat("Z", "Y").to_euler()
    l2 = donnees.get("lumiere2")
    if l2 and l2["intensite"] > 0:   # la lumière d'appoint : plus froide, de l'autre côté
        a2, h2 = math.radians(l2["azimut"]), math.radians(l2["hauteur"])
        v2 = mathutils.Vector(vers_blender((math.cos(h2) * math.sin(a2), math.sin(h2), math.cos(h2) * math.cos(a2))))
        appoint = bpy.data.lights.new("appoint", "SUN")
        appoint.energy = 4.0 * l2["intensite"]; appoint.angle = math.radians(8); appoint.color = rgb("#d8e4ff")
        oa = bpy.data.objects.new("appoint", appoint)
        scene.collection.objects.link(oa)
        oa.rotation_euler = v2.normalized().to_track_quat("Z", "Y").to_euler()
    # une boîte à lumière au-dessus du plateau pour de beaux reflets sur les perles
    zone = bpy.data.lights.new("boite_a_lumiere", "AREA")
    zone.energy = 220.0 * lum["intensite"]; zone.shape = "RECTANGLE"; zone.size = 6; zone.size_y = 3
    oz = bpy.data.objects.new("boite_a_lumiere", zone)
    scene.collection.objects.link(oz)
    oz.location = (-2.0, -2.0, 7.0); oz.rotation_euler = (math.radians(15), math.radians(-18), 0)
    # la caméra : mêmes azimut, hauteur, distance et champ vertical que la vue du banc
    az, el, d = math.radians(cam_d["azimut"]), math.radians(cam_d["elevation"]), cam_d["distance"]
    cam = bpy.data.cameras.new("camera")
    cam.sensor_fit = "VERTICAL"
    cam.angle = math.radians(cam_d["focale"])
    cam.clip_start = 0.05
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 11.0
    cam.dof.focus_distance = d
    oc = bpy.data.objects.new("camera", cam)
    scene.collection.objects.link(oc)
    scene.camera = oc
    oc.location = vers_blender((d * math.cos(el) * math.sin(az), d * math.sin(el), d * math.cos(el) * math.cos(az)))
    cible = bpy.data.objects.new("cible", None)
    scene.collection.objects.link(cible)
    c = oc.constraints.new("TRACK_TO")
    c.target = cible; c.track_axis = "TRACK_NEGATIVE_Z"; c.up_axis = "UP_Y"


def construit_bijoux(donnees: dict, parent, sortie=None) -> None:
    construit_velours(donnees, parent)
    construit_lacets(donnees, parent, donnees["style"] == "perles")
    construit_fermoir(donnees, parent)


PAS_VISIBLE_MIN = 0.08   # sous cet écart, les objets (paillettes, touffes) forment un trait continu : leur déplacement ne saccade pas


def pas_bijoux(donnees: dict) -> list:
    """l'écart entre deux objets de chaque lacet (perles : 2,04 rayons ; chaînettes : deux maillons)"""
    f = donnees["images"][0]["f"] / donnees["echelle"]
    return [2.04 * 3.3 * f if donnees["style"] == "perles" else 12.0 * f] * len(donnees["images"][0]["lacets"])


def porte_les_objets(donnees: dict, pas: list) -> None:
    """calcule les objets portés par chaque lacet (objets_portes.py) : donnees["_portes"][i]"""
    t0 = time.time()
    donnees["_portes"] = []
    for i, p in enumerate(pas):
        formes = [objets_portes.reechantillonne(np.array(im["lacets"][i]["pts"]), NB_POINTS) for im in donnees["images"]]
        donnees["_portes"].append(objets_portes.objets_portes(formes, p, pas_visible=PAS_VISIBLE_MIN))
    print(f"objets portés par les lacets : {[r['nombre'] for r in donnees['_portes']]} objets ({time.time() - t0:.0f} s)")


def retemporise(donnees: dict, pas: list, cible: float) -> None:
    """Donne à chaque image enregistrée son instant « t » (en images du film rendu, fractionnaire). Les objets suivent le mouvement du lacet
    (objets_portes.py), mais le film calculé suit une courbe en cloche par lettre : aux pointes, ils vont encore vite (jusqu'à 2 écarts par
    image). On étire donc le temps là où ils vont vite : jamais plus de [cible] écarts par image (et jamais plus vite que le temps du banc).
    cible = 0 : le temps du banc."""
    images = donnees["images"]
    for im in images:
        im["t"] = float(im["k"])
    if cible <= 0 or len(images) < 3:
        return
    v = np.zeros(len(images) - 1)
    for r, p in zip(donnees["_portes"], pas):
        if p < PAS_VISIBLE_MIN:   # guirlande de touffes ou de paillettes : un trait continu, son glissement ne se voit pas
            continue
        v = np.maximum(v, r["vitesses"] / max(p, PAS_VISIBLE_MIN))
    v = v / np.diff([im["k"] for im in images])   # écarts par image du banc
    v = np.maximum(v, np.convolve(np.pad(v, 3, mode="edge"), np.ones(7) / 7, mode="valid"))   # on lisse vers le haut : l'allure ne change pas d'un coup
    t = 0.0
    for a in range(len(images) - 1):
        images[a]["t"] = t
        t += (images[a + 1]["k"] - images[a]["k"]) * max(1.0, v[a] / cible)
    images[-1]["t"] = t
    print(f"temps du film étiré : {images[-1]['k'] + 1} -> {int(math.ceil(t)) + 1} images (cible {cible} écarts par image)")


def configure_eevee(qualite: str) -> None:
    """EEVEE (temps réel) à la place de Cycles : lancer par « blender -b » ; réflexions et ombres par lancer de rayons à l'écran"""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    ee = scene.eevee
    echantillons = {"rapide": 32, "medium": 64, "lourd": 128}.get(qualite, 64)
    for nom, val in (("taa_render_samples", echantillons), ("use_raytracing", True), ("use_shadows", True), ("use_volumetric_shadows", False),
                     ("shadow_ray_count", 2), ("shadow_step_count", 8), ("use_fast_gi", False)):
        try:
            setattr(ee, nom, val)
        except (AttributeError, TypeError):
            print("EEVEE : réglage absent :", nom)
    try:
        ee.ray_tracing_options.resolution_scale = "1"
    except (AttributeError, TypeError):
        pass
    scene.render.use_motion_blur = False
    print("rendu EEVEE,", echantillons, "échantillons")


def main(construit=construit_bijoux, apres=None, prefixe: str = "bijoux", pas_des_lacets=pas_bijoux) -> None:
    """[construit](donnees, parent, dossier de sortie) pose le décor sous le plateau ; [apres](donnees) est appelé une fois la lumière et la caméra posées
    (scene_noel.py s'en sert pour son propre décor)"""
    ap = argparse.ArgumentParser()
    ap.add_argument("scene")
    ap.add_argument("sortie")
    ap.add_argument("--image", type=int)
    ap.add_argument("--film", action="store_true", dest="tout")
    ap.add_argument("--qualite", default="medium", choices=QUALITES)
    ap.add_argument("--format", default="hd", choices=FORMATS)
    ap.add_argument("--flou", type=float, default=0.0, help="flou de mouvement (durée d'obturation, 0,5 = la moitié d'une image) ; 0 : sans (par défaut)")
    ap.add_argument("--extrait", help="K:N : seulement N images du film, à partir de la position K du banc (pour juger la fluidité en peu de temps)")
    ap.add_argument("--moteur", default="cycles", choices=["cycles", "eevee"], help="eevee : le moteur temps réel (bien plus rapide, reflets et ombres approchés)")
    ap.add_argument("--elevation", type=float, help="hauteur de la caméra en degrés (remplace celle de la scène enregistrée ; plus petit = plus bas)")
    ap.add_argument("--cible", type=float, default=1.5, help="vitesse maximale des objets le long des lacets, en écarts par image ; 0 : le temps du banc (saccades)")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else None)   # sous « blender -b -P », les arguments suivent « -- »
    donnees = json.load(open(args.scene))
    pas = pas_des_lacets(donnees)
    porte_les_objets(donnees, pas)
    retemporise(donnees, pas, args.cible)
    mot = "_".join(str(x) for x in donnees["mot"])
    nom = f"bijoux_{donnees['style']}_{mot}" if prefixe == "bijoux" else f"{prefixe}_{mot}"
    if args.elevation is not None:
        donnees["camera"]["elevation"] = args.elevation
        nom += f"_cam{args.elevation:g}"
    if args.moteur == "eevee":
        nom += "_eevee"
    sortie = Path(args.sortie)
    sortie.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    pl = donnees["plateau"]
    parent = bpy.data.objects.new("plateau", None)
    scene.collection.objects.link(parent)
    U, V, N = (mathutils.Vector(vers_blender(pl[c])) for c in "UVN")
    m = mathutils.Matrix.Identity(4)
    for col, v in enumerate((U, V, N)):
        for lig in range(3):
            m[lig][col] = v[lig]
    parent.matrix_world = m
    construit(donnees, parent, sortie)
    construit_lumiere_et_camera(donnees)
    if apres is not None:
        apres(donnees)
    configure_rendu(args.qualite, args.format)
    if args.moteur == "eevee":
        configure_eevee(args.qualite)
    if scene.render.resolution_y > scene.render.resolution_x:   # cadrage vertical : le champ de la vue du banc devient le champ horizontal (les lacets remplissent la largeur)
        scene.camera.data.sensor_fit = "HORIZONTAL"
        scene.camera.data.angle = math.radians(donnees["camera"]["focale"] * 0.84)   # resserré pour que les lacets remplissent la largeur (le plateau déborde)
    scene.render.use_motion_blur = args.flou > 0   # sans flou par défaut : à 3 à 6 écarts par image, il étirait les perles en tube lisse (avec le temps étiré, il peut servir)
    scene.render.motion_blur_shutter = args.flou or 0.5
    dernier = int(math.ceil(donnees["images"][-1]["t"]))
    scene.frame_start, scene.frame_end = 1, TENUE_DEBUT + dernier + 1 + TENUE_FIN
    vues_en_camera()
    blend = sortie / f"{nom}.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend.resolve()))
    print(f"scène : {blend} ({time.time() - t0:.0f} s)")

    if args.image is not None:
        k = donnees["images"][min(args.image - 1, len(donnees["images"]) - 1)]["t"]
        scene.frame_set(TENUE_DEBUT + 1 + int(round(k)))
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = str((sortie / f"{nom}_{args.image:04d}.png").resolve())
        t1 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"image {args.image} rendue en {time.time() - t1:.1f} s : {scene.render.filepath}")
    if args.extrait:
        k0, n = (int(x) for x in args.extrait.split(":"))
        t0_ = np.interp(k0, [im["k"] for im in donnees["images"]], [im["t"] for im in donnees["images"]])
        scene.frame_start = TENUE_DEBUT + 1 + int(round(t0_))
        scene.frame_end = scene.frame_start + n - 1
        dossier = (sortie / f"extrait_{nom}_{k0}").resolve()
        dossier.mkdir(exist_ok=True)
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = str(dossier / "####")
        t1 = time.time()
        bpy.ops.render.render(animation=True)
        print(f"extrait rendu en {time.time() - t1:.0f} s : images {scene.frame_start} à {scene.frame_end}")
        if shutil.which("ffmpeg"):
            video = sortie / f"extrait_{nom}_{k0}.mp4"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(IMAGES_PAR_SECONDE), "-start_number", str(scene.frame_start), "-i", str(dossier / "%04d.png"),
                            "-vf", "format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "18", "-movflags", "+faststart", "-an", str(video)], check=True)
            print("extrait :", video)
    if args.tout:
        dossier = (sortie / f"film_{nom}").resolve()
        dossier.mkdir(exist_ok=True)
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = str(dossier / "####")
        scene.render.use_overwrite = False
        scene.render.use_placeholder = True
        t1 = time.time()
        bpy.ops.render.render(animation=True)
        print(f"film rendu en {time.time() - t1:.0f} s")
        assemble(dossier, sortie / f"{nom}.mp4")


if __name__ == "__main__":
    main()
