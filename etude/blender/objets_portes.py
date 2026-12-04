"""Les objets d'un lacet (perles, maillons, boules, personnages) portés par le mouvement du lacet, et non plus posés à écart constant depuis
son départ (ils glissaient alors le long de la courbe, jusqu'à 6 à 8 écarts par image aux pointes de chaque lettre : effet de la roue de
chariot à 24 images par seconde).

D'une image enregistrée à la suivante :
  1. les deux lignes brisées (points à abscisse curviligne régulière) sont mises en correspondance monotone, extrémités comprises, par
     programmation dynamique (déformation temporelle dynamique) : somme des carrés des déplacements minimale ;
  2. chaque objet est transporté par cette correspondance ;
  3. le nombre d'objets suit la longueur du lacet (une naissance ou une mort de temps en temps, l'objet grossit ou rapetisse pendant l'intervalle) ;
  4. une relaxation locale (lissage) vers l'écart régulier, limitée à [CAP] écarts par image, et un écart minimal garanti (les perles ne se touchent pas plus
     que prévu, les maillons restent emboîtés).

Aucune dépendance à Blender : testable seul (python objets_portes.py scene.json)."""
import json
import sys

import numpy as np

CAP = 3.0         # glissement de correction maximal par image, en écarts
ECART_MIN = 0.99  # écart minimal entre deux objets, en pas
ECART_NAISSANCE = 1.15  # un objet naît (au bout du lacet) quand l'écart moyen dépasse ce nombre de pas
LISSAGES = 100     # itérations du lissage par image


def reechantillonne(points: np.ndarray, n: int) -> np.ndarray:
    """n points régulièrement espacés (abscisse curviligne) sur la polyligne"""
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(points, axis=0).T))]
    s = np.linspace(0, d[-1], n)
    return np.c_[np.interp(s, d, points[:, 0]), np.interp(s, d, points[:, 1])]


def appariement(A: np.ndarray, B: np.ndarray) -> np.ndarray:
    """Pour chaque point i de A, l'indice (fractionnaire) j de B qui lui correspond : correspondance monotone qui relie les premiers points
    entre eux et les derniers entre eux, et minimise la somme des carrés des déplacements."""
    n, m = len(A), len(B)
    C = ((A[:, None, :] - B[None, :, :]) ** 2).sum(2)
    D = np.full((n, m), np.inf)
    D[0] = np.cumsum(C[0])
    for i in range(1, n):
        mn = np.minimum(D[i - 1], np.r_[np.inf, D[i - 1][:-1]])
        S = np.cumsum(C[i])
        D[i] = S + np.minimum.accumulate(mn - np.r_[0, S[:-1]])
    i, j = n - 1, m - 1
    chemin = [(i, j)]
    while i > 0 or j > 0:
        if i == 0:
            j -= 1
        elif j == 0:
            i -= 1
        else:
            k = int(np.argmin((D[i - 1][j - 1], D[i - 1][j], D[i][j - 1])))
            i, j = (i - 1, j - 1) if k == 0 else ((i - 1, j) if k == 1 else (i, j - 1))
        chemin.append((i, j))
    chemin = np.array(chemin[::-1])
    somme = np.bincount(chemin[:, 0], weights=chemin[:, 1], minlength=n)
    nombre = np.bincount(chemin[:, 0], minlength=n)
    return somme / nombre


