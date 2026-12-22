// Parte 4: gastos. Foto del ticket -> lector de texto (OCR) en el navegador -> revisión -> resumen mensual.
import {C, DEMO, data, user, on, put, del, getOne, $, esc, norm, uid, toast, closeSheet, rawSheet, compress, showPhoto,
  CATS, CAT, guess, today, validDay, fmtDay} from './core.js';
import {parseTicket} from './lib/ticket.js';

const gastos = () => data[C.gastos];
const eur = n => (Math.round((n || 0) * 100) / 100).toLocaleString('es-ES', {style: 'currency', currency: 'EUR'});
const num = s => { const v = parseFloat(String(s ?? '').replace(/\s/g, '').replace('€', '').replace(',', '.')); return isFinite(v) ? Math.round(v * 100) / 100 : 0; };
const fmtIn = n => (n || n === 0) ? (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') : '';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const ym = d => String(d || '').slice(0, 7);
const monthName = k => { const [y, m] = k.split('-').map(Number); return MESES[m - 1] + ' ' + y; };
const shiftMonth = (k, n) => { const [y, m] = k.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
let month = today().slice(0, 7);

/* =================== LECTOR DE TEXTO (OCR) =================== */
const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.esm.min.js';
let worker = null, onProg = null;
async function getWorker() {
  if (worker) return worker;
  const T = (await import(TESS)).default;
  worker = await T.createWorker('spa', 1, {logger: m => onProg && onProg(m)});
  await worker.setParameters({tessedit_pageseg_mode: '6', preserve_interword_spaces: '1'});
  return worker;
}
// Escala de grises, tamaño adecuado y contraste estirado: ayuda mucho al lector con fotos de móvil.
async function prepare(file) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(2.5, Math.max(1, 1600 / bmp.width), 2600 / Math.max(bmp.width, bmp.height) * 1.6);
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(bmp, 0, 0, c.width, c.height);
  const img = x.getImageData(0, 0, c.width, c.height), p = img.data, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0; p[i] = g; hist[g]++; }
  const tot = p.length / 4; let lo = 0, hi = 255, acc = 0;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > tot * .02) { lo = v; break; } }
  acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > tot * .02) { hi = v; break; } }
  const k = 255 / Math.max(1, hi - lo);
  for (let i = 0; i < p.length; i += 4) { const g = Math.max(0, Math.min(255, (p[i] - lo) * k)); p[i] = p[i + 1] = p[i + 2] = g; }
  x.putImageData(img, 0, 0);
  return c;
}

