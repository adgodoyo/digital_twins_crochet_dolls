{
// ── Catálogo ─────────────────────────────────────────────────────────────
const MUNECAS = [
  { id: 'coral', nombre: 'Muñeca de vestido coral', corto: 'Muñeca coral', resumen: 'La muñeca real · unos 26 cm', portada: 'img/coral-portada.jpg',
    patron: PATRON_CORAL, fotos: [['vestida', 'Foto vestida', 'img/coral-vestida.jpg'], ['sin-ropa', 'Foto sin ropa', 'img/coral-sin-ropa.jpg']] },
  { id: 'panoleta', nombre: 'Muñeca de pañoleta', corto: 'Pañoleta', resumen: 'Rizos, pañoleta y sandalias', portada: 'img/africana.jpg', patron: PATRON_AFRICANA, fotos: [['real', 'Foto', 'img/africana.jpg']] },
  { id: 'pollera', nombre: 'Muñeca de pollera', corto: 'Pollera', resumen: 'Afro de rizos, blusa y pollera', portada: 'img/pollera.jpg', patron: PATRON_POLLERA, fotos: [['real', 'Foto', 'img/pollera.jpg']] },
  { id: 'lazo', nombre: 'Muñeca de lazo rojo', corto: 'Lazo rojo', resumen: 'Rizos, blusa y falda', portada: 'img/lazo.jpg', patron: PATRON_LAZO, fotos: [['real', 'Foto real', 'img/lazo.jpg']] },
];
const ESPACIOS = 4; // lugares en el estante: los que sobran quedan "próximamente"

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clon = o => JSON.parse(JSON.stringify(o));
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const leer = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const SILUETA = '<svg viewBox="0 0 60 100" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="30" cy="20" r="14"/><circle cx="30" cy="5" r="5"/><path d="M22 36h16l6 26H16z"/><path d="M16 42l-8 14M44 42l8 14M25 62v30M35 62v30"/></svg>';

// ── Portada ──────────────────────────────────────────────────────────────
function pintarEstante() {
  const html = [];
  for (let i = 0; i < ESPACIOS; i++) {
    const m = MUNECAS[i];
    const foto = !m ? '' : m.portada
      ? `<img src="${esc(m.portada)}" alt="${esc(m.nombre)}">`
      : `<div class="sinfoto"><div class="ovillos">${Object.values(m.patron.colores).filter(c => !/bordado/.test(c.nombre)).map(c => `<i style="background:${esc(c.hex)}"></i>`).join('')}</div><span>Diseño nuevo:<br>sus colores de hilo</span></div>`;
    html.push(m
      ? `<button class="mcard" data-id="${esc(m.id)}"><div class="foto">${foto}</div><div class="txt"><b>${esc(m.nombre)}</b><span>${esc(m.resumen)}</span><span class="abrir">Abrir patrón</span></div></button>`
      : `<div class="mcard pronto" aria-label="Muñeca ${i + 1}, próximamente"><div class="foto">${SILUETA}</div><div class="txt"><b>Muñeca ${i + 1}</b><span>Próximamente</span></div></div>`);
  }
  $('#munecas').innerHTML = html.join('');
}
$('#munecas').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) location.hash = b.dataset.id; });
function confeti() {
  if (reducido) return;
  const c = $('#confeti'); c.innerHTML = '';
  for (let i = 0; i < 46; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.animationDelay = (Math.random() * 1.4).toFixed(2) + 's';
    p.style.setProperty('--y', (260 + Math.random() * 320) + 'px');
    p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    c.appendChild(p);
  }
}

// ── Versiones guardadas (en este navegador) ──────────────────────────────
function clavePara(m) { return 'munecas:' + m.id; }
function cargarHistoria(m) {
  const h = leer(clavePara(m));
  const original = { fecha: null, resumen: 'Patrón original', patron: clon(m.patron) };
  if (!h || !Array.isArray(h.versiones) || !h.versiones.length) return { versiones: [original], actual: 0 };
  // si nunca cambió nada, usa siempre el patrón original más reciente
  if (h.versiones.length === 1) return { versiones: [original], actual: 0 };
  h.versiones[0] = original;
  h.actual = Math.min(Math.max(0, h.actual | 0), h.versiones.length - 1);
  return h;
}

