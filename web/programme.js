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

if (typeof module !== 'undefined') module.exports = { SENS, NOMS_DES_SENS, ordreDesImages, lettresJouees, titreDuSens, programmeDuFilm };