/* =================== ESCANEAR =================== */
function scanSheet() {
  rawSheet(`<h2>Nuevo ticket</h2>
    <div class="scan">
      <label class="btn wide"><input type="file" accept="image/*" capture="environment" id="gCam" hidden>Hacer foto del ticket</label>
      <label class="btn wide ghost"><input type="file" accept="image/*" id="gGal" hidden>Elegir foto de la galería</label>
      ${DEMO ? '<button type="button" class="btn wide ghost2" id="gDemo">Probar con un ticket de ejemplo</button>' : ''}
      <button type="button" class="lnk" id="gMan">O apuntarlo a mano, sin foto</button>
    </div>
    <div class="prog" id="gProg" hidden><b id="gPT">Preparando…</b><div class="bar"><i id="gPB"></i></div><small id="gPS">La primera vez tarda un poco más: descarga el lector (unos 5 MB).</small></div>
    <p class="hint">Consejo: ticket estirado, bien iluminado y que ocupe toda la foto. Todo se lee en tu móvil; la foto no sale de tu base de datos.</p>
    <div class="acts"><button type="button" class="cn" id="gX">Cancelar</button></div>`);
  $('gX').onclick = () => { onProg = null; closeSheet(); };
  $('gMan').onclick = () => { closeSheet(); review(null, {store: '', date: today(), total: 0, items: [{name: '', qty: '', price: 0, cat: 'otros'}]}); };
  const go = async file => {
    if (!file) return;
    $('gProg').hidden = false; document.querySelector('.scan').hidden = true;
    const set = (t, p) => { $('gPT').textContent = t; $('gPB').style.width = Math.round(p * 100) + '%'; };
    onProg = m => {
      if (m.status === 'recognizing text') set('Leyendo el ticket… ' + Math.round(m.progress * 100) + '%', .3 + m.progress * .7);
      else if (/load|initializ/i.test(m.status)) set('Preparando el lector…', Math.min(.3, (m.progress || 0) * .3));
    };
    try {
      set('Preparando la foto…', .05);
      const [canvas, photo] = await Promise.all([prepare(file), compress(file, 1400)]);
      const w = await getWorker();
      const {data: r} = await w.recognize(canvas);
      onProg = null;
      const t = parseTicket(r.text);
      if (!t.date) t.date = today();
      closeSheet();
      if (!t.items.length) toast('No se han reconocido productos: añádelos a mano mirando la foto');
      review(null, {...t, raw: r.text}, photo);
    } catch (e) {
      onProg = null; console.error(e);
      $('gPT').textContent = 'No se pudo leer el ticket'; $('gPS').textContent = 'Revisa la conexión (la primera vez hay que descargar el lector) o apúntalo a mano.';
      document.querySelector('.scan').hidden = false;
    }
  };
  $('gCam').onchange = () => go($('gCam').files[0]);
  if ($('gDemo')) $('gDemo').onclick = async () => {
    try { const b = await (await fetch(new URL('../demo/ticket-ejemplo.jpg', import.meta.url))).blob(); go(new File([b], 'ticket-ejemplo.jpg', {type: 'image/jpeg'})); }
    catch (e) { toast('No se pudo cargar el ticket de ejemplo'); }
  };
  $('gGal').onchange = () => go($('gGal').files[0]);
}

/* =================== REVISAR / EDITAR =================== */
const catOpts = v => CATS.map(c => `<option value="${c.k}"${c.k === v ? ' selected' : ''}>${esc(c.n)}</option>`).join('');
const rowHtml = it => `<div class="tkr">
  <input class="n" value="${esc(it.name)}" placeholder="Producto" aria-label="Producto">
  <input class="p" value="${esc(fmtIn(it.price))}" inputmode="decimal" placeholder="0,00" aria-label="Precio">
  <button type="button" class="x" aria-label="Quitar línea">×</button>
  <select class="c" aria-label="Categoría">${catOpts(CAT[it.cat] ? it.cat : 'otros')}</select>
  <input class="q" value="${esc(it.qty || '')}" placeholder="Cant." aria-label="Cantidad"></div>`;

