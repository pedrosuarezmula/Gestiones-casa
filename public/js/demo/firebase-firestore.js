// MODO DEMO: imitación mínima del SDK de Cloud Firestore (solo lo que usa la app),
// guardada en localStorage. Permite publicar la app en GitHub Pages sin backend.
import {seed} from './seed.js';

const KEY = 'app-gestion-casa:demo:v1';
const BIG = /(_fotos|_archivos)$/; // fotos y PDF: si no caben en localStorage, solo en memoria
let S = load();
const listeners = new Map(); // ruta de colección -> Set(fn)
const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));

function load() {
  try { const t = localStorage.getItem(KEY); if (t) return JSON.parse(t); } catch (e) {}
  const s = seed(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  return s;
}
let saveT = null;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { // sin espacio: se guardan los datos sin las fotos
      const lite = Object.fromEntries(Object.entries(S).filter(([k]) => !BIG.test(k)));
      try { localStorage.setItem(KEY, JSON.stringify(lite)); } catch (e2) {}
    }
  }, 150);
}
export function resetDemo() { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); }

/* ---------- referencias ---------- */
export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});
export const doc = (fs, col, id) => ({col, id});
export const collection = (fs, col) => ({col});
export const where = (f, op, v) => ({f, op, v});
export const query = (c, ...w) => ({col: c.col, w});

/* ---------- lectura y escritura ---------- */
const docSnap = (col, id) => { const d = (S[col] || {})[id]; return {id, exists: () => d !== undefined, data: () => clone(d), ref: {col, id}}; };
const colSnap = (col, w = []) => {
  let e = Object.keys(S[col] || {});
  for (const c of w) if (c.op === 'array-contains') e = e.filter(id => (S[col][id][c.f] || []).includes(c.v));
  const docs = e.map(id => docSnap(col, id));
  return {docs, size: docs.length, empty: !docs.length, metadata: {fromCache: false}};
};
const notify = col => setTimeout(() => (listeners.get(col) || []).forEach(f => f()), 0);
export async function setDoc(r, o) { (S[r.col] ??= {})[r.id] = clone(o); save(); notify(r.col); }
export async function deleteDoc(r) { if (S[r.col]) delete S[r.col][r.id]; save(); notify(r.col); }
export async function getDoc(r) { return docSnap(r.col, r.id); }
export async function getDocs(q) { return colSnap(q.col, q.w); }
export function onSnapshot(r, cb) {
  const f = r.id ? () => cb(docSnap(r.col, r.id)) : () => cb(colSnap(r.col, r.w));
  if (!listeners.has(r.col)) listeners.set(r.col, new Set());
  listeners.get(r.col).add(f); setTimeout(f, 0);
  return () => listeners.get(r.col).delete(f);
}
// Otra pestaña con la demo abierta: recarga los datos.
window.addEventListener('storage', e => { if (e.key === KEY && e.newValue) { S = JSON.parse(e.newValue); listeners.forEach((_, col) => notify(col)); } });
