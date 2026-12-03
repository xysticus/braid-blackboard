'use strict';
// Exporte en JSON le film des lacets de la page (lacets conformes détendus : mode conforme_detendu) d'un mot de tresse, calculé par
// web/ardoise_lib.js sous node : pour chaque image, les lacets (polylignes x, y), les trous et le clou, en pixels de l'image de 800 × 800.
// Usage : node etude/blender/exporte_film.js "1 -2 1 -2" sortie.json
globalThis.self = globalThis;
const path = require('path'), fs = require('fs');
require(path.join(__dirname, '..', '..', 'web', 'ardoise_lib.js'));
const mot = process.argv[2].trim().split(/\s+/).map(Number);
const images = [];
const t0 = Date.now();
const message = self.ardoise.film('conforme_detendu', mot, (im, k, total) => {
  const paires = (a) => { const r = []; for (let j = 0; j + 1 < a.length; j += 2) r.push([a[j], a[j + 1]]); return r; };
  images.push({ lacets: im.lacets.map((l) => paires(Array.from(l))), trous: paires(Array.from(im.trous)), clou: paires(Array.from(im.clou))[0] });
});
fs.writeFileSync(process.argv[3], JSON.stringify({ mot, images }));
console.log(`${images.length} images en ${((Date.now() - t0) / 1000).toFixed(1)} s${message ? ' ; ' + message : ''}`);
