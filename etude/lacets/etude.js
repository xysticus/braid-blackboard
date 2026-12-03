'use strict';
// Le banc d'essai du film des lacets (mode « conforme » de la page publique) : le même calcul (web/travail.js, qui charge
// web/ardoise_lib.js), un seul film, un canvas de 1600 × 1600 (les images sont calculées dans 800 × 800 : échelle 2), un lecteur
// pas à pas, les lignes de construction et les tangentes des arcs aux points où ils les rencontrent.
// Rien ici n'est déployé : la page publique est dans web/.

const EXEMPLES = [
  { nom: 'σ₁', mot: [1], legende: 'le demi-tour le plus simple' },
  { nom: 'σ₁σ₃', mot: [1, 3], legende: 'deux générateurs qui commutent : σ₁σ₃ = σ₃σ₁' },
  { nom: 'Δ₅', mot: [1, 2, 3, 4, 1, 2, 3, 1, 2, 1], legende: 'demi-tour positif à 5 brins' },
  { nom: 'Δ₅⁻¹', mot: [-1, -2, -1, -3, -2, -1, -4, -3, -2, -1], legende: 'demi-tour négatif à 5 brins' },
  { nom: '(σ₁σ₂)³', mot: [1, 2, 1, 2, 1, 2], legende: 'tour complet à 3 brins : conjugaison par x₁x₂x₃' },
  { nom: 'σ₁σ₂σ₁σ₂⁻¹σ₁⁻¹σ₂⁻¹', mot: [1, 2, 1, -2, -1, -2], legende: 'un mot qui vaut la tresse nulle' },
  { nom: 'σ₁σ₂⁻¹', mot: [1, -2], legende: 'courte, mais pseudo-Anosov' },
  { nom: '(σ₁σ₂⁻¹)³', mot: [1, -2, 1, -2, 1, -2], legende: '6 lettres, 51 dans F₃ ; sa fermeture : les anneaux de Borroméo' },
  { nom: 'σ₂σ₃σ₁σ₄σ₃σ₂', mot: [2, 3, 1, 4, 3, 2], legende: 'tresse simple à 5 brins : la permutation (1 3)(2 5)' },
  { nom: 'σ₃σ₂σ₁σ₄σ₃σ₂', mot: [3, 2, 1, 4, 3, 2], legende: 'tresse simple à 5 brins : le 5-cycle (1 3 5 2 4)' },
  { nom: 'σ₄σ₃σ₁⁻²σ₂σ₄⁻¹σ₁', mot: [4, 3, -1, -1, 2, -4, 1], legende: 'une tresse à enroulements décroissants' },
  { nom: 'σ₁σ₂⁻¹σ₁σ₂⁻¹σ₁σ₂⁻¹σ₃σ₁⁻¹σ₂', mot: [1, -2, 1, -2, 1, -2, 3, -1, 2], legende: 'une tresse à nombreux enroulements' },
];

const MAX_BRINS = 6;      // les limites du film conforme (web/ardoise.js)
const MAX_LETTRES = 14;
const lisse = (u) => u * u * (3 - 2 * u);
const IMAGES_PAR_LETTRE = 48;   // nombre_images_conforme de ocaml/web/ardoise_web.ml
// Images par lettre du film affiché : 48 pour les lacets conformes ; pour la triangulation, le nombre de sous-pas du film (tout le film
// se partage également entre les lettres).
const imagesParLettre = () => etat.film !== 'conforme' && etat.mot.length && etat.total > 1 ? Math.round((etat.total - 1) / etat.mot.length) : IMAGES_PAR_LETTRE;
const ECHELLE = 2;              // 1600 / 800
const PALETTE = ['#d92626', '#1a9926', '#2640d9', '#bf9900', '#a626a6', '#0d9aa6', '#e6761a', '#6b4fbb'];
// Pendant le raccord, la ligne de départ (L–A, B–R : opacité 1 − poids) et la ligne d'arrivée (L–B, A–R : opacité poids) coexistent, l'une
// s'estompant dans l'autre. Les rencontres sur la ligne la plus claire sont éphémères : elles n'imposent pas leur tangente (elles sont
// tracées en gris clair, sans tangente : des points « fantômes », ni leur tangente ni leur position ne sont imposées, c'est l'arc, fixé par ses deux
// extrémités et ses deux tangentes, qui les induit) ; celles de la ligne la plus foncée, et de toutes les lignes pleines (axe, A–B), l'imposent.
// Les fantômes sont tracés même sur une ligne presque effacée (toute ligne que le calcul fournit, c'est-à-dire d'opacité > 0).
const SEUIL_IMPOSE = 0.5;       // une ligne en transition impose ses tangentes si son opacité dépasse ce seuil
const LONGUEUR_TANGENTE = 38;   // en pixels de l'image de 800

// Les icônes des boutons (SVG, même dessin pour un pas en avant et un pas en arrière : un triangle et une barre verticale).
const ICONES = {
  "joue": "<svg viewBox=\"0 0 24 24\" width=\"24\" height=\"20\" aria-hidden=\"true\" fill=\"currentColor\"><polygon points=\"7,5 19,12 7,19\"/></svg>",
  "debut": "<svg viewBox=\"0 0 25 24\" width=\"25\" height=\"20\" aria-hidden=\"true\" fill=\"currentColor\"><rect x=\"3\" y=\"5\" width=\"3\" height=\"14\"/><polygon points=\"14,5 6.5,12 14,19\"/><polygon points=\"22,5 14.5,12 22,19\"/></svg>",
  "lettre-moins": "<svg viewBox=\"0 0 24 24\" width=\"24\" height=\"20\" aria-hidden=\"true\" fill=\"currentColor\"><polygon points=\"12,5 4,12 12,19\"/><polygon points=\"21,5 13,12 21,19\"/></svg>",
  "moins": "<svg viewBox=\"0 0 24 24\" width=\"24\" height=\"20\" aria-hidden=\"true\" fill=\"currentColor\"><rect x=\"4\" y=\"5\" width=\"3\" height=\"14\"/><polygon points=\"20,5 9,12 20,19\"/></svg>",
  "plus": "<svg viewBox=\"0 0 24 24\" width=\"24\" height=\"20\" aria-hidden=\"true\" fill=\"currentColor\"><polygon points=\"4,5 15,12 4,19\"/><rect x=\"17\" y=\"5\" width=\"3\" height=\"14\"/></svg>",
  "lettre-plus": "<svg viewBox=\"0 0 24 24\" width=\"24\" height=\"20\" aria-hidden=\"true\" fill=\"currentColor\"><polygon points=\"3,5 11,12 3,19\"/><polygon points=\"12,5 20,12 12,19\"/></svg>",
  "fin": "<svg viewBox=\"0 0 25 24\" width=\"25\" height=\"20\" aria-hidden=\"true\" fill=\"currentColor\"><polygon points=\"3,5 10.5,12 3,19\"/><polygon points=\"11,5 18.5,12 11,19\"/><rect x=\"19\" y=\"5\" width=\"3\" height=\"14\"/></svg>"
};
const ICONE_PAUSE = '<svg viewBox="0 0 24 24" width="24" height="20" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>';

const $ = (id) => document.getElementById(id);
const EXPOSANTS = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
const SOUS = '₀₁₂₃₄₅₆₇₈₉', SUR = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const en = (n, chiffres) => String(n).split('').map((c) => chiffres[Number(c)]).join('');
const nomLettre = (k) => 'σ' + en(Math.abs(k), SOUS) + (k < 0 ? '⁻¹' : '');

// « 1 -2 3 », « σ1 σ2^-1 », « σ₁σ₂⁻¹ », « s1^3 s2 » → { mot } ou { erreur }
function lisMot(texte) {
  let t = texte.trim();
  if (t === '') return { mot: [] };
  t = t.replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080)).replace(/⁻/g, '^-')
       .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => EXPOSANTS[c]).replace(/[{}]/g, '').replace(/[σΣsS,;]/g, ' ').replace(/\s*\^\s*/g, '^');
  const mot = [];
  for (const jeton of t.split(/\s+/).filter(Boolean)) {
    const m = /^(-?)(\d+)(?:\^(-?)(\d+))?$/.exec(jeton);
    if (!m) return { erreur: `je ne comprends pas « ${jeton} »` };
    const indice = Number(m[2]);
    if (indice === 0) return { erreur: 'σ₀ n\'existe pas : les indices commencent à 1' };
    let signe = m[1] === '-' ? -1 : 1, fois = 1;
    if (m[4] !== undefined) { fois = Number(m[4]); if (m[3] === '-') signe = -signe; }
    if (fois > MAX_LETTRES) return { erreur: `exposant trop grand dans « ${jeton} »` };
    for (let j = 0; j < fois; j++) mot.push(signe * indice);
    if (mot.length > 10 * MAX_LETTRES) break;
  }
  const brins = mot.reduce((a, k) => Math.max(a, Math.abs(k)), 0) + 1;
  if (mot.length > MAX_LETTRES) return { erreur: `${mot.length} lettres : ce film en accepte ${MAX_LETTRES} au plus` };
  if (brins > MAX_BRINS) return { erreur: `${brins} brins : ce film en accepte ${MAX_BRINS} au plus` };
  return { mot };
}

// ---------------------------------------------------------------- l'état du lecteur

const etat = {
  mot: [], images: [], total: 0, k: 0, lecture: false, derniere: 0, reste: 0, travailleur: null,
  construction: true, tangentes: true, points: true, fantomes: true, libre: false, etude: true, sansMaillage: false, satellites: false, pur: false, plein: true, pointille: true, marqueurs: true, morph: true, maillage: false, precalcule: null, detendu: true, film: 'conforme', reprise: null, ips: 25, vue: null,
  style: 'classique', jeu: 'ascii', grain: 'moyen',   // les essais artistiques (styles.js)
  titre: 'Mosaïque', titreTouche: false,   // le format vertical : le titre en haut (celui du style par défaut, tant qu'on ne l'a pas changé)
  // le sens de lecture (programme.js) : etat.calcul garde les images dans l'ordre du calcul, etat.images les montre dans l'ordre du sens ;
  // sensChoisi : la personne l'a choisi (sinon il suit le style : dénouer-nouer pour les styles artistiques)
  sens: 'nouer', sensChoisi: false, calcul: null, ordre: null, format: 'carre', codec: 'h264',
  // « dénouer autrement, puis renouer » : le mot v qui dénoue (même tresse que w⁻¹), les lettres et les débuts de lettre du film calculé
  // (le mot, ou v · w pour ce sens), et les lettres jouées dans l'ordre du sens
  denoue: null, lettresCalcul: [], chapitresCalcul: null, joues: { lettres: [], chapitres: [] },
};
const toile = $('toile');
etat.graine = 1; etat.ordre = 'naturel';   // la rétractation : l'ordre des lacets (naturel, entiers, morceaux) et la graine du tirage
const toileTemoin = $('toile-temoin');

function etenduePartout(images) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const im of images) for (const p of im.lacets) for (let j = 0; j < p.length; j += 2) {
    x0 = Math.min(x0, p[j]); x1 = Math.max(x1, p[j]); y0 = Math.min(y0, p[j + 1]); y1 = Math.max(y1, p[j + 1]);
  }
  return { x0, y0, x1, y1 };
}

// Un zoom arrière seulement si des brins sortent du cadre de 800 × 800 (la même vue pour tout le film).
function calculeVue(images) {
  const e = etenduePartout(images), marge = 14, w = e.x1 - e.x0, h = e.y1 - e.y0;
  if (!(w > 0) || !(h > 0)) return { s: 1, tx: 0, ty: 0 };
  if (e.x0 >= marge && e.y0 >= marge && e.x1 <= 800 - marge && e.y1 <= 800 - marge) return { s: 1, tx: 0, ty: 0 };
  const s = Math.min(1, (800 - 2 * marge) / w, (800 - 2 * marge) / h);
  return { s, tx: 400 - s * (e.x0 + e.x1) / 2, ty: 400 - s * (e.y0 + e.y1) / 2 };
}

// ---------------------------------------------------------------- les tangentes

// Les points où une polyligne de lacet (x0, y0, x1, y1, …) coupe un segment de construction (a → b) : { x, y, dx, dy } avec
// (dx, dy) le vecteur unitaire du segment du lacet qui traverse. Intervalle semi-ouvert sur le lacet : un sommet posé sur la
// ligne n'est compté qu'une fois.
function rencontres(p, a, b) {
  const res = [];
  const ex = b[0] - a[0], ey = b[1] - a[1];
  for (let j = 0; j + 3 < p.length; j += 2) {
    const dx = p[j + 2] - p[j], dy = p[j + 3] - p[j + 1];
    const den = dx * ey - dy * ex;
    if (den === 0) continue;
    const qx = a[0] - p[j], qy = a[1] - p[j + 1];
    const t = (qx * ey - qy * ex) / den;       // sur le lacet
    const u = (qx * dy - qy * dx) / den;       // sur la ligne de construction
    if (t >= 0 && t < 1 && u >= 0 && u <= 1) {
      const n = Math.hypot(dx, dy);
      if (n > 0) res.push({ x: p[j] + t * dx, y: p[j + 1] + t * dy, dx: dx / n, dy: dy / n });
    }
  }
  return res;
}

function toutesRencontres(image) {
  const c = image.construction, o = image.opacites;
  const sortie = [];
  if (!c) return sortie;
  for (let s = 0; 4 * s + 3 < c.length; s++) {
    const impose = !o || o[s] >= 1 - 1e-6 || o[s] > SEUIL_IMPOSE;
    const a = [c[4 * s], c[4 * s + 1]], b = [c[4 * s + 2], c[4 * s + 3]];
    image.lacets.forEach((p, i) => rencontres(p, a, b).forEach((r) => sortie.push({ ...r, lacet: i, segment: s, impose, tangente: impose && !(etat.libre && s === image.ab) })));   // arcs libres : pas de tangente imposée sur A–B (sa position, si)
  }
  return sortie;
}

// ---------------------------------------------------------------- le dessin

function trace(ctx, p) {
  if (p.length < 4) return;
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  for (let j = 2; j < p.length; j += 2) ctx.lineTo(p[j], p[j + 1]);
  ctx.stroke();
}

function disques(ctx, xy, r, couleur) {
  ctx.fillStyle = couleur;
  for (let j = 0; j + 1 < xy.length; j += 2) { ctx.beginPath(); ctx.arc(xy[j], xy[j + 1], r, 0, 2 * Math.PI); ctx.fill(); }
}

