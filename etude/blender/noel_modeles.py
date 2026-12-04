"""Les décors de Noël de scene_noel.py : matériaux, pièces géométriques, boules, personnages, étoile, aiguilles de sapin.

Tout est construit en Python pur (sommets et faces) dans un « assemblage » : un seul maillage à plusieurs matériaux par objet.
Un objet se pose sur le plateau, sa base à z = 0, tourné vers +x (la tangente du lacet qui le porte) ; les dimensions sont celles
d'un lacet dont le facteur de taille f vaut 0,02 (la scène les met à l'échelle f / 0,02).
"""

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from scene_bijoux import principled
from scene_tubes import rampe

PI = math.pi
MATERIAUX: dict = {}   # un matériau par nom ; vidé au début de chaque scène (read_factory_settings détruit les données)


# ---------------------------------------------------------------- matériaux

def mat(nom: str, couleur: str, construit=None, **entrees):
    if nom not in MATERIAUX:
        m, bsdf, nodes, liens = principled(nom, couleur, **entrees)
        if construit is not None:
            construit(m, bsdf, nodes, liens)
        MATERIAUX[nom] = m
    return MATERIAUX[nom]


def laque(couleur: str):
    return mat("laque" + couleur, couleur, Roughness=0.1, Coat_Weight=1.0, Coat_Roughness=0.03)


def metal(couleur: str, rugosite: float = 0.12):
    return mat(f"metal{couleur}{rugosite}", couleur, Metallic=1.0, Roughness=rugosite)


def mat_doux(couleur: str):
    """une étoffe, un feutre : mat, avec le lustre des fibres"""
    return mat("doux" + couleur, couleur, Roughness=0.85, Sheen_Weight=0.8, Sheen_Roughness=0.35)


def verre(couleur: str):
    return mat("verre" + couleur, couleur, Roughness=0.02, Transmission_Weight=1.0, IOR=1.45)


def nacre(couleur: str):
    def fin(m, bsdf, nodes, liens):
        bsdf.inputs["Coat Weight"].default_value = 1.0
        bsdf.inputs["Sheen Weight"].default_value = 0.7
        bsdf.inputs["Thin Film Thickness"].default_value = 450.0
        bsdf.inputs["Thin Film IOR"].default_value = 1.4
    return mat("nacre" + couleur, couleur, fin, Roughness=0.1)


def lumineux(nom: str, couleur: str, force: float):
    """une petite ampoule : le nez rouge de Rudolph"""
    def fin(m, bsdf, nodes, liens):
        bsdf.inputs["Emission Color"].default_value = (*[c for c in bsdf.inputs["Base Color"].default_value[:3]], 1)
        bsdf.inputs["Emission Strength"].default_value = force
    return mat(nom, couleur, fin, Roughness=0.1, Coat_Weight=1.0)


# ---------------------------------------------------------------- pièces : (sommets, faces)

def sphere(rx: float, ry: float = None, rz: float = None, nu: int = 24, nv: int = 14):
    ry = rx if ry is None else ry
    rz = rx if rz is None else rz
    v = [(0.0, 0.0, -rz)]
    for j in range(1, nv):
        t = PI * j / nv
        z, r = -math.cos(t), math.sin(t)
        for i in range(nu):
            a = 2 * PI * i / nu
            v.append((rx * r * math.cos(a), ry * r * math.sin(a), rz * z))
    v.append((0.0, 0.0, rz))
    f = [(0, 1 + (i + 1) % nu, 1 + i) for i in range(nu)]
    for j in range(nv - 2):
        for i in range(nu):
            a, b = 1 + j * nu + i, 1 + j * nu + (i + 1) % nu
            f.append((a, b, b + nu, a + nu))
    haut, base = len(v) - 1, 1 + (nv - 2) * nu
    f += [(haut, base + i, base + (i + 1) % nu) for i in range(nu)]
    return v, f


def cone(r0: float, r1: float, h: float, n: int = 24, bas: bool = True, haut: bool = True):
    """tronc de cône d'axe z, de z = 0 (rayon r0) à z = h (rayon r1, 0 pour une pointe)"""
    v = [(r0 * math.cos(2 * PI * i / n), r0 * math.sin(2 * PI * i / n), 0.0) for i in range(n)]
    f = []
    if r1 > 0:
        v += [(r1 * math.cos(2 * PI * i / n), r1 * math.sin(2 * PI * i / n), h) for i in range(n)]
        f += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        if haut:
            v.append((0.0, 0.0, h))
            f += [(len(v) - 1, n + i, n + (i + 1) % n) for i in range(n)]
    else:
        v.append((0.0, 0.0, h))
        f += [(n, (i + 1) % n, i) for i in range(n)]
    if bas:
        v.append((0.0, 0.0, 0.0))
        f += [(len(v) - 1, (i + 1) % n, i) for i in range(n)]
    return v, f


