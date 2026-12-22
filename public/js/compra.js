// Parte 1: lista de la compra.
import {C, data, user, on, put, del, $, esc, norm, key, clean, uid, CATS, CAT, CAT2ZONE, guess, toast, sheet, rawSheet} from './core.js';
import * as telegram from './telegram.js';
import {parseAmount} from './lib/cantidad.js';

const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
export const DOTS = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
const items = () => data[C.items], freq = () => data[C.freq];
const catOf = v => CAT[v.cat] ? v.cat : 'otros';

export function openOnList(name) {
  const k = key(name);
  return Object.values(items()).some(v => !v.done && key(v.name) === k);
}

// Añade a la lista (también lo usa la despensa). Devuelve el id o null.
export function addItem(name, qty, cat, quiet) {
  name = clean(name); if (!name) return null;
  const k = key(name), f = freq()[k];
  const ex = Object.entries(items()).find(([, v]) => key(v.name) === k);
  if (ex) {
    const [id, v] = ex;
    if (v.done) { put(C.items, id, {...v, done: false, qty: qty || v.qty, re: Date.now()}); if (!quiet) toast(name + ' vuelve a la lista'); }
    else { if (qty && qty !== v.qty) put(C.items, id, {...v, qty}); if (!quiet) toast(name + ' ya estaba en la lista'); }
    setTimeout(() => document.querySelector(`[data-id="${CSS.escape(id)}"]`)?.classList.add('flash'), 30);
    return null;
  }
  const c = cat || f?.cat || guess(name), id = uid();
  put(C.items, id, {name, qty: qty || '', note: '', cat: c, done: false, by: user.uid, byName: user.name, at: Date.now()});
  put(C.freq, k, {name, cat: c, n: (f?.n || 0) + 1, last: Date.now()});
  return id;
}

export function summary() {
  const all = Object.values(items()), t = all.filter(v => !v.done).length, d = all.length - t;
  return all.length ? `<b>${t}</b> por comprar${d ? ` · <b>${d}</b> en el carro` : ''}` : 'Lista vacía';
}

// «Lo de siempre»: los fijados primero, luego los más comprados.
const orden = (a, b) => (b[1].pin ? 1 : 0) - (a[1].pin ? 1 : 0) || (b[1].n || 0) - (a[1].n || 0) || (b[1].last || 0) - (a[1].last || 0);
const PEN = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>';
const PIN = '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>';

function renderSg() {
  const q = norm($('nm').value), open = new Set(Object.values(items()).filter(v => !v.done).map(v => key(v.name)));
  let list = Object.entries(freq()).filter(([k]) => !open.has(k));
  if (q) list = list.filter(([, f]) => norm(f.name).includes(q));
  list.sort(orden);
  list = list.slice(0, q ? 8 : 14);
  const lb = q ? '<span class="lb">¿Quizá…?</span>' : `<button type="button" class="lb lbe" id="sgEd" aria-label="Editar lo de siempre">Lo de siempre ${PEN}</button>`;
  $('sg').innerHTML = list.length || (!q && Object.keys(freq()).length) ? lb + list.map(([k, f]) =>
    `<button type="button" class="chip${f.pin ? ' pin' : ''}" data-k="${esc(k)}"><i style="background:${(CAT[f.cat] || CAT.otros).c}"></i>${esc(f.name)}</button>`).join('') : '';
}