// Renumera las vueltas (V1, V2–V5…) cuando cambian repeticiones o se agregan/borran vueltas
function renumerar(pieza) {
  const ini = {}, cont = {};
  for (const vu of pieza.vueltas) { const m = /^([VF])(\d+)/.exec(vu.v); if (m && ini[m[1]] == null) ini[m[1]] = +m[2] - 1; }
  for (const vu of pieza.vueltas) {
    const m = /^([VF])(\d+)/.exec(vu.v); if (!m) continue;
    const p = m[1], a = (cont[p] ?? ini[p]) + 1, r = vu.r || 1, b = a + r - 1;
    vu.v = r > 1 ? `${p}${a}–${p}${b}` : `${p}${a}`; cont[p] = b;
  }
}

// Las piezas se muestran en el orden en que se tejen y se arman (lo dice cada patrón en 'orden' y 'pasos')
function ordenar(p) {
  const orden = (M && M.patron.orden) || p.orden || [], pos = id => { const i = orden.indexOf(id); return i < 0 ? 999 : i; };
  p.piezas.sort((x, y) => pos(x.id) - pos(y.id));
}
const pasoDe = id => { const i = patron.piezas.findIndex(p => p.id === id), txt = (M.patron.pasos || {})[id]; return { n: i + 1, de: patron.piezas.length, txt }; };
const pasoHTML = id => { const p = pasoDe(id); return `<p class="paso-orden"><b>Paso ${p.n} de ${p.de}.</b> ${esc(p.txt || '')}</p>`; };

// ── Estado de la muñeca abierta ──────────────────────────────────────────
let M = null, hist = null, patron = null, sel = { pieza: 'cuerpo', vi: null }, editando = null, tab = 'patron', vista = '3d';
const ropaPuesta = {};
let V = null; // visor 3D

function abrir(id) {
  const m = MUNECAS.find(x => x.id === id); if (!m) { location.hash = ''; return; }
  M = m; cargarTejer(); hist = cargarHistoria(m); patron = clon(hist.versiones[hist.actual].patron); ordenar(patron);
  sel = { pieza: patron.piezas[0].id, vi: null }; editando = null;
  $('#inicio').hidden = true; $('#muneca').hidden = false; scrollTo(0, 0);
  $('#mNombre').textContent = m.corto || m.nombre;
  $('#mVersion').textContent = 'Borrador';
  $('#mVersion').title = patron.version || '';
  document.title = m.nombre + ' · Muñecas de Valentina';
  $('#materiales').innerHTML = (patron.materiales || []).map(x => `<li>${esc(x)}</li>`).join('');
  $('#vistas').innerHTML = [['3d', 'En 3D'], ...m.fotos.map(f => [f[0], f[1]])].map(([k, t]) => `<button data-vista="${k}" aria-pressed="false">${t}</button>`).join('');
  const prendas = (patron.ropa || ['vestido', 'enagua']).filter(id => patron.piezas.some(p => p.id === id));
  $('#ropa').innerHTML = prendas.map(id => `<button class="toggle" data-ropa="${id}" aria-pressed="${ropaPuesta[id] !== false}"><i></i>${esc(patron.piezas.find(p => p.id === id).nombre)}</button>`).join('');
  ponerVista('3d'); ponerTab(tab);
  for (const k in ropaPuesta) delete ropaPuesta[k];
  $('#cargando').hidden = false;
  requestAnimationFrame(() => setTimeout(() => { iniciarVisor(); reconstruir(true); pintarTodo(); }, 30));
}
function cerrar() {
  $('#muneca').hidden = true; $('#inicio').hidden = false; document.title = 'Muñecas de Valentina'; confeti();
}
function ruta() { const id = location.hash.slice(1); if (id) abrir(id); else cerrar(); }
$('#volver').onclick = () => { location.hash = ''; };
addEventListener('hashchange', ruta);