function segments(ctx, s, opacites, styles = null) {
  const alpha = ctx.globalAlpha;
  for (let j = 0; 4 * j + 3 < s.length; j++) {
    ctx.strokeStyle = styles ? styles[j].couleur : '#999';
    ctx.lineWidth = styles ? styles[j].largeur : 2.2;
    ctx.globalAlpha = alpha * (opacites ? opacites[j] : 1);
    ctx.beginPath(); ctx.moveTo(s[4 * j], s[4 * j + 1]); ctx.lineTo(s[4 * j + 2], s[4 * j + 3]); ctx.stroke();
  }
  ctx.globalAlpha = alpha;
}

// ---------------------------------------------------------------- l'étude de la projection

const COULEUR_DEPART = '#e69f00', COULEUR_ARRIVEE = '#8e44ad', COULEUR_AB = '#4a4a4a';

// Le style de chaque ligne de construction : les lignes sur lesquelles on projette en couleur (le départ en orange, l'arrivée en violet, A–B
// en gris foncé), l'axe en gris. Après les morceaux de l'axe (indices < ab) viennent A–B, puis, selon la phase : départ L–A, B–R (phase 0),
// arrivée L–B, A–R (phase 2), ou les deux (phase 1 : L–A, B–R, L–B, A–R).
function stylesDeConstruction(image) {
  const n = image.construction.length / 4;
  const styles = [];
  for (let j = 0; j < n; j++) {
    let c = { couleur: '#999', largeur: 2.2 };
    if (j === image.ab) c = { couleur: COULEUR_AB, largeur: 5 };
    else if (j > image.ab) {
      const r = j - image.ab - 1, ph = image.etude.phase;
      const depart = ph === 0 || (ph === 1 && r < 2);
      c = { couleur: depart ? COULEUR_DEPART : COULEUR_ARRIVEE, largeur: 5 };
    }
    styles.push(c);
  }
  return styles;
}

// Les étiquettes L, A, B, R : A et B sont les deux bouts de A–B ; L est le premier point du segment qui suit A–B, R le dernier point du second.
function etiquettes(ctx, image) {
  const c = image.construction, a = image.ab;
  const pt = (seg, fin) => [c[4 * seg + (fin ? 2 : 0)], c[4 * seg + (fin ? 3 : 1)]];
  const pose = (nom, p, couleur) => {
    if (!p || !Number.isFinite(p[0])) return;
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.strokeText(nom, p[0] + 9, p[1] - 9);
    ctx.fillStyle = couleur; ctx.fillText(nom, p[0] + 9, p[1] - 9);
  };
  pose('A', pt(a, false), COULEUR_AB);
  pose('B', pt(a, true), COULEUR_AB);
  if (4 * (a + 1) + 3 < c.length) pose('L', pt(a + 1, false), '#333');
  if (4 * (a + 2) + 3 < c.length) pose('R', pt(a + 2, true), '#333');
}

// Le plan w : les antécédents des sommets de la ligne brisée sur l'axe réel, les demi-cercles dont les arcs sont les images (en haut : arcs
// du haut ; en bas : arcs du bas, en miroir), et l'antécédent du clou dans le demi-plan du bas.
function dessinePlanW(canvas, plan, actif, noms) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  if (!plan) return;
  const arcs = [];
  for (let j = 0; j + 3 < plan.arcs.length; j += 4) arcs.push({ lacet: plan.arcs[j], haut: plan.arcs[j + 1] === 1, w0: plan.arcs[j + 2], w1: plan.arcs[j + 3] });
  const xs = [...plan.w, plan.clou[0]];
  arcs.forEach((a) => xs.push(a.w0, a.w1));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let haut = 1, bas = plan.clou[1];
  arcs.forEach((a) => { const r = Math.abs(a.w1 - a.w0) / 2; if (a.haut) haut = Math.max(haut, r); else bas = Math.max(bas, r); });
  const marge = 22;
  const S = Math.min((W - 2 * marge) / Math.max(1, x1 - x0), (H - 2 * marge) / (haut + bas));
  const X = (w) => marge + (w - x0) * S + ((W - 2 * marge) - (x1 - x0) * S) / 2;
  const Y0 = marge + haut * S + ((H - 2 * marge) - (haut + bas) * S) / 2;
  ctx.globalAlpha = actif ? 1 : 0.5;
  ctx.lineCap = 'round';
  ctx.fillStyle = '#f4f6fa'; ctx.fillRect(0, Y0, W, H - Y0);   // le demi-plan du bas, très légèrement teinté
  ctx.strokeStyle = '#777'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, Y0); ctx.lineTo(W, Y0); ctx.stroke();
  arcs.forEach((a) => {
    const m = (a.w0 + a.w1) / 2, r = Math.abs(a.w1 - a.w0) / 2;
    ctx.strokeStyle = PALETTE[a.lacet % PALETTE.length];
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(X(m), Y0, r * S, a.haut ? Math.PI : 0, a.haut ? 2 * Math.PI : Math.PI); ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    [a.w0, a.w1].forEach((w) => { ctx.beginPath(); ctx.arc(X(w), Y0, 3.2, 0, 2 * Math.PI); ctx.fill(); });   // les pieds
  });
  ctx.font = '700 15px system-ui, sans-serif';
  plan.w.forEach((w, j) => {
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(w), Y0 - 9); ctx.lineTo(X(w), Y0 + 9); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.fillText(noms[j] || '', X(w) - 5, Y0 - 13);
  });
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(X(plan.clou[0]), Y0 + plan.clou[1] * S, 5, 0, 2 * Math.PI); ctx.fill();
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('clou', X(plan.clou[0]) + 8, Y0 + plan.clou[1] * S + 4);
  ctx.fillStyle = '#888'; ctx.fillText('demi-plan du haut', 6, 14); ctx.fillText('demi-plan du bas', 6, H - 8);
  ctx.globalAlpha = 1;
}

// La chronologie d'une lettre : de quand à quand chaque dessin est projeté.
// L'intensité de la détente au pas n d'une lettre (1 … 48), comme Film_conforme.film ~detente et web/travail.js : 4 poids (1 − poids).
function forceDetente(n) {
  if (n <= 0) return 0;
  const lisse = (u) => u * u * (3 - 2 * u);
  const s = lisse(n / IMAGES_PAR_LETTRE);
  const poids = lisse(Math.min(1, Math.max(0, (s - 0.25) / 0.5)));
  return poids > 0 && poids < 1 ? 4 * poids * (1 - poids) : 0;
}

function dessineChrono(canvas, e, pas) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, N = IMAGES_PAR_LETTRE;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  const x = (n) => 24 + (W - 48) * n / N;
  const y0 = 34, h = 28;
  ctx.fillStyle = COULEUR_DEPART; ctx.fillRect(x(0), y0, x(e.na) - x(0), h);
  ctx.fillStyle = COULEUR_ARRIVEE; ctx.fillRect(x(e.nb), y0, x(N) - x(e.nb), h);
  const g = ctx.createLinearGradient(x(e.na), 0, x(e.nb), 0); g.addColorStop(0, COULEUR_DEPART); g.addColorStop(1, COULEUR_ARRIVEE);
  ctx.globalAlpha = 0.45; ctx.fillStyle = g; ctx.fillRect(x(e.na), y0, x(e.nb) - x(e.na), h); ctx.globalAlpha = 1;
  ctx.font = '600 13px system-ui, sans-serif'; ctx.fillStyle = '#222';
  ctx.fillText('DÉPART (conforme)', x(0), y0 - 8);
  ctx.textAlign = 'center'; ctx.fillText(etat.detendu ? 'RACCORD (maillage + détente)' : 'RACCORD (maillage)', (x(e.na) + x(e.nb)) / 2, y0 - 8);
  if (etat.detendu) {   // l'intensité de la détente, de 0 (bas de la bande) à 1 (haut)
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let n = e.na; n <= e.nb; n++) { const X = x(n), Y = y0 + h - forceDetente(n) * (h - 3); n === e.na ? ctx.moveTo(X, Y) : ctx.lineTo(X, Y); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.textAlign = 'right'; ctx.fillText('ARRIVÉE (conforme)', x(N), y0 - 8); ctx.textAlign = 'left';
  ctx.font = '12px system-ui, sans-serif'; ctx.fillStyle = '#444';
  [[0, 0], [e.na, e.sa], [e.nb, e.sb], [N, 1]].forEach(([n, s], j) => {
    ctx.textAlign = j === 0 ? 'left' : j === 3 ? 'right' : 'center';
    ctx.fillText(`image ${n}`, x(n), y0 + h + 15); ctx.fillText(`s = ${s.toFixed(3)}`, x(n), y0 + h + 29);
  });
  ctx.textAlign = 'left';
  ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x(pas), y0 - 4); ctx.lineTo(x(pas), y0 + h + 4); ctx.stroke();
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.moveTo(x(pas), y0 - 4); ctx.lineTo(x(pas) - 5, y0 - 12); ctx.lineTo(x(pas) + 5, y0 - 12); ctx.fill();
}

// La projection tout au long du mot : une bande par lettre (départ orange, raccord dégradé, arrivée violette), le curseur à l'image courante.
// Une image clé (la dernière de la lettre j) est l'arrivée de la lettre j et le départ de la lettre j+1 : la bande orange suivante
// recommence donc sur le même dessin, reprojeté sur la ligne brisée de la lettre suivante.
function dessineChronoMot(canvas, k) {
  const ctx = canvas.getContext('2d'), W = canvas.width, H = canvas.height, N = IMAGES_PAR_LETTRE, L = etat.mot.length;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  const x = (n) => 14 + (W - 28) * n / (L * N);
  const y0 = 30, h = 24;
  ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (let j = 0; j < L; j++) {
    const im = etat.images[j * N + 1], e = im && im.etude;
    if (!e) continue;
    const a = x(j * N), na = x(j * N + e.na), nb = x(j * N + e.nb), b = x((j + 1) * N);
    ctx.fillStyle = COULEUR_DEPART; ctx.fillRect(a, y0, na - a, h);
    ctx.fillStyle = COULEUR_ARRIVEE; ctx.fillRect(nb, y0, b - nb, h);
    const g = ctx.createLinearGradient(na, 0, nb, 0); g.addColorStop(0, COULEUR_DEPART); g.addColorStop(1, COULEUR_ARRIVEE);
    ctx.globalAlpha = 0.45; ctx.fillStyle = g; ctx.fillRect(na, y0, nb - na, h); ctx.globalAlpha = 1;
    ctx.fillStyle = (k >= 1 && Math.floor((k - 1) / N) === j) ? '#000' : '#555';
    ctx.fillText(`${j + 1} · ${nomLettre(etat.mot[j])}`, (a + b) / 2, y0 - 8);
    ctx.fillStyle = '#fff'; ctx.fillRect(b - 1, y0 - 2, 2, h + 4);   // la frontière entre deux lettres
    ctx.fillStyle = '#444'; ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`${j * N + 1}–${(j + 1) * N + 1}`, (a + b) / 2, y0 + h + 14);
    ctx.font = '600 12px system-ui, sans-serif';
  }
  ctx.textAlign = 'left';
  ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x(k), y0 - 4); ctx.lineTo(x(k), y0 + h + 4); ctx.stroke();
}

function metsAJourProjection(k) {
  const bloc = $('projection'), journal = $('journal');
  if (!etat.etude || indisponible('c-etude') || !etat.images[k]) { bloc.hidden = true; journal.hidden = true; return; }
  const image = etat.images[k];
  // l'image 0 (l'image clé de départ) n'a pas de journal : on emprunte la chronologie et les plans à l'image suivante
  const e = image.etude || (etat.images[1] && etat.images[1].etude);
  if (!e) { bloc.hidden = true; journal.hidden = true; return; }
  bloc.hidden = false; journal.hidden = false;
  const pas = k === 0 ? 0 : ((k - 1) % IMAGES_PAR_LETTRE) + 1;
  const j = k === 0 ? 0 : Math.floor((k - 1) / IMAGES_PAR_LETTRE), m = k === 0 ? 0 : ((k - 1) % IMAGES_PAR_LETTRE) + 1;
  const relais = [];
  if (m === IMAGES_PAR_LETTRE && j + 1 < etat.mot.length)
    relais.push(`relais : cette image clé (image ${k + 1}) est aussi le départ de la lettre ${j + 2} (${nomLettre(etat.mot[j + 1])}) : le même dessin y est reprojeté, mais sur la ligne brisée L–A–B–R de cette lettre, jusqu'à l'image ${k + 1 + e.na} environ.`);
  if (m === 1 && j > 0)
    relais.push(`relais : l'image ${k} (clé de la lettre ${j}, ${nomLettre(etat.mot[j - 1])}) avait projeté ce même état comme arrivée ; il est ici reprojeté comme départ de la lettre ${j + 1} (${nomLettre(etat.mot[j])}).`);
  if (image.etude && etat.detendu) {
    const f = forceDetente(m);
    relais.unshift(f > 0
      ? `DÉTENTE (film de la page) : intensité ${f.toFixed(3)} = 4 poids (1 − poids), maximale au milieu du raccord : chaque brin est rééchantillonné (pas 4 px), puis 400 itérations de tension (chaque point vers le milieu de ses voisins) et de répulsion (brins à moins de 6 px, éteinte près du clou ; trous à moins de 12 px), pas borné à 0,3 px.`
      : 'DÉTENTE : aucune à cette image (hors du raccord, l\'intensité est nulle) : le dessin est celui de la projection.');
  }
  journal.textContent = (image.etude ? image.etude.journal.concat(relais).join('\n') :
    `image 0 : l'image clé de départ (avant la première lettre) : l'état 0 est projeté sur la ligne brisée L–A–B–R, comme pendant toute la phase 1.\n` +
    `chronologie de la lettre 1 : départ projeté aux images 0 à ${e.na} (s de 0 à ${e.sa.toFixed(4)}) ; raccord aux images ${e.na + 1} à ${e.nb - 1} ; arrivée projetée aux images ${e.nb} à ${IMAGES_PAR_LETTRE} (s de ${e.sb.toFixed(4)} à 1).`);
  $('chrono-mot').hidden = etat.mot.length < 2;
  if (etat.mot.length > 1) dessineChronoMot($('chrono-mot'), k);
  dessineChrono($('chrono'), e, pas);
  const ph = k === 0 ? 0 : e.phase;
  const noms = ['L', 'A', 'B', 'R'];
  dessinePlanW($('plan-depart'), e.depart, ph !== 2, noms);
  dessinePlanW($('plan-arrivee'), e.arrivee, ph !== 0, ['L', 'B', 'A', 'R']);   // dans l'état k+1, les deux trous qui tournent sont échangés : L–B–A–R
  $('plan-depart').style.borderColor = ph !== 2 ? COULEUR_DEPART : '';
  $('plan-arrivee').style.borderColor = ph !== 0 ? COULEUR_ARRIVEE : '';
  $('legende-depart').textContent = ph === 0 ? 'plan w du DÉPART (état k) : projeté sur L–A–B–R, en service' : ph === 1 ? 'plan w du DÉPART : figé à s_a, transporté par le maillage' : 'plan w du DÉPART : plus utilisé (figé à s_a)';
  $('legende-arrivee').textContent = ph === 2 ? 'plan w de l\'ARRIVÉE (état k+1) : projeté sur L–B–A–R, en service' : ph === 1 ? 'plan w de l\'ARRIVÉE : figée à s_b, ramenée en arrière par le maillage' : 'plan w de l\'ARRIVÉE : pas encore utilisé (figé à s_b)';
}