def tore(R: float, r: float, nu: int = 32, nv: int = 10, arc: float = 2 * PI):
    """tore d'axe z (rayon R, tube r) ; un arc de [arc] radians s'il est ouvert"""
    ferme = arc >= 2 * PI - 1e-6
    ncol = nu if ferme else nu + 1
    v = []
    for i in range(ncol):
        a = arc * i / nu
        for j in range(nv):
            w = 2 * PI * j / nv
            rho = R + r * math.cos(w)
            v.append((rho * math.cos(a), rho * math.sin(a), r * math.sin(w)))
    f = []
    for i in range(nu if ferme else nu):
        i2 = (i + 1) % ncol
        for j in range(nv):
            j2 = (j + 1) % nv
            f.append((i * nv + j, i2 * nv + j, i2 * nv + j2, i * nv + j2))
    return v, f


def boite(lx: float, ly: float, lz: float):
    """parallélépipède centré en x et y, de z = 0 à z = lz"""
    x, y = lx / 2, ly / 2
    v = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, lz), (x, -y, lz), (x, y, lz), (-x, y, lz)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return v, f


def etoile(R: float, r: float, h: float, branches: int = 5, depart: float = PI / 2):
    """étoile à facettes (deux pyramides dos à dos) : pointes à R, creux à r, sommets à ± h"""
    v = []
    for k in range(2 * branches):
        a = depart + PI * k / branches
        rho = R if k % 2 == 0 else r
        v.append((rho * math.cos(a), rho * math.sin(a), 0.0))
    v += [(0.0, 0.0, h), (0.0, 0.0, -h)]
    n = 2 * branches
    f = []
    for k in range(n):
        f.append((n, k, (k + 1) % n))
        f.append((n + 1, (k + 1) % n, k))
    return v, f


# ---------------------------------------------------------------- transformations

def T(x: float, y: float, z: float):
    return Matrix.Translation((x, y, z))


def Rx(a: float):
    return Matrix.Rotation(a, 4, "X")


def Ry(a: float):
    return Matrix.Rotation(a, 4, "Y")


def Rz(a: float):
    return Matrix.Rotation(a, 4, "Z")


class Assemblage:
    """des pièces, chacune avec son matériau, réunies en un seul maillage"""

    def __init__(self):
        self.v, self.f, self.indice, self.lisse, self.mats = [], [], [], [], []

    def ajoute(self, piece, materiau, matrice=None, lisse: bool = True):
        sommets, faces = piece
        if matrice is not None:
            sommets = [tuple(matrice @ Vector(p)) for p in sommets]
        n = len(self.v)
        self.v += sommets
        self.f += [tuple(i + n for i in fa) for fa in faces]
        if materiau not in self.mats:
            self.mats.append(materiau)
        k = self.mats.index(materiau)
        self.indice += [k] * len(faces)
        self.lisse += [lisse] * len(faces)

    def tube(self, p0, p1, r0: float, r1: float, materiau, n: int = 10):
        d = Vector(p1) - Vector(p0)
        q = d.to_track_quat("Z", "Y")
        self.ajoute(cone(r0, r1, d.length, n), materiau, T(*p0) @ q.to_matrix().to_4x4())

    def objet(self, nom: str, echelle: float = 1.0, parent=None, cache: bool = True):
        me = bpy.data.meshes.new(nom)
        me.from_pydata([(x * echelle, y * echelle, z * echelle) for x, y, z in self.v], [], self.f)
        for m in self.mats:
            me.materials.append(m)
        me.update()
        me.polygons.foreach_set("material_index", self.indice)
        me.polygons.foreach_set("use_smooth", self.lisse)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(nom, me)
        bpy.context.scene.collection.objects.link(o)
        if parent is not None:
            o.parent = parent
        if cache:
            o.hide_render = True
            o.hide_viewport = True
        return o


# ---------------------------------------------------------------- les boules du premier lacet

R_BOULE = 0.105
OR = "#d4af37"


