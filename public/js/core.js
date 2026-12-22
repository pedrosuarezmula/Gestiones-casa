// Núcleo compartido: Firebase, datos sincronizados, utilidades y ventanas.
import * as CFG from '../firebase-config.js';
// Sin configuración de Firebase -> MODO DEMO: los mismos módulos, pero con una base de datos
// local del navegador (js/demo/) y datos de ejemplo. Es lo que se publica en GitHub Pages.
export const DEMO = !CFG.firebaseConfig || !CFG.firebaseConfig.apiKey || /PEGA_AQUI/.test(CFG.firebaseConfig.apiKey);
export const MODO_PRUEBAS = DEMO || !!CFG.MODO_PRUEBAS;
const firebaseConfig = DEMO ? {projectId: 'demo'} : CFG.firebaseConfig;
const B = DEMO ? new URL('./demo/', import.meta.url).href : 'https://www.gstatic.com/firebasejs/13.2.0/';
const {initializeApp} = await import(B + 'firebase-app.js');
export const A = await import(B + 'firebase-auth.js');
const F = await import(B + 'firebase-firestore.js');
const app = initializeApp(firebaseConfig);
export const auth = A.getAuth(app);
const fs = F.initializeFirestore(app, {localCache: F.persistentLocalCache({tabManager: F.persistentMultipleTabManager()})});
export const resetDemo = () => F.resetDemo && F.resetDemo();

/* ---------- colecciones ---------- */
export const C = {
  items: 'compra_items', freq: 'compra_frecuentes',
  stock: 'casa_despensa', mant: 'casa_mantenimiento', obj: 'casa_objetos', foto: 'casa_fotos', people: 'casa_personas', rec: 'recetas', recFile: 'recetas_archivos', gastos: 'gastos', gastoFoto: 'gastos_fotos', cfg: 'ajustes'
};
const SYNCED = [C.items, C.freq, C.stock, C.mant, C.obj, C.people, C.rec, C.gastos];
export const data = Object.fromEntries(SYNCED.map(c => [c, {}]));
export const user = {uid: '', name: '', email: ''};
// Hogar activo: todos los datos se guardan en hogares/{id}/<colección>.
export const hogar = {id: '', doc: null};
const P = col => hogar.id ? `hogares/${hogar.id}/${col}` : col;
const subs = {};
export const on = (col, fn) => (subs[col] ??= []).push(fn);
const emit = col => (subs[col] || []).forEach(f => f());

export async function put(col, id, obj) {
  if (col in data) { data[col][id] = obj; emit(col); }
  try { await F.setDoc(F.doc(fs, P(col), id), obj); } catch (e) { toast('No se pudo guardar'); throw e; }
}
export async function del(col, id) {
  if (col in data) { delete data[col][id]; emit(col); }
  try { await F.deleteDoc(F.doc(fs, P(col), id)); } catch (e) { toast('No se pudo borrar'); }
}
export async function getOne(col, id) {
  const s = await F.getDoc(F.doc(fs, P(col), id));
  return s.exists() ? s.data() : null;
}
let unsubs = [];
export function startSync(onReady, onErr) {
  stopSync();
  let n = 0;
  for (const col of SYNCED) {
    let first = true;
    unsubs.push(F.onSnapshot(F.collection(fs, P(col)), s => {
      const m = {}; s.docs.forEach(d => m[d.id] = d.data()); data[col] = m;
      if (first) { first = false; if (++n === SYNCED.length) onReady(); }
      emit(col);
    }, onErr));
  }
}
export function stopSync() {
  unsubs.forEach(f => f()); unsubs = [];
  for (const c in data) data[c] = {};
  SYNCED.forEach(emit);
}

/* ---------- hogares ---------- */
// hogares/{id}: {name, owner (uid), ownerEmail, members: [correos en minúscula], created}
const ALL = Object.values(C);
export async function listHogares(email) {
  const q = email ? F.query(F.collection(fs, 'hogares'), F.where('members', 'array-contains', email)) : F.collection(fs, 'hogares');
  const s = await F.getDocs(q);
  return s.docs.map(d => ({id: d.id, ...d.data()})).sort((a, b) => String(a.name).localeCompare(String(b.name), 'es'));
}
export const saveHogar = (id, obj) => F.setDoc(F.doc(fs, 'hogares', id), obj);
export const removeHogar = id => F.deleteDoc(F.doc(fs, 'hogares', id));
export function watchHogar(id, cb, onErr) { return F.onSnapshot(F.doc(fs, 'hogares', id), s => cb(s.exists() ? s.data() : null), onErr); }
// Datos de antes de existir los hogares (colecciones sueltas en la raíz).
export async function legacyCount() {
  let n = 0;
  for (const col of ALL) { try { n += (await F.getDocs(F.collection(fs, col))).size; } catch (e) { if (e.code === 'permission-denied') return -1; throw e; } }
  return n;
}
export async function migrateLegacy(hid, progress) {
  let n = 0;
  for (const col of ALL) {
    const s = await F.getDocs(F.collection(fs, col));
    for (const d of s.docs) { await F.setDoc(F.doc(fs, `hogares/${hid}/${col}`, d.id), d.data()); n++; progress && progress(n); }
  }
  // Una vez copiados, se borran los originales.
  for (const col of ALL) { const s = await F.getDocs(F.collection(fs, col)); for (const d of s.docs) await F.deleteDoc(d.ref); }
  return n;
}

