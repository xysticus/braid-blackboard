'use strict';
// Le moteur WebGL 2 du banc 3D des bijoux, écrit à la main, sans dépendance : un plateau de velours incliné, des perles ou des maillons
// posés dessus, des épingles dorées (les trous), un fermoir (le clou), des ombres de contact. Voir README.md.
//
// Le repère du monde : x vers la droite, y vers le haut, z vers la personne qui regarde. Le plateau passe par l'origine ; son repère est
// (U, V, N) : U = (1, 0, 0) vers la droite, V vers le haut du plateau, N sa normale ; incliné de t à partir de la verticale (0 : debout,
// face à la caméra ; 90° : à plat), V = (0, cos t, −sin t) et N = (0, sin t, cos t).

const Bijoux3D = (() => {
  const VS = `#version 300 es
  in vec3 a_pos; in vec3 a_norm;
  in vec4 a_m0; in vec4 a_m1; in vec4 a_m2; in vec4 a_m3;
  in vec4 a_col;
  uniform mat4 u_vp;
  out vec3 v_wpos; out vec3 v_n; out vec4 v_col; out vec3 v_loc;
  void main() {
    mat4 m = mat4(a_m0, a_m1, a_m2, a_m3);
    vec4 w = m * vec4(a_pos, 1.0);
    v_wpos = w.xyz; v_n = normalize(mat3(m) * a_norm); v_col = a_col; v_loc = a_pos;
    gl_Position = u_vp * w;
  }`;
  // a_col : rgb, et la matière dans a : 0 velours, 1 perle, 2 métal, 4 ombre de contact
  const FS = `#version 300 es
  precision highp float;
  in vec3 v_wpos; in vec3 v_n; in vec4 v_col; in vec3 v_loc;
  uniform vec3 u_eye; uniform vec3 u_ldir; uniform float u_lum; uniform vec3 u_ldir2; uniform float u_lum2;
  out vec4 o;
  float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main() {
    int mat = int(v_col.a + 0.5);
    if (mat == 4) { float r = length(v_loc.xy); o = vec4(0.0, 0.0, 0.0, 0.55 * clamp(1.0 - r * r, 0.0, 1.0)); return; }
    vec3 N = normalize(v_n), V = normalize(u_eye - v_wpos), L = normalize(u_ldir), H = normalize(L + V), L2 = normalize(u_ldir2), H2 = normalize(L2 + V), c = v_col.rgb, col;
    float nl = max(dot(N, L), 0.0) * u_lum + max(dot(N, L2), 0.0) * u_lum2, nv = max(dot(N, V), 0.0), fr = pow(1.0 - nv, 3.0);
    float amb = 0.26;
    if (mat == 0) {   // le velours : un grain fin, et le lustre des poils qui accroche la lumière rasante
      float g = hash(floor(v_wpos * 220.0));
      col = c * (amb + (1.0 - amb) * nl) * (0.93 + 0.14 * g) + (0.5 * c + 0.12) * fr * 0.9;
    } else if (mat == 1) {   // la perle : un cœur doux, un reflet, un voile irisé au bord
      float spec = pow(max(dot(N, H), 0.0), 80.0) * u_lum + pow(max(dot(N, H2), 0.0), 80.0) * u_lum2;
      col = c * (amb + (1.0 - amb) * nl) + vec3(1.0) * spec * 0.85 + mix(vec3(0.95, 0.78, 0.86), vec3(0.72, 0.86, 0.97), N.y * 0.5 + 0.5) * fr * 0.4;
    } else {   // l'or : un environnement chaud, un reflet net
      vec3 R = reflect(-V, N);
      float e = clamp(R.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 env = mix(vec3(0.10, 0.07, 0.05), vec3(1.0, 0.92, 0.76), pow(e, 1.5));
      float spec = pow(max(dot(N, H), 0.0), 110.0) * u_lum + pow(max(dot(N, H2), 0.0), 110.0) * u_lum2;
      col = c * env * (0.5 + 0.6 * nl) * 1.15 + vec3(1.0) * spec;
    }
    o = vec4(col, 1.0);
  }`;

  // ------------------------------------------------------------ les maillages (positions et normales entrelacées, indices)

  function sphere(nlat = 14, nlon = 22) {
    const v = [], ix = [];
    for (let i = 0; i <= nlat; i++) for (let j = 0; j <= nlon; j++) {
      const th = Math.PI * i / nlat, ph = 2 * Math.PI * j / nlon, x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph);
      v.push(x, y, z, x, y, z);
    }
    for (let i = 0; i < nlat; i++) for (let j = 0; j < nlon; j++) { const a = i * (nlon + 1) + j, b = a + nlon + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    return { v: new Float32Array(v), ix: new Uint32Array(ix) };
  }
  function cylindre(n = 14) {   // le côté d'un cylindre de rayon 1 et de hauteur 1, de y = 0 à y = 1
    const v = [], ix = [];
    for (let j = 0; j <= n; j++) { const a = 2 * Math.PI * j / n, c = Math.cos(a), s = Math.sin(a); v.push(c, 0, s, c, 0, s, c, 1, s, c, 0, s); }
    for (let j = 0; j < n; j++) { const a = 2 * j; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    return { v: new Float32Array(v), ix: new Uint32Array(ix) };
  }
  function anneauOvale(nu = 44, nv = 12, a = 1, b = 0.55, rt = 0.27) {   // un maillon : un tube de rayon rt le long d'une ellipse de demi-axes a et b, dans le plan xy
    const v = [], ix = [];
    for (let i = 0; i <= nu; i++) {
      const u = 2 * Math.PI * i / nu, px = a * Math.cos(u), py = b * Math.sin(u), ln = Math.hypot(b * Math.cos(u), a * Math.sin(u)), nx = b * Math.cos(u) / ln, ny = a * Math.sin(u) / ln;
      for (let j = 0; j <= nv; j++) {
        const w = 2 * Math.PI * j / nv, c = Math.cos(w), s = Math.sin(w);
        v.push(px + rt * c * nx, py + rt * c * ny, rt * s, c * nx, c * ny, s);
      }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = i * (nv + 1) + j, q = p + nv + 1; ix.push(p, q, p + 1, q, q + 1, p + 1); }
    return { v: new Float32Array(v), ix: new Uint32Array(ix) };
  }
  function boite() {   // un cube de côté 1, centré
    const v = [], ix = [];
    const faces = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    faces.forEach(([n, a, b], f) => {
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) v.push(0.5 * (n[0] + s * a[0] + t * b[0]), 0.5 * (n[1] + s * a[1] + t * b[1]), 0.5 * (n[2] + s * a[2] + t * b[2]), n[0], n[1], n[2]);
      ix.push(4 * f, 4 * f + 1, 4 * f + 2, 4 * f, 4 * f + 2, 4 * f + 3);
    });
    return { v: new Float32Array(v), ix: new Uint32Array(ix) };
  }
  function disque(n = 20) {   // l'ombre de contact : un disque de rayon 1 dans le plan xy
    const v = [0, 0, 0, 0, 0, 1], ix = [];
    for (let j = 0; j <= n; j++) { const a = 2 * Math.PI * j / n; v.push(Math.cos(a), Math.sin(a), 0, 0, 0, 1); }
    for (let j = 1; j <= n; j++) ix.push(0, j, j + 1);
    return { v: new Float32Array(v), ix: new Uint32Array(ix) };
  }

  // ------------------------------------------------------------ les matrices (colonne par colonne, comme WebGL)

  const produit = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + l] * b[c * 4 + k]; r[c * 4 + l] = s; } return r; };
  const perspective = (fov, rapport, pres, loin) => { const f = 1 / Math.tan(fov / 2), r = new Float32Array(16); r[0] = f / rapport; r[5] = f; r[10] = (loin + pres) / (pres - loin); r[11] = -1; r[14] = 2 * loin * pres / (pres - loin); return r; };
  function regarde(oeil, cible) {
    const sous = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norme = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
    const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const f = norme(sous(cible, oeil)), s = norme(croix(f, [0, 1, 0])), u = croix(s, f);
    return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -pt(s, oeil), -pt(u, oeil), pt(f, oeil), 1]);
  }

  // ------------------------------------------------------------ le moteur

  const PAS = 20;   // flottants par instance : la matrice (16) et (r, v, b, matière)

  function cree(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL 2 indisponible dans ce navigateur');
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    const loc = (n) => gl.getAttribLocation(prog, n), uni = (n) => gl.getUniformLocation(prog, n);
    const L = { pos: loc('a_pos'), norm: loc('a_norm'), m: [0, 1, 2, 3].map((i) => loc('a_m' + i)), col: loc('a_col') };
    const U = { vp: uni('u_vp'), eye: uni('u_eye'), ldir: uni('u_ldir'), lum: uni('u_lum'), ldir2: uni('u_ldir2'), lum2: uni('u_lum2') };
    const maillage = (m) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(L.pos); gl.vertexAttribPointer(L.pos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(L.norm); gl.vertexAttribPointer(L.norm, 3, gl.FLOAT, false, 24, 12);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.ix, gl.STATIC_DRAW);
      const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(L.m[i]); gl.vertexAttribPointer(L.m[i], 4, gl.FLOAT, false, PAS * 4, i * 16); gl.vertexAttribDivisor(L.m[i], 1); }
      gl.enableVertexAttribArray(L.col); gl.vertexAttribPointer(L.col, 4, gl.FLOAT, false, PAS * 4, 64); gl.vertexAttribDivisor(L.col, 1);
      return { vao, inst, n: m.ix.length };
    };
    const M = { sphere: maillage(sphere()), cylindre: maillage(cylindre()), anneau: maillage(anneauOvale()), boite: maillage(boite()), disque: maillage(disque()) };
    const ordre = ['boite', 'disque', 'cylindre', 'sphere', 'anneau'];

    // scene : { camera: { azimut, elevation, distance, focale } (degrés), lumiere: { azimut, hauteur, intensite }, fond: [r, v, b],
    //           groupes: { boite|disque|cylindre|sphere|anneau: Float32Array (PAS par instance) } }
    function dessine(scene) {
      const dpr = window.devicePixelRatio || 1, w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      const f = scene.fond || [0.04, 0.04, 0.06];
      gl.clearColor(f[0], f[1], f[2], 1); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const c = scene.camera, rad = Math.PI / 180, az = c.azimut * rad, el = c.elevation * rad;
      const oeil = [c.distance * Math.cos(el) * Math.sin(az), c.distance * Math.sin(el), c.distance * Math.cos(el) * Math.cos(az)];
      const vp = produit(perspective(c.focale * rad, w / Math.max(1, h), 0.2, 200), regarde(oeil, [0, 0, 0]));
      const l = scene.lumiere, la = l.azimut * rad, lh = l.hauteur * rad;
      gl.useProgram(prog);
      gl.uniformMatrix4fv(U.vp, false, vp); gl.uniform3fv(U.eye, oeil);
      gl.uniform3f(U.ldir, Math.cos(lh) * Math.sin(la), Math.sin(lh), Math.cos(lh) * Math.cos(la)); gl.uniform1f(U.lum, l.intensite);
      const l2 = scene.lumiere2 || { azimut: 0, hauteur: 45, intensite: 0 }, la2 = l2.azimut * rad, lh2 = l2.hauteur * rad;
      gl.uniform3f(U.ldir2, Math.cos(lh2) * Math.sin(la2), Math.sin(lh2), Math.cos(lh2) * Math.cos(la2)); gl.uniform1f(U.lum2, l2.intensite);
      for (const nom of ordre) {
        const d = scene.groupes[nom];
        if (!d || !d.length) continue;
        const m = M[nom];
        gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
        if (nom === 'disque') { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
        gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, d.length / PAS);
        if (nom === 'disque') { gl.disable(gl.BLEND); gl.depthMask(true); }
      }
      const px = new Uint8Array(4); gl.readPixels(w >> 1, h >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { oeil, erreur: gl.getError(), taille: [w, h], pixel: Array.from(px) };
    }
    return { dessine };
  }

  // Écrit une instance : trois colonnes (déjà à l'échelle), la position, la couleur et la matière.
  function ecrit(tab, k, ex, ey, ez, p, col, matiere) {
    const o = k * PAS;
    tab[o] = ex[0]; tab[o + 1] = ex[1]; tab[o + 2] = ex[2]; tab[o + 3] = 0;
    tab[o + 4] = ey[0]; tab[o + 5] = ey[1]; tab[o + 6] = ey[2]; tab[o + 7] = 0;
    tab[o + 8] = ez[0]; tab[o + 9] = ez[1]; tab[o + 10] = ez[2]; tab[o + 11] = 0;
    tab[o + 12] = p[0]; tab[o + 13] = p[1]; tab[o + 14] = p[2]; tab[o + 15] = 1;
    tab[o + 16] = col[0]; tab[o + 17] = col[1]; tab[o + 18] = col[2]; tab[o + 19] = matiere;
  }
  return { cree, ecrit, PAS };
})();