def anneaux(a: Assemblage, R: float, angles: list, materiau, tube: float = 0.0055):
    """des filets autour d'une boule de centre (0, 0, R), aux colatitudes [angles]"""
    for t in angles:
        a.ajoute(tore(R * math.sin(t) + tube * 0.35, tube, 44, 8), materiau, T(0, 0, R + R * math.cos(t)))


def pois(a: Assemblage, R: float, angles: list, nb: int, rayon: float, materiau, decalage: float = 0.0):
    for k, t in enumerate(angles):
        for i in range(nb):
            ph = 2 * PI * (i + (0.5 if k % 2 else 0.0) + decalage) / nb
            a.ajoute(sphere(rayon, nu=10, nv=6), materiau,
                     T(R * math.sin(t) * math.cos(ph) * 1.0, R * math.sin(t) * math.sin(ph) * 1.0, R + R * math.cos(t) * 1.0))


def boule_de_noel(variante: int) -> Assemblage:
    """quatorze boules : laquée, mate, miroir, verre, nacrée, à rayures, à pois, à facettes…"""
    a = Assemblage()
    R = R_BOULE
    c = (0, 0, R)
    argent, dore = metal("#dcdce4", 0.06), metal(OR, 0.1)
    v = variante % 14
    if v == 0:       # rouge laqué
        a.ajoute(sphere(R), laque("#c01530"), T(*c))
    elif v == 1:     # bleu roi velouté, deux filets d'argent
        a.ajoute(sphere(R), mat_doux("#1a3a9a"), T(*c))
        anneaux(a, R, [PI * 0.42, PI * 0.58], argent)
    elif v == 2:     # or miroir
        a.ajoute(sphere(R), metal("#e8b830", 0.04), T(*c))
    elif v == 3:     # argent chromé
        a.ajoute(sphere(R), metal("#f0f0f8", 0.02), T(*c))
    elif v == 4:     # verre émeraude, pépite d'or au cœur
        a.ajoute(sphere(R), verre("#2ecf7a"), T(*c))
        a.ajoute(sphere(R * 0.35, nu=16, nv=10), dore, T(*c))
    elif v == 5:     # rose métallisé, pois blancs
        a.ajoute(sphere(R), metal("#e0709a", 0.22), T(*c))
        pois(a, R, [PI * 0.3, PI * 0.5, PI * 0.7], 9, 0.0085, laque("#fdf6f0"))
    elif v == 6:     # nacre, rayures dorées
        a.ajoute(sphere(R), nacre("#f6efe2"), T(*c))
        anneaux(a, R, [PI * 0.3, PI * 0.42, PI * 0.5, PI * 0.58, PI * 0.7], dore, 0.0045)
    elif v == 7:     # violet métallisé, rubans d'or croisés
        a.ajoute(sphere(R), metal("#7a2ab8", 0.3), T(*c))
        for k in range(3):
            a.ajoute(tore(R * 1.004, 0.0065, 44, 8), dore, T(*c) @ Rz(PI * k / 3) @ Rx(PI / 2))
    elif v == 8:     # rouge à cinq rayures d'or
        a.ajoute(sphere(R), laque("#b8102a"), T(*c))
        anneaux(a, R, [PI * 0.25, PI * 0.375, PI * 0.5, PI * 0.625, PI * 0.75], dore, 0.0055)
    elif v == 9:     # bleu glacier, pois et flocons blancs
        a.ajoute(sphere(R), laque("#4a8fd8"), T(*c))
        pois(a, R, [PI * 0.28, PI * 0.5, PI * 0.72], 8, 0.0095, laque("#ffffff"))
        pois(a, R, [PI * 0.39, PI * 0.61], 8, 0.0055, laque("#ffffff"))
    elif v == 10:    # cuivre à facettes
        a.ajoute(sphere(R, nu=14, nv=8), metal("#d0703a", 0.18), T(*c), lisse=False)
    elif v == 11:    # turquoise irisé
        a.ajoute(sphere(R), nacre("#38c8c0"), T(*c))
        anneaux(a, R, [PI * 0.5], argent, 0.0045)
    elif v == 12:    # noir laqué, pois d'or
        a.ajoute(sphere(R), laque("#15151c"), T(*c))
        pois(a, R, [PI * 0.25, PI * 0.5, PI * 0.75], 9, 0.0095, dore)
    else:            # argent à facettes (boule disco)
        a.ajoute(sphere(R, nu=16, nv=9), metal("#f4f4fa", 0.03), T(*c), lisse=False)
    return a