// ── Visor 3D ─────────────────────────────────────────────────────────────
function iniciarVisor() {
  if (V) return;
  const fig = $('#fig');
  if (!window.THREE || !THREE.OrbitControls) { $('#cargando').textContent = 'No se pudo cargar el visor 3D. Revisa la conexión y recarga.'; return; }
  const ren = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); fig.appendChild(ren.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff6f2, 0x8a5a60, 0.78));
  const sol = new THREE.DirectionalLight(0xffffff, 0.72); sol.position.set(600, 1400, 1600); scene.add(sol);
  const rel = new THREE.DirectionalLight(0xffe0e4, 0.25); rel.position.set(-900, 300, 800); scene.add(rel);
  const cam = new THREE.PerspectiveCamera(32, 1, 10, 20000);
  cam.position.set(0, 1100, 3000);
  const ctl = new THREE.OrbitControls(cam, ren.domElement);
  ctl.target.set(0, 760, 0); ctl.enableDamping = true; ctl.minDistance = 350; ctl.maxDistance = 6000;
  ctl.autoRotate = !reducido; ctl.autoRotateSpeed = 1.1;
  ctl.addEventListener('start', () => { ctl.autoRotate = false; V.anim = null; });
  ctl.update();
  const tam = () => { const w = fig.clientWidth, h = fig.clientHeight; if (!w || !h) return; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(tam); ro.observe(fig);
  V = { ren, scene, cam, ctl, grupos: [], mallas: [], ropa: {}, med: {}, cajas: {}, anim: null };
  (function loop() {
    requestAnimationFrame(loop);
    if (V.anim) { // acercamiento suave a una pieza
      const a = V.anim; a.t = Math.min(1, a.t + 0.06); const k = a.t * a.t * (3 - 2 * a.t);
      ctl.target.lerpVectors(a.t0, a.t1, k); cam.position.lerpVectors(a.p0, a.p1, k); if (a.t >= 1) V.anim = null;
    }
    ctl.update(); ren.render(scene, cam);
  })();
  // tocar la muñeca
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(); let down = null;
  ren.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  ren.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = ren.domElement.getBoundingClientRect();
    pt.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(pt, cam);
    const vis = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
    const hit = ray.intersectObjects(V.mallas.filter(vis), false)[0]; if (!hit) return;
    const u = hit.object.userData, rg = u.rangos.find(x => hit.faceIndex >= x.t0 && hit.faceIndex < x.t1) || u.rangos[0];
    seleccionar(u.pieza, rg.vi, { desdeMuneca: true });
  });
}

