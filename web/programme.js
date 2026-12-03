'use strict';
// Le programme d'images d'un film selon son sens de lecture (etude_film_denoue.md) : nouer (le film tel qu'il est calculé), dénouer (le film
// à l'envers : la tresse inverse w⁻¹ agissant sur l'automorphisme final φ_w, un vrai film, pas un trucage), nouer-dénouer et dénouer-nouer
// (des palindromes, qui bouclent sans couture). Rien n'est recalculé : seul l'ordre des images change. Partagé par le lecteur et les exports
// de la page (ardoise.js, exports.js) et par le banc d'essai (etude/lacets).

const SENS = ['nouer', 'denouer', 'nouer-denouer', 'denouer-nouer'];
const NOMS_DES_SENS = { nouer: 'nouer', denouer: 'dénouer', 'nouer-denouer': 'nouer-dénouer', 'denouer-nouer': 'dénouer-nouer' };

// Les indices des images du film (0 à n − 1), dans l'ordre où le sens les joue. Les boucles n'en répètent pas les extrémités : l'image
// d'après la dernière est la première, la vidéo rejouée en boucle n'a pas de couture.
function ordreDesImages(n, sens) {
  const aller = Array.from({ length: n }, (_, i) => i), retour = aller.slice().reverse();
  if (n < 2) return aller;
  switch (sens) {
    case 'denouer': return retour;
    case 'nouer-denouer': return aller.concat(retour.slice(1, n - 1));
    case 'denouer-nouer': return retour.concat(aller.slice(1, n - 1));
    default: return aller;
  }
}

// Les lettres jouées et les positions (dans l'ordre joué) où chacune commence, puis la dernière position : { lettres, chapitres }
// (L' lettres, L' + 1 positions). `chapitres` : les débuts de lettre du film calculé (L + 1 indices d'image) ; `mot` : ses L lettres.
// À l'aller, l'image i est dans la lettre j si chapitres[j] ≤ i < chapitres[j + 1] (la dernière image, dans la dernière lettre) ; au
// retour, on défait la lettre j entre ses images chapitres[j + 1] et chapitres[j] : elle se joue comme son inverse, −mot[j].
function lettresJouees(ordre, chapitres, mot) {
  const L = mot.length;
  if (!L || !chapitres || chapitres.length !== L + 1 || ordre.length < 2) return { lettres: [], chapitres: [] };
  const lettreAller = (i) => { let j = 0; while (j + 1 < L && chapitres[j + 1] <= i) j++; return j; };
  const lettreRetour = (i) => { let j = 0; while (j + 1 < L && chapitres[j + 1] < i) j++; return j; };
  const lettres = [], debuts = [];
  let avant = null;
  for (let p = 0; p < ordre.length; p++) {
    const i = ordre[p];
    const suivant = p + 1 < ordre.length ? ordre[p + 1] : null;
    const aller = suivant !== null ? suivant > i : i > ordre[p - 1];
    const j = aller ? lettreAller(i) : lettreRetour(i);
    const cle = (aller ? '+' : '-') + j;
    if (cle !== avant) { lettres.push(aller ? mot[j] : -mot[j]); debuts.push(p); avant = cle; }
  }
  debuts.push(ordre.length - 1);
  return { lettres, chapitres: debuts };
}

// Le titre du film : le mot, son inverse avec l'exposant négatif (le mot de départ en bloc), ou le produit des deux pour les boucles.
// `nomMot` : la fonction qui écrit un mot (σ₁σ₂⁻¹…).
function titreDuSens(mot, sens, nomMot) {
  const w = nomMot(mot), inverse = `(${w})⁻¹`;
  switch (sens) {
    case 'denouer': return inverse;
    case 'nouer-denouer': return `${w} · ${inverse}`;
    case 'denouer-nouer': return `${inverse} · ${w}`;
    default: return w;
  }
}

// Le programme d'un film exporté : une entrée { i, duree } par image du film vidéo, à cadence constante (`ms` par image). Les pauses
// sont des images répétées (les lecteurs ne respectent pas la durée du dernier échantillon) : longue (`longue` ms) sur le méandre complet
// (la dernière image du film calculé, n − 1), courte (`courte` ms) sur l'identité (l'image 0), à chaque fois que le sens y passe. En
// nouer : 0,5 s sur la première image et 1,5 s sur la dernière, comme avant.
function programmeDuFilm(ordre, n, ms, courte = 500, longue = 1500) {
  const repete = (duree) => Math.max(1, Math.round(duree / ms));
  const programme = [];
  for (const i of ordre) {
    const fois = i === n - 1 ? repete(longue) : i === 0 ? repete(courte) : 1;
    for (let r = 0; r < fois; r++) programme.push({ i, duree: ms });
  }
  return programme;
}