# ---------------------------------------------------------------- les grosses boules des trous

def culot_gros(a: Assemblage, R: float, materiau):
    s = R / R_BOULE
    a.ajoute(cone(0.03 * s, 0.026 * s, 0.03 * s), materiau, T(0, 0, 2 * R - 0.006 * s))
    a.ajoute(cone(0.036 * s, 0.032 * s, 0.008 * s), materiau, T(0, 0, 2 * R + 0.021 * s))
    a.ajoute(cone(0.024 * s, 0.02 * s, 0.01 * s), materiau, T(0, 0, 2 * R + 0.028 * s))
    a.ajoute(tore(0.02 * s, 0.005 * s, 24, 8), materiau, T(0, 0, 2 * R + 0.053 * s) @ Rx(PI / 2))


def noeud_ruban(a: Assemblage, materiau, z: float, taille: float):
    """un nœud papillon posé sur le dessus d'une boule"""
    for sg in (1, -1):
        a.ajoute(sphere(taille * 1.0, taille * 0.38, taille * 0.5, nu=16, nv=10), materiau,
                 T(0, sg * taille * 0.95, z) @ Rz(-sg * 0.35))
    a.ajoute(sphere(taille * 0.42, nu=12, nv=8), materiau, T(0, 0, z))
    for sg in (1, -1):
        a.tube((0, 0, z - taille * 0.1), (taille * 0.9, sg * taille * 0.7, z - taille * 0.9), taille * 0.16, taille * 0.12, materiau, 6)


def spirale(a: Assemblage, R: float, materiau, rayon_tube: float, tours: float, depart: float, n: int = 64):
    """un ruban qui s'enroule en spirale sur une boule de centre (0, 0, R), du bas au sommet"""
    pts = []
    for i in range(n + 1):
        t = PI * (0.06 + 0.88 * i / n)
        ph = depart + tours * 2 * PI * i / n
        pts.append((R * 1.002 * math.sin(t) * math.cos(ph), R * 1.002 * math.sin(t) * math.sin(ph), R - R * 1.002 * math.cos(t)))
    for p0, p1 in zip(pts, pts[1:]):
        a.tube(p0, p1, rayon_tube, rayon_tube, materiau, 8)
        a.ajoute(sphere(rayon_tube, nu=8, nv=6), materiau, T(*p1))


def grosse_boule(variante: int, R: float) -> Assemblage:
    """quatre grosses boules décorées, une par trou"""
    a = Assemblage()
    c = (0, 0, R)
    dore, argent = metal(OR, 0.1), metal("#dcdce4", 0.05)
    v = variante % 4
    if v == 0:      # rouge satiné, rubans d'or croisés, étoiles d'or
        a.ajoute(sphere(R, nu=40, nv=24), laque("#b0102a"), T(*c))
        for k in range(3):
            a.ajoute(tore(R * 1.004, 0.012, 60, 8), dore, T(*c) @ Rz(PI * k / 3) @ Rx(PI / 2))
        a.ajoute(sphere(0.02, nu=12, nv=8), dore, T(0, 0, 2 * R * 0.995))
        culot_gros(a, R, dore)
    elif v == 1:    # bleu nuit givré : flocons blancs et deux filets d'argent
        def givre(m, bsdf, nodes, liens):
            coord = nodes.new("ShaderNodeTexCoord")
            voro = nodes.new("ShaderNodeTexVoronoi")
            voro.inputs["Scale"].default_value = 16.0
            voro.inputs["Randomness"].default_value = 1.0
            liens.new(coord.outputs["Object"], voro.inputs["Vector"])
            r = rampe(nodes, [(0.0, "#f4f8ff"), (0.2, "#12266e")])
            r.color_ramp.interpolation = "CONSTANT"
            liens.new(voro.outputs["Distance"], r.inputs[0])
            liens.new(r.outputs[0], bsdf.inputs["Base Color"])
        a.ajoute(sphere(R, nu=40, nv=24), mat("givre", "#12266e", givre, Roughness=0.12, Coat_Weight=1.0, Coat_Roughness=0.03), T(*c))
        anneaux(a, R, [PI * 0.4, PI * 0.6], argent, 0.009)
        culot_gros(a, R, argent)
    elif v == 2:    # boule à facettes miroir
        a.ajoute(sphere(R, nu=22, nv=12), metal("#f6f6fc", 0.015), T(*c), lisse=False)
        culot_gros(a, R, dore)
    else:           # bonbon : blanc laqué, six spirales rouges, nœud vert
        a.ajoute(sphere(R, nu=40, nv=24), laque("#fbf7f0"), T(*c))
        for k in range(6):
            spirale(a, R, laque("#d0102a"), 0.021 * R / 0.25, 1.25, 2 * PI * k / 6)
        culot_gros(a, R, dore)
        noeud_ruban(a, laque("#16803a"), 2 * R + 0.012, R * 0.3)
    return a


