'use strict';
// Un encodeur de GIF animé, sans dépendance (2026-12-02), pour l'export du pixel art du banc (styles.js) : peu de couleurs (moins de 256,
// palette globale, sans perte), pixels agrandis d'un facteur entier sans lissage, boucle infinie. Chaque image après la première n'enregistre
// que le rectangle qui a changé, les pixels inchangés y étant transparents (méthode d'élimination 1 : l'image précédente reste dessous).
// Compression LZW du format GIF89a.

class Gif {
  // [largeur] × [hauteur] : la grille ; [facteur] : l'agrandissement ; [ips] : images par seconde (délai en centièmes, au moins 2).
  debut(largeur, hauteur, facteur, ips) {
    this.l = largeur; this.h = hauteur; this.f = facteur;
    this.delai = Math.max(2, Math.round(100 / ips));
    this.images = [];   // les indices de couleur de chaque image (Uint8Array de l × h), la palette n'étant connue qu'à la fin
    this.couleurs = new Map();   // RVB → indice (l'indice 0 est réservé à la transparence)
  }

  image(rvba) {
    const n = this.l * this.h, idx = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const c = (rvba[4 * i] << 16) | (rvba[4 * i + 1] << 8) | rvba[4 * i + 2];
      let k = this.couleurs.get(c);
      if (k === undefined) {
        if (this.couleurs.size < 255) { k = this.couleurs.size + 1; this.couleurs.set(c, k); }
        else k = this.plusProche(c);
      }
      idx[i] = k;
    }
    this.images.push(idx);
  }

  plusProche(c) {   // au-delà de 255 couleurs (ne devrait pas arriver) : la plus proche de la palette
    let m = Infinity, r = 1;
    for (const [d, k] of this.couleurs) {
      const e = (((c >> 16) & 255) - ((d >> 16) & 255)) ** 2 + (((c >> 8) & 255) - ((d >> 8) & 255)) ** 2 + ((c & 255) - (d & 255)) ** 2;
      if (e < m) { m = e; r = k; }
    }
    return r;
  }

  fin() {
    const o = [];
    const octet = (b) => o.push(b & 255), mot = (w) => { octet(w); octet(w >> 8); };
    const texte = (t) => { for (const c of t) octet(c.charCodeAt(0)); };
    let bits = 1;
    while ((1 << bits) < this.couleurs.size + 1) bits++;
    const taillePalette = 1 << bits;
    texte('GIF89a');
    mot(this.l * this.f); mot(this.h * this.f);
    octet(0x80 | ((bits - 1) << 4) | (bits - 1)); octet(0); octet(0);
    const palette = new Uint8Array(3 * taillePalette);
    for (const [c, k] of this.couleurs) { palette[3 * k] = c >> 16; palette[3 * k + 1] = (c >> 8) & 255; palette[3 * k + 2] = c & 255; }
    palette.forEach(octet);
    texte('!\xff\x0bNETSCAPE2.0'); octet(3); octet(1); mot(0); octet(0);   // boucle infinie
    let avant = null;
    for (const idx of this.images) {
      // le rectangle qui a changé depuis l'image précédente (toute l'image pour la première)
      let x0 = 0, y0 = 0, x1 = this.l - 1, y1 = this.h - 1;
      if (avant) {
        x0 = this.l; y0 = this.h; x1 = -1; y1 = -1;
        for (let y = 0; y < this.h; y++) for (let x = 0; x < this.l; x++) {
          const i = y * this.l + x;
          if (idx[i] !== avant[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 < 0) { x0 = y0 = x1 = y1 = 0; }   // rien n'a changé : un pixel transparent
      }
      const lw = x1 - x0 + 1, lh = y1 - y0 + 1, F = this.f;
      octet(0x21); octet(0xf9); octet(4); octet(avant ? 0x05 : 0x04); mot(this.delai); octet(0); octet(0);   // élimination 1, transparence (indice 0) après la première
      octet(0x2c); mot(x0 * F); mot(y0 * F); mot(lw * F); mot(lh * F); octet(0);
      const px = new Uint8Array(lw * F * lh * F);
      let q = 0;
      for (let y = y0; y <= y1; y++) {
        const ligne = new Uint8Array(lw * F);
        for (let x = x0; x <= x1; x++) {
          const i = y * this.l + x, k = avant && idx[i] === avant[i] ? 0 : idx[i];
          ligne.fill(k, (x - x0) * F, (x - x0 + 1) * F);
        }
        for (let r = 0; r < F; r++) { px.set(ligne, q); q += ligne.length; }
      }
      const tailleMin = Math.max(2, bits);
      octet(tailleMin);
      const donnees = Gif.lzw(px, tailleMin);
      for (let j = 0; j < donnees.length; j += 255) { const b = donnees.subarray(j, j + 255); octet(b.length); for (const v of b) octet(v); }
      octet(0);
      avant = idx;
    }
    octet(0x3b);
    return new Blob([new Uint8Array(o)], { type: 'image/gif' });
  }

  // La compression LZW du GIF (codes de longueur variable, de tailleMin + 1 à 12 bits, code d'effacement quand la table est pleine).
  static lzw(px, tailleMin) {
    const efface = 1 << tailleMin, finCode = efface + 1;
    const sortie = [];
    let acc = 0, nAcc = 0;
    let taille = tailleMin + 1, suivant = finCode + 1;
    let table = new Map();
    const emet = (code) => {
      acc |= code << nAcc; nAcc += taille;
      while (nAcc >= 8) { sortie.push(acc & 255); acc >>>= 8; nAcc -= 8; }
    };
    emet(efface);
    let w = px[0];
    for (let i = 1; i < px.length; i++) {
      const k = px[i], cle = w * 4096 + k;
      const t = table.get(cle);
      if (t !== undefined) { w = t; continue; }
      emet(w);
      if (suivant < 4096) {
        table.set(cle, suivant++);
        if (suivant > (1 << taille) && taille < 12) taille++;
      } else {
        emet(efface);
        table = new Map(); taille = tailleMin + 1; suivant = finCode + 1;
      }
      w = k;
    }
    emet(w);
    emet(finCode);
    if (nAcc > 0) sortie.push(acc & 255);
    return Uint8Array.from(sortie);
  }
}

if (typeof module !== 'undefined') module.exports = Gif;