def objets_portes(formes: list, pas: float, cap: float = CAP, pas_visible: float = 0.08) -> dict:
    """formes : les lignes brisées (n, 2) d'un lacet à chaque image enregistrée, toutes à n points d'abscisse régulière ; pas : l'écart voulu.
    Rend un dict : pos (M, T, 2), tan (M, T, 2) (unitaires), echelle (M, T) (0 : absent, 1 : présent ; entre deux : naissance ou mort),
    La relaxation est limitée à [cap] fois max(pas, pas_visible) par image : les objets plus serrés (paillettes, touffes) forment un trait
    continu, leur glissement ne se voit pas, ils peuvent glisser de plus d'un pas.
    vitesses (T - 1) : le 90e centile du déplacement des objets par intervalle, en unités."""
    n = len(formes[0])
    T = len(formes)
    longueurs = [float(np.hypot(*np.diff(P, axis=0).T).sum()) for P in formes]
    seg = [L / (n - 1) for L in longueurs]
    indices = np.arange(n)

    def lit(P, sg, s):
        u = np.clip(s / sg, 0, n - 1)
        x = np.c_[np.interp(u, indices, P[:, 0]), np.interp(u, indices, P[:, 1])]
        a = P[np.clip(np.floor(u).astype(int) - 2, 0, n - 1)]
        b = P[np.clip(np.floor(u).astype(int) + 3, 0, n - 1)]
        t = b - a
        return x, t / np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-12)[:, None]

    N = max(1, int(longueurs[0] // pas))
    d = longueurs[0] / N
    ids = list(range(N))
    s = (np.arange(N) + 0.5) * d
    suivant = N
    traces = {}   # id -> {image: (position, tangente, échelle)}

    def note(a, ids_, s_, echelles):
        x, t = lit(formes[a], seg[a], s_)
        for i, ident in enumerate(ids_):
            traces.setdefault(ident, {})[a] = (x[i], t[i], echelles[i])

    note(0, ids, s, np.ones(N))
    vitesses = []
    ecarts = []
    for a in range(T - 1):
        A, B = formes[a], formes[a + 1]
        j = appariement(A, B)
        u_nouveau = np.interp(s / seg[a], indices, j)
        st = u_nouveau * seg[a + 1]                 # les objets transportés
        L = longueurs[a + 1]
        # le nombre d'objets suit la longueur du lacet (écart entre 1 et 1,15 pas, hystérésis) ; naissances et morts seulement aux deux bouts du
        # lacet, qui sont au clou (cachés ou sous la géode) : partout ailleurs les objets glissent le long du lacet
        haut = max(1, int(L // pas))
        bas = max(1, int(np.ceil(L / (ECART_NAISSANCE * pas))))
        N = min(max(len(st), bas), haut) if bas <= haut else haut
        ids_b = list(ids)
        morts, nes = [], []
        while len(st) < N:
            if len(st) == 0 or (L - st[-1]) >= st[0]:   # du côté où il y a le plus de place
                p, pos = min(st[-1] + pas, L - 0.25 * pas) if len(st) else L / 2, len(st)
            else:
                p, pos = max(st[0] - pas, 0.25 * pas), 0
            st = np.insert(st, pos, p)
            ids_b.insert(pos, suivant)
            nes.append(suivant)
            suivant += 1
        while len(st) > N:
            k = 0 if st[0] <= L - st[-1] else len(st) - 1   # celui qui est le plus près de son bout
            morts.append((ids_b[k], st[k]))
            st = np.delete(st, k)
            ids_b.pop(k)
        d = L / len(st)
        # relaxation locale vers l'écart régulier (lissage : chaque objet va vers le milieu de ses voisins, les bouts à un demi-écart du
        # départ et de l'arrivée), limitée à [cap] écarts par image : un morceau étiré à côté d'un morceau tassé se règle par glissement le long du lacet
        glisse = cap * max(pas, pas_visible)
        x = st.copy()
        for _ in range(int(LISSAGES * max(1.0, pas_visible / pas) ** 2)):   # la même longueur de lissage, en unités, pour les objets serrés
            gauche = np.r_[-x[0], x[:-1]]
            droite = np.r_[x[1:], 2 * L - x[-1]]
            x = x + 0.5 * ((gauche + droite) / 2 - x)
        s_nouveau = st + np.clip(x - st, -glisse, glisse)
        g = ECART_MIN * pas
        K = len(s_nouveau)
        if K > 1:
            ii = np.arange(K)
            s_nouveau = np.maximum.accumulate(np.maximum(s_nouveau - ii * g, 0.25 * pas)) + ii * g
            r = np.minimum(s_nouveau + (K - 1 - ii) * g, L - 0.25 * pas)
            s_nouveau = r - (K - 1 - ii) * g
        # enregistrement
        vivants_b = np.array([ident not in nes for ident in ids_b])
        note(a + 1, ids_b, s_nouveau, np.where(vivants_b, 1.0, 1.0))
        for ident in nes:   # naissance : absent à l'image a, à la position de l'image a + 1
            x, t, _ = traces[ident][a + 1]
            traces[ident][a] = (x, t, 0.0)
        for ident, p in morts:   # mort : présent à l'image a, absent à l'image a + 1, à la position transportée
            x, t = lit(B, seg[a + 1], np.array([p]))
            traces[ident][a + 1] = (x[0], t[0], 0.0)
        # vitesse : déplacement des objets présents aux deux images
        dep = [np.hypot(*(traces[i][a + 1][0] - traces[i][a][0])) for i in ids_b if i not in nes and traces[i][a][2] > 0]
        vitesses.append(float(np.percentile(dep, 90)) if dep else 0.0)
        ecarts.append(np.diff(s_nouveau) / pas)
        ids, s = ids_b, s_nouveau
    M = suivant
    pos = np.zeros((M, T, 2)); tan = np.zeros((M, T, 2)); ech = np.zeros((M, T))
    for ident, tr in traces.items():
        a0, a1 = min(tr), max(tr)
        for a in range(T):
            x, t, e = tr[min(max(a, a0), a1)]
            pos[ident, a], tan[ident, a] = x, t
            ech[ident, a] = e if a0 <= a <= a1 else 0.0
    return {"pos": pos, "tan": tan, "echelle": ech, "vitesses": np.array(vitesses), "ecarts": np.concatenate(ecarts), "nombre": M}


if __name__ == "__main__":
    donnees = json.load(open(sys.argv[1]))
    ims = donnees["images"]
    PAS = [float(x) for x in sys.argv[2:]] or [0.136, 0.09, 0.12, 0.1]
    for i, pas in enumerate(PAS):
        formes = [reechantillonne(np.array(im["lacets"][i]["pts"]), 600) for im in ims]
        r = objets_portes(formes, pas)
        v = r["vitesses"] / pas / np.diff([im["k"] for im in ims])
        ecarts = r['ecarts']
        print(f"lacet {i} : {r['nombre']} objets ; vitesse p90 max {v.max():.2f} médiane {np.median(v):.2f} écarts/image ; "
              f"écart entre voisins (abscisse) min {ecarts.min():.2f} p1 {np.percentile(ecarts, 1):.2f} p99 {np.percentile(ecarts, 99):.2f} max {ecarts.max():.2f}")