# ---------------------------------------------------------------- les personnages (base à z = 0, tournés vers +x)

def matieres():
    return dict(rouge=laque("#c8102e"), blanc=mat_doux("#f7f4ee"), peau=mat("peau", "#efc7a4", Roughness=0.55), noir=laque("#101014"),
                dore=metal(OR, 0.12), vert=mat_doux("#1f8a3e"), brun=mat_doux("#8a5a34"), beige=mat("beige", "#ecdcb4", Roughness=0.5),
                rose=laque("#f08a9a"), argent=metal("#dcdce4", 0.08))


def yeux(a: Assemblage, noir, x: float, y: float, z: float, r: float = 0.0055):
    for sg in (1, -1):
        a.ajoute(sphere(r, nu=8, nv=6), noir, T(x, sg * y, z))


def pere_noel() -> Assemblage:
    a, m = Assemblage(), matieres()
    a.ajoute(cone(0.076, 0.05, 0.13), m["rouge"], T(0, 0, 0.02))
    a.ajoute(tore(0.075, 0.014, 28, 8), m["blanc"], T(0, 0, 0.026))
    a.ajoute(cone(0.062, 0.059, 0.018), m["noir"], T(0, 0, 0.075))
    a.ajoute(boite(0.012, 0.028, 0.022), m["dore"], T(0.059, 0, 0.073))
    for sg in (1, -1):
        a.tube((0.0, sg * 0.05, 0.13), (0.04, sg * 0.075, 0.09), 0.017, 0.015, m["rouge"], 8)
        a.ajoute(sphere(0.018, nu=10, nv=8), m["blanc"], T(0.045, sg * 0.078, 0.086))
        a.ajoute(sphere(0.02, 0.026, 0.014, nu=10, nv=8), m["noir"], T(0.005, sg * 0.03, 0.012))
    a.ajoute(sphere(0.04), m["peau"], T(0, 0, 0.185))
    a.ajoute(sphere(0.043, 0.047, 0.034), m["blanc"], T(0.014, 0, 0.168))
    a.ajoute(sphere(0.009, nu=10, nv=8), m["rose"], T(0.041, 0, 0.19))
    yeux(a, m["noir"], 0.034, 0.014, 0.2)
    a.ajoute(cone(0.047, 0.0, 0.11), m["rouge"], T(-0.008, 0, 0.206) @ Ry(-0.5))
    a.ajoute(tore(0.046, 0.011, 28, 8), m["blanc"], T(0, 0, 0.206))
    a.ajoute(sphere(0.017, nu=12, nv=8), m["blanc"], T(-0.008 - 0.055, 0, 0.206 + 0.096))
    return a


def lutin() -> Assemblage:
    a, m = Assemblage(), matieres()
    for sg in (1, -1):
        a.ajoute(sphere(0.026, 0.017, 0.014, nu=10, nv=8), m["rouge"], T(0.012, sg * 0.024, 0.012))
    a.ajoute(cone(0.052, 0.036, 0.105), m["vert"], T(0, 0, 0.022))
    a.ajoute(cone(0.046, 0.044, 0.012), m["rouge"], T(0, 0, 0.07))
    a.ajoute(boite(0.01, 0.022, 0.016), m["dore"], T(0.045, 0, 0.068))
    for sg in (1, -1):
        a.tube((0.0, sg * 0.04, 0.115), (0.035, sg * 0.058, 0.085), 0.013, 0.011, m["vert"], 8)
        a.ajoute(sphere(0.013, nu=8, nv=6), m["peau"], T(0.04, sg * 0.06, 0.082))
    a.ajoute(sphere(0.036), m["peau"], T(0, 0, 0.158))
    for sg in (1, -1):
        a.ajoute(cone(0.013, 0.0, 0.05, 10), m["peau"], T(0, sg * 0.03, 0.166) @ Rx(-sg * (PI / 2 - 0.35)))
    a.ajoute(sphere(0.008, nu=10, nv=8), m["rose"], T(0.036, 0, 0.152))
    yeux(a, m["noir"], 0.03, 0.013, 0.168)
    a.ajoute(cone(0.04, 0.0, 0.13), m["vert"], T(-0.004, 0, 0.18) @ Ry(-0.32))
    a.ajoute(tore(0.04, 0.009, 24, 8), m["rouge"], T(0, 0, 0.181))
    a.ajoute(sphere(0.012, nu=12, nv=8), m["dore"], T(-0.004 - 0.043, 0, 0.18 + 0.123))
    return a