function reconstruir(primera) {
  if (!V) return true;
  const viejo = { grupos: V.grupos };
  let res;
  try { res = construirGemelo(V.scene, patron); }
  catch (err) {
    console.error(err);
    // quitar lo que alcanzó a agregarse
    V.scene.children.filter(o => !o.isLight && !viejo.grupos.includes(o)).forEach(o => V.scene.remove(o));
    return false;
  }
  viejo.grupos.forEach(g => { V.scene.remove(g); g.traverse(x => { if (x.isMesh) { x.geometry.dispose(); x.material.dispose(); } }); });
  Object.assign(V, { grupos: res.grupos, mallas: res.mallas, ropa: res.ropa, med: res.med });
  aplicarRopa();
  V.cajas = {};
  res.grupos.forEach(g => g.updateMatrixWorld(true)); // sin esto las cajas quedan en coordenadas locales y el zoom va a otra pieza
  res.mallas.forEach(m => { const p = m.userData.pieza; (V.cajas[p] = V.cajas[p] || new THREE.Box3()).expandByObject(m); });
  $('#cargando').hidden = true;
  resaltar();
  if (primera) { const b = new THREE.Box3(); res.grupos.forEach(g => b.expandByObject(g)); const c = b.getCenter(new THREE.Vector3()), h = b.getSize(new THREE.Vector3()).y; V.ctl.target.copy(c); V.cam.position.set(c.x, c.y + h * 0.15, Math.max(2600, h * 1.95)); V.vista0 = { t: c.clone(), p: V.cam.position.clone() }; }
  return true;
}
function enfocar(pieza) {
  if (!V || !V.cajas[pieza]) return;
  const b = V.cajas[pieza].clone();
  if (pieza === 'cuerpo') { V.grupos.forEach(g => b.expandByObject(g)); }
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const d = Math.min(3400, Math.max(650, Math.max(s.x, s.y, s.z) * 2.3));
  const dir = V.cam.position.clone().sub(V.ctl.target).normalize();
  V.ctl.autoRotate = false;
  V.anim = { t: 0, t0: V.ctl.target.clone(), t1: c, p0: V.cam.position.clone(), p1: c.clone().addScaledVector(dir, d) };
}
function verToda() {
  if (!V || !V.vista0) return;
  V.ctl.autoRotate = false;
  V.anim = { t: 0, t0: V.ctl.target.clone(), t1: V.vista0.t.clone(), p0: V.cam.position.clone(), p1: V.vista0.p.clone() };
}
function zoom(f) {
  if (!V) return;
  const d = V.cam.position.clone().sub(V.ctl.target), L = Math.min(V.ctl.maxDistance, Math.max(V.ctl.minDistance, d.length() * f));
  V.ctl.autoRotate = false;
  V.anim = { t: 0, t0: V.ctl.target.clone(), t1: V.ctl.target.clone(), p0: V.cam.position.clone(), p1: V.ctl.target.clone().add(d.setLength(L)) };
}
$('#zoom').addEventListener('click', e => { const b = e.target.closest('[data-zoom]'); if (!b) return; const z = b.dataset.zoom; z === 'toda' ? verToda() : zoom(z === 'mas' ? 0.7 : 1.4); });
$('#orden').addEventListener('click', e => { const b = e.target.closest('[data-ir-pieza]'); if (!b) return; ponerTab('patron'); seleccionar(b.dataset.irPieza, null, { enfocar: true }); $('#pieza').scrollIntoView({ behavior: reducido ? 'auto' : 'smooth', block: 'start' }); });
const HL = window.THREE ? new THREE.Color('#ffd23f') : null;
function resaltar() {
  if (!V) return;
  for (const m of V.mallas) {
    const u = m.userData;
    if (u.simple) { const on = u.pieza === sel.pieza && u.rangos[0].vi === sel.vi; if (m.material.emissive) m.material.emissive.set(on ? '#b07a00' : '#000'); continue; }
    const col = m.geometry.attributes.color; if (!col) continue;
    if (!u.col0) u.col0 = col.array.slice(); // colores originales (con los dibujos de la falda)
    for (const r of u.rangos) {
      const on = u.pieza === sel.pieza && r.vi === sel.vi;
      for (let v = r.v0; v < r.v1; v++) on ? col.setXYZ(v, HL.r, HL.g, HL.b) : col.setXYZ(v, u.col0[3 * v], u.col0[3 * v + 1], u.col0[3 * v + 2]);
    }
    col.needsUpdate = true;
  }
}
function aplicarRopa() {
  if (!V) return;
  for (const k of Object.keys(V.ropa)) V.ropa[k].visible = ropaPuesta[k] !== false;
  document.querySelectorAll('[data-ropa]').forEach(b => b.setAttribute('aria-pressed', ropaPuesta[b.dataset.ropa] !== false));
}
$('#ropa').addEventListener('click', e => {
  const b = e.target.closest('[data-ropa]'); if (!b) return;
  ropaPuesta[b.dataset.ropa] = ropaPuesta[b.dataset.ropa] === false; aplicarRopa();
});
function ponerVista(v) {
  vista = v;
  document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vista === v));
  const img = $('#foto'), es3d = v === '3d', f = M && M.fotos.find(x => x[0] === v);
  img.hidden = es3d; $('#mezcla').hidden = es3d; $('#zoom').hidden = !es3d;
  if (f) { img.src = f[2]; img.alt = f[1] + ' de la muñeca'; }
  if (!es3d) { $('#mezclaR').value = 100; img.style.opacity = 1; }
  $('#ropa').hidden = !es3d;
  $('#pista').textContent = es3d ? 'Arrastra para girarla y pellizca para acercarte. Toca una parte para ver su patrón.' : 'Así es la muñeca real. Mueve la barra hacia 3D para ver la muñeca del patrón aparecer encima; puedes girarla y acercarla para que coincida con la foto.';
}
$('#mezclaR').addEventListener('input', e => { $('#foto').style.opacity = e.target.value / 100; });
$('#vistas').addEventListener('click', e => { const b = e.target.closest('[data-vista]'); if (b) ponerVista(b.dataset.vista); });

// ── Selección ────────────────────────────────────────────────────────────
function seleccionar(pieza, vi, o = {}) {
  const cambiaPieza = pieza !== sel.pieza;
  sel = { pieza, vi };
  if (cambiaPieza) editando = null;
  if (tab === 'tejer' && cambiaPieza && !o.desdeMuneca) { const ps = pasos(pieza); const k = tejerEstado.actual[pieza] || 0; if (ps[k]) sel.vi = ps[k].vi; }
  if (tab === 'tejer' && o.desdeMuneca && vi != null) { const i = pasos(pieza).findIndex(p => p.vi === vi); if (i >= 0) tejerEstado.actual[pieza] = i; }
  resaltar(); pintarTodo();
  if (cambiaPieza || o.enfocar) enfocar(pieza);
  if (o.desdeMuneca) { const li = document.querySelector('#pieza li.sel'); if (li && tab === 'patron') li.scrollIntoView({ block: 'nearest', behavior: reducido ? 'auto' : 'smooth' }); }
}