function dessine(k) {
  const image = etat.images[k];
  const ctx = toile.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, toile.width, toile.height);
  const v = etat.vue || { s: 1, tx: 0, ty: 0 };
  ctx.setTransform(ECHELLE * v.s, 0, 0, ECHELLE * v.s, ECHELLE * v.tx, ECHELLE * v.ty);
  if (etat.style !== 'classique') {   // les essais artistiques (styles.js) : ASCII art, pixel art
    const raison = Styles.empechement(etat.style, image, etat.mot);
    $('note-style').textContent = raison ? raison + ' (dessin classique)' : '';
    if (!raison) {
      // l'oscilloscope garde la trace des huit images d'avant, une toutes les deux (la persistance du phosphore), dans l'ordre joué
      const precedentes = etat.style === 'oscilloscope' ? Styles.precedentesDe(etat.images, k) : null;
      const o = { jeu: etat.jeu, grain: etat.grain, images: etat.images, precedentes, titre: etat.titre, ticker: { lettres: etat.joues.lettres, couleurs: etat.joues.couleurs, position: positionDeLettre(k) } };
      if (etat.format === 'vertical') {   // l'aperçu de l'export vertical : le cadre 9:16 au milieu de la fenêtre, bandes grises autour
        const r = Styles.rectangleVertical(etat.calcul || etat.images), sv = 800 / r.h, ox = (800 - r.l * sv) / 2;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#3a3d44'; ctx.fillRect(0, 0, toile.width, toile.height);
        ctx.setTransform(ECHELLE * sv, 0, 0, ECHELLE * sv, ECHELLE * (ox - r.x0 * sv), -ECHELLE * r.y0 * sv);
        o.rect = r; o.bandeaux = true;
      }
      $('note-style').textContent = Styles.dessine(ctx, image, etat.style, v, o); $('compte-tangentes').textContent = ''; return;
    }
  } else $('note-style').textContent = '';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (etat.maillage && image.maillage && image.maillage.length) {   // les arêtes de la triangulation du raccord (seulement pendant le raccord), sous tout le reste
    ctx.strokeStyle = '#6fa8dc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const m = image.maillage;
    for (let j = 0; j + 3 < m.length; j += 4) { ctx.moveTo(m[j], m[j + 1]); ctx.lineTo(m[j + 2], m[j + 3]); }
    ctx.stroke();
  }
  if (etat.construction && image.construction) segments(ctx, image.construction, image.opacites, etat.etude && image.etude ? stylesDeConstruction(image) : null);
  if (etat.film === 'curseurs' && etat.fantome) {   // le méandre complet, en pâle et aux mêmes couleurs : c'est sur lui que les trous évoluent
    ctx.globalAlpha = 0.22;
    etat.fantome.lacets.forEach((p, i) => { ctx.strokeStyle = PALETTE[i % PALETTE.length]; ctx.lineWidth = 3.5; trace(ctx, p); });
    ctx.globalAlpha = 1;
  }
  const deux = image.lacets_bis && image.lacets_bis.length;   // mode pur : deux dessins, au choix
  const morph = deux && etat.morph && image.lacets_morph && image.lacets_morph.length;   // mode pur : la transformation en couleur, le plein et le pointillé estompés
  if (morph) ctx.globalAlpha = 0.35;
  if (etat.plein || !deux) image.lacets.forEach((p, i) => { ctx.strokeStyle = PALETTE[(image.indices ? image.indices[i] : i) % PALETTE.length]; ctx.lineWidth = etat.film !== 'conforme' && image.brin ? image.brin : (morph ? 2 : 3.5); trace(ctx, p); });   // la triangulation et le diagramme affinent le trait quand les brins sont serrés
  if (image.fixes && image.fixes.length) disques(ctx, image.fixes, 3, '#888');   // les points fixes du diagramme de courbes
  if (deux && etat.pointille) {   // le mode pur : le dessin de l'arrivée (état k+1 sur L–B–A–R), en pointillés, en même temps que celui du départ
    ctx.setLineDash([9, 7]);
    image.lacets_bis.forEach((p, i) => { ctx.strokeStyle = PALETTE[i % PALETTE.length]; ctx.lineWidth = morph ? 2 : 3; trace(ctx, p); });
    ctx.setLineDash([]);
    if (!(etat.marqueurs && image.trajets && image.trajets.length)) disques(ctx, image.reperes_bis, 4, '#ff8c00');
  }
  ctx.globalAlpha = 1;
  if (morph) image.lacets_morph.forEach((p, i) => { ctx.strokeStyle = PALETTE[i % PALETTE.length]; ctx.lineWidth = 3.5; trace(ctx, p); });
  if (etat.marqueurs && image.trajets && image.trajets.length) {   // le mode pur : de chaque point du départ à son arrivée, selon son rôle
    const COULEURS = ['#d62728', '#ff8c00', '#2ca02c', '#000000'];
    const t = image.trajets;
    ctx.lineWidth = 1.2;
    for (let j = 0; j + 4 < t.length; j += 5) {
      ctx.strokeStyle = COULEURS[t[j + 4]]; ctx.beginPath(); ctx.moveTo(t[j], t[j + 1]); ctx.lineTo(t[j + 2], t[j + 3]); ctx.stroke();
    }
    for (let j = 0; j + 4 < t.length; j += 5) {
      ctx.fillStyle = COULEURS[t[j + 4]]; ctx.strokeStyle = COULEURS[t[j + 4]]; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(t[j], t[j + 1], 5, 0, 2 * Math.PI); ctx.fill();
      ctx.beginPath(); ctx.arc(t[j + 2], t[j + 3], 6, 0, 2 * Math.PI); ctx.stroke();
    }
  }
  if (image.reperes && image.reperes.length && (etat.plein || !deux) && !(etat.marqueurs && image.trajets && image.trajets.length)) disques(ctx, image.reperes, 4, '#d62728');   // le mode pur : les pieds posés sur les lignes de construction
  disques(ctx, image.trous, 4, '#000');
  disques(ctx, image.clou, 4, '#000');
  if (etat.etude && image.etude && etat.construction) etiquettes(ctx, image);
  let n = 0, eph = 0;
  if (etat.tangentes || etat.points || etat.fantomes) {
    const rs = toutesRencontres(image);
    n = rs.length;
    eph = rs.filter((q) => !q.impose).length;
    if (etat.tangentes) {
      for (const r of rs.filter((q) => q.tangente)) {
        const a = [r.x - LONGUEUR_TANGENTE * r.dx, r.y - LONGUEUR_TANGENTE * r.dy], b = [r.x + LONGUEUR_TANGENTE * r.dx, r.y + LONGUEUR_TANGENTE * r.dy];
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 4.2;   // un liseré blanc : la tangente reste lisible sur les lacets voisins
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
    for (const r of rs) {
      if (r.impose ? !etat.points : !etat.fantomes) continue;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.impose ? 4.5 : 5, 0, 2 * Math.PI);
      ctx.fillStyle = r.impose ? '#fff' : 'rgba(200, 200, 200, 0.55)';   // le fantôme : un disque gris clair translucide, le lacet reste visible dessous
      ctx.fill();
      ctx.strokeStyle = r.impose ? PALETTE[r.lacet % PALETTE.length] : '#a8a8a8';
      ctx.lineWidth = r.impose ? 2 : 1.6;
      ctx.stroke();
    }
  }
  $('compte-tangentes').textContent = etat.tangentes || etat.points || etat.fantomes ? `${n} rencontre${n > 1 ? 's' : ''}` + (eph ? ` (dont ${eph} fantôme${eph > 1 ? 's' : ''})` : '') : '';
}

// ---------------------------------------------------------------- le lecteur

function descriptionImage(k) {
  if (k === 0) return 'image de départ (avant la première lettre)';
  const N = imagesParLettre();
  const j = Math.min(etat.mot.length - 1, Math.floor((k - 1) / N)), m = ((k - 1) % N) + 1;
  return `lettre ${j + 1}/${etat.mot.length} (${nomLettre(etat.mot[j])}), pas ${m}/${N}` + (m === N ? ' : image clé' : '');
}

// Le film des suffixes : l'image k est le méandre des k dernières lettres du mot (voir filmSuffixes dans web/travail.js).
function descriptionSuffixe(k) {
  const m = etat.mot.length;
  const ici = k === 0 ? 'aucune lettre : le méandre de départ' : `le méandre du suffixe ${etat.mot.slice(m - k).map(nomLettre).join(' ')} (${k > 1 ? `les ${k} dernières lettres` : 'la dernière lettre'})`;
  return ici + (k < m ? ` ; l'image suivante ajoute ${nomLettre(etat.mot[m - k - 1])} à gauche` : ' : le mot entier');
}

// Le film des suffixes animés : les trous vont à vitesse constante, chaque lettre a donc son nombre d'images ; chaque image porte sa lettre
// (le nombre de lettres ajoutées), son rang dans la lettre et le nombre d'images de la lettre (Suffixes dans ocaml/lib/suffixes.ml).
function descriptionDemiTour(k) {
  const im = etat.images[k], m = etat.mot.length;
  if (!im || !im.lettre) return 'aucune lettre : le méandre de départ';
  const j = im.lettre, l = etat.mot[m - j], i = Math.abs(l), suffixe = etat.mot.slice(m - j + 1).map(nomLettre).join(' ');
  const cle = im.pas === im.nb;
  return `lettre ${j}/${m}, pas ${im.pas}/${im.nb} · ${cle ? 'image clé : ' : ''}${nomLettre(l)} ${cle ? 'ajoutée' : 's\'ajoute'} à gauche de ${suffixe || '(rien)'} : demi-tour le long des lacets ${i} et ${i + 1}`;
}

// Une lettre en avant ou en arrière : jusqu'à l'image clé suivante ou précédente (dans les films à nombre d'images variable par lettre, les
// images portent leur rang « pas » et le nombre « nb » de leur lettre ; ailleurs, imagesParLettre images).
function sauteLettre(sens) {
  const cle = (im) => im && (!im.lettre || im.pas === im.nb);
  if (etat.film !== 'suffixes_anime' || !etat.images.length) { pas(sens * imagesParLettre()); return; }
  let k = etat.k + sens;
  while (k > 0 && k < etat.total - 1 && !cle(etat.images[k])) k += sens;
  arrete(); va(k);
}

function va(k) {
  k = Math.max(0, Math.min(etat.total - 1, Math.round(k)));
  etat.k = k;
  dessine(k);
  metsAJourProjection(k);
  $('curseur').value = String(k);
  $('numero').value = String(k + 1);
  const tPur = etat.pur && etat.film === 'conforme' ? ` · t = ${(k === 0 ? 0 : lisse((((k - 1) % IMAGES_PAR_LETTRE) + 1) / IMAGES_PAR_LETTRE)).toFixed(3)}` : '';   // le paramètre de la transformation (0 : état k, 1 : état k+1)
  const autreSens = etat.ordre && etat.sens !== 'nouer' && etat.sens !== 'autrement';
  if (etat.composite) {   // dénouer autrement, puis renouer : la partie (v qui dénoue, w qui renoue) et la lettre jouée
    const j = Math.min(etat.joues.lettres.length - 1, Math.floor(positionDeLettre(k)));
    $('position').textContent = `image ${k + 1} / ${etat.total} · ${k < etat.composite.nA - 1 ? 'v dénoue' : 'w renoue'} : ${etat.joues.lettres.length ? nomLettre(etat.joues.lettres[j]) : ''}`;
    return;
  }   // dans un autre sens : l'image du film calculé, sans le détail de sa lettre
  $('position').textContent = `image ${k + 1} / ${etat.total} · ${autreSens ? `sens ${NOMS_DES_SENS[etat.sens]}, image ${etat.ordre[k] + 1} du film calculé` : etat.film === 'suffixes' ? descriptionSuffixe(k) : etat.film === 'suffixes_anime' ? descriptionDemiTour(k) : descriptionImage(k)}${tPur}`;
  dessineTemoin(k);
  // le mot que les trous écrivent (film « rétractation ») : les lettres s'écrivent de gauche à droite, à mesure que le film est joué
  const lettres = etat.images[0] && etat.images[0].lettres;
  const zone = $('mot-genere');
  if (lettres && lettres.length) {
    const mots = [];
    for (let j = 0; j + 1 < lettres.length && lettres[j] <= k; j += 2) mots.push(nomLettre(lettres[j + 1]));
    zone.hidden = false;
    zone.textContent = 'mot écrit par le mouvement des trous : ' + (mots.join(' ') || '(rien encore)');
  } else zone.hidden = true;
}

function arrete() {
  etat.lecture = false;
  $('joue').innerHTML = ICONES.joue;
}

function joue() {
  if (etat.images.length < 2) return;
  if (etat.k >= etat.total - 1) va(0);
  etat.lecture = true;
  $('joue').innerHTML = ICONE_PAUSE;
  etat.derniere = performance.now();
  etat.reste = 0;
  const pas = (maintenant) => {
    if (!etat.lecture) return;
    etat.reste += (maintenant - etat.derniere) * etat.ips / 1000;
    etat.derniere = maintenant;
    const avance = Math.floor(etat.reste);
    if (avance >= 1) {
      etat.reste -= avance;
      if (etat.k + avance >= etat.total - 1) { va(etat.total - 1); arrete(); return; }
      va(etat.k + avance);
    }
    requestAnimationFrame(pas);
  };
  requestAnimationFrame(pas);
}

const pas = (d) => { arrete(); va(etat.k + d); };

