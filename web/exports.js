// Les exports de l'image en cours d'un lecteur : PNG, SVG, JSON (menu « ⤓ » de la barre du lecteur). Voir etude_exploitation_des_images.md.
// Tout se calcule dans le navigateur : rien n'est envoyé nulle part. Les films sont gardés sous forme de polylignes, on redessine donc
// à n'importe quelle taille sans perte (listeDeTrace et dessineListe, ardoise.js).
//
// L'escargot et les iris (films sans tresse) sont des œuvres du projet : leurs exports portent la licence CC BY 4.0 et nous attribuent
// (LICENCES.md). Les images faites à partir d'un mot de la personne portent seulement une mention discrète « Créé avec Ardoise à tresse ».

const URL_PROJET = 'https://github.com/xysticus/braid-blackboard';
const URL_LICENCES = URL_PROJET + '/blob/master/LICENCES.md';
const URL_CC_BY = 'https://creativecommons.org/licenses/by/4.0/';
const CITATION = `Ardoise à tresse (braid-blackboard), xysticus, ${URL_PROJET}, licence CC BY 4.0 (contenus) / MIT (code)`;
// L'icône du bouton d'export : une flèche vers un plateau, en trait épais (le caractère « ⤓ » est trop fin dans la plupart des polices).
const ICONE_EXPORT = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" ' +
  'stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v12M6.5 10.5L12 16l5.5-5.5M4.5 20.5h15"/></svg>';
const MODES_LIBRES = new Set(['escargot', 'bouquet']);
const NOMS_DE_VUE = { conforme: 'lacets', diagramme: 'diagramme', rubans: 'rubans', triangulation: 'triangulation', escargot: 'escargot', bouquet: 'iris' };

// ---------------------------------------------------------------- outils

const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