// ── Pestañas ─────────────────────────────────────────────────────────────
function ponerTab(t) {
  tab = t;
  document.querySelectorAll('[role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  ['patron', 'tejer', 'cambios', 'guia'].forEach(k => { $('#tab-' + k).hidden = k !== t; });
  if (t === 'tejer') { const ps = pasos(sel.pieza); const i = tejerEstado.actual[sel.pieza] || 0; if (ps[i]) { sel.vi = ps[i].vi; resaltar(); } }
  pintarTodo();
}
document.querySelector('.tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) ponerTab(b.dataset.tab); });

function pintarTodo() {
  if (!patron) return;
  pintarChips('#piezasPatron'); pintarChips('#piezasTejer');
  if (tab === 'patron') pintarPieza();
  if (tab === 'tejer') pintarTejer();
  if (tab === 'cambios') pintarCambios();
  if (tab === 'guia') pintarGuia();
}
function pintarChips(donde) {
  const el = $(donde);
  el.innerHTML = patron.piezas.map((p, i) => `<button data-p="${esc(p.id)}" aria-pressed="${p.id === sel.pieza}"><span class="num">${i + 1}</span>${esc(p.nombre)}${p.cant > 1 ? ` <small>×${p.cant}</small>` : ''}</button>`).join('');
  const act = el.querySelector('[aria-pressed=true]'); if (act) act.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
['#piezasPatron', '#piezasTejer'].forEach(d => $(d).addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) seleccionar(b.dataset.p, null, { enfocar: true }); }));