function brancheCommandes() {
  for (const [id, svg] of Object.entries(ICONES)) $(id).innerHTML = svg;
  $('debut').onclick = () => { arrete(); va(0); };
  $('fin').onclick = () => { arrete(); va(etat.total - 1); };
  $('moins').onclick = () => pas(-1);
  $('plus').onclick = () => pas(1);
  $('lettre-moins').onclick = () => sauteLettre(-1);
  $('lettre-plus').onclick = () => sauteLettre(1);
  $('joue').onclick = () => (etat.lecture ? arrete() : joue());
  $('curseur').oninput = (e) => { arrete(); va(Number(e.target.value)); };
  $('numero').onchange = (e) => { arrete(); va(Number(e.target.value) - 1); };
  const redessine = () => { if (etat.images.length) dessine(etat.k); };
  $('c-construction').onchange = (e) => { etat.construction = e.target.checked; redessine(); };
  $('c-tangentes').onchange = (e) => { etat.tangentes = e.target.checked; redessine(); };
  $('c-points').onchange = (e) => { etat.points = e.target.checked; redessine(); };
  $('c-maillage').onchange = (e) => { etat.maillage = e.target.checked; redessine(); };
  $('c-etude').onchange = (e) => { etat.etude = e.target.checked; metsAJourOptions(); etat.reprise = etat.k; lance(etat.mot); };   // le journal et les plans w : recalcule le film
  const relanceOrdre = () => { $('graine').disabled = etat.ordre === 'naturel'; etat.reprise = null; lance(etat.mot); };
  $('ordre-mode').onchange = (e) => { etat.ordre = e.target.value; relanceOrdre(); };
  $('graine').onchange = (e) => { etat.graine = Math.max(0, Math.floor(Number(e.target.value)) || 0); relanceOrdre(); };
  $('tirage').onclick = () => {   // un nouveau tirage : une nouvelle graine (le mode naturel passe aux morceaux)
    if (etat.ordre === 'naturel') { etat.ordre = 'morceaux'; $('ordre-mode').value = 'morceaux'; }
    etat.graine = Math.floor(Math.random() * 1000000); $('graine').value = String(etat.graine); relanceOrdre();
  };
  $('libre-zero').onclick = () => { if (etat.film === 'libre') lanceLibre(); };
  $('libre-n').onchange = () => { if (etat.film === 'libre') lanceLibre(); };
  $('c-morph').onchange = (e) => { etat.morph = e.target.checked; redessine(); };
  $('c-marqueurs').onchange = (e) => { etat.marqueurs = e.target.checked; redessine(); };
  $('c-plein').onchange = (e) => { etat.plein = e.target.checked; redessine(); };
  $('c-pointille').onchange = (e) => { etat.pointille = e.target.checked; redessine(); };
  $('film').onchange = (e) => { etat.film = e.target.value; etat.reprise = null; if (etat.precalcule) { $('c-raccord-maillage').checked = true; choisitRaccord('maillage', false); } metsAJourOptions(); lance(etat.mot); };   // lacets conformes ou triangulation
  $('c-detendu').onchange = (e) => { etat.detendu = e.target.checked; metsAJourOptions(); etat.reprise = etat.k; lance(etat.mot); };
  $('c-tendu').onchange = (e) => { etat.tendu = e.target.checked; etat.reprise = etat.k; lance(etat.mot); };   // le chemin tendu des demi-tours
  $('c-marge').onchange = (e) => { etat.marge = e.target.checked; etat.reprise = etat.k; lance(etat.mot); };   // la marge élargie autour des autres trous
  $('c-ralenti').onchange = (e) => { etat.ralenti = e.target.checked; etat.reprise = etat.k; lance(etat.mot); };   // le ralenti du demi-tour
  $('s-croisement').onchange = (e) => { etat.croisement = e.target.value; etat.reprise = etat.k; lance(etat.mot); };   // la distance des trous qui se croisent
  $('s-brins').onchange = (e) => { etat.brins = e.target.value; etat.reprise = etat.k; lance(etat.mot); };   // l'écart des brins
  $('c-bissect').onchange = (e) => { etat.bissect = e.target.checked; etat.reprise = etat.k; lance(etat.mot); };   // essai : les bissectrices des angles obtus
  $('c-traversees').onchange = (e) => { etat.traversees = e.target.checked; etat.reprise = etat.k; lance(etat.mot); };   // essai : les retournements par traversées
  $('c-adapte').onchange = (e) => { etat.adapte = e.target.checked; etat.reprise = etat.k; lance(etat.mot); };   // essai : la tension à écart adapté
  $('c-locale').onchange = (e) => { etat.locale = e.target.checked; metsAJourOptions(); etat.reprise = etat.k; lance(etat.mot); };   // essai : la détente locale   // la détente du raccord (Detente), calculée par la page
  $('c-fantomes').onchange = (e) => { etat.fantomes = e.target.checked; redessine(); };
  // les essais artistiques : un autre dessin des mêmes images, sans nouveau calcul
  $('s-style').onchange = (e) => {
    etat.style = e.target.value;
    if (!etat.titreTouche) { etat.titre = TITRES_PAR_DEFAUT[etat.style] || ''; $('c-titre').value = etat.titre; }   // le titre du style
    metsAJourOptions(); redessine();
    if (!etat.sensChoisi) changeSensBanc(etat.style === 'classique' ? 'nouer' : 'denouer-nouer');   // le défaut des films « arty »
  };
  $('s-sens').onchange = (e) => { etat.sensChoisi = true; changeSensBanc(e.target.value); };
  $('s-denoue').onchange = (e) => { $('c-denoue').value = e.target.value; $('c-denoue').dataset.touche = '1'; metsAJourDenoue(); if (etat.denoue) lance(etat.mot); };
  $('c-denoue').onchange = () => { $('c-denoue').dataset.touche = '1'; metsAJourDenoue(); if (etat.denoue) lance(etat.mot); };
  $('s-format').onchange = (e) => { etat.format = e.target.value; metsAJourOptions(); redessine(); };   // la fenêtre montre l'aperçu du format
  $('c-titre').oninput = (e) => { etat.titre = e.target.value; etat.titreTouche = true; redessine(); };
  $('s-codec').onchange = (e) => { etat.codec = e.target.value; };
  $('s-jeu').onchange = (e) => { etat.jeu = e.target.value; redessine(); };
  $('s-grain').onchange = (e) => { etat.grain = e.target.value; redessine(); };
  $('b-gif').onclick = async () => {   // le film en GIF animé (ASCII art ou pixel art), une fois tout le film calculé
    if (!etat.images.length || $('etat-calcul').querySelector('progress')) { $('note-style').textContent = 'attends la fin du calcul du film'; return; }
    const raison = Styles.empechement(etat.style, etat.images[0], etat.mot);   // les mêmes limites que la fenêtre
    if (raison) { $('note-style').textContent = raison + ' : pas de GIF'; return; }
    const b = $('b-gif');
    b.disabled = true;
    try {
      const fabrique = etat.style === 'ascii' ? Styles.gifAscii : Styles.gifPixels;
      const seq = sequenceEtPositions();
      const blob = await fabrique(seq.images, etat.vue, { grain: etat.grain, jeu: etat.jeu, vertical: etat.format === 'vertical',
        bandeaux: etat.format === 'vertical', titre: etat.titre, lettresJouees: etat.joues.lettres, couleursJouees: etat.joues.couleurs, positions: seq.positions }, etat.ips, (k, n) => {
        $('note-style').textContent = `GIF : ${Math.round(100 * k / n)} %`;
        return new Promise((r) => setTimeout(r, 0));
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (etat.style === 'ascii' ? 'ascii_' : 'pixel_') + (etat.mot.join('_') || 'vide') + suffixeDExport() + '.gif';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      $('note-style').textContent = `GIF : ${etat.images.length} images, ${(blob.size / 1e6).toFixed(1)} Mo`;
    } catch (e) { $('note-style').textContent = 'GIF : échec (' + e.message + ')'; }
    b.disabled = false;
  };
  $('b-mp4').onclick = async () => {   // le film en vidéo MP4 (AV1), comme l'export de la page publique
    if (!etat.images.length || $('etat-calcul').querySelector('progress')) { $('note-style').textContent = 'attends la fin du calcul du film'; return; }
    const raison = Styles.empechement(etat.style, etat.images[0], etat.mot);
    if (raison) { $('note-style').textContent = raison + ' : pas de vidéo'; return; }
    const b = $('b-mp4');
    b.disabled = true;
    try {
      const nom = { ascii: 'ascii', pixels: 'pixel', mosaique: 'mosaique', pointillisme: 'seurat', feutre: 'feutre', laine: 'laine', bulles: 'bulles', allumettes: 'allumettes', perles: 'perles', chainettes: 'chainettes', neon: 'neon', oscilloscope: 'oscilloscope', circuit: 'circuit', vannerie: 'vannerie', vitrail: 'vitrail', aquarelle: 'aquarelle', led: 'led', pointcroix: 'pointcroix' }[etat.style];
      const titre = etat.composite ? (etat.composite.v.concat(etat.composite.w)).map(nomLettre).join('') : titreDuSens(etat.mot, etat.sens, (m) => m.map(nomLettre).join(''));
      const seq = sequenceEtPositions();
      const blob = await Styles.mp4(seq.images, etat.style, etat.vue, { grain: etat.grain, jeu: etat.jeu, vertical: etat.format === 'vertical', codec: etat.codec, programme: true,
        bandeaux: etat.format === 'vertical', titre: etat.titre, lettresJouees: etat.joues.lettres, couleursJouees: etat.joues.couleurs, positions: seq.positions,
        commentaire: `Ardoise à tresse, banc d'essai : ${titre} (${nom})` }, etat.ips, (k, n) => {
        $('note-style').textContent = `MP4 : ${Math.round(100 * k / n)} %`;
        return new Promise((r) => setTimeout(r, 0));
      });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nom + '_' + (etat.mot.join('_') || 'vide') + suffixeDExport() + '.mp4';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      $('note-style').textContent = `MP4 : ${etat.images.length} images, ${(blob.size / 1e6).toFixed(1)} Mo`;
    } catch (e) { $('note-style').textContent = 'MP4 : échec (' + e.message + ')'; }
    b.disabled = false;
    dessine(etat.k);
  };
  $('b-copie-ascii').onclick = () => {
    const t = Styles.texte();
    if (navigator.clipboard && t) navigator.clipboard.writeText(t).then(() => { $('note-style').textContent = 'texte copié'; }, () => { $('note-style').textContent = 'copie refusée par le navigateur'; });
  };
  // l'algorithme du raccord des lacets conformes : un seul à la fois (boutons radio)
  document.querySelectorAll('input[name=raccord]').forEach((r) => { r.onchange = () => { if (r.checked) choisitRaccord(r.value); }; });
  $('vitesse').onchange = (e) => { etat.ips = Number(e.target.value); };
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input[type=text], input[type=number], select') || etat.images.length < 2) return;
    if (e.key === 'ArrowRight') { e.shiftKey ? sauteLettre(1) : pas(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { e.shiftKey ? sauteLettre(-1) : pas(-1); e.preventDefault(); }
    else if (e.key === 'Home') { arrete(); va(0); e.preventDefault(); }
    else if (e.key === 'End') { arrete(); va(etat.total - 1); e.preventDefault(); }
    else if (e.key === ' ') { etat.lecture ? arrete() : joue(); e.preventDefault(); }
  });
}

// ---------------------------------------------------------------- le calcul

function efface() {
  const ctx = toile.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, toile.width, toile.height);
}

// Les films précalculés en Python, un fichier JSON par mot : regions/ (essai_regions.py exporte : le raccord par régions).
// Ils remplacent le calcul du film.
const PRECALCULES = ['regions'];
const fichierPrecalcule = (mot, sorte) => sorte + '/' + mot.join('_') + '.json';

// Les cases d'options et ce qui les rend disponibles. Le groupe « Dessin » (construction, points, fantômes, tangentes) l'est dans tous les
// films. Les autres dépendent du film et des autres choix : la détente, des films qui en ont une ; les essais du raccord des lacets conformes
// s'excluent (un seul compte, voir calcule) ; « locale » demande « détendu » ; le groupe de l'essai « pur » ne se montre qu'avec lui.
const CASES_OPTIONS = ['c-construction', 'c-points', 'c-fantomes', 'c-tangentes', 'c-detendu', 'c-locale', 'c-maillage', 'c-etude',
  'c-raccord-maillage', 'c-souple', 'c-satellites', 'c-sans-maillage', 'c-libre', 'c-pur', 'c-regions', 'c-morph', 'c-marqueurs', 'c-plein', 'c-pointille'];
const ALGORITHMES = ['c-raccord-maillage', 'c-souple', 'c-satellites', 'c-sans-maillage', 'c-libre', 'c-pur', 'c-regions'];

// Le choix de l'algorithme du raccord (bouton radio de valeur [valeur]) ; [relance] : recalculer le film.
function choisitRaccord(valeur, relance = true) {
  etat.souple = valeur === 'souple'; etat.satellites = valeur === 'satellites'; etat.sansMaillage = valeur === 'sans-maillage'; etat.libre = valeur === 'libre';
  // l'essai « pur » : tangentes, points et fantômes sont sans objet pour de simples arcs de cercle (on peut les recocher)
  if (valeur === 'pur' && !etat.pur) ['tangentes', 'points', 'fantomes'].forEach((n) => { etat[n] = false; $('c-' + n).checked = false; });
  etat.pur = valeur === 'pur';
  etat.precalcule = valeur === 'regions' ? 'regions' : null;
  metsAJourOptions();
  if (relance) { etat.reprise = etat.k; lance(etat.mot); }
}
const FILMS_DETENDUS = ['conforme', 'triangulation', 'diagramme', 'suffixes_anime'];

// L'essai du raccord en cours (le premier dans l'ordre où calcule choisit le mode), ou null.
function essaiEnCours() {
  if (etat.film !== 'conforme') return null;
  return etat.pur ? 'pur' : etat.souple ? 'souple' : etat.sansMaillage ? 'sans maillage' : etat.satellites ? 'satellites' : etat.libre ? 'arcs libres' : null;
}

// Pourquoi la case [id] ne joue pas dans l'état présent ('' : elle joue).
function indisponible(id) {
  const conf = etat.film === 'conforme', essai = essaiEnCours();
  if (['c-construction', 'c-points', 'c-fantomes', 'c-tangentes'].includes(id)) return '';
  if (id === 'c-detendu') {
    if (!FILMS_DETENDUS.includes(etat.film)) return 'pas de détente dans ce film';
    return essai && essai !== 'pur' ? `ne joue pas avec l'essai « ${essai} »` : '';
  }
  if (!conf) return 'lacets conformes seulement';
  if (id === 'c-locale') {
    if (essai) return `ne joue pas avec l'essai « ${essai} »`;
    return etat.detendu ? '' : 'avec « détendu » seulement';
  }
  if (id === 'c-maillage') return etat.pur ? 'pas de maillage dans l\'essai « pur »' : etat.souple ? 'pas de maillage dans le raccord souple' : '';
  if (id === 'c-etude') return etat.pur ? 'ne joue pas dans l\'essai « pur »' : '';
  if (ALGORITHMES.includes(id)) return '';
  return etat.pur ? '' : 'seulement avec l\'essai « pur »';   // transformation, marqueurs, plein, pointillé
}

// L'option d'écart des brins (menu « brins ») en suffixe du mode : _brinsserre, _brinslarge, ou rien.
const jetonBrins = () => (etat.brins && etat.brins !== 'moyen' ? '_brins' + etat.brins : '') + (etat.bissect ? '_bissect' : '') + (etat.traversees ? '_traversees' : '') + (etat.adapte ? '_adapte' : '');

function metsAJourOptions() {
  $('s-jeu').closest('label').hidden = $('b-copie-ascii').hidden = etat.style !== 'ascii';
  $('s-grain').closest('label').hidden = !['ascii', 'pixels', 'mosaique', 'bulles', 'allumettes', 'perles', 'chainettes', 'neon', 'oscilloscope', 'circuit', 'vannerie', 'vitrail', 'aquarelle', 'led', 'pointcroix'].includes(etat.style);   // (les autres n'ont qu'un grain)
  $('s-format').closest('label').hidden = etat.style === 'classique';
  $('c-titre').closest('label').hidden = !(etat.style !== 'classique' && etat.format === 'vertical');
  $('s-codec').closest('label').hidden = etat.style === 'classique';
  $('b-gif').hidden = !['ascii', 'pixels'].includes(etat.style);
  $('b-mp4').hidden = !['ascii', 'pixels', 'mosaique', 'pointillisme', 'feutre', 'laine', 'bulles', 'allumettes', 'perles', 'chainettes', 'neon', 'oscilloscope', 'circuit', 'vannerie', 'vitrail', 'aquarelle', 'led', 'pointcroix'].includes(etat.style);
  $('reglages-retractation').hidden = etat.film !== 'retractation';
  CASES_OPTIONS.forEach((id) => {
    if (id === 'c-regions') return;
    const raison = indisponible(id), l = $(id).closest('label');
    $(id).disabled = !!raison;
    l.title = raison ? 'indisponible : ' + raison : l.dataset.titre || '';
    l.classList.toggle('indisponible', !!raison);
  });
  $('groupe-pur').hidden = !!indisponible('c-morph');
  // les deux groupes des lacets conformes ne se montrent qu'avec eux ; celui de la détente, que si l'une de ses cases joue
  $('groupe-infos').hidden = $('groupe-raccord').hidden = etat.film !== 'conforme';
  $('groupe-detente').hidden = !!indisponible('c-detendu') && !!indisponible('c-locale');
  $('groupe-demitours').hidden = etat.film !== 'suffixes_anime';
  $('groupe-brins').hidden = !['suffixes_anime', 'triangulation', 'triangulation_envers'].includes(etat.film);
  // le journal et la projection (plans w, chronologie) : seulement si la case « projection » est cochée et joue
  if (!etat.etude || indisponible('c-etude')) { $('projection').hidden = true; $('journal').hidden = true; }
  const r = indisponible('c-regions');
  $('c-regions').closest('label').classList.toggle('indisponible', !!r);
  if (r) PRECALCULES.forEach((sorte) => { $('c-' + sorte).disabled = true; });
  else verifiePrecalcules(etat.mot);
}

function verifiePrecalcules(mot) {
  if (etat.film !== 'conforme') return;   // les films précalculés sont des lacets conformes
  PRECALCULES.forEach((sorte) => {
    $('c-' + sorte).disabled = true;
    fetch(fichierPrecalcule(mot, sorte), { method: 'HEAD' }).then((r) => {
      if (r.ok && etat.mot.join(' ') === mot.join(' ')) $('c-' + sorte).disabled = false;
    }).catch(() => {});
  });
}

// La durée d'un calcul, en secondes ou en minutes et secondes.
const duree = (s) => (s < 60 ? `${s.toFixed(1).replace('.', ',')} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`);

// [secondes] : la durée du calcul du film (absente pour les films précalculés).
// Le nom d'un fichier exporté : le sens (s'il n'est pas « nouer ») et le format vertical.
// Le titre par défaut de chaque style, en format vertical (la chambre à bulles prend « Particules » si « Chambre à bulles » ne tient pas).
const TITRES_PAR_DEFAUT = { mosaique: 'Mosaïque', ascii: 'ASCII', pixels: 'Pixel', pointillisme: 'Seurat', feutre: 'Cahier', laine: 'Couturière',
  bulles: 'Chambre à bulles', allumettes: 'Allumettes', perles: 'Perles', chainettes: 'Bijouterie', neon: 'Néon', oscilloscope: 'Oscilloscope',
  circuit: 'Circuit imprimé', vannerie: 'Vannerie', vitrail: 'Vitrail', aquarelle: 'Aquarelle', led: 'Afficheur', pointcroix: 'Point de croix' };

const suffixeDExport = () => (etat.sens !== 'nouer' ? '_' + etat.sens : '') + (etat.format === 'vertical' ? '_vertical' : '');

// Range les images dans l'ordre du sens de lecture (rien n'est recalculé : etat.calcul garde l'ordre du calcul).
function appliqueSensBanc() {
  if (!etat.calcul) return;
  etat.ordre = ordreDesImages(etat.calcul.length, etat.sens);
  etat.images = etat.ordre.map((i) => etat.calcul[i]);
  etat.total = etat.images.length;
  etat.joues = etat.chapitresCalcul ? lettresJouees(etat.ordre, etat.chapitresCalcul, etat.lettresCalcul) : { lettres: [], chapitres: [] };
  etat.joues.couleurs = couleursDesGenerateurs();
}

// Pour chaque lettre jouée σᵢ^ε, le lacet (son indice, donc sa couleur) dont la pointe entoure le trou qui passe au-dessus pendant le
// demi-tour : σᵢ fait tourner la paire dans le sens horaire à l'écran (y vers le bas), le trou de gauche (place i) passe au-dessus ; σᵢ⁻¹,
// celui de droite (place i + 1). L'état avant la lettre est la tresse du départ du film suivie des lettres déjà jouées ; dans cet état,
// l'image du générateur x_j est un conjugué u x_m u⁻¹ : la lettre du milieu m est la place du trou qu'entoure la pointe du lacet j.
function couleursDesGenerateurs() {
  const L = etat.joues.lettres;
  if (!L.length || typeof ardoise === 'undefined') return [];
  const depart = etat.composite ? etat.composite.w : ['denouer', 'denouer-nouer'].includes(etat.sens) ? etat.mot : [];
  const couleurs = [];
  let tresse = depart.slice();
  for (const k of L) {
    const r = tresse.length ? ardoise.analyse(tresse) : null;
    const places = r && !r.erreur ? r.fn.map((m) => m[(m.length - 1) >> 1]) : [];
    const dessus = k > 0 ? Math.abs(k) : Math.abs(k) + 1;
    const j = places.indexOf(dessus);
    couleurs.push(j >= 0 ? j : dessus - 1);   // un trou que la tresse n'a jamais déplacé : le lacet de même numéro
    tresse = tresse.concat([k]);
  }
  return couleurs;
}

// La position (réelle) de la lettre jouée à la position k du film : j + la fraction déjà faite de la lettre j (le défilement des générateurs).
function positionDeLettre(k) {
  const c = etat.joues.chapitres, L = etat.joues.lettres.length;
  if (!L) return 0;
  let j = 0;
  while (j + 1 < L && c[j + 1] <= k) j++;
  return j + Math.min(1, Math.max(0, (k - c[j]) / Math.max(1, c[j + 1] - c[j])));
}

// Un autre sens : le film reprend à son début dans le nouvel ordre.
function changeSensBanc(sens) {
  const recalcule = (sens === 'autrement') !== (etat.sens === 'autrement');
  etat.sens = sens;
  $('s-sens').value = sens;
  metsAJourDenoue();
  if (recalcule && etat.mot) { etat.reprise = null; lance(etat.mot); return; }
  if (!etat.calcul || $('etat-calcul').querySelector('progress')) return;   // pas encore de film : le sens servira à sa fin
  arrete();
  appliqueSensBanc();
  $('curseur').max = String(etat.total - 1);
  $('numero').max = String(etat.total);
  va(0);
}

// Les images d'un export, dans l'ordre du sens et avec ses pauses (une image répétée par pause : longue sur le méandre complet, courte sur
// l'identité), comme l'export de la page.
function sequenceDExport() { return sequenceEtPositions().images; }

// La même séquence, avec pour chaque image sa position dans l'ordre joué (pour le défilement des générateurs de la mosaïque).
function sequenceEtPositions() {
  const calcul = etat.calcul || etat.images;
  const ordre = etat.ordre || calcul.map((_, i) => i);
  const ms = Math.round(1000 / etat.ips), n = calcul.length;
  const images = [], positions = [];
  ordre.forEach((i, p) => {
    const fois = i === n - 1 ? Math.max(1, Math.round(1500 / ms)) : i === 0 ? Math.max(1, Math.round(500 / ms)) : 1;
    for (let r = 0; r < fois; r++) { images.push(calcul[i]); positions.push(positionDeLettre(p)); }
  });
  return { images, positions };
}

function termine(message, secondes) {
  etat.calcul = etat.images;
  Styles.identifieLesTrous(etat.calcul);   // l'identité de chaque trou, suivie dans l'ordre du calcul (la couleur d'une pierre ne change pas quand deux trous s'échangent)
  if (!etat.composite) {   // un film ordinaire : ses lettres sont celles du mot, ses débuts de lettre ceux que donne OCaml (image 0)
    etat.lettresCalcul = etat.mot.slice();
    const c = etat.calcul[0] && etat.calcul[0].chapitres;
    etat.chapitresCalcul = c && c.length === etat.mot.length + 1 ? Array.from(c, Math.round) : null;
  }
  appliqueSensBanc();
  etat.total = etat.images.length;
  etat.vue = calculeVue(etat.images);
  // un message de succès (« les méandres sont égaux ») n'est pas un avertissement : pas d'orange
  const temps = secondes !== undefined ? `<span class="chrono">calculé en ${duree(secondes)}</span>` : '';
  $('etat-calcul').innerHTML = temps + (message ? `<span class="${/les méandres sont égaux/.test(message) ? 'ok' : 'attention'}">${message}</span>` : '');
  $('curseur').max = String(etat.total - 1);
  $('numero').max = String(etat.total);
  $('commandes').hidden = false;
  const demande = new URLSearchParams(location.search).get('image');   // ?image=N : s'ouvre sur l'image N (captures)
  va(etat.reprise !== null ? etat.reprise : demande ? Number(demande) - 1 : 0);
  etat.reprise = null;
  lanceTemoin();
}

// ---------------------------------------------------------------- le méandre témoin

// Le mot écrit par le mouvement des trous (film « rétractation ») est dessiné à côté par la méthode conforme, avec le même timing : la lettre j s'achève à l'image
// du film où elle s'écrit (image 0 : les lettres sont des paires [image, lettre]) ; entre deux lettres, la lettre suivante avance de façon linéaire.
function arreteTemoin() {
  if (etat.temoin && etat.temoin.travailleur) etat.temoin.travailleur.terminate();
  if (etat.temoinPool) { etat.temoinPool.forEach((w) => w.terminate()); etat.temoinPool = null; temoinRappels.clear(); }
  etat.curseurs = null;
  etat.libre = null;
  etat.temoin = null;
  $('temoin').hidden = true;
}

function lanceTemoin() {
  if (etat.ordre && etat.sens !== 'nouer') return;   // le méandre témoin suit l'ordre du calcul : seulement en « nouer »
  const lettres = etat.film === 'retractation' && etat.images[0] && etat.images[0].lettres;
  if (!lettres || !lettres.length) return;
  const mot = [];
  for (let j = 1; j < lettres.length; j += 2) mot.push(lettres[j]);
  $('temoin').hidden = false;
  $('temoin-mot').textContent = '';
  efface2(toileTemoin);
  $('temoin-etat').innerHTML = '<progress max="1" value="0"></progress><span>calcul du témoin…</span>';
  let w;
  try { w = new Worker('../../web/travail.js?v=' + Date.now()); } catch (e) { return; }
  const t = { travailleur: w, images: [], vue: null, fini: false, mot };
  etat.temoin = t;
  w.onmessage = (e) => {
    const d = e.data;
    if (etat.temoin !== t) return;
    if (d.type === 'image') {
      t.images.push(d.image);
      const barre = $('temoin-etat').querySelector('progress');
      if (barre) { barre.value = (d.k + 1) / d.total; $('temoin-etat').querySelector('span').textContent = `calcul du témoin : ${Math.round(100 * (d.k + 1) / d.total)} %`; }
    } else if (d.type === 'fini') {
      if (d.erreur || t.images.length < 2) { $('temoin-etat').innerHTML = `<span class="ko">${d.message || 'témoin indisponible'}</span>`; return; }
      t.fini = true;
      t.vue = calculeVue(t.images);
      $('temoin-etat').innerHTML = '';
      dessineTemoin(etat.k);
    }
  };
  w.postMessage({ mode: 'conforme', mot, sansLimites: true });
}

function efface2(cv) {
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, cv.width, cv.height);
}

