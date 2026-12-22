// Arranque: acceso, navegación entre secciones y cabecera.
import {A, auth, DEMO, MODO_PRUEBAS, resetDemo, user, startSync, stopSync, $, toast, put, data, C} from './core.js';
import * as compra from './compra.js';
import * as casa from './casa.js';
import * as recetas from './recetas.js';
import * as gastos from './gastos.js';
import * as hogares from './hogares.js';
import * as tiempo from './tiempo.js';

const VIEWS = {compra: ['La compra', 'v-compra'], despensa: ['Casa', 'v-casa'], mantenimiento: ['Casa', 'v-casa'], objetos: ['Casa', 'v-casa'], tiempo: ['Casa', 'v-casa'], recetas: ['Recetas', 'v-recetas'], gastos: ['Gastos', 'v-gastos']};
const CASA = ['despensa', 'mantenimiento', 'objetos', 'tiempo'];
let view = 'compra', lastCasa = 'despensa', ready = false, pendingRec = null;

function header() {
  $('ttl').textContent = VIEWS[view][0];
  $('sum').innerHTML = !ready ? 'Cargando…' : view === 'compra' ? compra.summary() : view === 'recetas' ? recetas.summary() : view === 'gastos' ? gastos.summary() : view === 'tiempo' ? tiempo.summary() : casa.summary(view);
}
const rerender = () => { compra.render(ready); casa.render(ready); recetas.render(ready); gastos.render(ready); tiempo.show(view === 'tiempo' && ready); header(); };

function go(v) {
  const rec = /^receta-[\w-]+$/.test(v || '') ? v.slice(7) : null;
  if (rec) { if (!ready) { pendingRec = rec; v = 'recetas'; } else { recetas.openDetail(rec); v = 'recetas'; } } else recetas.closeDetail();
  if (!VIEWS[v]) v = 'compra';
  const prev = view; view = v; if (CASA.includes(v)) lastCasa = v;
  for (const id of ['v-compra', 'v-casa', 'v-recetas', 'v-gastos']) $(id).hidden = VIEWS[v][1] !== id;
  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === v));
  document.querySelectorAll('[data-v]').forEach(p => p.hidden = p.dataset.v !== v);
  $('nC').setAttribute('aria-current', v === 'compra'); $('nH').setAttribute('aria-current', CASA.includes(v)); $('nR').setAttribute('aria-current', v === 'recetas'); $('nG').setAttribute('aria-current', v === 'gastos');
  if (!rec && location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v);
  tiempo.show(v === 'tiempo' && ready);
  header(); if (prev !== v) scrollTo(0, 0);
}
window.addEventListener('hashchange', () => go(location.hash.slice(1)));
$('nC').onclick = () => go('compra');
$('nH').onclick = () => go(lastCasa);
$('nR').onclick = () => go('recetas');
$('nG').onclick = () => go('gastos');
document.querySelector('.seg').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) go(b.dataset.p); });

compra.init(rerender);
casa.init(rerender);
recetas.init(rerender);
gastos.init(rerender);
tiempo.init(header);

/* ---------- estado y acceso ---------- */
function setState(t) {
  if (DEMO && !t) t = 'demo';
  if (t === 'demo') { // aviso permanente de la demo, con botón para volver a los datos de ejemplo
    $('state').innerHTML = '<b>Demo</b>: datos de ejemplo guardados solo en tu navegador. Puedes tocarlo todo. <button type="button" id="demoReset">Restablecer</button>';
    $('state').hidden = false;
    $('demoReset').onclick = () => toast('¿Volver a los datos de ejemplo? Se pierden tus cambios en la demo.', 'Restablecer', resetDemo);
    return;
  }
  $('state').textContent = t || ''; $('state').hidden = !t;
}
function showLogin(msg, err) {
  $('main').hidden = true; $('nav').hidden = true; $('login').hidden = false; $('me').hidden = true;
  $('lgB').hidden = false; $('lgX').hidden = true; $('hg').hidden = true;
  $('lgM').textContent = msg; $('lgM').classList.toggle('err', !!err); $('ttl').textContent = 'Casa'; $('sum').textContent = 'Compra, despensa y mantenimiento';
}
// Se llama al elegir hogar (o al cambiar de hogar): carga los datos de ese hogar.
function onHogar(id) {
  if (!id) {
    $('main').hidden = true; $('nav').hidden = true; $('login').hidden = false;
    $('ttl').textContent = 'Casa'; $('sum').textContent = 'Elige o crea un hogar';
    return hogares.noHogar();
  }
  start();
}
$('hg').onclick = () => hogares.sheet();
function start() {
  $('login').hidden = true; $('main').hidden = false; $('nav').hidden = false; $('lgX').hidden = true; $('lgB').hidden = false;
  ready = false; go(location.hash.slice(1) || 'compra');
  const timer = setTimeout(() => { if (!ready) setState('Está tardando en conectar… Lo que apuntes se enviará al recuperar la conexión.'); }, 10000);
  startSync(() => {
    clearTimeout(timer); ready = true; if (!MODO_PRUEBAS) setState('');
    // Registra a quien entra para poder asignarle tareas.
    const p = data[C.people][user.uid];
    if (user.email && (!p || p.name !== user.name || p.email !== user.email)) put(C.people, user.uid, {name: user.name, email: user.email, at: Date.now()}).catch(() => {});
    rerender();
    if (pendingRec) { recetas.openDetail(pendingRec); pendingRec = null; }
  }, e => {
    clearTimeout(timer);
    if (e.code === 'permission-denied') {
      stopSync();
      if (MODO_PRUEBAS) setState('La base de datos no permite el acceso sin sesión. Revisa la regla de pruebas en firestore.rules y vuelve a publicarla.');
      else { setState('No tienes acceso a este hogar.'); hogares.boot(onHogar); }
    } else setState('No se pudo cargar (' + (e.code || 'error') + ').');
  });
}

if (DEMO) {
  user.uid = 'demo-ana'; user.name = 'Ana'; user.email = 'ana@ejemplo.com';
  setState('demo');
  hogares.boot(onHogar);
} else if (MODO_PRUEBAS) {
  user.uid = 'pruebas'; user.name = 'Pruebas';
  setState('Modo pruebas: sin inicio de sesión. Recuerda desactivarlo en firebase-config.js.');
  hogares.boot(onHogar);
} else {
  $('lgB').onclick = async () => {
    const p = new A.GoogleAuthProvider(); p.setCustomParameters({prompt: 'select_account'});
    try { await A.signInWithPopup(auth, p); }
    catch (e) { if (/popup/.test(e.code || '')) await A.signInWithRedirect(auth, p); else showLogin('No se pudo entrar: ' + (e.code || e.message), true); }
  };
  $('me').onclick = () => toast('¿Cerrar sesión?', 'Salir', () => A.signOut(auth));
  A.onAuthStateChanged(auth, u => {
    stopSync();
    if (!u) return showLogin('Entra con tu cuenta de Google para ver y editar las cosas de casa.');
    user.uid = u.uid; user.name = (u.displayName || u.email || '').split(/[ @]/)[0]; user.email = (u.email || '').toLowerCase();
    $('meN').textContent = user.name; $('meI').textContent = (user.name[0] || '?').toUpperCase(); $('me').hidden = false;
    hogares.boot(onHogar);
  });
}
