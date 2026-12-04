'use strict';
// Le banc 3D des bijoux : le film des lacets (calculé par web/travail.js, comme le banc des lacets) posé sur un plateau de velours incliné,
// le clou en haut. Les perles et les maillons suivent les lacets écartés des trous (Styles._interne.traitsEcartes : aucun objet sur un trou) ;
// les trous sont des épingles à tête d'or, le clou un fermoir. Le moteur WebGL est dans vue.js ; rien n'est déployé.

const $ = (id) => document.getElementById(id);
const COTE = 800, ECHELLE = 100;            // pixels du film par unité du monde
const IMAGES_PAR_LETTRE = 48, IPS = 24;
const COULEURS_PERLES = ['#c9443b', '#2f6fa0', '#3e8e5a', '#d9b44a', '#8c4fa0', '#ebe5d8', '#e08aa0', '#45adab'];
const ORS = ['#d4af37', '#e2a08a', '#d8d8cc', '#c9762f', '#b8b46a', '#ebc75a', '#c89b6c', '#a9a9b8'];
const PIERRES = ['#b0172e', '#1f4fa0', '#178a52', '#e0e6f0', '#7a2aa0', '#d07a10'];
const RECT = { x0: 0, y0: 0, l: COTE, h: COTE };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const rad = Math.PI / 180;

// Le sens de lecture (web/programme.js, comme le banc des lacets) : le film est calculé une fois, seul l'ordre des images change.
const longueur = () => (film.fini ? film.ordre.length : film.total);
const imageAt = (p) => film.images[film.fini ? film.ordre[p] : p];
function rangeLeFilm() { film.ordre = ordreDesImages(film.total, $('sens').value); film.f = 0; }
const film = { mot: [], images: [], total: 0, f: 0, lecture: false, derniere: 0, worker: null, message: '' };
const cam = { azimut: 0, elevation: 38, distance: 13, focale: 38 };
let vue = null;

function litMot(texte) {
  const m = texte.replace(/σ/g, '').replace(/\^/g, '').match(/-?\d+/g);
  return m ? m.map(Number).filter((k) => k !== 0) : [];
}

// ------------------------------------------------------------ le plateau et le passage image → monde