/* ---------- editar «Lo de siempre» ---------- */
let fq = '';
function freqSheet() {
  rawSheet(`<h2>Lo de siempre</h2>
    <p class="hint">Son los productos que salen como atajo al añadir. Los <b>fijados</b> (★) salen siempre los primeros.</p>
    <div class="row"><input id="fqQ" type="search" placeholder="Buscar…" aria-label="Buscar en lo de siempre" value="${esc(fq)}"><button type="button" class="btn" id="fqNew">Añadir</button></div>
    <ul class="fql" id="fqL"></ul>
    <div class="acts"><button type="button" class="cn" id="fqX">Cerrar</button></div>`);
  pintaFreq();
  $('fqX').onclick = () => { fq = ''; closeFreq(); };
  $('fqQ').addEventListener('input', () => { fq = $('fqQ').value; pintaFreq(); });
  $('fqNew').onclick = () => freqEdit(null);
  $('fqL').onclick = e => {
    const li = e.target.closest('[data-k]'); if (!li) return; const k = li.dataset.k, f = freq()[k]; if (!f) return;
    if (e.target.closest('.fqp')) { put(C.freq, k, {...f, pin: !f.pin}); freq()[k] = {...f, pin: !f.pin}; pintaFreq(); }
    else if (e.target.closest('.fqd')) { del(C.freq, k); delete freq()[k]; pintaFreq(); toast(f.name + ' quitado de lo de siempre', 'Deshacer', () => put(C.freq, k, f)); }
    else if (e.target.closest('.fqn')) freqEdit(k);
  };
}
// Se repinta también cuando cambia desde otro móvil o al deshacer.
function pintaFreq() {
  if (!$('fqL') || !$('ov').classList.contains('on')) return;
  const q = norm(fq), list = Object.entries(freq()).filter(([, f]) => !q || norm(f.name).includes(q)).sort(orden);
  $('fqL').innerHTML = list.length ? list.map(([k, f]) => `<li data-k="${esc(k)}">
      <button type="button" class="fqp${f.pin ? ' on' : ''}" aria-pressed="${!!f.pin}" aria-label="${f.pin ? 'Quitar fijado' : 'Fijar'} ${esc(f.name)}">${PIN}</button>
      <button type="button" class="fqn"><i style="background:${(CAT[f.cat] || CAT.otros).c}"></i><span><b>${esc(f.name)}</b><small>${esc((CAT[f.cat] || CAT.otros).n)}${f.n ? ` · ${f.n} ${f.n === 1 ? 'vez' : 'veces'}` : ''}</small></span></button>
      <button type="button" class="fqd" aria-label="Quitar ${esc(f.name)}">×</button></li>`).join('')
    : `<li class="hint">${q ? 'No hay nada con ese nombre.' : 'Todavía no hay nada: se llena solo al añadir cosas a la lista.'}</li>`;
}
const closeFreq = () => { $('ov').classList.remove('on'); renderSg(); };

function freqEdit(k) {
  const f = k ? freq()[k] : null;
  sheet({
    title: f ? 'Editar producto' : 'Añadir a lo de siempre',
    fields: [
      {id: 'name', label: 'Producto', value: f?.name || clean(fq), req: true},
      {id: 'cat', label: 'Pasillo', type: 'select', value: f?.cat || (fq ? guess(fq) : 'otros'), options: CATS.map(c => [c.k, c.n])}
    ],
    extra: `<label class="fqchk"><input type="checkbox" id="fqPin"${f?.pin ? ' checked' : ''}><span>Fijar: que salga siempre de los primeros</span></label>`,
    onSave: x => {
      const name = clean(x.name); if (!name) return freqSheet();
      const nk = key(name), pin = !!document.getElementById('fqPin')?.checked, otro = nk !== k ? freq()[nk] : null;
      const v = {...(otro || {}), ...(f || {}), name, cat: x.cat, pin, n: (f?.n || 0) + (otro?.n || 0), last: Math.max(f?.last || 0, otro?.last || 0) || Date.now()};
      if (k && nk !== k) del(C.freq, k);
      put(C.freq, nk, v);
      if (k && nk !== k) delete freq()[k];
      freq()[nk] = v;
      toast(otro && !f ? name + ' ya estaba: actualizado' : (otro ? 'Unido con ' + otro.name : name + ' guardado'));
      freqSheet();
    },
    onDelete: f ? () => { del(C.freq, k); delete freq()[k]; toast(f.name + ' quitado de lo de siempre', 'Deshacer', () => put(C.freq, k, f)); freqSheet(); } : null
  });
  $('sX').onclick = freqSheet;   // Cancelar vuelve a la lista
}

function row(id, v) {
  const meta = [v.note, v.byName && v.by !== user.uid ? 'añadió ' + v.byName : ''].filter(Boolean).join(' · ');
  return `<li class="it${v.done ? ' done' : ''}" data-id="${esc(id)}" style="--c:${CAT[catOf(v)].c}">
    <button class="ck" aria-label="${v.done ? 'Desmarcar' : 'Marcar'} ${esc(v.name)}"><span>${CHECK}</span></button>
    <div class="tx"><span class="nm">${esc(v.name)}</span>${meta ? `<span class="mt">${esc(meta)}</span>` : ''}</div>
    ${v.qty ? `<span class="q">${esc(v.qty)}</span>` : ''}
    <button class="ed" aria-label="Editar ${esc(v.name)}">${DOTS}</button></li>`;
}