// ── Pestaña Patrón (con edición) ─────────────────────────────────────────
const LAPIZ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>';
const piezaSel = () => patron.piezas.find(p => p.id === sel.pieza) || patron.piezas[0];
function pintarPieza() {
  const p = piezaSel();
  const cols = [...new Set(p.vueltas.map(v => v.c))].filter(c => patron.colores[c]);
  const conf = String(p.confianza || '').split(' ')[0];
  $('#pieza').innerHTML = `<h2>${esc(p.nombre)}${p.cant > 1 ? ` <span class="chip">tejer ${p.cant}</span>` : ''}</h2>
    <div class="meta">${cols.map(c => `<span class="sw"><i style="background:${esc(patron.colores[c].hex)}"></i>${esc(patron.colores[c].nombre)}</span>`).join('')}<span class="conf ${esc(conf)}">Confianza ${esc(p.confianza)}</span></div>
    ${pasoHTML(p.id)}
    <p class="nota">${esc(p.nota)}</p>
    <ol class="vueltas">${p.vueltas.map((v, i) => `<li data-i="${i}" class="${sel.vi === i ? 'sel' : ''}">
      <div class="fila"><span class="vn">${esc(v.v)}</span><span>${esc(v.t)}</span><span class="cuenta">${v.n != null ? '(' + v.n + ')' : ''}</span><button class="lapiz" data-edit="${i}" aria-label="Cambiar ${esc(v.v)}">${LAPIZ}</button></div>
      ${editando && editando.pieza === p.id && editando.i === i ? formEditor(p, v, i) : ''}</li>`).join('')}
      ${editando && editando.pieza === p.id && editando.i === 'nueva' ? `<li>${formEditor(p, nuevaVuelta(p), 'nueva')}</li>` : ''}</ol>
    <button class="agregar" id="agregar">+ Añadir una vuelta al final</button>`;
  const ed = $('#pieza .editor textarea'); if (ed) ed.focus({ preventScroll: true });
}
function nuevaVuelta(p) { const u = p.vueltas[p.vueltas.length - 1] || { v: 'V0', c: Object.keys(patron.colores)[0] }; const m = /^([VF])/.exec(u.v); return { v: (m ? m[1] : 'V') + '999', c: u.c, n: u.n, t: '' }; }
function formEditor(p, v, i) {
  const opts = Object.entries(patron.colores).map(([k, c]) => `<option value="${esc(k)}"${k === v.c ? ' selected' : ''}>${esc(c.nombre)}</option>`).join('');
  return `<form class="editor" data-i="${i}" novalidate>
    <label>Instrucción<textarea name="t" required>${esc(v.t)}</textarea></label>
    <div class="dos">
      <label>Puntos al final<input name="n" type="number" inputmode="numeric" min="1" max="400" value="${v.n != null ? v.n : ''}" placeholder="—"></label>
      <label>Vueltas iguales<input name="r" type="number" inputmode="numeric" min="1" max="60" value="${v.r || 1}"></label>
      <label>Color<select name="c">${opts}</select></label>
    </div>
    <p class="err" aria-live="polite"></p>
    <div class="acciones"><button class="btn rojo" type="submit">Guardar</button><button class="btn" type="button" data-cancel>Cancelar</button>${i !== 'nueva' ? `<button class="btn" type="button" data-insert>Insertar vuelta debajo</button>${p.vueltas.length > 1 ? '<button class="btn peligro" type="button" data-delete>Borrar</button>' : ''}` : ''}</div>
  </form>`;
}
$('#pieza').addEventListener('click', e => {
  if (e.target.closest('#agregar')) { editando = { pieza: sel.pieza, i: 'nueva' }; pintarPieza(); return; }
  const ed = e.target.closest('[data-edit]');
  if (ed) { const i = +ed.dataset.edit; editando = editando && editando.i === i ? null : { pieza: sel.pieza, i }; sel.vi = i; resaltar(); pintarPieza(); return; }
  const f = e.target.closest('.editor');
  if (f) {
    if (e.target.closest('[data-cancel]')) { editando = null; pintarPieza(); }
    else if (e.target.closest('[data-delete]')) cambiarPatron(p => { const v = p.vueltas.splice(+f.dataset.i, 1)[0]; return `borraste ${v.v}`; }, f);
    else if (e.target.closest('[data-insert]')) { const p = piezaSel(), i = +f.dataset.i, base = p.vueltas[i]; const m = /^([VF])/.exec(base.v);
      cambiarPatron(pp => { pp.vueltas.splice(i + 1, 0, { v: (m ? m[1] : 'V') + '999', c: base.c, n: base.n, t: 'Nueva vuelta: escribe aquí la instrucción' }); return `insertaste una vuelta después de ${base.v}`; }, f, i + 1); }
    return;
  }
  const li = e.target.closest('li[data-i]');
  if (li && !e.target.closest('form')) seleccionar(sel.pieza, +li.dataset.i);
});
$('#pieza').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, err = f.querySelector('.err');
  const t = f.t.value.trim(), nTxt = f.n.value.trim(), r = Math.round(+f.r.value), c = f.c.value;
  const n = nTxt === '' ? null : Math.round(+nTxt);
  if (!t) { err.textContent = 'Escribe la instrucción de la vuelta.'; f.t.focus(); return; }
  if (n != null && !(n >= 1 && n <= 400)) { err.textContent = 'Los puntos deben ser un número entre 1 y 400.'; f.n.focus(); return; }
  if (!(r >= 1 && r <= 60)) { err.textContent = 'Las vueltas iguales deben ser entre 1 y 60.'; f.r.focus(); return; }
  const i = f.dataset.i;
  cambiarPatron(p => {
    if (i === 'nueva') { const nv = nuevaVuelta(p); Object.assign(nv, { t, c }); if (n != null) nv.n = n; else delete nv.n; if (r > 1) nv.r = r; p.vueltas.push(nv); return 'añadiste una vuelta al final'; }
    const v = p.vueltas[+i], cambios = [];
    if ((v.n ?? null) !== n) cambios.push(`puntos ${v.n ?? '—'} → ${n ?? '—'}`);
    if ((v.r || 1) !== r) cambios.push(`vueltas iguales ${v.r || 1} → ${r}`);
    if (v.t !== t) cambios.push('instrucción');
    if (v.c !== c) cambios.push(`color → ${patron.colores[c].nombre.toLowerCase()}`);
    if (!cambios.length) return null;
    const nombre = v.v;
    v.t = t; v.c = c; if (n != null) v.n = n; else delete v.n; if (r > 1) v.r = r; else delete v.r;
    return `${nombre}: ${cambios.join(', ')}`;
  }, f, i === 'nueva' ? null : +i);
});
function cambiarPatron(fn, form, nuevaSel) {
  const copia = clon(patron), p = copia.piezas.find(x => x.id === sel.pieza);
  const resumen = fn(p);
  if (resumen == null) { editando = null; pintarPieza(); return; }
  renumerar(p);
  const antes = patron; patron = copia;
  if (!reconstruir()) {
    patron = antes; reconstruir();
    const err = form && form.querySelector('.err'); if (err) err.textContent = 'Con ese cambio la muñeca no se puede armar. Revisa los números.';
    return;
  }
  hist.versiones = hist.versiones.slice(0, hist.actual + 1).concat([{ fecha: Date.now(), resumen: `${p.nombre} · ${resumen}`, patron: clon(patron) }]);
  hist.versiones = hist.versiones.slice(-60); if (hist.versiones[0].fecha) hist.versiones.unshift({ fecha: null, resumen: 'Patrón original', patron: clon(M.patron) });
  hist.actual = hist.versiones.length - 1;
  const ok = guardar(clavePara(M), hist);
  editando = null; if (nuevaSel != null) sel.vi = nuevaSel;
  resaltar(); pintarTodo();
  avisar(ok ? 'Cambio guardado. Lo puedes deshacer en la pestaña Cambios.' : 'El cambio se ve, pero este navegador no deja guardarlo.');
}
let tAviso = null;
function avisar(txt) { const a = $('#aviso'); a.textContent = txt; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, 4500); }

