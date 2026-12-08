// Gemelo digital: convierte el patrón en geometría 3D.
// Cada vuelta es un anillo: radio = puntos × ancho del punto ÷ 2π; cada vuelta sube un alto de fila.
let COLORES = {};
const W = 21;      // ancho de un punto (px de foto), medido en la foto
const H = 19.5;    // alto de una fila de pb (px de foto), medido en la foto
const FMIN = 0.55; // el relleno hace que hasta las vueltas de aumento suban algo
const CM_POR_PX = 0.36 / 21; // medido con cinta: un punto mide ~3,6 mm de ancho

function radioDe(n) { return n * W / (2 * Math.PI); }

function expandir(pieza) {
  const bandas = [];
  pieza.vueltas.forEach((vu, vi) => {
    if (vu.n == null) return;
    const reps = vu.r || 1, m = /^[VF](\d+)/.exec(vu.v), base = m ? +m[1] : null;
    for (let j = 0; j < reps; j++) bandas.push({ vi, n: vu.n, h: vu.h || 1, c: vu.c, arco: vu.arco || 1, volante: !!vu.volante, borde: !!vu.borde, pina: !!vu.pina, campana: !!vu.campana, mechones: !!vu.mechones, mechas: vu.mechas || null, interno: !!vu.interno, motivo: vu.motivo || null, rep: j, num: base != null ? base + j : null });
  });
  return bandas;
}

// Perfil de una pieza tejida en espiral: lista de anillos {r, y, ola}
function perfil(bandas, o) {
  const dir = o.dir || 1, anillos = [];
  let r = o.inicio === 'polo' ? 0 : radioDe(bandas[0].n), y = o.y0 || 0;
  anillos.push({ r, y, ola: null });
  for (const b of bandas) {
    const meta = radioDe(b.n) * (o.k || 1);
    let rn = meta, ola = null;
    if (b.campana) rn = Math.min(meta, r + (o.abre || 0.62) * H * b.h); // falda de campana: se abre al caer, sin ondas
    else if (b.volante) {
      rn = Math.min(meta, r + 0.5 * H * b.h);
      const exceso = meta / rn - 1;
      if (exceso > 0.02) { const k = Math.max(6, Math.round(b.n / 8)); ola = { k, A: Math.min(2 * rn * Math.sqrt(exceso) / k, 26) }; }
    }
    const dr = rn - r, hh = H * b.h;
    const dy = Math.sqrt(Math.max(hh * hh - dr * dr, (FMIN * hh) ** 2));
    y += dir * dy; r = rn;
    anillos.push({ r, y, ola });
  }
  for (let it = 0; it < (o.suavizar || 0); it++)
    for (let i = 1; i < anillos.length - 1; i++) anillos[i].y += 0.5 * ((anillos[i - 1].y + anillos[i + 1].y) / 2 - anillos[i].y);
  return anillos;
}

// Relleno: la pieza se infla como un globo. Cada fila conserva su largo (alto de fila)
// y ningún anillo puede ser más ancho de lo que permiten sus puntos.
function inflar(anillos, bandas, o) {
  const p = anillos.map(a => ({ r: a.r, y: a.y }));
  const L = bandas.map(b => H * b.h), rc = [anillos[0].r, ...bandas.map(b => radioDe(b.n) * (o.estira || 1.04))];
  const n = p.length - 1, polo0 = anillos[0].r === 0, poloN = !!o.cierra, y0 = p[0].y, dir = o.dir || 1;
  for (let it = 0; it < (o.iter || 400); it++) {
    for (let i = 1; i <= n; i++) {
      const a = p[i - 1], b = p[Math.min(i + 1, n)], tr = b.r - a.r, ty = b.y - a.y, m = Math.hypot(tr, ty) || 1;
      const f = (o.presion || 1.6) * (i === n && poloN ? 1.4 : 1);
      p[i].r += dir * ty / m * f; p[i].y -= dir * tr / m * f;
    }
    for (let k = 0; k < 8; k++) {
      for (let i = 1; i <= n; i++) {
        const a = p[i - 1], b = p[i], dr = b.r - a.r, dy = b.y - a.y, d = Math.hypot(dr, dy) || 1e-6, e = (d - L[i - 1]) / d;
        if (i === 1) { b.r -= dr * e; b.y -= dy * e; } else { a.r += dr * e / 2; a.y += dy * e / 2; b.r -= dr * e / 2; b.y -= dy * e / 2; }
      }
      p[0].r = anillos[0].r; p[0].y = y0;
      for (let i = 1; i <= n; i++) { p[i].r = Math.max(0, Math.min(p[i].r, rc[i])); if (o.suelo != null && p[i].y < o.suelo) p[i].y = o.suelo; }
      if (poloN) p[n].r = 0;
      if (polo0) p[0].r = 0;
    }
  }
  for (let k = 0; k < (o.suaveR || 0); k++) { const r = p.map(q => q.r); for (let i = 1; i < n; i++) p[i].r = (r[i - 1] + 2 * r[i] + r[i + 1]) / 4; }
  return p.map((q, i) => ({ r: q.r, y: q.y, ola: null }));
}

let TEX = null;
function texturaPunto() {
  if (TEX) return TEX;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(12, 10); g.lineTo(31, 54); g.moveTo(52, 10); g.lineTo(33, 54); g.stroke();
  g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 60, 64, 4);
  TEX = new THREE.CanvasTexture(c); TEX.wrapS = TEX.wrapT = THREE.RepeatWrapping;
  return TEX;
}

// Malla de anillos: cada banda dibuja exactamente n puntos en su vuelta
function mallaAnillos(anillos, bandas, o) {
  const pos = [], uv = [], col = [], idx = [], rangos = [];
  const forma = o.forma || (() => [1, 1]);
  const color = new THREE.Color();
  let tri = 0;
  // subida de la espiral en cada anillo (la misma para las dos bandas que lo comparten: no se abren huecos)
  const dK = anillos.map((a, k) => { const up = anillos[k + 1] ? anillos[k + 1].y - a.y : null, dn = k > 0 ? a.y - anillos[k - 1].y : null; return up == null ? dn : dn == null ? up : (up + dn) / 2; });
  const pt = (b, an, ri, s, S) => { // un punto del anillo 'an' (fila ri), en la posición s de S
    const [sx, sz, pn] = forma(ri);
    const t = b.arco < 1 ? Math.PI - b.arco * Math.PI + 2 * b.arco * Math.PI * s / S : 2 * Math.PI * s / S;
    const re = an.r + (an.ola ? an.ola.A * Math.sin(an.ola.k * t) : 0);
    let x = re * Math.sin(t) * sx, z = re * Math.cos(t) * sz;
    let yy = an.y;
    if (pn && pn.w > 0) { // las dos piernas unidas por el puente de cadenas: dos círculos con un tramo recto entre ellos
      const sa = Math.abs(Math.sin(t)), ca = Math.abs(Math.cos(t));
      const pr = pn.R * sa <= pn.d * ca ? pn.R / ca : pn.d * sa + Math.sqrt(Math.max(pn.R * pn.R - pn.d * pn.d * ca * ca, 0));
      x += (pr * Math.sin(t) - x) * pn.w; z += (pr * Math.cos(t) - z) * pn.w;
      const hueco = pn.d - 0.55 * pn.R; yy += pn.alza * pn.w * Math.sqrt(Math.max(0, 1 - (x / hueco) ** 2)); // la entrepierna sube en arco entre las piernas
    }
    if (o.espiral) yy += (s / S) * dK[ri]; // cada vuelta sube como una espiral, no como un anillo cerrado
    return [x, yy, z];
  };
  bandas.forEach((b, bi) => {
    const a0 = anillos[bi], a1 = anillos[bi + 1];
    const v0 = pos.length / 3, t0 = tri;
    color.set(COLORES[b.c].hex).multiplyScalar(bi % 2 ? (o.rayas || 0.93) : 1);
    if (b.motivo && b.motivo.tipo === 'onda') { // ondas: el color de arriba (c2) cuelga en picos dentro del de abajo
      const m = b.motivo, S = b.n * 4, nv = 8, cc = new THREE.Color(), c2 = new THREE.Color(COLORES[m.c2].hex), per = m.cada || 6;
      for (let s = 0; s < S; s++) for (let f = 0; f < nv; f++) {
        const x = (s + 0.5) / S * b.n, prof = 1 - 0.8 * Math.cos(2 * Math.PI * x / per), v = b.rep + (f + 0.5) / nv;
        cc.copy(v < prof ? c2 : color);
        const q = pos.length / 3;
        for (const [ss, ff] of [[s, f], [s + 1, f], [s, f + 1], [s + 1, f + 1]]) {
          const p0 = pt(b, a0, bi, ss, S), p1 = pt(b, a1, bi + 1, ss, S), k = ff / nv;
          pos.push(p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k, p0[2] + (p1[2] - p0[2]) * k); uv.push(ss / S * b.n, k); col.push(cc.r, cc.g, cc.b);
        }
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); tri += 2;
      }
      rangos.push({ v0, v1: pos.length / 3, t0, t1: tri, vi: b.vi, base: [color.r, color.g, color.b] });
      return;
    }
    if (b.motivo && b.motivo.filas) { // dibujo de colores: cada punto de la vuelta es un cuadrito de su color
      const m = b.motivo, fila = m.filas[b.rep % m.filas.length], S = b.n * 2, cc = new THREE.Color();
      for (let s = 0; s < S; s++) {
        const k = Math.floor(s / 2), ch = fila[k % fila.length], cn = ch === 'A' ? m.c2 : ch === 'B' ? m.c3 : null;
        if (cn) cc.set(COLORES[cn].hex); else cc.copy(color);
        const q = v0 + (pos.length / 3 - v0);
        [[a0, bi, s, 0], [a0, bi, s + 1, 0], [a1, bi + 1, s, 1], [a1, bi + 1, s + 1, 1]].forEach(([an, ri, ss, f]) => { pos.push(...pt(b, an, ri, ss, S)); uv.push(ss / S * b.n, f); col.push(cc.r, cc.g, cc.b); });
        idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); tri += 2;
      }
      rangos.push({ v0, v1: pos.length / 3, t0, t1: tri, vi: b.vi, base: [color.r, color.g, color.b] });
      return;
    }
    const S = Math.max(24, Math.min(b.volante ? 180 : 120, Math.round(b.n * 1.6)));
    [[a0, bi], [a1, bi + 1]].forEach(([an, ri], fila) => {
      for (let s = 0; s <= S; s++) { pos.push(...pt(b, an, ri, s, S)); uv.push(s / S * b.n, fila); col.push(color.r, color.g, color.b); }
    });
    for (let s = 0; s < S; s++) {
      const a = v0 + s, c = v0 + S + 1 + s;
      idx.push(a, a + 1, c, a + 1, c + 1, c); tri += 2;
    }
    rangos.push({ v0, v1: pos.length / 3, t0, t1: tri, vi: b.vi, base: [color.r, color.g, color.b] });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: texturaPunto(), bumpMap: texturaPunto(), bumpScale: 1.2, roughness: 0.95, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m);
  mesh.userData = { pieza: o.pieza, rangos };
  return mesh;
}

