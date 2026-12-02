'use strict';
// Deux styles artistiques du banc d'essai (2026-12-02, demande de l'utilisateur : des essais « à vocation plus artistique que
// mathématique ») :
// - l'ASCII art : les lacets posés sur une grille de caractères (ASCII strict, ou traits Unicode aux coins arrondis) ;
// - le pixel art : les lacets en gros pixels, avec leur ombre.
// Les chevauchements sont permis ; une seule règle : un lacet ne passe jamais sur un trou.
// (Un troisième essai, les voies ferrées dessinées avec ballast, traverses et gares, a été écarté le jour même ; le calcul des voies, gardé
// pour une représentation mathématique à venir, est dans voie_ferree.js.)

const Styles = (() => {
  // ------------------------------------------------------------ commun

  const LIMITES = { ascii: { brins: 5, lettres: 8 }, pixels: { brins: 5, lettres: 10 } };   // ASCII : 4 brins et 6 lettres jusqu'au 2026-12-02 (5 brins passent bien)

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
  function chemins(p, versGrille, ecarte, cols, lignes) {
    const image = (x, y) => { const g = versGrille(x, y); return ecarte(g[0], g[1]); };
    const pts = [];
    const coupe = (x0, y0, a, x1, y1, b, prof) => {
      if (prof > 14 || Math.hypot(b[0] - a[0], b[1] - a[1]) <= 0.4) { pts.push(b); return; }
      const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, m = image(xm, ym);
      coupe(x0, y0, a, xm, ym, m, prof + 1);
      coupe(xm, ym, m, x1, y1, b, prof + 1);
    };
    if (p.length < 2) return [];
    let a = image(p[0], p[1]);
    pts.push(a);
    for (let j = 2; j + 1 < p.length; j += 2) {
      const b = image(p[j], p[j + 1]);
      coupe(p[j - 2], p[j - 1], a, p[j], p[j + 1], b, 0);
      a = b;
    }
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
  const COLONNES = { fin: 110, moyen: 84, gros: 60 };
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
  const TAILLES = { fin: 4, moyen: 6, gros: 9 };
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

  // ------------------------------------------------------------ l'entrée

  // Le style peut-il dessiner cette image de ce mot ? Rend null si oui, sinon la raison.
  function empechement(style, image, mot) {
    const lim = LIMITES[style];
    if (!lim) return null;
    const brins = mot.reduce((m, k) => Math.max(m, Math.abs(k)), 1) + 1;
    if (brins > lim.brins || mot.length > lim.lettres) return `${style === 'ascii' ? 'ASCII art' : 'pixel art'} : au plus ${lim.brins} brins et ${lim.lettres} lettres`;
    return image.lacets ? null : 'pas de lacets dans cette image';
  }

  // Dessine l'image ; rend une remarque à afficher ('' sinon).
  function dessine(ctx, image, style, vue, opts) {
    const rect = rectangleVu(vue);
    if (style === 'ascii') { ascii(ctx, image, rect, opts); if (derniereGrille.affine) return `grille affinée à ${derniereGrille.cols} colonnes : deux trous se croisent de près dans ce film`; }
    else if (style === 'pixels') pixels(ctx, image, rect, opts);
    return '';
  }

  // Le film en GIF animé (pixel art) : chaque image du film redessinée en pixels, agrandie sans lissage d'un facteur entier (environ 600 px de
  // côté), [ips] images par seconde ; [avance(k, total)] est appelé de temps en temps (rend une promesse : le navigateur respire). Rend un Blob.
  async function gifPixels(images, vue, opts, ips, avance) {
    const rect = rectangleVu(vue);
    const encodeur = new Gif();
    let facteur = 1;
    for (let k = 0; k < images.length; k++) {
      const g = grillePixels(images[k], rect, opts);
      if (k === 0) { facteur = Math.max(1, Math.round(600 / g.cols)); encodeur.debut(g.cols, g.lignes, facteur, ips); }
      encodeur.image(g.pix);
      if (k % 8 === 7) await avance(k + 1, images.length);
    }
    return encodeur.fin();
  }

  // Le film en GIF animé (ASCII art) : chaque image dessinée en caractères sur une toile hors écran d'environ 600 px de large, puis ramenée à
  // une palette fixe (le fond et huit nuances de chaque couleur du style, du fond à la couleur pleine : le lissage du texte ne crée que ces
  // nuances), sans perte au-delà ; même grille que dans le banc (affinée pour tout le film si deux trous se croisent de près).
  async function gifAscii(images, vue, opts, ips, avance) {
    const rect = rectangleVu(vue);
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
      ascii(ctx, images[k], rect, { ...opts, images });
      const d = ctx.getImageData(0, 0, L, H).data;
      for (let i = 0; i < d.length; i += 4) { const p = proche(d[i], d[i + 1], d[i + 2]); d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; }
      encodeur.image(d);
      if (k % 4 === 3) await avance(k + 1, images.length);
    }
    return encodeur.fin();
  }

  return { gifPixels, gifAscii, _interne: { chemins, ecarteur, sansCoins, grillePixels }, dessine, empechement, texte: () => derniereGrille ? texteAscii(derniereGrille) : '', PALETTES: { ASCII, PIXELS } };
})();