// L'image du film conforme du témoin à montrer quand le film de rétractation en est à l'image k : le témoin dessine le mot **en train d'être produit**.
// Avant la première lettre, le dessin de départ ; une lettre commence à s'animer à l'image où elle apparaît (c'est-à-dire où elle s'écrit sous le film)
// et s'achève à l'image où la suivante apparaît (la dernière : à la fin du film). Des lettres écrites à la même image s'enchaînent sans durée.
function imageTemoin(k) {
  const L = etat.images[0].lettres, M = L.length / 2, P = 48;
  let m = 0;   // le nombre de lettres déjà apparues
  while (m < M && L[2 * m] <= k) m++;
  if (m === 0) return 0;
  const debut = L[2 * (m - 1)], fin = m < M ? L[2 * m] : etat.total - 1;
  const u = fin > debut ? Math.min(1, (k - debut) / (fin - debut)) : 1;
  return Math.min(etat.temoin.images.length - 1, Math.round(P * (m - 1 + u)));
}

// Le mot déjà produit (les lettres apparues à l'image k), comme sous le film.
function motProduit(k) {
  const L = etat.images[0].lettres, mots = [];
  for (let j = 0; j + 1 < L.length && L[j] <= k; j += 2) mots.push(nomLettre(L[j + 1]));
  return mots;
}