def renne() -> Assemblage:
    a, m = Assemblage(), matieres()
    nez = lumineux("nez", "#ff2020", 12.0)
    a.ajoute(sphere(0.078, 0.04, 0.038), m["brun"], T(0, 0, 0.098))
    for sx in (1, -1):
        for sy in (1, -1):
            a.tube((sx * 0.05, sy * 0.022, 0.09), (sx * 0.054, sy * 0.025, 0.004), 0.011, 0.008, m["brun"], 8)
            a.ajoute(sphere(0.009, nu=8, nv=6), m["noir"], T(sx * 0.054, sy * 0.025, 0.006))
    a.tube((0.06, 0, 0.105), (0.098, 0, 0.17), 0.024, 0.016, m["brun"], 10)
    a.ajoute(sphere(0.036, 0.022, 0.023, nu=16, nv=10), m["brun"], T(0.118, 0, 0.18) @ Ry(0.35))
    a.ajoute(sphere(0.011, nu=12, nv=8), nez, T(0.152, 0, 0.17))
    yeux(a, m["noir"], 0.125, 0.017, 0.19)
    for sg in (1, -1):
        a.ajoute(sphere(0.011, 0.005, 0.017, nu=8, nv=6), m["brun"], T(0.098, sg * 0.024, 0.196) @ Rx(-sg * 0.7))
        a.tube((0.106, sg * 0.012, 0.2), (0.086, sg * 0.04, 0.268), 0.0055, 0.0045, m["beige"], 6)
        a.tube((0.094, sg * 0.027, 0.232), (0.124, sg * 0.04, 0.258), 0.0045, 0.0035, m["beige"], 6)
        a.tube((0.089, sg * 0.035, 0.252), (0.058, sg * 0.05, 0.274), 0.0045, 0.0035, m["beige"], 6)
    a.ajoute(sphere(0.013, nu=10, nv=8), m["blanc"], T(-0.078, 0, 0.115))
    a.ajoute(tore(0.04, 0.006, 24, 8), m["rouge"], T(0.032, 0, 0.098) @ Ry(PI / 2))
    a.ajoute(sphere(0.009, nu=10, nv=8), m["dore"], T(0.032, 0, 0.058))
    return a


def cadeau_dans(a: Assemblage, x: float, y: float, z: float, lx: float, ly: float, lz: float, papier, ruban, noeud: bool = True):
    a.ajoute(boite(lx, ly, lz), papier, T(x, y, z), lisse=False)
    e = 0.0025
    a.ajoute(boite(lx + 2 * e, ly * 0.2, lz + 2 * e), ruban, T(x, y, z - e), lisse=False)
    a.ajoute(boite(lx * 0.2, ly + 2 * e, lz + 2 * e), ruban, T(x, y, z - e), lisse=False)
    if noeud:
        s = min(lx, ly) * 0.2
        for sg in (1, -1):
            a.ajoute(sphere(s, s * 0.4, s * 0.55, nu=12, nv=8), ruban, T(x, y + sg * s * 0.85, z + lz + s * 0.35) @ Rz(-sg * 0.5))
        a.ajoute(sphere(s * 0.45, nu=10, nv=8), ruban, T(x, y, z + lz + s * 0.3))


def cadeau(couleur: str, ruban: str, vers: str = "or") -> Assemblage:
    a, m = Assemblage(), matieres()
    cadeau_dans(a, 0, 0, 0.0, 0.15, 0.14, 0.12, laque(couleur), metal(ruban, 0.1))
    return a