// ---------------------------------------------------------------- dénouer autrement, puis renouer

// Le sens « dénouer autrement, puis renouer » (etude_film_denoue.md) : on part du méandre complet de w, un autre mot v de la même tresse
// que w⁻¹ le défait par d'autres mouvements, puis w le renoue. Le film est fait de deux films calculés : celui de v⁻¹ joué à l'envers
// (v⁻¹ vaut w : il part du méandre de w et le défait par les mouvements de v) et celui de w ; ils se raccordent à l'identité et, dans les
// films dont l'image d'un état ne dépend que de l'état (les lacets conformes), le film boucle sans couture sur le méandre de w.

const inverseDuMot = (mot) => mot.slice().reverse().map((k) => -k);

// Les mots qu'on obtient d'un mot en échangeant des lettres voisines éloignées (σi σj = σj σi si |i − j| ≥ 2) : mêmes demi-tours, dans un
// autre ordre ; on les écarte des candidats (ils ne dénouent pas « autrement »).
function classeDeCommutation(mot) {
  const vus = new Set(), pile = [mot.join(' ')];
  while (pile.length && vus.size < 5000) {
    const m = pile.pop();
    if (vus.has(m)) continue;
    vus.add(m);
    const a = m.split(' ').map(Number);
    for (let i = 0; i + 1 < a.length; i++) {
      if (Math.abs(Math.abs(a[i]) - Math.abs(a[i + 1])) < 2) continue;
      const b = a.slice(); [b[i], b[i + 1]] = [b[i + 1], b[i]];
      pile.push(b.join(' '));
    }
  }
  return vus;
}

// Des mots v de la même tresse que w⁻¹, de longueur |w| + 2, qui ne sont pas des réarrangements de w⁻¹ par commutation : parcours en
// largeur des réécritures qui gardent la tresse, à partir de w⁻¹ (échanger deux lettres éloignées ; σiσjσi ↔ σjσiσj, de même signe ;
// σi^ε σj^δ σi^−ε ↔ σj^−ε σi^δ σj^ε pour |i − j| = 1 ; insérer ou retirer une paire σσ⁻¹), sans dépasser |w| + 2 lettres. Un candidat par
// classe de commutation, sans paire σσ⁻¹ ; chacun vérifié par `memeTresse(v)` (l'action sur le groupe libre). Rend au plus `nb` mots.
function motsQuiDenouentAutrement(w, memeTresse, nb = 3, maxNoeuds = 40000) {
  const u = inverseDuMot(w), L = w.length + 2;
  const n = Math.max(1, ...w.map(Math.abs));
  const exclus = classeDeCommutation(u);
  const signe = Math.sign;
  const voisins = (a) => {
    const r = [];
    for (let i = 0; i + 1 < a.length; i++) {
      const x = a[i], y = a[i + 1], d = Math.abs(Math.abs(x) - Math.abs(y));
      if (d >= 2) { const b = a.slice(); b[i] = y; b[i + 1] = x; r.push(b); }
      if (x === -y) r.push(a.slice(0, i).concat(a.slice(i + 2)));
      if (i + 2 < a.length) {
        const z = a[i + 2];
        if (d === 1 && x === z && signe(x) === signe(y)) { const b = a.slice(); b[i] = y; b[i + 1] = x; b[i + 2] = y; r.push(b); }
        if (d === 1 && z === -x) { const b = a.slice(); b[i] = -signe(x) * Math.abs(y); b[i + 1] = signe(y) * Math.abs(x); b[i + 2] = signe(x) * Math.abs(y); r.push(b); }
      }
    }
    if (a.length + 2 <= L) for (let i = 0; i <= a.length; i++) for (let g = 1; g <= n; g++) for (const s of [g, -g]) r.push(a.slice(0, i).concat([s, -s], a.slice(i)));
    return r;
  };
  const vus = new Set([u.join(' ')]), file = [u], classes = new Set(), trouves = [];
  while (file.length && vus.size < maxNoeuds && trouves.length < nb) {
    const a = file.shift();
    for (const b of voisins(a)) {
      const cle = b.join(' ');
      if (vus.has(cle)) continue;
      vus.add(cle);
      file.push(b);
      if (b.length !== L || exclus.has(cle) || b.some((x, i) => i > 0 && x === -b[i - 1])) continue;
      const classe = [...classeDeCommutation(b)].sort()[0];
      if (classes.has(classe)) continue;
      classes.add(classe);
      if (memeTresse(b)) trouves.push(b);
      if (trouves.length >= nb) break;
    }
  }
  return trouves;
}

if (typeof module !== 'undefined') module.exports = { SENS, NOMS_DES_SENS, ordreDesImages, lettresJouees, titreDuSens, programmeDuFilm, inverseDuMot, classeDeCommutation, motsQuiDenouentAutrement };
