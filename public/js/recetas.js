// Parte 3: recetas (pegar texto, PDF o foto, o a mano; ficha con raciones y paso a la compra).
// Sin IA: el texto se separa con reglas sencillas y siempre se revisa antes de guardar.
import {C, data, user, on, put, del, getOne, $, esc, norm, clean, uid, toast, sheet, compress, fileToData, showPhoto} from './core.js';
import {addItem, openOnList} from './compra.js';
import {parseIng, fmtQty, qtyText, ingText, baseName, separar} from './lib/receta.js';

const CATS = ['Desayuno', 'Entrante', 'Primero', 'Segundo', 'Guarnición', 'Postre', 'Merienda', 'Cena', 'Bebida', 'Otro'];
const recs = () => data[C.rec];
let filter = '', curId = null, srv = 0, sel = null, done = new Set(), lock = null, analyzed = false;

const fmtMin = m => !m ? '' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');

/* ---------- lista ---------- */
export function summary() {
  const n = Object.keys(recs()).length;
  return n ? `<b>${n}</b> receta${n > 1 ? 's' : ''}` : 'Tu recetario';
}
export function render(ready) {
  const q = norm($('rQ').value), all = Object.entries(recs()).sort((a, b) => a[1].name.localeCompare(b[1].name, 'es'));
  const cnt = {}; all.forEach(([, r]) => cnt[r.cat] = (cnt[r.cat] || 0) + 1);
  if (filter && !cnt[filter]) filter = '';
  $('rCats').innerHTML = all.length ? [['', 'Todas', all.length], ...CATS.filter(c => cnt[c]).map(c => [c, c, cnt[c]])]
    .map(([k, l, n]) => `<button data-c="${esc(k)}" aria-pressed="${filter === k}">${esc(l)} <span>${n}</span></button>`).join('') : '';
  const list = all.filter(([, r]) => (!filter || r.cat === filter) &&
    (!q || norm([r.name, r.cat, (r.tags || []).join(' '), (r.ings || []).map(i => i.name).join(' ')].join(' ')).includes(q)));
  let h = '';
  if (!all.length && ready) h = `<div class="empty"><b>Sin recetas todavía</b>Pulsa «Nueva» y escribe o pega la receta. Puedes adjuntar el PDF o una foto. Luego, en la receta, «Analizar» te dice qué tienes en casa y qué hay que comprar.</div>`;
  else if (all.length && !list.length) h = `<div class="empty">Ninguna receta coincide.</div>`;
  if (list.length) h += `<ul class="rl">${list.map(([id, r]) => {
    const t = (r.prep || 0) + (r.cook || 0);
    const meta = [fmtMin(t), r.servings ? r.servings + ' raciones' : '', r.cat].filter(Boolean).join(' · ');
    return `<li class="it" data-id="${esc(id)}" style="--c:var(--acc)"><div class="tx"><span class="nm">${esc(r.name)}</span><span class="mt">${esc(meta)}</span>${(r.tags || []).length ? `<span class="tags">${r.tags.slice(0, 4).map(t => `<i>${esc(t)}</i>`).join('')}</span>` : ''}</div><span class="chev" aria-hidden="true">›</span></li>`;
  }).join('')}</ul>`;
  $('rList').innerHTML = h;
  if (curId) { if (recs()[curId]) renderDetail(); else closeDetail(); }
}