// junta muchas geometrías en una sola (los rizos): menos trabajo para el visor
function unirGeos(geos) {
  let nV = 0, nI = 0; geos.forEach(g => { nV += g.attributes.position.count; nI += g.index.count; });
  const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), idx = new Uint32Array(nI); let ov = 0, oi = 0;
  geos.forEach(g => { pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3); const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx[oi + i] = ix[i] + ov; ov += g.attributes.position.count; oi += ix.length; g.dispose(); });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere(); return out;
}
function material(c, extra) { return new THREE.MeshStandardMaterial(Object.assign({ color: COLORES[c].hex, roughness: 0.9 }, extra || {})); }
function marcar(mesh, pieza, vi) { mesh.userData = { pieza, rangos: [{ t0: 0, t1: Infinity, vi }], simple: true }; return mesh; }
function tubo(puntos, radio, c, pieza, vi) {
  const curva = new THREE.CatmullRomCurve3(puntos.map(p => new THREE.Vector3(...p)));
  return marcar(new THREE.Mesh(new THREE.TubeGeometry(curva, 40, radio, 8, false), material(c)), pieza, vi);
}
function bandaNum(bandas, num) { // tolera patrones editados: si la vuelta no existe, usa la más cercana
  const i = bandas.findIndex(b => b.num === num); if (i >= 0) return i;
  let best = 0, d = Infinity; bandas.forEach((b, k) => { if (b.num != null && Math.abs(b.num - num) < d) { d = Math.abs(b.num - num); best = k; } });
  return Math.min(best, bandas.length - 1);
}
function enPerfil(an, i, f) { return { r: an[i].r + (an[i + 1].r - an[i].r) * f, y: an[i].y + (an[i + 1].y - an[i].y) * f }; }

function tuboCerrado(puntos, radio, c, pieza, vi) {
  const curva = new THREE.CatmullRomCurve3(puntos.map(p => new THREE.Vector3(...p)), true);
  return marcar(new THREE.Mesh(new THREE.TubeGeometry(curva, 160, radio, 10, true), material(c)), pieza, vi);
}