function review(id, t, photo) {
  const isNew = !id;
  rawSheet(`<h2>${isNew ? 'Revisa el ticket' : 'Editar ticket'}</h2>
    <div class="fg">
      <label class="half"><span>Tienda</span><input id="gS" value="${esc(t.store || '')}" placeholder="Nombre de la tienda"></label>
      <label class="half"><span>Fecha</span><input id="gD" type="date" value="${esc(validDay(t.date) ? t.date : today())}"></label>
      <label class="half"><span>Total del ticket (€)</span><input id="gT" inputmode="decimal" value="${esc(fmtIn(t.total))}" placeholder="0,00"></label>
      <div class="half gph">${photo || (t.foto && id) ? '<button type="button" class="btn ghost wide" id="gPh">Ver foto</button>' : ''}</div>
    </div>
    <div class="tkh"><b>Productos</b><span>Toca para corregir</span></div>
    <div id="gI">${(t.items || []).map(rowHtml).join('')}</div>
    <button type="button" class="lnk" id="gAdd">+ Añadir línea</button>
    <div class="tks" id="gSum"></div>
    ${t.raw ? `<details class="paste"><summary>Ver el texto que ha leído el lector</summary><pre class="raw">${esc(t.raw)}</pre></details>` : ''}
    <div class="acts">${id ? '<button type="button" class="dl" id="gDel">Eliminar</button>' : ''}<button type="button" class="cn" id="gX">Cancelar</button><button type="button" class="sv" id="gOk">Guardar</button></div>`);
  const rows = () => [...document.querySelectorAll('#gI .tkr')].map(r => ({name: r.querySelector('.n').value.trim(), price: num(r.querySelector('.p').value),
    cat: r.querySelector('.c').value, qty: r.querySelector('.q').value.trim().slice(0, 20)}));
  const upd = () => {
    const its = rows().filter(i => i.name || i.price), sum = Math.round(its.reduce((a, i) => a + i.price, 0) * 100) / 100, tot = num($('gT').value);
    const diff = Math.round((tot - sum) * 100) / 100;
    $('gSum').className = 'tks ' + (!tot ? '' : Math.abs(diff) < .02 ? 'ok' : 'warn');
    $('gSum').innerHTML = `Suma de productos: <b>${esc(eur(sum))}</b>` + (!tot ? ' · escribe el total del ticket para comprobarlo'
      : Math.abs(diff) < .02 ? ' · coincide con el total ✓' : ` · ${diff > 0 ? 'faltan' : 'sobran'} <b>${esc(eur(Math.abs(diff)))}</b> respecto al total: revisa las líneas`);
  };
  upd();
  $('gI').addEventListener('input', upd);
  $('gT').addEventListener('input', upd);
  $('gI').addEventListener('change', e => {
    const n = e.target.closest('.n'); if (!n) return;
    const sel = n.parentElement.querySelector('.c'); if (sel.value === 'otros') sel.value = guess(n.value);
  });
  $('gI').addEventListener('click', e => { const x = e.target.closest('.x'); if (x) { x.parentElement.remove(); upd(); } });
  $('gAdd').onclick = () => { $('gI').insertAdjacentHTML('beforeend', rowHtml({name: '', price: 0, cat: 'otros'})); $('gI').lastElementChild.querySelector('.n').focus(); upd(); };
  $('gX').onclick = closeSheet;
  if ($('gPh')) $('gPh').onclick = async () => photo ? showPhoto(photo) : showPhoto((await getOne(C.gastoFoto, id).catch(() => null))?.img);
  if ($('gDel')) $('gDel').onclick = () => { closeSheet(); remove(id); };
  $('gOk').onclick = () => {
    const items = rows().filter(i => i.name || i.price).map(i => ({...i, name: i.name || 'Sin nombre'})).slice(0, 150);
    const sum = Math.round(items.reduce((a, i) => a + i.price, 0) * 100) / 100;
    const total = num($('gT').value) || sum;
    if (!total && !items.length) return toast('Añade al menos el total o un producto');
    const date = validDay($('gD').value) ? $('gD').value : today();
    const gid = id || uid(), prev = id ? gastos()[id] : null;
    const rec = {store: $('gS').value.trim().slice(0, 40) || 'Sin tienda', date, total, items, foto: !!(photo || prev?.foto),
      by: prev?.by || user.uid, byName: prev?.byName || user.name, at: prev?.at || Date.now(), upd: Date.now()};
    if (photo) put(C.gastoFoto, gid, {img: photo}).catch(() => toast('No se pudo guardar la foto'));
    put(C.gastos, gid, rec);
    closeSheet(); month = ym(date); render(true);
    toast(`Ticket guardado: ${eur(total)}${isNew && date.slice(0, 7) !== today().slice(0, 7) ? ' (en ' + monthName(ym(date)) + ')' : ''}`);
  };
}

function remove(id) {
  const g = gastos()[id]; if (!g) return;
  del(C.gastos, id);
  toast('Ticket eliminado', 'Deshacer', () => put(C.gastos, id, g));
  if (g.foto) setTimeout(() => { if (!gastos()[id]) del(C.gastoFoto, id); }, 6000);
}