function dessineTemoin(k) {
  const t = etat.temoin;
  if (!t || !t.fini || !etat.images[0] || !etat.images[0].lettres) return;
  const image = t.images[imageTemoin(k)];
  $('temoin-mot').textContent = motProduit(k).join(' ');   // le mot en train d'être produit
  efface2(toileTemoin);
  const ctx = toileTemoin.getContext('2d');
  const v = t.vue || { s: 1, tx: 0, ty: 0 };
  ctx.setTransform(ECHELLE * v.s, 0, 0, ECHELLE * v.s, ECHELLE * v.tx, ECHELLE * v.ty);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  image.lacets.forEach((p, i) => { ctx.strokeStyle = PALETTE[i % PALETTE.length]; ctx.lineWidth = 3.5; trace(ctx, p); });
  disques(ctx, image.trous, 4, '#000');
  disques(ctx, image.clou, 4, '#000');
}

// ---------------------------------------------------------------- les curseurs : on fait coulisser les trous soi-même

function lanceCurseurs(mot) {
  $('etat-calcul').innerHTML = '<span>préparation des curseurs…</span>';
  $('temoin').hidden = false;
  $('temoin-mot').textContent = '';
  $('temoin-etat').innerHTML = '';
  efface2(toileTemoin);
  let w;
  try { w = new Worker('../../web/travail.js?v=' + Date.now()); } catch (e) { return; }
  const c = { travailleur: w, attente: false, en_attente: {}, glissieres: [], jBout: [], mot };
  etat.travailleur = w;
  etat.curseurs = c;
  etat.fantome = null;
  w.onmessage = (e) => {
    const d = e.data;
    if (etat.curseurs !== c) return;
    if (d.type === 'curseurs-init') {
      c.jBout = d.jBout;
      etat.vue = calculeVue([d.plein]);   // la même vue pour tout : celle du méandre entier
      etat.fantome = d.plein;               // et on le dessine en pâle sous les lacets : on voit où le trou va aller
      construisGlissieres(c);
      montreCurseurs(c, d);
      $('etat-calcul').innerHTML = '';
    } else if (d.type === 'curseurs-etat') {
      c.attente = false;
      montreCurseurs(c, d);
      envoieCurseur(c);
    } else if (d.type === 'fini') {
      $('etat-calcul').innerHTML = `<span class="ko">${d.message || 'curseurs indisponibles'}</span>`;
    }
  };
  w.postMessage({ mode: 'curseurs', mot });
}

function construisGlissieres(c) {
  const liste = $('curseurs-liste');
  liste.textContent = '';
  c.glissieres = c.jBout.map((jb, i) => {
    const ligne = document.createElement('div');
    ligne.className = 'glissiere';
    const pastille = document.createElement('span');
    pastille.className = 'pastille';
    pastille.style.background = PALETTE[i % PALETTE.length];
    const entree = document.createElement('input');
    entree.type = 'range'; entree.min = '0'; entree.max = String(jb); entree.step = '0.01'; entree.value = '0';
    entree.setAttribute('aria-label', `trou du lacet ${i + 1}`);
    if (jb === 0) entree.disabled = true;
    const valeur = document.createElement('span');
    valeur.className = 'valeur';
    valeur.textContent = jb === 0 ? 'aucune rencontre' : `0 / ${jb}`;
    entree.oninput = () => {
      const x = Number(entree.value);   // pas d'aimant : il gênait pour faire glisser un trou depuis le départ
      valeur.textContent = `${Number.isInteger(x) ? x : x.toFixed(2)} / ${jb}`;
      c.en_attente[i] = x;
      envoieCurseur(c);
    };
    ligne.append(pastille, entree, valeur);
    liste.appendChild(ligne);
    return { entree, valeur };
  });
  $('curseurs-zero').onclick = () => { c.en_attente = {}; c.travailleur.postMessage({ type: 'curseurs-zero' }); };
  $('curseurs-plein').onclick = () => { c.en_attente = {}; c.travailleur.postMessage({ type: 'curseurs-plein' }); };
}

// Un message à la fois au worker (la dernière valeur de chaque curseur l'emporte).
function envoieCurseur(c) {
  if (c.attente) return;
  const k = Object.keys(c.en_attente)[0];
  if (k === undefined) return;
  const x = c.en_attente[k];
  delete c.en_attente[k];
  c.attente = true;
  c.travailleur.postMessage({ type: 'curseur', i: Number(k), x });
}

function montreCurseurs(c, d) {
  etat.images = [d.image];
  etat.total = 1;
  etat.k = 0;
  dessine(0);
  d.q.forEach((x, i) => {
    if (!c.glissieres[i]) return;
    if (Math.abs(Number(c.glissieres[i].entree.value) - x) > 1e-6) c.glissieres[i].entree.value = String(x);
    c.glissieres[i].valeur.textContent = c.jBout[i] === 0 ? 'aucune rencontre' : `${Number.isInteger(x) ? x : x.toFixed(2)} / ${c.jBout[i]}`;
  });
  $('curseurs-mot').textContent = 'mot écrit par le mouvement des trous : ' + (d.mot.map(nomLettre).join(' ') || '(rien encore)') + (d.mot.length ? ` (${d.mot.length} lettres)` : '');
  $('curseurs-etat').innerHTML = d.egal === null ? '' : d.egal ? '<span class="ok">tous les trous sont au bout : les méandres sont égaux</span>' : '<span class="attention">tous les trous sont au bout : les méandres diffèrent</span>';
  $('temoin-mot').textContent = d.mot.map(nomLettre).join(' ');
  demandeTemoinCurseurs(c, d.mot);
}

// Le méandre témoin des curseurs : le méandre conforme du mot écrit jusque-là (calculé par un second worker, sans les limites de mots).
// Un petit groupe de workers calcule les méandres du témoin (chaque lettre du film conforme est indépendante des autres) ; chaque appel porte un identifiant, rendu avec la réponse.
const temoinRappels = new Map();
let compteurTemoin = 0;
const NB_TEMOIN = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
function appelTemoin(message, rappel) {
  if (!etat.temoinPool) {
    etat.temoinPool = [];
    for (let k = 0; k < NB_TEMOIN; k++) {
      let w;
      try { w = new Worker('../../web/travail.js?v=' + (window.versionBanc || Date.now())); } catch (e) { etat.temoinPool = null; return false; }
      w.attente = 0;
      w.onmessage = (e) => {
        const d = e.data, r = temoinRappels.get(d.id);
        if (!r) return;
        r(d);
        if (d.type === 'fixe-fini' || d.type === 'lettre') { temoinRappels.delete(d.id); w.attente--; }
      };
      etat.temoinPool.push(w);
    }
  }
  const w = etat.temoinPool.reduce((a, b) => (b.attente < a.attente ? b : a));
  const id = ++compteurTemoin;
  temoinRappels.set(id, rappel);
  w.attente++;
  w.postMessage({ ...message, id, sansLimites: true });
  return true;
}

function demandeTemoinCurseurs(c, mot) {
  clearTimeout(c.minuterieTemoin);
  c.minuterieTemoin = setTimeout(() => {
    if (etat.curseurs !== c) return;
    if (!mot.length) { efface2(toileTemoin); $('temoin-etat').innerHTML = '<span>mot vide : rien à dessiner</span>'; return; }
    $('temoin-etat').innerHTML = '<span>calcul du méandre témoin…</span>';
    appelTemoin({ type: 'fixe', mode: 'conforme', mot }, (d) => {
      if (etat.curseurs !== c) return;
      if (d.type === 'statique') { $('temoin-etat').innerHTML = ''; traceTemoin(d.image, calculeVue([d.image])); }
      else if (d.type === 'fixe-fini' && d.vide) { efface2(toileTemoin); $('temoin-etat').innerHTML = '<span class="attention">méandre non calculé pour ce mot</span>'; }
    });
  }, 120);
}

function traceTemoin(image, v) {
  efface2(toileTemoin);
  const ctx = toileTemoin.getContext('2d');
  ctx.setTransform(ECHELLE * v.s, 0, 0, ECHELLE * v.s, ECHELLE * v.tx, ECHELLE * v.ty);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  image.lacets.forEach((p, i) => { ctx.strokeStyle = PALETTE[i % PALETTE.length]; ctx.lineWidth = 3.5; trace(ctx, p); });
  disques(ctx, image.trous, 4, '#000');
  disques(ctx, image.clou, 4, '#000');
}

// ---------------------------------------------------------------- le mouvement libre : on déplace les trous où on veut

// Les trous sont des points du plan, alignés sur l'axe au départ ; on les attrape et on les déplace sans contrainte de lacets ; lâché, un trou retombe sur l'axe.
// Deux trous voisins selon l'axe qui se croisent écrivent une lettre : σᵢ si celui qui va vers la droite passe au-dessus (le demi-tour horaire de la page), σᵢ⁻¹ au-dessous ;
// une lettre qui défait la précédente l'efface. Le passage est **continu** : tant que le trou n'a pas fini de passer (de dx = +24 à dx = −24 de son voisin), la lettre est « en cours »
// avec une avancée u de 0 à 1, et le méandre témoin montre l'image correspondante du film conforme de cette lettre (calculé à la demande, mis en cache) ; la lettre s'écrit à u = 1.
// Les coordonnées sont celles de l'image de 800 × 800 (le canvas en fait 1600).
const LIBRE = { axe: 400, x0: 160, x1: 640, rayon: 9, distanceMin: 26, prise: 34, demi: 24 };
const PAS_TEMOIN = 24;                 // images par lettre pour le méandre témoin du mouvement libre (assez fin, deux fois plus rapide que 48)
const LETTRES_EN_CACHE = 40;           // au plus : les plus anciennes sont oubliées (mémoire, téléphones)
const temoinLibre = { base: new Map(), lettres: new Map(), file: [], enVol: 0 };   // méandres des mots validés ; images de chaque lettre ; précalculs à faire / en cours

function lanceLibre() {
  const n = Math.max(2, Math.min(6, Number($('libre-n').value) || 3));
  const trous = Array.from({ length: n }, (_, k) => ({ x: LIBRE.x0 + (LIBRE.x1 - LIBRE.x0) * k / (n - 1), y: LIBRE.axe }));
  const l = { n, trous, ordre: trous.map((t, k) => k), mot: [], pend: null, signeCroise: null, prise: null };
  etat.libre = l;
  etat.images = [];
  temoinLibre.base.clear(); temoinLibre.lettres.clear(); temoinLibre.file = []; temoinLibre.enVol = 0;
  $('mot-titre').textContent = '';   // le mot de la page n'est pas utilisé ici
  $('etat-calcul').innerHTML = '';
  $('commandes').hidden = true;
  $('temoin').hidden = false;
  $('temoin-mot').textContent = '';
  $('temoin-etat').innerHTML = '<span>mot vide : rien à dessiner</span>';
  efface2(toileTemoin);
  montreLibre(l);   // et, au départ, le précalcul de toutes les lettres possibles à partir du mot vide
}

function dessineLibre(l) {
  efface2(toile);
  const ctx = toile.getContext('2d');
  ctx.setTransform(ECHELLE, 0, 0, ECHELLE, 0, 0);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#bbb'; ctx.lineWidth = 2;   // l'axe
  ctx.beginPath(); ctx.moveTo(40, LIBRE.axe); ctx.lineTo(760, LIBRE.axe); ctx.stroke();
  l.trous.forEach((t, i) => {
    ctx.fillStyle = PALETTE[i % PALETTE.length];
    ctx.beginPath(); ctx.arc(t.x, t.y, LIBRE.rayon, 0, 2 * Math.PI); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
  });
}

function montreLibre(l) {
  dessineLibre(l);
  const mot = l.mot.map(nomLettre).join(' ');
  const encours = l.pend ? ` · en cours : ${nomLettre(l.pend.signe * (l.pend.j + 1))} (${Math.round(100 * l.pend.u)} %)` : '';
  $('libre-mot').textContent = 'mot écrit par le mouvement des trous : ' + (mot || '(rien encore)') + (l.mot.length ? ` (${l.mot.length} lettres)` : '') + encours;
  $('temoin-mot').textContent = mot;
  majTemoinLibre(l);
}

// Après un déplacement : les paires voisines où se trouve le trou déplacé, l'avancée du passage de chacune ; la plus avancée est « en cours », à u = 1 la lettre s'écrit.
function evalueLibre(l, i) {
  let encore = true;
  while (encore) {
    encore = false;
    const pos = l.ordre.indexOf(i);
    let meilleur = null;
    for (const j of [pos - 1, pos]) {
      if (j < 0 || j + 1 >= l.n) continue;
      const a = l.ordre[j], b = l.ordre[j + 1];
      const dx = l.trous[b].x - l.trous[a].x;   // > 0 : pas encore passé ; < 0 : a est passé à droite de b
      const u = Math.max(0, Math.min(1, 0.5 - dx / (2 * LIBRE.demi)));
      const cle = a + '-' + b;
      const hauteur = l.trous[a].y < l.trous[b].y ? 1 : -1;   // a au-dessus de b : σ
      if (dx <= 0) { if (!l.signeCroise || l.signeCroise.cle !== cle) l.signeCroise = { cle, signe: hauteur }; }   // le côté par lequel on est passé, retenu au croisement
      else if (l.signeCroise && l.signeCroise.cle === cle) l.signeCroise = null;
      const signe = dx <= 0 && l.signeCroise && l.signeCroise.cle === cle ? l.signeCroise.signe : hauteur;
      if (!meilleur || u > meilleur.u) meilleur = { j, u, signe, a, b };
    }
    if (meilleur && meilleur.u >= 1) {   // le passage est fini : la lettre s'écrit
      const lettre = meilleur.signe * (meilleur.j + 1);
      if (l.mot.length && l.mot[l.mot.length - 1] === -lettre) l.mot.pop(); else l.mot.push(lettre);
      l.ordre[meilleur.j] = meilleur.b; l.ordre[meilleur.j + 1] = meilleur.a;
      l.signeCroise = null;
      encore = true;
    } else l.pend = meilleur && meilleur.u > 0 ? meilleur : null;
  }
}