/* ---------- utilidades ---------- */
import {esc, norm, key, cap, uid, clean, CATS, CAT, CAT2ZONE, guess} from './lib/texto.js';
export {esc, norm, key, cap, uid, clean, CATS, CAT, CAT2ZONE, guess};
export const $ = id => document.getElementById(id);

const pad = n => String(n).padStart(2, '0');
export const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const today = () => iso(new Date());
export const day = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
export const validDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
export const daysUntil = s => Math.round((day(s) - day(today())) / 864e5);
export const fmtDay = (s, year) => day(s).toLocaleDateString('es-ES', year === false ? {day: 'numeric', month: 'short'} : {day: 'numeric', month: 'short', year: 'numeric'}).replace('.', '');
export function addTime(s, n, u) {
  const d = day(s), dd = d.getDate();
  if (u === 'dias') d.setDate(dd + n);
  else if (u === 'semanas') d.setDate(dd + 7 * n);
  else {
    d.setDate(1);
    if (u === 'meses') d.setMonth(d.getMonth() + n); else d.setFullYear(d.getFullYear() + n);
    d.setDate(Math.min(dd, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  }
  return iso(d);
}
export function relDays(n) {
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  return n > 0 ? 'en ' + n + ' días' : 'hace ' + (-n) + ' días';
}

/* ---------- aviso con deshacer ---------- */
let tt, undoFn = null;
export function toast(msg, label, fn) {
  $('tm').textContent = msg; $('tb').textContent = label || ''; undoFn = fn || null;
  $('toast').classList.add('on'); clearTimeout(tt);
  tt = setTimeout(() => $('toast').classList.remove('on'), 5000);
}
$('tb').onclick = () => { const f = undoFn; undoFn = null; $('toast').classList.remove('on'); f && f(); };

/* ---------- ventana de edición genérica ---------- */
// fields: [{id,label,type:text|number|date|select|textarea|image,value,options:[[v,l]],ph,hint,half,req}]
export function sheet({title, fields, onSave, onDelete, extra, top}) {
  const f = $('sh');
  f.innerHTML = `<h2>${esc(title)}</h2>${top || ''}<div class="fg">` + fields.map(x => {
    const v = esc(x.value ?? ''), id = 'f_' + x.id;
    const inp = x.type === 'select'
      ? `<select id="${id}">${x.options.map(([o, l]) => `<option value="${esc(o)}"${String(o) === String(x.value) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : x.type === 'textarea' ? `<textarea id="${id}" rows="${x.rows || 3}" placeholder="${esc(x.ph || '')}">${v}</textarea>`
      : x.type === 'image' ? `<input id="${id}" type="file" accept="${x.accept || 'image/*'}">`
      : `<input id="${id}" type="${x.type || 'text'}" value="${v}" placeholder="${esc(x.ph || '')}"${x.type === 'number' ? ' inputmode="decimal" step="any" min="0"' : ''}${x.req ? ' required' : ''}>`;
    return `<label class="${x.half ? 'half' : ''}"><span>${esc(x.label)}</span>${inp}${x.hint ? `<small>${esc(x.hint)}</small>` : ''}</label>`;
  }).join('') + `</div>${extra || ''}<div class="acts">${onDelete ? '<button type="button" class="dl" id="sD">Eliminar</button>' : ''}<button type="button" class="cn" id="sX">Cancelar</button><button class="sv">Guardar</button></div>`;
  $('ov').classList.add('on');
  const first = f.querySelector('input:not([type=file]),select'); if (first && !first.value) setTimeout(() => first.focus(), 50);
  $('sX').onclick = closeSheet;
  if (onDelete) $('sD').onclick = () => { closeSheet(); onDelete(); };
  f.onsubmit = e => {
    e.preventDefault();
    const v = {};
    for (const x of fields) {
      const el = $('f_' + x.id);
      v[x.id] = x.type === 'image' ? (el.files[0] || null) : x.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value.trim();
    }
    closeSheet(); onSave(v);
  };
}
export const closeSheet = () => $('ov').classList.remove('on');
// Ventana con contenido propio (la sección se encarga de sus botones).
export function rawSheet(html) {
  const f = $('sh'); f.innerHTML = html; f.onsubmit = e => e.preventDefault();
  $('ov').classList.add('on');
}
$('ov').addEventListener('click', e => { if (e.target.id === 'ov') closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); $('pv').classList.remove('on'); } });

/* ---------- fotos (se guardan comprimidas en la base de datos) ---------- */
export async function compress(file, max = 1400) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [.7, .55, .4, .3]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 850000) return u; }
  throw new Error('demasiado grande');
}
export function showPhoto(url) {
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(url || '')) return toast('No se pudo abrir la foto');
  $('pvI').src = url; $('pv').classList.add('on');
}
$('pv').onclick = () => $('pv').classList.remove('on');

/* ---------- archivos ---------- */
export const fileToData = file => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(file); });
