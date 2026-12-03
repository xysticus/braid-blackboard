'use strict';
// Les styles artistiques du banc d'essai (2026-12-02, demande de l'utilisateur : des essais « à vocation plus artistique que
// mathématique ») :
// - l'ASCII art : les lacets posés sur une grille de caractères (ASCII strict, ou traits Unicode aux coins arrondis) ;
// - le pixel art : les lacets en gros pixels, avec leur ombre ;
// - la mosaïque romaine, à la manière de Pompéi : des tesselles le long des lacets, sur un fond de tesselles beiges ;
// - le pointillisme, à la manière de Seurat : des touches de couleurs juxtaposées ;
// - le feutre sur un cahier : des traits de feutre sur une page à réglure Seyès ;
// - la laine : des fils de laine sur la table en bois de la couturière, autour d'épingles.
// Les chevauchements sont permis ; une seule règle : un lacet ne passe jamais sur un trou.
// (Un troisième essai, les voies ferrées dessinées avec ballast, traverses et gares, a été écarté le jour même ; le calcul des voies, gardé
// pour une représentation mathématique à venir, est dans voie_ferree.js.)

const Styles = (() => {
  // ------------------------------------------------------------ commun

  const LIMITES = { ascii: { brins: 5, lettres: 8 }, pixels: { brins: 5, lettres: 10 }, mosaique: { brins: 5, lettres: 10 }, pointillisme: { brins: 5, lettres: 10 }, feutre: { brins: 5, lettres: 10 }, laine: { brins: 5, lettres: 10 }, bulles: { brins: 5, lettres: 14 }, allumettes: { brins: 5, lettres: 14 }, perles: { brins: 5, lettres: 14 }, chainettes: { brins: 5, lettres: 14 }, neon: { brins: 5, lettres: 14 }, oscilloscope: { brins: 5, lettres: 14 }, circuit: { brins: 5, lettres: 14 }, vannerie: { brins: 5, lettres: 14 }, vitrail: { brins: 5, lettres: 14 }, aquarelle: { brins: 5, lettres: 14 }, led: { brins: 5, lettres: 14 }, pointcroix: { brins: 5, lettres: 14 } };   // ASCII : 4 brins et 6 lettres jusqu'au 2026-12-02 (5 brins passent bien)

  // La partie de l'image (coordonnées 800 × 800) que montre la vue du banc (zoom de calculeVue).
  function rectangleVu(v) {
    v = v || { s: 1, tx: 0, ty: 0 };
    return { x0: -v.tx / v.s, y0: -v.ty / v.s, l: 800 / v.s, h: 800 / v.s };
  }

  const paires = (a) => { const r = []; for (let j = 0; j + 1 < a.length; j += 2) r.push([a[j], a[j + 1]]); return r; };

  // Écarte les lacets des trous. Autour de chaque trou, l'application radiale d ↦ R + d (D − R) / D jusqu'à D, l'identité au-delà :
  // croissante, égale à R au trou ; c'est un homéomorphisme du plan privé du trou, qui garde l'ordre des brins emboîtés et ne fait passer
  // aucun brin de l'autre côté du trou. D vaut 2 R, ou moins quand un autre trou est proche : les disques d'influence restent disjoints
  // (D au plus 0,45 fois la distance au trou le plus proche), et R diminue seulement s'il le faut (R au plus D / 1,15). On les applique
  // l'un après l'autre. Coordonnées de la grille (une case = 1). La fonction rendue porte les rayons effectifs ([rayons]), pour dessiner
  // plus petit un trou qui a moins de place.
  function ecarteur(trous, R) {
    const zones = trous.map((h, i) => {
      let m = Infinity;
      trous.forEach((g, j) => { if (j !== i) m = Math.min(m, Math.hypot(g[0] - h[0], g[1] - h[1])); });
      const D = Math.min(2 * R, 0.45 * m);
      return { x: h[0], y: h[1], R: Math.min(R, D / 1.15), D };
    });
    const f = (x, y) => {
      for (const z of zones) {
        const dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy);
        if (d >= z.D || d < 1e-9) continue;
        const e = z.R + d * (z.D - z.R) / z.D;
        x = z.x + dx * e / d; y = z.y + dy * e / d;
      }
      return [x, y];
    };
    f.rayons = zones.map((z) => z.R);
    return f;
  }

  // Les cases parcourues par un lacet : ses points passés dans la grille, écartés des trous, et assez serrés (au plus 0,4 case entre deux,
  // en coupant les segments en deux autant qu'il le faut : l'écarteur étire beaucoup près des trous). Rend des chemins de cases voisines
  // (voisines par un côté ou un coin), coupés là où le lacet sort de la grille.
  // L'identité d'un trou : dans une image, les trous sont rangés par PLACE (de gauche à droite) ; quand deux trous s'échangent, leurs rangs
  // aussi. Tout ce qui est propre à un trou (la couleur de sa pierre ou de sa tête d'épingle, l'angle de ses pétales, la phase de ses
  // spirales…) doit donc suivre le trou lui-même, pas son rang. `identifieLesTrous` le suit d'une image à l'autre de l'ORDRE DU CALCUL (les
  // images se suivent de près : un trou ne bouge que de quelques pixels) par l'affectation de coût minimal entre les positions de deux images
  // consécutives, et pose `image.ident` (ident[rang] = l'identité du trou de ce rang, les identités de la première image étant ses rangs).
  function identifieLesTrous(images) {
    let precedent = null;   // précédent[identité] = [x, y]
    for (const im of images) {
      const pos = paires(im.trous), n = pos.length;
      let ident;
      if (!precedent || precedent.length !== n) ident = pos.map((_, i) => i);
      else {
        const cout = (j, id) => (pos[j][0] - precedent[id][0]) ** 2 + (pos[j][1] - precedent[id][1]) ** 2;
        ident = new Array(n).fill(-1);
        if (n <= 7) {   // toutes les affectations : n! au plus 5 040
          let meilleur = Infinity;
          const essai = (j, pris, somme, cur) => {
            if (somme >= meilleur) return;
            if (j === n) { meilleur = somme; ident = cur.slice(); return; }
            for (let id = 0; id < n; id++) if (!(pris & (1 << id))) { cur[j] = id; essai(j + 1, pris | (1 << id), somme + cout(j, id), cur); }
          };
          essai(0, 0, 0, new Array(n));
        } else {   // beaucoup de trous : le plus proche d'abord
          const paires2 = [];
          for (let j = 0; j < n; j++) for (let id = 0; id < n; id++) paires2.push([cout(j, id), j, id]);
          paires2.sort((a, b) => a[0] - b[0]);
          const pris = new Set();
          for (const [, j, id] of paires2) if (ident[j] < 0 && !pris.has(id)) { ident[j] = id; pris.add(id); }
        }
      }
      precedent = new Array(n);
      ident.forEach((id, j) => { precedent[id] = pos[j]; });
      im.ident = ident;
    }
  }
  const identiteDuTrou = (image, i) => (image.ident ? image.ident[i] : i);

  // Les points d'un lacet passés dans la grille et écartés des trous, au plus 0,4 case l'un de l'autre.
  function points(p, versGrille, ecarte) {
    const image = (x, y) => { const g = versGrille(x, y); return ecarte(g[0], g[1]); };
    const pts = [];
    const coupe = (x0, y0, a, x1, y1, b, prof) => {
      if (prof > 14 || Math.hypot(b[0] - a[0], b[1] - a[1]) <= 0.4) { pts.push(b); return; }
      const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, m = image(xm, ym);
      coupe(x0, y0, a, xm, ym, m, prof + 1);
      coupe(xm, ym, m, x1, y1, b, prof + 1);
    };
    if (p.length < 2) return pts;
    let a = image(p[0], p[1]);
    pts.push(a);
    for (let j = 2; j + 1 < p.length; j += 2) {
      const b = image(p[j], p[j + 1]);
      coupe(p[j - 2], p[j - 1], a, p[j], p[j + 1], b, 0);
      a = b;
    }
    return pts;
  }

  function chemins(p, versGrille, ecarte, cols, lignes) {
    const pts = points(p, versGrille, ecarte);
    const r = [];
    let courant = [];
    for (const q of pts) {
      const x = Math.floor(q[0]), y = Math.floor(q[1]);
      if (x < 0 || y < 0 || x >= cols || y >= lignes) { if (courant.length) r.push(courant); courant = []; continue; }
      const d = courant[courant.length - 1];
      if (d && d[0] === x && d[1] === y) continue;
      if (d && (Math.abs(d[0] - x) > 1 || Math.abs(d[1] - y) > 1)) { r.push(courant); courant = []; }
      courant.push([x, y]);
    }
    if (courant.length) r.push(courant);
    return r;
  }

  // Le « pixel parfait » : un coin en L (trois cases dont la première et la dernière se touchent par un coin) perd sa case du milieu ;
  // le trait reste d'une case d'épaisseur, sans paquet aux tournants.
  function sansCoins(ch) {
    const r = [];
    for (const c of ch) {
      if (r.length >= 2) {
        const a = r[r.length - 2], b = r[r.length - 1];
        if (Math.abs(a[0] - c[0]) === 1 && Math.abs(a[1] - c[1]) === 1 && (b[0] === a[0] || b[1] === a[1]) && (b[0] === c[0] || b[1] === c[1])) r.pop();
      }
      r.push(c);
    }
    return r;
  }

  // Des chemins à voisins par un coin aux chemins à voisins par un côté seulement (les traits Unicode) : entre deux cases qui se touchent
  // par un coin, l'une des deux cases communes, jamais une case de trou.
  function parCotes(ch, interdite) {
    const r = [];
    ch.forEach((c, k) => {
      const d = r[r.length - 1];
      if (d && d[0] !== c[0] && d[1] !== c[1]) {
        const u = [c[0], d[1]], v = [d[0], c[1]];
        r.push(interdite(u[0], u[1]) ? v : u);
      }
      r.push(c);
    });
    return r;
  }

  const hexa = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

  // ------------------------------------------------------------ l'ASCII art

  const ASCII = {
    fond: '#1f2427', grain: '#2b3236', trou: '#f1e6cb', clou: '#e9a66b',
    lacets: ['#e8a87c', '#85c7b3', '#c3a5e0', '#e6c86e', '#e58f9e', '#8fb8de', '#b5c97f', '#d9a26b'],
  };
  const COLONNES = { fin: 110, moyen: 84, gros: 60, tresgros: 44 };
  const POLICE = '"DejaVu Sans Mono", "Menlo", "Consolas", "Liberation Mono", monospace';

  // ASCII strict : la direction de la case (de la précédente à la suivante) donne - | / \ ; un tournant d'horizontal en vertical, . vers
  // le bas et ' vers le haut ; deux lacets différents sur une case, +.
  function caractereAscii(av, ici, ap) {
    const din = av ? [ici[0] - av[0], ici[1] - av[1]] : null, dout = ap ? [ap[0] - ici[0], ap[1] - ici[1]] : null;
    const a = din || dout, b = dout || din;
    const horiz = (d) => d[1] === 0, vert = (d) => d[0] === 0;
    if ((horiz(a) && vert(b)) || (vert(a) && horiz(b))) { const v = vert(a) ? a : b; return v[1] > 0 ? (vert(a) ? "'" : '.') : (vert(a) ? '.' : "'"); }
    const dx = a[0] + b[0], dy = a[1] + b[1];
    if (dx === 0 && dy === 0) return '.';
    let ang = Math.atan2(dy, dx);
    if (ang < 0) ang += Math.PI;
    if (ang < Math.PI / 8 || ang >= 7 * Math.PI / 8) return '-';
    if (ang < 3 * Math.PI / 8) return '\\';
    if (ang < 5 * Math.PI / 8) return '|';
    return '/';
  }

  // Traits Unicode : les côtés par lesquels le lacet entre et sort de la case (N = 1, E = 2, S = 4, O = 8), réunis sur toute la case.
  const TRAITS = { 0: '·', 1: '╵', 2: '╶', 4: '╷', 8: '╴', 5: '│', 10: '─', 6: '╭', 12: '╮', 3: '╰', 9: '╯', 7: '├', 13: '┤', 14: '┬', 11: '┴', 15: '┼' };
  const cote = (d) => d[1] < 0 ? 1 : d[0] > 0 ? 2 : d[1] > 0 ? 4 : 8;

  // La grille de caractères d'une image : { cols, lignes, cw, ch, police, cases (caractère, couleur ou null), texte }.
  // La plus petite distance entre deux trous sur toutes les images du film, dans la métrique des cases (la hauteur divisée par [k], le
  // rapport de la hauteur à la largeur d'une case) ; gardée tant que le film et k ne changent pas.
  let memoire = { images: null, n: 0, k: 0, q: Infinity };
  function plusPetiteDistance(images, k) {
    if (memoire.images === images && memoire.n === images.length && memoire.k === k) return memoire.q;
    let q = Infinity;
    for (const im of images) {
      const t = im.trous;
      if (!t) continue;
      for (let a = 0; a + 1 < t.length; a += 2) for (let b = a + 2; b + 1 < t.length; b += 2) q = Math.min(q, Math.hypot(t[a] - t[b], (t[a + 1] - t[b + 1]) / k));
    }
    memoire = { images, n: images.length, k, q };
    return q;
  }

  function grilleAscii(ctx, image, rect, opts) {
    ctx.font = `100px ${POLICE}`;
    const avance = ctx.measureText('M').width / 100 || 0.6;
    // Assez de colonnes pour que deux trous soient toujours à plus de 3,7 cases l'un de l'autre, sur tout le film : l'écarteur garde alors
    // son rayon de 1,5 case (au-delà de √2), et aucun lacet ne partage la case d'un trou, même quand deux trous se croisent.
    let cols = COLONNES[opts.grain] || COLONNES.moyen;
    const q = opts.images ? plusPetiteDistance(opts.images, 1.17 / avance) : Infinity;
    const voulu = Math.min(220, Math.ceil(3.7 * rect.l / q));
    const affine = voulu > cols;
    if (affine) cols = voulu;
    const cw = rect.l / cols;
    const taille = cw / avance, ch = taille * 1.17;
    const lignes = Math.floor(rect.h / ch);
    const versGrille = (x, y) => [(x - rect.x0) / cw, (y - rect.y0) / ch];
    const trous = paires(image.trous).map(([x, y]) => versGrille(x, y));
    const ecarte = ecarteur(trous, 1.5);   // au-delà de √2 case du trou : jamais dans sa case
    const caseTrou = new Set(trous.map(([x, y]) => Math.floor(x) + ',' + Math.floor(y)));
    const interdite = (x, y) => caseTrou.has(x + ',' + y);
    const cases = new Map();
    const traits = opts.jeu === 'traits';
    image.lacets.forEach((p, i) => {
      const couleur = ASCII.lacets[(image.indices ? image.indices[i] : i) % ASCII.lacets.length];
      for (let ch0 of chemins(p, versGrille, ecarte, cols, lignes)) {
        ch0 = traits ? parCotes(ch0, interdite) : sansCoins(ch0);   // ASCII strict : sans coins en L, les marches deviennent des / et des \
        ch0.forEach((c, k) => {
          if (interdite(c[0], c[1])) return;
          const cle = c[0] + ',' + c[1];
          const av = ch0[k - 1], ap = ch0[k + 1];
          const ancien = cases.get(cle);
          if (traits) {
            let bits = ancien ? ancien.bits : 0;
            if (av) bits |= cote([av[0] - c[0], av[1] - c[1]]);
            if (ap) bits |= cote([ap[0] - c[0], ap[1] - c[1]]);
            cases.set(cle, { bits, car: TRAITS[bits], couleur, gras: true });   // en gras : des traits plus lisibles
          } else {
            const car = caractereAscii(av, c, ap);
            cases.set(cle, { car: ancien && ancien.car !== car && ancien.couleur !== couleur ? '+' : car, couleur });
          }
        });
      }
    });
    for (const [x, y] of trous) cases.set(Math.floor(x) + ',' + Math.floor(y), { car: traits ? '●' : 'O', couleur: ASCII.trou, gras: true, grand: true, disque: traits });
    for (const [x, y] of paires(image.clou).map(([x, y]) => versGrille(x, y))) {
      const cle = Math.floor(x) + ',' + Math.floor(y);
      if (!caseTrou.has(cle)) cases.set(cle, { car: traits ? '◆' : '*', couleur: ASCII.clou, gras: true });
    }
    if (opts.bandeaux && rect.contenu) bandeauxAscii(cases, cols, lignes, cw, ch, rect, opts, traits);
    return { cols, lignes, cw, ch, taille, cases, affine };
  }

  // Les bandeaux de l'ASCII art, dans la grille : le titre en grosses lettres faites de caractères (█ ou #), entre deux lignes de décor
  // (═◆═ ou =*=), et les générateurs écrits en caractères, chacun de la couleur du lacet dont le trou passe au-dessus, la lettre en cours
  // soulignée (▀ ou ^). Ils passent dans le texte copié.
  function bandeauxAscii(cases, cols, lignes, cw, ch, rect, opts, traits) {
    const r0 = Math.floor((rect.contenu.y0 - rect.y0) / ch), r1 = Math.ceil((rect.contenu.y1 - rect.y0) / ch);
    const pose = (x, y, car, couleur, gras = false) => { if (x >= 0 && y >= 0 && x < cols && y < lignes) cases.set(x + ',' + y, { car, couleur, gras }); };
    if (r0 >= 9 && opts.titre) {
      // la toile : un pixel par colonne ; en hauteur, une ligne vaut ch / cw pixels (les cases sont plus hautes que larges) ; un titre long
      // rapetisse, puis passe sur deux lignes (moins de 5 lignes de haut : illisible)
      const pasY = ch / cw, police = '"DejaVu Sans", Verdana, sans-serif';
      const hMax = Math.min(12, Math.floor((r0 - 4) * 0.7));
      const { lignes: lt, h: hl } = lignesQuiTiennent(opts.titre, hMax * pasY / 1.15, 0.9 * cols, 5 * pasY / 1.15, police, 1.1, 800);
      const masques = lt.map((l) => masqueDeTexte(l, hl, police, 1.1, 800));
      const lignesTitre = masques.reduce((a, m) => a + Math.round(m.h / pasY), 0), y0 = Math.max(2, Math.round(r0 / 2 - lignesTitre / 2));
      let yy = y0;
      for (const m of masques) {
        const n = Math.round(m.h / pasY), x0 = Math.round(cols / 2 - m.larg / 2);
        for (let j = 0; j < n; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, Math.round((j + 0.5) * pasY))) pose(x0 + i, yy + j, traits ? '█' : '#', ASCII.trou, true);
        yy += n;
      }
      for (const y of [y0 - 2, y0 + lignesTitre + 1]) for (let x = Math.round(cols * 0.08); x < Math.round(cols * 0.92); x++) pose(x, y, (x % 6 === 3) ? (traits ? '◆' : '*') : (traits ? '═' : '='), ASCII.clou);
    }
    const t = opts.ticker;
    if (t && t.lettres && t.lettres.length && lignes - r1 >= 3) {
      const y = Math.round((r1 + lignes) / 2), noms = t.lettres.map(nomGenerateur);
      const pas = Math.max(...noms.map((n) => n.length)) + 3, courante = Math.min(noms.length - 1, Math.max(0, Math.floor(t.position)));
      noms.forEach((n, j) => {
        const xc = Math.round(cols / 2 + (j + 0.5 - t.position) * pas), x0 = xc - Math.floor(n.length / 2);
        const couleur = ASCII.lacets[(t.couleurs && t.couleurs[j] !== undefined ? t.couleurs[j] : 0) % ASCII.lacets.length];
        [...n].forEach((car, i) => pose(x0 + i, y, car, couleur, j === courante));
        if (j === courante) for (let i = 0; i < n.length; i++) pose(x0 + i, y + 1, traits ? '▀' : '^', couleur);
      });
    }
  }

  function texteAscii(g) {
    const r = [];
    for (let y = 0; y < g.lignes; y++) {
      let l = '';
      for (let x = 0; x < g.cols; x++) { const c = g.cases.get(x + ',' + y); l += c ? c.car : ' '; }
      r.push(l.replace(/\s+$/, ''));
    }
    while (r.length && r[r.length - 1] === '') r.pop();
    while (r.length && r[0] === '') r.shift();
    return r.join('\n') + '\n';
  }

  let derniereGrille = null;

  function ascii(ctx, image, rect, opts) {
    const g = grilleAscii(ctx, image, rect, opts);
    derniereGrille = g;
    ctx.fillStyle = ASCII.fond;
    ctx.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${g.taille}px ${POLICE}`;
    ctx.fillStyle = ASCII.grain;   // un grain très discret : un point toutes les deux cases
    for (let y = 0; y < g.lignes; y += 2) for (let x = (y / 2) % 2; x < g.cols; x += 2) if (!g.cases.has(x + ',' + y)) ctx.fillText('·', rect.x0 + (x + 0.5) * g.cw, rect.y0 + (y + 0.5) * g.ch);
    for (const [cle, c] of g.cases) {
      const [x, y] = cle.split(',').map(Number);
      ctx.fillStyle = c.couleur;
      if (c.disque) {   // le trou des traits Unicode : un vrai disque (le ● de la police est trop petit), ● dans le texte copié
        ctx.beginPath(); ctx.arc(rect.x0 + (x + 0.5) * g.cw, rect.y0 + (y + 0.5) * g.ch, 0.62 * g.cw, 0, 2 * Math.PI); ctx.fill();
        continue;
      }
      ctx.font = `${c.gras ? 'bold ' : ''}${c.grand ? 1.25 * g.taille : g.taille}px ${POLICE}`;
      ctx.fillText(c.car, rect.x0 + (x + 0.5) * g.cw, rect.y0 + (y + 0.5) * g.ch);
    }
  }

  // ------------------------------------------------------------ le pixel art

  const PIXELS = {
    fondHaut: '#282142', fondBas: '#1e2237', etoile: '#3d3760', etoileVive: '#8d86b8',
    fosse: '#120f1d', bord: '#efe1bd', reflet: '#fff7de',
    clou: '#f0c05a', bordClou: '#5b3d1f',
    lacets: [['#f4a46a', '#9c5934'], ['#5fbfb4', '#2c6a6a'], ['#b7a1e0', '#5f5091'], ['#f2d47c', '#9c7b34'],
             ['#ec8ca3', '#94445e'], ['#8db9e3', '#46699a'], ['#abc781', '#5a763a'], ['#ea9a7d', '#93503b']],
  };
  const TAILLES = { fin: 4, moyen: 6, gros: 9, tresgros: 12 };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // Les pixels d'une image (RVBA, une case de la grille = un pixel) : { pix, cols, lignes, cote } ; dessinés par [pixels], encodés par
  // l'export GIF.
  function grillePixels(image, rect, opts) {
    const cote = TAILLES[opts.grain] || TAILLES.moyen;
    const cols = Math.round(rect.l / cote), lignes = Math.round(rect.h / cote);
    const versGrille = (x, y) => [(x - rect.x0) / cote, (y - rect.y0) / cote];
    const trous = paires(image.trous).map(([x, y]) => versGrille(x, y));
    // le trou : sa fosse (cases à moins de 1,5 de sa case) et son bord (à moins de 2,3) ; un lacet reste au-delà de 2,3 + √2 cases du trou
    const ecarte = ecarteur(trous, 3.8);
    const pix = new Uint8ClampedArray(cols * lignes * 4);
    const pose = (x, y, c) => {
      if (x < 0 || y < 0 || x >= cols || y >= lignes) return;
      const k = 4 * (y * cols + x), v = hexa(c);
      pix[k] = v[0]; pix[k + 1] = v[1]; pix[k + 2] = v[2]; pix[k + 3] = 255;
    };
    // le fond : un dégradé vertical tramé (Bayer 4 × 4) entre deux tons, et quelques étoiles fixes
    for (let y = 0; y < lignes; y++) for (let x = 0; x < cols; x++) pose(x, y, (y / lignes) * 16 > BAYER[(y % 4) * 4 + (x % 4)] ? PIXELS.fondBas : PIXELS.fondHaut);
    const hache = (k) => { let h = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
    for (let k = 0; k < cols * lignes / 140; k++) {   // des étoiles fixes, à la même place d'une image à l'autre ; une sur six, plus claire, en croix
      const x = hache(2 * k) % cols, y = hache(2 * k + 1) % lignes;
      pose(x, y, PIXELS.etoile);
      if (k % 6 === 0) { pose(x, y, PIXELS.etoileVive); pose(x - 1, y, PIXELS.etoile); pose(x + 1, y, PIXELS.etoile); pose(x, y - 1, PIXELS.etoile); pose(x, y + 1, PIXELS.etoile); }
    }
    const traces = image.lacets.map((p, i) => ({ couleurs: PIXELS.lacets[(image.indices ? image.indices[i] : i) % PIXELS.lacets.length], chemins: chemins(p, versGrille, ecarte, cols, lignes).map(sansCoins) }));
    for (const t of traces) for (const ch of t.chemins) for (const [x, y] of ch) pose(x + 1, y + 1, t.couleurs[1]);   // les ombres d'abord
    for (const t of traces) for (const ch of t.chemins) for (const [x, y] of ch) pose(x, y, t.couleurs[0]);
    trous.forEach(([hx, hy], i) => {
      // le trou : sa fosse et son bord ; quand deux trous se croisent de près, l'écarteur a moins de place et le trou rapetisse d'autant
      // (son bord reste à plus de √2 case de tout lacet)
      const bord = Math.min(2.3, Math.max(0.6, ecarte.rayons[i] - 1.42)), fosse = bord > 1.6 ? 1.5 : bord > 1 ? 1.01 : 0.6;
      const cx = Math.floor(hx), cy = Math.floor(hy);
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy);
        if (d < fosse) pose(cx + dx, cy + dy, PIXELS.fosse);
        else if (d < bord) pose(cx + dx, cy + dy, dx < 0 && dy < 0 ? PIXELS.reflet : PIXELS.bord);
      }
    });
    for (const [x, y] of paires(image.clou).map(([x, y]) => versGrille(x, y))) {
      const cx = Math.floor(x), cy = Math.floor(y);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d <= 1) pose(cx + dx, cy + dy, PIXELS.clou); else if (d === 2) pose(cx + dx, cy + dy, PIXELS.bordClou);
      }
    }
    if (opts.bandeaux && rect.contenu) bandeauxPixels(pose, cols, lignes, cote, rect, opts);
    return { pix, cols, lignes, cote };
  }

  // Les bandeaux du pixel art, dans la grille de pixels : le titre en lettres de pixels crème ombrées, entre deux frises en zigzag, et les
  // générateurs en pixels de la couleur du lacet dont le trou passe au-dessus, la lettre en cours soulignée d'or.
  function bandeauxPixels(pose, cols, lignes, cote, rect, opts) {
    const haut = (rect.contenu.y0 - rect.y0) / cote, bas = (rect.y0 + rect.h - rect.contenu.y1) / cote;
    const peint = (m, x0, y0, c, ombre) => {
      for (let j = 0; j < m.h; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, j)) pose(x0 + i + 1, y0 + j + 1, ombre);
      for (let j = 0; j < m.h; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, j)) pose(x0 + i, y0 + j, c);
    };
    if (haut >= 18 && opts.titre) {
      // un titre long rapetisse, puis passe sur deux lignes (moins de 7 pixels de haut : illisible)
      const police = '"DejaVu Sans", Verdana, sans-serif';
      const { lignes, h } = lignesQuiTiennent(opts.titre, Math.min(16, Math.floor(haut * 0.32)), 0.9 * cols, 7, police, 1.1, 800);
      const masques = lignes.map((l) => masqueDeTexte(l, Math.max(5, Math.floor(h)), police, 1.1, 800));
      const hauteur = masques.reduce((a, m) => a + m.h, 0) - (masques.length - 1) * 4;
      const y0 = Math.round(haut / 2 - hauteur / 2);
      let y = y0;
      for (const m of masques) { peint(m, Math.round(cols / 2 - m.larg / 2), y, PIXELS.bord, PIXELS.fosse); y += m.h - 4; }
      const m = { h: hauteur };
      for (const y of [y0 - 2, y0 + m.h + 1]) for (let x = Math.round(cols * 0.08); x < Math.round(cols * 0.92); x++) pose(x, y + ((x >> 1) % 2), PIXELS.etoileVive);
    }
    const t = opts.ticker;
    if (t && t.lettres && t.lettres.length && bas >= 10) {
      const hl = Math.min(11, Math.floor(bas * 0.35)), masques = t.lettres.map((k) => masqueDeTexte(nomGenerateur(k), hl, '"DejaVu Sans", Verdana, sans-serif', 1.05, 700));
      const pas = Math.max(...masques.map((m) => m.larg)) + 3, courante = Math.min(masques.length - 1, Math.max(0, Math.floor(t.position)));
      const yc = (rect.contenu.y1 - rect.y0) / cote + bas / 2;
      masques.forEach((m, j) => {
        const xc = cols / 2 + (j + 0.5 - t.position) * pas, x0 = Math.round(xc - m.larg / 2), y0 = Math.round(yc - m.h / 2);
        const c = PIXELS.lacets[(t.couleurs && t.couleurs[j] !== undefined ? t.couleurs[j] : 0) % PIXELS.lacets.length];
        peint(m, x0, y0, c[0], c[1]);
        if (j === courante) for (let i = 0; i < m.larg; i++) pose(x0 + i, y0 + m.h, PIXELS.clou);
      });
    }
  }

  function pixels(ctx, image, rect, opts) {
    const { pix, cols, lignes, cote } = grillePixels(image, rect, opts);
    const hors = document.createElement('canvas');
    hors.width = cols; hors.height = lignes;
    hors.getContext('2d').putImageData(new ImageData(pix, cols, lignes), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(hors, rect.x0, rect.y0, cols * cote, lignes * cote);
    ctx.imageSmoothingEnabled = true;
  }

  // ------------------------------------------------------------ la mosaïque romaine

  // À la manière des mosaïques de Pompéi : chaque lacet est une rangée de tesselles posées le long du trait (opus vermiculatum), bordée de
  // part et d'autre d'une rangée de tesselles du fond qui suit son contour (l'andamento) ; le fond est une grille de tesselles beiges
  // (opus tessellatum), coupées net au bord de ce contour. Tout est un peu irrégulier (position, angle, taille, coins, teinte : c'est fait
  // main), les joints de mortier se voient, chaque tesselle a un léger biseau, et un grain de pierre couvre le tout. Les trous sont des
  // rosaces sombres, le clou un losange de terre cuite. Même écarteur que le pixel art : le centre d'une tesselle de lacet reste à plus de
  // R cases du trou, la tesselle à plus de R − 0,75, et la rosace ne dépasse pas ce rayon (plus petite quand deux trous se croisent de près).
  const MOSAIQUE = {
    mortier: '#ab9f88', fonds: ['#d9cbab', '#d3c4a2', '#ddd0b2', '#cfbf9c', '#d6c8a6', '#e0d4b8', '#cdbd98', '#d8c7a0'],
    lacets: ['#9c3d2c', '#c08a35', '#44606f', '#5f6f3b', '#7c4b62', '#8c5a3e', '#2f2b27', '#b56d3e'],
    rosace: '#2b2420', petales: '#3d332c', clou: '#a9452f', coeurClou: '#d2a24c',
  };
  const TESSELLES = { fin: 5, moyen: 7, gros: 10, tresgros: 16 };
  const RAYON_MOSAIQUE = 2.2;
  const DESCENTE_MEANDRE = 4;   // en format vertical : le méandre descendu de 4 tesselles sous le titre

  // un nombre pseudo-aléatoire stable dans [0, 1) pour deux entiers (les irrégularités ne changent pas d'une image à l'autre)
  const alea = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  // quelques nuances d'une couleur (± 9 % de luminosité), pour que deux tesselles voisines ne soient jamais tout à fait pareilles
  const nuancesDe = new Map();
  const nuances = (c) => {
    if (!nuancesDe.has(c)) {
      const v = hexa(c);
      nuancesDe.set(c, [-0.09, -0.05, -0.02, 0, 0.02, 0.05, 0.08].map((t) => '#' + v.map((x) => Math.round(t < 0 ? x * (1 + t) : x + (255 - x) * t).toString(16).padStart(2, '0')).join('')));
    }
    return nuancesDe.get(c);
  };

  // une tesselle : un carré de côté [cote] (en cases), tourné de [ang], aux coins un peu irréguliers, et son biseau (le coin haut gauche plus
  // clair, le bas droit plus sombre)
  function tesselle(ctx, x, y, ang, cote, couleur, g1, g2) {
    const c = Math.cos(ang), s = Math.sin(ang), h = cote / 2;
    const coins = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([u, v], i) => {
      const j = (alea(g1 * 7 + i, g2) - 0.5) * 0.12;
      return [x + (u + j) * c - (v - j) * s, y + (u + j) * s + (v - j) * c];
    });
    ctx.fillStyle = couleur;
    ctx.beginPath(); ctx.moveTo(coins[0][0], coins[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(coins[i][0], coins[i][1]); ctx.closePath(); ctx.fill();
    // le biseau : deux liserés le long des bords (pas deux moitiés : la tesselle aurait l'air d'une pyramide)
    const m = [(coins[0][0] + coins[2][0]) / 2, (coins[0][1] + coins[2][1]) / 2];
    const dedans = (q) => [q[0] + (m[0] - q[0]) * 0.28, q[1] + (m[1] - q[1]) * 0.28];
    const i0 = dedans(coins[0]), i1 = dedans(coins[1]), i2 = dedans(coins[2]), i3 = dedans(coins[3]);
    ctx.fillStyle = 'rgba(255, 250, 235, 0.16)';
    ctx.beginPath(); ctx.moveTo(coins[3][0], coins[3][1]); ctx.lineTo(coins[0][0], coins[0][1]); ctx.lineTo(coins[1][0], coins[1][1]);
    ctx.lineTo(i1[0], i1[1]); ctx.lineTo(i0[0], i0[1]); ctx.lineTo(i3[0], i3[1]); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(40, 25, 10, 0.16)';
    ctx.beginPath(); ctx.moveTo(coins[1][0], coins[1][1]); ctx.lineTo(coins[2][0], coins[2][1]); ctx.lineTo(coins[3][0], coins[3][1]);
    ctx.lineTo(i3[0], i3[1]); ctx.lineTo(i2[0], i2[1]); ctx.lineTo(i1[0], i1[1]); ctx.closePath(); ctx.fill();
  }

  // Le fond (mortier et grille de tesselles beiges) et le grain de pierre, dessinés une fois pour une taille de toile et un grain donnés.
  let fondMosaique = { cle: '', fond: null, grain: null };
  function fondsMosaique(cols, lignes, echelle) {
    const cle = cols + 'x' + lignes + '@' + echelle;
    if (fondMosaique.cle === cle) return fondMosaique;
    const L = Math.ceil(cols * echelle), H = Math.ceil(lignes * echelle);
    const fond = document.createElement('canvas'); fond.width = L; fond.height = H;
    const f = fond.getContext('2d');
    f.setTransform(echelle, 0, 0, echelle, 0, 0);
    f.fillStyle = MOSAIQUE.mortier; f.fillRect(0, 0, cols, lignes);
    for (let j = 0; j < lignes; j++) for (let i = 0; i < cols; i++) {
      const dx = (alea(i, j) - 0.5) * 0.14, dy = (alea(j + 917, i) - 0.5) * 0.14, ang = (alea(i + 31, j + 77) - 0.5) * 0.14;
      const teinte = MOSAIQUE.fonds[Math.floor(alea(i * 3 + 1, j * 5 + 2) * MOSAIQUE.fonds.length)];
      tesselle(f, i + 0.5 + dx, j + 0.5 + dy, ang, 0.84 + (alea(i, j + 4242) - 0.5) * 0.08, nuances(teinte)[Math.floor(alea(j, i + 99) * 7)], i, j);
    }
    // le grain de pierre : un bruit doux (taches de deux tailles), posé en lumière douce sur toute l'image à chaque dessin
    const grain = document.createElement('canvas'); grain.width = L; grain.height = H;
    const g = grain.getContext('2d'), im = g.createImageData(L, H), d = im.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const v = 128 + (alea(x, y) - 0.5) * 70 + (alea(x >> 2, (y >> 2) + 5000) - 0.5) * 40;
      const k = 4 * (y * L + x); d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    fondMosaique = { cle, fond, grain };
    return fondMosaique;
  }

  // Rend vrai si les tesselles ont dû rapetisser pour ce film (deux trous qui se croisent de près).
  function mosaique(ctx, image, rect, opts) {
    // des tesselles assez petites pour que deux trous soient toujours à plus de 2,9 tesselles l'un de l'autre, sur tout le film : l'écarteur
    // garde alors un rayon d'au moins 1,13 tesselle, et la rosace (rayon − 0,75) ne touche jamais une tesselle de lacet
    let u = TESSELLES[opts.grain] || TESSELLES.moyen;
    const q = opts.images ? plusPetiteDistance(opts.images, 1) : Infinity;
    const reduit = q / 2.9 < u;
    if (reduit) u = Math.max(2, q / 2.9);
    const cols = Math.ceil(rect.l / u), lignes = Math.ceil(rect.h / u);
    const echelle = Math.max(1, ctx.getTransform().a * u);   // pixels de la toile par case
    const { fond, grain } = fondsMosaique(cols, lignes, echelle);
    ctx.save();
    ctx.translate(rect.x0, rect.y0); ctx.scale(u, u);   // on dessine en cases
    ctx.beginPath(); ctx.rect(0, 0, rect.l / u, rect.h / u); ctx.clip();   // rien hors du cadre (les générateurs qui défilent, dans l'aperçu vertical)
    ctx.drawImage(fond, 0, 0, fond.width / echelle, fond.height / echelle);
    // en format vertical, le méandre descend de 4 tesselles (il se dégage du titre) ; les bandeaux en tiennent compte
    const descente = opts.bandeaux && rect.contenu ? DESCENTE_MEANDRE : 0;
    const versGrille = (x, y) => [(x - rect.x0) / u, (y - rect.y0) / u + descente];
    const trous = paires(image.trous).map(([x, y]) => versGrille(x, y));
    const ecarte = ecarteur(trous, RAYON_MOSAIQUE);
    const traits = image.lacets.map((p, i) => ({ i: image.indices ? image.indices[i] : i, pts: points(Array.from(p), versGrille, ecarte) }));
    // les tesselles le long d'un trait, tous les [pas] (abscisse curviligne), décalées de [decal] perpendiculairement
    const pose = (pts, pas, decal) => {
      const r = [];
      let reste = pas / 2;
      for (let q = 1; q < pts.length; q++) {
        const a = pts[q - 1], b = pts[q], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-9) continue;
        const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
        let s = reste;
        while (s <= l) { r.push([a[0] + s * tx - decal * ty, a[1] + s * ty + decal * tx, Math.atan2(ty, tx)]); s += pas; }
        reste = s - l;
      }
      return r;
    };
    // 1. le mortier sous les traits et leur contour (les tesselles du fond y sont comme taillées au bord)
    ctx.strokeStyle = MOSAIQUE.mortier; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const t of traits) { if (t.pts.length < 2) continue; ctx.beginPath(); ctx.moveTo(t.pts[0][0], t.pts[0][1]); for (const q of t.pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); }
    // 2. l'andamento : une rangée de tesselles du fond de part et d'autre de chaque trait
    traits.forEach((t, n) => {
      for (const sg of [-1, 1]) pose(t.pts, 1, sg).forEach(([x, y, a], k) => {
        const teinte = MOSAIQUE.fonds[Math.floor(alea(k * 13 + n, sg + 3) * MOSAIQUE.fonds.length)];
        tesselle(ctx, x, y, a + (alea(k, n * 2 + sg) - 0.5) * 0.12, 0.82, nuances(teinte)[Math.floor(alea(n, k * 7 + sg) * 7)], k + 5000 * n, sg);
      });
    });
    // 3. les lacets
    for (const t of traits) {
      const ns = nuances(MOSAIQUE.lacets[t.i % MOSAIQUE.lacets.length]);
      pose(t.pts, 1, 0).forEach(([x, y, a], k) => tesselle(ctx, x, y, a + (alea(k, t.i + 100) - 0.5) * 0.14, 0.84 + (alea(t.i + 7, k) - 0.5) * 0.1, ns[Math.floor(alea(k, t.i) * 7)], k, t.i + 200));
    }
    // 4. les rosaces (les trous) et le clou
    trous.forEach(([x, y], i) => {
      const id = identiteDuTrou(image, i), r = Math.max(0.2, Math.min(1.25, ecarte.rayons[i] - 0.75));
      ctx.fillStyle = MOSAIQUE.mortier; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      if (r > 0.8) for (let k = 0; k < 7; k++) {
        const a = k * 2 * Math.PI / 7 + id;
        tesselle(ctx, x + 0.68 * r * Math.cos(a), y + 0.68 * r * Math.sin(a), a, 0.36 * r, MOSAIQUE.petales, k, id + 300);
      }
      ctx.fillStyle = MOSAIQUE.rosace; ctx.beginPath(); ctx.arc(x, y, (r > 0.8 ? 0.4 : 0.85) * r, 0, 2 * Math.PI); ctx.fill();
    });
    for (const [x, y] of paires(image.clou).map(([x, y]) => versGrille(x, y))) {
      tesselle(ctx, x, y, Math.PI / 4, 1.3, MOSAIQUE.clou, 1, 400);
      tesselle(ctx, x, y, Math.PI / 4, 0.5, MOSAIQUE.coeurClou, 2, 401);
    }
    // 4 bis. en format vertical : le titre en tesselles (comme une inscription de Pompéi) entre deux frises de grecques, en haut ; les
    // générateurs qui défilent, en bas (la lettre en cours au milieu, en or)
    if (opts.bandeaux && rect.contenu) bandeauxRomains(ctx, rect, opts, u, cols);
    // 5. le grain de pierre sur le tout
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.55;
    ctx.drawImage(grain, 0, 0, grain.width / echelle, grain.height / echelle);
    ctx.restore();
    return reduit;
  }

  // Un texte posé en tesselles : écrit dans une toile hors écran d'une case par pixel, puis une tesselle (alignée sur la grille du fond)
  // partout où la lettre couvre la case. (x, y) : le centre du texte, en cases ; `haut` : la hauteur des lettres, en cases.
  function texteEnTesselles(ctx, texte, x, y, haut, couleurs, graine) {
    const t = document.createElement('canvas'), c = t.getContext('2d', { willReadFrequently: true });
    const police = `700 ${Math.round(haut)}px Georgia, "DejaVu Serif", serif`;
    c.font = police;
    // les lettres élargies de 25 % : en peu de cases, les jambages du « m » se touchaient (il se lisait « n »)
    const etire = 1.25;
    const larg = Math.ceil(etire * c.measureText(texte).width) + 4, h = Math.ceil(haut * 1.4) + 4;
    t.width = larg; t.height = h;
    c.font = police; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#000';
    c.setTransform(etire, 0, 0, 1, larg / 2, 0);
    c.fillText(texte, 0, h / 2);
    const d = c.getImageData(0, 0, larg, h).data;
    const i0 = Math.round(x - larg / 2), j0 = Math.round(y - h / 2);
    for (let j = 0; j < h; j++) for (let i = 0; i < larg; i++) {
      if (d[4 * (j * larg + i) + 3] < 110) continue;
      const ci = i0 + i, cj = j0 + j;
      const teinte = couleurs[Math.floor(alea(ci + graine, cj) * couleurs.length)];
      tesselle(ctx, ci + 0.5, cj + 0.5, (alea(ci, cj + graine) - 0.5) * 0.12, 0.86, nuances(teinte)[Math.floor(alea(cj, ci) * 7)], ci, cj + graine);
    }
    return larg;
  }

  // Une frise de grecques (le méandre des Grecs et des Romains) en tesselles sombres : un motif de 7 cases de large et de 7 de haut,
  // répété (une spirale carrée, reliée à la suivante par le bas) ; (x0, y0) : le coin haut gauche, en cases ; `largeur` : en cases.
  const GRECQUE = ['######.', '#....#.', '#.##.#.', '#.#..#.', '#.####.', '#......', '#######'];
  function frise(ctx, x0, y0, largeur, graine) {
    for (let j = 0; j < GRECQUE.length; j++) for (let i = 0; i < largeur; i++) {
      const motif = GRECQUE[j][i % 7];
      if (motif !== '#') continue;
      tesselle(ctx, x0 + i + 0.5, y0 + j + 0.5, (alea(i, j + graine) - 0.5) * 0.1, 0.86, nuances(MOSAIQUE.lacets[6])[Math.floor(alea(j, i + graine) * 7)], i, j + graine);
    }
  }

  function bandeauxRomains(ctx, rect, opts, u, cols) {
    // la place libre, en cases (le méandre est descendu de DESCENTE_MEANDRE cases ; le titre garde la place qu'il avait avant)
    const haut = (rect.contenu.y0 - rect.y0) / u, bas = (rect.y0 + rect.h - rect.contenu.y1) / u - DESCENTE_MEANDRE;
    const titre = opts.titre || 'Mosaïque';
    if (haut > 14) {
      // le bloc (frise, titre, frise) centré dans la place libre, avec au moins 4 cases de marge au-dessus de la frise du haut
      const marge = 4;
      // la hauteur des lettres (le bloc fait 7 + 1 + 1,9 hl + 1 + 7 cases), plus une rangée de tesselles au-dessus et une au-dessous (demande
      // de l'utilisateur : en grain gros, sans elles, le titre n'avait que 6 rangées et ne se lisait pas) ; jamais moins de 8 rangées
      const hMax = Math.max(8, Math.min(22, (haut - marge - 16) / 2.1) + 2);
      // le titre tient dans 90 % de la largeur : un titre long rapetisse, puis passe sur deux lignes (moins de 8 rangées : illisible)
      const { lignes, h: hl } = lignesQuiTiennent(titre, hMax, 0.9 * cols, 8, 'Georgia, "DejaVu Serif", serif', 1.25, 700);
      const demi = lignes.length === 1 ? 0.95 * hl : 1.7 * hl;   // la demi-hauteur du texte, interligne compris
      const bloc = 16 + 2 * demi;
      // l'ensemble remonté de 2 tesselles, et les frises desserrées d'une tesselle autour du texte (demande de l'utilisateur : le méandre se
      // dégage) ; la frise du haut garde au moins une tesselle de marge
      const yc = Math.max(marge, (haut - bloc) / 2) + 8 + demi - 2;
      const largeurFrise = Math.floor(cols * 0.86 / 7) * 7 + 1, xf = Math.round((cols - largeurFrise) / 2);
      frise(ctx, xf, Math.max(1, Math.round(yc - demi - 9)), largeurFrise, 900);
      lignes.forEach((l, i) => texteEnTesselles(ctx, l, cols / 2, yc + (lignes.length === 1 ? 0 : (i - 0.5) * 1.5 * hl), hl, [MOSAIQUE.lacets[0], MOSAIQUE.lacets[5]], 700 + i));
      frise(ctx, xf, Math.round(yc + demi + 2), largeurFrise, 950);
    }
    const t = opts.ticker;
    if (t && t.lettres && t.lettres.length && bas > 10) {
      // les générateurs en file, à espacement régulier ; la file glisse pour que la lettre en cours (position, réelle) soit au milieu
      const hl = Math.min(14, bas * 0.38), yc = (rect.contenu.y1 - rect.y0) / u + DESCENTE_MEANDRE + bas * 0.5;
      const nom = (k) => 'σ' + String(Math.abs(k)).replace(/\d/g, (c) => '₀₁₂₃₄₅₆₇₈₉'[Number(c)]) + (k < 0 ? '⁻¹' : '');
      // l'espacement : la plus large des lettres (σᵢ⁻¹), plus un blanc d'une demi-lettre
      const m = document.createElement('canvas').getContext('2d');
      m.font = `700 ${Math.round(hl)}px Georgia, "DejaVu Serif", serif`;
      const pas = Math.max(...t.lettres.map((k) => m.measureText(nom(k)).width)) + 0.6 * hl;
      const courante = Math.min(t.lettres.length - 1, Math.max(0, Math.floor(t.position)));
      t.lettres.forEach((k, j) => {
        const x = cols / 2 + (j + 0.5 - t.position) * pas;
        if (x < -pas || x > cols + pas) return;
        // la couleur du trou qui passe au-dessus pendant ce demi-tour (celle du lacet qui l'entoure) ; la lettre en cours soulignée d'or
        const c = t.couleurs && t.couleurs[j] !== undefined ? MOSAIQUE.lacets[t.couleurs[j] % MOSAIQUE.lacets.length] : MOSAIQUE.lacets[6];
        const largeur = texteEnTesselles(ctx, nom(k), x, yc, hl, [c], 300 + j * 17);
        if (j === courante) for (let i = Math.round(x - largeur / 2); i < Math.round(x + largeur / 2); i++) {
          tesselle(ctx, i + 0.5, Math.round(yc + 0.85 * hl) + 0.5, 0, 0.86, nuances('#b8842a')[Math.floor(alea(i, 77) * 7)], i, 811);
        }
      });
    }
  }

  // ------------------------------------------------------------ le pointillisme

  // À la manière de Seurat : rien que des touches rondes. Chaque lacet est une bande de touches le long du trait, mêlant sa couleur, une teinte
  // plus claire, une couleur voisine et quelques touches de la complémentaire (le mélange se fait dans l'œil) ; le fond est clair, plus bleu
  // et lavande en haut (un ciel), plus vert et jaune en bas (une herbe), avec la bordure peinte en touches que Seurat mettait à ses toiles.
  // Les trous sont des cœurs sombres d'outremer entourés d'un halo clair (l'irradiation que Seurat peignait autour des ombres), le clou un
  // groupe de touches orangées. Unité de dessin : 2 px (× l'échelle du film). Même écarteur que les autres styles (R = 7,5 unités) : les
  // touches d'un lacet restent à au moins une unité du cœur d'un trou (rayon R − bande − touche − 1) ; tout rapetisse pour le film entier si
  // deux trous passent à moins de 22 px l'un de l'autre (l'écarteur garde alors au moins 4,3 unités : touches à au moins une unité du cœur).
  const SEURAT = {
    fond: '#efe6cf',
    ciel: ['#a9c3d8', '#c4b3d6', '#f3ead0', '#dfe6e8', '#b7c9e6', '#f1d98a'],
    herbe: ['#b9cf9a', '#f1d98a', '#eebf8a', '#9fbf85', '#f3ead0', '#c4b3d6'],
    bordure: ['#2f4f8f', '#d9733a', '#3d3a7a', '#e0a24a'],
    coeur: ['#26285a', '#3a2c55', '#1f3b44', '#2d3f7a'], halo: ['#f6e7b0', '#f3d58e', '#fbf3dc'],
    clou: ['#d9572b', '#e8913a', '#c8452e', '#3b5fa8'],
    // [couleur, claire, voisine, complémentaire]
    lacets: [['#d9572b', '#ef9a72', '#e0a830', '#3f6fb0'], ['#3b5fa8', '#86a6d9', '#5a4fa0', '#e8913a'], ['#2f8f6a', '#7cc3a0', '#5a9a3a', '#d65f6e'],
             ['#7a4fa0', '#b496d2', '#c8456e', '#e6c34a'], ['#e0a830', '#f2d27a', '#d9732b', '#5a4fa0'], ['#c8456e', '#e996b0', '#7a4fa0', '#4f9a6a'],
             ['#2f7f9f', '#86c0d6', '#2f8f6a', '#e07a3a'], ['#9a5a2a', '#d09a6a', '#d9572b', '#3f6fb0']],
  };

  // les touches toutes faites (un disque à bord à peine adouci), une par couleur et par taille à l'échelle de la toile
  const touches = new Map();
  function touche(couleur, rayonPx) {
    const r = Math.max(1, Math.round(rayonPx * 2) / 2), cle = couleur + '@' + r;
    if (!touches.has(cle)) {
      const t = document.createElement('canvas'), d = Math.ceil(2 * r) + 2;
      t.width = t.height = d;
      const c = t.getContext('2d'), g = c.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, r);
      const v = hexa(couleur);
      g.addColorStop(0, `rgba(${v[0]}, ${v[1]}, ${v[2]}, 0.95)`); g.addColorStop(0.75, `rgba(${v[0]}, ${v[1]}, ${v[2]}, 0.9)`); g.addColorStop(1, `rgba(${v[0]}, ${v[1]}, ${v[2]}, 0)`);
      c.fillStyle = g; c.beginPath(); c.arc(d / 2, d / 2, r, 0, 2 * Math.PI); c.fill();
      touches.set(cle, t);
    }
    return touches.get(cle);
  }

  let fondSeurat = { cle: '', toile: null };
  function fondPointilliste(cols, lignes, echelle) {
    const cle = cols + 'x' + lignes + '@' + echelle;
    if (fondSeurat.cle === cle) return fondSeurat.toile;
    const L = Math.ceil(cols * echelle), H = Math.ceil(lignes * echelle);
    const toile = document.createElement('canvas'); toile.width = L; toile.height = H;
    const c = toile.getContext('2d');
    c.fillStyle = SEURAT.fond; c.fillRect(0, 0, L, H);
    const pas = 1.75, rayon = 0.95;   // en unités
    for (let j = 0; j * pas < lignes; j++) for (let i = 0; i * pas < cols; i++) {
      const x = (i + 0.5 + (alea(i, j) - 0.5) * 0.8) * pas, y = (j + 0.5 + (alea(j + 333, i) - 0.5) * 0.8) * pas;
      const h = y / lignes;   // 0 en haut (le ciel), 1 en bas (l'herbe)
      const bord = Math.min(x, y, cols - x, lignes - y) < 4.5;   // la bordure peinte
      const gamme = bord ? SEURAT.bordure : alea(i + 71, j + 13) > h ? SEURAT.ciel : SEURAT.herbe;
      const couleur = gamme[Math.floor(alea(i * 5 + 3, j * 7 + 1) * gamme.length)];
      const r = rayon * (0.8 + 0.4 * alea(i + 9, j + 4)) * echelle;
      c.drawImage(touche(couleur, r), x * echelle - r - 1, y * echelle - r - 1);
    }
    fondSeurat = { cle, toile };
    return toile;
  }

  // Rend vrai si tout a dû rapetisser pour ce film.
  function pointillisme(ctx, image, rect, opts) {
    const q = opts.images ? plusPetiteDistance(opts.images, 1) : Infinity;
    const reduit = q < 22;
    const u = 2 * (reduit ? Math.max(0.3, q / 22) : 1);   // px par unité
    const cols = rect.l / u, lignes = rect.h / u;
    const echelle = Math.max(1, ctx.getTransform().a * u);
    ctx.save();
    ctx.translate(rect.x0, rect.y0); ctx.scale(u, u);
    const fond = fondPointilliste(Math.ceil(cols), Math.ceil(lignes), echelle);
    ctx.drawImage(fond, 0, 0, fond.width / echelle, fond.height / echelle);
    const versGrille = (x, y) => [(x - rect.x0) / u, (y - rect.y0) / u];
    const trous = paires(image.trous).map(([x, y]) => versGrille(x, y));
    const ecarte = ecarteur(trous, 7.5);
    const BANDE = 1.5, TOUCHE = 0.9;
    const pose = (couleur, x, y, r) => { const t = touche(couleur, r * echelle); ctx.drawImage(t, x - (t.width / 2) / echelle, y - (t.height / 2) / echelle, t.width / echelle, t.height / echelle); };
    const rayons = ecarte.rayons.map((R) => Math.max(0.8, Math.min(3.2, R - BANDE - TOUCHE - 1)));
    // les halos clairs autour des trous, sous les lacets
    trous.forEach(([x, y], i) => {
      const id = identiteDuTrou(image, i), r0 = rayons[i];
      for (let k = 0; k < 26; k++) {
        const a = alea(k, id + 50) * 2 * Math.PI, d = r0 + 0.4 + alea(id + 60, k) * 2.6;
        pose(SEURAT.halo[k % SEURAT.halo.length], x + d * Math.cos(a), y + d * Math.sin(a), 0.8);
      }
    });
    // les lacets : tous les 0,6 unité le long du trait, deux touches au hasard dans la bande (stable : le hasard dépend du rang)
    image.lacets.forEach((p, n) => {
      const idx = image.indices ? image.indices[n] : n, gamme = SEURAT.lacets[idx % SEURAT.lacets.length];
      const pts = points(Array.from(p), versGrille, ecarte);
      let reste = 0.3, k = 0;
      for (let j = 1; j < pts.length; j++) {
        const a = pts[j - 1], b = pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-9) continue;
        const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
        let s = reste;
        while (s <= l) {
          for (let e = 0; e < 2; e++, k++) {
            const o = (alea(k, idx + 900) - 0.5) * 2 * BANDE, z = alea(idx + 77, k);
            const couleur = z < 0.55 ? gamme[0] : z < 0.72 ? gamme[1] : z < 0.9 ? gamme[2] : gamme[3];
            pose(couleur, a[0] + s * tx - o * ty, a[1] + s * ty + o * tx, TOUCHE * (0.8 + 0.2 * alea(k, idx + 5)));
          }
          s += 0.6;
        }
        reste = s - l;
      }
    });
    // les cœurs sombres des trous (les touches y restent dans le rayon), et le clou
    trous.forEach(([x, y], i) => {
      const id = identiteDuTrou(image, i), r0 = rayons[i], tr = Math.min(0.8, r0 / 2);
      const n = Math.max(3, Math.round(3 * r0 * r0));
      for (let k = 0; k < n; k++) {
        const a = alea(k, id + 10) * 2 * Math.PI, d = Math.sqrt(alea(id + 20, k)) * (r0 - tr);
        pose(SEURAT.coeur[k % SEURAT.coeur.length], x + d * Math.cos(a), y + d * Math.sin(a), tr);
      }
    });
    for (const [x, y] of paires(image.clou).map(([x, y]) => versGrille(x, y))) for (let k = 0; k < 14; k++) {
      const a = alea(k, 700) * 2 * Math.PI, d = Math.sqrt(alea(701, k)) * 2;
      pose(SEURAT.clou[k % SEURAT.clou.length], x + d * Math.cos(a), y + d * Math.sin(a), 0.85);
    }
    ctx.restore();
    return reduit;
  }

  // ------------------------------------------------------------ le feutre sur un cahier

  // Un dessin au feutre sur une page de cahier d'écolier (réglure Seyès : grands carreaux de 32 px, lignes fines tous les 8 px, marge rose,
  // papier à peine grenu). Les lacets sont des traits de feutre aux couleurs de trousse : encre un peu transparente qui fonce là où deux
  // traits se croisent (multiplication), trois passages légèrement décalés qui laissent voir la fibre du feutre, un petit tremblé de la main
  // (stable : il dépend de l'abscisse curviligne), une goutte d'encre là où le feutre s'est posé. Les trous sont de petits ronds au feutre noir,
  // le clou une croix. Même écarteur que les autres styles (unité 2 px, R = 4 unités) : le trait, tremblé et gouttes compris (au plus 2,6 + 0,8 px
  // de l'axe), reste à plus d'un pixel du rond (au plus 3,5 px) ; traits et ronds s'affinent pour le film entier si deux trous
  // passent à moins de 18 px l'un de l'autre.
  const FEUTRE = {
    papier: '#fbf9f1', fines: '#d3d6ec', grands: '#a9b0dc', marge: '#e2919b', encre: '#2d2f3a',
    lacets: ['#1f9e9a', '#d6336c', '#f08c2e', '#5aa832', '#7b4bb7', '#e05ab0', '#3d5fb0', '#8a5a2b'],
  };

  let papierCahier = { cle: '', toile: null };
  function papier(rect, echelle) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle].join(',');
    if (papierCahier.cle === cle) return papierCahier.toile;
    const L = Math.ceil(rect.l * echelle), H = Math.ceil(rect.h * echelle);
    const toile = document.createElement('canvas'); toile.width = L; toile.height = H;
    const c = toile.getContext('2d');
    c.fillStyle = FEUTRE.papier; c.fillRect(0, 0, L, H);
    const im = c.getImageData(0, 0, L, H), d = im.data;   // le grain du papier
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const v = (alea(x, y) - 0.5) * 7 + (alea(x >> 3, (y >> 3) + 9000) - 0.5) * 5, k = 4 * (y * L + x);
      d[k] += v; d[k + 1] += v; d[k + 2] += v;
    }
    c.putImageData(im, 0, 0);
    c.setTransform(echelle, 0, 0, echelle, -rect.x0 * echelle, -rect.y0 * echelle);
    const ligne = (x0, y0, x1, y1, couleur, l) => { c.strokeStyle = couleur; c.lineWidth = l; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
    const xa = rect.x0, xb = rect.x0 + rect.l, ya = rect.y0, yb = rect.y0 + rect.h;
    for (let y = Math.ceil(ya / 8) * 8; y < yb; y += 8) ligne(xa, y, xb, y, y % 32 === 0 ? FEUTRE.grands : FEUTRE.fines, y % 32 === 0 ? 1 : 0.6);
    for (let x = Math.ceil(xa / 32) * 32; x < xb; x += 32) ligne(x, ya, x, yb, FEUTRE.fines, 0.6);
    const xm = xa + 0.11 * rect.l;
    ligne(xm, ya, xm, yb, FEUTRE.marge, 1.2);
    papierCahier = { cle, toile };
    return toile;
  }

  // Rend vrai si traits et ronds ont dû s'affiner pour ce film.
  function feutre(ctx, image, rect, opts) {
    const q = opts.images ? plusPetiteDistance(opts.images, 1) : Infinity;
    const reduit = q < 18, f = reduit ? Math.max(0.45, q / 18) : 1;   // l'échelle des traits et des ronds
    const echelle = Math.max(1, ctx.getTransform().a);
    const fond = papier(rect, echelle);
    ctx.drawImage(fond, rect.x0, rect.y0, fond.width / echelle, fond.height / echelle);
    const u = 2 * f;   // l'unité de l'écarteur, en px
    const versGrille = (x, y) => [(x - rect.x0) / u, (y - rect.y0) / u];
    const trous = paires(image.trous).map(([x, y]) => versGrille(x, y));
    const ecarte = ecarteur(trous, 4);
    const LARGEUR = 4.2 * f, TREMBLE = 0.8 * f;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'multiply';
    image.lacets.forEach((p, n) => {
      const idx = image.indices ? image.indices[n] : n, couleur = FEUTRE.lacets[idx % FEUTRE.lacets.length];
      const pts = points(Array.from(p), versGrille, ecarte).map(([x, y]) => [rect.x0 + x * u, rect.y0 + y * u]);
      if (pts.length < 2) return;
      // le tremblé de la main : un décalage perpendiculaire lent, somme de deux sinus de l'abscisse curviligne (phases propres au lacet)
      let s = 0;
      const ph1 = alea(idx, 1) * 6.28, ph2 = alea(idx, 2) * 6.28;
      const trace = pts.map((q, j) => {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        if (j > 0) s += Math.hypot(q[0] - pts[j - 1][0], q[1] - pts[j - 1][1]);
        const t = TREMBLE * (0.65 * Math.sin(s / 23 + ph1) + 0.35 * Math.sin(s / 7.5 + ph2));
        return [q[0] - t * (b[1] - a[1]) / l, q[1] + t * (b[0] - a[0]) / l, -(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      });
      const passe = (largeur, alpha, decal) => {
        ctx.strokeStyle = couleur; ctx.globalAlpha = alpha; ctx.lineWidth = largeur;
        ctx.beginPath();
        trace.forEach(([x, y, nx, ny], j) => { const X = x + decal * nx, Y = y + decal * ny; if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.stroke();
      };
      passe(LARGEUR, 0.62, 0);            // le corps du trait
      passe(0.6 * LARGEUR, 0.3, 0.35 * f); // la fibre du feutre : deux passages plus fins, décalés
      passe(0.25 * LARGEUR, 0.22, -0.7 * f);
      ctx.globalAlpha = 0.5; ctx.fillStyle = couleur;   // les gouttes d'encre aux deux bouts (le feutre s'y est posé)
      for (const [x, y] of [trace[0], trace[trace.length - 1]]) { ctx.beginPath(); ctx.arc(x, y, 0.62 * LARGEUR, 0, 2 * Math.PI); ctx.fill(); }
    });
    ctx.restore();
    // les trous : de petits ronds au feutre noir (un cercle qui ne se referme pas tout à fait, rempli d'encre), le clou une croix
    ctx.save();
    ctx.lineCap = 'round';
    trous.forEach(([gx, gy], i) => {
      const id = identiteDuTrou(image, i), x = rect.x0 + gx * u, y = rect.y0 + gy * u;
      const r = Math.max(1.2 * f, Math.min(3.5 * f, ecarte.rayons[i] * u - 0.62 * LARGEUR - TREMBLE - 1));
      ctx.globalAlpha = 0.85; ctx.fillStyle = FEUTRE.encre;
      ctx.beginPath(); ctx.arc(x, y, 0.7 * r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = FEUTRE.encre; ctx.lineWidth = Math.min(1.6 * f, 0.6 * r); ctx.globalAlpha = 0.9;
      const a0 = alea(id, 3) * 6.28;
      ctx.beginPath(); ctx.arc(x, y, r - ctx.lineWidth / 2, a0, a0 + 2 * Math.PI * 0.94); ctx.stroke();
    });
    for (const [x, y] of paires(image.clou)) {
      ctx.strokeStyle = FEUTRE.encre; ctx.lineWidth = 2.2 * f; ctx.globalAlpha = 0.85;
      const r = 5 * f;
      ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
    }
    ctx.restore();
    return reduit;
  }

  // ------------------------------------------------------------ la laine sur la table de la couturière

  // Des fils de laine posés sur la table en bois de la couturière. La table : des planches de bois clair (veinage ondulé, nœuds, rainures entre
  // les planches, léger vernis), peinte une fois par cadrage. Les fils : un brin épais (6,5 px), torsadé (les spires de la torsion en biais,
  // sombres et claires), quelques poils qui dépassent, et une ombre portée sur le bois ; un fil qui passe sur un autre y jette son ombre. Couleurs
  // de pelotes. Les trous sont des épingles à tête de verre (vues de dessus, avec leur reflet et leur ombre), le clou un bouton de nacre à quatre
  // trous d'où partent les fils. Même écarteur (unité 2 px, R = 5,75 unités) : la laine, poils compris (au plus 3,25 + 2,5 px de l'axe), reste
  // à plus d'un pixel de la tête d'épingle (au plus 4,5 px) ; tout s'affine pour le film entier si deux trous passent trop près l'un de l'autre.
  const LAINE = {
    planches: ['#c4935f', '#b98654', '#cc9c68', '#b07c4b', '#c89762'], rainure: '#5e3b1e', veine: [92, 56, 26],
    fils: ['#d4a531', '#b5522e', '#2f5d48', '#2b5b6e', '#6e3a5c', '#d08a8f', '#e8dcc3', '#8a8a86'],
    tetes: ['#e86a5a', '#f0e6d8', '#5fb3b0', '#f2cf63', '#9a7fd1', '#7cc28a'], bouton: '#efe6d6', bordBouton: '#c9bba2',
  };

  let tableBois = { cle: '', toile: null };
  function tableDeBois(rect, echelle) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle].join(',');
    if (tableBois.cle === cle) return tableBois.toile;
    const L = Math.ceil(rect.l * echelle), H = Math.ceil(rect.h * echelle);
    const toile = document.createElement('canvas'); toile.width = L; toile.height = H;
    const c = toile.getContext('2d'), im = c.createImageData(L, H), d = im.data;
    const hauteurPlanche = 110;   // px de l'image
    for (let y = 0; y < H; y++) {
      const Y = rect.y0 + y / echelle, n = Math.floor(Y / hauteurPlanche), dans = Y - n * hauteurPlanche;
      const base = hexa(LAINE.planches[((n % LAINE.planches.length) + LAINE.planches.length) % LAINE.planches.length]);
      const ph = alea(n, 17) * 100, freq = 0.55 + 0.25 * alea(n, 18);
      // un nœud par planche, à une abscisse tirée au hasard
      const kx = alea(n, 19) * 800, ky = hauteurPlanche * (0.3 + 0.4 * alea(n, 20));
      for (let x = 0; x < L; x++) {
        const X = rect.x0 + x / echelle;
        const dx = (X - kx) / 26, dy = (dans - ky) / 9, r2 = dx * dx + dy * dy;
        const noeud = 14 * Math.exp(-r2 * 0.5);
        const v = Math.sin((dans + 5 * Math.sin(X / 97 + ph) + 2 * Math.sin(X / 23 + ph * 2) + noeud) * freq) * 0.5 + 0.5;
        const fibre = (alea(Math.floor(X * 0.7), n * 1000 + Math.floor(dans * 3)) - 0.5) * 0.12;
        let t = 0.22 * Math.pow(v, 3) + fibre + (r2 < 1.2 ? 0.25 * (1.2 - r2) : 0);
        if (dans < 1.2) t = 0.75;   // la rainure entre deux planches
        const k = 4 * (y * L + x);
        for (let q = 0; q < 3; q++) d[k + q] = base[q] + (LAINE.veine[q] - base[q]) * Math.max(0, Math.min(1, t));
        d[k + 3] = 255;
      }
    }
    c.putImageData(im, 0, 0);
    const g = c.createLinearGradient(0, 0, L, H);   // le vernis : un reflet très doux
    g.addColorStop(0, 'rgba(255, 245, 225, 0.10)'); g.addColorStop(0.5, 'rgba(255, 245, 225, 0)'); g.addColorStop(1, 'rgba(60, 30, 10, 0.10)');
    c.fillStyle = g; c.fillRect(0, 0, L, H);
    tableBois = { cle, toile };
    return toile;
  }

  const fonce = (c, t) => { const v = hexa(c); return '#' + v.map((x) => Math.round(x * (1 - t)).toString(16).padStart(2, '0')).join(''); };
  const eclaircit = (c, t) => { const v = hexa(c); return '#' + v.map((x) => Math.round(x + (255 - x) * t).toString(16).padStart(2, '0')).join(''); };

  // Rend vrai si tout a dû s'affiner pour ce film.
  function laine(ctx, image, rect, opts) {
    const q = opts.images ? plusPetiteDistance(opts.images, 1) : Infinity;
    // l'écarteur laisse au moins 0,45 q / 1,15 = 0,391 q px autour d'un trou quand deux trous sont à q px ; il faut la place de la laine
    // (3,25 + 2,5 px, × f) d'un pixel et d'une tête d'au moins 1,8 f : f = (0,391 q − 1,2) / 7,55 au plus
    const f = Math.min(1, Math.max(0.25, (0.391 * q - 1.2) / 7.55)), reduit = f < 1;
    const echelle = Math.max(1, ctx.getTransform().a);
    const fond = tableDeBois(rect, echelle);
    ctx.drawImage(fond, rect.x0, rect.y0, fond.width / echelle, fond.height / echelle);
    const u = 2 * f, versGrille = (x, y) => [(x - rect.x0) / u, (y - rect.y0) / u];
    const trous = paires(image.trous).map(([x, y]) => versGrille(x, y));
    const ecarte = ecarteur(trous, 5.75);
    const W = 6.5 * f, POIL = 2.5 * f;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const fils = image.lacets.map((p, n) => {
      const idx = image.indices ? image.indices[n] : n;
      const pts = points(Array.from(p), versGrille, ecarte).map(([x, y]) => [rect.x0 + x * u, rect.y0 + y * u]);
      return { idx, couleur: LAINE.fils[idx % LAINE.fils.length], pts };
    });
    const chemin = (pts, dx, dy) => { ctx.beginPath(); pts.forEach(([x, y], j) => (j ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy))); };
    for (const fil of fils) {
      if (fil.pts.length < 2) continue;
      // l'ombre portée sur la table (et sur les fils déjà posés)
      ctx.strokeStyle = 'rgba(45, 22, 6, 0.16)';
      for (const [dx, dy, l] of [[1.6, 2.4, W + 2], [2.4, 3.4, W + 0.5]]) { ctx.lineWidth = l; chemin(fil.pts, dx * f, dy * f); ctx.stroke(); }
      // le duvet (un halo doux, plus clair, qui ne dépasse pas les poils), puis le brin
      ctx.strokeStyle = eclaircit(fil.couleur, 0.25); ctx.globalAlpha = 0.35; ctx.lineWidth = W + 2.2 * f; chemin(fil.pts, 0, 0); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = fil.couleur; ctx.lineWidth = W; chemin(fil.pts, 0, 0); ctx.stroke();
      // la torsion : des spires en biais tous les 3,2 px, sombres, avec un liseré clair juste à côté
      const sombres = new Path2D(), claires = new Path2D(), poils = new Path2D();
      let s = 0, prochaine = 0, k = 0;
      for (let j = 1; j < fil.pts.length; j++) {
        const a = fil.pts[j - 1], b = fil.pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-9) continue;
        const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, nx = -ty, ny = tx;
        while (prochaine <= s + l) {
          const t = prochaine - s, cx = a[0] + t * tx, cy = a[1] + t * ty, h = W / 2 * 0.92, inc = 0.75 * h;
          sombres.moveTo(cx - h * nx - inc * tx, cy - h * ny - inc * ty); sombres.lineTo(cx + h * nx + inc * tx, cy + h * ny + inc * ty);
          const o = 0.9 * f;
          claires.moveTo(cx - h * nx - inc * tx + o * tx, cy - h * ny - inc * ty + o * ty); claires.lineTo(cx + h * nx + inc * tx + o * tx, cy + h * ny + inc * ty + o * ty);
          // de temps en temps, un poil qui dépasse d'un côté
          if (alea(k, fil.idx + 40) < 0.7) {
            const sg = alea(fil.idx + 41, k) < 0.5 ? -1 : 1, lp = POIL * (0.4 + 0.6 * alea(k, fil.idx + 42)), ang = (alea(k, fil.idx + 43) - 0.5) * 1.4;
            const ex = cx + sg * (W / 2) * nx, ey = cy + sg * (W / 2) * ny;
            const vx = sg * nx * Math.cos(ang) + tx * Math.sin(ang), vy = sg * ny * Math.cos(ang) + ty * Math.sin(ang);
            poils.moveTo(ex - vx * 0.8 * f, ey - vy * 0.8 * f); poils.quadraticCurveTo(ex + vx * lp * 0.6 + tx * 0.5, ey + vy * lp * 0.6 + ty * 0.5, ex + vx * lp, ey + vy * lp);
          }
          prochaine += 3.2 * f; k++;
        }
        s += l;
      }
      ctx.lineCap = 'butt';
      ctx.strokeStyle = fonce(fil.couleur, 0.3); ctx.lineWidth = 1.2 * f; ctx.globalAlpha = 0.45; ctx.stroke(sombres);
      ctx.strokeStyle = eclaircit(fil.couleur, 0.35); ctx.lineWidth = 0.7 * f; ctx.globalAlpha = 0.55; ctx.stroke(claires);
      ctx.lineCap = 'round';
      ctx.strokeStyle = eclaircit(fil.couleur, 0.25); ctx.lineWidth = 0.55 * f; ctx.globalAlpha = 0.65; ctx.stroke(poils);
      ctx.globalAlpha = 1;
    }
    // les épingles (les trous) : leur ombre, puis la tête de verre avec son reflet
    trous.forEach(([gx, gy], i) => {
      const id = identiteDuTrou(image, i), x = rect.x0 + gx * u, y = rect.y0 + gy * u;
      const r = Math.max(1.8 * f, Math.min(4.5 * f, ecarte.rayons[i] * u - W / 2 - POIL - 1));
      ctx.fillStyle = 'rgba(45, 22, 6, 0.25)'; ctx.beginPath(); ctx.ellipse(x + 0.5 * r, y + 0.7 * r, r * 0.95, r * 0.8, 0, 0, 2 * Math.PI); ctx.fill();
      const c = LAINE.tetes[id % LAINE.tetes.length];
      const g = ctx.createRadialGradient(x - 0.35 * r, y - 0.4 * r, 0.1 * r, x, y, r);
      g.addColorStop(0, eclaircit(c, 0.75)); g.addColorStop(0.35, c); g.addColorStop(1, fonce(c, 0.35));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'; ctx.beginPath(); ctx.arc(x - 0.38 * r, y - 0.42 * r, 0.22 * r, 0, 2 * Math.PI); ctx.fill();
    });
    // le bouton de nacre (le clou), d'où partent les fils
    for (const [x, y] of paires(image.clou)) {
      const r = 8 * f;
      ctx.fillStyle = 'rgba(45, 22, 6, 0.25)'; ctx.beginPath(); ctx.arc(x + 1.5 * f, y + 2 * f, r, 0, 2 * Math.PI); ctx.fill();
      const g = ctx.createRadialGradient(x - 3 * f, y - 3 * f, 1, x, y, r);
      g.addColorStop(0, '#fffaf2'); g.addColorStop(0.6, LAINE.bouton); g.addColorStop(1, LAINE.bordBouton);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = LAINE.bordBouton; ctx.lineWidth = 1 * f; ctx.beginPath(); ctx.arc(x, y, 0.72 * r, 0, 2 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#7d6e58';
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.arc(x + a * 0.28 * r, y + b * 0.28 * r, 0.11 * r, 0, 2 * Math.PI); ctx.fill(); }
    }
    ctx.restore();
    return reduit;
  }

  // ------------------------------------------------------------ outils des styles « objets » (bulles, allumettes, perles, chaînettes)

  // Les lacets écartés des trous, en pixels de l'image : le même écarteur que les autres styles (unité 2 f px). [E] : l'étendue d'un trait
  // de part et d'autre de son axe (en px, × f) ; le trou dessiné a un rayon entre [rmin] et [rmax] (× f) et reste à plus d'un pixel du trait.
  // f < 1 (tout s'affine pour le film entier) quand deux trous passent trop près : l'écarteur laisse au moins 0,391 q px autour d'un trou
  // quand deux trous sont à q px ; il y faut (E + rmin) f + 1.
  // La taille des objets (menu « grain », comme la taille des tesselles de la mosaïque) : un facteur sur tout ce qui est dessiné (perles,
  // allumettes, maillons, épaisseur et pointillé des traces), 1 au grain moyen. Quand deux trous se croisent de près, tout rapetisse pour le
  // film entier de la même fraction `fr` (reduit : fr < 1), à partir de la taille choisie.
  const GRAIN_OBJETS = { fin: 0.7, moyen: 1, gros: 1.45, tresgros: 2 };
  const memoireTE = new Map();   // les 16 derniers résultats : la traînée de l'oscilloscope redessine les huit images d'avant à chaque image
  function traitsEcartes(image, rect, opts, E, rmin, rmax) {
    const q = opts.images ? plusPetiteDistance(opts.images, 1) : Infinity;
    const g = GRAIN_OBJETS[opts.grain] || 1;
    const fr = Math.min(1, Math.max(0.25, (0.391 * q - 1.2) / ((E + rmin) * g)));
    const cle = [rect.x0, rect.y0, rect.l, rect.h, g, fr, E, rmin, rmax, image.ident ? image.ident.join('') : ''].join(',');
    const memo = memoireTE.get(image);
    if (memo && memo.cle === cle) return memo.T;
    const T = calculeTraitsEcartes(image, rect, opts, E, rmin, rmax, g, fr);
    memoireTE.delete(image); memoireTE.set(image, { cle, T });
    if (memoireTE.size > 16) memoireTE.delete(memoireTE.keys().next().value);
    return T;
  }
  function calculeTraitsEcartes(image, rect, opts, E, rmin, rmax, g, fr) {
    const f = g * fr;
    const u = 2 * f;
    const versGrille = (x, y) => [(x - rect.x0) / u, (y - rect.y0) / u];
    const trousG = paires(image.trous).map(([x, y]) => versGrille(x, y));
    const ecarte = ecarteur(trousG, ((E + rmax) * f + 1) / u);
    const lacets = image.lacets.map((p, n) => ({ idx: image.indices ? image.indices[n] : n,
      pts: points(Array.from(p), versGrille, ecarte).map(([x, y]) => [rect.x0 + x * u, rect.y0 + y * u]) }));
    const trous = trousG.map(([x, y], i) => ({ id: identiteDuTrou(image, i), x: rect.x0 + x * u, y: rect.y0 + y * u,
      r: Math.max(rmin * f, Math.min(rmax * f, ecarte.rayons[i] * u - E * f - 1)) }));
    return { f, lacets, trous, clous: paires(image.clou), reduit: fr < 1 };
  }

  // Des positions régulières le long d'une ligne brisée (abscisse curviligne) : [x, y, angle] tous les [pas], à partir de [debut].
  function jalons(pts, pas, debut = pas / 2) {
    const r = [];
    let s = debut;
    for (let j = 1; j < pts.length; j++) {
      const a = pts[j - 1], b = pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-9) continue;
      while (s <= l) { r.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l, Math.atan2(b[1] - a[1], b[0] - a[0])]); s += pas; }
      s -= l;
    }
    return r;
  }

  // Le point de la ligne brisée à l'abscisse curviligne s (avec les longueurs cumulées), pour poser des objets en corde.
  function pointA(pts, cumul, s) {
    let j = 1;
    while (j < cumul.length - 1 && cumul[j] < s) j++;
    const t = (s - cumul[j - 1]) / ((cumul[j] - cumul[j - 1]) || 1);
    return [pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t];
  }
  const cumulDe = (pts) => { const c = [0]; for (let j = 1; j < pts.length; j++) c.push(c[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])); return c; };

  // Des objets droits posés bout à bout le long d'une ligne (allumettes, maillons) : chacun est une corde de longueur [long] au plus,
  // raccourcie là où la ligne tourne fort (la corde ne s'écarte jamais de plus de [fleche] px de la ligne : elle ne mord pas sur un trou).
  function cordes(pts, long, ecart, fleche, minimum) {
    const cumul = cumulDe(pts), total = cumul[cumul.length - 1], r = [];
    let s = ecart / 2;
    while (s + minimum <= total) {
      let L = Math.min(long, total - s);
      for (;;) {
        const a = pointA(pts, cumul, s), b = pointA(pts, cumul, s + L), m = pointA(pts, cumul, s + L / 2);
        const d = Math.hypot((a[0] + b[0]) / 2 - m[0], (a[1] + b[1]) / 2 - m[1]);
        if (d <= fleche || L <= minimum) { r.push([a, b]); break; }
        L *= 0.7;
      }
      s += L + ecart;
    }
    return r;
  }

  function fondUni(ctx, rect, haut, bas) {
    const g = ctx.createLinearGradient(rect.x0, rect.y0, rect.x0, rect.y0 + rect.h);
    g.addColorStop(0, haut); g.addColorStop(1, bas);
    ctx.fillStyle = g; ctx.fillRect(rect.x0, rect.y0, rect.l, rect.h);
  }

  // ------------------------------------------------------------ la chambre à bulles

  // Une chambre à bulles d'accélérateur : des traces fines et blanches, en pointillés de bulles, sur un fond sombre ; chaque lacet a son
  // pointillé (tiret tiret, tiret point, point point, tiret long…) ; les trous sont des vertex d'où partent de courtes spirales (des
  // électrons dans le champ magnétique), le clou un point d'impact d'où rayonnent des traces.
  const BULLES = {
    fond: '#0b1020', fond2: '#05070d', trait: '#eef4ff', halo: 'rgba(150, 190, 255, 0.55)',
    motifs: [[7, 4], [7, 3, 1.4, 3], [1.4, 3], [12, 3, 1.4, 3, 1.4, 3], [3.5, 3], [14, 5], [7, 3, 7, 3, 1.4, 3], [1.4, 2.5, 1.4, 6]],
  };
  function bulles(ctx, image, rect, opts) {
    fondUni(ctx, rect, BULLES.fond, BULLES.fond2);
    ctx.save();
    ctx.fillStyle = 'rgba(200, 215, 255, 0.10)';   // les bulles parasites du liquide, fixes
    for (let k = 0; k < 260; k++) { ctx.beginPath(); ctx.arc(rect.x0 + alea(k, 1) * rect.l, rect.y0 + alea(k, 2) * rect.h, 0.5 + alea(k, 3), 0, 2 * Math.PI); ctx.fill(); }
    const T = traitsEcartes(image, rect, opts, 1.4, 2, 7), f = T.f;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = BULLES.halo; ctx.shadowBlur = 4 * f;
    for (const l of T.lacets) {
      if (l.pts.length < 2) continue;
      ctx.setLineDash(BULLES.motifs[l.idx % BULLES.motifs.length].map((x) => x * f));
      ctx.strokeStyle = BULLES.trait; ctx.lineWidth = 1.5 * f;
      ctx.beginPath(); l.pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    ctx.setLineDash([]);
    // les vertex : un point vif et deux spirales qui s'enroulent, dans la place laissée libre autour du trou
    T.trous.forEach((t) => {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(0.9, 0.28 * t.r), 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(235, 242, 255, 0.85)'; ctx.lineWidth = 0.7 * f;
      for (const sg of [1, -1]) {
        ctx.beginPath();
        const a0 = alea(t.id, 9) * 6.28;
        for (let k = 0; k <= 40; k++) { const s = k / 40, a = a0 + sg * s * 9, rr = t.r * (1 - s) * 0.95; const x = t.x + rr * Math.cos(a), y = t.y + rr * Math.sin(a); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.stroke();
      }
    });
    for (const [x, y] of T.clous) {
      ctx.strokeStyle = 'rgba(235, 242, 255, 0.7)'; ctx.lineWidth = 0.8 * f;
      for (let k = 0; k < 7; k++) { const a = Math.PI * (1.05 + 0.9 * k / 6); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 12 * f * Math.cos(a), y + 12 * f * Math.sin(a)); ctx.stroke(); }
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 2.6 * f, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
    return T.reduit;
  }

  // ------------------------------------------------------------ les allumettes

  // Des allumettes posées bout à bout le long des lacets, la tête en avant ; la couleur du soufre distingue les lacets. Les trous sont des
  // têtes brûlées, le clou un grattoir. Fond de bois sombre.
  const ALLUMETTES = {
    fond: '#33261d', fond2: '#221811', bois: '#e6c793', boisOmbre: '#a77f4c',
    tetes: ['#b8402e', '#2f5f8f', '#3f7f3c', '#2a2a2a', '#d8a428', '#ece4d2', '#7e3d70', '#c86a2a'],
    brule: '#151010', braise: '#5a2a18', grattoir: '#6a4a30',
  };
  function allumettes(ctx, image, rect, opts) {
    fondUni(ctx, rect, ALLUMETTES.fond, ALLUMETTES.fond2);
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)'; ctx.lineWidth = 1;   // le fil du bois de la table
    for (let k = 0; k < 40; k++) { const y = rect.y0 + (k + 0.5) * rect.h / 40 + (alea(k, 4) - 0.5) * 6; ctx.beginPath(); ctx.moveTo(rect.x0, y); ctx.bezierCurveTo(rect.x0 + rect.l / 3, y + 4, rect.x0 + 2 * rect.l / 3, y - 4, rect.x0 + rect.l, y); ctx.stroke(); }
    const T = traitsEcartes(image, rect, opts, 2.6, 2.5, 6), f = T.f;
    ctx.lineCap = 'round';
    for (const l of T.lacets) {
      if (l.pts.length < 2) continue;
      const tete = ALLUMETTES.tetes[l.idx % ALLUMETTES.tetes.length];
      for (const [a, b] of cordes(l.pts, 17 * f, 1.6 * f, 0.6 * f, 4 * f)) {
        const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        const fin = [b[0] - ux * 2 * f, b[1] - uy * 2 * f];
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)'; ctx.lineWidth = 2.6 * f;   // l'ombre
        ctx.beginPath(); ctx.moveTo(a[0] + 0.8 * f, a[1] + 1.1 * f); ctx.lineTo(fin[0] + 0.8 * f, fin[1] + 1.1 * f); ctx.stroke();
        ctx.strokeStyle = ALLUMETTES.boisOmbre; ctx.lineWidth = 2.3 * f;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(fin[0], fin[1]); ctx.stroke();
        ctx.strokeStyle = ALLUMETTES.bois; ctx.lineWidth = 1.3 * f;
        ctx.beginPath(); ctx.moveTo(a[0] - uy * 0.3 * f, a[1] + ux * 0.3 * f); ctx.lineTo(fin[0] - uy * 0.3 * f, fin[1] + ux * 0.3 * f); ctx.stroke();
        // la tête de soufre : un œuf dans le prolongement, avec son reflet
        ctx.save(); ctx.translate(b[0] - ux * 1.6 * f, b[1] - uy * 1.6 * f); ctx.rotate(Math.atan2(uy, ux));
        ctx.fillStyle = tete; ctx.beginPath(); ctx.ellipse(0, 0, 2.4 * f, 1.85 * f, 0, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'; ctx.beginPath(); ctx.ellipse(-0.4 * f, -0.6 * f, 0.9 * f, 0.5 * f, 0, 0, 2 * Math.PI); ctx.fill();
        ctx.restore();
      }
    }
    for (const t of T.trous) {   // les têtes brûlées
      ctx.fillStyle = ALLUMETTES.braise; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = ALLUMETTES.brule; ctx.beginPath(); ctx.arc(t.x - 0.2 * t.r, t.y - 0.15 * t.r, 0.78 * t.r, 0, 2 * Math.PI); ctx.fill();
    }
    for (const [x, y] of T.clous) {   // le grattoir
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = ALLUMETTES.grattoir; ctx.fillRect(-11 * f, -4 * f, 22 * f, 8 * f);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      for (let k = 0; k < 40; k++) ctx.fillRect((alea(k, 7) - 0.5) * 21 * f, (alea(k, 8) - 0.5) * 7 * f, 0.9 * f, 0.9 * f);
      ctx.restore();
    }
    ctx.restore();
    return T.reduit;
  }

  // ------------------------------------------------------------ le collier de perles

  // Des colliers de perles : une perle de couleur après l'autre sur un fil, une couleur par lacet ; les trous sont de grosses perles
  // nacrées, le clou un fermoir d'or. Fond de velours sombre.
  const PERLES = {
    fond: '#2a2030', fond2: '#17111c', fil: 'rgba(235, 225, 205, 0.35)',
    couleurs: ['#c9443b', '#2f6fa0', '#3e8e5a', '#d9b44a', '#8c4fa0', '#ebe5d8', '#e08aa0', '#45adab'],
    nacre: '#f3eee4', or: '#d4af37',
  };
  function perle(ctx, x, y, r, c) {
    const g = ctx.createRadialGradient(x - 0.35 * r, y - 0.4 * r, 0.1 * r, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, c); g.addColorStop(1, fonce(c, 0.45));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
  }
  function perles(ctx, image, rect, opts) {
    fondUni(ctx, rect, PERLES.fond, PERLES.fond2);
    ctx.save();
    const rp = 3.3;
    const T = traitsEcartes(image, rect, opts, rp, 2.5, 7), f = T.f;
    for (const l of T.lacets) {
      if (l.pts.length < 2) continue;
      ctx.strokeStyle = PERLES.fil; ctx.lineWidth = 0.6 * f;
      ctx.beginPath(); l.pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      const c = PERLES.couleurs[l.idx % PERLES.couleurs.length];
      for (const [x, y] of jalons(l.pts, 2.05 * rp * f)) perle(ctx, x, y, rp * f, c);
    }
    T.trous.forEach((t) => {   // les grosses perles nacrées, aux reflets irisés
      const g = ctx.createRadialGradient(t.x - 0.35 * t.r, t.y - 0.4 * t.r, 0.1 * t.r, t.x, t.y, t.r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, PERLES.nacre); g.addColorStop(0.75, '#d9cfe6'); g.addColorStop(1, '#9d93a8');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 2 * Math.PI); ctx.fill();
    });
    for (const [x, y] of T.clous) {   // le fermoir
      ctx.strokeStyle = PERLES.or; ctx.lineWidth = 1.8 * f;
      ctx.beginPath(); ctx.arc(x, y, 5 * f, 0, 2 * Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 3 * f, y + 6 * f); ctx.lineTo(x + 3 * f, y + 6 * f); ctx.stroke();
    }
    ctx.restore();
    return T.reduit;
  }

  // ------------------------------------------------------------ les chaînettes en or

  // Des chaînettes : des maillons ovales, l'un à plat, le suivant de chant, en ors de teintes différentes (un or par lacet : jaune, rose,
  // blanc, rouge, vert…) ; les trous sont des pierres serties, le clou un mousqueton. Fond de velours noir.
  const CHAINES = {
    fond: '#18131a', fond2: '#0b090d',
    ors: ['#d4af37', '#e2a08a', '#d8d8cc', '#c9762f', '#b8b46a', '#ebc75a', '#c89b6c', '#a9a9b8'],
    pierres: ['#b0172e', '#1f4fa0', '#178a52', '#e0e6f0', '#7a2aa0', '#d07a10'],
  };
  function chainettes(ctx, image, rect, opts) {
    fondUni(ctx, rect, CHAINES.fond, CHAINES.fond2);
    ctx.save();
    // étendue : la demi-hauteur de l'anneau (2,3) et son trait (0,75), plus la flèche des cordes (0,6) : 4 px
    const T = traitsEcartes(image, rect, opts, 4.0, 2.5, 6.5), f = T.f;
    ctx.lineCap = 'round';
    for (const l of T.lacets) {
      if (l.pts.length < 2) continue;
      const or = CHAINES.ors[l.idx % CHAINES.ors.length];
      cordes(l.pts, 8.5 * f, 0.2 * f, 0.6 * f, 3 * f).forEach(([a, b], k) => {
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
        if (k % 2 === 0) {   // à plat : un anneau ovale, sombre puis brillant
          ctx.lineWidth = 1.5 * f; ctx.strokeStyle = fonce(or, 0.45);
          ctx.beginPath(); ctx.ellipse(0, 0.25 * f, L * 0.62, 2.3 * f, 0, 0, 2 * Math.PI); ctx.stroke();
          ctx.lineWidth = 1.1 * f; ctx.strokeStyle = or;
          ctx.beginPath(); ctx.ellipse(0, 0, L * 0.62, 2.3 * f, 0, 0, 2 * Math.PI); ctx.stroke();
          ctx.lineWidth = 0.45 * f; ctx.strokeStyle = eclaircit(or, 0.6);
          ctx.beginPath(); ctx.ellipse(0, -0.2 * f, L * 0.58, 2.0 * f, 0, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
        } else {   // de chant : une barre
          ctx.lineWidth = 2.0 * f; ctx.strokeStyle = fonce(or, 0.35);
          ctx.beginPath(); ctx.moveTo(-L * 0.62, 0.3 * f); ctx.lineTo(L * 0.62, 0.3 * f); ctx.stroke();
          ctx.lineWidth = 1.1 * f; ctx.strokeStyle = eclaircit(or, 0.25);
          ctx.beginPath(); ctx.moveTo(-L * 0.6, -0.1 * f); ctx.lineTo(L * 0.6, -0.1 * f); ctx.stroke();
        }
        ctx.restore();
      });
    }
    T.trous.forEach((t) => {   // les pierres serties : une monture d'or, une pierre à facettes (la couleur suit le trou, pas sa place)
      ctx.fillStyle = '#c9a43a'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 2 * Math.PI); ctx.fill();
      const c = CHAINES.pierres[t.id % CHAINES.pierres.length], r = 0.78 * t.r;
      const g = ctx.createRadialGradient(t.x - 0.3 * r, t.y - 0.35 * r, 0.05 * r, t.x, t.y, r);
      g.addColorStop(0, eclaircit(c, 0.7)); g.addColorStop(0.5, c); g.addColorStop(1, fonce(c, 0.5));
      ctx.fillStyle = g; ctx.beginPath();
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; k ? ctx.lineTo(t.x + r * Math.cos(a), t.y + r * Math.sin(a)) : ctx.moveTo(t.x + r * Math.cos(a), t.y + r * Math.sin(a)); }
      ctx.closePath(); ctx.fill();
    });
    for (const [x, y] of T.clous) {   // le mousqueton : un C d'or et son doigt
      ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 1.8 * f;
      ctx.beginPath(); ctx.ellipse(x, y, 4.2 * f, 6 * f, 0, 0.35 * Math.PI, 2.15 * Math.PI); ctx.stroke();
      ctx.strokeStyle = '#ebd37a'; ctx.lineWidth = 1.1 * f;
      ctx.beginPath(); ctx.moveTo(x + 4.2 * f * Math.cos(0.35 * Math.PI), y + 6 * f * Math.sin(0.35 * Math.PI)); ctx.lineTo(x + 3.2 * f, y - 2 * f); ctx.stroke();
    }
    ctx.restore();
    return T.reduit;
  }

  // ------------------------------------------------------------ les bandeaux du format vertical, pour tous les styles

  // Un texte rastérisé : une toile hors écran d'un pixel par case, lettres élargies de [etire] ; rend { larg, h, plein(i, j) } (cases).
  function masqueDeTexte(texte, haut, police = 'Georgia, "DejaVu Serif", serif', etire = 1.15, poids = 700) {
    const t = document.createElement('canvas'), c = t.getContext('2d', { willReadFrequently: true });
    const p = `${poids} ${Math.max(4, Math.round(haut))}px ${police}`;
    c.font = p;
    const larg = Math.ceil(etire * c.measureText(texte).width) + 4, h = Math.ceil(haut * 1.4) + 4;
    t.width = larg; t.height = h;
    c.font = p; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#000';
    c.setTransform(etire, 0, 0, 1, larg / 2, 0); c.fillText(texte, 0, h / 2);
    const d = c.getImageData(0, 0, larg, h).data;
    return { larg, h, plein: (i, j) => i >= 0 && j >= 0 && i < larg && j < h && d[4 * (j * larg + i) + 3] > 110 };
  }

  // Un titre trop long pour une ligne : coupé en deux à l'espace le plus proche du milieu (un seul mot : une ligne).
  function enLignes(texte) {
    const espaces = [...texte].map((c, i) => (c === ' ' ? i : -1)).filter((i) => i > 0);
    if (!espaces.length) return [texte];
    const i = espaces.reduce((a, b) => (Math.abs(b - texte.length / 2) < Math.abs(a - texte.length / 2) ? b : a));
    return [texte.slice(0, i), texte.slice(i + 1)];
  }
  // La hauteur des lettres pour que chaque ligne tienne dans [largeur] cases : la ligne entière si elle reste au moins à [lisible] ; sinon
  // deux lignes. Rend { lignes, h }.
  function lignesQuiTiennent(texte, hMax, largeur, lisible, police, etire, poids) {
    const fit = (lignes, h) => Math.min(h, ...lignes.map((l) => h * largeur / Math.max(1, masqueDeTexte(l, h, police, etire, poids).larg)));
    let lignes = [texte], h = fit(lignes, hMax);
    if (h < lisible && texte.includes(' ')) { lignes = enLignes(texte); h = fit(lignes, hMax * 0.62); }
    return { lignes, h };
  }

  const nomGenerateur = (k) => 'σ' + String(Math.abs(k)).replace(/\d/g, (c) => '₀₁₂₃₄₅₆₇₈₉'[Number(c)]) + (k < 0 ? '⁻¹' : '');

  // La place des bandeaux (en px de l'image) : au-dessus et au-dessous du méandre, dans le cadre vertical ; le titre et ses deux décors en
  // haut, les générateurs en bas. Rend null s'il n'y a pas la place.
  function placeDesBandeaux(rect) {
    if (!rect.contenu) return null;
    const haut = rect.contenu.y0 - rect.y0, bas = rect.y0 + rect.h - rect.contenu.y1;
    if (haut < 60 || bas < 40) return null;
    const ht = Math.min(64, haut * 0.32);
    return { titre: { cy: rect.y0 + haut * 0.5, h: ht, decorHaut: rect.y0 + haut * 0.5 - ht * 0.95, decorBas: rect.y0 + haut * 0.5 + ht * 0.95 },
      ticker: { cy: rect.contenu.y1 + bas * 0.5, h: Math.min(36, bas * 0.33) }, x0: rect.x0 + 0.07 * rect.l, x1: rect.x0 + 0.93 * rect.l, cx: rect.x0 + rect.l / 2 };
  }

  // Les générateurs en file, la lettre en cours au milieu ; [dessineLettre(texte, x, y, h, j, courante)] dessine une lettre.
  function fileDesGenerateurs(ctx, P, t, dessineLettre, police = '700 {h}px Georgia, serif') {
    if (!t || !t.lettres || !t.lettres.length) return;
    ctx.font = police.replace('{h}', Math.round(P.ticker.h));
    const pas = Math.max(...t.lettres.map((k) => ctx.measureText(nomGenerateur(k)).width)) + 0.7 * P.ticker.h;
    const courante = Math.min(t.lettres.length - 1, Math.max(0, Math.floor(t.position)));
    t.lettres.forEach((k, j) => {
      const x = P.cx + (j + 0.5 - t.position) * pas;
      if (x < P.x0 - pas || x > P.x1 + pas) return;
      dessineLettre(nomGenerateur(k), x, P.ticker.cy, P.ticker.h, j, j === courante);
    });
  }

  // Les habillages des bandeaux, par style : le titre, le décor (une ligne de x0 à x1, centrée en y), une lettre de la file.
  const HABILLAGES = {
    pointillisme: {
      titre(ctx, texte, cx, cy, h) {   // des touches de couleur sur la forme des lettres
        const m = masqueDeTexte(texte, h / 2.0), pas = 2.0;
        for (let j = 0; j < m.h; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, j)) {
          const g = SEURAT.lacets[[0, 1, 3][Math.floor(alea(i, j) * 3)]];   // vermillon, outremer, violet : des couleurs franches
          ctxPoint(ctx, cx + (i - m.larg / 2) * pas, cy + (j - m.h / 2) * pas, 1.35, g[alea(j, i) < 0.8 ? 0 : 3]);
        }
      },
      decor(ctx, x0, x1, y) { for (let x = x0, k = 0; x <= x1; x += 4.5, k++) ctxPoint(ctx, x, y + Math.sin(k * 0.6) * 2, 1.3, SEURAT.bordure[k % SEURAT.bordure.length]); },
      lettre(ctx, texte, x, y, h, c, courante) {
        const m = masqueDeTexte(texte, h / 1.8), pas = 1.8;
        for (let j = 0; j < m.h; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, j)) ctxPoint(ctx, x + (i - m.larg / 2) * pas, y + (j - m.h / 2) * pas, 1.05, SEURAT.lacets[c % SEURAT.lacets.length][Math.floor(alea(i, j) * 2)]);
        if (courante) for (let xx = x - m.larg * pas / 2; xx < x + m.larg * pas / 2; xx += 3) ctxPoint(ctx, xx, y + h * 0.75, 1.2, '#e0a830');
      },
    },
    feutre: {
      titre(ctx, texte, cx, cy, h) { feutreTexte(ctx, texte, cx, cy, h, FEUTRE.lacets[1]); },
      decor(ctx, x0, x1, y) {
        ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = FEUTRE.lacets[0]; ctx.globalAlpha = 0.6; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); for (let x = x0; x <= x1; x += 4) { const yy = y + Math.sin(x / 9) * 2.5; x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); ctx.restore();
      },
      lettre(ctx, texte, x, y, h, c, courante) {
        feutreTexte(ctx, texte, x, y, h, FEUTRE.lacets[c % FEUTRE.lacets.length]);
        if (courante) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.55; ctx.strokeStyle = FEUTRE.lacets[c % FEUTRE.lacets.length]; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.ellipse(x, y, h * 1.3, h * 0.85, -0.05, 0, 2 * Math.PI); ctx.stroke(); ctx.restore(); }
      },
    },
    laine: {
      titre(ctx, texte, cx, cy, h) { laineTexte(ctx, texte, cx, cy, h, LAINE.fils[1]); },
      decor(ctx, x0, x1, y) {
        ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(45, 22, 6, 0.25)'; ctx.lineWidth = 5;
        const trace = (dy) => { ctx.beginPath(); for (let x = x0; x <= x1; x += 3) { const yy = y + dy + Math.sin(x / 14) * 2; x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); };
        trace(2); ctx.strokeStyle = LAINE.fils[0]; ctx.lineWidth = 4; trace(0); ctx.restore();
      },
      lettre(ctx, texte, x, y, h, c, courante) {
        laineTexte(ctx, texte, x, y, h, LAINE.fils[c % LAINE.fils.length]);
        if (courante) { ctx.save(); ctx.strokeStyle = LAINE.fils[c % LAINE.fils.length]; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - h, y + h * 0.8); ctx.lineTo(x + h, y + h * 0.8); ctx.stroke(); ctx.restore(); }
      },
    },
    bulles: {
      titre(ctx, texte, cx, cy, h) { bullesTexte(ctx, texte, cx, cy, h, 1.0); },
      decor(ctx, x0, x1, y) {   // une trace qui s'enroule en spirale à chaque bout
        ctx.save(); ctx.strokeStyle = BULLES.trait; ctx.lineWidth = 1.2; ctx.setLineDash([1.4, 3]); ctx.shadowColor = BULLES.halo; ctx.shadowBlur = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0 + 18, y); ctx.lineTo(x1 - 18, y); ctx.stroke();
        for (const [cx, sg] of [[x0 + 18, -1], [x1 - 18, 1]]) { ctx.beginPath(); for (let k = 0; k <= 50; k++) { const s = k / 50, a = sg * s * 10, r = 12 * (1 - s); const x = cx - sg * r * Math.sin(a) * 0 + r * Math.sin(a) * sg, yy = y - 12 + r * Math.cos(a); k ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); } ctx.stroke(); }
        ctx.restore();
      },
      lettre(ctx, texte, x, y, h, c, courante) {
        bullesTexte(ctx, texte, x, y, h, courante ? 1.0 : 0.6);
        ctx.save(); ctx.strokeStyle = BULLES.trait; ctx.globalAlpha = courante ? 1 : 0.6; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.shadowColor = BULLES.halo; ctx.shadowBlur = 3;
        ctx.setLineDash(BULLES.motifs[c % BULLES.motifs.length]); ctx.beginPath(); ctx.moveTo(x - h * 1.1, y + h * 0.85); ctx.lineTo(x + h * 1.1, y + h * 0.85); ctx.stroke(); ctx.restore();
      },
      // « Chambre à bulles » par défaut, « Particules » s'il ne se lit pas, même sur deux lignes
      defaut: 'Chambre à bulles', remplacant: 'Particules',
    },
    allumettes: {
      titre(ctx, texte, cx, cy, h) {   // des lettres de bois clair cernées de brun
        ctx.save(); ctx.font = `700 ${Math.round(h)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = h * 0.12; ctx.strokeStyle = ALLUMETTES.boisOmbre; ctx.strokeText(texte, cx, cy); ctx.fillStyle = ALLUMETTES.bois; ctx.fillText(texte, cx, cy); ctx.restore();
      },
      decor(ctx, x0, x1, y) {   // une rangée d'allumettes couchées, tête alternée
        ctx.save(); ctx.lineCap = 'round';
        for (let x = x0, k = 0; x + 20 <= x1; x += 24, k++) {
          ctx.strokeStyle = ALLUMETTES.boisOmbre; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 17, y); ctx.stroke();
          ctx.strokeStyle = ALLUMETTES.bois; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y - 0.3); ctx.lineTo(x + 17, y - 0.3); ctx.stroke();
          ctx.fillStyle = ALLUMETTES.tetes[k % ALLUMETTES.tetes.length]; ctx.beginPath(); ctx.ellipse(x + 19, y, 2.6, 2, 0, 0, 2 * Math.PI); ctx.fill();
        }
        ctx.restore();
      },
      lettre(ctx, texte, x, y, h, c, courante) {
        ctx.save(); ctx.font = `700 ${Math.round(h)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = ALLUMETTES.tetes[c % ALLUMETTES.tetes.length]; ctx.fillText(texte, x, y);
        if (courante) {   // une petite flamme au-dessus de la lettre en cours
          const g = ctx.createRadialGradient(x, y - h * 1.05, 0, x, y - h * 1.05, h * 0.5);
          g.addColorStop(0, '#fff3c0'); g.addColorStop(0.4, '#ffb030'); g.addColorStop(1, 'rgba(255, 90, 20, 0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - h * 1.0, h * 0.28, h * 0.5, 0, 0, 2 * Math.PI); ctx.fill();
        }
        ctx.restore();
      },
    },
    perles: {
      titre(ctx, texte, cx, cy, h) {   // des perles nacrées sur la forme des lettres
        const pas = Math.max(3, h / 11), m = masqueDeTexte(texte, h / pas);
        for (let j = 0; j < m.h; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, j)) perle(ctx, cx + (i - m.larg / 2) * pas, cy + (j - m.h / 2) * pas, pas * 0.5, PERLES.nacre);
      },
      decor(ctx, x0, x1, y) { for (let x = x0, k = 0; x <= x1; x += 7, k++) perle(ctx, x, y + Math.sin(k * 0.35) * 1.5, 3.2, PERLES.couleurs[k % PERLES.couleurs.length]); },
      lettre(ctx, texte, x, y, h, c, courante) {
        const pas = Math.max(2.4, h / 9), m = masqueDeTexte(texte, h / pas);
        for (let j = 0; j < m.h; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, j)) perle(ctx, x + (i - m.larg / 2) * pas, y + (j - m.h / 2) * pas, pas * 0.5, PERLES.couleurs[c % PERLES.couleurs.length]);
        if (courante) for (let xx = x - m.larg * pas / 2; xx < x + m.larg * pas / 2; xx += 5) perle(ctx, xx, y + h * 0.8, 1.8, PERLES.or);
      },
    },
    chainettes: {
      titre(ctx, texte, cx, cy, h) { orTexte(ctx, texte, cx, cy, h, CHAINES.ors[0]); },
      decor(ctx, x0, x1, y) {
        ctx.save(); ctx.lineCap = 'round';
        for (let x = x0, k = 0; x + 8 <= x1; x += 7, k++) {
          if (k % 2 === 0) { ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x + 4, y, 5, 2.4, 0, 0, 2 * Math.PI); ctx.stroke(); }
          else { ctx.strokeStyle = '#ebcf6a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 0.5, y); ctx.lineTo(x + 7.5, y); ctx.stroke(); }
        }
        ctx.restore();
      },
      lettre(ctx, texte, x, y, h, c, courante) {
        orTexte(ctx, texte, x, y, h, CHAINES.ors[c % CHAINES.ors.length]);
        if (courante) { ctx.save(); ctx.fillStyle = CHAINES.pierres[0]; ctx.beginPath(); ctx.arc(x, y + h * 0.95, h * 0.13, 0, 2 * Math.PI); ctx.fill(); ctx.restore(); }
      },
    },
  };

  function ctxPoint(ctx, x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill(); }
  function feutreTexte(ctx, texte, x, y, h, c) {
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.font = `italic 700 ${Math.round(h)}px "Comic Neue", "Segoe Print", "Bradley Hand", cursive`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.8; ctx.fillStyle = c; ctx.fillText(texte, x, y);
    ctx.globalAlpha = 0.35; ctx.fillText(texte, x + 0.6, y + 0.4); ctx.restore();
  }
  function laineTexte(ctx, texte, x, y, h, c) {
    ctx.save(); ctx.font = `700 ${Math.round(h)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(45, 22, 6, 0.28)'; ctx.lineWidth = h * 0.16; ctx.strokeText(texte, x + 1.5, y + 2);
    ctx.strokeStyle = c; ctx.lineWidth = h * 0.13; ctx.strokeText(texte, x, y);
    ctx.setLineDash([1.2, 2.2]); ctx.strokeStyle = fonce(c, 0.3); ctx.lineWidth = h * 0.11; ctx.strokeText(texte, x, y);
    ctx.restore();
  }
  function bullesTexte(ctx, texte, x, y, h, alpha) {   // les bords des lettres en petites bulles blanches
    const m = masqueDeTexte(texte, h, 'Georgia, serif', 1.1);
    ctx.save(); ctx.fillStyle = BULLES.trait; ctx.globalAlpha = alpha; ctx.shadowColor = BULLES.halo; ctx.shadowBlur = 3;
    for (let j = 0; j < m.h; j += 1) for (let i = 0; i < m.larg; i += 1) {
      if (!m.plein(i, j) || (m.plein(i - 1, j) && m.plein(i + 1, j) && m.plein(i, j - 1) && m.plein(i, j + 1))) continue;
      if (alea(i, j) > 0.55) continue;
      ctx.beginPath(); ctx.arc(x + i - m.larg / 2, y + j - m.h / 2, 0.75, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
  }
  function orTexte(ctx, texte, x, y, h, c) {
    ctx.save(); ctx.font = `700 ${Math.round(h)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const g = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
    g.addColorStop(0, eclaircit(c, 0.55)); g.addColorStop(0.5, c); g.addColorStop(1, fonce(c, 0.4));
    ctx.lineWidth = h * 0.08; ctx.strokeStyle = fonce(c, 0.55); ctx.strokeText(texte, x, y); ctx.fillStyle = g; ctx.fillText(texte, x, y);
    ctx.restore();
  }

  // Les bandeaux d'un style « dessiné » (pas de grille) : le titre et ses deux décors en haut, les générateurs en bas.
  function bandeauxGeneriques(ctx, rect, opts, style) {
    const H = HABILLAGES[style], P = placeDesBandeaux(rect);
    if (!H || !P) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x0, rect.y0, rect.l, rect.h); ctx.clip();
    let texte = opts.titre || '';
    if (H.fondTitre) H.fondTitre(ctx, P);
    H.decor(ctx, P.x0, P.x1, P.titre.decorHaut);
    // un titre long rapetisse pour tenir entre les bouts des décors (lettres élargies de 15 % par les titres en points)
    // trop petit (moins de 60 % de la hauteur prévue) : sur deux lignes, coupées à l'espace le plus proche du milieu
    const ajuste = (lignes, hMax) => { ctx.font = `700 ${Math.round(hMax)}px Georgia, serif`; return Math.min(hMax, ...lignes.map((l) => hMax * (P.x1 - P.x0) / (ctx.measureText(l).width * (H.etire || 1.2)))); };
    let lignes = [texte], h = ajuste(lignes, P.titre.h);
    if (h < 0.6 * P.titre.h && texte.includes(' ')) { lignes = enLignes(texte); h = ajuste(lignes, 0.62 * P.titre.h); }
    // la chambre à bulles : « Particules » seulement si « Chambre à bulles » ne se lit pas, même sur deux lignes (le titre affiché est alors
    // celui du champ, ou ce remplaçant si le champ garde le titre par défaut)
    if (H.remplacant && texte === H.defaut && h < 0.45 * P.titre.h) { texte = H.remplacant; lignes = [texte]; h = ajuste(lignes, P.titre.h); }
    if (texte) lignes.forEach((l, i) => H.titre(ctx, l, P.cx, P.titre.cy + (lignes.length === 1 ? 0 : (i - 0.5) * 1.15 * h), h));
    H.decor(ctx, P.x0, P.x1, P.titre.decorBas);
    const t = opts.ticker;
    if (t && H.fondTicker) H.fondTicker(ctx, P);
    if (t) fileDesGenerateurs(ctx, P, t, (txt, x, y, h, j, courante) => H.lettre(ctx, txt, x, y, h, t.couleurs && t.couleurs[j] !== undefined ? t.couleurs[j] : 0, courante));
    ctx.restore();
  }

  // ------------------------------------------------------------ le néon

  // Des tubes de verre lumineux fixés sur un mur de briques sombres : un halo coloré qui bave sur le mur, un cœur presque blanc, de petites
  // pinces sombres de loin en loin ; une couleur de gaz par lacet. Les trous sont des ampoules, le clou un boîtier d'alimentation.
  const NEON = {
    joint: '#120d10', brique: ['#2a1a1c', '#33201f', '#241618', '#2e1c22', '#38231f'],
    gaz: ['#ff2d95', '#19e6ff', '#39ff88', '#ff9a1f', '#b86bff', '#ffe94d', '#ff4040', '#5b86ff'],
    ampoules: ['#fff1c2', '#d9f0ff', '#ffe3a0', '#f2e8ff', '#e6ffe0'],
  };
  let murNeon = { cle: '', toile: null };
  function mur(rect, echelle) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle].join(',');
    if (murNeon.cle === cle) return murNeon.toile;
    const t = document.createElement('canvas'); t.width = Math.ceil(rect.l * echelle); t.height = Math.ceil(rect.h * echelle);
    const c = t.getContext('2d');
    c.setTransform(echelle, 0, 0, echelle, -rect.x0 * echelle, -rect.y0 * echelle);
    c.fillStyle = NEON.joint; c.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    const bl = 26, bh = 11;
    for (let j = Math.floor(rect.y0 / bh); j < Math.ceil((rect.y0 + rect.h) / bh); j++) {
      const decal = (j % 2) * bl / 2;
      for (let i = Math.floor((rect.x0 - decal) / bl) - 1; i * bl + decal < rect.x0 + rect.l; i++) {
        c.fillStyle = nuances(NEON.brique[Math.floor(alea(i, j) * NEON.brique.length)])[Math.floor(alea(j, i + 5) * 7)];
        c.fillRect(i * bl + decal + 0.8, j * bh + 0.8, bl - 1.6, bh - 1.6);
      }
    }
    const cx = rect.x0 + rect.l / 2, cy = rect.y0 + rect.h / 2, g = c.createRadialGradient(cx, cy, Math.min(rect.l, rect.h) * 0.2, cx, cy, Math.hypot(rect.l, rect.h) * 0.55);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)'); g.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
    c.fillStyle = g; c.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    murNeon = { cle, toile: t };
    return t;
  }
  const traceLigne = (ctx, pts, pas = 1) => {
    ctx.beginPath();
    pts.forEach(([x, y], j) => { if (j % pas === 0 || j === pts.length - 1) (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); });
    ctx.stroke();
  };
  function neon(ctx, image, rect, opts) {
    const echelle = Math.max(1, ctx.getTransform().a), m = mur(rect, echelle);
    ctx.drawImage(m, rect.x0, rect.y0, m.width / echelle, m.height / echelle);
    const T = traitsEcartes(image, rect, opts, 2.6, 2.5, 6), f = T.f;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const gaz = (l) => NEON.gaz[l.idx % NEON.gaz.length];
    ctx.globalCompositeOperation = 'lighter';   // les halos s'ajoutent à la lumière du mur
    for (const [w, a] of [[17, 0.06], [10, 0.1], [6, 0.2]]) for (const l of T.lacets) if (l.pts.length > 1) { ctx.strokeStyle = gaz(l); ctx.globalAlpha = a; ctx.lineWidth = w * f; traceLigne(ctx, l.pts); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    for (const l of T.lacets) {
      if (l.pts.length < 2) continue;
      ctx.strokeStyle = gaz(l); ctx.lineWidth = 3.3 * f; traceLigne(ctx, l.pts);
      ctx.strokeStyle = eclaircit(gaz(l), 0.78); ctx.lineWidth = 1.4 * f; traceLigne(ctx, l.pts);
      ctx.strokeStyle = '#1b1620'; ctx.lineWidth = 1.7 * f; ctx.lineCap = 'butt';   // les pinces qui tiennent le tube
      for (const [x, y, a] of jalons(l.pts, 62 * f, 31 * f)) { ctx.beginPath(); ctx.moveTo(x - 2.6 * f * Math.sin(a), y + 2.6 * f * Math.cos(a)); ctx.lineTo(x + 2.6 * f * Math.sin(a), y - 2.6 * f * Math.cos(a)); ctx.stroke(); }
      ctx.lineCap = 'round';
    }
    for (const t of T.trous) {   // les ampoules : un halo chaud, un globe de verre, un reflet
      const c = NEON.ampoules[t.id % NEON.ampoules.length];
      ctx.globalCompositeOperation = 'lighter';
      const h = ctx.createRadialGradient(t.x, t.y, t.r * 0.4, t.x, t.y, t.r * 3.2);
      h.addColorStop(0, 'rgba(255, 224, 150, 0.40)'); h.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = h; ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 3.2, 0, 2 * Math.PI); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      const g = ctx.createRadialGradient(t.x - 0.25 * t.r, t.y - 0.3 * t.r, 0.1 * t.r, t.x, t.y, t.r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, c); g.addColorStop(1, fonce(c, 0.3));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 0.6 * f; ctx.stroke();
    }
    for (const [x, y] of T.clous) {   // le boîtier d'alimentation : un coffret sombre, une diode rouge, deux vis
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = '#26202c'; ctx.fillRect(-11 * f, -7 * f, 22 * f, 14 * f);
      ctx.strokeStyle = '#4a4254'; ctx.lineWidth = 0.9 * f; ctx.strokeRect(-11 * f, -7 * f, 22 * f, 14 * f);
      ctx.fillStyle = '#6a6272'; for (const sx of [-8.5, 8.5]) { ctx.beginPath(); ctx.arc(sx * f, 4.6 * f, 1 * f, 0, 2 * Math.PI); ctx.fill(); }
      ctx.globalCompositeOperation = 'lighter';
      const h = ctx.createRadialGradient(0, -2 * f, 0, 0, -2 * f, 8 * f); h.addColorStop(0, 'rgba(255, 60, 60, 0.7)'); h.addColorStop(1, 'rgba(255, 60, 60, 0)');
      ctx.fillStyle = h; ctx.beginPath(); ctx.arc(0, -2 * f, 8 * f, 0, 2 * Math.PI); ctx.fill();
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ff5050'; ctx.beginPath(); ctx.arc(0, -2 * f, 1.5 * f, 0, 2 * Math.PI); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return T.reduit;
  }

  // ------------------------------------------------------------ l'oscilloscope

  // Un écran d'oscilloscope : des traces de phosphore sur un quadrillage, une voie par lacet (vert, ambre, cyan…), et la PERSISTANCE du
  // phosphore : les images précédentes du film restent à l'écran, de plus en plus pâles (opts.precedentes : les huit images d'avant, la plus
  // récente d'abord). Les traînées ne passent jamais sur un trou courant (elles en sont écartées comme les traces). Les trous sont des croix de
  // graticule, le clou un point de synchronisation.
  const OSCILLO = {
    fond: '#03140c', fond2: '#000604', grille: 'rgba(110, 255, 150, 0.15)', grilleFine: 'rgba(110, 255, 150, 0.34)', marqueur: '#a8ffbd',
    phosphores: ['#5dff7a', '#ffb02e', '#37e6ff', '#f4ff4d', '#ff5fe0', '#dfffe6', '#ff7a2e', '#6a8dff'],
  };
  const TRAINEE = [0.5, 0.36, 0.26, 0.18, 0.12, 0.08, 0.05, 0.03];
  // Les images dont on garde la trace à la position k d'un film : une toutes les deux images (huit images consécutives sont presque
  // identiques : la traînée ne se verrait pas), la plus récente d'abord.
  function precedentesDe(images, k) {
    const r = [];
    for (let j = 1; j <= TRAINEE.length && images[k - 2 * j]; j++) r.push(images[k - 2 * j]);
    return r;
  }
  function oscilloscope(ctx, image, rect, opts) {
    fondUni(ctx, rect, OSCILLO.fond, OSCILLO.fond2);
    ctx.save();
    ctx.strokeStyle = OSCILLO.grille; ctx.lineWidth = 0.8; ctx.beginPath();
    for (let x = Math.ceil(rect.x0 / 50) * 50; x < rect.x0 + rect.l; x += 50) { ctx.moveTo(x, rect.y0); ctx.lineTo(x, rect.y0 + rect.h); }
    for (let y = Math.ceil(rect.y0 / 50) * 50; y < rect.y0 + rect.h; y += 50) { ctx.moveTo(rect.x0, y); ctx.lineTo(rect.x0 + rect.l, y); }
    ctx.stroke();
    const cx = rect.x0 + rect.l / 2, cy = rect.y0 + rect.h / 2;
    ctx.strokeStyle = OSCILLO.grilleFine; ctx.lineWidth = 1; ctx.beginPath();   // les axes centraux et leurs graduations
    ctx.moveTo(cx, rect.y0); ctx.lineTo(cx, rect.y0 + rect.h); ctx.moveTo(rect.x0, cy); ctx.lineTo(rect.x0 + rect.l, cy);
    for (let x = cx - Math.floor(rect.l / 20) * 10; x < rect.x0 + rect.l; x += 10) { ctx.moveTo(x, cy - 3); ctx.lineTo(x, cy + 3); }
    for (let y = cy - Math.floor(rect.h / 20) * 10; y < rect.y0 + rect.h; y += 10) { ctx.moveTo(cx - 3, y); ctx.lineTo(cx + 3, y); }
    ctx.stroke();
    const v = ctx.createRadialGradient(cx, cy, Math.min(rect.l, rect.h) * 0.25, cx, cy, Math.hypot(rect.l, rect.h) * 0.55);
    v.addColorStop(0, 'rgba(0, 0, 0, 0)'); v.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
    ctx.fillStyle = v; ctx.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    // E : la demi-épaisseur de la trace (halo compris) ; les croix de graticule dépassent le rayon du trou de 30 % : E en tient compte
    const T = traitsEcartes(image, rect, opts, 2.4 + 1.8, 2.5, 6), f = T.f;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const voie = (l) => OSCILLO.phosphores[l.idx % OSCILLO.phosphores.length];
    const precedentes = opts.precedentes || [];
    if (precedentes.length) {
      ctx.save();
      ctx.beginPath(); ctx.rect(rect.x0, rect.y0, rect.l, rect.h);
      for (const t of T.trous) { const rr = 1.3 * t.r + 2.4 * f + 2; ctx.moveTo(t.x + rr, t.y); ctx.arc(t.x, t.y, rr, 0, 2 * Math.PI); }
      ctx.clip('evenodd');   // rien sur les trous courants
      ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 2.4 * f;
      precedentes.slice(0, TRAINEE.length).forEach((im, j) => {
        const Tj = traitsEcartes(im, rect, opts, 2.4 + 1.8, 2.5, 6);
        ctx.globalAlpha = TRAINEE[j];
        for (const l of Tj.lacets) if (l.pts.length > 1) { ctx.strokeStyle = voie(l); traceLigne(ctx, l.pts, 3); }
      });
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const [w, a] of [[7, 0.14], [3.6, 0.36]]) for (const l of T.lacets) if (l.pts.length > 1) { ctx.strokeStyle = voie(l); ctx.globalAlpha = a; ctx.lineWidth = w * f; traceLigne(ctx, l.pts); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    for (const l of T.lacets) if (l.pts.length > 1) { ctx.strokeStyle = eclaircit(voie(l), 0.62); ctx.lineWidth = 1.5 * f; traceLigne(ctx, l.pts); }
    for (const t of T.trous) {   // la croix de graticule : un petit cercle, une croix, un point
      ctx.strokeStyle = OSCILLO.marqueur; ctx.lineWidth = 1.2 * f; ctx.globalAlpha = 0.95;
      ctx.beginPath(); ctx.arc(t.x, t.y, 0.55 * t.r, 0, 2 * Math.PI);
      ctx.moveTo(t.x - 1.3 * t.r, t.y); ctx.lineTo(t.x + 1.3 * t.r, t.y); ctx.moveTo(t.x, t.y - 1.3 * t.r); ctx.lineTo(t.x, t.y + 1.3 * t.r); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(t.x, t.y, 0.8 * f, 0, 2 * Math.PI); ctx.fill();
    }
    for (const [x, y] of T.clous) {   // le point de synchronisation : un anneau et un point vif
      ctx.globalAlpha = 1; ctx.strokeStyle = OSCILLO.marqueur; ctx.lineWidth = 1 * f; ctx.beginPath(); ctx.arc(x, y, 5 * f, 0, 2 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 2 * f, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
    return T.reduit;
  }

  // ------------------------------------------------------------ le circuit imprimé

  // Des pistes de cuivre sur un vernis vert, colorées comme les couches d'un logiciel de CAO (une par lacet : rouge, bleu, jaune, magenta…) ;
  // les trous sont des VIAS (une collerette de cuivre autour d'un trou noir : de vrais trous), le clou un connecteur à broches dorées.
  const CIRCUIT = {
    masque: '#0f5136', masque2: '#08301f', cuivre: '#d9a84a', or: '#e8c35a', serigraphie: '#f1f1e2',
    couches: ['#d63a3a', '#4f86d6', '#e0d03a', '#c93acb', '#3ac96b', '#e8872e', '#3acbd1', '#e8e8e8'],
  };
  const MONO = '"DejaVu Sans Mono", Menlo, Consolas, monospace';

  // Le fond de la carte : des bus de pistes à 45° (celles qu'on voit sur une vraie carte, plus pâles que les lacets) et des composants posés
  // sur une grille de cases de 120 px, un peu décalés : circuits intégrés (boîtier noir, broches, repère de la broche 1, cadre et nom en
  // sérigraphie), groupes de résistances et de condensateurs, condensateurs chimiques, quartz, connecteurs, points de test. Tout reste
  // sombre et discret : les lacets (couleurs vives, dégagement du vernis) et les vias (cuivre brillant, trou noir) se détachent dessus ; les
  // plots du fond sont carrés et sans trou, pour ne pas ressembler à un trou. Dessiné une fois par cadrage (mémoire), de façon déterminée
  // (alea) : le fond ne change pas d'une image à l'autre.
  const FOND_PCB = { piste: '#1f7a4e', contour: '#052a1a', plot: '#a99a62', boitier: '#0d1316', bord: '#27353b', brun: '#2a2218', chimique: '#1b1f22', quartz: '#8e979c' };
  // La polyligne décalée de d perpendiculairement (jonctions à l'intersection des segments décalés) : les pistes parallèles d'un bus.
  function decalePoly(pts, d) {
    const n = pts.length, seg = [];
    for (let i = 0; i + 1 < n; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dy) || 1; seg.push([dx / l, dy / l]); }
    return pts.map((p, j) => {
      if (j === 0 || j === n - 1) { const [ux, uy] = seg[j === 0 ? 0 : n - 2]; return [p[0] - uy * d, p[1] + ux * d]; }
      const [ax, ay] = seg[j - 1], [bx, by] = seg[j], cross = ax * by - ay * bx;
      if (Math.abs(cross) < 1e-6) return [p[0] - ay * d, p[1] + ax * d];
      const q1x = p[0] - ay * d, q1y = p[1] + ax * d, q2x = p[0] - by * d, q2y = p[1] + bx * d, t = ((q2x - q1x) * by - (q2y - q1y) * bx) / cross;
      return [q1x + ax * t, q1y + ay * t];
    });
  }
  // Une route à 45° de (x, y) à (tx, ty) : un tronçon droit, puis un tronçon à 45° (ou l'inverse, selon [diagonaleD'abord]).
  function route45(x, y, tx, ty, diagonaleDAbord) {
    const dx = tx - x, dy = ty - y, ax = Math.abs(dx), ay = Math.abs(dy), sx = Math.sign(dx) || 1, sy = Math.sign(dy) || 1;
    if (ax >= ay) { const droit = ax - ay; return diagonaleDAbord ? [[x, y], [x + sx * ay, y + sy * ay], [tx, ty]] : [[x, y], [x + sx * droit, y], [tx, ty]]; }
    const droit = ay - ax;
    return diagonaleDAbord ? [[x, y], [x + sx * ax, y + sy * ax], [tx, ty]] : [[x, y], [x, y + sy * droit], [tx, ty]];
  }
  let carteMemo = { cle: '', toile: null };
  function carteDuCircuit(rect, echelle) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle].join(',');
    if (carteMemo.cle === cle) return carteMemo.toile;
    const t = document.createElement('canvas'); t.width = Math.ceil(rect.l * echelle); t.height = Math.ceil(rect.h * echelle);
    const c = t.getContext('2d');
    c.setTransform(echelle, 0, 0, echelle, -rect.x0 * echelle, -rect.y0 * echelle);
    const g = c.createLinearGradient(rect.x0, rect.y0, rect.x0, rect.y0 + rect.h);
    g.addColorStop(0, CIRCUIT.masque); g.addColorStop(1, CIRCUIT.masque2);
    c.fillStyle = g; c.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    for (let k = 0; k < 420; k++) { c.fillStyle = k % 2 ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.05)'; c.fillRect(rect.x0 + alea(k, 21) * rect.l, rect.y0 + alea(k, 22) * rect.h, 1.3, 1.3); }
    const cote = 120, composants = [];
    const nom = (prefixe, i, j) => prefixe + (1 + Math.floor(alea(i, j + 9000) * 40));
    for (let j = Math.floor(rect.y0 / cote); j < Math.ceil((rect.y0 + rect.h) / cote); j++) for (let i = Math.floor(rect.x0 / cote); i < Math.ceil((rect.x0 + rect.l) / cote); i++) {
      const r = alea(i, j + 500), x = (i + 0.5 + (alea(i, j + 501) - 0.5) * 0.35) * cote, y = (j + 0.5 + (alea(i, j + 502) - 0.5) * 0.35) * cote;
      const type = r < 0.3 ? 'ic' : r < 0.55 ? 'passifs' : r < 0.67 ? 'chimique' : r < 0.77 ? 'connecteur' : r < 0.85 ? 'quartz' : null;
      if (type) composants.push({ type, x, y, i, j, w: 30 + Math.floor(alea(i, j + 503) * 5) * 7, h: 24 + Math.floor(alea(i, j + 504) * 4) * 7 });
    }
    // 1. les bus : de chaque circuit intégré partent quelques pistes parallèles vers un composant voisin
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const a of composants) {
      if (a.type !== 'ic') continue;
      const voisins = composants.filter((b) => b !== a && Math.hypot(b.x - a.x, b.y - a.y) < 230).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y));
      voisins.slice(0, 1 + (alea(a.i, a.j + 510) < 0.5 ? 1 : 0)).forEach((b, m) => {
        const droite = b.x >= a.x, base = route45(a.x + (droite ? a.w / 2 : -a.w / 2), a.y, b.x + (droite ? -b.w / 3 : b.w / 3), b.y, alea(a.i, a.j + 511 + m) < 0.5);
        const n = 4 + Math.floor(alea(a.i, a.j + 515 + m) * 4);
        for (let k = 0; k < n; k++) {
          const ligne = decalePoly(base, (k - (n - 1) / 2) * 4.6);
          c.strokeStyle = FOND_PCB.contour; c.globalAlpha = 0.55; c.lineWidth = 3.6; c.beginPath(); ligne.forEach(([x, y], q) => (q ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
          c.strokeStyle = FOND_PCB.piste; c.globalAlpha = 0.8; c.lineWidth = 2.2; c.beginPath(); ligne.forEach(([x, y], q) => (q ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
          const [ex, ey] = ligne[ligne.length - 1];   // un petit plot carré au bout de chaque piste
          c.globalAlpha = 0.75; c.fillStyle = FOND_PCB.plot; c.fillRect(ex - 1.6, ey - 1.6, 3.2, 3.2);
        }
      });
    }
    c.globalAlpha = 1;
    // 2. les composants
    c.font = `600 7.5px ${MONO}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const sérigraphie = 'rgba(241, 241, 226, 0.32)';
    for (const a of composants) {
      if (a.type === 'ic') {
        const { x, y, w, h } = a, pas = 5.4;
        c.strokeStyle = sérigraphie; c.lineWidth = 0.9; c.setLineDash([3, 2]); c.strokeRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8); c.setLineDash([]);   // le cadre de sérigraphie
        c.fillStyle = FOND_PCB.plot; c.globalAlpha = 0.8;
        for (let px = x - w / 2 + 4; px < x + w / 2 - 2; px += pas) { c.fillRect(px - 1, y - h / 2 - 3.2, 2, 3.2); c.fillRect(px - 1, y + h / 2, 2, 3.2); }   // les broches (deux côtés)
        c.globalAlpha = 1; c.fillStyle = FOND_PCB.boitier; c.fillRect(x - w / 2, y - h / 2, w, h);
        c.strokeStyle = FOND_PCB.bord; c.lineWidth = 0.9; c.strokeRect(x - w / 2, y - h / 2, w, h);
        c.fillStyle = 'rgba(210, 220, 225, 0.45)'; c.beginPath(); c.arc(x - w / 2 + 4, y - h / 2 + 4, 1.5, 0, 2 * Math.PI); c.fill();   // le repère de la broche 1
        c.fillStyle = sérigraphie; c.fillText(nom('U', a.i, a.j), x, y + 1);
      } else if (a.type === 'passifs') {
        const n = 3 + Math.floor(alea(a.i, a.j + 520) * 3), horizontal = alea(a.i, a.j + 521) < 0.5;
        for (let k = 0; k < n; k++) {
          const px = a.x + (horizontal ? (k - (n - 1) / 2) * 13 : 0), py = a.y + (horizontal ? 0 : (k - (n - 1) / 2) * 11), cond = alea(a.i + k, a.j + 522) < 0.4;
          c.save(); c.translate(px, py); c.rotate(horizontal ? Math.PI / 2 : 0);
          c.fillStyle = FOND_PCB.plot; c.globalAlpha = 0.8; c.fillRect(-4.6, -2.6, 2.6, 5.2); c.fillRect(2, -2.6, 2.6, 5.2);
          c.globalAlpha = 1; c.fillStyle = cond ? '#4a3a1e' : FOND_PCB.brun; c.fillRect(-2.6, -2.2, 5.2, 4.4);
          c.restore();
        }
        c.fillStyle = sérigraphie; c.fillText(nom(alea(a.i, a.j + 523) < 0.5 ? 'R' : 'C', a.i, a.j), a.x, a.y + (horizontal ? 10 : -((n + 1) * 5.5)));
      } else if (a.type === 'chimique') {
        const r = 9;
        c.strokeStyle = sérigraphie; c.lineWidth = 0.9; c.beginPath(); c.arc(a.x, a.y, r + 3, 0, 2 * Math.PI); c.stroke();
        c.fillStyle = FOND_PCB.plot; c.globalAlpha = 0.8; c.fillRect(a.x - r - 5, a.y - 2.4, 4, 4.8); c.fillRect(a.x + r + 1, a.y - 2.4, 4, 4.8);
        c.globalAlpha = 1; c.fillStyle = FOND_PCB.chimique; c.beginPath(); c.arc(a.x, a.y, r, 0, 2 * Math.PI); c.fill();
        c.fillStyle = 'rgba(190, 200, 205, 0.35)'; c.beginPath(); c.arc(a.x, a.y, r, 0.6 * Math.PI, 1.4 * Math.PI); c.fill();   // la bande de polarité
        c.fillStyle = sérigraphie; c.fillText(nom('C', a.i, a.j), a.x, a.y + r + 10);
      } else if (a.type === 'connecteur') {
        const n = 4 + Math.floor(alea(a.i, a.j + 530) * 4);
        c.fillStyle = FOND_PCB.boitier; c.fillRect(a.x - n * 3.6 - 2, a.y - 6, n * 7.2 + 4, 12);
        c.strokeStyle = FOND_PCB.bord; c.lineWidth = 0.9; c.strokeRect(a.x - n * 3.6 - 2, a.y - 6, n * 7.2 + 4, 12);
        c.fillStyle = FOND_PCB.plot; c.globalAlpha = 0.85;
        for (let k = 0; k < n; k++) c.fillRect(a.x - n * 3.6 + k * 7.2 + 1.2, a.y - 2.4, 4.8, 4.8);
        c.globalAlpha = 1; c.fillStyle = sérigraphie; c.fillText(nom('J', a.i, a.j), a.x, a.y + 14);
      } else if (a.type === 'quartz') {
        c.fillStyle = FOND_PCB.plot; c.globalAlpha = 0.8; c.fillRect(a.x - 10, a.y - 3.4, 4, 6.8); c.fillRect(a.x + 6, a.y - 3.4, 4, 6.8);
        c.globalAlpha = 0.9; c.fillStyle = FOND_PCB.quartz; c.fillRect(a.x - 7, a.y - 4, 14, 8);
        c.strokeStyle = 'rgba(0, 0, 0, 0.4)'; c.lineWidth = 0.8; c.strokeRect(a.x - 7, a.y - 4, 14, 8);
        c.globalAlpha = 1; c.fillStyle = sérigraphie; c.fillText(nom('Y', a.i, a.j), a.x, a.y + 12);
      }
    }
    for (let k = 0; k < 40; k++) {   // des points de test, çà et là (de petits plots carrés : pas des trous)
      c.globalAlpha = 0.55; c.fillStyle = FOND_PCB.plot; c.fillRect(rect.x0 + alea(k, 31) * rect.l, rect.y0 + alea(k, 32) * rect.h, 2.6, 2.6);
    }
    c.globalAlpha = 1;
    carteMemo = { cle, toile: t };
    return t;
  }
  function circuit(ctx, image, rect, opts) {
    const echelle = Math.max(1, ctx.getTransform().a), carte = carteDuCircuit(rect, echelle);
    ctx.drawImage(carte, rect.x0, rect.y0, carte.width / echelle, carte.height / echelle);
    ctx.save();
    const T = traitsEcartes(image, rect, opts, 2.9, 2.5, 6.5), f = T.f;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const l of T.lacets) {
      if (l.pts.length < 2) continue;
      const c = CIRCUIT.couches[l.idx % CIRCUIT.couches.length];
      ctx.strokeStyle = fonce(c, 0.7); ctx.globalAlpha = 0.5; ctx.lineWidth = 4.6 * f; traceLigne(ctx, l.pts);   // le dégagement du vernis
      ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 3 * f; traceLigne(ctx, l.pts);
      ctx.globalAlpha = 0.6; ctx.strokeStyle = eclaircit(c, 0.45); ctx.lineWidth = 0.9 * f; traceLigne(ctx, l.pts);
    }
    ctx.globalAlpha = 1;
    for (const t of T.trous) {   // les vias
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)'; ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 1.12, 0, 2 * Math.PI); ctx.fill();
      const g = ctx.createRadialGradient(t.x - 0.3 * t.r, t.y - 0.35 * t.r, 0.1 * t.r, t.x, t.y, t.r);
      g.addColorStop(0, eclaircit(CIRCUIT.cuivre, 0.5)); g.addColorStop(0.6, CIRCUIT.cuivre); g.addColorStop(1, fonce(CIRCUIT.cuivre, 0.35));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = '#030705'; ctx.beginPath(); ctx.arc(t.x, t.y, 0.45 * t.r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 235, 170, 0.55)'; ctx.lineWidth = 0.6 * f; ctx.beginPath(); ctx.arc(t.x, t.y, 0.45 * t.r, 0.2 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    }
    for (const [x, y] of T.clous) {   // le connecteur : un boîtier noir, cinq broches dorées
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = '#15181a'; ctx.fillRect(-12.5 * f, -6.5 * f, 25 * f, 13 * f);
      ctx.strokeStyle = '#3d4348'; ctx.lineWidth = 0.9 * f; ctx.strokeRect(-12.5 * f, -6.5 * f, 25 * f, 13 * f);
      for (let k = 0; k < 5; k++) {
        const g = ctx.createLinearGradient((k - 2) * 4.6 * f - 1.4 * f, 0, (k - 2) * 4.6 * f + 1.4 * f, 0);
        g.addColorStop(0, CIRCUIT.or); g.addColorStop(1, fonce(CIRCUIT.or, 0.4));
        ctx.fillStyle = g; ctx.fillRect((k - 2) * 4.6 * f - 1.4 * f, -1.4 * f, 2.8 * f, 2.8 * f);
      }
      ctx.restore();
    }
    ctx.restore();
    return T.reduit;
  }

  // ------------------------------------------------------------ la vannerie

  // Une natte d'osier tressé (idée de l'utilisateur). Le fond est le tressage : des brins de paille, horizontaux et verticaux, dessus et
  // dessous alternés ; les lacets sont des tresses d'osier teinté (de petites lanières en chevrons, une teinte par lacet) posées sur la
  // natte ; les trous sont des TROUS DANS LA VANNERIE (une ouverture sombre, les brins coupés effilochés au bord), le clou un CLOU EN BOIS
  // (une cheville à tête ronde, ses cernes et sa fente). La taille du tressage suit le menu « grain ».
  const VANNERIE = {
    paille: ['#d9bd80', '#cfae6c', '#c8a35f', '#dec58e', '#c39b57', '#d3b574'], ombre: '#33230f',
    osiers: ['#6b4423', '#2b231d', '#b0452a', '#58742e', '#f1e6c4', '#d9a626', '#4a6a80', '#7a4570'], bandeau: 'rgba(38, 24, 10, 0.88)', clair: '#f1e6c4',
    bois: '#c9965b',
  };
  const osier = (c) => VANNERIE.osiers[c % VANNERIE.osiers.length];
  let natteMemo = { cle: '', toile: null };
  function natte(rect, echelle, w) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle, w].join(',');
    if (natteMemo.cle === cle) return natteMemo.toile;
    const t = document.createElement('canvas'); t.width = Math.ceil(rect.l * echelle); t.height = Math.ceil(rect.h * echelle);
    const c = t.getContext('2d');
    c.setTransform(echelle, 0, 0, echelle, -rect.x0 * echelle, -rect.y0 * echelle);
    c.fillStyle = VANNERIE.ombre; c.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    const gap = Math.max(0.5, 0.06 * w), ombre = Math.max(2, 0.2 * w);
    for (let j = Math.floor(rect.y0 / w); j < Math.ceil((rect.y0 + rect.h) / w); j++) for (let i = Math.floor(rect.x0 / w); i < Math.ceil((rect.x0 + rect.l) / w); i++) {
      const horizontal = (i + j) % 2 === 0;   // quel brin passe dessus dans cette case
      const base = VANNERIE.paille[Math.floor(alea(horizontal ? j : i, horizontal ? 7 : 11) * VANNERIE.paille.length)];   // un brin garde sa teinte sur toute sa longueur
      const col = nuances(base)[Math.floor(alea(i, j + 3) * 7)], x = i * w, y = j * w;
      const g = horizontal ? c.createLinearGradient(0, y, 0, y + w) : c.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, eclaircit(col, 0.28)); g.addColorStop(0.5, col); g.addColorStop(1, fonce(col, 0.32));
      c.fillStyle = g;
      if (horizontal) c.fillRect(x, y + gap, w, w - 2 * gap); else c.fillRect(x + gap, y, w - 2 * gap, w);
      c.strokeStyle = 'rgba(70, 45, 15, 0.24)'; c.lineWidth = Math.max(0.25, 0.025 * w);   // les fibres
      c.beginPath();
      for (let k = 1; k <= 3; k++) {
        const o = w * k / 4 + (alea(i * 3 + k, j) - 0.5) * 0.08 * w;
        if (horizontal) { c.moveTo(x, y + o); c.lineTo(x + w, y + o); } else { c.moveTo(x + o, y); c.lineTo(x + o, y + w); }
      }
      c.stroke();
      // le brin plonge sous le brin voisin : de l'ombre à ses deux bouts
      for (const fin of [0, 1]) {
        const g2 = horizontal ? c.createLinearGradient(fin ? x + w : x, 0, fin ? x + w - ombre : x + ombre, 0) : c.createLinearGradient(0, fin ? y + w : y, 0, fin ? y + w - ombre : y + ombre);
        g2.addColorStop(0, 'rgba(30, 18, 5, 0.5)'); g2.addColorStop(1, 'rgba(30, 18, 5, 0)');
        c.fillStyle = g2;
        if (horizontal) c.fillRect(fin ? x + w - ombre : x, y + gap, ombre, w - 2 * gap); else c.fillRect(x + gap, fin ? y + w - ombre : y, w - 2 * gap, ombre);
      }
    }
    natteMemo = { cle, toile: t };
    return t;
  }
  // Une lanière d'osier : un rectangle arrondi de longueur L et de largeur W, d'angle ang, de couleur c, un reflet sur le dessus.
  function brinOsier(ctx, x, y, ang, L, W, c) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = c; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-L / 2, -W / 2, L, W, W / 2); else ctx.rect(-L / 2, -W / 2, L, W);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 215, 0.24)'; ctx.fillRect(-L / 2 + W * 0.5, -W / 2 + W * 0.12, L - W, W * 0.24);
    ctx.fillStyle = 'rgba(30, 15, 0, 0.22)'; ctx.fillRect(-L / 2 + W * 0.5, W * 0.2, L - W, W * 0.26);
    ctx.restore();
  }
  function vannerie(ctx, image, rect, opts) {
    const g = GRAIN_OBJETS[opts.grain] || 1, echelle = Math.max(1, ctx.getTransform().a), m = natte(rect, echelle, 14 * g);
    ctx.drawImage(m, rect.x0, rect.y0, m.width / echelle, m.height / echelle);
    const T = traitsEcartes(image, rect, opts, 6.8, 5, 10), f = T.f;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const l of T.lacets) {   // les tresses : une ombre continue, puis des lanières en chevrons
      if (l.pts.length < 2) continue;
      const pas = 6.2 * f, js = jalons(l.pts, pas, pas / 2), c = osier(l.idx);
      ctx.strokeStyle = 'rgba(25, 12, 0, 0.45)'; ctx.lineWidth = 6.6 * f; ctx.save(); ctx.translate(0.9 * f, 1.2 * f); traceLigne(ctx, l.pts); ctx.restore();
      ctx.strokeStyle = fonce(c, 0.5); ctx.lineWidth = 5.4 * f; traceLigne(ctx, l.pts);   // l'âme de la tresse
      js.forEach(([x, y, a], k) => {
        const s = k % 2 ? 1 : -1;
        brinOsier(ctx, x - s * 1.2 * f * Math.sin(a), y + s * 1.2 * f * Math.cos(a), a + s * 0.45, 12 * f, 4.8 * f, nuances(c)[Math.floor(alea(k, l.idx + 40) * 7)]);
      });
    }
    for (const t of T.trous) {   // le trou dans la vannerie : une ouverture sombre, des brins effilochés tout autour
      const r = t.r;
      const o = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, 0.7 * r);
      o.addColorStop(0, '#040201'); o.addColorStop(0.7, '#150d06'); o.addColorStop(1, '#3a2812');
      ctx.fillStyle = o; ctx.beginPath(); ctx.arc(t.x, t.y, 0.7 * r, 0, 2 * Math.PI); ctx.fill();
      const n = 16;
      for (let k = 0; k < n; k++) {
        const a = (k + (alea(t.id, k) - 0.5) * 0.5) * 2 * Math.PI / n, long = r * (0.38 + 0.2 * alea(k, t.id + 3)), cx = t.x + Math.cos(a) * (r - long / 2), cy = t.y + Math.sin(a) * (r - long / 2);
        ctx.fillStyle = 'rgba(25, 12, 0, 0.4)'; ctx.save(); ctx.translate(cx + 0.5 * f, cy + 0.8 * f); ctx.rotate(a + Math.PI); ctx.fillRect(-long / 2, -0.17 * r, long, 0.34 * r); ctx.restore();
        brinOsier(ctx, cx, cy, a + Math.PI + (alea(k, t.id + 9) - 0.5) * 0.3, long, 0.3 * r, nuances(VANNERIE.paille[k % VANNERIE.paille.length])[Math.floor(alea(t.id, k + 2) * 7)]);
      }
    }
    for (const [x, y] of T.clous) {   // le clou en bois : une tête ronde, des cernes, une fente
      const r = 10 * f;
      ctx.fillStyle = 'rgba(25, 12, 0, 0.4)'; ctx.beginPath(); ctx.ellipse(x + 1.6 * f, y + 2.2 * f, r, r * 0.92, 0, 0, 2 * Math.PI); ctx.fill();
      const g2 = ctx.createRadialGradient(x - 0.35 * r, y - 0.4 * r, 0.1 * r, x, y, r);
      g2.addColorStop(0, eclaircit(VANNERIE.bois, 0.45)); g2.addColorStop(0.6, VANNERIE.bois); g2.addColorStop(1, fonce(VANNERIE.bois, 0.4));
      ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(80, 45, 10, 0.55)'; ctx.lineWidth = 0.6 * f;
      for (const k of [0.74, 0.5, 0.26]) { ctx.beginPath(); ctx.ellipse(x + 0.06 * r, y - 0.04 * r, k * r, k * r * 0.94, 0.3, 0, 2 * Math.PI); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(40, 20, 0, 0.7)'; ctx.lineWidth = 0.9 * f; ctx.beginPath(); ctx.moveTo(x - 0.5 * r, y + 0.1 * r); ctx.lineTo(x + 0.55 * r, y - 0.05 * r); ctx.stroke();
    }
    ctx.restore();
    return T.reduit;
  }
  // Un texte en lanières d'osier : le texte rastérisé (une toile d'un pixel par case), lu rangée par rangée ; chaque suite de pixels pleins
  // devient une lanière horizontale, un peu irrégulière, de la couleur donnée.
  function texteOsier(ctx, texte, cx, cy, h, couleur) {
    const m = masqueDeTexte(texte, h, 'Georgia, "DejaVu Serif", serif', 1.1), py = Math.max(2.2, h / 9);
    for (let r = 0; r * py < m.h; r++) {
      const j = Math.round(r * py + py / 2);
      let i = 0;
      while (i < m.larg) {
        if (!m.plein(i, j)) { i++; continue; }
        const d = i; while (i < m.larg && m.plein(i, j)) i++;
        brinOsier(ctx, cx + (d + i) / 2 - m.larg / 2, cy + (r * py + py / 2) - m.h / 2, 0, i - d + py * 0.3, py * 0.88, nuances(couleur)[Math.floor(alea(r, d) * 7)]);
      }
    }
  }

  function bandeauSombre(ctx, x0, y0, x1, y1) {
    ctx.save(); ctx.fillStyle = VANNERIE.bandeau; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 7); else ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.fill(); ctx.strokeStyle = 'rgba(241, 230, 196, 0.35)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  }

  // Les habillages des bandeaux des quatre styles.
  HABILLAGES.neon = {
    etire: 1.45,
    titre(ctx, texte, cx, cy, h) { neonTexte(ctx, texte, cx, cy, h, NEON.gaz[0], 1, true); },
    decor(ctx, x0, x1, y) { neonLigne(ctx, x0, x1, y, NEON.gaz[1]); },
    lettre(ctx, texte, x, y, h, c, courante) {
      neonTexte(ctx, texte, x, y, h, NEON.gaz[c % NEON.gaz.length], courante ? 1 : 0.55, false);
      if (courante) neonLigne(ctx, x - h * 1.1, x + h * 1.1, y + h * 0.9, NEON.gaz[c % NEON.gaz.length]);
    },
  };
  function neonTexte(ctx, texte, x, y, h, c, intensite, contour) {   // contour : des lettres creuses, comme un tube plié ; sinon des lettres pleines
    ctx.save(); ctx.font = `800 ${Math.round(h)}px "DejaVu Sans", Verdana, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = c;
    for (const [w, a] of [[0.24, 0.07], [0.15, 0.13]]) { ctx.lineWidth = h * w; ctx.globalAlpha = a * intensite; ctx.strokeText(texte, x, y); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = intensite;
    if (contour) { ctx.lineWidth = h * 0.07; ctx.strokeText(texte, x, y); ctx.lineWidth = h * 0.025; ctx.strokeStyle = eclaircit(c, 0.8); ctx.strokeText(texte, x, y); }
    else { ctx.fillStyle = eclaircit(c, 0.55); ctx.fillText(texte, x, y); ctx.lineWidth = h * 0.05; ctx.strokeStyle = c; ctx.strokeText(texte, x, y); }
    ctx.restore();
  }
  function neonLigne(ctx, x0, x1, y, c) {
    ctx.save(); ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = c;
    for (const [w, a] of [[10, 0.07], [6, 0.14]]) { ctx.lineWidth = w; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.strokeStyle = eclaircit(c, 0.78); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.restore();
  }

  HABILLAGES.oscilloscope = {
    etire: 1.25,
    titre(ctx, texte, cx, cy, h) { phosphoreTexte(ctx, texte, cx, cy, h, OSCILLO.phosphores[0], 1); },
    decor(ctx, x0, x1, y) {   // une règle graduée
      ctx.save(); ctx.strokeStyle = OSCILLO.phosphores[0]; ctx.globalAlpha = 0.65; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y);
      for (let x = x0, k = 0; x <= x1; x += 8, k++) { ctx.moveTo(x, y); ctx.lineTo(x, y + (k % 5 === 0 ? 8 : 4)); }
      ctx.stroke(); ctx.restore();
    },
    lettre(ctx, texte, x, y, h, c, courante) {
      const col = OSCILLO.phosphores[c % OSCILLO.phosphores.length];
      phosphoreTexte(ctx, texte, x, y, h, col, courante ? 1 : 0.6);
      if (courante) {   // les repères d'un curseur de mesure : deux crochets
        ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 1.4;
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * h * 1.15 - s * 4, y - h * 0.7); ctx.lineTo(x + s * h * 1.15, y - h * 0.7); ctx.lineTo(x + s * h * 1.15, y + h * 0.7); ctx.lineTo(x + s * h * 1.15 - s * 4, y + h * 0.7); ctx.stroke(); }
        ctx.restore();
      }
    },
  };
  function phosphoreTexte(ctx, texte, x, y, h, c, alpha) {
    ctx.save(); ctx.font = `700 ${Math.round(h)}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 * alpha; ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = h * 0.45; ctx.fillText(texte, x, y);
    ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.globalAlpha = alpha; ctx.fillStyle = eclaircit(c, 0.55); ctx.fillText(texte, x, y);
    ctx.restore();
  }

  function plaqueVernis(ctx, x0, y0, x1, y1) {
    ctx.save(); ctx.fillStyle = 'rgba(8, 44, 29, 0.93)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = 'rgba(241, 241, 226, 0.18)'; ctx.lineWidth = 1; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.restore();
  }
  HABILLAGES.circuit = {
    etire: 1.3,
    // une plaque de vernis derrière le titre et les générateurs : les composants du fond ne passent pas derrière les lettres
    fondTitre(ctx, P) { plaqueVernis(ctx, P.x0 - 6, P.titre.decorHaut - 9, P.x1 + 6, P.titre.decorBas + 9); },
    fondTicker(ctx, P) { plaqueVernis(ctx, P.x0 - 6, P.ticker.cy - 1.15 * P.ticker.h, P.x1 + 6, P.ticker.cy + 1.5 * P.ticker.h); },
    titre(ctx, texte, cx, cy, h) {   // la sérigraphie : le titre dans un cadre blanc aux coins coupés
      ctx.save(); ctx.font = `700 ${Math.round(h)}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = CIRCUIT.serigraphie;
      ctx.fillText(texte, cx, cy);
      const w = ctx.measureText(texte).width / 2 + h * 0.45, b = h * 0.75, c = h * 0.28;
      ctx.strokeStyle = CIRCUIT.serigraphie; ctx.lineWidth = Math.max(1.4, h * 0.06); ctx.lineJoin = 'miter';
      ctx.beginPath(); ctx.moveTo(cx - w + c, cy - b); ctx.lineTo(cx + w, cy - b); ctx.lineTo(cx + w, cy + b - c); ctx.lineTo(cx + w - c, cy + b); ctx.lineTo(cx - w, cy + b); ctx.lineTo(cx - w, cy - b + c); ctx.closePath(); ctx.stroke();
      ctx.restore();
    },
    decor(ctx, x0, x1, y) {   // une rangée de pastilles reliées par un filet
      ctx.save(); ctx.strokeStyle = CIRCUIT.serigraphie; ctx.globalAlpha = 0.7; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.globalAlpha = 1;
      for (let x = x0 + 6; x <= x1 - 6; x += 14) { ctx.fillStyle = CIRCUIT.cuivre; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 2 * Math.PI); ctx.fill(); ctx.fillStyle = '#030705'; ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 2 * Math.PI); ctx.fill(); }
      ctx.restore();
    },
    lettre(ctx, texte, x, y, h, c, courante) {   // un composant : son nom en sérigraphie, un boîtier à deux plots de la couleur du lacet
      const col = CIRCUIT.couches[c % CIRCUIT.couches.length];
      ctx.save(); ctx.font = `700 ${Math.round(h * 0.95)}px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = CIRCUIT.serigraphie; ctx.fillText(texte, x, y - h * 0.12);
      const w = Math.max(h * 1.5, ctx.measureText(texte).width * 0.9), bh = h * 0.34, by = y + h * 0.78;
      ctx.fillStyle = '#1b1d20'; ctx.fillRect(x - w / 2, by - bh / 2, w, bh);
      ctx.fillStyle = col; ctx.fillRect(x - w / 2 - h * 0.14, by - bh * 0.62, h * 0.32, bh * 1.24); ctx.fillRect(x + w / 2 - h * 0.18, by - bh * 0.62, h * 0.32, bh * 1.24);
      if (courante) { ctx.strokeStyle = '#ffe94d'; ctx.lineWidth = 1.6; ctx.strokeRect(x - w / 2 - h * 0.3, y - h * 0.75, w + h * 0.6, h * 1.95); }
      ctx.restore();
    },
  };

  HABILLAGES.vannerie = {
    etire: 1.3,
    // le titre et les générateurs sur un bandeau d'osier sombre (sur la natte claire, des lanières d'osier ne se liraient pas)
    fondTitre(ctx, P) { bandeauSombre(ctx, P.x0 - 8, P.titre.decorHaut - 10, P.x1 + 8, P.titre.decorBas + 10); },
    fondTicker(ctx, P) { bandeauSombre(ctx, P.x0 - 8, P.ticker.cy - 1.2 * P.ticker.h, P.x1 + 8, P.ticker.cy + 1.45 * P.ticker.h); },
    titre(ctx, texte, cx, cy, h) { texteOsier(ctx, texte, cx, cy, h, VANNERIE.clair); },
    decor(ctx, x0, x1, y) {   // une frise de tressage : des lanières en chevrons
      const pas = 5.2;
      for (let x = x0, k = 0; x <= x1; x += pas, k++) { const s = k % 2 ? 1 : -1; brinOsier(ctx, x, y - s * 1.6, s * 0.45, 9.5, 3.3, nuances(osier(k % 3 === 0 ? 5 : 4))[k % 7]); }
    },
    lettre(ctx, texte, x, y, h, c, courante) {
      texteOsier(ctx, texte, x, y, h, eclaircit(osier(c), 0.4));
      if (courante) for (let xx = x - h * 1.1, k = 0; xx <= x + h * 1.1; xx += 5.2, k++) brinOsier(ctx, xx, y + h * 0.9 - (k % 2 ? 1 : -1) * 1.2, (k % 2 ? 1 : -1) * 0.45, 8, 2.8, nuances(eclaircit(osier(c), 0.4))[k % 7]);
    },
  };

  // ------------------------------------------------------------ le vitrail

  // Un vitrail : une verrière de losanges de verre profond cernés de plomb, éclairée par derrière ; les lacets sont des bandes de verre coloré
  // (rubis, cobalt, ambre, émeraude, améthyste…) serties dans le plomb, avec un reflet et quelques soudures brillantes ; les trous sont des
  // rosaces de verre, le clou un cabochon. Le titre et les générateurs sont en verre ambré ou coloré sur un panneau de plomb.
  const VITRAIL = {
    plomb: '#121214', lumiere: ['#fff1c9', '#d6e6ff'],
    verres: ['#d8312f', '#2d63c8', '#f0b429', '#2f9e5a', '#8a3fb5', '#ee7a22', '#18a7b5', '#d94f8c'],
    fond: ['#2b3d73', '#235a62', '#5b2a3d', '#6a561f', '#33305c', '#2c5240', '#4b3a6a'],
  };
  let verriereMemo = { cle: '', toile: null };
  function verriere(rect, echelle, g) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle, g].join(',');
    if (verriereMemo.cle === cle) return verriereMemo.toile;
    const t = document.createElement('canvas'); t.width = Math.ceil(rect.l * echelle); t.height = Math.ceil(rect.h * echelle);
    const c = t.getContext('2d');
    c.setTransform(echelle, 0, 0, echelle, -rect.x0 * echelle, -rect.y0 * echelle);
    const lum = c.createLinearGradient(rect.x0, rect.y0, rect.x0, rect.y0 + rect.h);
    lum.addColorStop(0, VITRAIL.lumiere[0]); lum.addColorStop(1, VITRAIL.lumiere[1]);
    c.fillStyle = lum; c.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    const w = 50 * g, h = 80 * g, losanges = [];
    for (let j = Math.floor(rect.y0 / (h / 2)) - 1; j < Math.ceil((rect.y0 + rect.h) / (h / 2)) + 1; j++) {
      for (let i = Math.floor(rect.x0 / w) - 1; i < Math.ceil((rect.x0 + rect.l) / w) + 1; i++) losanges.push([i * w + (((j % 2) + 2) % 2 ? w / 2 : 0), j * h / 2, i, j]);
    }
    const chemin = (x, y) => { c.beginPath(); c.moveTo(x, y - h / 2); c.lineTo(x + w / 2, y); c.lineTo(x, y + h / 2); c.lineTo(x - w / 2, y); c.closePath(); };
    for (const [x, y, i, j] of losanges) {   // le verre : une teinte profonde, plus claire vers le haut gauche, avec un reflet
      const col = nuances(VITRAIL.fond[Math.floor(alea(i, j + 700) * VITRAIL.fond.length)])[Math.floor(alea(j, i + 701) * 7)];
      const gr = c.createRadialGradient(x - w * 0.12, y - h * 0.14, 1, x, y, h * 0.5);
      gr.addColorStop(0, eclaircit(col, 0.34)); gr.addColorStop(1, fonce(col, 0.22));
      c.globalAlpha = 0.94; c.fillStyle = gr; chemin(x, y); c.fill();
      c.globalAlpha = 0.16; c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x - w * 0.18, y - h * 0.3); c.lineTo(x - w * 0.02, y - h * 0.38); c.lineTo(x - w * 0.3, y - h * 0.1); c.closePath(); c.fill();
    }
    c.globalAlpha = 1; c.strokeStyle = VITRAIL.plomb; c.lineWidth = 3 * g; c.lineJoin = 'round';
    for (const [x, y] of losanges) { chemin(x, y); c.stroke(); }   // le plomb
    verriereMemo = { cle, toile: t };
    return t;
  }
  function vitrail(ctx, image, rect, opts) {
    const g = GRAIN_OBJETS[opts.grain] || 1, echelle = Math.max(1, ctx.getTransform().a), m = verriere(rect, echelle, g);
    ctx.drawImage(m, rect.x0, rect.y0, m.width / echelle, m.height / echelle);
    const T = traitsEcartes(image, rect, opts, 5.4, 3.5, 8), f = T.f;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const l of T.lacets) {   // le plomb, le verre, le reflet, des soudures
      if (l.pts.length < 2) continue;
      const c = VITRAIL.verres[l.idx % VITRAIL.verres.length];
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)'; ctx.lineWidth = 11 * f; ctx.save(); ctx.translate(0.8 * f, 1.3 * f); traceLigne(ctx, l.pts); ctx.restore();
      ctx.strokeStyle = VITRAIL.plomb; ctx.lineWidth = 9.4 * f; traceLigne(ctx, l.pts);
      ctx.strokeStyle = c; ctx.lineWidth = 6.2 * f; traceLigne(ctx, l.pts);
      ctx.strokeStyle = fonce(c, 0.25); ctx.lineWidth = 2 * f; ctx.globalAlpha = 0.5; traceLigne(ctx, l.pts); ctx.globalAlpha = 1;
      ctx.strokeStyle = eclaircit(c, 0.6); ctx.lineWidth = 1.5 * f; ctx.globalAlpha = 0.8; ctx.save(); ctx.translate(-0.9 * f, -0.9 * f); traceLigne(ctx, l.pts); ctx.restore(); ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(190, 195, 205, 0.55)';   // les soudures du plomb
      for (const [x, y] of jalons(l.pts, 44 * f, 22 * f)) { ctx.beginPath(); ctx.ellipse(x, y, 2.2 * f, 1.5 * f, 0.5, 0, 2 * Math.PI); ctx.fill(); }
    }
    for (const t of T.trous) {   // les rosaces : un cercle de plomb, six pétales de verre, un cœur
      const r = t.r, n = 6, rot = t.id * 0.35;
      ctx.fillStyle = VITRAIL.plomb; ctx.beginPath(); ctx.arc(t.x, t.y, r, 0, 2 * Math.PI); ctx.fill();
      for (let k = 0; k < n; k++) {
        const a0 = rot + k * 2 * Math.PI / n + 0.1, a1 = rot + (k + 1) * 2 * Math.PI / n - 0.1;
        ctx.fillStyle = VITRAIL.verres[(t.id + k) % VITRAIL.verres.length];
        ctx.beginPath(); ctx.arc(t.x, t.y, 0.88 * r, a0, a1); ctx.arc(t.x, t.y, 0.36 * r, a1, a0, true); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = VITRAIL.plomb; ctx.beginPath(); ctx.arc(t.x, t.y, 0.3 * r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = '#f0b429'; ctx.beginPath(); ctx.arc(t.x, t.y, 0.2 * r, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'; ctx.beginPath(); ctx.arc(t.x - 0.06 * r, t.y - 0.07 * r, 0.06 * r, 0, 2 * Math.PI); ctx.fill();
    }
    for (const [x, y] of T.clous) {   // le cabochon : un grain de verre ambré dans une sertissure de plomb
      const r = 7.4 * f;
      ctx.fillStyle = VITRAIL.plomb; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      const gr = ctx.createRadialGradient(x - 0.3 * r, y - 0.35 * r, 0.1 * r, x, y, 0.78 * r);
      gr.addColorStop(0, '#fff1b0'); gr.addColorStop(0.45, '#f0b429'); gr.addColorStop(1, '#a8650f');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 0.78 * r, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
    return T.reduit;
  }
  function plaquePlomb(ctx, x0, y0, x1, y1) {
    ctx.save(); ctx.fillStyle = 'rgba(18, 18, 22, 0.92)'; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 6); else ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.fill(); ctx.strokeStyle = 'rgba(190, 195, 205, 0.4)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  }
  function verreTexte(ctx, texte, x, y, h, c, intensite) {   // des lettres de verre : un dégradé de la teinte, un trait sombre, un reflet
    ctx.save(); ctx.font = `800 ${Math.round(h)}px Georgia, "DejaVu Serif", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.globalAlpha = intensite;
    const gr = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
    gr.addColorStop(0, eclaircit(c, 0.55)); gr.addColorStop(0.5, c); gr.addColorStop(1, fonce(c, 0.3));
    ctx.fillStyle = gr; ctx.fillText(texte, x, y);
    ctx.strokeStyle = fonce(c, 0.55); ctx.lineWidth = Math.max(1, h * 0.03); ctx.strokeText(texte, x, y);
    ctx.restore();
  }
  HABILLAGES.vitrail = {
    etire: 1.4,
    fondTitre(ctx, P) { plaquePlomb(ctx, P.x0 - 6, P.titre.decorHaut - 10, P.x1 + 6, P.titre.decorBas + 10); },
    fondTicker(ctx, P) { plaquePlomb(ctx, P.x0 - 6, P.ticker.cy - 1.2 * P.ticker.h, P.x1 + 6, P.ticker.cy + 1.55 * P.ticker.h); },
    titre(ctx, texte, cx, cy, h) { verreTexte(ctx, texte, cx, cy, h, VITRAIL.verres[2], 1); },
    decor(ctx, x0, x1, y) {   // une rangée de petits losanges de verre sur un filet de plomb
      ctx.save(); ctx.strokeStyle = 'rgba(190, 195, 205, 0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      for (let x = x0 + 8, k = 0; x <= x1 - 8; x += 16, k++) { ctx.fillStyle = VITRAIL.verres[k % VITRAIL.verres.length]; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 4.5, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 4.5, y); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    },
    lettre(ctx, texte, x, y, h, c, courante) {
      verreTexte(ctx, texte, x, y, h, VITRAIL.verres[c % VITRAIL.verres.length], courante ? 1 : 0.6);
      if (courante) { ctx.save(); ctx.fillStyle = VITRAIL.verres[c % VITRAIL.verres.length]; ctx.beginPath(); ctx.moveTo(x, y + h * 0.78); ctx.lineTo(x + h * 0.26, y + h * 0.98); ctx.lineTo(x, y + h * 1.18); ctx.lineTo(x - h * 0.26, y + h * 0.98); ctx.closePath(); ctx.fill(); ctx.restore(); }
    },
  };

  // ------------------------------------------------------------ l'aquarelle

  // De l'aquarelle sur du papier à grain : chaque lacet est un lavis translucide (une fleur d'eau très pâle autour, des tronçons d'intensité
  // un peu différente, un bord plus sombre où le pigment s'accumule) ; les lavis se superposent en multipliant leurs couleurs. Les trous sont
  // des gouttes de pigment foncé au bord plus dense et au reflet clair, le clou une tache. Le titre et les générateurs sont écrits au lavis.
  const AQUA = {
    papier: '#f6efde', pigments: ['#d9453f', '#2f6fc0', '#e4a52a', '#3f9a62', '#8447a8', '#e8742c', '#2a9aa8', '#c8507f'],
    gouttes: ['#3b3590', '#8c2f55', '#1f6652', '#8a5d12', '#5a2a78'],
  };
  let papierAquaMemo = { cle: '', toile: null };
  function papierAquarelle(rect, echelle) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle].join(',');
    if (papierAquaMemo.cle === cle) return papierAquaMemo.toile;
    const L = Math.ceil(rect.l * echelle), H = Math.ceil(rect.h * echelle);
    const t = document.createElement('canvas'); t.width = L; t.height = H;
    const c = t.getContext('2d');
    c.fillStyle = AQUA.papier; c.fillRect(0, 0, L, H);
    const im = c.getImageData(0, 0, L, H), d = im.data;   // le grain du papier : un bruit fin et des fibres plus larges
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const v = (alea(x, y) - 0.5) * 11 + (alea(x >> 2, (y >> 2) + 4000) - 0.5) * 7 + (alea(x >> 4, (y >> 4) + 8000) - 0.5) * 5, k = 4 * (y * L + x);
      d[k] += v; d[k + 1] += v; d[k + 2] += v * 1.1;
    }
    c.putImageData(im, 0, 0);
    c.setTransform(echelle, 0, 0, echelle, -rect.x0 * echelle, -rect.y0 * echelle);
    for (let k = 0; k < 7; k++) {   // de grandes auréoles d'eau, à peine visibles
      const x = rect.x0 + alea(k, 71) * rect.l, y = rect.y0 + alea(k, 72) * rect.h, r = (40 + alea(k, 73) * 90);
      const g = c.createRadialGradient(x, y, r * 0.6, x, y, r); g.addColorStop(0, 'rgba(150, 120, 70, 0)'); g.addColorStop(0.9, 'rgba(150, 120, 70, 0.05)'); g.addColorStop(1, 'rgba(150, 120, 70, 0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fill();
    }
    for (let k = 0; k < 46; k++) {   // des éclaboussures près des bords
      const bord = alea(k, 74) < 0.5, x = rect.x0 + (bord ? (alea(k, 75) < 0.5 ? alea(k, 76) * 0.12 : 1 - alea(k, 76) * 0.12) : alea(k, 77)) * rect.l, y = rect.y0 + alea(k, 78) * rect.h;
      c.globalAlpha = 0.18 + 0.18 * alea(k, 79); c.fillStyle = AQUA.pigments[k % AQUA.pigments.length]; c.beginPath(); c.arc(x, y, 0.8 + alea(k, 80) * 2.4, 0, 2 * Math.PI); c.fill();
    }
    c.globalAlpha = 1;
    papierAquaMemo = { cle, toile: t };
    return t;
  }
  function aquarelle(ctx, image, rect, opts) {
    const echelle = Math.max(1, ctx.getTransform().a), p = papierAquarelle(rect, echelle);
    ctx.drawImage(p, rect.x0, rect.y0, p.width / echelle, p.height / echelle);
    const T = traitsEcartes(image, rect, opts, 4.6, 3, 7.5), f = T.f;
    ctx.save(); ctx.lineJoin = 'round'; ctx.globalCompositeOperation = 'multiply';
    for (const l of T.lacets) {
      if (l.pts.length < 3) continue;
      const c = AQUA.pigments[l.idx % AQUA.pigments.length];
      ctx.lineCap = 'round'; ctx.strokeStyle = c; ctx.globalAlpha = 0.07; ctx.lineWidth = 15 * f; traceLigne(ctx, l.pts, 2);   // la fleur d'eau
      ctx.lineCap = 'round'; ctx.lineWidth = 7.4 * f; ctx.strokeStyle = c; ctx.globalAlpha = 0.33; traceLigne(ctx, l.pts);   // le lavis, d'un seul trait
      // l'intensité varie : de longues retouches plus étroites et plus pâles, de longueurs et de places différentes (pas de raccord visible)
      ctx.lineWidth = 5.6 * f;
      for (let k = 0; k < 5; k++) {
        const n = l.pts.length, debut = Math.floor(alea(k, l.idx + 60) * n * 0.8), long = Math.floor((0.12 + 0.28 * alea(k, l.idx + 61)) * n);
        ctx.strokeStyle = nuances(c)[Math.floor(alea(k, l.idx + 62) * 7)]; ctx.globalAlpha = 0.1 + 0.06 * alea(k, l.idx + 63);
        traceLigne(ctx, l.pts.slice(debut, Math.min(n, debut + long)));
      }
      ctx.strokeStyle = fonce(c, 0.35); ctx.lineWidth = 1.2 * f; ctx.globalAlpha = 0.4; ctx.lineCap = 'round';   // les bords, où le pigment s'accumule
      for (const d of [-3.5 * f, 3.5 * f]) traceLigne(ctx, decalePoly(l.pts, d), 2);
    }
    ctx.globalAlpha = 1;
    for (const t of T.trous) {   // les gouttes : un pigment foncé, un bord plus dense, un reflet clair
      const c = AQUA.gouttes[t.id % AQUA.gouttes.length];
      ctx.globalAlpha = 0.12; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(t.x, t.y, 1.35 * t.r, 0, 2 * Math.PI); ctx.fill();
      const g = ctx.createRadialGradient(t.x, t.y, 0.2 * t.r, t.x, t.y, t.r); g.addColorStop(0, hexAlpha(c, 0.55)); g.addColorStop(0.8, hexAlpha(c, 0.75)); g.addColorStop(1, hexAlpha(fonce(c, 0.35), 0.95));
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 2 * Math.PI); ctx.fill();
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'; ctx.beginPath(); ctx.ellipse(t.x - 0.34 * t.r, t.y - 0.38 * t.r, 0.22 * t.r, 0.14 * t.r, -0.6, 0, 2 * Math.PI); ctx.fill();
      ctx.globalCompositeOperation = 'multiply';
    }
    for (const [x, y] of T.clous) {   // une tache de sépia : des disques qui se recouvrent
      ctx.fillStyle = '#5b3a22';
      for (let k = 0; k < 9; k++) { ctx.globalAlpha = 0.16; ctx.beginPath(); ctx.arc(x + (alea(k, 91) - 0.5) * 7 * f, y + (alea(k, 92) - 0.5) * 7 * f, (2.4 + alea(k, 93) * 3.4) * f, 0, 2 * Math.PI); ctx.fill(); }
    }
    ctx.restore();
    return T.reduit;
  }
  const hexAlpha = (c, a) => { const v = hexa(c); return `rgba(${v[0]}, ${v[1]}, ${v[2]}, ${a})`; };
  function lavisTexte(ctx, texte, x, y, h, c, intensite) {   // des lettres au lavis : deux passages un peu décalés, un trait de pigment
    ctx.save(); ctx.font = `italic 700 ${Math.round(h)}px Georgia, "DejaVu Serif", serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.5 * intensite; ctx.fillStyle = c; ctx.fillText(texte, x, y);
    ctx.globalAlpha = 0.32 * intensite; ctx.fillStyle = nuances(c)[2]; ctx.fillText(texte, x + h * 0.035, y + h * 0.03);
    ctx.globalAlpha = 0.3 * intensite; ctx.strokeStyle = fonce(c, 0.4); ctx.lineWidth = Math.max(0.8, h * 0.018); ctx.strokeText(texte, x, y);
    ctx.restore();
  }
  function coupDePinceau(ctx, x0, x1, y, c, epaisseur, alpha, graine) {
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.lineCap = 'round'; ctx.strokeStyle = c; ctx.globalAlpha = alpha; ctx.lineWidth = epaisseur;
    ctx.beginPath(); for (let x = x0; x <= x1; x += 4) { const yy = y + Math.sin(x / 17 + graine) * 2.2 + (alea(x, graine) - 0.5) * 0.8; x === x0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); ctx.restore();
  }
  HABILLAGES.aquarelle = {
    etire: 1.3,
    titre(ctx, texte, cx, cy, h) { lavisTexte(ctx, texte, cx, cy, h, AQUA.pigments[1], 1); },
    decor(ctx, x0, x1, y) { coupDePinceau(ctx, x0, x1, y, AQUA.pigments[6], 3.4, 0.4, 1); coupDePinceau(ctx, x0 + 14, x1 - 14, y + 2, AQUA.pigments[2], 1.8, 0.5, 4); },
    lettre(ctx, texte, x, y, h, c, courante) {
      lavisTexte(ctx, texte, x, y, h, AQUA.pigments[c % AQUA.pigments.length], courante ? 1.25 : 0.8);
      if (courante) coupDePinceau(ctx, x - h * 1.05, x + h * 1.05, y + h * 0.88, AQUA.pigments[c % AQUA.pigments.length], 3, 0.55, c);
    },
  };

  // ------------------------------------------------------------ l'afficheur à LED

  // Un panneau d'affichage à LED : une grille de petites LED rondes éteintes, sur un fond noir ; les lacets allument les LED qu'ils traversent
  // (une couleur par lacet, un halo) ; les trous sont des LED éteintes cernées d'un anneau blanc, le clou une LED blanche. Même écarteur que le
  // pixel art (les cases allumées restent à plus de √2 case de l'anneau). Le titre et les générateurs sont écrits en points lumineux. La taille
  // des LED suit le menu « grain ».
  const LED = {
    eteinte: '#1b1e24', anneau: '#0e1013',
    couleurs: ['#ff3b30', '#34c759', '#0a84ff', '#ffd60a', '#ff9f0a', '#bf5af2', '#64d2ff', '#ff6fb5'],
  };
  let panneauMemo = { cle: '', toile: null };
  function panneauLED(rect, echelle, u) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle, u].join(',');
    if (panneauMemo.cle === cle) return panneauMemo.toile;
    const t = document.createElement('canvas'); t.width = Math.ceil(rect.l * echelle); t.height = Math.ceil(rect.h * echelle);
    const c = t.getContext('2d');
    c.setTransform(echelle, 0, 0, echelle, -rect.x0 * echelle, -rect.y0 * echelle);
    const g = c.createLinearGradient(rect.x0, rect.y0, rect.x0, rect.y0 + rect.h); g.addColorStop(0, '#0a0b0e'); g.addColorStop(1, '#050607');
    c.fillStyle = g; c.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    for (let j = 0; j < Math.ceil(rect.h / u); j++) for (let i = 0; i < Math.ceil(rect.l / u); i++) {
      const x = rect.x0 + (i + 0.5) * u, y = rect.y0 + (j + 0.5) * u;
      c.fillStyle = LED.anneau; c.beginPath(); c.arc(x, y, 0.46 * u, 0, 2 * Math.PI); c.fill();
      c.fillStyle = LED.eteinte; c.beginPath(); c.arc(x, y, 0.36 * u, 0, 2 * Math.PI); c.fill();
      c.fillStyle = 'rgba(255, 255, 255, 0.06)'; c.beginPath(); c.arc(x - 0.1 * u, y - 0.1 * u, 0.11 * u, 0, 2 * Math.PI); c.fill();
    }
    panneauMemo = { cle, toile: t };
    return t;
  }
  function allumeLED(ctx, x, y, u, c) {   // un halo, un corps, un cœur presque blanc
    ctx.globalAlpha = 0.2; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 0.95 * u, 0, 2 * Math.PI); ctx.fill();
    ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(x, y, 0.38 * u, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = eclaircit(c, 0.7); ctx.beginPath(); ctx.arc(x - 0.04 * u, y - 0.04 * u, 0.17 * u, 0, 2 * Math.PI); ctx.fill();
  }
  function led(ctx, image, rect, opts) {
    const u = 7 * (GRAIN_OBJETS[opts.grain] || 1), echelle = Math.max(1, ctx.getTransform().a), m = panneauLED(rect, echelle, u);
    ctx.drawImage(m, rect.x0, rect.y0, m.width / echelle, m.height / echelle);
    const cols = Math.ceil(rect.l / u), lignes = Math.ceil(rect.h / u);
    const versGrille = (x, y) => [(x - rect.x0) / u, (y - rect.y0) / u];
    const trous = paires(image.trous).map(([x, y]) => versGrille(x, y)), ecarte = ecarteur(trous, 3.8);
    ctx.save();
    image.lacets.forEach((p, n) => {
      const c = LED.couleurs[(image.indices ? image.indices[n] : n) % LED.couleurs.length];
      ctx.fillStyle = c;
      for (const ch of chemins(Array.from(p), versGrille, ecarte, cols, lignes).map(sansCoins)) for (const [i, j] of ch) allumeLED(ctx, rect.x0 + (i + 0.5) * u, rect.y0 + (j + 0.5) * u, u, c);
    });
    trous.forEach(([gx, gy], i) => {   // la LED éteinte et son anneau blanc (plus petit quand deux trous se croisent de près)
      const bord = Math.min(2.3, Math.max(0.3, ecarte.rayons[i] - 1.95)) * u, x = rect.x0 + gx * u, y = rect.y0 + gy * u;
      ctx.globalAlpha = 0.9; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, bord, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = Math.max(1, 0.18 * u); ctx.beginPath(); ctx.arc(x, y, bord, 0, 2 * Math.PI); ctx.stroke(); ctx.globalAlpha = 1;
    });
    for (const [x, y] of paires(image.clou)) { ctx.fillStyle = '#ffffff'; allumeLED(ctx, x, y, u * 1.5, '#ffffff'); }
    ctx.restore();
    return false;
  }
  function ledTexte(ctx, texte, x, y, h, c, alpha) {   // du texte en points lumineux (une police à chasse fixe lue point par point)
    const pas = Math.max(2.4, h / 9), m = masqueDeTexte(texte, h / pas, MONO, 1, 800);
    ctx.save(); ctx.fillStyle = c;
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, j)) {
      const px = x + (i - m.larg / 2) * pas, py = y + (j - m.h / 2) * pas;
      ctx.globalAlpha = 0.2 * alpha; ctx.beginPath(); ctx.arc(px, py, 0.95 * pas, 0, 2 * Math.PI); ctx.fill();
      ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(px, py, 0.4 * pas, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.restore();
  }
  HABILLAGES.led = {
    etire: 1.25,
    titre(ctx, texte, cx, cy, h) { ledTexte(ctx, texte, cx, cy, h, LED.couleurs[3], 1); },
    decor(ctx, x0, x1, y) { for (let x = x0, k = 0; x <= x1; x += 8, k++) { ctx.fillStyle = LED.couleurs[k % LED.couleurs.length]; ctx.globalAlpha = k % 3 === 0 ? 1 : 0.4; ctx.beginPath(); ctx.arc(x, y, 2.1, 0, 2 * Math.PI); ctx.fill(); } ctx.globalAlpha = 1; },
    lettre(ctx, texte, x, y, h, c, courante) {
      ledTexte(ctx, texte, x, y, h, LED.couleurs[c % LED.couleurs.length], courante ? 1 : 0.5);
      if (courante) for (let xx = x - h * 1.1; xx <= x + h * 1.1; xx += 5) { ctx.fillStyle = LED.couleurs[c % LED.couleurs.length]; ctx.beginPath(); ctx.arc(xx, y + h * 0.95, 1.5, 0, 2 * Math.PI); ctx.fill(); }
    },
  };

  // ------------------------------------------------------------ le point de croix

  // Du point de croix sur une toile aida : une toile crème à petits trous réguliers (dessinée une fois par cadrage) ; chaque case que traverse un
  // lacet reçoit un point de croix, deux brins de coton en X (celui du dessous plus sombre, celui du dessus plus clair avec un reflet), une
  // couleur de fil par lacet ; mêmes cases et même écarteur que le pixel art. Les trous sont des œillets de laiton (un anneau, un trou sombre),
  // le clou un bouton de nacre à quatre trous. Le titre, les générateurs et le décor sont brodés en points de croix. La taille du point suit
  // le menu « grain » (8 px par case au grain moyen).
  const FIL = ['#c0392b', '#2e6da4', '#e0a82e', '#3d8b5e', '#7d4a9e', '#e07b39', '#1f9aa8', '#d6558a'];
  let aidaMemo = { cle: '', toile: null };
  function toileAida(rect, echelle, u) {
    const cle = [rect.x0, rect.y0, rect.l, rect.h, echelle, u].join(',');
    if (aidaMemo.cle === cle) return aidaMemo.toile;
    const t = document.createElement('canvas'); t.width = Math.ceil(rect.l * echelle); t.height = Math.ceil(rect.h * echelle);
    const c = t.getContext('2d');
    c.setTransform(echelle, 0, 0, echelle, -rect.x0 * echelle, -rect.y0 * echelle);
    c.fillStyle = '#ece2cb'; c.fillRect(rect.x0, rect.y0, rect.l, rect.h);
    for (let j = 0; j < Math.ceil(rect.h / u); j++) for (let i = 0; i < Math.ceil(rect.l / u); i++) {   // le tissage : chaque case, un bloc de fils
      const x = rect.x0 + i * u, y = rect.y0 + j * u, v = alea(i, j + 5300);
      c.fillStyle = `rgba(${v < 0.5 ? '255, 250, 235' : '120, 95, 50'}, ${0.04 + 0.07 * Math.abs(v - 0.5)})`; c.fillRect(x, y, u, u);
      c.strokeStyle = 'rgba(150, 128, 88, 0.30)'; c.lineWidth = Math.max(0.4, 0.06 * u);
      c.beginPath(); c.moveTo(x, y + 0.5 * u); c.lineTo(x + u, y + 0.5 * u); c.moveTo(x + 0.5 * u, y); c.lineTo(x + 0.5 * u, y + u); c.stroke();
    }
    for (let j = 0; j <= Math.ceil(rect.h / u); j++) for (let i = 0; i <= Math.ceil(rect.l / u); i++) {   // les trous de la toile, aux coins des cases
      const x = rect.x0 + i * u, y = rect.y0 + j * u;
      c.fillStyle = '#6b5d44'; c.beginPath(); c.arc(x, y, 0.1 * u, 0, 2 * Math.PI); c.fill();
      c.fillStyle = 'rgba(255, 250, 235, 0.5)'; c.beginPath(); c.arc(x + 0.045 * u, y + 0.05 * u, 0.04 * u, 0, 2 * Math.PI); c.fill();
    }
    aidaMemo = { cle, toile: t };
    return t;
  }
  function croix(ctx, x, y, s, c) {   // un point de croix de côté s : le brin « / » dessous, le brin « \ » dessus
    const h = 0.42 * s, w = Math.max(1, 0.3 * s);
    ctx.lineCap = 'round';
    const brin = (a, b, couleur, largeur, dx = 0, dy = 0) => { ctx.strokeStyle = couleur; ctx.lineWidth = largeur; ctx.beginPath(); ctx.moveTo(x + a[0] + dx, y + a[1] + dy); ctx.lineTo(x + b[0] + dx, y + b[1] + dy); ctx.stroke(); };
    brin([-h, h], [h, -h], 'rgba(40, 25, 10, 0.28)', w * 1.05, 0.05 * s, 0.07 * s);   // l'ombre sur la toile
    brin([-h, h], [h, -h], fonce(c, 0.28), w);
    brin([-h, h], [h, -h], eclaircit(c, 0.12), w * 0.3, -0.05 * w, -0.05 * w);
    brin([-h, -h], [h, h], 'rgba(30, 18, 5, 0.35)', w * 1.05, 0.04 * s, 0.06 * s);   // l'ombre du brin du dessus sur celui du dessous
    brin([-h, -h], [h, h], c, w);
    brin([-h, -h], [h, h], eclaircit(c, 0.5), w * 0.28, -0.06 * w, -0.1 * w);
  }
  function pointCroix(ctx, image, rect, opts) {
    // la case rapetisse, pour tout le film, quand deux trous se croisent de près : l'écarteur laisse alors au moins 0,391 q / u cases autour d'un
    // trou (q : la plus petite distance entre deux trous, en px) ; il en faut 1,66 : l'œillet (0,15), le point (0,8), et la demi-diagonale d'une
    // case (0,71 : le centre d'une case peut être plus près du trou que le point que l'écarteur a repoussé)
    const q = opts.images ? plusPetiteDistance(opts.images, 1) : Infinity, u0 = 8 * (GRAIN_OBJETS[opts.grain] || 1), u = Math.min(u0, Math.max(3, 0.23 * q));
    const echelle = Math.max(1, ctx.getTransform().a), m = toileAida(rect, echelle, u);
    ctx.drawImage(m, rect.x0, rect.y0, m.width / echelle, m.height / echelle);
    const cols = Math.ceil(rect.l / u), lignes = Math.ceil(rect.h / u);
    const versGrille = (x, y) => [(x - rect.x0) / u, (y - rect.y0) / u];
    const trous = paires(image.trous).map(([x, y]) => versGrille(x, y)), ecarte = ecarteur(trous, 3.8);
    ctx.save();
    image.lacets.forEach((p, n) => {
      const c = FIL[(image.indices ? image.indices[n] : n) % FIL.length];
      for (const ch of chemins(Array.from(p), versGrille, ecarte, cols, lignes).map(sansCoins)) for (const [i, j] of ch) croix(ctx, rect.x0 + (i + 0.5) * u, rect.y0 + (j + 0.5) * u, u, c);
    });
    trous.forEach(([gx, gy], i) => {   // les œillets : un anneau de laiton et un trou sombre (plus petits quand deux trous se croisent de près)
      const bord = Math.min(2.3, Math.max(0.15, ecarte.rayons[i] - 3.3)) * u, x = rect.x0 + gx * u, y = rect.y0 + gy * u;
      ctx.fillStyle = 'rgba(40, 25, 10, 0.3)'; ctx.beginPath(); ctx.arc(x + 0.08 * bord, y + 0.12 * bord, bord, 0, 2 * Math.PI); ctx.fill();
      const g = ctx.createRadialGradient(x - 0.35 * bord, y - 0.4 * bord, 0.1 * bord, x, y, bord);
      g.addColorStop(0, '#fff0b8'); g.addColorStop(0.5, '#c9a43a'); g.addColorStop(1, '#7d5f17');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, bord, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = '#17110a'; ctx.beginPath(); ctx.arc(x, y, 0.56 * bord, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 240, 190, 0.7)'; ctx.lineWidth = Math.max(0.6, 0.07 * bord); ctx.beginPath(); ctx.arc(x, y, 0.56 * bord, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    });
    for (const [x, y] of paires(image.clou)) {   // le bouton de nacre à quatre trous
      const r = 1.1 * u;
      ctx.fillStyle = 'rgba(40, 25, 10, 0.3)'; ctx.beginPath(); ctx.arc(x + 0.12 * r, y + 0.16 * r, r, 0, 2 * Math.PI); ctx.fill();
      const g = ctx.createRadialGradient(x - 0.3 * r, y - 0.35 * r, 0.1 * r, x, y, r); g.addColorStop(0, '#fffaf0'); g.addColorStop(0.6, '#e8dfcc'); g.addColorStop(1, '#b3a78d');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#a89c80'; ctx.lineWidth = Math.max(0.6, 0.05 * r); ctx.beginPath(); ctx.arc(x, y, 0.74 * r, 0, 2 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#6e6249'; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.arc(x + a * 0.26 * r, y + b * 0.26 * r, 0.12 * r, 0, 2 * Math.PI); ctx.fill(); }
    }
    ctx.restore();
    return u < u0 - 1e-9;
  }
  function croixTexte(ctx, texte, x, y, h, c, alpha) {   // du texte brodé : une police à chasse fixe, un point de croix par pixel plein
    const pas = Math.max(3.4, h / 9), m = masqueDeTexte(texte, h / pas, MONO, 1, 800);
    ctx.save(); ctx.globalAlpha = alpha;
    for (let j = 0; j < m.h; j++) for (let i = 0; i < m.larg; i++) if (m.plein(i, j)) croix(ctx, x + (i - m.larg / 2) * pas, y + (j - m.h / 2) * pas, pas, c);
    ctx.restore();
  }
  HABILLAGES.pointcroix = {
    etire: 1.25,
    titre(ctx, texte, cx, cy, h) { croixTexte(ctx, texte, cx, cy, h, FIL[0], 1); },
    decor(ctx, x0, x1, y) {   // une frise : un zigzag de points de croix, deux couleurs qui alternent
      const s = 5.2;
      for (let x = x0, k = 0; x <= x1; x += s, k++) croix(ctx, x, y + (Math.abs((k % 8) - 4) - 2) * s * 0.9, s, FIL[k % 2 ? 1 : 2]);
    },
    lettre(ctx, texte, x, y, h, c, courante) {
      croixTexte(ctx, texte, x, y, h, FIL[c % FIL.length], courante ? 1 : 0.55);
      if (courante) for (let xx = x - h * 1.1, k = 0; xx <= x + h * 1.1; xx += 4.6, k++) croix(ctx, xx, y + h * 0.95, 4.6, FIL[c % FIL.length]);
    },
  };

  // ------------------------------------------------------------ l'entrée

  // Le style peut-il dessiner cette image de ce mot ? Rend null si oui, sinon la raison.
  function empechement(style, image, mot) {
    const lim = LIMITES[style];
    if (!lim) return null;
    const brins = mot.reduce((m, k) => Math.max(m, Math.abs(k)), 1) + 1;
    if (brins > lim.brins || mot.length > lim.lettres) return `${{ ascii: 'ASCII art', pixels: 'pixel art', mosaique: 'mosaïque', pointillisme: 'pointillisme', feutre: 'feutre', laine: 'laine', bulles: 'chambre à bulles', allumettes: 'allumettes', perles: 'perles', chainettes: 'chaînettes', neon: 'néon', oscilloscope: 'oscilloscope', circuit: 'circuit imprimé', vannerie: 'vannerie', vitrail: 'vitrail', aquarelle: 'aquarelle', led: 'afficheur à LED', pointcroix: 'point de croix' }[style]} : au plus ${lim.brins} brins et ${lim.lettres} lettres`;
    return image.lacets ? null : 'pas de lacets dans cette image';
  }

  // Dessine l'image ; rend une remarque à afficher ('' sinon).
  function dessine(ctx, image, style, vue, opts) {
    const rect = opts.rect || rectangleVu(vue);   // opts.rect : le cadre imposé par un export (le format vertical)
    let message = '';
    if (style === 'ascii') { ascii(ctx, image, rect, opts); if (derniereGrille.affine) return `grille affinée à ${derniereGrille.cols} colonnes : deux trous se croisent de près dans ce film`; }
    else if (style === 'pixels') pixels(ctx, image, rect, opts);
    else if (style === 'mosaique') { if (mosaique(ctx, image, rect, opts)) return 'tesselles plus petites : deux trous se croisent de près dans ce film'; }
    else if (style === 'pointillisme') { if (pointillisme(ctx, image, rect, opts)) message = 'touches plus petites : deux trous se croisent de près dans ce film'; }
    else if (style === 'feutre') { if (feutre(ctx, image, rect, opts)) message = 'traits plus fins : deux trous se croisent de près dans ce film'; }
    else if (style === 'laine') { if (laine(ctx, image, rect, opts)) message = 'fils plus fins : deux trous se croisent de près dans ce film'; }
    else if (style === 'bulles') { if (bulles(ctx, image, rect, opts)) message = 'traces plus fines : deux trous se croisent de près dans ce film'; }
    else if (style === 'allumettes') { if (allumettes(ctx, image, rect, opts)) message = 'allumettes plus petites : deux trous se croisent de près dans ce film'; }
    else if (style === 'perles') { if (perles(ctx, image, rect, opts)) message = 'perles plus petites : deux trous se croisent de près dans ce film'; }
    else if (style === 'chainettes') { if (chainettes(ctx, image, rect, opts)) message = 'maillons plus petits : deux trous se croisent de près dans ce film'; }
    else if (style === 'neon') { if (neon(ctx, image, rect, opts)) message = 'tubes plus fins : deux trous se croisent de près dans ce film'; }
    else if (style === 'oscilloscope') { if (oscilloscope(ctx, image, rect, opts)) message = 'traces plus fines : deux trous se croisent de près dans ce film'; }
    else if (style === 'circuit') { if (circuit(ctx, image, rect, opts)) message = 'pistes plus fines : deux trous se croisent de près dans ce film'; }
    else if (style === 'vannerie') { if (vannerie(ctx, image, rect, opts)) message = 'tresses plus fines : deux trous se croisent de près dans ce film'; }
    else if (style === 'vitrail') { if (vitrail(ctx, image, rect, opts)) message = 'bandes plus fines : deux trous se croisent de près dans ce film'; }
    else if (style === 'aquarelle') { if (aquarelle(ctx, image, rect, opts)) message = 'lavis plus fins : deux trous se croisent de près dans ce film'; }
    else if (style === 'led') led(ctx, image, rect, opts);
    else if (style === 'pointcroix') { if (pointCroix(ctx, image, rect, opts)) message = 'points plus petits : deux trous se croisent de près dans ce film'; }
    if (opts.bandeaux && HABILLAGES[style]) bandeauxGeneriques(ctx, rect, opts, style);   // le titre et les générateurs, en format vertical
    return message;
  }

  // Le film en GIF animé (pixel art) : chaque image du film redessinée en pixels, agrandie sans lissage d'un facteur entier (environ 600 px de
  // côté), [ips] images par seconde ; [avance(k, total)] est appelé de temps en temps (rend une promesse : le navigateur respire). Rend un Blob.
  // Le cadre vertical des réseaux sociaux (etude_film_denoue.md, § 10) : l'étendue des lacets, des trous et du clou sur TOUTES les images
  // (le cadre ne bouge pas), une marge de 6 %, puis élargie au rapport 9:16 autour de son centre.
  function rectangleVertical(images) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const parcourt = (p) => { for (let k = 0; k + 1 < p.length; k += 2) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); y0 = Math.min(y0, p[k + 1]); y1 = Math.max(y1, p[k + 1]); } };
    for (const im of images) { (im.lacets || []).forEach(parcourt); parcourt(im.trous || []); parcourt(im.clou || []); }
    const m = 0.06 * Math.max(x1 - x0, y1 - y0);
    let l = x1 - x0 + 2 * m, h = y1 - y0 + 2 * m;
    if (h < l * 16 / 9) h = l * 16 / 9; else l = h * 9 / 16;
    return { x0: (x0 + x1) / 2 - l / 2, y0: (y0 + y1) / 2 - h / 2, l, h, contenu: { y0: y0 - m, y1: y1 + m } };
  }

  async function gifPixels(images, vue, opts, ips, avance) {
    const rect = opts.vertical ? rectangleVertical(images) : rectangleVu(vue);
    const encodeur = new Gif();
    let facteur = 1;
    for (let k = 0; k < images.length; k++) {
      const g = grillePixels(images[k], rect, { ...opts, ticker: opts.positions ? { lettres: opts.lettresJouees || [], couleurs: opts.couleursJouees || [], position: opts.positions[k] } : null });
      if (k === 0) { facteur = Math.max(1, Math.round((opts.vertical ? 540 : 600) / g.cols)); encodeur.debut(g.cols, g.lignes, facteur, ips); }
      encodeur.image(g.pix);
      if (k % 8 === 7) await avance(k + 1, images.length);
    }
    return encodeur.fin();
  }

  // Le film en GIF animé (ASCII art) : chaque image dessinée en caractères sur une toile hors écran d'environ 600 px de large, puis ramenée à
  // une palette fixe (le fond et huit nuances de chaque couleur du style, du fond à la couleur pleine : le lissage du texte ne crée que ces
  // nuances), sans perte au-delà ; même grille que dans le banc (affinée pour tout le film si deux trous se croisent de près).
  async function gifAscii(images, vue, opts, ips, avance) {
    const rect = opts.vertical ? rectangleVertical(images) : rectangleVu(vue);
    const L = 600, H = Math.round(L * rect.h / rect.l), e = L / rect.l;
    const toile = document.createElement('canvas');
    toile.width = L; toile.height = H;
    const ctx = toile.getContext('2d', { willReadFrequently: true });
    const palette = [hexa(ASCII.fond)];
    for (const c of [ASCII.grain, ASCII.trou, ASCII.clou, ...ASCII.lacets]) {
      const f = hexa(ASCII.fond), v = hexa(c);
      for (let t = 1; t <= 8; t++) palette.push(f.map((a, i) => Math.round(a + (v[i] - a) * t / 8)));
    }
    const memo = new Map();
    const proche = (r, g, b) => {
      const cle = (r << 16) | (g << 8) | b;
      let k = memo.get(cle);
      if (k === undefined) {
        let m = Infinity;
        palette.forEach((p, i) => { const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < m) { m = d; k = i; } });
        memo.set(cle, k);
      }
      return palette[k];
    };
    const encodeur = new Gif();
    encodeur.debut(L, H, 1, ips);
    for (let k = 0; k < images.length; k++) {
      ctx.setTransform(e, 0, 0, e, -rect.x0 * e, -rect.y0 * e);
      ascii(ctx, images[k], rect, { ...opts, images, rect, ticker: opts.positions ? { lettres: opts.lettresJouees || [], couleurs: opts.couleursJouees || [], position: opts.positions[k] } : null });
      const d = ctx.getImageData(0, 0, L, H).data;
      for (let i = 0; i < d.length; i += 4) { const p = proche(d[i], d[i + 1], d[i + 2]); d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; }
      encodeur.image(d);
      if (k % 4 === 3) await avance(k + 1, images.length);
    }
    return encodeur.fin();
  }

  // Le film en MP4 (AV1), comme l'export de la page publique (web/exports.js, emballage web/mp4.js) : chaque image dessinée dans le style sur
  // une toile de [cote] × [cote], encodée par le VideoEncoder du navigateur ; cadence constante, 0,5 s sur la première image et 1,5 s sur la
  // dernière (images répétées : les lecteurs coupent un dernier échantillon long), une image clé toutes les 50. Rend un Blob.
  // opts : { vertical (1080 × 1920, recadré ; sinon un carré de [cote]), codec ('h264' par défaut, ou 'av1'), programme (les images sont
  // déjà dans l'ordre du sens de lecture, pauses comprises : pas de pause ajoutée), commentaire }.
  async function mp4(images, style, vue, opts, ips, avance, cote = 1000) {
    if (typeof VideoEncoder === 'undefined' || typeof construitMP4 === 'undefined') throw new Error('ce navigateur ne sait pas encoder de vidéo (WebCodecs)');
    const W = opts.vertical ? 1080 : cote, H = opts.vertical ? 1920 : cote, surface = W * H;
    const h264 = opts.codec !== 'av1';
    let niveau = 16, config = null;
    if (h264) {   // profil High, sinon Main, sinon Baseline ; niveau 4.0 jusqu'à 8 192 macroblocs, 5.0 au-delà
      const mb = Math.ceil(W / 16) * Math.ceil(H / 16), nv = mb <= 8192 ? '28' : '32';
      for (const profil of ['6400', '4D40', '42E0']) {
        const c = { codec: `avc1.${profil}${nv}`, width: W, height: H, avc: { format: 'avc' }, bitrate: Math.min(16e6, Math.max(2e6, Math.round(6e6 * surface / 640000))), framerate: ips, latencyMode: 'realtime' };
        if ((await VideoEncoder.isConfigSupported(c)).supported) { config = c; break; }
      }
      if (!config) throw new Error('ce navigateur ne sait pas fabriquer de H.264 (sous Fedora : le paquet mozilla-openh264) ; choisis l\'AV1');
    } else {
      for (const [max, n] of [[147456, 0], [278784, 1], [665856, 4], [1065024, 5], [2359296, 8], [8912896, 12]]) if (surface <= max) { niveau = n; break; }
      config = { codec: `av01.0.${String(niveau).padStart(2, '0')}M.08`, width: W, height: H, bitrate: Math.round(3e6 * surface / 640000), framerate: ips, latencyMode: 'realtime' };
      if (!(await VideoEncoder.isConfigSupported(config)).supported) throw new Error('ce navigateur ne sait pas fabriquer de l\'AV1 à cette taille');
    }
    const duree = Math.round(1000 / ips), n = images.length;
    const programme = [];
    images.forEach((_, i) => { const fois = opts.programme ? 1 : i === 0 ? Math.round(500 / duree) : i === n - 1 ? Math.round(1500 / duree) : 1; for (let r = 0; r < Math.max(1, fois); r++) programme.push(i); });
    const rect = opts.vertical ? rectangleVertical(images) : rectangleVu(vue);
    const toile = document.createElement('canvas'); toile.width = W; toile.height = H;
    const ctx = toile.getContext('2d');
    const morceaux = [];
    let erreur = null;
    let description = null;
    const encodeur = new VideoEncoder({ output: (m, meta) => {
      const o = new Uint8Array(m.byteLength); m.copyTo(o); morceaux.push({ octets: o, cle: m.type === 'key', ts: m.timestamp });
      if (!description && meta && meta.decoderConfig && meta.decoderConfig.description) description = new Uint8Array(meta.decoderConfig.description.slice ? meta.decoderConfig.description.slice(0) : meta.decoderConfig.description);
    }, error: (e) => { erreur = e; } });
    try {
      encodeur.configure(config);
      let temps = 0;
      for (let k = 0; k < programme.length; k++) {
        if (erreur) throw erreur;
        if (k === 0 || images[programme[k]] !== images[programme[k - 1]]) {   // une image répétée n'est pas redessinée
          const e = W / rect.l;
          ctx.setTransform(e, 0, 0, e, -rect.x0 * e, -rect.y0 * e);
          const ticker = opts.positions ? { lettres: opts.lettresJouees || [], couleurs: opts.couleursJouees || [], position: opts.positions[programme[k]] } : null;   // les générateurs qui défilent
          const precedentes = style === 'oscilloscope' ? precedentesDe(images, programme[k]) : null;   // la persistance du phosphore
          dessine(ctx, images[programme[k]], style, vue, { ...opts, images, rect, ticker, precedentes });
        }
        const cadre = new VideoFrame(toile, { timestamp: temps, duration: duree * 1000 });
        encodeur.encode(cadre, { keyFrame: k % 50 === 0 });
        cadre.close();
        temps += duree * 1000;
        if (k % 4 === 3) await avance(k + 1, programme.length);
        while (encodeur.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 0));
      }
      await encodeur.flush();
      if (erreur) throw erreur;
    } finally { try { encodeur.close(); } catch (e) { /* déjà fermé */ } }
    morceaux.sort((a, b) => a.ts - b.ts);
    const octets = construitMP4({ largeur: W, hauteur: H, niveau, codec: h264 ? 'h264' : 'av1', avcC: description,
      echantillons: morceaux.map((x) => ({ octets: x.octets, cle: x.cle, duree })), mentions: { commentaire: opts.commentaire || '' } });
    return new Blob([octets], { type: 'video/mp4' });
  }

  return { gifPixels, gifAscii, mp4, rectangleVertical, identifieLesTrous, precedentesDe, _interne: { points, chemins, ecarteur, sansCoins, grillePixels, traitsEcartes }, dessine, empechement, texte: () => derniereGrille ? texteAscii(derniereGrille) : '', PALETTES: { ASCII, PIXELS } };
})();
