'use strict';
// La voie ferrée (train track) que porte un méandre de la triangulation mobile : le calcul seul, gardé pour une représentation mathématique
// à venir (2026-12-02). Le dessin artistique qui l'utilisait (ballast, traverses, rails, gares) a été écarté le jour même ; le banc ne charge
// pas ce fichier. Il lit les images d'un film de la triangulation demandé avec le jeton « _voies » (triangulation_voies,
// triangulation_envers_voies, suffixes_anime_voies) : chaque image porte alors la ligne brisée des lacets (lacets_bruts) et, pour chaque
// point, l'arête du maillage qui le porte (noeuds : u × 4096 + v, u < v, ou − (s + 1) pour le sommet s, le clou ; ocaml/web/ardoise_web.ml).
// Il marche aussi sous node (module.exports), pour les mesures.

const VoieFerree = (() => {
  // Les faisceaux d'une image : deux points consécutifs d'un lacet sont dans un même triangle, sur deux arêtes (ou sur une arête et au
  // clou) ; les morceaux de lacets qui relient les deux mêmes arêtes forment un faisceau de brins parallèles (des arcs normaux qui ne se
  // croisent pas), rangés dans le même ordre sur les deux arêtes : une branche de la voie ferrée.
  // Sur une arête, les brins liés par un faisceau (d'un côté de l'arête ou de l'autre) forment un groupe : une même voie qui la traverse,
  // éventuellement partagée en plusieurs de l'autre côté (un aiguillage). Chaque groupe est resserré autour de son milieu (étendue
  // 3,2 √k pour k brins, sans dépasser l'étendue réelle) : les branches d'un aiguillage partent ainsi de l'intérieur de la voie qui se
  // partage. La forme vient des lacets : en chaque point, la tangente est la corde de ses deux voisins sur le lacet (Catmull–Rom), et
  // deux branches qui se suivent se raccordent sans coude.
  function faisceaux(image) {
    const L = image.lacets_bruts, N = image.noeuds;
    const fam = new Map(), pos = new Map(), parent = new Map();
    const racine = (k) => { let r = k; while (parent.get(r) !== r) r = parent.get(r); parent.set(k, r); return r; };
    const unit = (a, b) => { const ra = racine(a), rb = racine(b); if (ra !== rb) parent.set(ra, rb); };
    for (let i = 0; i < N.length; i++) {
      const p = L[i], c = N[i], m = c.length;
      const P = (j) => [p[2 * j], p[2 * j + 1]];
      const T = (j) => { const a = P(Math.max(0, j - 1)), b = P(Math.min(m - 1, j + 1)); return [b[0] - a[0], b[1] - a[1]]; };
      for (let j = 0; j < m; j++) if (c[j] >= 0) { const k = i + ',' + j; pos.set(k, P(j)); parent.set(k, k); }
      for (let j = 0; j + 1 < m; j++) {
        const a = c[j], b = c[j + 1];
        if (a === b) continue;
        const e1 = Math.min(a, b);   // le clou (code négatif) est toujours le premier bout
        const cle = e1 + ',' + Math.max(a, b);
        const [u, w] = c[j] === e1 ? [j, j + 1] : [j + 1, j];
        const Tu = T(u), Tw = T(w), s = w > u ? 1 : -1;
        if (!fam.has(cle)) fam.set(cle, { clou: e1 < 0, membres: [] });
        fam.get(cle).membres.push({
          k0: c[u] >= 0 ? i + ',' + u : null, k1: i + ',' + w, p0: P(u), p1: P(w),
          d0: [s * Tu[0] / 6, s * Tu[1] / 6], d1: [-s * Tw[0] / 6, -s * Tw[1] / 6], n0: Tu, n1: Tw,
        });
      }
    }
    const fs = [...fam.values()];
    for (const f of fs) for (const bout of ['k0', 'k1']) {
      const ks = f.membres.map((c) => c[bout]).filter((k) => k !== null);
      for (let q = 1; q < ks.length; q++) unit(ks[0], ks[q]);
    }
    const groupes = new Map();
    for (const k of pos.keys()) { const r = racine(k); if (!groupes.has(r)) groupes.set(r, []); groupes.get(r).push(k); }
    const serre = new Map();
    for (const ks of groupes.values()) {
      const pts = ks.map((k) => pos.get(k)), n = pts.length;
      const ref = pts[0];
      let axe = [1, 0], loin = 0;
      for (const q of pts) { const d = Math.hypot(q[0] - ref[0], q[1] - ref[1]); if (d > loin) { loin = d; axe = [(q[0] - ref[0]) / d, (q[1] - ref[1]) / d]; } }
      const proj = (q) => (q[0] - ref[0]) * axe[0] + (q[1] - ref[1]) * axe[1];
      const ordre = ks.map((k, q) => [k, proj(pts[q])]).sort((a, b) => a[1] - b[1]);
      const reelle = n > 1 ? ordre[n - 1][1] - ordre[0][1] : 0;
      const etendue = Math.min(reelle, 3.2 * Math.sqrt(n));
      const centre = [pts.reduce((a, q) => a + q[0], 0) / n, pts.reduce((a, q) => a + q[1], 0) / n];
      const c0 = (ordre[0][1] + ordre[n - 1][1]) / 2, milieu = [ref[0] + c0 * axe[0], ref[1] + c0 * axe[1]];
      ordre.forEach(([k], r) => {
        const o = n > 1 ? (r / (n - 1) - 0.5) * etendue : 0;
        serre.set(k, [milieu[0] + o * axe[0], milieu[1] + o * axe[1]]);
      });
      void centre;
    }
    for (const f of fs) for (const c of f.membres) {
      if (c.k0 !== null) c.p0 = serre.get(c.k0);
      c.p1 = serre.get(c.k1);
    }
    return fs;
  }

  const bez = (c, t) => {
    const u = 1 - t;
    return [u * u * u * c.p0[0] + 3 * u * u * t * c.c1[0] + 3 * u * t * t * c.c2[0] + t * t * t * c.p1[0],
            u * u * u * c.p0[1] + 3 * u * u * t * c.c1[1] + 3 * u * t * t * c.c2[1] + t * t * t * c.p1[1]];
  };
  const ECHANTILLONS = 16;
  const distanceAuxTrous = (q, trous) => { let m = Infinity; for (const t of trous) m = Math.min(m, Math.hypot(t[0] - q[0], t[1] - q[1])); return m; };

  // La voie d'un faisceau, échantillonnée : sa ligne médiane (un arc de Bézier entre les milieux des brins extrêmes resserrés, aux tangentes
  // des brins) et, en chaque point, la direction de sa largeur et la demi-étendue de ses brins. Les deux brins extrêmes sont cherchés à un
  // bout (pas au clou) : les brins d'un faisceau sont dans le même ordre aux deux bouts, ce sont donc les mêmes à l'autre. Si la médiane
  // passe à moins de 4 px d'un trou (l'arc peut faire le tour d'un trou de coin une fois les brins resserrés), elle devient la corde droite :
  // une corde entre deux arêtes d'un coin ne passe pas sur son sommet.
  function voie(f, trous) {
    const ms = f.membres, b0 = f.clou ? 'p1' : 'p0', ref = ms[0][b0];
    let A = ms[0], B = ms[0], loin = 0;
    for (const c of ms) { const e = Math.hypot(c[b0][0] - ref[0], c[b0][1] - ref[1]); if (e > loin) { loin = e; B = c; } }
    loin = 0;
    for (const c of ms) { const e = Math.hypot(c[b0][0] - B[b0][0], c[b0][1] - B[b0][1]); if (e > loin) { loin = e; A = c; } }
    const bouts = [['p0', 'd0'], ['p1', 'd1']].map(([p, d]) => {
      const m = [(A[p][0] + B[p][0]) / 2, (A[p][1] + B[p][1]) / 2];
      const t = [ms.reduce((a, c) => a + c[d][0], 0) / ms.length, ms.reduce((a, c) => a + c[d][1], 0) / ms.length];
      let u = [B[p][0] - A[p][0], B[p][1] - A[p][1]];
      const etendue = Math.hypot(u[0], u[1]);
      if (etendue < 0.3) {   // un seul brin (ou des brins confondus) : la largeur perpendiculaire au brin, dans le même sens aux deux bouts
        const tn = Math.hypot(t[0], t[1]) || 1;
        u = [-t[1] / tn, t[0] / tn];
        if (p === 'p1') u = [-u[0], -u[1]];
      } else u = [u[0] / etendue, u[1] / etendue];
      return { m, t, u, etendue };
    });
    const [b, e] = bouts;
    const arc = { p0: b.m, c1: [b.m[0] + b.t[0], b.m[1] + b.t[1]], c2: [e.m[0] + e.t[0], e.m[1] + e.t[1]], p1: e.m };
    let pts = [];
    for (let q = 0; q <= ECHANTILLONS; q++) pts.push(bez(arc, q / ECHANTILLONS));
    if (pts.some((p) => distanceAuxTrous(p, trous) < 4)) { arc.c1 = arc.p0; arc.c2 = arc.p1; pts = pts.map((_, q) => bez(arc, q / ECHANTILLONS)); }
    return pts.map((p, q) => {
      const s = q / ECHANTILLONS;
      let u = [b.u[0] * (1 - s) + e.u[0] * s, b.u[1] * (1 - s) + e.u[1] * s];
      const lu = Math.hypot(u[0], u[1]);
      if (lu < 1e-3) { const a = pts[Math.max(0, q - 1)], c = pts[Math.min(ECHANTILLONS, q + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; u = [-(c[1] - a[1]) / l, (c[0] - a[0]) / l]; }
      else u = [u[0] / lu, u[1] / lu];
      return { p, u, demi: (b.etendue * (1 - s) + e.etendue * s) / 2, libre: 0.45 * distanceAuxTrous(p, trous), clou: f.clou ? Math.min(1, 4 * s) : 1 };
    });
  }

  // Les deux côtés d'une voie à [marge] de ses brins extrêmes : la demi-largeur ne dépasse jamais 0,45 fois la distance au trou le plus
  // proche (la voie ne recouvre aucun trou), et s'annule au clou, où tout converge. Aux bouts, tout ne dépend que du bout : deux faisceaux
  // qui se suivent sur une arête ont les mêmes bords, et la voie se continue sans à-coup.
  function cotesVoie(v, marge) {
    const h = v.map((x) => Math.min(x.demi + marge, x.libre) * x.clou);
    return [-1, 1].map((sg) => v.map((x, q) => [x.p[0] + sg * h[q] * x.u[0], x.p[1] + sg * h[q] * x.u[1]]));
  }

  return { faisceaux, voie, cotesVoie };
})();

if (typeof module !== 'undefined') module.exports = VoieFerree;