/* =================== DETALLE =================== */
function detail(id) {
  const g = gastos()[id]; if (!g) return;
  const byCat = {}; (g.items || []).forEach(i => byCat[i.cat] = (byCat[i.cat] || 0) + i.price);
  rawSheet(`<h2>${esc(g.store)} · ${esc(eur(g.total))}</h2>
    <p class="mt">${esc(fmtDay(g.date))} · ${(g.items || []).length} producto${(g.items || []).length === 1 ? '' : 's'}${g.byName ? ' · subido por ' + esc(g.byName) : ''}</p>
    <ul class="tkl">${(g.items || []).map(i => `<li><i style="background:${(CAT[i.cat] || CAT.otros).c}"></i><span>${esc(i.name)}${i.qty ? ` <small>${esc(i.qty)}</small>` : ''}</span><b>${esc(eur(i.price))}</b></li>`).join('') || '<li><span class="mt">Sin desglose de productos</span></li>'}</ul>
    <div class="acts">${g.foto ? '<button type="button" class="cn" id="gPh">Ver foto</button>' : ''}<button type="button" class="cn" id="gX">Cerrar</button><button type="button" class="sv" id="gEd">Editar</button></div>`);
  $('gX').onclick = closeSheet;
  $('gEd').onclick = () => review(id, g);
  if ($('gPh')) $('gPh').onclick = async () => showPhoto((await getOne(C.gastoFoto, id).catch(() => null))?.img);
}

/* =================== RESUMEN =================== */
export function summary() {
  const t = Object.values(gastos()).filter(g => ym(g.date) === month);
  const s = t.reduce((a, g) => a + (g.total || 0), 0);
  return `${monthName(month).replace(/^./, c => c.toUpperCase())}: <b>${esc(eur(s))}</b> · ${t.length} ticket${t.length === 1 ? '' : 's'}`;
}