def traineau() -> Assemblage:
    a, m = Assemblage(), matieres()
    for sg in (1, -1):
        a.tube((-0.105, sg * 0.04, 0.012), (0.105, sg * 0.04, 0.012), 0.008, 0.008, m["dore"], 8)
        a.tube((0.105, sg * 0.04, 0.012), (0.128, sg * 0.04, 0.04), 0.008, 0.007, m["dore"], 8)
        a.tube((0.128, sg * 0.04, 0.04), (0.122, sg * 0.04, 0.062), 0.007, 0.0065, m["dore"], 8)
        a.ajoute(sphere(0.011, nu=8, nv=6), m["dore"], T(0.12, sg * 0.04, 0.066))
        for x in (-0.06, 0.05):
            a.tube((x, sg * 0.04, 0.012), (x, sg * 0.04, 0.036), 0.006, 0.006, m["dore"], 6)
    a.ajoute(boite(0.17, 0.095, 0.055), m["rouge"], T(-0.005, 0, 0.034), lisse=False)
    a.ajoute(sphere(0.052, 0.049, 0.03, nu=18, nv=10), m["rouge"], T(0.082, 0, 0.065))
    a.ajoute(boite(0.034, 0.1, 0.02), m["dore"], T(-0.09, 0, 0.088), lisse=False)
    cadeau_dans(a, -0.035, 0.012, 0.089, 0.06, 0.055, 0.05, laque("#2a5fd0"), metal("#dcdce4", 0.08))
    cadeau_dans(a, 0.03, -0.014, 0.089, 0.05, 0.05, 0.04, laque("#18803a"), laque("#d01030"))
    return a


# ---------------------------------------------------------------- l'étoile de sapin

def etoile_de_sapin() -> Assemblage:
    """la pointe du sapin : une grande étoile de chrome rouge (miroir) à facettes, une seule, centrée sur l'origine, pointe vers +y, à plat (axe z = la normale du plateau une fois posée)"""
    a = Assemblage()
    def lueur(m, bsdf, nodes, liens):   # une très légère lueur rouge : l'étoile n'est jamais noire
        bsdf.inputs["Emission Color"].default_value = (1.0, 0.0, 0.03, 1.0)
        bsdf.inputs["Emission Strength"].default_value = 0.0
    # du chrome teinté de rouge (assez clair pour qu'on y voie les couleurs de la scène), lisse comme un miroir : il renvoie tout ce qui est autour (le miroir au-dessus, donc la scène, et les lampes)
    a.ajoute(etoile(0.52, 0.21, 0.17), mat("chrome_rouge_etoile", "#ff6a70", lueur, Metallic=1.0, Roughness=0.0), lisse=False)
    return a


def pied_etoile(longueur: float, echelle: float) -> Assemblage:
    """le pied doré de l'étoile, d'axe z, de z = 0 à z = [longueur] (dimensions absolues)"""
    a = Assemblage()
    a.ajoute(cone(0.06 * echelle, 0.035 * echelle, longueur, 16), metal(OR, 0.1))
    return a


# ---------------------------------------------------------------- les deux guirlandes

def touffe_doree(variante: int) -> Assemblage:
    """un tour de guirlande brillante : une âme d'or et des brins qui rayonnent tout autour (quatre variantes, tournées différemment)"""
    a = Assemblage()
    or_ = metal("#ffc933", 0.14)
    z0 = 0.06
    a.ajoute(cone(0.02, 0.02, 0.04, 10), or_, T(-0.02, 0, z0) @ Ry(PI / 2))
    nb = 15
    for k in range(nb):
        phi = 2 * PI * k / nb + 0.61 * variante
        longueur = 0.05 + 0.028 * ((k * 5 + variante * 3) % 4) / 3
        pente = 0.5 * math.sin(k * 2.3 + variante)
        d = (0.0, math.cos(phi), math.sin(phi))
        w = 0.0052
        base = (0.0, 0.012 * d[1], z0 + 0.012 * d[2])
        bout = (longueur * math.sin(pente), longueur * d[1], z0 + longueur * d[2])
        v = [(base[0] - w, base[1], base[2]), (base[0] + w, base[1], base[2]), (bout[0] + w * 0.4, bout[1], bout[2]), (bout[0] - w * 0.4, bout[1], bout[2])]
        a.ajoute((v, [(0, 1, 2, 3)]), or_, lisse=False)
    return a