// Le CRC-32 d'une suite d'octets (celui des blocs PNG, et plus tard des en-têtes de zip).
function crc32(octets, debut = 0, fin = octets.length) {
  let c = 0xffffffff;
  for (let i = debut; i < fin; i++) c = TABLE_CRC[(c ^ octets[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const nombre3 = (x) => Math.round(x * 1000) / 1000;

function echappeXML(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function telecharge(blob, nom) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// Le mot écrit en ASCII, sans caractères spéciaux : [1, -2, 1] → « 1_-2_1 ».
const motEnAscii = (lettres) => lettres.join('_');

// ardoise-<mot>-<vue>-image<k>.<ext> (l'escargot et les iris n'ont pas de mot).
function nomDeFichier(lecteur, ext, suffixe = null) {
  const vue = NOMS_DE_VUE[lecteur.mode] || lecteur.mode;
  const mot = MODES_LIBRES.has(lecteur.mode) ? '' : motEnAscii(lecteur.lettres) + '-';
  return `ardoise-${mot}${vue}-${suffixe || 'image' + (lecteur.imageCourante() + 1)}.${ext}`;
}

// Les mentions, selon la nature de l'image : { titre, description, auteur?, licence? }.
function mentions(lecteur, indice = lecteur.imageCourante()) {
  const k = indice + 1, n = lecteur.images.length;
  if (MODES_LIBRES.has(lecteur.mode)) {
    const nom = lecteur.mode === 'escargot' ? 'L\'escargot : une spirale de rubans' : 'La floraison des Iris';
    return { titre: `${nom} (image ${k} sur ${n})`, description: CITATION, auteur: 'xysticus', licence: 'CC BY 4.0 ' + URL_CC_BY };
  }
  const mot = lecteur.lettres.map(nomLettre).join('');
  return { titre: `Tresse ${mot}, vue « ${NOMS_DE_VUE[lecteur.mode]} », image ${k} sur ${n}`, description: `Créé avec Ardoise à tresse, ${URL_PROJET}` };
}

// ---------------------------------------------------------------- PNG

// Ajoute des blocs iTXt (texte UTF-8) juste après l'en-tête IHDR d'un fichier PNG. entrees : [[mot-clé, texte], …].
function ajouteTextesPNG(octets, entrees) {
  const enc = new TextEncoder();
  const blocs = entrees.map(([cle, texte]) => {
    const c = enc.encode(cle), t = enc.encode(texte);
    // mot-clé, 0, indicateur de compression 0, méthode 0, langue (vide) 0, mot-clé traduit (vide) 0, texte
    const donnees = new Uint8Array(c.length + 5 + t.length);
    donnees.set(c, 0);
    donnees.set(t, c.length + 5);
    const bloc = new Uint8Array(12 + donnees.length);   // longueur, type, données, crc
    const vue = new DataView(bloc.buffer);
    vue.setUint32(0, donnees.length);
    bloc.set(enc.encode('iTXt'), 4);
    bloc.set(donnees, 8);
    vue.setUint32(8 + donnees.length, crc32(bloc, 4, 8 + donnees.length));
    return bloc;
  });
  const apres = 8 + 25;   // la signature (8 octets) et le bloc IHDR (25 octets)
  const total = octets.length + blocs.reduce((s, b) => s + b.length, 0);
  const sortie = new Uint8Array(total);
  sortie.set(octets.subarray(0, apres), 0);
  let o = apres;
  for (const b of blocs) { sortie.set(b, o); o += b.length; }
  sortie.set(octets.subarray(apres), o);
  return sortie;
}

function canvasEnBlob(canvas, type = 'image/png') {
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error('toBlob : image vide ou trop grande'))), type));
}

// Dessine l'image en cours du lecteur sur un canvas hors écran, `echelle` fois plus grand ; fond transparent en option
// (sauf pour l'escargot et les iris, dont le fond fait partie du dessin).
function dessineExport(c, lecteur, echelle, transparent, indice) {
  const image = lecteur.images[indice];
  if (lecteur.mode === 'escargot') dessineEscargot(c, image, echelle);
  else if (lecteur.mode === 'bouquet') dessineBouquet(c, image, echelle);
  else {
    const liste = listeDeTrace(image, lecteur.mode, lecteur.vue, lecteur.construction);
    if (transparent) liste.fond = null;
    dessineListe(c, liste, echelle * lecteur.canvas.width / TAILLE_REFERENCE);
  }
}

function canvasDExport(lecteur, echelle, transparent, indice = lecteur.imageCourante()) {
  const c = document.createElement('canvas');
  c.width = Math.round(lecteur.canvas.width * echelle);
  c.height = Math.round(lecteur.canvas.height * echelle);
  dessineExport(c, lecteur, echelle, transparent, indice);
  return c;
}

// Les octets du PNG de l'image `indice` du film, avec ses mentions (auteur et licence pour l'escargot et les iris).
async function octetsPNG(lecteur, echelle, transparent, indice = lecteur.imageCourante()) {
  const blob = await canvasEnBlob(canvasDExport(lecteur, echelle, transparent, indice));
  const m = mentions(lecteur, indice);
  const textes = [['Title', m.titre], ['Software', 'Ardoise à tresse (braid-blackboard)'], ['Source', URL_PROJET]];
  if (m.auteur) textes.push(['Author', m.auteur], ['Copyright', `© xysticus, ${m.licence}`], ['License', m.licence], ['Description', m.description]);
  return ajouteTextesPNG(new Uint8Array(await blob.arrayBuffer()), textes);
}

async function exportePNG(lecteur, echelle, transparent) {
  telecharge(new Blob([await octetsPNG(lecteur, echelle, transparent)], { type: 'image/png' }), nomDeFichier(lecteur, 'png'));
}

// ---------------------------------------------------------------- zip des images clés

// Un zip « stocké » (sans compression : les PNG le sont déjà) : pour chaque fichier un en-tête local, les octets, puis le répertoire
// central et la fin de répertoire. fichiers : [{ nom, octets }]. Noms en UTF-8 (indicateur 0x0800).
function construitZip(fichiers) {
  const enc = new TextEncoder();
  const d = new Date();
  const heure = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const morceaux = [], central = [];
  let position = 0;
  for (const f of fichiers) {
    const nom = enc.encode(f.nom), crc = crc32(f.octets), n = f.octets.length;
    const local = new Uint8Array(30 + nom.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
    lv.setUint16(10, heure, true); lv.setUint16(12, date, true); lv.setUint32(14, crc, true);
    lv.setUint32(18, n, true); lv.setUint32(22, n, true); lv.setUint16(26, nom.length, true); lv.setUint16(28, 0, true);
    local.set(nom, 30);
    const c = new Uint8Array(46 + nom.length);
    const cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
    cv.setUint16(12, heure, true); cv.setUint16(14, date, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, n, true); cv.setUint32(24, n, true); cv.setUint16(28, nom.length, true);
    cv.setUint32(42, position, true);   // le décalage de l'en-tête local
    c.set(nom, 46);
    central.push(c);
    morceaux.push(local, f.octets);
    position += local.length + n;
  }
  const tailleCentral = central.reduce((s, c) => s + c.length, 0);
  const fin = new Uint8Array(22);
  const fv = new DataView(fin.buffer);
  fv.setUint32(0, 0x06054b50, true); fv.setUint16(8, fichiers.length, true); fv.setUint16(10, fichiers.length, true);
  fv.setUint32(12, tailleCentral, true); fv.setUint32(16, position, true);
  return new Blob([...morceaux, ...central, fin], { type: 'application/zip' });
}

// Les L + 1 images clés (l'état de départ, puis l'état après chaque lettre) en PNG : cle-0.png, cle-1.png… `progres(j, total)` est
// appelé avant chaque image ; on rend la main au navigateur entre deux images pour que la page reste vivante.
async function exporteZipCles(lecteur, echelle, transparent, progres) {
  const cles = lecteur.chapitres;
  const chiffres = String(cles.length - 1).length;
  const fichiers = [];
  for (let j = 0; j < cles.length; j++) {
    progres(j + 1, cles.length);
    await new Promise((ok) => setTimeout(ok, 0));
    fichiers.push({ nom: `cle-${String(j).padStart(chiffres, '0')}.png`, octets: await octetsPNG(lecteur, echelle, transparent, cles[j]) });
  }
  telecharge(construitZip(fichiers), nomDeFichier(lecteur, 'zip', 'images-cles'));
}

// ---------------------------------------------------------------- film MP4 (H.264 par défaut, AV1)

// Ce que le navigateur sait fabriquer : on le lui demande une fois ; un codec absent est grisé dans le menu (les autres exports restent).
// Le H.264 est le défaut (Instagram le recommande) ; Firefox l'encode par la bibliothèque OpenH264 du système (etude_film_denoue.md, § 11).
const CODECS_DISPONIBLES = (async () => {
  const essaie = async (config) => {
    try {
      if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return false;
      return !!(await VideoEncoder.isConfigSupported(config)).supported;
    } catch (e) { return false; }
  };
  return {
    h264: await essaie({ codec: 'avc1.640028', width: 1080, height: 1920, bitrate: 8e6, framerate: 25, avc: { format: 'avc' } }),
    av1: await essaie({ codec: 'av01.0.04M.08', width: 800, height: 800, bitrate: 3e6, framerate: 25 }),
  };
})();

// seq_level_idx du plus petit niveau AV1 dont la taille d'image maximale contient l'image (2.0, 2.1, 3.0, 3.1, 4.0, 5.0, 6.0).
function niveauAV1(largeur, hauteur) {
  const surface = largeur * hauteur;
  for (const [max, niveau] of [[147456, 0], [278784, 1], [665856, 4], [1065024, 5], [2359296, 8], [8912896, 12]]) if (surface <= max) return niveau;
  return 16;
}

// Le niveau H.264 (level_idc, en hexadécimal dans le nom du codec) d'après le nombre de macroblocs de 16 × 16 d'une image : 4.0 jusqu'à 8 192
// (1920 × 1080, 1080 × 1920), 5.0 jusqu'à 22 080 (1600 × 1600 compris), 5.1 au-delà.
function niveauH264(largeur, hauteur) {
  const mb = Math.ceil(largeur / 16) * Math.ceil(hauteur / 16);
  return mb <= 8192 ? '28' : mb <= 22080 ? '32' : '33';
}

// La configuration de l'encodeur : H.264 profil High (puis Main, puis Baseline si le navigateur ne propose pas le premier), ou AV1. Le
// H.264 demande environ deux fois le débit de l'AV1 pour la même qualité.
async function configurationVideo(codec, largeur, hauteur, ips) {
  const surface = largeur * hauteur;
  if (codec === 'av1') {
    const niveau = niveauAV1(largeur, hauteur);
    const config = { codec: `av01.0.${String(niveau).padStart(2, '0')}M.08`, width: largeur, height: hauteur,
      bitrate: Math.max(1e6, Math.round(3e6 * surface / 640000)), framerate: ips, latencyMode: 'realtime' };
    if ((await VideoEncoder.isConfigSupported(config)).supported) return { config, niveau };
    throw new Error('ce navigateur ne sait pas fabriquer de l\'AV1 à cette taille');
  }
  const niveau = niveauH264(largeur, hauteur);
  for (const profil of ['6400', '4D40', '42E0']) {
    const config = { codec: `avc1.${profil}${niveau}`, width: largeur, height: hauteur, avc: { format: 'avc' },
      bitrate: Math.min(16e6, Math.max(2e6, Math.round(6e6 * surface / 640000))), framerate: ips, latencyMode: 'realtime' };
    if ((await VideoEncoder.isConfigSupported(config)).supported) return { config, niveau };
  }
  throw new Error('ce navigateur ne sait pas fabriquer de H.264 à cette taille (sous Fedora : le paquet mozilla-openh264)');
}

// Le bandeau de fin de l'escargot et des iris : « Ardoise à tresse — xysticus — CC BY 4.0 » (une vidéo se sépare facilement de ses métadonnées).
function dessineGenerique(c) {
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const taille = c.width / 30, haut = 2.4 * taille;
  ctx.fillStyle = 'rgba(20, 24, 32, 0.78)';
  ctx.fillRect(0, c.height - haut, c.width, haut);
  ctx.fillStyle = '#fff';
  ctx.font = `600 ${taille}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Ardoise à tresse — xysticus — CC BY 4.0', c.width / 2, c.height - haut / 2);
}

// Le format vertical des réseaux sociaux (etude_film_denoue.md, § 10) : 1080 × 1920, recadré et zoomé au mieux. Le cadre est l'étendue de
// tout ce qui est dessiné (lacets, trous, clou, au trait près) sur TOUTES les images du film : il ne bouge pas d'une image à l'autre. Le zoom
// est le plus grand qui le fait tenir (marge de 4 %) sous le bandeau du titre et au-dessus de celui de la mention, centré.
const VERTICAL = { largeur: 1080, hauteur: 1920 };
function vueVerticale(film, bandeaux) {
  const e = etendue(film.images), trait = 8;   // le demi-trait des lacets et le rayon des trous, à peu près
  const x0 = e.x0 - trait, x1 = e.x1 + trait, y0 = e.y0 - trait, y1 = e.y1 + trait;
  const haut = bandeaux ? 0.13 * VERTICAL.hauteur : 0, bas = bandeaux ? 0.07 * VERTICAL.hauteur : 0;
  const L = VERTICAL.largeur * 0.92, H = (VERTICAL.hauteur - haut - bas) * 0.92;
  const s = Math.min(L / (x1 - x0), H / (y1 - y0));
  return { s, tx: VERTICAL.largeur / 2 - s * (x0 + x1) / 2, ty: haut + (VERTICAL.hauteur - haut - bas) / 2 - s * (y0 + y1) / 2 };
}

// Le texte des bandeaux, lisible sur le fond : sombre sur un fond clair, clair sur un fond sombre.
function couleurSurFond(fond) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(fond || '#ffffff');
  const lum = m ? (0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16)) : 255;
  return lum > 140 ? '#22262e' : '#f2f2f2';
}

// Une image du film en vertical : le dessin recadré, puis le titre (le mot, ou son inverse en dénouer) en haut et la mention en bas.
function dessineVertical(c, film, vue, indice, bandeaux) {
  const liste = listeDeTrace(film.images[indice], film.mode, vue, film.construction);
  dessineListe(c, liste, 1);
  if (!bandeaux) return;
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = couleurSurFond(liste.fond);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const titre = titreDuSens(film.lettres, film.sens, nomMot);
  let taille = 64;
  ctx.font = `600 ${taille}px system-ui, sans-serif`;
  while (ctx.measureText(titre).width > 0.9 * c.width && taille > 24) { taille -= 4; ctx.font = `600 ${taille}px system-ui, sans-serif`; }
  ctx.fillText(titre, c.width / 2, 0.075 * c.height);
  ctx.globalAlpha = 0.7;
  ctx.font = `500 34px system-ui, sans-serif`;
  ctx.fillText('Créé avec Ardoise à tresse', c.width / 2, c.height - 0.04 * c.height);
  ctx.globalAlpha = 1;
}

// Le film MP4 : chaque image du programme (programme.js : l'ordre du sens de lecture, les pauses répétées) est dessinée au format voulu,
// encodée par le VideoEncoder du navigateur (H.264 ou AV1), puis emballée (mp4.js). Cadence constante (25 images par seconde, 12,5 pour les
// iris) ; une pause longue (1,5 s) sur le méandre complet et courte (0,5 s) sur l'identité, chaque fois que le sens y passe ; une image clé
// toutes les 50 images. Pour l'escargot et les iris, un générique de fin (2 s) suit la dernière image. options : { echelle, format ('carre' ou
// 'vertical'), bandeaux (vertical : titre et mention), codec ('h264' ou 'av1') }. `progres(i, n)` est appelé avant chaque image ; `signal`
// (AbortSignal) interrompt le travail : l'encodeur est fermé, rien ne reste.
async function exporteFilm(film, options, progres, signal) {
  const libre = MODES_LIBRES.has(film.mode);
  const vertical = options.format === 'vertical' && !libre;
  const largeur = vertical ? VERTICAL.largeur : Math.round(film.canvas.width * options.echelle);
  const hauteur = vertical ? VERTICAL.hauteur : Math.round(film.canvas.height * options.echelle);
  if (largeur % 2 || hauteur % 2) throw new Error('la taille du film doit être paire');
  const { config, niveau } = await configurationVideo(options.codec, largeur, hauteur, film.ips);
  const vue = vertical ? vueVerticale(film, options.bandeaux) : null;

  const n = film.images.length;
  const image = Math.round(1000 / film.ips);
  const ordre = film.ordre && film.ordre.length ? film.ordre : film.images.map((_, i) => i);
  // (l'escargot et les iris : pas de pause sur la dernière image, le générique la suit)
  const programme = programmeDuFilm(ordre, n, image, 500, libre ? 0 : 1500).map((p) => ({ ...p, generique: false }));
  if (libre) for (let r = 0; r < Math.round(2000 / image); r++) programme.push({ i: n - 1, duree: image, generique: true });

  const morceaux = [];
  let description = null;   // H.264 : la description avcC (SPS, PPS), donnée avec la première image
  let erreurEncodeur = null;
  const encodeur = new VideoEncoder({
    output: (m, meta) => {
      const octets = new Uint8Array(m.byteLength); m.copyTo(octets);
      morceaux.push({ octets, cle: m.type === 'key', ts: m.timestamp });
      if (!description && meta && meta.decoderConfig && meta.decoderConfig.description) {
        const d = meta.decoderConfig.description;
        description = new Uint8Array(d instanceof ArrayBuffer ? d : d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));
      }
    },
    error: (e) => { erreurEncodeur = e; },
  });
  const ferme = () => { try { if (encodeur.state !== 'closed') encodeur.close(); } catch (e) { /* déjà fermé */ } };
  const interrompu = () => { if (signal && signal.aborted) { ferme(); throw new DOMException('Export annulé', 'AbortError'); } };
  try {
    encodeur.configure(config);
    const c = document.createElement('canvas');
    c.width = largeur;
    c.height = hauteur;
    let temps = 0;   // en microsecondes
    for (let k = 0; k < programme.length; k++) {
      interrompu();
      if (erreurEncodeur) throw erreurEncodeur;
      progres(k + 1, programme.length);
      const p = programme[k], avant = programme[k - 1];
      if (!avant || avant.i !== p.i || avant.generique !== p.generique) {   // une image répétée n'est pas redessinée
        if (vertical) dessineVertical(c, film, vue, p.i, options.bandeaux);
        else dessineExport(c, film, options.echelle, false, p.i);   // pas de transparence dans la vidéo : le fond est plein
        if (p.generique) dessineGenerique(c);
      }
      const cadre = new VideoFrame(c, { timestamp: temps, duration: p.duree * 1000 });
      encodeur.encode(cadre, { keyFrame: k % 50 === 0 });
      cadre.close();
      temps += p.duree * 1000;
      // on rend la main au navigateur (page vivante, annulation possible) et on ne laisse pas l'encodeur s'engorger
      do { await new Promise((ok) => setTimeout(ok, 0)); interrompu(); } while (encodeur.encodeQueueSize > 6);
    }
    await encodeur.flush();
    interrompu();
    if (erreurEncodeur) throw erreurEncodeur;
  } finally {
    ferme();
  }
  if (morceaux.length !== programme.length) throw new Error(`l'encodeur a rendu ${morceaux.length} images au lieu de ${programme.length}`);
  if (options.codec === 'h264' && !description) throw new Error('l\'encodeur H.264 n\'a pas donné sa description (avcC)');
  morceaux.sort((a, b) => a.ts - b.ts);
  const m = mentions(film, n - 1);
  const mentionsMP4 = libre
    ? { droits: `© xysticus, ${m.licence}`, titre: m.titre, commentaire: CITATION }
    : { titre: `Tresse ${titreDuSens(film.lettres, film.sens || 'nouer', nomMot)}, vue « ${NOMS_DE_VUE[film.mode]} »`, commentaire: m.description };
  return construitMP4({
    largeur, hauteur, niveau, codec: options.codec, avcC: description,
    echantillons: morceaux.map((x, k) => ({ octets: x.octets, cle: x.cle, duree: programme[k].duree })),
    mentions: mentionsMP4,
  });
}

// ---------------------------------------------------------------- SVG

// Douglas–Peucker sur une polyligne à plat (x, y, x, y, …) : garde les points à plus de `tolerance` du segment qui les relie.
function simplifie(p, tolerance) {
  const n = p.length / 2;
  if (n <= 2) return Array.from(p);
  const garde = new Uint8Array(n);
  garde[0] = garde[n - 1] = 1;
  const pile = [[0, n - 1]];
  const t2 = tolerance * tolerance;
  while (pile.length) {
    const [a, b] = pile.pop();
    const ax = p[2 * a], ay = p[2 * a + 1], dx = p[2 * b] - ax, dy = p[2 * b + 1] - ay;
    const l2 = dx * dx + dy * dy;
    let pire = -1, indice = -1;
    for (let i = a + 1; i < b; i++) {
      const ex = p[2 * i] - ax, ey = p[2 * i + 1] - ay;
      let d2;
      if (l2 === 0) d2 = ex * ex + ey * ey;
      else {
        const u = Math.max(0, Math.min(1, (ex * dx + ey * dy) / l2));
        const fx = ex - u * dx, fy = ey - u * dy;
        d2 = fx * fx + fy * fy;
      }
      if (d2 > pire) { pire = d2; indice = i; }
    }
    if (pire > t2) { garde[indice] = 1; pile.push([a, indice], [indice, b]); }
  }
  const r = [];
  for (let i = 0; i < n; i++) if (garde[i]) r.push(p[2 * i], p[2 * i + 1]);
  return r;
}

const points2 = (p) => { const s = []; for (let k = 0; k + 1 < p.length; k += 2) s.push(`${nombre3(p[k])},${nombre3(p[k + 1])}`); return s.join(' '); };

// Le SVG de la liste de tracé (la même que celle du canvas : le SVG montre ce qu'on voit). Pas de texte dans l'image, donc pas de polices.
function svgDeListe(liste, largeur, hauteur, m) {
  const sortie = [];
  sortie.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${hauteur}" width="${largeur}" height="${hauteur}">`);
  sortie.push(`<title>${echappeXML(m.titre)}</title>`);
  sortie.push(`<desc>${echappeXML(m.description)}</desc>`);
  if (liste.fond) sortie.push(`<rect width="${largeur}" height="${hauteur}" fill="${liste.fond}"/>`);
  const v = liste.vue;
  sortie.push(`<g${v ? ` transform="matrix(${nombre3(v.s)} 0 0 ${nombre3(v.s)} ${nombre3(v.tx)} ${nombre3(v.ty)})"` : ''} fill="none" stroke-linecap="round" stroke-linejoin="round">`);
  for (const e of liste.elements) {
    if (e.type === 'ligne') {
      if (e.pts.length < 4) continue;
      sortie.push(`<polyline points="${points2(simplifie(e.pts, 0.15))}" stroke="${e.couleur}" stroke-width="${nombre3(e.largeur)}"/>`);
    } else if (e.type === 'segments') {
      const s = e.pts;
      if (!e.opacites) {
        let d = '';
        for (let k = 0; k + 3 < s.length; k += 4) d += `M${nombre3(s[k])} ${nombre3(s[k + 1])}L${nombre3(s[k + 2])} ${nombre3(s[k + 3])}`;
        sortie.push(`<path d="${d}" stroke="${e.couleur}" stroke-width="${nombre3(e.largeur)}"/>`);
      } else {
        for (let j = 0; 4 * j + 3 < s.length; j++) {   // un segment à la fois : chacun a sa propre opacité
          if (!(e.opacites[j] > 0.004)) continue;
          sortie.push(`<path d="M${nombre3(s[4 * j])} ${nombre3(s[4 * j + 1])}L${nombre3(s[4 * j + 2])} ${nombre3(s[4 * j + 3])}" stroke="${e.couleur}" stroke-width="${nombre3(e.largeur)}" stroke-opacity="${nombre3(e.opacites[j])}"/>`);
        }
      }
    } else if (e.type === 'disques') {
      for (let k = 0; k + 1 < e.pts.length; k += 2) sortie.push(`<circle cx="${nombre3(e.pts[k])}" cy="${nombre3(e.pts[k + 1])}" r="${nombre3(e.rayon)}" fill="${e.couleur}" stroke="none"/>`);
    }
  }
  sortie.push('</g>', '</svg>');
  return sortie.join('\n') + '\n';
}

function exporteSVG(lecteur, transparent) {
  const liste = listeDeTrace(lecteur.images[lecteur.imageCourante()], lecteur.mode, lecteur.vue, lecteur.construction);
  if (transparent) liste.fond = null;
  const texte = svgDeListe(liste, lecteur.canvas.width, lecteur.canvas.height, mentions(lecteur));
  telecharge(new Blob([texte], { type: 'image/svg+xml' }), nomDeFichier(lecteur, 'svg'));
}

// ---------------------------------------------------------------- JSON

// Les nombres des tableaux (Float32Array, tableaux de Float32Array) arrondis au millième : pour retracer avec matplotlib, pgfplots, etc.
function pourJSON(v) {
  if (v instanceof Float32Array || v instanceof Float64Array) return Array.from(v, nombre3);
  if (Array.isArray(v)) return v.map(pourJSON);
  if (typeof v === 'number') return nombre3(v);
  return v;
}

function exporteJSON(lecteur) {
  const image = lecteur.images[lecteur.imageCourante()];
  const m = mentions(lecteur);
  const sortie = {};
  if (m.auteur) Object.assign(sortie, { auteur: m.auteur, licence: m.licence, source: URL_PROJET, citation: CITATION });
  else Object.assign(sortie, { cree_avec: 'Ardoise à tresse', source: URL_PROJET });
  if (!MODES_LIBRES.has(lecteur.mode)) Object.assign(sortie, { mot: lecteur.lettres.slice(), vue: NOMS_DE_VUE[lecteur.mode] });
  else sortie.vue = NOMS_DE_VUE[lecteur.mode];
  sortie.image = lecteur.imageCourante() + 1;
  sortie.images = lecteur.images.length;
  sortie.cadre = [lecteur.canvas.width, lecteur.canvas.height];
  if (lecteur.vue) sortie.zoom = { echelle: nombre3(lecteur.vue.s), tx: nombre3(lecteur.vue.tx), ty: nombre3(lecteur.vue.ty) };
  if (!MODES_LIBRES.has(lecteur.mode)) Object.assign(sortie, { couleurs: PALETTE.slice(), fond: FOND });
  // tous les champs de l'image (lacets, trous, clou, points fixes, lignes de construction…), sans les champs d'étude du banc d'essai
  for (const [nom, valeur] of Object.entries(image)) {
    if (nom === 'chapitres' || nom === 'maillage' || nom === 'etude' || nom === 'ab') continue;
    sortie[nom] = pourJSON(valeur);
  }
  telecharge(new Blob([JSON.stringify(sortie)], { type: 'application/json' }), nomDeFichier(lecteur, 'json'));
}

// ---------------------------------------------------------------- le menu « ⤓ Exporter »

// Rend l'élément à mettre dans la barre du lecteur : un bouton qui ouvre le menu (au clic ; Échap ou un clic ailleurs le ferme et
// rend le focus au bouton).
function menuExport(lecteur) {
  const libre = MODES_LIBRES.has(lecteur.mode);
  const id = 'export-' + lecteur.mode;
  const zone = document.createElement('span');
  zone.className = 'export';
  const tailles = [1, 2, 4].map((e) => `<option value="${e}"${e === 2 ? ' selected' : ''}>${lecteur.canvas.width * e} × ${lecteur.canvas.height * e}</option>`).join('');
  zone.innerHTML =
    `<button type="button" class="bouton-export" aria-haspopup="true" aria-expanded="false" aria-controls="${id}" title="Exporter l'image en cours" aria-label="Exporter l'image en cours">${ICONE_EXPORT}</button>` +
    `<div class="menu-export" id="${id}" role="group" aria-label="Exporter l'image en cours" hidden>` +
    `<label>Taille des images <select class="taille">${tailles}</select></label>` +
    (libre ? '' : `<label><input type="checkbox" class="transparent"> fond transparent</label>`) +
    `<button type="button" data-export="png">Image PNG</button>` +
    (libre ? '' : `<button type="button" data-export="svg">Image SVG</button>`) +
    `<button type="button" data-export="json">Données JSON</button>` +
    `<label>Format du film <select class="taille-film">${[1, 2].map((e) => `<option value="${e}"${e === 1 ? ' selected' : ''}>carré ${lecteur.canvas.width * e} × ${lecteur.canvas.height * e}</option>`).join('')}` +
    (libre ? '' : `<option value="vertical">vertical 1080 × 1920, recadré (réseaux sociaux)</option>`) + `</select></label>` +
    (libre ? '' : `<label class="ligne-bandeaux" hidden><input type="checkbox" class="bandeaux" checked> titre et mention</label>`) +
    `<label>Codec <select class="codec"><option value="h264" selected>H.264 (Instagram, la plupart des lecteurs)</option><option value="av1">AV1 (plus léger)</option></select></label>` +
    `<button type="button" data-export="film" title="Un film MP4, fabriqué par ton navigateur : rien n'est envoyé nulle part. Il suit le sens des films choisi (nouer, dénouer…)">Film MP4</button>` +
    `<p class="av1-export" hidden></p>` +
    (lecteur.aDesChapitres() ? `<button type="button" data-export="zip" title="Une image PNG par image clé : l'état de départ, puis l'état après chaque lettre">Images clés (zip, ${lecteur.chapitres.length} images)</button>` : '') +
    (libre ? `<p class="licence-export">Ces images sont sous licence <a href="${URL_CC_BY}" target="_blank" rel="noopener">CC BY 4.0</a> : cite xysticus et le projet (<a href="${URL_LICENCES}" target="_blank" rel="noopener">licences</a>).</p>` : '') +
    `<p class="progression-export" role="status" hidden></p>` +
    `<progress class="barre-export" hidden></progress>` +
    `<button type="button" class="annuler-export" hidden>Annuler</button>` +
    `<p class="erreur-export" role="alert" hidden></p>` +
    `</div>`;
  const bouton = zone.querySelector('.bouton-export');
  const menu = zone.querySelector('.menu-export');
  const erreur = zone.querySelector('.erreur-export');
  const progression = zone.querySelector('.progression-export');
  const barre = zone.querySelector('.barre-export');
  const annuler = zone.querySelector('.annuler-export');
  const boutonFilm = zone.querySelector('button[data-export=film]');
  const phraseAV1 = zone.querySelector('.av1-export');
  let controle = null;   // l'AbortController de l'export en cours (le menu ne se ferme pas pendant ce temps ; Échap l'annule)
  const choixCodec = zone.querySelector('.codec'), choixFormat = zone.querySelector('.taille-film'), ligneBandeaux = zone.querySelector('.ligne-bandeaux');
  choixFormat.onchange = () => { if (ligneBandeaux) ligneBandeaux.hidden = choixFormat.value !== 'vertical'; };
  CODECS_DISPONIBLES.then((dispo) => {
    for (const o of choixCodec.options) if (!dispo[o.value]) { o.disabled = true; o.textContent += ' : indisponible ici'; }
    if (!dispo.h264 && dispo.av1) choixCodec.value = 'av1';
    if (dispo.h264 || dispo.av1) return;
    boutonFilm.disabled = true;
    boutonFilm.dataset.indisponible = '1';
    phraseAV1.textContent = 'Ton navigateur ne sait fabriquer ni H.264 ni AV1 : essaie Firefox ou Chrome. Les autres exports restent disponibles.';
    phraseAV1.hidden = false;
  });
  const ferme = (rendFocus) => {
    if (controle) return;   // un export est en cours : on l'annule (Échap, bouton), on ne ferme pas
    menu.hidden = true;
    bouton.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', dehors, true);
    document.removeEventListener('keydown', touche, true);
    if (rendFocus) bouton.focus();
  };
  const dehors = (e) => { if (!zone.contains(e.target)) ferme(false); };
  const touche = (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (controle) controle.abort(); else ferme(true); } };
  const ouvre = () => {
    lecteur.arrete();   // on exporte l'image qu'on voit
    erreur.hidden = true;
    progression.hidden = true;
    menu.hidden = false;
    bouton.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', dehors, true);
    document.addEventListener('keydown', touche, true);
    menu.querySelector('button').focus();
  };
  bouton.onclick = () => (menu.hidden ? ouvre() : ferme(true));
  menu.querySelectorAll('button[data-export]').forEach((b) => {
    b.onclick = async () => {
      const echelle = Number(menu.querySelector('.taille').value);
      const case_ = menu.querySelector('.transparent');
      const transparent = !!case_ && case_.checked;
      const boutons = menu.querySelectorAll('button[data-export]');
      boutons.forEach((x) => { x.disabled = true; });
      erreur.hidden = true;
      controle = new AbortController();
      annuler.hidden = false;
      annuler.onclick = () => controle.abort();
      try {
        if (b.dataset.export === 'film') {
          // une photo du film : un nouveau mot pendant l'export ne le mélange pas
          const photo = { mode: lecteur.mode, images: lecteur.images, vue: lecteur.vue, construction: lecteur.construction, lettres: lecteur.lettres.slice(), canvas: lecteur.canvas, ips: lecteur.ips,
            sens: lecteur.sens, ordre: lecteur.ordre.slice() };
          barre.hidden = false;
          const format = choixFormat.value;
          const options = { format: format === 'vertical' ? 'vertical' : 'carre', echelle: format === 'vertical' ? 1 : Number(format),
            bandeaux: !!ligneBandeaux && zone.querySelector('.bandeaux').checked, codec: choixCodec.value };
          const blob = await exporteFilm(photo, options, (j, n) => {
            progression.textContent = `image ${j} sur ${n}…`;
            progression.hidden = false;
            barre.max = n;
            barre.value = j;
          }, controle.signal);
          telecharge(blob, nomDeFichier(lecteur, 'mp4', 'film' + (lecteur.sens && lecteur.sens !== 'nouer' ? '-' + lecteur.sens : '') + (options.format === 'vertical' ? '-vertical' : '')));
        } else if (b.dataset.export === 'png') await exportePNG(lecteur, echelle, transparent);
        else if (b.dataset.export === 'zip') {
          await exporteZipCles(lecteur, echelle, transparent, (j, n) => { progression.textContent = `image clé ${j} sur ${n}…`; progression.hidden = false; });
        }
        else if (b.dataset.export === 'svg') exporteSVG(lecteur, transparent);
        else exporteJSON(lecteur);
        controle = null;
        ferme(true);
      } catch (e) {
        if (e && e.name === 'AbortError') { erreur.textContent = 'Export annulé.'; } else { erreur.textContent = 'Export impossible : ' + e.message; }
        erreur.hidden = false;
      } finally {
        controle = null;
        boutons.forEach((x) => { x.disabled = !!x.dataset.indisponible; });
        progression.hidden = true;
        barre.hidden = true;
        annuler.hidden = true;
      }
    };
  });
  return zone;
}