function construirGemelo(scene, patron) {
  COLORES = patron.colores;
  const P = Object.fromEntries(patron.piezas.map(p => [p.id, p]));
  const mallas = [], med = {}, ropa = {};
  const grupos = [];
  const add = m => { scene.add(m); grupos.push(m); m.traverse(x => { if (x.isMesh) mallas.push(x); }); return m; };

  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  // Dónde va cada cosa, en vueltas del patrón. Lo de abajo vale para la muñeca coral y sus hermanas;
  // un patrón con otra estructura trae su propio bloque "gemelo".
  const G = Object.assign({ ojos: 37, ojoSep: 5, ojoN: 54, ojoMM: 12, nariz: 35, orejas: 36, hombro: 19, cuello: 22, cintura: 9,
    peloDesde: 33, cabezaDesde: 25, zapato: 9, puente: 3, brazos: [[-1, 1.15], [1, 1.3]], hombroAfuera: 4 }, patron.gemelo || {});
  // grosor del hilo y relleno: cuánto mide de alto cada fila respecto a su ancho, y cuánto se estira el tejido al rellenar
  const exp = p => { const bs = expandir(p); if (G.altoFila) bs.forEach(b => { b.h *= G.altoFila; }); return bs; };

  // Piernas: la suela es ovalada (más larga hacia adelante); las piernas se abren un poco hacia los pies
  const bP = exp(P.piernas), bPiel = bP.filter(b => !b.borde);
  const aP = inflar(perfil(bPiel, { inicio: 'polo', y0: G.botas ? 0.8 * H : (G.suela || 0) * H }), bPiel, { suelo: 0, suaveR: 3 });
  const iV9 = G.zapato ? bandaNum(bPiel, G.zapato) : -1;
  if (P.piernas.vueltas[0].v === 'V1' && /cad/.test(P.piernas.vueltas[0].t) && P.sandalias) { aP[0].r = radioDe(bPiel[0].n) * 0.75; }
  const viBorde = P.piernas.vueltas.findIndex(v => v.borde);
  const nPierna = bPiel[bPiel.length - 1].n, rPierna = radioDe(nPierna);
  const LP = aP[aP.length - 1].y, dP = rPierna + G.puente / 2 * W, sepPie = dP + (G.zapato ? 121 - radioDe(21) - 1.5 * W : 14);
  const angP = Math.asin(Math.min(0.4, (sepPie - dP) / LP));
  const topePierna = LP * Math.cos(angP);
  const piernas = [];
  [-1, 1].forEach(sd => {
    const g = new THREE.Group(); g.position.x = -5 + sd * sepPie; g.rotation.z = sd * angP;
    g.add(mallaAnillos(aP, bPiel, { pieza: 'piernas', forma: i => i <= iV9 ? [0.86, 1.28] : [1, 1] }));
    if (iV9 >= 0 && viBorde >= 0) {
      const yb = aP[iV9].y;
      const anB = [{ r: radioDe(18) + 3, y: yb - 2 }, { r: radioDe(22) + 4, y: yb + 0.9 * H }];
      g.add(mallaAnillos(anB, [{ vi: viBorde, n: 24, c: P.piernas.vueltas[viBorde].c, arco: 1 }], { pieza: 'piernas', forma: () => [0.92, 1.12] }));
    }
    const viTira = P.piernas.vueltas.findIndex(v => v.v === 'Tira');
    if (iV9 >= 0 && viTira >= 0) { // tira sobre el empeine, de lado a lado del zapato
      const rA = aP[iV9].r + 7, yb = aP[iV9].y, pts = [];
      for (let k = 0; k <= 14; k++) { const f = -1.75 + 3.5 * k / 14; pts.push([rA * 1.02 * Math.sin(f), yb - 4 - 16 * (1 - Math.cos(f)) * 0.5 + 6 * Math.cos(f), rA * 1.18 * Math.cos(f) + 4]); }
      g.add(tubo(pts, 5, P.piernas.vueltas[viTira].c, 'piernas', viTira));
    }
    add(g); piernas.push(g);
  });
  med.pierna = topePierna;
  // Botas: se tejen desde la suela ovalada; quedan por fuera del pie
  if (P.botas) {
    const bBo = exp(P.botas), aBo = perfil(bBo, { inicio: 'abierto', y0: 0 });
    aBo[0].r = radioDe(bBo[0].n) * 0.7;
    const botas = new THREE.Group();
    piernas.forEach(pg => {
      const g = new THREE.Group(); g.position.copy(pg.position); g.rotation.z = pg.rotation.z;
      g.add(mallaAnillos(aBo, bBo, { pieza: 'botas', forma: i => i <= 4 ? [0.82, 1.3] : [lerp(0.82, 1, (i - 4) / 3), lerp(1.3, 1.05, (i - 4) / 3)] }));
      const suela = marcar(new THREE.Mesh(new THREE.CircleGeometry(1, 28), material(bBo[0].c, { side: THREE.DoubleSide })), 'botas', 0);
      suela.rotation.x = Math.PI / 2; suela.scale.set(aBo[1].r * 0.82, aBo[1].r * 1.3, 1); suela.position.y = 1; g.add(suela);
      botas.add(g);
    });
    add(botas); ropa.botas = botas;
  }

  // Sandalias romanas: suela negra con pared, tira con cuentas sobre los dedos, cordones en X sobre el empeine
  // y una pulsera de cuentas en el tobillo (como en la foto)
  if (P.sandalias) {
    const bS = exp(P.sandalias), sand = new THREE.Group(), vI = re => Math.max(0, P.sandalias.vueltas.findIndex(v => re.test(v.v)));
    const viT = vI(/delantera/), viA = vI(/Amarre/), viC = vI(/Cuentas/);
    const anS = [{ r: radioDe(bS[0].n) * 0.6, y: 2 }]; bS.forEach((b, i) => anS.push({ r: radioDe(b.n) + 7, y: i < bS.length - 1 ? 3 + i * 2 : 1.2 * H }));
    const cS = bS[0].c, cu1 = P.sandalias.cuentas || ['amarillo', 'verde'];
    const cuenta = (p, k, vi) => { const b = marcar(new THREE.Mesh(new THREE.SphereGeometry(9, 12, 9), material(cu1[k % cu1.length], { roughness: 0.35 })), 'sandalias', vi); b.position.set(...p); return b; };
    const fx = 0.86, fz = 1.28, nP = aP.length - 1, iT = Math.min(nP, iV9 + 3);
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // un punto sobre la piel del pie/pierna: fila fraccionaria fi, ángulo th (0 = adelante), separado 'off' de la piel
    const enPie = (fi, th, off) => {
      const i0 = Math.max(0, Math.min(nP, Math.floor(fi))), i1 = Math.min(nP, i0 + 1), f = Math.max(0, Math.min(1, fi - i0));
      const r = lerp(aP[i0].r, aP[i1].r, f), y = lerp(aP[i0].y, aP[i1].y, f), k = sm(iV9, iV9 + 1, fi), ax = lerp(fx, 1, k), az = lerp(fz, 1, k);
      return new THREE.Vector3((r * ax + off) * Math.sin(th), y, (r * az + off) * Math.cos(th));
    };
    const porLargo = (pts, n) => { // n puntos repartidos a lo largo de una línea
      const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
      return Array.from({ length: n }, (_, k) => { const d = L[L.length - 1] * (k + 0.5) / n; let i = 1; while (i < L.length - 1 && L[i] < d) i++; return pts[i - 1].clone().lerp(pts[i], (d - L[i - 1]) / (L[i] - L[i - 1] || 1)); });
    };
    piernas.forEach(pg => {
      const g = new THREE.Group(); g.position.copy(pg.position); g.rotation.z = pg.rotation.z;
      g.add(mallaAnillos(anS, bS, { pieza: 'sandalias', forma: () => [fx, fz] }));
      const suela = marcar(new THREE.Mesh(new THREE.CircleGeometry(1, 28), material(cS, { side: THREE.DoubleSide })), 'sandalias', 0);
      suela.rotation.x = Math.PI / 2; suela.scale.set(anS[anS.length - 1].r * fx, anS[anS.length - 1].r * fz, 1); suela.position.y = 1.5; g.add(suela);
      // tira delantera: baja, rodea los dedos de lado a lado y lleva cuentas pegaditas, alternando amarillo y verde
      let fiD = 1; while (fiD < iV9 && aP[Math.ceil(fiD)].y < aP[iV9].y * 0.5) fiD += 0.25; // a media altura del pie
      const tira = [];
      for (let k = 0; k <= 24; k++) { const u = k / 24, th = -1.75 + 3.5 * u, sube = sm(0, 0.2, u) * sm(0, 0.2, 1 - u); tira.push(enPie(0.3 + (fiD - 0.3) * sube + 0.6 * Math.sin(Math.PI * u) * sube, th, 5)); }
      g.add(tubo(tira.map(p => p.toArray()), 5.5, cS, 'sandalias', viT));
      const frente = tira.slice(5, 20), largo = frente.reduce((a, p, i) => i ? a + p.distanceTo(frente[i - 1]) : 0, 0);
      porLargo(frente, Math.max(7, Math.round(largo / 17))).forEach((p, k) => { const d = new THREE.Vector3(p.x, 0, p.z).normalize(); g.add(cuenta(p.clone().addScaledVector(d, 6).toArray(), k, viC)); });
      // dos cordones que salen de la suela a los lados, se cruzan en X sobre el empeine y van a amarrarse atrás del tobillo
      const fc = iV9 + 0.3;
      [-1, 1].forEach(sd => {
        const camino = [[0.5, -sd * 1.75], [fc - 2.2, -sd * 0.75], [fc, 0], [fc + 1.4, sd * 0.75], [iT - 0.6, sd * 1.6], [iT, sd * 2.4], [iT + 0.2, sd * 3.2]];
        g.add(tubo(camino.map(([fi, th]) => enPie(fi, th, 5).toArray()), 4.5, cS, 'sandalias', viA));
      });
      // pulsera de cuentas en el tobillo
      const nPul = Math.round(2 * Math.PI * (aP[iT].r + 10) / 17); for (let k = 0; k < nPul; k++) g.add(cuenta(enPie(iT + 1.2, 2 * Math.PI * k / nPul, 10).toArray(), k, viC));
      sand.add(g);
    });
    add(sand); ropa.sandalias = sand;
  }

  // Cuerpo + cuello + cabeza. Abajo es ovalado porque une las dos piernas.
  // el tronco puede ser una sola pieza o varias tejidas una tras otra (cuerpo → cabeza, o cadera → torso)
  let bC = [], offset = 0; const cortes = [];
  (G.tronco || ['cuerpo', 'cabeza']).forEach(id => {
    if (!P[id] || id === G.cabezaAparte) return;
    const bs = exp(P[id]).filter(b => !b.interno).map(b => Object.assign(b, { num: b.num + offset, pieza: id, h: id === 'cabeza' ? b.h * (G.cabezaAlto || 1) : b.h }));
    if (!bs.length) return;
    cortes.push([id, bC.length, bC.length + bs.length]); bC = bC.concat(bs); offset = bs[bs.length - 1].num;
  });
  // vueltas que en la muñeca real casi no se ven: el peso de la cabeza y el alambre aplastan cuello y hombros
  (G.comprimir || []).forEach(([de, a, f]) => bC.forEach(b => { if (b.num >= de && b.num <= a) b.h *= f; }));
  const aC = inflar(perfil(bC, { inicio: 'abierto', y0: topePierna - 0.3 * H }), bC, { suaveR: 4, iter: 2500, presion: 2.5, estira: G.estira || 1.04 });
  // abajo, la primera vuelta es casi dos círculos lado a lado (las dos piernas): angosto de adelante hacia atrás
  const pn = i => ({ d: dP, R: rPierna + 3, w: Math.max(0, 1 - i / 8) ** 1.5, alza: 1.2 * H });
  const formaC = i => i <= 8 ? [1, lerp(0.75, 0.9, i / 8), pn(i)] : [1, lerp(0.9, 1, (i - 8) / 10)];
  const cuerpo = new THREE.Group(); cuerpo.position.x = -5;
  cortes.forEach(([id, a, b]) => cuerpo.add(mallaAnillos(aC.slice(a, b + 1), bC.slice(a, b), { pieza: id, forma: i => formaC(i + a) })));
  // Cabeza tejida aparte desde la coronilla: se voltea y se apoya sobre el cuello (el poste queda adentro)
  let aHw = null;
  if (G.cabezaAparte && P[G.cabezaAparte]) {
    const bHd = exp(P[G.cabezaAparte]).filter(b => !b.interno).map(b => Object.assign(b, { pieza: G.cabezaAparte }));
    const aHd = inflar(perfil(bHd, { inicio: 'polo', y0: 0 }), bHd, { presion: 2.2, iter: 1800, estira: G.estira || 1.04 });
    const hT = aHd[aHd.length - 1].y, yB = aC[aC.length - 1].y - (G.cabezaHunde || 0) * H;
    aHw = aHd.map(a => ({ r: a.r, y: yB + hT - a.y, ola: null }));
    cuerpo.add(mallaAnillos(aHw, bHd, { pieza: G.cabezaAparte }));
  }
  // un anillo de la cabeza por número de vuelta (en la cabeza aparte, contando desde la coronilla)
  const anillo = num => { if (!aHw && G.filaFina) { const i = bandaNum(bC, Math.floor(num)); return enPerfil(aC, Math.min(i, aC.length - 2), num - Math.floor(num)); } if (!aHw) return aC[bandaNum(bC, Math.round(num))]; const x = Math.max(0, Math.min(aHw.length - 1.001, num - 0.5)), i = Math.floor(x); return enPerfil(aHw, i, x - i); };
  // el puente de cadenas visto desde abajo: tapa el hueco entre las piernas, en arco
  const alza = 1.2 * H, hP = 2.5 * alza;
  const puente = marcar(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), material('piel')), 'cuerpo', 0);
  puente.scale.set(dP * 1.05, hP, rPierna + 2); puente.position.set(0, aC[0].y + alza + hP - 4, 0);
  cuerpo.add(puente); mallas.push(puente);
  add(cuerpo);
  const iHombro = bandaNum(bC, G.hombro);
  med.torso = aC[iHombro + 1].y - aC[0].y;
  med.cabeza = 2 * Math.max(...(aHw || aC.slice(bandaNum(bC, G.cabezaDesde))).map(a => a.r));

  // Cara: todo se ubica con las vueltas del patrón
  const iOjo = bandaNum(bC, G.ojos), iNariz = bandaNum(bC, G.nariz), iOreja = bandaNum(bC, G.orejas);
  const ojoA = anillo(G.ojos), tOjo = G.ojoSep / G.ojoN * 2 * Math.PI, kO = G.ojoMM / 12;
  const cara = P.cara ? P.cara.vueltas : [], vC = id => cara.findIndex(v => v.v === id);
  [-1, 1].forEach(s => {
    const t = s * tOjo, sx = Math.sin(t), cz = Math.cos(t), r = ojoA.r;
    // el blanco asoma por afuera y abajo; la parte negra queda corrida hacia la nariz (los ojos se miran)
    const tb = t + s * 0.05, tn = t - s * 0.035;
    if (G.ojoEstilo === 'almendra') { // ojo grande: almendra blanca, iris café con pupila y brillo, párpado negro arriba
      const ex = G.ojoAncho || 37, ey = ex * (G.ojoAlto || 0.68), enCara = (xl, yl, off) => { const tt = t + s * xl / r; return [(r + off) * Math.sin(tt), ojoA.y + yl, (r + off) * Math.cos(tt)]; };
      const pieza = (geo, c, x, y, off, sc, vi, extra) => { const m = marcar(new THREE.Mesh(geo, material(c, extra)), 'cara', vi); m.position.set(...enCara(x, y, off)); m.rotation.y = t + s * x / r; m.scale.set(...sc); cuerpo.add(m); mallas.push(m); return m; };
      const viO = Math.max(0, vC('Ojos'));
      pieza(new THREE.SphereGeometry(1, 28, 16), 'blanco', 0, 0, -3, [ex, ey, 9], viO, { roughness: 0.6 });
      pieza(new THREE.SphereGeometry(1, 24, 16), G.iris || 'cafe', -ey * 0.1, -1, 3, [ey * 0.9, ey * 0.9, 5], viO, { roughness: 0.25 });
      pieza(new THREE.SphereGeometry(1, 16, 12), 'negro', -ey * 0.12, -1, 6.5, [ey * 0.42, ey * 0.42, 3], viO, { roughness: 0.15 });
      pieza(new THREE.SphereGeometry(1, 10, 8), 'blanco', s * ey * 0.25 - ey * 0.1, ey * 0.3, 9, [4.5, 4.5, 2], viO, { roughness: 0.1 });
      const viP = vC('Párpados'), viPe = vC('Pestañas');
      if (viP >= 0) { const arco = []; for (let k = 0; k <= 12; k++) { const ph = Math.PI * (0.02 + 0.96 * k / 12), xl = -ex * Math.cos(ph) * 1.02; arco.push(enCara(xl, ey * Math.sin(ph) * 1.02 - 2, 4)); }
        arco.push(enCara(ex * 1.22, ey * 0.3, 4)); const pa = tubo(arco, 3.6, 'negro', 'cara', viP); cuerpo.add(pa); mallas.push(pa); }
      if (viPe >= 0) for (let k = 0; k < 3; k++) { const ph = Math.PI * (0.12 + 0.13 * k), xl = ex * Math.cos(ph);
        const pe = tubo([enCara(xl, ey * Math.sin(ph), 4), enCara(xl * 1.12 + 6, ey * Math.sin(ph) + 14, 7)], 1.8, 'negro', 'cara', viPe); cuerpo.add(pe); mallas.push(pe); }
      if (vC('Cejas') >= 0) { const yCe = (G.ceja || 3.4) * H, ceja = tubo([enCara(-ex * 0.95, yCe - 4, 2), enCara(-ex * 0.3, yCe + 5, 3), enCara(ex * 0.45, yCe + 6, 3), enCara(ex * 1.1, yCe - 6, 2)], G.cejaGrueso || 5, P.cara.vueltas[vC('Cejas')].c || 'negro', 'cara', vC('Cejas'));
        cuerpo.add(ceja); mallas.push(ceja); }
    } else {
    if (vC('Contorno') >= 0) {
      const blanco = marcar(new THREE.Mesh(new THREE.SphereGeometry(35 * kO, 24, 16), material('blanco')), 'cara', vC('Contorno'));
      blanco.position.set((r - 7) * Math.sin(tb), ojoA.y - 6 * kO, (r - 7) * Math.cos(tb)); blanco.rotation.y = tb; blanco.scale.set(1, 1, 0.45); cuerpo.add(blanco); mallas.push(blanco);
    }
    const ojo = marcar(new THREE.Mesh(new THREE.SphereGeometry(33 * kO, 24, 16), material('negro', { roughness: 0.15 })), 'cara', Math.max(0, vC('Ojos')));
    ojo.position.set((r - 2) * Math.sin(tn), ojoA.y + 3, (r - 2) * Math.cos(tn)); ojo.rotation.y = tn; ojo.scale.set(1, 1, 0.45); cuerpo.add(ojo); mallas.push(ojo);
    }
    const yC = ojoA.y + (G.ceja || 3.4) * H, pc = (tt, yy) => [(r + 1) * Math.sin(tt), yy, (r + 1) * Math.cos(tt)];
    if (vC('Cejas') >= 0 && G.ojoEstilo !== 'almendra') { const ceja = tubo([pc(t - s * 0.2, yC + 8), pc(t - s * 0.02, yC + 2), pc(t + s * 0.2, yC - 14)], 3, 'negro', 'cara', vC('Cejas'));
    cuerpo.add(ceja); mallas.push(ceja); }
    for (let k = 0; k < (vC('Pestañas') >= 0 && G.ojoEstilo !== 'almendra' ? 3 : 0); k++) {
      const te = t + s * (0.2 + 0.05 * k);
      const pest = tubo([[(r + 1) * Math.sin(te), ojoA.y + 20 - 6 * k, (r + 1) * Math.cos(te)], [(r + 5) * Math.sin(te + s * 0.07), ojoA.y + 28 - 6 * k, (r + 5) * Math.cos(te + s * 0.07)]], 1.7, 'negro', 'cara', vC('Pestañas'));
      cuerpo.add(pest); mallas.push(pest);
    }
    if (!P.orejas) return;
    const oA = aHw ? anillo(G.orejas) : enPerfil(aC, iOreja, 0.5), oreja = marcar(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), material('piel')), 'orejas', 0);
    oreja.scale.set(9, 24, 18); oreja.position.set(s * (oA.r + 4), oA.y, -6); cuerpo.add(oreja); mallas.push(oreja);
    if (P.accesorios) { // argollas doradas en el lóbulo
      const aro = P.accesorios.aro || { radio: 30, grueso: 8.5, c: 'dorado' }, viA = Math.max(0, P.accesorios.vueltas.findIndex(v => v.v === 'Aretes'));
      if (aro.tipo === 'gota') { // una cuentita en el lóbulo y la gota colgando, junto a la mejilla
        const tg = s * (Math.PI / 2 - 0.62), ro = oA.r + 3, yL = oA.y - 26, gota = new THREE.Group();
        const cu = marcar(new THREE.Mesh(new THREE.SphereGeometry(6, 12, 9), material(aro.c, { roughness: 0.3 })), 'accesorios', viA); gota.add(cu);
        const go = marcar(new THREE.Mesh(new THREE.SphereGeometry(1, 18, 14), material(aro.c, { roughness: 0.35 })), 'accesorios', viA);
        go.scale.set(aro.ancho / 2, aro.largo / 2, aro.ancho / 2 * 0.85); go.position.y = -6 - aro.largo / 2; gota.add(go);
        gota.position.set(ro * Math.sin(tg), yL, ro * Math.cos(tg)); cuerpo.add(gota); mallas.push(cu, go);
        return;
      }
      const ar = marcar(new THREE.Mesh(new THREE.TorusGeometry(aro.radio, aro.grueso, 12, 40), material(aro.c, { roughness: 0.85, map: texturaPunto(), bumpMap: texturaPunto(), bumpScale: 1 })), 'accesorios', viA);
      ar.position.set(s * (oA.r + 17), oA.y - 20 - aro.radio, -4); ar.rotation.y = s * 0.8; cuerpo.add(ar); mallas.push(ar); // cuelga del lóbulo de la oreja
    }
  });
  const nA = aHw || G.filaFina ? anillo(G.nariz) : enPerfil(aC, iNariz, 0.5);
  const nariz = marcar(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), material('piel')), 'cara', Math.max(0, vC('Nariz')));
  nariz.scale.set(G.narizAncho || 26, G.narizAlto || 8, G.narizAlto ? G.narizAlto * 1.1 : 9); nariz.position.set(0, nA.y, nA.r + 2); cuerpo.add(nariz); mallas.push(nariz);
  if (G.narizAletas) [-1, 1].forEach(sd => { // las aletas de la nariz: dos bolitas a los lados, un poco más abajo
    const w = G.narizAncho || 26, t = sd * w * 0.75 / nA.r, al = marcar(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), material('piel')), 'cara', Math.max(0, vC('Nariz')));
    al.scale.set(w * 0.42, (G.narizAlto || 8) * 0.7, (G.narizAlto || 8) * 0.7); al.position.set(nA.r * Math.sin(t), nA.y - (G.narizAlto || 8) * 0.35, nA.r * Math.cos(t) - 1); cuerpo.add(al); mallas.push(al); });
  if (vC('Boca') >= 0) { const bA = anillo(G.boca), rb = bA.r + 1;
    const boca = tubo([-0.09, -0.03, 0.03, 0.09].map((t, i) => [rb * Math.sin(t), bA.y - (i === 1 || i === 2 ? 3 : 0), rb * Math.cos(t)]), 2.4, 'negro', 'cara', vC('Boca')); cuerpo.add(boca); mallas.push(boca); }
  if (vC('Labios') >= 0) { // labios bordados: el de abajo un poco más grueso
    const bA = anillo(G.boca), rb = bA.r, Lw = (G.labios || 4.2) * W / 2, viL = vC('Labios'), cL = P.cara.vueltas[viL].c;
    [[-Lw * 0.42, Lw * 0.6, 7.5 * (G.labiosGrueso || 1), 6], [Lw * 0.42, Lw * 0.6, 7.5 * (G.labiosGrueso || 1), 6], [0, Lw * 0.82, 10 * (G.labiosGrueso || 1), -6 * (G.labiosGrueso || 1)]].forEach(([x, w, h, dy]) => { const l = marcar(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), material(cL, { roughness: 0.45 })), 'cara', viL);
      const t = x / rb; l.scale.set(w, h, 7 * Math.sqrt(G.labiosGrueso || 1)); l.position.set(rb * Math.sin(t), bA.y + dy, rb * Math.cos(t) - 1); l.rotation.y = t; cuerpo.add(l); mallas.push(l); });
  }
  if (vC('Rubor') >= 0) [-1, 1].forEach(s => { const t = s * tOjo * 1.25, a = anillo(G.ojos + 2.2);
    const ru = marcar(new THREE.Mesh(new THREE.CircleGeometry(24, 24), new THREE.MeshStandardMaterial({ color: COLORES.rubor.hex, transparent: true, opacity: 0.5, roughness: 1 })), 'cara', vC('Rubor'));
    ru.position.set((a.r + 1.5) * Math.sin(t), a.y, (a.r + 1.5) * Math.cos(t)); ru.rotation.y = t; cuerpo.add(ru); mallas.push(ru); });
  if (P.accesorios) { // collar: hilos de cuentas gorditas apoyados sobre el pecho, cada uno un poco más abajo y más ancho
    const iCu = bandaNum(bC, G.cuello), cA = aC[iCu], viC = Math.max(0, P.accesorios.vueltas.findIndex(v => v.v === 'Collar'));
    const rEn = y => { for (let i = iCu; i > 0; i--) if (aC[i - 1].y <= y) { const f = (y - aC[i - 1].y) / ((aC[i].y - aC[i - 1].y) || 1); return aC[i - 1].r + (aC[i].r - aC[i - 1].r) * f; } return aC[0].r; };
    const hilos = P.accesorios.hilos || [['dorado']], rc = P.accesorios.cuenta || 12;
    // los hilos se apilan sobre la piel, entre el borde del vestido y el cuello: el último descansa sobre el vestido
    let iV = iCu; while (iV > 0 && bC[iV].c === 'piel') iV--;
    const yVest = G.collar != null ? aC[bandaNum(bC, G.collar)].y - rc : aC[iV + 1].y, nH = hilos.length;
    hilos.forEach(([c], k) => {
      const y0 = yVest + rc * 0.7 + (nH - 1 - k) * 2 * rc * 0.86, r0 = rEn(y0) + rc * 0.85, n = Math.round(2 * Math.PI * r0 / (2 * rc * 0.97));
      for (let j = 0; j < n; j++) {
        const t = 2 * Math.PI * j / n, cae = ((G.collarCae || 2) + 3 * k) * Math.max(0, Math.cos(t)) ** 2, y = y0 - cae, r = rEn(y) + rc * 0.85;
        const cu = marcar(new THREE.Mesh(new THREE.SphereGeometry(rc, 12, 9), material(c, { roughness: 0.8, map: texturaPunto(), bumpMap: texturaPunto(), bumpScale: 0.8 })), 'accesorios', viC);
        cu.position.set(r * Math.sin(t), y, r * Math.cos(t)); cuerpo.add(cu); mallas.push(cu);
      }
    });
  }

  // Pelo: el gorrito se apoya sobre la cabeza. Las vueltas de aumento siguen la curva de la coronilla;
  // los mechones (pa) bajan dos filas altas solo adelante; las filas F bajan solo en la nuca.
  const cab = aHw ? aHw.slice(0, Math.min(aHw.length, G.peloDesde + 1)) : aC.slice(bandaNum(bC, G.peloDesde)).reverse(); // desde el polo de arriba hacia abajo
  const sArr = [0]; for (let i = 1; i < cab.length; i++) sArr.push(sArr[i - 1] + Math.hypot(cab[i].r - cab[i - 1].r, cab[i].y - cab[i - 1].y));
  const enS = s => { if (s <= 0) return { r: 0, y: cab[0].y }; for (let i = 1; i < cab.length; i++) if (sArr[i] >= s) { const f = (s - sArr[i - 1]) / (sArr[i] - sArr[i - 1]); return { r: cab[i - 1].r + (cab[i].r - cab[i - 1].r) * f, y: cab[i - 1].y + (cab[i].y - cab[i - 1].y) * f }; } return cab[cab.length - 1]; };
  const bPe = exp(P.pelo), T = 9;
  const bBase = bPe.filter(b => !b.mechones && !b.mechas && b.arco === 1 && !b.borde), bMech = bPe.filter(b => b.mechones), bNuca = bPe.filter(b => b.arco < 1);
  const sBase = [0]; let s = 0;
  bBase.forEach((b, i) => {
    const meta = radioDe(b.n), libre = i > 0 && b.n === bBase[i - 1].n;
    let sN = s + (libre ? H : 0.6 * H);
    while (!libre && sN < sArr[sArr.length - 1] && enS(sN).r < meta * 0.95) sN += 1;
    s = sN; sBase.push(s);
  });
  // ajuste: el borde de la frente debe quedar 7 vueltas encima del centro de los ojos (contado en la foto);
  // el gorrito se estira o encoge un poco sobre la cabeza para cumplirlo
  let sOjoC = 0; { let d = 1e9; for (let i = 1; i < cab.length; i++) { const dd = Math.abs(cab[i].y - ojoA.y); if (dd < d) { d = dd; sOjoC = sArr[i]; } } }
  const hayMech = bMech.length > 0, frente = P.pelo.frente || 7, nMax = Math.max(...bBase.map(b => b.n));
  const fG = (sOjoC - frente * H) / (s + (hayMech ? 3 * H : 0));
  for (let i = 0; i < sBase.length; i++) sBase[i] *= fG;
  const s11 = s * fG;
  // alto de los mechones según dónde cae el punto: pa adelante, mpa a los lados, pb en la nuca
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // k = puntos desde el centro de la frente: mpa (1,5) en el centro, pa (2), pad (3) en las sienes, pb (1) atrás
  const kDe = t => Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / (2 * Math.PI) * nMax;
  const altoM = t => { const k = kDe(t); return 1.5 + 0.5 * smooth(2, 4, k) + 1 * smooth(7, 9, k) - 2 * smooth(12, 14, k); };
  const kN = bNuca.length ? nMax / 2 - bNuca[0].arco * nMax / 2 : nMax; // donde empiezan las filas de la nuca
  const nuca = t => smooth(kN - 1, kN + 1, kDe(t));
  const s12 = t => s11 + (hayMech ? fG * H * altoM(t) : 0), s13 = t => s11 + (hayMech ? 2 * fG * H * altoM(t) : 0);
  const hNuca = [0]; bNuca.forEach(b => hNuca.push(hNuca[hNuca.length - 1] + b.h));
  const sNuca = j => s11 + fG * ((hayMech ? 2 : 0) + hNuca[Math.min(j, bNuca.length)]) * H;
  // constructor genérico: anillos dados como s(θ) sobre la cabeza
  function mallaGorro(anillosS, bandas, o) {
    const pos = [], uv = [], col = [], idx = [], rangos = [], color = new THREE.Color(); let tri = 0;
    bandas.forEach((b, bi) => {
      const A = anillosS[bi], B = anillosS[bi + 1], S = Math.max(24, Math.min(140, Math.round(b.n * 2)));
      const ta = b.arco * Math.PI, v0 = pos.length / 3, t0 = tri;
      color.set(COLORES[b.c].hex).multiplyScalar(bi % 2 ? 0.86 : 1);
      [A, B].forEach((sf, fila) => {
        for (let k = 0; k <= S; k++) {
          const t = b.arco < 1 ? Math.PI - ta + 2 * ta * k / S : 2 * Math.PI * k / S;
          const p = enS(sf(t)), rr = p.r + (o.grosor || T);
          pos.push(rr * Math.sin(t), p.y + (sf(t) <= 0 ? T : 0), rr * Math.cos(t));
          uv.push(k / S * b.n + (o.inclina ? fila * o.inclina * Math.sin(t) : 0), fila);
          col.push(color.r, color.g, color.b);
        }
      });
      for (let k = 0; k < S; k++) { const a = v0 + k, c = v0 + S + 1 + k; idx.push(a, a + 1, c, a + 1, c + 1, c); tri += 2; }
      rangos.push({ v0, v1: pos.length / 3, t0, t1: tri, vi: b.vi, base: [color.r, color.g, color.b] });
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const tex = o.tex || texturaPunto();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, bumpMap: tex, bumpScale: 1.6, roughness: 0.95, side: THREE.DoubleSide }));
    mesh.userData = { pieza: 'pelo', rangos };
    return mesh;
  }
  // textura de mechón: un pa se ve como un poste largo
  const cM = document.createElement('canvas'); cM.width = 32; cM.height = 64;
  const gM = cM.getContext('2d'); gM.fillStyle = '#fff'; gM.fillRect(0, 0, 32, 64);
  gM.strokeStyle = 'rgba(0,0,0,.55)'; gM.lineWidth = 6; gM.lineCap = 'round';
  gM.beginPath(); gM.moveTo(9, 4); gM.quadraticCurveTo(13, 32, 11, 60); gM.moveTo(23, 4); gM.quadraticCurveTo(19, 32, 21, 60); gM.stroke();
  gM.fillStyle = 'rgba(0,0,0,.3)'; gM.fillRect(0, 0, 2, 64);
  const texM = new THREE.CanvasTexture(cM); texM.wrapS = texM.wrapT = THREE.RepeatWrapping;
  const pelo = new THREE.Group(); pelo.position.x = -5;
  pelo.add(mallaGorro(sBase.map(v => () => v), bBase, {}));
  if (hayMech) pelo.add(mallaGorro([() => s11, s12, s13], bMech, { tex: texM, inclina: 1.1, grosor: T + 1 }));
  if (bNuca.length) pelo.add(mallaGorro(bNuca.map((b, j) => () => sNuca(j)).concat([() => sNuca(bNuca.length)]), bNuca, {}));
  // cordoncito del borde
  const viBordeP = P.pelo.vueltas.findIndex(v => v.borde), ptsB = [];
  for (let k = 0; k < 120; k++) {
    const t = 2 * Math.PI * k / 120, dB = Math.abs(Math.atan2(Math.sin(t - Math.PI), Math.cos(t - Math.PI)));
    const sE = s13(t) + fG * hNuca[bNuca.length] * H * nuca(t); // borde: adelante sigue los mechones; atrás, las filas de la nuca
    const p = enS(sE), rr = p.r + T + 2; ptsB.push([-5 + rr * Math.sin(t), p.y, rr * Math.cos(t)]);
  }
  add(pelo); if (viBordeP >= 0) add(tuboCerrado(ptsB, 5, 'pelo', 'pelo', viBordeP));
  if (P.pelo.melena) { // afro de tirabuzones: cada rizo sale del gorrito hacia afuera y cae con su peso
    const Mz = P.pelo.melena, C = new THREE.Vector3(-5, ojoA.y + 1 * H, 0), abajo = new THREE.Vector3(0, -1, 0), arriba = new THREE.Vector3(0, 1, 0);
    const abierto = bNuca.length ? Math.PI * (1 - bNuca[0].arco) : Math.PI; // ángulo (desde la frente) donde empiezan las filas de atrás
    P.pelo.vueltas.forEach((vu, vi) => {
      const rz = vu.rizos; if (!rz) return;
      const geos = [], fNum = /^F(\d+)$/.exec(String(rz.en));
      for (let k = 0; k < rz.cuantos; k++) {
        let a, sA;
        // cada rizo cae un poco distinto (lugar, largo y dirección): así no se ven escalones
        const az = j => { const x = Math.sin((vi * 977 + k * 131 + j * 71) * 12.9898) * 43758.5453; return x - Math.floor(x); };
        if (fNum) { const lado = k % 2 ? 1 : -1, u = (Math.floor(k / 2) + 0.2 + 0.6 * az(1)) / Math.ceil(rz.cuantos / 2), j0 = Math.max(0, +fNum[1] - 1); a = lado * (abierto + (Math.PI - abierto) * u); sA = sNuca(j0) + (sNuca(Math.min(j0 + 2, bNuca.length)) - sNuca(j0)) * az(2); }
        else { a = 2 * Math.PI * (k + 0.5 * (vi % 2) + 0.6 * (az(1) - 0.5)) / rz.cuantos; const fa0 = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
          sA = rz.en === 'borde' ? (fa0 < abierto ? s11 : sNuca(bNuca.length)) : sBase[Math.min(rz.en, sBase.length - 1)] + (sBase[Math.min(rz.en + 2, sBase.length - 1)] - sBase[Math.min(rz.en, sBase.length - 1)]) * az(2); }
        const fa = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), p = enS(sA);
        const frontal = rz.frente != null ? 1 - smooth(0.35, 1.1, fa) : 0, cad = (rz.cad + ((rz.frente || 0) - rz.cad) * frontal) * (0.88 + 0.24 * az(3));
        const L = cad * W * (Mz.encoge || 0.5), rr = p.r + T;
        const P0 = new THREE.Vector3(-5 + rr * Math.sin(a), p.y, rr * Math.cos(a)), N = P0.clone().sub(C).normalize().add(new THREE.Vector3(az(4) - 0.5, az(5) - 0.5, az(6) - 0.5).multiplyScalar(0.45)).normalize();
        if (fa > abierto - 0.15 && fa < abierto + 0.45 && N.y < 0.6) N.set(Math.sign(Math.sin(a)) * 0.35, -1, 0.12).normalize(); // los de junto a la cara caen derecho y la enmarcan, tapando un poco las mejillas
        const cae = (Mz.cae || 0.6) * (1 - 0.9 * Math.max(0, N.y)), pts = [];
        for (let j = 0; j <= 8; j++) { const u = j / 8, sal = N.y > 0.5 ? 0.3 : 0.5; pts.push(P0.clone().addScaledVector(N, L * u * (1 - sal * u)).addScaledVector(abajo, L * cae * u * u)); }
        const eje = new THREE.CatmullRomCurve3(pts), lg = eje.getLength(), nT = Math.max(24, Math.round(lg / 5)), hel = [], vt = lg / (Mz.paso || 25);
        for (let j = 0; j <= nT; j++) {
          const u = j / nT, q = eje.getPointAt(u), tg = eje.getTangentAt(u);
          const n1 = new THREE.Vector3().crossVectors(tg, Math.abs(tg.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : arriba).normalize(), n2 = new THREE.Vector3().crossVectors(tg, n1);
          const rad = (Mz.radio || 11) * Math.min(1, u * 6), ph = 2 * Math.PI * vt * u + k * 1.7;
          hel.push(q.clone().addScaledVector(n1, rad * Math.cos(ph)).addScaledVector(n2, rad * Math.sin(ph)));
        }
        geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hel), Math.round(nT * 1.6), Mz.grueso || 5.5, 5, false));
      }
      add(marcar(new THREE.Mesh(unirGeos(geos), material(vu.c, { roughness: 0.95 })), 'pelo', vi));
    });
  }
  // la falda se calcula aquí para que los mechones caigan por encima de ella
  // la blusa es un tubo bajo las axilas; la falda empieza justo donde ella termina
  const anBlusa = [];
  if (P.camisa) { let y = aC[bandaNum(bC, G.camisaArriba || G.cuello)].y; anBlusa.push({ y }); exp(P.camisa).forEach(b => { y -= H * b.h; anBlusa.push({ y }); }); }
  const yFalda = anBlusa.length ? anBlusa[anBlusa.length - 1].y + 1.4 * H : aC[bandaNum(bC, G.cintura)].y + H;
  const aFalda = P.falda ? perfil(exp(P.falda), { inicio: 'abierto', y0: yFalda, dir: -1, suavizar: 4, abre: G.faldaAbre }) : [];
  const rFueraFalda = y => { let r = 0; for (let i = 1; i < aFalda.length; i++) { const a = aFalda[i - 1], b = aFalda[i]; if ((y - a.y) * (y - b.y) <= 0) r = Math.max(r, a.r + (b.r - a.r) * (y - a.y) / ((b.y - a.y) || 1) + (a.ola ? a.ola.A : 0)); } return r; };
  // Mechones largos: tiras de pb que salen del gorrito. Los de adelante se peinan hacia los lados (raya al medio)
  const rTronco = y => { let best = 0; for (let i = 1; i < aC.length; i++) { const a = aC[i - 1], b = aC[i]; if ((y - a.y) * (y - b.y) <= 0) best = Math.max(best, a.r + (b.r - a.r) * (y - a.y) / ((b.y - a.y) || 1)); } return best; };
  bPe.forEach(b => {
    if (!b.mechas) return;
    const { cuantas, puntos, fila } = b.mechas, s0 = sBase[Math.min(fila, sBase.length - 1)], sFin = sArr[sArr.length - 1];
    const L = puntos * W * 0.95;
    for (let k = 0; k < cuantas; k++) {
      let a = Math.PI * (2 * (k + 0.5) / cuantas - 1); // de -π a π; 0 es la frente
      const lado = a >= 0 ? 1 : -1, limite = 1.75;
      const at = Math.abs(a) < limite ? lado * (limite + 0.35 * (limite - Math.abs(a)) / limite) : a;
      const pts = []; let largo = 0, prev = null;
      for (let j = 0; j <= 12; j++) {
        const u = j / 12, sm = u * u * (3 - 2 * u), p = enS(s0 + (sFin - s0) * u), ang = a + (at - a) * sm, rr = p.r + T + 5;
        const q = [-5 + rr * Math.sin(ang), p.y, rr * Math.cos(ang)];
        if (prev) largo += Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]); pts.push(q); prev = q;
      }
      const rizo = P.pelo.rizos, Lc = rizo ? L * rizo.encoge : L; // una tira de pb muy apretada se enrolla sola en tirabuzón
      const resto = Math.max(0, Lc - largo), pasos = Math.max(2, Math.round(resto / 40));
      for (let j = 1; j <= pasos; j++) {
        const y = prev[1] - resto * j / pasos * 0.97, rr = Math.max(Math.hypot(prev[0] + 5, prev[2]), rTronco(y) + 34, rFueraFalda(y) * 1.12 + 14) + (rizo ? rizo.abre * j / pasos : 0);
        pts.push([-5 + rr * Math.sin(at), y, rr * Math.cos(at)]);
      }
      if (!rizo) { add(tubo(pts, 9, b.c, 'pelo', b.vi)); continue; }
      // el rizo: una hélice alrededor del camino, que empieza suave junto al gorrito
      const eje = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), N = 140, hel = [];
      const vueltas = eje.getLength() / rizo.paso, arr = new THREE.Vector3(0, 1, 0);
      for (let j = 0; j <= N; j++) {
        const u = j / N, p = eje.getPointAt(u), tg = eje.getTangentAt(u);
        const n1 = new THREE.Vector3().crossVectors(tg, Math.abs(tg.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : arr).normalize(), n2 = new THREE.Vector3().crossVectors(tg, n1);
        const rad = rizo.radio * Math.min(1, u * 7), ph = 2 * Math.PI * vueltas * u + k;
        hel.push(new THREE.Vector3(p.x + rad * (Math.cos(ph) * n1.x + Math.sin(ph) * n2.x), p.y + rad * (Math.cos(ph) * n1.y + Math.sin(ph) * n2.y), p.z + rad * (Math.cos(ph) * n1.z + Math.sin(ph) * n2.z)));
      }
      add(marcar(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hel), 220, 8, 7, false), material(b.c)), 'pelo', b.vi));
    }
  });
  // Moño de cinta: dos lazadas y el nudo, arriba a un lado
  if (P.cinta) {
    const cC = P.cinta.vueltas[0].c, p = enS(sBase[Math.min(4, sBase.length - 1)]), ang = 0.55, rr = p.r + T + 16;
    const lazo = new THREE.Group(); lazo.position.set(-5 + rr * Math.sin(ang), p.y + 6, rr * Math.cos(ang)); lazo.rotation.set(-0.5, ang, 0.3);
    [-1, 1].forEach(sd => {
      const l = marcar(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), material(cC)), 'cinta', 0);
      l.scale.set(62 * (G.lazo || 1), 30 * (G.lazo || 1), 14); l.position.set(sd * 52 * (G.lazo || 1), 0, 0); l.rotation.z = sd * 0.35; lazo.add(l);
    });
    const nudo = marcar(new THREE.Mesh(new THREE.SphereGeometry(19, 14, 10), material(cC)), 'cinta', 0); lazo.add(nudo);
    add(lazo);
  }
  const aPe = [{ r: 0, y: cab[0].y + T }];
  med.alto = aPe[0].y;
  // Pelo afro: mechones anudados uno a uno y cortados en bola (más largo arriba, más corto en la nuca)
  if (P.pelo && P.pelo.afro) {
    const A = P.pelo.afro, px = W / (patron.cmPorPunto || 0.36), sR = k => { const x = Math.max(0, Math.min(sArr.length - 1.001, k)), i = Math.floor(x); return sArr[i] + (sArr[i + 1] - sArr[i]) * (x - i); };
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const kBorde = t => { const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / Math.PI; return a < 0.5 ? A.frente + (A.oreja - A.frente) * sm(0, 0.5, a) : A.oreja + (A.nuca - A.oreja) * sm(0.5, 1, a); };
    const lado = t => { const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / Math.PI; return a < 0.5 ? A.lado : A.lado + (A.atras - A.lado) * sm(0.5, 1, a); };
    const grosor = (s, t) => px * (A.arriba + (lado(t) - A.arriba) * Math.pow(Math.min(1, s / sR(kBorde(t))), 1.4));
    let ym = cab[0].y, rm = 0; cab.forEach(a => { if (a.r > rm) { rm = a.r; ym = a.y; } });
    // el pelo sale hacia arriba (los nudos se jalan hacia la coronilla): las direcciones parten de un centro bajo
    const centro = new THREE.Vector3(-5, ym - 0.75 * rm, 0), sup = (s, t) => { const p = enS(s); return new THREE.Vector3(-5 + p.r * Math.sin(t), p.y, p.r * Math.cos(t)); };
    // la pañoleta va POR ENCIMA del pelo: alta en la frente, baja por detrás de las orejas y pasa bajo el pelo en la nuca
    const D = P.diadema && P.diadema.lugar || { frente: 9, oreja: 17, nuca: 22 };
    const sDiad = t => { const a = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) / Math.PI; return a < 0.5 ? sR(D.frente) + (sR(D.oreja) - sR(D.frente)) * sm(0, 0.5, a) : sR(D.oreja) + (sR(D.nuca) - sR(D.oreja)) * sm(0.5, 1, a); };
    const nFilasD = P.diadema ? exp(P.diadema).length : 0, anchoD = nFilasD * H * 0.95, offDiad = () => 17; // el pelo queda aplastado debajo
    const bolas = [];
    for (let s = 0; s <= sR(A.nuca); s += 20) {
      const r = enS(s).r, nAng = Math.max(1, Math.round(2 * Math.PI * r / 24));
      for (let j = 0; j < nAng; j++) {
        const t = 2 * Math.PI * (j + (s / 20) * 0.37) / nAng; if (s > sR(kBorde(t))) continue;
        const p = sup(s, t), d = p.clone().sub(centro).normalize();
        let g = grosor(s, t) * Math.max(0.3, Math.min(1, (sR(kBorde(t)) - s) / (3 * H) + 0.3)); // en el borde, los nudos quedan pegados
        if (nFilasD && s <= sDiad(t) + 16 && s >= sDiad(t) - anchoD + 10) continue; // bajo la pañoleta el pelo no se ve
        if (nFilasD && s > sDiad(t)) continue; // debajo de la pañoleta va una capa pareja de rizos cortos (abajo)
        bolas.push([p.clone().addScaledVector(d, g * 0.92), 15 + ((j * 7 + s) % 9)]);
        const cercaDiad = nFilasD && s <= sDiad(t) + 40 && s >= sDiad(t) - anchoD - 40;
        if (j % 2 === 0) bolas.push([p.clone().addScaledVector(d, g * 0.45), cercaDiad ? Math.min(g * 0.55, 18) : g * 0.55]);
      }
    }
    if (nFilasD) { // la capa de rizos que asoma debajo de la pañoleta: pareja de sien a sien, con rizos de distintos tamaños
      const azar = k => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, nT = 120;
      for (let j = 0; j < nT; j++) {
        const t = 2 * Math.PI * (j + azar(j) * 0.5) / nT, ta = Math.atan2(Math.sin(t), Math.cos(t)), fr = Math.exp(-((ta / 0.3) ** 2));
        const s0 = sDiad(t) - anchoD * 0.15 * fr + 4, s1 = sR(kBorde(t)); if (s1 - s0 < 6) continue;
        const filas = Math.max(1, Math.round((s1 - s0) / 16));
        for (let f = 0; f < filas; f++) {
          const k = j * 7 + f * 13, s = s0 + (s1 - s0) * (f + 0.25 + 0.5 * azar(k)) / filas, rr = 10 + 8 * azar(k + 1);
          const p = sup(s, t + (azar(k + 2) - 0.5) * 0.03), d = p.clone().sub(centro).normalize();
          bolas.push([p.clone().addScaledVector(d, rr * (0.45 + 0.3 * azar(k + 3))), rr]);
        }
      }
    }
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), material('pelo', { roughness: 1 }), bolas.length), mtx = new THREE.Matrix4();
    const cajaPelo = new THREE.Box3(); bolas.forEach(([p, r], i) => { mtx.makeScale(r, r, r).setPosition(p); inst.setMatrixAt(i, mtx); cajaPelo.expandByPoint(p.clone().addScalar(r)).expandByPoint(p.clone().addScalar(-r)); });
    inst.geometry.boundingBox = cajaPelo; inst.geometry.boundingSphere = cajaPelo.getBoundingSphere(new THREE.Sphere()); // para encuadrar y no recortar el afro
    add(marcar(inst, 'pelo', Math.max(0, P.pelo.vueltas.findIndex(v => v.v === 'Corte'))));
    med.alto = cab[0].y + px * A.arriba;
    // Diadema: 8 filas en 4 rayas sobre la base del afro, con la presilla al centro de la frente
    if (P.diadema) {
      const bD = exp(P.diadema), filas = bD.length, sBase = sDiad;
      const pos = [], col = [], idx = [], uv = [], S = 120, rangos = [], c = new THREE.Color(); let tri = 0;
      for (let f = 0; f < filas; f++) {
        const v0 = pos.length / 3, t0 = tri; c.set(COLORES[bD[f].c].hex);
        for (const fila of [f, f + 1]) for (let j = 0; j <= S; j++) {
          const t = 2 * Math.PI * j / S, ta = Math.atan2(Math.sin(t), Math.cos(t)), fr = Math.exp(-((ta / 0.3) ** 2)); // fr: cerca del nudo la tira se frunce
          const s = sBase(t) - anchoD / 2 + (fila * H * 0.95 - anchoD / 2) * (1 - 0.3 * fr), p = sup(s, t), d = p.clone().sub(centro).normalize(), q = p.addScaledVector(d, offDiad() + 6 * fr);
          pos.push(q.x, q.y, q.z); col.push(c.r, c.g, c.b); uv.push(j / S * 56, fila - f);
        }
        for (let j = 0; j < S; j++) { const a = v0 + j, b2 = v0 + S + 1 + j; idx.push(a, a + 1, b2, a + 1, b2 + 1, b2); tri += 2; }
        rangos.push({ v0, v1: pos.length / 3, t0, t1: tri, vi: bD[f].vi, base: [c.r, c.g, c.b] });
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
      const band = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: texturaPunto(), bumpMap: texturaPunto(), bumpScale: 1.2, roughness: 0.95, side: THREE.DoubleSide }));
      band.userData = { pieza: 'diadema', rangos }; add(band);
      // el nudo: la unión fruncida envuelta por la presilla (verde-naranja-verde), en el centro de la frente
      const sF = sBase(0) - anchoD * 0.3, pF = sup(sF, 0), dF = pF.clone().sub(centro).normalize(), qF = pF.addScaledVector(dF, offDiad() + anchoD * 0.08);
      const viP = P.diadema.vueltas.findIndex(v => v.v === 'Presilla'), nudo = new THREE.Group(); nudo.position.copy(qF); nudo.lookAt(qF.clone().add(dF));
      const ar = anchoD * 0.36; // alto del nudo: dos lazadas verdes que salen de una presilla naranja, todo tejido y redondeado
      [['verde', -ar * 0.7, 0.75, -0.35], ['verde', ar * 0.7, 0.75, 0.35], ['naranja', 0, 0.5, 0]].forEach(([c, x, l, giro]) => {
        const m = marcar(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), material(c)), 'diadema', viP);
        m.position.x = x; m.rotation.z = giro; m.scale.set(ar * l, ar * (c === 'naranja' ? 0.95 : 0.7), ar * 0.5); nudo.add(m);
      });
      add(nudo);
    }
  }
  med.frentePelo = s13(0); med.sOjo = (() => { let best = 0, d = 1e9; for (let i = 1; i < cab.length; i++) { const dd = Math.abs(cab[i].y - ojoA.y); if (dd < d) { d = dd; best = sArr[i]; } } return best; })();

  // Bola de rizos (moño o moñitos): se teje desde arriba; aquí se voltea y se apoya en la cabeza
  function bolaRizos(pieza, escala) {
    const bM = expandir(P[pieza]);
    const aM = inflar(perfil(bM, { inicio: 'polo', y0: 0 }), bM, { presion: 1.2 }), hM = aM[aM.length - 1].y;
    const g = new THREE.Group(), interior = new THREE.Group(); g.add(interior);
    interior.add(mallaAnillos(aM, bM, { pieza })); interior.rotation.x = Math.PI; interior.position.y = hM;
    bM.forEach((b, i) => {
      if (!b.pina) return;
      const a0 = aM[i], a1 = aM[i + 1], k = b.n / 2;
      for (let j = 0; j < k; j++) {
        const th = 2 * Math.PI * (j + (i % 4 ? 0.5 : 0)) / k, r = (a0.r + a1.r) / 2 + 3;
        const bola = marcar(new THREE.Mesh(new THREE.SphereGeometry(15 * (escala || 1), 10, 8), material(b.c)), pieza, b.vi);
        bola.scale.set(1, 0.8, 1); bola.position.set(r * Math.sin(th), (a0.y + a1.y) / 2, r * Math.cos(th));
        interior.add(bola); mallas.push(bola);
      }
    });
    return { g, hM, rBase: aM[aM.length - 1].r };
  }
  const ligaColor = P.coletero ? P.coletero.vueltas[0].c : P.ligas ? P.ligas.vueltas[0].c : 'pelo';
  function liga(cx, cy, cz, R, grosor, pieza, quat) {
    const pts = [];
    for (let j = 0; j < 72; j++) {
      const th = 2 * Math.PI * j / 72, v = new THREE.Vector3((R + 0.43 * grosor * Math.cos(10 * th)) * Math.sin(th), 0.52 * grosor * Math.sin(10 * th), (R + 0.43 * grosor * Math.cos(10 * th)) * Math.cos(th));
      if (quat) v.applyQuaternion(quat);
      pts.push([cx + v.x, cy + v.y, cz + v.z]);
    }
    return tuboCerrado(pts, grosor, ligaColor, pieza, 1);
  }
  if (P.monitos) { // dos moñitos a los lados de la coronilla
    const centro = new THREE.Vector3(-5, cab[0].y - 0.42 * (cab[0].y - cab[cab.length - 1].y), 0);
    [-1, 1].forEach(sd => {
      const d = new THREE.Vector3(sd * 0.78, 0.6, -0.12).normalize();
      const { g, rBase } = bolaRizos('monitos', 0.9);
      // punto de la superficie del gorrito en esa dirección
      let t = 0; const rEn = y => { let r = 0; for (let i = 1; i < cab.length; i++) { const a = cab[i - 1], b = cab[i]; if ((y - a.y) * (y - b.y) <= 0) r = Math.max(r, a.r + (b.r - a.r) * (y - a.y) / ((b.y - a.y) || 1)); } return r + T; };
      while (t < 900 && Math.hypot(d.x * t, d.z * t) < rEn(centro.y + d.y * t)) t += 2;
      const base = centro.clone().addScaledVector(d, t - 14), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      g.position.copy(base); g.quaternion.copy(q); add(g);
      if (P.ligas) add(liga(base.x + d.x * 8, base.y + d.y * 8, base.z + d.z * 8, rBase - 4, 9, 'ligas', q));
    });
  }
  if (P.trenzas) { // dos trenzas detrás de las orejas, de tres cordones cada una
    const viC = Math.max(0, P.trenzas.vueltas.findIndex(v => /ordon/.test(v.v))), viA = Math.max(0, P.trenzas.vueltas.findIndex(v => /^(Atar|Liga)/.test(v.v)));
    const cTr = P.trenzas.vueltas[viC].c, oA = ojoA;
    const largo = 26 * W * 0.55 + 260; // las cadenas trenzadas se acortan
    [-1, 1].forEach(sd => {
      const x0 = -5 + sd * (oA.r + 6), y0 = oA.y + 40, z0 = -38;
      for (let h = 0; h < 3; h++) {
        const pts = [];
        for (let k = 0; k <= 60; k++) {
          const u = k / 60, ph = 2 * Math.PI * (u * 5) + h * 2 * Math.PI / 3, a = 11 * Math.min(1, u * 6);
          pts.push([x0 + sd * (u * 26) + a * Math.sin(ph), y0 - u * largo, z0 - 4 + a * Math.cos(ph) * 0.8]);
        }
        add(tubo(pts, 10, cTr, 'trenzas', viC));
      }
      const fin = marcar(new THREE.Mesh(new THREE.SphereGeometry(13, 16, 12), material(P.trenzas.vueltas[viA].c)), 'trenzas', viA);
      fin.position.set(x0 + sd * 26, y0 - largo - 4, z0 - 4); add(fin);
      const pom = marcar(new THREE.Mesh(new THREE.SphereGeometry(14, 10, 8), material(cTr)), 'trenzas', viC);
      pom.scale.set(1, 1.3, 1); pom.position.set(x0 + sd * 26, y0 - largo - 26, z0 - 4); add(pom);
    });
  }

  // Moño: bola grande de rizos sobre la coronilla (se teje desde arriba; aquí se voltea)
  if (P.mono) {
  const bM = exp(P.mono);
  const aM = inflar(perfil(bM, { inicio: 'polo', y0: 0 }), bM, { presion: 1.2 }), hM = aM[aM.length - 1].y;
  const baseM = aPe[0].y - 10, zM = -16;
  const mono = new THREE.Group(); mono.add(mallaAnillos(aM, bM, { pieza: 'mono' }));
  mono.rotation.x = Math.PI; mono.position.set(-5, baseM + hM, zM); add(mono);
  bM.forEach((b, i) => {
    if (!b.pina) return;
    const a0 = aM[i], a1 = aM[i + 1], k = b.n / 2;
    for (let j = 0; j < k; j++) {
      const th = 2 * Math.PI * (j + (i % 4 ? 0.5 : 0)) / k, r = (a0.r + a1.r) / 2 + 3;
      const bola = marcar(new THREE.Mesh(new THREE.SphereGeometry(15, 10, 8), material('pelo')), 'mono', b.vi);
      bola.scale.set(1, 0.8, 1); bola.position.set(r * Math.sin(th), (a0.y + a1.y) / 2, r * Math.cos(th));
      mono.add(bola); mallas.push(bola);
    }
  });

  // Coletero: tubo coral ondulado alrededor de la base del moño
  const R = radioDe(40), pts = [], yK = baseM + 8;
  for (let j = 0; j < 72; j++) {
    const th = 2 * Math.PI * j / 72;
    pts.push([-5 + (R + 9 * Math.cos(10 * th)) * Math.sin(th), yK + 11 * Math.sin(10 * th), zM + (R + 9 * Math.cos(10 * th)) * Math.cos(th)]);
  }
  if (P.coletero) add(tuboCerrado(pts, 21, ligaColor, 'coletero', 1));
  }

  // Vestido: de arriba hacia abajo, empieza en la base del cuello
  const rCuerpo = y => { let best = 0; for (let i = 1; i < aC.length; i++) { const a = aC[i - 1], b = aC[i]; if ((y - a.y) * (y - b.y) <= 0) best = Math.max(best, a.r + (b.r - a.r) * (y - a.y) / ((b.y - a.y) || 1)); } return best; };
  let aV = [];
  if (P.vestido) {
  const yAx = aC[bandaNum(bC, G.cuello)].y;
  const bV = exp(P.vestido);
  aV = perfil(bV, { inicio: 'abierto', y0: yAx, dir: -1, suavizar: 4 });
  aV.forEach(a => { a.r = Math.max(a.r, rCuerpo(a.y) * 1.2 + 6); });
  const vestido = new THREE.Group(); vestido.position.x = -5;
  vestido.add(mallaAnillos(aV, bV, { pieza: 'vestido', forma: () => [1.08, 0.86] }));
  add(vestido); ropa.vestido = vestido;
  }

  // Enagua: falda blanca bajo el vestido, desde la cintura
  if (P.enagua) {
  const bE = exp(P.enagua), yE = aC[bandaNum(bC, G.cintura)].y;
  const aE = perfil(bE, { inicio: 'abierto', y0: yE, dir: -1, suavizar: 2 });
  const rFalda = y => { let m = Infinity; for (let i = 1; i < aV.length; i++) { const a = aV[i - 1], b = aV[i]; if ((y - a.y) * (y - b.y) <= 0) m = Math.min(m, Math.min(a.r - (a.ola ? a.ola.A : 0), b.r - (b.ola ? b.ola.A : 0))); } return m; };
  aE.forEach(a => { a.r = Math.min(Math.max(a.r, rCuerpo(a.y) * 1.2 + 3), rFalda(a.y) - 6); if (a.ola) a.ola.A = Math.min(a.ola.A, 8); });
  const enagua = new THREE.Group(); enagua.position.x = -5;
  enagua.add(mallaAnillos(aE, bE, { pieza: 'enagua', forma: () => [1.08, 0.84] })); add(enagua); ropa.enagua = enagua;
  }

  // Blusa: tira tejida en filas que se envuelve en el pecho, bajo las axilas, y se abotona atrás
  if (P.camisa) {
    const bK = exp(P.camisa), anK = anBlusa.map(a => ({ r: rTronco(a.y) * (G.blusaHolgura || 1.1) + (G.blusaHolgura ? 6 : 9), y: a.y }));
    const blusa = new THREE.Group(); blusa.position.x = -5; blusa.add(mallaAnillos(anK, bK, { pieza: 'camisa' }));
    if (P.volante) { // volante: cae sobre los hombros y la parte de arriba de los brazos, como una capita
      // empieza encima de los hombros, justo por encima de donde salen los brazos, y se abre hacia abajo
      const rBr = radioDe(Math.max(...exp(P.brazos).map(b => b.n))) * 0.9, bVo = exp(P.volante), yTop = aC[iHombro].y + rBr * (G.volanteAlto != null ? G.volanteAlto : 0.95);
      const rTop = aC[iHombro].r + G.hombroAfuera + rBr * (G.volanteAncho || 0.75), aVo = perfil(bVo, { inicio: 'abierto', y0: yTop, dir: -1, suavizar: 2 });
      aVo.forEach(a => { a.r = rTop + (yTop - a.y) * 0.7; if (a.ola) a.ola.A = Math.min(a.ola.A, 16); });
      const sz = aVo.map(a => Math.max(0.42, Math.min(1, (rTronco(Math.min(a.y, aC[iHombro].y)) * 1.06 + 22) / a.r)));
      blusa.add(mallaAnillos(aVo, bVo, { pieza: 'volante', forma: i => [1, sz[i]] }));
    }
    add(blusa); ropa.camisa = blusa;
  }
  // Falda: desde la cintura, en redondo y con vuelo
  if (P.falda) {
    const bF = exp(P.falda), aF = aFalda;
    aF.forEach(a => { a.r = Math.max(a.r, rCuerpo(a.y) * (G.faldaHolgura || 1.2) + 6); });
    for (let k = 0; k < (G.faldaSuave || 0); k++) { const r = aF.map(x => x.r); for (let i = 1; i < aF.length - 1; i++) aF[i].r = Math.max(r[i - 1], (r[i - 1] + 2 * r[i] + r[i + 1]) / 4); } // campana pareja, sin escalones
    const falda = new THREE.Group(); falda.position.x = -5;
    falda.add(mallaAnillos(aF, bF, { pieza: 'falda', forma: () => [1.06, 0.9] })); add(falda); ropa.falda = falda;
  }

  // Brazos: desde la mano hasta el hombro, colgando hacia afuera
  const bB = exp(P.brazos), aB = inflar(perfil(bB, { inicio: 'polo' }), bB, { suelo: 0, presion: 0.8 }), L = aB[aB.length - 1].y;
  med.brazo = L;
  const aH = aC[iHombro], yH = aH.y, rH = aH.r;
  G.brazos.forEach(([sg, ang]) => {
    const S = new THREE.Vector3(-5 + sg * (rH + G.hombroAfuera), yH, 0);
    const d = new THREE.Vector3(sg * Math.sin(ang), -Math.cos(ang), 0.1).normalize();
    const g = new THREE.Group(); g.add(mallaAnillos(aB, bB, { pieza: 'brazos', espiral: true, rayas: 0.86 }));
    const pul = P.accesorios && P.accesorios.pulsera;
    if (pul) { // pulsera de cuentas en la muñeca
      const a = aB[bandaNum(bB, pul.fila)], rc = 5.5, rr = a.r + rc * 0.9, n = Math.round(2 * Math.PI * rr / (2 * rc * 0.95)), viPu = Math.max(0, P.accesorios.vueltas.findIndex(v => v.v === 'Pulseras'));
      for (let k = 0; k < n; k++) { const t = 2 * Math.PI * k / n, cu = marcar(new THREE.Mesh(new THREE.SphereGeometry(rc, 10, 8), material(pul.colores[k % pul.colores.length], { roughness: 0.35 })), 'accesorios', viPu);
        cu.position.set(rr * Math.sin(t), a.y, rr * Math.cos(t)); g.add(cu); }
    }
    g.position.copy(S.clone().addScaledVector(d, L));
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().negate());
    add(g);
  });

  return { mallas, med, ropa, grupos };
}