/* ---------- pasillos plegables (se recuerda en este móvil) ---------- */
let folded = new Set();
try { folded = new Set(JSON.parse(localStorage.getItem('compra.plegados') || '[]')); } catch (e) {}
const saveFolded = () => { try { localStorage.setItem('compra.plegados', JSON.stringify([...folded])); } catch (e) {} };
const CHEV = '<svg class="chev2" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const preview = g => { const n = g.map(([, v]) => v.name); return n.slice(0, 4).join(', ') + (n.length > 4 ? '…' : ''); };
function group(k, title, dot, g, extra = '', cls = '') {
  const f = folded.has(k);
  return `<section class="grp${cls}${f ? ' fold' : ''}"><div class="gh">
    <button class="ght" data-fold="${esc(k)}" aria-expanded="${!f}">${CHEV}${dot ? `<i style="background:${dot}"></i>` : ''}<span class="gn">${title}</span><span class="gc">${g.length}</span>${f ? `<span class="gp">${esc(preview(g))}</span>` : ''}</button>${extra}</div>
    ${f ? '' : `<ul>${g.map(([id, v]) => row(id, v)).join('')}</ul>`}</section>`;
}

export function render(ready) {
  const all = Object.entries(items()).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  const todo = all.filter(([, v]) => !v.done), done = all.filter(([, v]) => v.done);
  let h = '';
  if (!all.length && ready) h = `<div class="empty"><b>No falta nada</b>Escribe arriba lo que haya que comprar o toca un producto habitual.</div>`;
  const groups = CATS.map(c => [c, todo.filter(([, v]) => catOf(v) === c.k)]).filter(([, g]) => g.length);
  const keys = [...groups.map(([c]) => c.k), ...(done.length ? ['carro'] : [])];
  if (keys.length > 1) {
    const allF = keys.every(k => folded.has(k));
    h += `<div class="foldbar"><button class="lnk" id="foldAll" data-all="${allF ? 'open' : 'close'}">${allF ? 'Desplegar todo' : 'Plegar todo'}</button></div>`;
  }
  for (const [c, g] of groups) h += group(c.k, esc(c.n), c.c, g);
  if (done.length) h += group('carro', 'En el carro', '', done, '<button class="clr" id="clr">Terminar compra</button>', ' cart');
  if (all.length) h += `<div class="foot"><button id="tgB" class="tgb"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M21.4 4.2 2.9 11.3c-1.3.5-1.2 1.3-.2 1.6l4.7 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.3-.5-1.9-1.5-1.5zM8.9 13.9l9.4-5.9c.5-.3.9-.1.5.2l-8 7.2-.3 3.4z"/></svg>Avisar: lista completa</button><button id="cp">Copiar lista</button></div><p class="tgset"><button class="lnk" id="tgCfg">Ajustes de Telegram</button></p>`;
  $('list').innerHTML = h;
  renderSg();
}

/* ---------- terminar la compra: todo lo del carro pasa a la despensa ---------- */
const r2 = n => Math.round(n * 100) / 100;
function finish() {
  const gone = Object.entries(items()).filter(([, v]) => v.done);
  const before = [], created = [];
  for (const [, v] of gone) {
    const k = key(v.name), {n, unit} = parseAmount(v.qty);
    const ex = Object.entries(data[C.stock]).find(([, x]) => key(x.name) === k);
    if (ex) {
      const [sid, s] = ex;
      const add = (s.unit || 'ud') === unit ? n : 1; // otra unidad: cuenta como un envase más
      before.push([sid, s]);
      put(C.stock, sid, {...s, qty: r2((s.qty || 0) + add), at: Date.now()});
    } else {
      const sid = uid(); created.push(sid);
      put(C.stock, sid, {name: v.name, qty: n, unit, min: unit === 'ud' ? 1 : 0, zone: CAT2ZONE[v.cat] || 'despensa', cad: '', note: '', at: Date.now()});
    }
  }
  gone.forEach(([id]) => del(C.items, id));
  const n = gone.length;
  toast(`${n} producto${n > 1 ? 's' : ''} comprado${n > 1 ? 's' : ''} · en la despensa${created.length ? ` (${created.length} nuevo${created.length > 1 ? 's' : ''})` : ''}`, 'Deshacer', () => {
    gone.forEach(([id, v]) => put(C.items, id, v));
    before.forEach(([id, v]) => put(C.stock, id, v));
    created.forEach(sid => del(C.stock, sid));
  });
}

