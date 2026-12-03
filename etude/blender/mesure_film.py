"""Mesures d'un film exporté par exporte_film.js, pour dimensionner les tubes : sur toutes les images, la plus petite distance entre deux
brins (deux lacets différents, ou deux morceaux éloignés d'un même lacet) hors de l'éventail du clou, et la plus petite distance d'un brin à
un trou ; en pixels de l'image de 800 × 800. Usage : python mesure_film.py film.json [rayon de l'éventail du clou, 60 par défaut]"""

import json
import sys

import numpy as np
from scipy.spatial import cKDTree


def reechantillonne(points: np.ndarray, pas: float) -> np.ndarray:
    """la polyligne reprise tous les `pas` (abscisse curviligne), extrémités comprises"""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
    n = max(2, int(np.ceil(d[-1] / pas)) + 1)
    s = np.linspace(0, d[-1], n)
    return np.c_[np.interp(s, d, points[:, 0]), np.interp(s, d, points[:, 1])]


def mesure(film: dict, eventail: float = 60.0, pas: float = 1.0):
    entre_brins, aux_trous = np.inf, np.inf
    pire_brins = pire_trous = None
    for k, im in enumerate(film["images"]):
        clou = np.array(im["clou"])
        trous = np.array(im["trous"])
        pts, ident, rang = [], [], []
        for i, l in enumerate(im["lacets"]):
            p = reechantillonne(np.array(l, float), pas)
            pts.append(p)
            ident.append(np.full(len(p), i))
            rang.append(np.arange(len(p)))
        P, I, Rg = np.vstack(pts), np.concatenate(ident), np.concatenate(rang)
        loin_du_clou = np.hypot(*(P - clou).T) > eventail
        d_trous = np.min(np.hypot(P[:, None, 0] - trous[None, :, 0], P[:, None, 1] - trous[None, :, 1]), axis=1)
        if d_trous.min() < aux_trous:
            aux_trous, pire_trous = d_trous.min(), k
        arbre = cKDTree(P)
        for a, b in arbre.query_pairs(r=min(entre_brins, 40.0), output_type="ndarray"):
            if not (loin_du_clou[a] and loin_du_clou[b]):
                continue
            if I[a] == I[b] and abs(Rg[a] - Rg[b]) * pas < 3 * np.hypot(*(P[a] - P[b])) + 30:
                continue   # deux points voisins du même lacet
            d = np.hypot(*(P[a] - P[b]))
            if d < entre_brins:
                entre_brins, pire_brins = d, k
    return entre_brins, pire_brins, aux_trous, pire_trous


if __name__ == "__main__":
    film = json.load(open(sys.argv[1]))
    eventail = float(sys.argv[2]) if len(sys.argv) > 2 else 60.0
    xs = np.vstack([np.array(l) for im in film["images"] for l in im["lacets"]])
    print("mot", film["mot"], ";", len(film["images"]), "images ; étendue x", xs[:, 0].min().round(1), xs[:, 0].max().round(1),
          "y", xs[:, 1].min().round(1), xs[:, 1].max().round(1))
    eb, kb, et, kt = mesure(film, eventail)
    print(f"éventail du clou {eventail:.0f} px ; plus petite distance entre brins {eb:.2f} px (image {kb}) ; d'un brin à un trou {et:.2f} px (image {kt})")
