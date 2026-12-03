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

  const LIMITES = { ascii: { brins: 5, lettres: 8 }, pixels: { brins: 5, lettres: 10 }, mosaique: { brins: 5, lettres: 10 }, pointillisme: { brins: 5, lettres: 10 }, feutre: { brins: 5, lettres: 10 }, laine: { brins: 5, lettres: 10 } };   // ASCII : 4 brins et 6 lettres jusqu'au 2026-12-02 (5 brins passent bien)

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
    return { cols, lignes, cw, ch, taille, cases, affine };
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
    return { pix, cols, lignes, cote };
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
      const r = Math.max(0.2, Math.min(1.25, ecarte.rayons[i] - 0.75));
      ctx.fillStyle = MOSAIQUE.mortier; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * Math.PI); ctx.fill();
      if (r > 0.8) for (let k = 0; k < 7; k++) {
        const a = k * 2 * Math.PI / 7 + i;
        tesselle(ctx, x + 0.68 * r * Math.cos(a), y + 0.68 * r * Math.sin(a), a, 0.36 * r, MOSAIQUE.petales, k, i + 300);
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
      const hl = Math.max(8, Math.min(22, (haut - marge - 16) / 2.1) + 2);
      const bloc = 16 + 1.9 * hl;
      // l'ensemble remonté de 2 tesselles, et les frises desserrées d'une tesselle autour du texte (demande de l'utilisateur : le méandre se
      // dégage) ; la frise du haut garde au moins une tesselle de marge
      const yc = Math.max(marge, (haut - bloc) / 2) + 8 + 0.95 * hl - 2;
      const largeurFrise = Math.floor(cols * 0.86 / 7) * 7 + 1, xf = Math.round((cols - largeurFrise) / 2);
      frise(ctx, xf, Math.max(1, Math.round(yc - hl * 0.95 - 9)), largeurFrise, 900);
      texteEnTesselles(ctx, titre, cols / 2, yc, hl, [MOSAIQUE.lacets[0], MOSAIQUE.lacets[5]], 700);
      frise(ctx, xf, Math.round(yc + hl * 0.95 + 2), largeurFrise, 950);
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
      const r0 = rayons[i];
      for (let k = 0; k < 26; k++) {
        const a = alea(k, i + 50) * 2 * Math.PI, d = r0 + 0.4 + alea(i + 60, k) * 2.6;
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
      const r0 = rayons[i], tr = Math.min(0.8, r0 / 2);
      const n = Math.max(3, Math.round(3 * r0 * r0));
      for (let k = 0; k < n; k++) {
        const a = alea(k, i + 10) * 2 * Math.PI, d = Math.sqrt(alea(i + 20, k)) * (r0 - tr);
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
      const x = rect.x0 + gx * u, y = rect.y0 + gy * u;
      const r = Math.max(1.2 * f, Math.min(3.5 * f, ecarte.rayons[i] * u - 0.62 * LARGEUR - TREMBLE - 1));
      ctx.globalAlpha = 0.85; ctx.fillStyle = FEUTRE.encre;
      ctx.beginPath(); ctx.arc(x, y, 0.7 * r, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = FEUTRE.encre; ctx.lineWidth = Math.min(1.6 * f, 0.6 * r); ctx.globalAlpha = 0.9;
      const a0 = alea(i, 3) * 6.28;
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
      const x = rect.x0 + gx * u, y = rect.y0 + gy * u;
      const r = Math.max(1.8 * f, Math.min(4.5 * f, ecarte.rayons[i] * u - W / 2 - POIL - 1));
      ctx.fillStyle = 'rgba(45, 22, 6, 0.25)'; ctx.beginPath(); ctx.ellipse(x + 0.5 * r, y + 0.7 * r, r * 0.95, r * 0.8, 0, 0, 2 * Math.PI); ctx.fill();
      const c = LAINE.tetes[i % LAINE.tetes.length];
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

  // ------------------------------------------------------------ l'entrée

  // Le style peut-il dessiner cette image de ce mot ? Rend null si oui, sinon la raison.
  function empechement(style, image, mot) {
    const lim = LIMITES[style];
    if (!lim) return null;
    const brins = mot.reduce((m, k) => Math.max(m, Math.abs(k)), 1) + 1;
    if (brins > lim.brins || mot.length > lim.lettres) return `${{ ascii: 'ASCII art', pixels: 'pixel art', mosaique: 'mosaïque', pointillisme: 'pointillisme', feutre: 'feutre', laine: 'laine' }[style]} : au plus ${lim.brins} brins et ${lim.lettres} lettres`;
    return image.lacets ? null : 'pas de lacets dans cette image';
  }

  // Dessine l'image ; rend une remarque à afficher ('' sinon).
  function dessine(ctx, image, style, vue, opts) {
    const rect = opts.rect || rectangleVu(vue);   // opts.rect : le cadre imposé par un export (le format vertical)
    if (style === 'ascii') { ascii(ctx, image, rect, opts); if (derniereGrille.affine) return `grille affinée à ${derniereGrille.cols} colonnes : deux trous se croisent de près dans ce film`; }
    else if (style === 'pixels') pixels(ctx, image, rect, opts);
    else if (style === 'mosaique') { if (mosaique(ctx, image, rect, opts)) return 'tesselles plus petites : deux trous se croisent de près dans ce film'; }
    else if (style === 'pointillisme') { if (pointillisme(ctx, image, rect, opts)) return 'touches plus petites : deux trous se croisent de près dans ce film'; }
    else if (style === 'feutre') { if (feutre(ctx, image, rect, opts)) return 'traits plus fins : deux trous se croisent de près dans ce film'; }
    else if (style === 'laine') { if (laine(ctx, image, rect, opts)) return 'fils plus fins : deux trous se croisent de près dans ce film'; }
    return '';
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
      const g = grillePixels(images[k], rect, opts);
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
      ascii(ctx, images[k], rect, { ...opts, images, rect });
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
          dessine(ctx, images[programme[k]], style, vue, { ...opts, images, rect, ticker });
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

  return { gifPixels, gifAscii, mp4, rectangleVertical, _interne: { points, chemins, ecarteur, sansCoins, grillePixels }, dessine, empechement, texte: () => derniereGrille ? texteAscii(derniereGrille) : '', PALETTES: { ASCII, PIXELS } };
})();