async function copyList() {
  const todo = Object.values(items()).filter(v => !v.done);
  const t = CATS.map(c => { const g = todo.filter(v => catOf(v) === c.k);
    return g.length ? c.n + ':\n' + g.map(v => '- ' + v.name + (v.qty ? ' (' + v.qty + ')' : '') + (v.note ? ' – ' + v.note : '')).join('\n') : ''; }).filter(Boolean).join('\n\n');
  try { await navigator.clipboard.writeText('Lista de la compra\n\n' + (t || '(vacía)')); toast('Lista copiada'); } catch (e) { toast('No se pudo copiar'); }
}

function edit(id) {
  const v = items()[id]; if (!v) return;
  sheet({
    title: 'Editar producto',
    fields: [
      {id: 'name', label: 'Producto', value: v.name, req: true},
      {id: 'qty', label: 'Cantidad', value: v.qty, ph: 'p. ej. 2, 1 kg', half: true},
      {id: 'cat', label: 'Pasillo', type: 'select', value: catOf(v), options: CATS.map(c => [c.k, c.n]), half: true},
      {id: 'note', label: 'Nota', value: v.note, ph: 'Marca, tamaño, oferta…'}
    ],
    onSave: x => {
      const name = clean(x.name) || v.name;
      put(C.items, id, {...v, name, qty: x.qty.slice(0, 20), cat: x.cat, note: x.note.slice(0, 120)});
      const k = key(name), f = freq()[k];
      if (!f) put(C.freq, k, {name, cat: x.cat, n: 1, last: Date.now()});
      else if (f.cat !== x.cat) put(C.freq, k, {...f, cat: x.cat});
    },
    onDelete: () => { del(C.items, id); toast(v.name + ' eliminado', 'Deshacer', () => put(C.items, id, v)); }
  });
}

export function init(rerender) {
  $('add').addEventListener('submit', e => {
    e.preventDefault(); const n = $('nm').value, q = $('qt').value.trim().slice(0, 20);
    if (!n.trim()) return $('nm').focus();
    addItem(n, q); $('nm').value = ''; $('qt').value = ''; renderSg(); $('nm').focus();
  });
  $('nm').addEventListener('input', renderSg);
  $('sg').addEventListener('click', e => {
    if (e.target.closest('#sgEd')) return freqSheet();
    const b = e.target.closest('.chip'); if (!b) return; const f = freq()[b.dataset.k]; if (!f) return;
    addItem(f.name, $('qt').value.trim().slice(0, 20), f.cat); $('nm').value = ''; $('qt').value = ''; renderSg();
  });
  $('list').addEventListener('click', e => {
    if (e.target.closest('#clr')) return finish();
    const fb = e.target.closest('[data-fold]');
    if (fb) { const k = fb.dataset.fold; folded.has(k) ? folded.delete(k) : folded.add(k); saveFolded(); return render(true); }
    const fa = e.target.closest('#foldAll');
    if (fa) {
      const keys = [...$('list').querySelectorAll('[data-fold]')].map(b => b.dataset.fold);
      keys.forEach(k => fa.dataset.all === 'close' ? folded.add(k) : folded.delete(k)); saveFolded(); return render(true);
    }
    if (e.target.closest('#cp')) return copyList();
    if (e.target.closest('#tgB')) return telegram.sendSheet();
    if (e.target.closest('#tgCfg')) return telegram.settings();
    const li = e.target.closest('.it'); if (!li) return; const id = li.dataset.id, v = items()[id]; if (!v) return;
    if (e.target.closest('.ck')) put(C.items, id, {...v, done: !v.done});
    else if (e.target.closest('.ed,.tx')) edit(id);
  });
  on(C.items, rerender); on(C.freq, () => { renderSg(); pintaFreq(); });
}