/* ---------- PDF: sacar el texto en el navegador (pdf.js) ---------- */
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.4.299/build/';
let pdfLib = null;
async function pdfText(file) {
  if (!pdfLib) {
    pdfLib = await import(PDFJS + 'pdf.min.mjs');
    const w = URL.createObjectURL(new Blob([`import "${PDFJS}pdf.worker.min.mjs";`], {type: 'text/javascript'}));
    pdfLib.GlobalWorkerOptions.workerPort = new Worker(w, {type: 'module'});
  }
  const doc = await pdfLib.getDocument({data: new Uint8Array(await file.arrayBuffer())}).promise;
  let out = '';
  for (let p = 1; p <= Math.min(doc.numPages, 12); p++) {
    const c = await (await doc.getPage(p)).getTextContent();
    let lastY = null;
    for (const it of c.items) {
      const y = it.transform ? Math.round(it.transform[5]) : lastY;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 3 && !out.endsWith('\n')) out += '\n';
      out += it.str; if (it.hasEOL) out += '\n';
      lastY = y;
    }
    out += '\n\n';
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/* ---------- originales (PDF o foto) ---------- */
const MAX_FILE = 900000; // tamaño máximo del original guardado (en la base de datos)
async function fileRecord(file) {
  if (file.type === 'application/pdf') return file.size * 1.37 < MAX_FILE ? {type: 'application/pdf', name: file.name.slice(0, 120), data: await fileToData(file)} : null;
  if (file.type.startsWith('image/')) return {type: 'image/jpeg', name: file.name.slice(0, 120), data: await compress(file, 1600)};
  return null;
}

function viewFile(fobj) {
  if (!fobj || !/^data:(application\/pdf|image\/(jpeg|png|webp));base64,/.test(fobj.data || '')) return toast('No se pudo abrir el original');
  if (fobj.type.startsWith('image/')) return showPhoto(fobj.data);
  const bin = atob(fobj.data.split(',')[1]), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([u8], {type: 'application/pdf'}));
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
  if (/iPhone|iPad/.test(navigator.userAgent)) a.download = fobj.name || 'receta.pdf';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function openOriginal(id) {
  try { viewFile(await getOne(C.recFile, id)); } catch (e) { toast('No se pudo abrir el original'); }
}

/* ---------- editor (nueva receta directa, con ayuda opcional) ---------- */
function fillForm(r) {
  const set = (id, v) => { const el = $('f_' + id); if (el && v !== undefined && v !== null && v !== '' && v !== 0) el.value = v; };
  set('name', r.name); set('servings', r.servings); set('prep', r.prep); set('cook', r.cook);
  if (r.cat && r.cat !== 'Otro') set('cat', r.cat);
  if ((r.ings || []).length) $('f_ings').value = r.ings.map(i => ingText(i)).join('\n');
  if ((r.steps || []).length) $('f_steps').value = r.steps.join('\n');
  if (r.notes) $('f_notes').value = r.notes;
}
function edit(id, preset) {
  const r = preset || recs()[id]; if (!r) return;
  sheet({
    title: id ? 'Editar receta' : 'Nueva receta',
    top: `<details class="paste"><summary>¿La tienes escrita? Pégala aquí y se reparte en los campos</summary>
      <textarea id="rT" rows="6" placeholder="Pega la receta entera: título, ingredientes y pasos"></textarea>
      <button type="button" class="btn wide" id="rSplit">Repartir en los campos</button></details>`,
    fields: [
      {id: 'name', label: 'Nombre', value: r.name, req: true},
      {id: 'cat', label: 'Tipo', type: 'select', value: r.cat || 'Otro', options: CATS.map(c => [c, c]), half: true},
      {id: 'servings', label: 'Raciones', type: 'number', value: r.servings || '', half: true},
      {id: 'prep', label: 'Preparación (min)', type: 'number', value: r.prep || '', half: true},
      {id: 'cook', label: 'Cocción (min)', type: 'number', value: r.cook || '', half: true},
      {id: 'ings', label: 'Ingredientes', type: 'textarea', rows: Math.min(14, Math.max(5, (r.ings || []).length + 1)), value: (r.ings || []).map(i => ingText(i)).join('\n'),
        ph: '200 g de harina\n2 huevos\nSal al gusto', hint: 'Uno por línea: cantidad, unidad y nombre'},
      {id: 'steps', label: 'Elaboración', type: 'textarea', rows: Math.min(14, Math.max(5, (r.steps || []).length * 2)), value: (r.steps || []).join('\n'), hint: 'Un paso por línea'},
      {id: 'notes', label: 'Notas y consejos', type: 'textarea', value: r.notes || ''},
      {id: 'tags', label: 'Etiquetas', value: (r.tags || []).join(', '), half: true, ph: 'horno, rápida'},
      {id: 'source', label: 'Origen', value: r.source || '', half: true, ph: 'Libro, web…'},
      {id: 'file', label: r.file ? 'Cambiar el original (PDF o foto)' : 'Adjuntar el original: PDF o foto (opcional)', type: 'image', accept: 'application/pdf,image/*',
        hint: 'Si es un PDF con texto y los campos están vacíos, se rellenan solos'}
    ],
    extra: id && r.file ? `<button type="button" class="lnk" id="rOrig">Ver el original guardado</button>` : '',
    onSave: async x => {
      const rid = id || uid();
      let file = r.file || null;
      if (x.file) {
        try {
          const rec = await fileRecord(x.file);
          if (rec) { put(C.recFile, rid, rec).catch(() => toast('No se pudo guardar el original')); file = {type: rec.type, name: rec.name}; }
          else toast('El PDF es grande para guardar el original (máx. 650 KB); se guarda solo la receta');
        } catch (e) { toast('No se pudo guardar el original'); }
      }
      put(C.rec, rid, {
        name: clean(x.name, 100) || r.name || 'Receta', cat: x.cat, servings: Math.max(0, Math.round(x.servings || 0)),
        prep: Math.max(0, Math.round(x.prep || 0)), cook: Math.max(0, Math.round(x.cook || 0)),
        ings: x.ings.split('\n').map(parseIng).filter(Boolean).slice(0, 80),
        steps: x.steps.split('\n').map(s => s.replace(/^\d+\s*[.)-]\s*/, '').trim()).filter(Boolean).slice(0, 60).map(s => s.slice(0, 1200)),
        notes: x.notes.slice(0, 3000), tags: x.tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean).slice(0, 6),
        source: x.source.slice(0, 160), file, by: r.by || user.uid, byName: r.byName || user.name, at: r.at || Date.now(), upd: Date.now()
      });
      if (!id) { toast('Receta guardada'); openDetail(rid, true); }
    },
    onDelete: id ? () => { closeDetail(); history.replaceState(null, '', '#recetas'); del(C.rec, id); if (r.file) del(C.recFile, id); toast(r.name + ' eliminada'); } : null
  });
  const o = $('rOrig'); if (o) o.onclick = () => openOriginal(id);
  $('rSplit').onclick = () => {
    const t = $('rT').value.trim(); if (t.length < 10) return toast('Pega primero el texto de la receta');
    fillForm(separar(t)); $('rT').closest('details').open = false; toast('Repartido: revisa los campos');
  };
  // Al elegir un PDF con texto, rellena lo que esté vacío.
  $('f_file').onchange = async () => {
    const file = $('f_file').files[0]; if (!file || file.type !== 'application/pdf') return;
    if ($('f_ings').value.trim() || $('f_steps').value.trim()) return;
    try {
      const text = await pdfText(file);
      if (text.replace(/\s/g, '').length > 30) { fillForm(separar(text)); toast('Datos sacados del PDF: revísalos'); }
      else { if (!$('f_name').value) $('f_name').value = clean(file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '), 100); toast('Este PDF no tiene texto que se pueda copiar (parece escaneado): rellena los datos a mano'); }
    } catch (e) { toast('No se pudo leer el texto del PDF; se guardará como original'); }
  };
}

/* ---------- analizar: ¿qué hay en casa y qué hay que comprar? ---------- */
const UB = {g: ['g', 1], gr: ['g', 1], grs: ['g', 1], gramo: ['g', 1], gramos: ['g', 1], kg: ['g', 1000], mg: ['g', .001],
  ml: ['ml', 1], cl: ['ml', 10], dl: ['ml', 100], l: ['ml', 1000], litro: ['ml', 1000], litros: ['ml', 1000],
  '': ['ud', 1], ud: ['ud', 1], uds: ['ud', 1], unidad: ['ud', 1], unidades: ['ud', 1], pieza: ['ud', 1], piezas: ['ud', 1]};
const toBase = (q, u) => { const b = UB[String(u || '').toLowerCase()]; return b ? [q * b[1], b[0]] : null; };
function findStock(name) {
  // Gana lo que aparece antes en la línea ("2 huevos y pan rallado" -> huevos) y, a igualdad, el nombre más largo.
  const bn = norm(baseName(name)), n = ' ' + bn + ' '; let best = null, bp = 1e9, bl = 0;
  for (const s of Object.values(data[C.stock])) {
    const k = norm(s.name); if (!k) continue;
    const sing = k.replace(/(es|s)$/, '');
    let p = n.indexOf(' ' + k + ' ');
    if (p < 0 && sing.length > 2) p = n.indexOf(' ' + sing + ' ');
    if (p < 0 && bn.length > 2 && (k === bn || k.startsWith(bn + ' '))) p = 0;
    if (p >= 0 && (p < bp || (p === bp && k.length > bl))) { best = s; bp = p; bl = k.length; }
  }
  return best;
}
function analyze(i, f) {
  const name = baseName(i.name); if (!name) return {st: 'skip'};
  const need = i.qty * f, s = findStock(i.name), onList = openOnList(name), u = i.unit === 'ud' ? '' : i.unit;
  const have = s ? `${fmtQty(s.qty) || 0} ${s.unit || 'ud'}` : '';
  if (!s || !(s.qty > 0)) return onList ? {st: 'list', txt: 'Ya está en la lista'} : {st: 'miss', txt: s ? 'Se ha acabado' : 'No hay en casa', buy: need ? qtyText(i, f) : ''};
  if (!need) return {st: 'ok', txt: 'En casa · ' + have};
  const a = toBase(need, i.unit), b = toBase(s.qty, s.unit === 'ud' ? '' : s.unit);
  if (a && b && a[1] === b[1]) {
    if (b[0] + 1e-9 >= a[0]) return {st: 'ok', txt: 'En casa · ' + have};
    const falta = (a[0] - b[0]) / ((UB[String(i.unit || '').toLowerCase()] || [0, 1])[1]);
    return onList ? {st: 'list', txt: `Tienes ${have} · ya está en la lista`} : {st: 'part', txt: `Tienes ${have}, faltan ${[fmtQty(falta), u].filter(Boolean).join(' ')}`, buy: [fmtQty(falta), u].filter(Boolean).join(' ')};
  }
  return {st: 'ok', txt: `En casa · ${have} (comprueba si llega)`};
}

/* ---------- ficha ---------- */
let pushed = false;
export function openDetail(id, push) {
  if (!recs()[id]) return;
  if (curId !== id) { curId = id; srv = recs()[id].servings || 0; done = new Set(); sel = null; analyzed = false; }
  if (push && location.hash !== '#receta-' + id) { location.hash = 'receta-' + id; pushed = true; }
  $('rp').hidden = false; document.body.style.overflow = 'hidden';
  renderDetail();
  try { navigator.wakeLock?.request('screen').then(l => lock = l).catch(() => {}); } catch (e) {}
}
export function closeDetail() {
  if (!curId) return; curId = null; $('rp').hidden = true; document.body.style.overflow = '';
  try { lock && lock.release(); } catch (e) {} lock = null;
}
function renderDetail() {
  const r = recs()[curId]; if (!r) return;
  const f = r.servings && srv ? srv / r.servings : 1, ings = r.ings || [];
  const res = analyzed ? ings.map(i => analyze(i, f)) : [];
  if (analyzed && !sel) sel = new Set(res.map((x, n) => n).filter(n => (res[n].st === 'miss' || res[n].st === 'part') && ings[n].qty > 0));
  const tot = (r.prep || 0) + (r.cook || 0);
  const qhtml = i => qtyText(i, f) ? `<b>${esc(qtyText(i, f))}</b>${i.unit && i.unit !== 'ud' ? ' de' : ''} ` : '';
  let ingHtml = '<p class="mt">Sin ingredientes.</p>';
  if (ings.length && !analyzed) {
    ingHtml = `<ul class="ing plain">${ings.map(i => `<li><span>${qhtml(i)}${esc(i.name)}</span></li>`).join('')}</ul>
      <button class="btn wide" id="rAn">Analizar: ¿qué tengo en casa?</button>`;
  } else if (ings.length) {
    const c = k => res.filter(x => x.st === k).length, ok = c('ok'), miss = c('miss') + c('part'), lst = c('list'), tot2 = res.filter(x => x.st !== 'skip').length;
    const emptyStock = !Object.keys(data[C.stock]).length;
    ingHtml = `<div class="an ${miss ? 'warn' : 'ok'}">
        <b>${miss ? `Falta${miss > 1 ? 'n' : ''} ${miss} de ${tot2} ingrediente${tot2 > 1 ? 's' : ''}` : 'Tienes todo lo necesario'}</b>
        <span>${ok} en casa${lst ? ` · ${lst} ya en la lista de la compra` : ''}${r.servings ? ` · para ${srv} raciones` : ''}</span>
        ${emptyStock ? '<small>La despensa está vacía. Apunta lo que tenéis en Casa › Despensa para que el análisis acierte.</small>' : ''}
      </div>
      <ul class="ing">${ings.map((i, n) => { const a = res[n]; const can = a.st === 'miss' || a.st === 'part';
        return `<li class="a-${a.st}"><label><input type="checkbox" data-n="${n}"${can ? '' : ' disabled'}${can && sel.has(n) ? ' checked' : ''}><span>${qhtml(i)}${esc(i.name)}${a.txt ? `<small class="st">${esc(a.txt)}</small>` : ''}</span></label></li>`; }).join('')}</ul>
      ${miss ? `<button class="btn wide" id="rBuy"${sel.size ? '' : ' disabled'}>Añadir ${sel.size} a la compra</button>` : ''}
      <button class="lnk" id="rAnX">Ocultar análisis</button>`;
  }
  $('rpB').innerHTML = `
    <h2>${esc(r.name)}</h2>
    <p class="mt">${esc([r.cat, ...(r.tags || [])].filter(Boolean).join(' · '))}${r.source ? ' · ' + esc(r.source) : ''}</p>
    <div class="rmeta">
      ${r.prep ? `<div><b>${esc(fmtMin(r.prep))}</b><small>Preparación</small></div>` : ''}
      ${r.cook ? `<div><b>${esc(fmtMin(r.cook))}</b><small>Cocción</small></div>` : ''}
      ${tot && r.prep && r.cook ? `<div><b>${esc(fmtMin(tot))}</b><small>Total</small></div>` : ''}
      ${r.servings ? `<div class="srv"><button id="sM" aria-label="Menos raciones">−</button><span><b>${srv}</b><small>raciones</small></span><button id="sP" aria-label="Más raciones">+</button></div>` : ''}
    </div>
    <section><h3>Ingredientes</h3>${ingHtml}</section>
    <section><h3>Elaboración</h3>
      ${(r.steps || []).length ? `<ol class="steps">${r.steps.map((s, n) => `<li data-s="${n}" class="${done.has(n) ? 'ok' : ''}">${esc(s)}</li>`).join('')}</ol><p class="mt">Toca un paso para marcarlo como hecho. La pantalla no se apagará mientras tengas la receta abierta.</p>` : '<p class="mt">Sin pasos.</p>'}
    </section>
    ${r.notes ? `<section><h3>Notas</h3><p class="notes">${esc(r.notes)}</p></section>` : ''}
    ${r.file ? `<button class="btn wide ghost" id="rFile">Ver el original (${r.file.type === 'application/pdf' ? 'PDF' : 'foto'})</button>` : ''}
    <p class="mt by">${r.byName ? 'Añadida por ' + esc(r.byName) : ''}</p>`;
}
function detailClick(e) {
  const r = recs()[curId]; if (!r) return;
  if (e.target.closest('#sM')) { srv = Math.max(1, srv - 1); sel = null; return renderDetail(); }
  if (e.target.closest('#sP')) { srv = Math.min(99, srv + 1); sel = null; return renderDetail(); }
  if (e.target.closest('#rAn')) { analyzed = true; sel = null; return renderDetail(); }
  if (e.target.closest('#rAnX')) { analyzed = false; return renderDetail(); }
  const cb = e.target.closest('input[data-n]');
  if (cb) { const n = +cb.dataset.n; cb.checked ? sel.add(n) : sel.delete(n); const b = $('rBuy'); if (b) { b.textContent = `Añadir ${sel.size} a la compra`; b.disabled = !sel.size; } return; }
  const st = e.target.closest('[data-s]');
  if (st) { const n = +st.dataset.s; done.has(n) ? done.delete(n) : done.add(n); st.classList.toggle('ok'); return; }
  if (e.target.closest('#rFile')) return openOriginal(curId);
  if (e.target.closest('#rBuy')) {
    const f = r.servings && srv ? srv / r.servings : 1;
    const ids = [...sel].map(n => [r.ings[n], analyze(r.ings[n], f)]).filter(([i]) => i)
      .map(([i, a]) => addItem(baseName(i.name), a.buy || '', null, true)).filter(Boolean);
    sel = null;
    toast(ids.length ? `${ids.length} ingrediente${ids.length > 1 ? 's' : ''} añadido${ids.length > 1 ? 's' : ''} a la compra` : 'Ya estaba todo en la lista',
      ids.length ? 'Deshacer' : '', () => ids.forEach(i => del(C.items, i)));
  }
}

export function init(rr) {
  $('rNew').onclick = () => edit(null, {name: '', cat: 'Otro', ings: [], steps: []});
  $('rQ').addEventListener('input', () => render(true));
  $('rCats').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { filter = b.dataset.c; render(true); } });
  $('rList').addEventListener('click', e => { const li = e.target.closest('.it'); if (li) openDetail(li.dataset.id, true); });
  $('rpB').addEventListener('click', detailClick);
  $('rBack').onclick = () => { if (pushed) { pushed = false; history.back(); } else { closeDetail(); location.hash = 'recetas'; } };
  $('rEd').onclick = () => curId && edit(curId);
  on(C.rec, rr); on(C.stock, () => curId && renderDetail()); on(C.items, () => curId && analyzed && renderDetail());
}