// Le trou i va en (x, y) : en petits pas ; un trou ne peut pas en traverser un autre (distance minimale).
function deplaceLibre(l, i, x, y) {
  l.derniere = i;   // le dernier trou déplacé : ses paires voisines sont précalculées en premier
  const t = l.trous[i], x0 = t.x, y0 = t.y;
  const N = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 4));
  for (let s = 1; s <= N; s++) {
    let px = x0 + (x - x0) * s / N, py = y0 + (y - y0) * s / N;
    px = Math.max(20, Math.min(780, px)); py = Math.max(20, Math.min(780, py));
    l.trous.forEach((u, j) => {   // on repousse le trou qui se rapproche trop d'un autre
      if (j === i) return;
      const d = Math.hypot(px - u.x, py - u.y);
      if (d < LIBRE.distanceMin) { const f = LIBRE.distanceMin / (d || 1e-6); px = d ? u.x + (px - u.x) * f : u.x + LIBRE.distanceMin; py = d ? u.y + (py - u.y) * f : u.y; }
    });
    t.x = px; t.y = py;
    evalueLibre(l, i);
  }
}

// Le méandre témoin du mouvement libre : celui du mot validé, ou l'image du film de la lettre en cours à l'avancée u. Il est **précalculé** : dès qu'un mot est validé, on calcule en
// arrière-plan (groupe de workers, file de priorités) le méandre du mot et les films de toutes les lettres σᵢ et σᵢ⁻¹ des paires voisines, d'abord celles du trou qu'on tient ; et quand un
// passage est avancé (u ≥ 0,25), ceux du mot qui sera validé. Ainsi, quand le trou approche d'un voisin, les images sont déjà là.
function pompeTemoinLibre(l) {
  while (temoinLibre.enVol < NB_TEMOIN && temoinLibre.file.length) {
    if (etat.libre !== l) { temoinLibre.file = []; return; }   // un autre exercice : on abandonne
    const travail = temoinLibre.file.shift();
    temoinLibre.enVol++;
    travail(() => { if (etat.libre === l) { temoinLibre.enVol = Math.max(0, temoinLibre.enVol - 1); pompeTemoinLibre(l); } });
  }
}
function enfileTemoinLibre(l, travail, urgent) {
  if (urgent) temoinLibre.file.unshift(travail); else temoinLibre.file.push(travail);
  pompeTemoinLibre(l);
}

function assureBaseLibre(l, mot, urgent) {
  const cle = mot.join(' ');
  if (!mot.length || temoinLibre.base.has(cle)) return;
  temoinLibre.base.set(cle, null);
  enfileTemoinLibre(l, (fini) => {
    if (!appelTemoin({ type: 'fixe', mode: 'conforme', mot }, (d) => {
      if (d.type === 'statique') { temoinLibre.base.set(cle, d.image); if (etat.libre === l) majTemoinLibre(l); }
      else if (d.type === 'fixe-fini') fini();
    })) fini();
  }, urgent);
}

function assureLettreLibre(l, mot, lettre, urgent) {
  const cle = mot.join(' ') + '|' + lettre;
  const deja = temoinLibre.lettres.get(cle);
  if (deja) return deja;
  const f = { images: new Array(PAS_TEMOIN).fill(null), initial: null, complet: false, vue: null };
  temoinLibre.lettres.set(cle, f);
  if (temoinLibre.lettres.size > LETTRES_EN_CACHE) temoinLibre.lettres.delete(temoinLibre.lettres.keys().next().value);
  enfileTemoinLibre(l, (fini) => {
    if (!appelTemoin({ type: 'lettre', mode: 'conforme', mot: mot.concat([lettre]), k: mot.length, premiere: mot.length === 0, rapide: PAS_TEMOIN }, (d) => {
      if (d.type === 'image') {
        const n = d.k - PAS_TEMOIN * mot.length;
        if (n >= 1 && n <= PAS_TEMOIN) f.images[n - 1] = d.image; else if (d.k === 0) f.initial = d.image;
      } else if (d.type === 'lettre') {
        f.complet = !d.erreur && f.images.every((im) => im);
        if (f.complet) f.vue = calculeVue([mot.length ? temoinLibre.base.get(mot.join(' ')) : f.initial, ...f.images].filter(Boolean));
        fini();
        if (etat.libre === l) majTemoinLibre(l);
      }
    })) fini();
  }, urgent);
  return f;
}

// Précalcule, pour un mot validé, son méandre et les films de toutes les lettres des paires voisines ; celles du trou tenu d'abord.
function prechargeLibre(l, mot, trou, urgent) {
  assureBaseLibre(l, mot, urgent);
  const pos = trou === null || trou === undefined ? -1 : l.ordre.indexOf(trou);
  const paires = Array.from({ length: l.n - 1 }, (_, j) => j).sort((a, b) => Math.min(Math.abs(a - pos), Math.abs(a + 1 - pos)) - Math.min(Math.abs(b - pos), Math.abs(b + 1 - pos)));
  paires.forEach((j) => [1, -1].forEach((sg) => assureLettreLibre(l, mot, sg * (j + 1), urgent && pos >= 0 && (j === pos - 1 || j === pos))));
}

function majTemoinLibre(l) {
  const mot = l.mot.slice(), cleMot = mot.join(' ');
  if (l.dernierMot !== cleMot) { l.dernierMot = cleMot; prechargeLibre(l, mot, l.derniere, true); }   // un nouveau mot (ou le départ) : on précalcule
  if (l.pend && l.pend.u >= 0.25) {   // le passage est avancé : on précalcule déjà pour le mot qui sera validé
    const lettre = l.pend.signe * (l.pend.j + 1);
    const suivant = mot.length && mot[mot.length - 1] === -lettre ? mot.slice(0, -1) : mot.concat([lettre]);
    const cs = suivant.join(' ');
    if (l.predit !== cs) { l.predit = cs; prechargeLibre(l, suivant, l.derniere, false); }
  }
  const base = mot.length ? temoinLibre.base.get(cleMot) || null : null;
  let image = null, vue = null;
  if (l.pend) {
    const f = assureLettreLibre(l, mot, l.pend.signe * (l.pend.j + 1), true);
    if (f.complet) {
      image = f.images[Math.min(PAS_TEMOIN - 1, Math.max(0, Math.round(PAS_TEMOIN * l.pend.u) - 1))];
      vue = f.vue;
    } else image = mot.length ? base : f.initial;
  } else image = base;
  if (image) { $('temoin-etat').innerHTML = ''; traceTemoin(image, vue || calculeVue([image])); }
  else if (!mot.length && !l.pend) { efface2(toileTemoin); $('temoin-etat').innerHTML = '<span>mot vide : rien à dessiner</span>'; }
  else if (l.pend || mot.length) $('temoin-etat').innerHTML = '<span>calcul du méandre témoin…</span>';
}

function pointeLibre(ev) {
  const r = toile.getBoundingClientRect();
  return [((ev.clientX - r.left) / r.width) * 800, ((ev.clientY - r.top) / r.height) * 800];
}

toile.addEventListener('pointerdown', (ev) => {
  const l = etat.libre;
  if (!l || etat.film !== 'libre') return;
  const [x, y] = pointeLibre(ev);
  let i = -1, dmin = LIBRE.prise;
  l.trous.forEach((t, k) => { const d = Math.hypot(t.x - x, t.y - y); if (d < dmin) { dmin = d; i = k; } });
  if (i < 0) return;
  l.prise = i;
  l.repart = (l.repart || 0) + 1;   // on attrape un trou : la répartition en cours s'arrête
  try { toile.setPointerCapture(ev.pointerId); } catch (e) { /* pointeur synthétique ou déjà relâché */ }
  ev.preventDefault();
});
toile.addEventListener('pointermove', (ev) => {
  const l = etat.libre;
  if (!l || l.prise === null || etat.film !== 'libre') return;
  const [x, y] = pointeLibre(ev);
  deplaceLibre(l, l.prise, x, y);
  montreLibre(l);
});
// Quand on lâche un trou, il retombe (ou remonte) verticalement sur l'axe, en 220 ms : il passe par le même calcul que le déplacement (distance minimale, lettres).
function lacheLibre() {
  const l = etat.libre;
  if (!l || l.prise === null) return;
  const i = l.prise, t = l.trous[i], y0 = t.y, debut = performance.now();
  l.prise = null;
  const pas = (maintenant) => {
    if (etat.libre !== l) return;
    const u = Math.min(1, (maintenant - debut) / 220);
    deplaceLibre(l, i, t.x, y0 + (LIBRE.axe - y0) * (1 - (1 - u) * (1 - u)));
    montreLibre(l);
    if (u < 1) requestAnimationFrame(pas); else repartitionLibre(l);   // arrivé sur l'axe : les trous se répartissent à nouveau
  };
  requestAnimationFrame(pas);
}

// Tous les trous sont sur l'axe, dans l'ordre : ils glissent le long de l'axe vers leurs places équitables (même ordre, donc aucune lettre ne s'écrit ni ne s'efface : la combinaison
// convexe de deux suites ordonnées reste ordonnée) ; on n'a plus à les remettre en place à la main. Un nouveau geste interrompt ce glissement.
function repartitionLibre(l) {
  if (l.prise !== null) return;
  const cibles = l.ordre.map((id, k) => LIBRE.x0 + (LIBRE.x1 - LIBRE.x0) * k / (l.n - 1));
  const departs = l.ordre.map((id) => l.trous[id].x);
  if (departs.every((x, k) => Math.abs(x - cibles[k]) < 0.5)) return;
  const jeton = (l.repart = (l.repart || 0) + 1), debut = performance.now();
  const pas = (maintenant) => {
    if (etat.libre !== l || l.repart !== jeton || l.prise !== null) return;
    const u = Math.min(1, (maintenant - debut) / 300), e = 1 - (1 - u) * (1 - u);
    l.ordre.forEach((id, k) => { l.trous[id].x = departs[k] + (cibles[k] - departs[k]) * e; l.trous[id].y = LIBRE.axe; });
    if (u < 1) { dessineLibre(l); requestAnimationFrame(pas); } else montreLibre(l);
  };
  requestAnimationFrame(pas);
}
toile.addEventListener('pointerup', lacheLibre);
toile.addEventListener('pointercancel', lacheLibre);

function chargePrecalcule(mot, sorte) {
  return fetch(fichierPrecalcule(mot, sorte)).then((r) => { if (!r.ok) throw new Error('absent'); return r.json(); }).then((d) => {
    if (etat.mot.join(' ') !== mot.join(' ')) return true;   // le mot a changé entre-temps
    etat.images = d.images.map((im) => ({
      lacets: im.lacets.map((l) => Float32Array.from(l)), trous: Float32Array.from(im.trous), fixes: new Float32Array(0), clou: Float32Array.from(im.clou),
      ecart: 6, brin: 3.5, construction: Float32Array.from(im.construction), opacites: Float32Array.from(im.opacites), ab: im.ab, maillage: new Float32Array(0),
    }));
    const n = d.anomalies.length;
    const nom = sorte === 'regions' ? `raccord par régions (précalculé, fenêtre ${d.fenetre}, rampe ${d.rampe})` : 'film détendu pendant le raccord (précalculé)';
    termine(nom + (n ? ` : ${n} image(s) avec des anomalies (voir essai_${sorte === 'regions' ? 'regions' : 'lissage'}.py)` : ' : aucune anomalie'));
    return true;
  }).catch(() => false);
}

function lance(mot) {
  if (etat.travailleur) etat.travailleur.terminate();
  arreteTemoin();
  arrete();
  etat.mot = mot; etat.images = []; etat.total = 0; etat.k = 0; etat.vue = null; etat.calcul = null; etat.ordre = null; etat.composite = null;
  efface();
  $('commandes').hidden = true;
  $('curseurs').hidden = etat.film !== 'curseurs';
  $('libre').hidden = etat.film !== 'libre';
  toile.classList.toggle('libre', etat.film === 'libre');
  if (etat.film !== 'curseurs') etat.fantome = null;
  $('mot-titre').textContent = mot.map(nomLettre).join(' ');
  $('film-titre').textContent = { conforme: 'Lacets conformes', triangulation: 'Triangulation', diagramme: 'Diagramme de courbes', curseurs: 'Curseurs', libre: 'Mouvement libre', suffixes: 'Images clés des suffixes', suffixes_anime: 'Suffixes animés' }[etat.film] || 'Lacets';
  if (etat.film === 'curseurs') { lanceCurseurs(mot); return; }
  if (etat.film === 'libre') { lanceLibre(); return; }
  if (etat.precalcule) {
    const sorte = etat.precalcule;
    $('etat-calcul').innerHTML = '<span>chargement des images précalculées…</span>';
    chargePrecalcule(mot, sorte).then((ok) => { if (!ok) { $('c-raccord-maillage').checked = true; choisitRaccord('maillage', false); calcule(mot); } });
    return;
  }
  if (etat.sens === 'autrement') { calculeAutrement(mot); return; }
  calcule(mot);
}

// « Dénouer autrement, puis renouer » : le film de v⁻¹ (la même tresse que w) joué à l'envers part du méandre de w et le défait par les
// mouvements de v ; puis le film de w le renoue. Deux calculs, l'un après l'autre ; on les raccorde à l'identité (la première image du film
// de w, la même que la dernière du film retourné, n'est pas répétée).
function calculeAutrement(w) {
  metsAJourDenoue();
  const v = etat.denoue;
  if (!v || !w.length) { $('etat-calcul').innerHTML = '<span class="ko">pas de mot qui dénoue : écris-en un (la même tresse que w⁻¹)</span>'; return; }
  const t0 = performance.now();
  calcule(inverseDuMot(v), (A, dA) => {
    if (dA.erreur || A.length < 2) { $('etat-calcul').innerHTML = `<span class="ko">film de v⁻¹ : ${dA.message || 'indisponible'}</span>`; return; }
    calcule(w, (B, dB) => {
      if (dB.erreur || B.length < 2) { $('etat-calcul').innerHTML = `<span class="ko">film de w : ${dB.message || 'indisponible'}</span>`; return; }
      const nA = A.length;
      const cA = A[0].chapitres ? Array.from(A[0].chapitres, Math.round) : null, cB = B[0].chapitres ? Array.from(B[0].chapitres, Math.round) : null;
      etat.images = A.slice().reverse().concat(B.slice(1));
      etat.lettresCalcul = v.concat(w);
      // les débuts de lettre : ceux de v⁻¹ retournés (ses lettres, jouées à l'envers, sont celles de v), puis ceux de w décalés
      etat.chapitresCalcul = cA && cB && cA.length === v.length + 1 && cB.length === w.length + 1
        ? cA.map((c) => nA - 1 - c).reverse().concat(cB.slice(1).map((c) => nA - 1 + c)) : null;
      etat.composite = { v, w, nA };
      termine([dA.message, dB.message].filter(Boolean).join(' ; '), (performance.now() - t0) / 1000);
    }, 'film de w');
  }, 'film de v⁻¹');
}