// ── Pestaña Tejer ────────────────────────────────────────────────────────
const tejerKey = () => 'munecas:' + M.id + ':tejer';
let tejerEstado = { hechas: {}, actual: {} };
function cargarTejer() { const t = leer(tejerKey()); tejerEstado = t && t.hechas ? t : { hechas: {}, actual: {} }; }
function pasos(piezaId) {
  const p = patron.piezas.find(x => x.id === piezaId); if (!p) return [];
  const out = [];
  p.vueltas.forEach((vu, vi) => {
    const r = vu.r || 1, m = /^([VF])(\d+)/.exec(vu.v);
    for (let j = 0; j < r; j++) out.push({ vi, nombre: m ? m[1] + (+m[2] + j) : vu.v + (r > 1 ? ` (${j + 1}/${r})` : ''), t: vu.t, n: vu.n, c: vu.c, rep: r > 1 ? `${j + 1} de ${r} vueltas iguales` : '' });
  });
  return out;
}
function pintarTejer() {
  if (!M) return;
  const p = piezaSel(), ps = pasos(p.id); if (!ps.length) { $('#tejer').innerHTML = ''; return; }
  const hechas = new Set(tejerEstado.hechas[p.id] || []);
  let i = Math.min(tejerEstado.actual[p.id] || 0, ps.length - 1);
  const s = ps[i], col = patron.colores[s.c] || { hex: '#999', nombre: '' };
  const pct = Math.round(hechas.size / ps.length * 100);
  $('#tejer').innerHTML = `<div class="tarjeta">
    <h2>${esc(p.nombre)}${p.cant > 1 ? ` <span class="chip">tejer ${p.cant}</span>` : ''}</h2>
    ${pasoHTML(p.id)}
    <div class="prog" aria-hidden="true"><i style="width:${pct}%"></i></div>
    <p class="nota">${hechas.size} de ${ps.length} vueltas hechas</p>
    <div class="paso">
      <div class="pn">${esc(s.nombre)}<small>${i + 1} de ${ps.length}</small></div>
      <p>${esc(s.t)}</p>
      <span class="pc"><i style="background:${esc(col.hex)}"></i>${esc(col.nombre)}${s.n != null ? ` · ${s.n} puntos` : ''}</span>
      ${s.rep ? `<p style="font-size:15px;opacity:.9;margin:10px 0 0">${esc(s.rep)}</p>` : ''}
    </div>
    <div class="pasos"><button class="btn" data-mover="-1"${i === 0 ? ' disabled' : ''}>Anterior</button><button class="btn rojo" data-hecha>${hechas.has(i) ? 'Siguiente' : 'La hice'}</button></div>
    <ol class="lista-pasos" aria-label="Todas las vueltas">${ps.map((x, k) => `<li><button data-ir="${k}" class="${hechas.has(k) ? 'hecha' : ''} ${k === i ? 'actual' : ''}" aria-label="${esc(x.nombre)}${hechas.has(k) ? ', hecha' : ''}">${esc(x.nombre)}</button></li>`).join('')}</ol>
    <div class="acciones" style="margin-top:14px"><button class="btn peligro" data-reiniciar style="margin-left:0">Empezar esta pieza de nuevo</button></div>
  </div>`;
}
$('#tejer').addEventListener('click', e => {
  const p = piezaSel(), ps = pasos(p.id); let i = Math.min(tejerEstado.actual[p.id] || 0, ps.length - 1);
  const h = new Set(tejerEstado.hechas[p.id] || []);
  if (e.target.closest('[data-hecha]')) { h.add(i); i = Math.min(i + 1, ps.length - 1); }
  else if (e.target.closest('[data-mover]')) i = Math.max(0, i - 1);
  else if (e.target.closest('[data-ir]')) { const k = +e.target.closest('[data-ir]').dataset.ir; if (k === i) { h.has(k) ? h.delete(k) : h.add(k); } i = k; }
  else if (e.target.closest('[data-reiniciar]')) { h.clear(); i = 0; }
  else return;
  tejerEstado.hechas[p.id] = [...h]; tejerEstado.actual[p.id] = i; guardar(tejerKey(), tejerEstado);
  sel.vi = ps[i].vi; resaltar(); pintarTejer();
});