function plateau() {
  const t = $('inclinaison').value * rad;
  return { U: [1, 0, 0], V: [0, Math.cos(t), -Math.sin(t)], N: [0, Math.sin(t), Math.cos(t)], largeur: +$('largeur').value };
}
// Le film a son clou vers le bas ; sur le plateau le clou est en haut : une rotation d'un demi-tour du plan.
const versPlateau = (x, y) => [-(x - COTE / 2) / ECHELLE, (y - COTE / 2) / ECHELLE];
const monde = (P, u, v, h = 0) => [u * P.U[0] + v * P.V[0] + h * P.N[0], u * P.U[1] + v * P.V[1] + h * P.N[1], u * P.U[2] + v * P.V[2] + h * P.N[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// Les objets d'une image : les perles ou maillons le long des lacets écartés, les épingles, le fermoir, les ombres.
function objetsDeImage(image, opts) {
  const T = Styles._interne.traitsEcartes(image, RECT, opts, opts.bijou === 'perles' ? 3.3 : 4.0, opts.bijou === 'perles' ? 2.5 : 2.5, opts.bijou === 'perles' ? 7 : 6.5);
  const f = T.f, perles = opts.bijou === 'perles', P = opts.P;
  const lacets = T.lacets.map((l) => ({ idx: l.idx, pts: l.pts.map(([x, y]) => versPlateau(x, y)) }));
  const trous = T.trous.map((t) => { const [u, v] = versPlateau(t.x, t.y); return { id: t.id, u, v, r: t.r / ECHELLE }; });
  const clous = T.clous.map(([x, y]) => versPlateau(x, y));
  return { f, perles, lacets, trous, clous, P };
}

// Des jalons réguliers le long d'une ligne brisée : [u, v, tx, ty] tous les `pas` unités du monde.
function jalons(pts, pas) {
  const r = [];
  let s = pas / 2;
  for (let j = 1; j < pts.length; j++) {
    const a = pts[j - 1], b = pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-9) continue;
    const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
    while (s <= l) { r.push([a[0] + tx * s, a[1] + ty * s, tx, ty]); s += pas; }
    s -= l;
  }
  return r;
}

function groupes(o, ctx) {
  const { P } = o, f = o.f / ECHELLE, w = P.largeur, g = { boite: [], disque: [], cylindre: [], sphere: [], anneau: [] };
  const E = (k, ...a) => { const t = g[k]; t.push(...a); };
  const tab = (n) => new Float32Array(n * VueP);
  const VueP = Bijoux3D.PAS;
  const liste = { boite: [], disque: [], cylindre: [], sphere: [], anneau: [] };
  const ajoute = (nom, ex, ey, ez, p, col, mat) => liste[nom].push([ex, ey, ez, p, col, mat]);
  // le velours
  const hauteurPlateau = w * 0.85;
  ajoute('boite', mul(P.U, w), mul(P.V, hauteurPlateau), mul(P.N, 0.3), mul(P.N, -0.15), rgb(ctx.velours), 0);
  const nz = (a) => a;
  if (o.perles) {
    const r = 3.3 * o.f / ECHELLE;
    for (const l of o.lacets) {
      const c = rgb(COULEURS_PERLES[l.idx % COULEURS_PERLES.length]);
      for (const [u, v] of jalons(l.pts, 2.05 * r)) {
        ajoute('sphere', mul([1, 0, 0], r), mul([0, 1, 0], r), mul([0, 0, 1], r), monde(P, u, v, r), c, 1);
        ajoute('disque', mul(P.U, r * 1.15), mul(P.V, r * 1.15), P.N, monde(P, u, v, 0.012), [0, 0, 0], 4);
      }
    }
  } else {
    const s = 2.5 * o.f / ECHELLE, pas = 7.4 * o.f / ECHELLE;
    for (const l of o.lacets) {
      const c = rgb(ORS[l.idx % ORS.length]);
      jalons(l.pts, pas).forEach(([u, v, tx, ty], k) => {
        const T = plus(mul(P.U, tx), mul(P.V, ty)), B = plus(mul(P.U, -ty), mul(P.V, tx));
        if (k % 2 === 0) ajoute('anneau', mul(T, s), mul(B, s), mul(P.N, s), monde(P, u, v, 0.3 * s), c, 2);   // à plat
        else ajoute('anneau', mul(T, s), mul(P.N, s), mul(B, -s), monde(P, u, v, 1.05 * s), c, 2);               // de chant
        ajoute('disque', mul(T, s * 2.2), mul(B, s * 1.2), P.N, monde(P, u, v, 0.012), [0, 0, 0], 4);
      });
    }
  }
  // les épingles : tige d'or plantée dans le velours, tête sphérique ou pierre sertie
  const hp = 1.5 * (o.perles ? 3.3 : 4) * o.f / ECHELLE;
  for (const t of o.perles ? [] : o.trous) {   // collier de perles : plus de perle blanche (ni d'épingle) aux trous
    const pc = o.perles ? rgb('#f3eee4') : rgb(PIERRES[t.id % PIERRES.length]), rt = Math.max(0.04, 0.12 * t.r + 0.02);
    ajoute('cylindre', mul(P.U, rt), mul(P.N, hp), mul(P.V, rt), monde(P, t.u, t.v, -0.1), rgb('#d4af37'), 2);
    ajoute('sphere', mul([1, 0, 0], t.r), mul([0, 1, 0], t.r), mul([0, 0, 1], t.r), monde(P, t.u, t.v, hp + t.r * 0.5), o.perles ? pc : pc, o.perles ? 1 : 2);
    ajoute('disque', mul(P.U, t.r * 1.2), mul(P.V, t.r * 1.2), P.N, monde(P, t.u, t.v, 0.012), [0, 0, 0], 4);
  }
  // le fermoir
  for (const [u, v] of o.clous) {
    const R = 6 * o.f / ECHELLE;
    ajoute('anneau', mul(P.U, R), mul(P.N, R), mul(P.V, -R), monde(P, u, v, R * 1.4), rgb('#d4af37'), 2);
    ajoute('boite', mul(P.U, 0.22), mul(P.V, 0.16), mul(P.N, 0.1), monde(P, u, v + R * 1.2, 0.07), rgb('#d4af37'), 2);
  }
  const sortie = {};
  for (const nom in liste) {
    const t = new Float32Array(liste[nom].length * VueP);
    liste[nom].forEach(([ex, ey, ez, p, col, mat], k) => Bijoux3D.ecrit(t, k, ex, ey, ez, p, col, mat));
    sortie[nom] = t;
  }
  return sortie;
}

// ------------------------------------------------------------ l'affichage

function dessine() {
  if (!vue) return;
  const image = imageAt(film.f);
  const ctx = { velours: $('velours').value };
  const scene = {
    camera: cam,
    lumiere: { azimut: +$('l-azimut').value, hauteur: +$('l-hauteur').value, intensite: +$('l-intensite').value },
    lumiere2: { azimut: +$('l2-azimut').value, hauteur: +$('l2-hauteur').value, intensite: +$('l2-intensite').value },
    fond: [0.035, 0.035, 0.05],
    groupes: image ? groupes(objetsDeImage(image, optionsDuFilm()), ctx) : { boite: groupesVelours(ctx) },
  };
  try { const r = vue.dessine(scene); $('retour').textContent = 'GL ' + r.erreur + ' taille ' + r.taille + ' pixel ' + r.pixel + ' instances ' + Object.entries(scene.groupes).map(([k, v]) => k + ':' + v.length / Bijoux3D.PAS); } catch (e) { $('retour').textContent = 'erreur de dessin : ' + e.message; throw e; }
  pourCapture();
}
// ?capture : la page remplace la toile par son image (Firefox sans écran ne capture pas le WebGL directement).
function pourCapture() {
  if (!location.search.includes('capture')) return;
  let im = $('capture-img');
  if (!im) { im = document.createElement('img'); im.id = 'capture-img'; im.style.cssText = 'position:absolute;left:2%;top:140px;width:62%;z-index:9'; document.body.appendChild(im); }
  im.src = $('toile').toDataURL();
}
function groupesVelours(ctx) {
  const P = plateau(), t = new Float32Array(Bijoux3D.PAS);
  Bijoux3D.ecrit(t, 0, mul(P.U, P.largeur), mul(P.V, P.largeur * 0.85), mul(P.N, 0.3), mul(P.N, -0.15), rgb(ctx.velours), 0);
  return t;
}
function optionsDuFilm() { return { bijou: $('bijou').value, grain: $('grain').value, images: film.images.filter(Boolean), P: plateau() }; }

function majEtat() {
  $('image').max = Math.max(0, longueur() - 1);
  $('image').value = film.f;
  $('etat').textContent = film.message || `image ${film.f + 1} / ${longueur() || '…'}`;
}

function calculeFilm() {
  const mot = litMot($('mot').value);
  $('erreur').hidden = true;
  if (!mot.length) { $('erreur').textContent = 'mot vide'; $('erreur').hidden = false; return; }
  if (film.worker) film.worker.terminate();
  Object.assign(film, { mot, images: [], total: 0, f: 0, fini: false, ordre: [], message: 'calcul…', lecture: false });
  const w = new Worker('../../web/travail.js?v=' + Date.now());
  film.worker = w;
  w.onmessage = (e) => {
    const d = e.data;
    if (film.worker !== w) return;
    if (d.type === 'image') {
      film.images[d.k] = d.image; film.total = d.total; film.fini = false;
      if (d.k === 0) dessine();
      if (d.k % 16 === 0) majEtat();
    } else if (d.type === 'fini') {
      film.message = d.erreur ? d.message : '';
      if (!d.erreur) { Styles.identifieLesTrous(film.images); film.fini = true; rangeLeFilm(); if (location.search.includes('enregistre')) setTimeout(enregistre, 500); film.f = Math.min(film.imageDemandee || 0, longueur() - 1); }
      majEtat(); dessine();
    }
  };
  w.onerror = () => { film.message = 'le calcul a échoué'; majEtat(); };
  w.postMessage({ mode: 'conforme_detendu', mot });
  majEtat();
}

function joue(maintenant) {
  if (!film.lecture) return;
  const pas = Math.floor((maintenant - film.derniere) * IPS / 1000);
  if (pas > 0) {
    film.derniere = maintenant;
    const suivante = Math.min(longueur() - 1, film.f + pas);
    if (imageAt(suivante)) { film.f = suivante; majEtat(); dessine(); }
    if (film.f >= longueur() - 1 && film.total) { film.lecture = false; $('jouer').textContent = '▶'; return; }
  }
  requestAnimationFrame(joue);
}

// ------------------------------------------------------------ l'enregistrement de la scène pour Blender

function scene_json(pas) {
  const P = plateau();
  const arrondi = (a) => a.map((x) => Math.round(x * 1000) / 1000);
  const images = [];
  const positions = [];   // une image sur `pas`, et la dernière (le film du sens choisi, boucles comprises)
  for (let k = 0; k < longueur(); k += pas) positions.push(k);
  if (positions[positions.length - 1] !== longueur() - 1) positions.push(longueur() - 1);
  for (const k of positions) {
    if (!imageAt(k)) continue;
    const o = objetsDeImage(imageAt(k), optionsDuFilm());
    images.push({ k, f: Math.round(o.f * 1000) / 1000,
      lacets: o.lacets.map((l) => ({ idx: l.idx, pts: l.pts.map((p) => arrondi(p)) })),
      trous: o.trous.map((t) => ({ id: t.id, u: Math.round(t.u * 1000) / 1000, v: Math.round(t.v * 1000) / 1000, r: Math.round(t.r * 1000) / 1000 })),
      clous: o.clous.map(arrondi) });
  }
  return {
    version: 1, mot: film.mot, style: $('bijou').value, echelle: ECHELLE, images_par_lettre: IMAGES_PAR_LETTRE, ips: IPS,
    plateau: { inclinaison: +$('inclinaison').value, largeur: P.largeur, hauteur: P.largeur * 0.85, velours: $('velours').value, U: P.U, V: P.V, N: P.N },
    camera: { ...cam }, lumiere: { azimut: +$('l-azimut').value, hauteur: +$('l-hauteur').value, intensite: +$('l-intensite').value },
    lumiere2: { azimut: +$('l2-azimut').value, hauteur: +$('l2-hauteur').value, intensite: +$('l2-intensite').value }, sens: $('sens').value,
    couleurs: { perles: COULEURS_PERLES, ors: ORS, pierres: PIERRES }, pas_images: pas, images,
  };
}
async function enregistre() {
  $('retour').textContent = 'enregistrement…';
  try {
    const r = await fetch('/enregistre', { method: 'POST', body: JSON.stringify(scene_json(2)) });
    $('retour').textContent = r.ok ? 'scène enregistrée dans etude/bijoux3d/sortie/scene.json' : 'échec (' + r.status + ') : le serveur etude/bijoux3d/serveur.py tourne-t-il ?';
  } catch (e) { $('retour').textContent = 'échec : ' + e.message; }
}

// ------------------------------------------------------------ branchement

function lieCurseur(id, action) {
  const c = $(id), o = c.parentElement.querySelector('output');
  const maj = () => { if (o) o.textContent = c.value; action && action(+c.value); dessine(); };
  c.addEventListener('input', maj); if (o) o.textContent = c.value;
}
function init() {
  try { vue = Bijoux3D.cree($('toile')); } catch (e) { $('sans-webgl').hidden = false; return; }
  lieCurseur('inclinaison'); lieCurseur('largeur');
  lieCurseur('azimut', (v) => { cam.azimut = v; }); lieCurseur('elevation', (v) => { cam.elevation = v; });
  lieCurseur('distance', (v) => { cam.distance = v; }); lieCurseur('focale', (v) => { cam.focale = v; });
  lieCurseur('l-azimut'); lieCurseur('l-hauteur'); lieCurseur('l-intensite'); lieCurseur('l2-azimut'); lieCurseur('l2-hauteur'); lieCurseur('l2-intensite');
  $('sens').addEventListener('change', () => { if (film.fini) { film.lecture = false; $('jouer').textContent = '▶'; rangeLeFilm(); majEtat(); dessine(); } });
  $('velours').addEventListener('change', dessine); $('bijou').addEventListener('change', dessine); $('grain').addEventListener('change', dessine);
  $('mot').addEventListener('change', calculeFilm);
  $('image').addEventListener('input', () => { film.lecture = false; $('jouer').textContent = '▶'; const k = +$('image').value; if (imageAt(k)) { film.f = k; majEtat(); dessine(); } });
  $('jouer').addEventListener('click', () => {
    film.lecture = !film.lecture; $('jouer').textContent = film.lecture ? '⏸' : '▶';
    if (film.lecture) { if (film.f >= longueur() - 1) film.f = 0; film.derniere = performance.now(); requestAnimationFrame(joue); }
  });
  $('enregistre').addEventListener('click', enregistre);
  $('de-face').addEventListener('click', () => { for (const [id, v] of [['azimut', 0], ['elevation', 38], ['distance', 13]]) { $(id).value = v; $(id).dispatchEvent(new Event('input')); } });
  // la souris tourne autour du plateau, la molette s'approche
  let glisse = null;
  const T = $('toile');
  T.addEventListener('pointerdown', (e) => { glisse = [e.clientX, e.clientY]; T.setPointerCapture(e.pointerId); });
  T.addEventListener('pointerup', () => { glisse = null; });
  T.addEventListener('pointermove', (e) => {
    if (!glisse) return;
    const dx = e.clientX - glisse[0], dy = e.clientY - glisse[1]; glisse = [e.clientX, e.clientY];
    const nv = (id, v) => { const c = $(id); c.value = Math.max(+c.min, Math.min(+c.max, v)); c.dispatchEvent(new Event('input')); };
    nv('azimut', cam.azimut - dx * 0.4); nv('elevation', cam.elevation + dy * 0.3);
  });
  T.addEventListener('wheel', (e) => { e.preventDefault(); const c = $('distance'); c.value = Math.max(+c.min, Math.min(+c.max, cam.distance * (e.deltaY > 0 ? 1.07 : 0.93))); c.dispatchEvent(new Event('input')); }, { passive: false });
  window.addEventListener('resize', dessine);
  const q = new URLSearchParams(location.search);   // ?mot=1 -2 1&bijou=chainettes&image=60&azimut=20… (réglages de départ, utiles aux captures)
  for (const id of ['mot', 'bijou', 'velours', 'grain', 'sens', 'inclinaison', 'largeur', 'azimut', 'elevation', 'distance', 'focale']) if (q.has(id)) { $(id).value = q.get(id); $(id).dispatchEvent(new Event('input')); }
  film.imageDemandee = q.has('image') ? +q.get('image') : 0;
  calculeFilm();
}
window.addEventListener('error', (e) => { const r = $('retour'); if (r) r.textContent = 'erreur : ' + e.message + ' (' + (e.filename || '').split('/').pop() + ':' + e.lineno + ')'; });
document.addEventListener('DOMContentLoaded', init);