// Les candidats pour v (programme.js, vérifiés par l'action sur F_n dans la bibliothèque chargée par la page) et le champ « mot qui dénoue ».
function metsAJourDenoue() {
  const ligne = $('ligne-denoue');
  ligne.hidden = etat.sens !== 'autrement';
  if (etat.sens !== 'autrement' || !etat.mot || !etat.mot.length || typeof ardoise === 'undefined') return;
  const w = etat.mot, cible = JSON.stringify(ardoise.analyse(inverseDuMot(w)));
  const memeTresse = (v) => JSON.stringify(ardoise.analyse(v)) === cible;
  if (etat.motDesCandidats !== w.join(' ')) {
    etat.motDesCandidats = w.join(' ');
    const cand = motsQuiDenouentAutrement(w, memeTresse, 3);
    $('s-denoue').innerHTML = cand.map((v) => `<option value="${v.join(' ')}">${v.map(nomLettre).join('')}</option>`).join('');
    const champ = $('c-denoue');
    const demande = new URLSearchParams(location.search).get('denoue');
    if (!champ.dataset.touche) champ.value = demande && etat.premierDenoue !== false ? demande : (cand[0] ? cand[0].join(' ') : '');
    etat.premierDenoue = false;
  }
  const r = lisMot($('c-denoue').value);
  const ok = !r.erreur && r.mot.length && memeTresse(r.mot);
  etat.denoue = ok ? r.mot : null;
  $('note-denoue').textContent = ok ? `${r.mot.map(nomLettre).join('')} : la même tresse que w⁻¹ ✓` : 'ce mot n\'est pas la même tresse que w⁻¹';
}

// rendu(images, fin) : appelé à la fin avec les images, au lieu de les montrer (deux films enchaînés) ; libelle : ce qui se calcule.
function calcule(mot, rendu = null, libelle = 'calcul') {
  $('etat-calcul').innerHTML = `<progress max="1" value="0"></progress><span>${libelle}…</span>`;
  const recues = rendu ? [] : etat.images;
  const t0 = performance.now();   // le chronomètre du calcul du film
  let w;
  // ?v= : toujours la version du disque (le banc change souvent), pas celle du cache du navigateur
  try { w = new Worker('../../web/travail.js?v=' + Date.now()); } catch (e) {
    $('etat-calcul').innerHTML = '<span class="ko">Ouvre la page par un serveur (python3 -m http.server à la racine du dépôt), pas en file://.</span>';
    return;
  }
  etat.travailleur = w;
  w.onerror = () => { $('etat-calcul').innerHTML = '<span class="ko">le calcul a échoué (web/ardoise_lib.js introuvable ? voir web/construit.sh)</span>'; };
  w.onmessage = (e) => {
    const d = e.data;
    if (d.type === 'image') {
      recues.push(d.image);
      if (!rendu) etat.total = d.total;
      const barre = $('etat-calcul').querySelector('progress');
      // les suffixes animés : le nombre d'images n'est connu qu'à la fin, la progression se compte en lettres
      const frac = etat.film === 'suffixes_anime' && d.image.lettre !== undefined ? (d.image.lettre - 1 + d.image.pas / Math.max(1, d.image.nb)) / etat.mot.length : (d.k + 1) / d.total;
      if (barre) { barre.value = Math.max(0, Math.min(1, frac)); $('etat-calcul').querySelector('span').textContent = `${libelle} : ${Math.round(100 * Math.max(0, Math.min(1, frac)))} % (${duree((performance.now() - t0) / 1000)})`; }
      if (d.k === 0 && !rendu) { etat.vue = null; dessine(0); }
    } else if (d.type === 'fini' && rendu) {
      rendu(recues, d);
    } else if (d.type === 'fini') {
      if (d.erreur || etat.images.length < 2) { $('etat-calcul').innerHTML = `<span class="ko">${d.message || 'film indisponible'}</span>`; return; }
      termine(d.message, (performance.now() - t0) / 1000);
    }
  };
  if (etat.film !== 'conforme') { w.postMessage({ mode: (etat.film === 'triangulation_envers' || etat.film.startsWith('triangulation_cordes') || etat.film === 'retractation' || etat.film === 'suffixes') ? etat.film + (etat.film === 'triangulation_envers' ? jetonBrins() : '') : etat.film === 'suffixes_anime' ? 'suffixes_anime' + (etat.tendu === false ? '_entier' : '') + (etat.marge ? '_marge' : '') + (etat.ralenti === false ? '_vif' : '') + (etat.croisement && etat.croisement !== 'moyen' ? '_crois' + etat.croisement : '') + jetonBrins() + (etat.detendu ? '_detendu' : '') : etat.film + (etat.film === 'triangulation' ? jetonBrins() : '') + (etat.detendu ? '_detendu' : ''), mot, graine: etat.film === 'retractation' && etat.ordre !== 'naturel' ? etat.graine : undefined, ordre: etat.ordre }); return; }   // triangulation, diagramme ; graine : l'ordre de la rétractation
  w.postMessage({ mode: (etat.pur ? (etat.detendu ? 'conforme_pur_detendu' : 'conforme_pur') : etat.souple ? 'conforme_souple' : etat.sansMaillage ? 'conforme_sans_maillage' : etat.satellites ? 'conforme_satellites' : etat.libre ? 'conforme_libre' : etat.detendu ? (etat.locale ? 'conforme_detendu_local' : 'conforme_detendu') : 'conforme') + (etat.etude && !etat.pur ? '+etude' : ''), mot });   // libre : les arcs ne passent plus par les fantômes (voir Raccord.lignes ~sans_fantomes)
}

let motCourant = null;

function miseAJour(texte) {
  const r = lisMot(texte);
  const erreur = $('erreur');
  if (r.erreur) { erreur.textContent = r.erreur; erreur.hidden = false; return; }
  erreur.hidden = true;
  if (r.mot.length === 0) return;
  const cle = r.mot.join(' ');
  document.querySelectorAll('.exemple').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mot === cle)));
  if (cle === motCourant) return;
  motCourant = cle;
  verifiePrecalcules(r.mot);
  try { history.replaceState(null, '', '#' + encodeURIComponent(cle)); } catch (e) { /* file:// */ }
  lance(r.mot);
}

window.addEventListener('DOMContentLoaded', () => {
  $('limites').innerHTML = `Limites de ce film : <b>${MAX_BRINS} brins</b> et <b>${MAX_LETTRES} lettres</b>.`;
  const champ = $('mot');
  EXEMPLES.forEach((e) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'exemple'; b.dataset.mot = e.mot.join(' '); b.title = e.mot.join(' ');
    b.innerHTML = `<span class="nom">${e.nom}</span><span class="legende">${e.legende}</span>`;
    b.onclick = () => { champ.value = e.mot.join(' '); miseAJour(champ.value); };
    $('exemples').appendChild(b);
  });
  if (new URLSearchParams(location.search).has('maillage')) { etat.maillage = true; $('c-maillage').checked = true; }   // ?maillage : arêtes du maillage au départ (captures)
  if (new URLSearchParams(location.search).has('sansmaillage')) { etat.sansMaillage = true; $('c-sans-maillage').checked = true; }   // ?sansmaillage (captures)
  if (new URLSearchParams(location.search).has('pur')) { etat.pur = true; $('c-pur').checked = true; ['tangentes', 'points', 'fantomes'].forEach((n) => { etat[n] = false; $('c-' + n).checked = false; }); }   // ?pur (captures)
  if (new URLSearchParams(location.search).has('souple')) { etat.souple = true; $('c-souple').checked = true; }   // ?souple : le raccord souple
  if (new URLSearchParams(location.search).has('satellites')) { etat.satellites = true; $('c-satellites').checked = true; }   // ?satellites (captures)
  if (new URLSearchParams(location.search).has('sansprojection')) { etat.etude = false; $('c-etude').checked = false; }   // ?sansprojection (captures)
  if (new URLSearchParams(location.search).has('libre')) { etat.libre = true; $('c-libre').checked = true; }   // ?libre : les arcs libres au départ (captures)
  PRECALCULES.forEach((sorte) => { if (new URLSearchParams(location.search).has(sorte)) { etat.precalcule = sorte; $('c-' + sorte).checked = true; } });   // ?regions : un film précalculé au départ (captures)
  ['triangulation', 'diagramme'].forEach((f) => { if (new URLSearchParams(location.search).has(f)) { etat.film = f; $('film').value = f; } });   // ?triangulation, ?diagramme (captures)
  if (new URLSearchParams(location.search).has('triangulation')) { etat.film = 'triangulation'; $('film').value = 'triangulation'; }   // ?triangulation : le film de la triangulation
  if (new URLSearchParams(location.search).has('envers')) { etat.film = 'triangulation_envers'; $('film').value = 'triangulation_envers'; }   // ?envers : le film de la triangulation à l'envers
  if (new URLSearchParams(location.search).has('cordes')) { etat.film = 'triangulation_cordes'; $('film').value = 'triangulation_cordes'; }   // ?cordes : le film des cordes sur chevilles
  if (new URLSearchParams(location.search).has('cordeslocales')) { etat.film = 'triangulation_cordes_locale'; $('film').value = 'triangulation_cordes_locale'; }   // ?cordeslocales : tension locale
  { const q = new URLSearchParams(location.search);   // ?graine=N&ordre=entiers|morceaux : l'ordre de la rétractation (captures)
    if (q.has('ordre')) { etat.ordre = q.get('ordre'); $('ordre-mode').value = etat.ordre; }
    if (q.has('graine')) { etat.graine = Number(q.get('graine')); $('graine').value = String(etat.graine); if (!q.has('ordre')) { etat.ordre = 'entiers'; $('ordre-mode').value = 'entiers'; } }
    $('graine').disabled = etat.ordre === 'naturel'; }
  if (new URLSearchParams(location.search).has('retractation')) { etat.film = 'retractation'; $('film').value = 'retractation'; }   // ?retractation : on tire sur les lacets
  if (new URLSearchParams(location.search).has('suffixes')) { etat.film = 'suffixes'; $('film').value = 'suffixes'; }   // ?suffixes : les images clés des suffixes
  if (new URLSearchParams(location.search).has('demitours')) { etat.film = 'suffixes_anime'; $('film').value = 'suffixes_anime'; }   // ?demitours : les suffixes animés
  if (new URLSearchParams(location.search).has('entier')) { etat.tendu = false; $('c-tendu').checked = false; }   // ?entier : les demi-tours sans le chemin tendu
  if (new URLSearchParams(location.search).has('marge')) { etat.marge = true; $('c-marge').checked = true; }   // ?marge : la marge élargie
  if (new URLSearchParams(location.search).has('vif')) { etat.ralenti = false; $('c-ralenti').checked = false; }   // ?vif : sans ralenti
  { const q = new URLSearchParams(location.search);   // ?croisement=serre|large, ?brins=serre|large
    if (['serre', 'large'].includes(q.get('croisement'))) { etat.croisement = q.get('croisement'); $('s-croisement').value = etat.croisement; }
    if (['serre', 'large'].includes(q.get('brins'))) { etat.brins = q.get('brins'); $('s-brins').value = etat.brins; }
    if (q.has('bissect')) { etat.bissect = true; $('c-bissect').checked = true; }
    if (q.has('traversees')) { etat.traversees = true; $('c-traversees').checked = true; }
    if (q.has('adapte')) { etat.adapte = true; $('c-adapte').checked = true; }
    if (['ascii', 'pixels', 'mosaique', 'pointillisme', 'feutre', 'laine', 'bulles', 'allumettes', 'perles', 'chainettes', 'neon', 'oscilloscope', 'circuit', 'vannerie', 'vitrail', 'aquarelle', 'led', 'pointcroix'].includes(q.get('style'))) { etat.style = q.get('style'); $('s-style').value = etat.style; }   // ?style=…
    etat.titre = TITRES_PAR_DEFAUT[etat.style] || 'Mosaïque'; $('c-titre').value = etat.titre;
    // ?sens=… (sinon : dénouer-nouer pour les styles artistiques, nouer sinon) ; ?format=vertical ; ?codec=av1
    if (SENS.includes(q.get('sens')) || q.get('sens') === 'autrement') { etat.sens = q.get('sens'); etat.sensChoisi = true; } else etat.sens = etat.style === 'classique' ? 'nouer' : 'denouer-nouer';
    $('s-sens').value = etat.sens;
    if (q.get('format') === 'vertical') { etat.format = 'vertical'; $('s-format').value = 'vertical'; }
    if (q.get('titre') !== null) { etat.titre = q.get('titre'); etat.titreTouche = true; $('c-titre').value = etat.titre; }   // ?titre=… : le titre de la mosaïque
    if (q.get('codec') === 'av1') { etat.codec = 'av1'; $('s-codec').value = 'av1'; }
    if (q.get('jeu') === 'traits') { etat.jeu = 'traits'; $('s-jeu').value = 'traits'; }
    if (['fin', 'gros'].includes(q.get('grain'))) { etat.grain = q.get('grain'); $('s-grain').value = etat.grain; } }
  if (new URLSearchParams(location.search).has('libre')) { etat.film = 'libre'; $('film').value = 'libre'; }   // ?libre : mouvement libre des trous
  if (new URLSearchParams(location.search).has('curseurs')) { etat.film = 'curseurs'; $('film').value = 'curseurs'; }   // ?curseurs : on fait coulisser les trous soi-même
  if (new URLSearchParams(location.search).has('locale')) { etat.locale = true; $('c-locale').checked = true; }   // ?locale : la détente locale
  if (new URLSearchParams(location.search).has('nondetendu')) { etat.detendu = false; $('c-detendu').checked = false; }   // ?nondetendu : le film à maillage seul (captures)
  CASES_OPTIONS.forEach((id) => { const l = $(id).closest('label'); l.dataset.titre = l.title || ''; });   // le titre d'origine, rendu quand la case redevient disponible
  metsAJourOptions();
  brancheCommandes();
  let minuterie = null;
  champ.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(() => miseAJour(champ.value), 400); });
  const depart = decodeURIComponent(location.hash.slice(1)) || EXEMPLES[0].mot.join(' ');
  champ.value = depart;
  miseAJour(depart);
});