def paillettes_argent(variante: int) -> Assemblage:
    """une rangée de paillettes argentées miroir, inclinées chacune à sa façon, qui se recouvrent comme des écailles"""
    a = Assemblage()
    teintes = [("#fafafe", 0.25), ("#cfe0ff", 0.28), ("#fbe0ec", 0.28)]
    couleur, rugosite = teintes[variante % 3]
    inclinaisons = [Ry(0.85), Ry(-0.7) @ Rx(0.45), Ry(0.25) @ Rx(-0.6)]
    a.ajoute(cone(0.068, 0.068, 0.0035, 18), metal(couleur, rugosite), T(0, 0, 0.065) @ inclinaisons[variante % 3], lisse=False)
    a.ajoute(cone(0.007, 0.007, 0.04, 8), metal("#9a9aa8", 0.2), T(-0.02, 0, 0.02) @ Ry(PI / 2))
    return a


# ---------------------------------------------------------------- la guirlande de LED qui clignote

def materiau_led(nom: str, couleur: str, cycles: int, fin: int, halo: bool = False):
    """une ampoule émissive qui clignote : l'éclat suit un sinus dont la phase est propre à chaque instance (Object Info > Random), et dont le
    temps (un nœud « Valeur » animé de 0 à 1 sur le film) fait [cycles] tours : un nombre entier, le film boucle. Avec [halo], une sphère plus
    grande, transparente, qui ne brille qu'en son centre."""
    from scene_tubes import noeuds, courbes_f
    m = bpy.data.materials.new(nom)
    arbre, nodes, liens = noeuds(m)
    sortie = nodes.new("ShaderNodeOutputMaterial")
    temps = nodes.new("ShaderNodeValue")
    temps.name = "Temps"
    alea = nodes.new("ShaderNodeObjectInfo")

    def calc(op, *entrees):
        n = nodes.new("ShaderNodeMath")
        n.operation = op
        for i, e in enumerate(entrees):
            if isinstance(e, (int, float)):
                n.inputs[i].default_value = float(e)
            else:
                liens.new(e, n.inputs[i])
        return n.outputs[0]

    x = calc("ADD", calc("MULTIPLY", temps.outputs[0], float(cycles)), alea.outputs["Random"])
    clin = calc("MULTIPLY_ADD", calc("SINE", calc("MULTIPLY", x, 2 * PI)), 0.5, 0.5)        # 0..1
    eclat = calc("POWER", clin, 3.0)
    emission = nodes.new("ShaderNodeEmission")
    emission.inputs["Color"].default_value = (*rgb_led(couleur), 1.0)
    if halo:
        facing = nodes.new("ShaderNodeLayerWeight")
        facing.inputs["Blend"].default_value = 0.5
        centre = calc("POWER", facing.outputs["Facing"], 6.0)
        emission.inputs["Strength"].default_value = 6.0
        transparent = nodes.new("ShaderNodeBsdfTransparent")
        melange = nodes.new("ShaderNodeMixShader")
        liens.new(calc("MULTIPLY", centre, calc("MULTIPLY", eclat, 0.55)), melange.inputs["Fac"])
        liens.new(transparent.outputs[0], melange.inputs[1])
        liens.new(emission.outputs[0], melange.inputs[2])
        liens.new(melange.outputs[0], sortie.inputs["Surface"])
    else:
        liens.new(calc("MULTIPLY_ADD", eclat, 16.0, 0.5), emission.inputs["Strength"])
        liens.new(emission.outputs[0], sortie.inputs["Surface"])
    temps.outputs[0].default_value = 0.0
    arbre.keyframe_insert(data_path='nodes["Temps"].outputs[0].default_value', frame=1)
    temps.outputs[0].default_value = 1.0
    arbre.keyframe_insert(data_path='nodes["Temps"].outputs[0].default_value', frame=fin)
    for fc in courbes_f(arbre):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
    return m


def rgb_led(c: str) -> tuple:
    v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v)


COULEURS_LED = ["#ff2a2a", "#ffc93a", "#2aff6a", "#3a7aff"]


def ampoule(variante: int, fin: int) -> Assemblage:
    """une ampoule (couleur selon la variante), son culot et son halo, posés sur le fil (le fil est à z = 0)"""
    a = Assemblage()
    couleur = COULEURS_LED[variante % len(COULEURS_LED)]
    a.ajoute(cone(0.03, 0.026, 0.05, 12), mat("culot_led", "#1a1a1a", Roughness=0.4), T(0, 0, 0.0))
    a.ajoute(sphere(0.052, 0.046, 0.062, nu=16, nv=10), materiau_led(f"led_{variante}", couleur, 24, fin), T(0, 0, 0.1))
    a.ajoute(sphere(0.12, nu=14, nv=10), materiau_led(f"halo_{variante}", couleur, 24, fin, halo=True), T(0, 0, 0.1))
    return a