// ── Pestaña Cambios ──────────────────────────────────────────────────────
const fmt = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
function pintarCambios() {
  const vs = hist.versiones.map((v, i) => ({ v, i })).reverse();
  $('#versiones').innerHTML = vs.map(({ v, i }) => `<li class="${i === hist.actual ? 'act' : ''}">
    <span class="r">${esc(v.resumen)}</span>${i === hist.actual ? '<span class="chip">Ahora</span>' : `<button class="btn" data-ver="${i}">Volver aquí</button>`}
    <time>${v.fecha ? esc(fmt.format(new Date(v.fecha))) : 'Así venía de regalo'}</time></li>`).join('');
}
$('#versiones').addEventListener('click', e => {
  const b = e.target.closest('[data-ver]'); if (!b) return;
  const i = +b.dataset.ver, antes = patron;
  patron = clon(hist.versiones[i].patron);
  if (!reconstruir()) { patron = antes; reconstruir(); return; }
  hist.actual = i; guardar(clavePara(M), hist); editando = null; pintarTodo();
  avisar('Volviste a esa versión. Si haces un cambio nuevo, las versiones de después se reemplazan.');
});
$('#original').onclick = () => { const b = document.querySelector('#versiones [data-ver="0"]'); if (b) b.click(); };
$('#copiar').onclick = async () => {
  const txt = JSON.stringify(patron, null, 2), out = $('#copiado');
  try { await navigator.clipboard.writeText(txt); out.textContent = 'Patrón copiado. Puedes pegarlo en un mensaje.'; }
  catch (e) { out.textContent = 'Este navegador no deja copiar automáticamente.'; }
};

// ── Pestaña Guía ─────────────────────────────────────────────────────────
function pintarGuia() {
  if (!V || !V.med) return;
  const real = patron.medidas || {}, k = patron.cmPorPunto ? patron.cmPorPunto / W : CM_POR_PX, cm = px => (px * k).toFixed(1).replace('.', ',') + ' cm';
  $('#fuente').textContent = patron.fuente || '';
  $('#orden').innerHTML = patron.piezas.map(p => `<li><button class="enlace" data-ir-pieza="${esc(p.id)}">${esc(p.nombre)}${p.cant > 1 ? ' (×' + p.cant + ')' : ''}</button> ${esc((M.patron.pasos || {})[p.id] || '')}</li>`).join('');
  const filas = [['Altura sin el moño', 'alto'], ['Ancho de la cabeza', 'cabeza'], ['Pierna con zapato', 'pierna'], ['Torso', 'torso'], ['Brazo', 'brazo']];
  $('#medidas').innerHTML = filas.filter(([, k]) => V.med[k]).map(([t, k]) => `<div><b>${cm(V.med[k])}</b><span>${t}${real[k] ? ` · real ≈ ${String(real[k]).replace('.', ',')} cm` : ''}</span></div>`).join('');
}

// ── Arranque ─────────────────────────────────────────────────────────────
pintarEstante();
ruta(); if (!location.hash) confeti();
window.__app = { get V() { return V; }, get patron() { return patron; } };
}