export function render(ready) {
  const all = Object.entries(gastos());
  const inM = all.filter(([, g]) => ym(g.date) === month).sort((a, b) => b[1].date.localeCompare(a[1].date) || (b[1].at || 0) - (a[1].at || 0));
  const prevM = all.filter(([, g]) => ym(g.date) === shiftMonth(month, -1));
  const tot = inM.reduce((a, [, g]) => a + (g.total || 0), 0), ptot = prevM.reduce((a, [, g]) => a + (g.total || 0), 0);
  $('gM').textContent = monthName(month);
  $('gNext').disabled = month >= today().slice(0, 7);
  let h = '';
  if (!all.length && ready) {
    h = `<div class="empty"><b>Sin tickets todavía</b>Pulsa «Escanear ticket» y haz una foto: se leerán la tienda, la fecha, el total y cada producto. Antes de guardar podrás corregirlo.</div>`;
  } else {
    const pct = ptot ? Math.round((tot - ptot) / ptot * 100) : null;
    h += `<div class="gtot"><span>Gastado en ${esc(monthName(month))}</span><b>${esc(eur(tot))}</b>
      <small>${inM.length} ticket${inM.length === 1 ? '' : 's'}${pct !== null ? ` · ${pct > 0 ? '+' : ''}${pct}% que en ${esc(MESES[+shiftMonth(month, -1).slice(5) - 1])} (${esc(eur(ptot))})` : ''}</small></div>`;
    if (inM.length) {
      const byCat = {}; let sinDes = 0, disc = 0; // los descuentos (líneas negativas) se muestran aparte
      for (const [, g] of inM) {
        const its = g.items || [], s = its.reduce((a, i) => a + i.price, 0);
        its.forEach(i => { if (i.price < 0) disc += i.price; else byCat[i.cat || 'otros'] = (byCat[i.cat || 'otros'] || 0) + i.price; });
        if ((g.total || 0) - s > .05) sinDes += g.total - s;
      }
      const rows = Object.entries(byCat).filter(([, v]) => Math.abs(v) > .004).map(([k, v]) => [(CAT[k] || CAT.otros).n, v, (CAT[k] || CAT.otros).c]);
      if (sinDes > .05) rows.push(['Sin desglose', sinDes, '#b8bfb9']);
      rows.sort((a, b) => b[1] - a[1]);
      const max = Math.max(...rows.map(r => r[1]), 1);
      h += `<section class="grp"><div class="gh">Por categoría</div><div class="bars">${rows.map(([n, v, c]) =>
        `<div class="br"><span class="bl">${esc(n)}</span><span class="bt"><i style="width:${Math.max(1, v / max * 100)}%;background:${c}"></i></span><b>${esc(eur(v))}</b></div>`).join('')}${disc < -.004 ? `<p class="mt disc">Descuentos del mes: <b>${esc(eur(disc))}</b> (ya restados del total)</p>` : ''}</div></section>`;
      const bySt = {}; inM.forEach(([, g]) => bySt[g.store] = (bySt[g.store] || 0) + g.total);
      const st = Object.entries(bySt).sort((a, b) => b[1] - a[1]);
      if (st.length > 1) h += `<section class="grp"><div class="gh">Por tienda</div><ul>${st.map(([n, v]) => `<li class="it srow"><div class="tx"><span class="nm">${esc(n)}</span><span class="mt">${Math.round(v / tot * 100)}% del mes</span></div><b class="amt">${esc(eur(v))}</b></li>`).join('')}</ul></section>`;
      h += `<section class="grp"><div class="gh">Tickets<span>${inM.length}</span></div><ul>${inM.map(([id, g]) => `<li class="it" data-g="${esc(id)}" style="--c:var(--acc)">
        <div class="tx"><span class="nm">${esc(g.store)}</span><span class="mt">${esc(fmtDay(g.date, false))} · ${(g.items || []).length} producto${(g.items || []).length === 1 ? '' : 's'}${g.foto ? ' · con foto' : ''}</span></div><b class="amt">${esc(eur(g.total))}</b></li>`).join('')}</ul></section>`;
    } else h += `<div class="empty">No hay tickets en ${esc(monthName(month))}.</div>`;
  }
  $('gList').innerHTML = h;
  renderPrices();
}

/* ---------- buscador de precios ---------- */
function renderPrices() {
  const q = norm($('gQ').value);
  if (q.length < 2) { $('gPr').innerHTML = ''; return; }
  const hits = [];
  for (const g of Object.values(gastos())) for (const i of g.items || []) if (i.price > 0 && norm(i.name).includes(q)) hits.push({...i, date: g.date, store: g.store});
  hits.sort((a, b) => b.date.localeCompare(a.date));
  $('gPr').innerHTML = hits.length ? `<ul>${hits.slice(0, 20).map(i => `<li class="it srow"><div class="tx"><span class="nm">${esc(i.name)}${i.qty ? ` <small>${esc(i.qty)}</small>` : ''}</span><span class="mt">${esc(i.store)} · ${esc(fmtDay(i.date))}</span></div><b class="amt">${esc(eur(i.price))}</b></li>`).join('')}</ul>`
    + (hits.length > 1 ? `<p class="mt pr-s">Más barato: ${esc(eur(Math.min(...hits.map(h => h.price))))} · más caro: ${esc(eur(Math.max(...hits.map(h => h.price))))} · ${hits.length} compras</p>` : '')
    : `<div class="empty">No aparece «${esc($('gQ').value)}» en ningún ticket.</div>`;
}

export function init(rr) {
  $('gNew').onclick = scanSheet;
  $('gPrev').onclick = () => { month = shiftMonth(month, -1); rr(); };
  $('gNext').onclick = () => { if (month < today().slice(0, 7)) { month = shiftMonth(month, 1); rr(); } };
  $('gQ').addEventListener('input', renderPrices);
  $('gList').addEventListener('click', e => { const li = e.target.closest('[data-g]'); if (li) detail(li.dataset.g); });
  on(C.gastos, rr);
}
