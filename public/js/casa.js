// Parte 2: casa (despensa, mantenimiento y objetos).
import {C, data, user, hogar, CAT2ZONE, on, put, del, getOne, $, esc, norm, key, clean, uid, guess, toast, sheet, compress, showPhoto,
  today, validDay, daysUntil, fmtDay, addTime, relDays} from './core.js';
import {addItem, openOnList, DOTS} from './compra.js';

const stock = () => data[C.stock], mant = () => data[C.mant], objs = () => data[C.obj];
const r2 = n => Math.round(n * 100) / 100;
const fmtN = n => String(r2(n || 0)).replace('.', ',');

/* =================== DESPENSA =================== */
const ZONES = [['nevera','Nevera','#4a8fd1'],['congelador','Congelador','#55b3c4'],['despensa','Despensa','#a0662f'],
  ['limpieza','Limpieza','#2f8f86'],['bano','Baño','#d46aa0'],['otros','Otros','#7a7f87']].map(([k, n, c]) => ({k, n, c}));
const ZONE = Object.fromEntries(ZONES.map(z => [z.k, z]));

const UNITS = ['ud', 'paquete', 'bote', 'botella', 'brik', 'lata', 'bolsa', 'rollo', 'kg', 'g', 'l'];
const isLow = s => (s.min || 0) > 0 && (s.qty || 0) < s.min;
const cadInfo = s => {
  if (!validDay(s.cad)) return null;
  const d = daysUntil(s.cad);
  return {d, cls: d <= 2 ? 'bad' : d <= 7 ? 'warn' : '', txt: d < 0 ? 'Caducó ' + relDays(d) : 'Caduca ' + relDays(d)};
};

function stockRow(id, s) {
  const cad = cadInfo(s), low = isLow(s);
  const meta = [cad ? `<span class="${cad.cls}">${esc(cad.txt)}</span>` : '', low ? '<span class="warn">Queda poco</span>' : '',
    s.min ? 'mín.\u00a0' + esc(fmtN(s.min)) : '', s.note ? esc(s.note) : ''].filter(Boolean).join(' · ');
  return `<li class="it${low || (cad && cad.cls === 'bad') ? ' alert' : ''}" data-id="${esc(id)}" style="--c:${(ZONE[s.zone] || ZONE.otros).c}">
    <div class="tx"><span class="nm">${esc(s.name)}</span>${meta ? `<span class="mt">${meta}</span>` : ''}</div>
    <div class="step"><button class="mn" aria-label="Quitar uno de ${esc(s.name)}">−</button><span><b>${esc(fmtN(s.qty))}</b> ${esc(s.unit || 'ud')}</span><button class="pl" aria-label="Añadir uno de ${esc(s.name)}">+</button></div>
    <button class="ed" aria-label="Editar ${esc(s.name)}">${DOTS}</button></li>`;
}

function renderStock(ready) {
  const q = norm($('dN').value), all = Object.entries(stock()).sort((a, b) => a[1].name.localeCompare(b[1].name, 'es'));
  const list = q ? all.filter(([, s]) => norm(s.name).includes(q)) : all;
  // avisos
  const soon = all.filter(([, s]) => { const c = cadInfo(s); return c && c.d <= 7 && (s.qty || 0) > 0; }).sort((a, b) => daysUntil(a[1].cad) - daysUntil(b[1].cad));
  const low = all.filter(([, s]) => isLow(s) && !openOnList(s.name));
  let al = '';
  if (soon.length) al += `<div class="al"><b>Caduca pronto</b><div>${soon.map(([id, s]) => { const c = cadInfo(s);
    return `<button class="chip ${c.cls}" data-ed="${esc(id)}">${esc(s.name)} · ${esc(relDays(c.d))}</button>`; }).join('')}</div></div>`;
  if (low.length) al += `<div class="al"><b>Queda poco y no está en la compra</b><div>${low.map(([, s]) => `<span class="chip">${esc(s.name)}</span>`).join('')}
    <button class="chip go2" id="dLow">Añadir ${low.length > 1 ? 'todo ' : ''}a la compra</button></div></div>`;
  $('dAl').innerHTML = q ? '' : al;
  let h = '';
  if (!all.length && ready) h = `<div class="empty"><b>Despensa vacía</b>Apunta lo que tenéis en casa: cuando algo baje del mínimo pasará solo a la lista de la compra, y al terminar la compra se sumará aquí.</div>`;
  else if (q && !list.length) h = `<div class="empty">No hay «${esc($('dN').value)}». Pulsa + para añadirlo.</div>`;
  for (const z of ZONES) {
    const g = list.filter(([, s]) => (ZONE[s.zone] ? s.zone : 'otros') === z.k); if (!g.length) continue;
    h += `<section class="grp"><div class="gh"><i style="background:${z.c}"></i>${z.n}<span>${g.length}</span></div><ul>${g.map(([id, s]) => stockRow(id, s)).join('')}</ul></section>`;
  }
  $('dList').innerHTML = h;
}

function toList(s, auto) {
  const id = addItem(s.name, '', guess(s.name), true);
  if (id) toast(s.name + (auto ? ' se acaba: añadido a la compra' : ' añadido a la compra'), 'Deshacer', () => del(C.items, id));
}

function editStock(id, preset) {
  const s = id ? stock()[id] : preset;
  sheet({
    title: id ? 'Editar' : 'Añadir a casa',
    fields: [
      {id: 'name', label: 'Producto', value: s.name, req: true},
      {id: 'qty', label: 'Cantidad que hay', type: 'number', value: s.qty ?? 1, half: true},
      {id: 'unit', label: 'Unidad', type: 'select', value: s.unit || 'ud', options: UNITS.map(u => [u, u]), half: true},
      {id: 'min', label: 'Avisar si baja de', type: 'number', value: s.min ?? 1, half: true, hint: '0 = no avisar'},
      {id: 'zone', label: 'Dónde está', type: 'select', value: s.zone || 'despensa', options: ZONES.map(z => [z.k, z.n]), half: true},
      {id: 'cad', label: 'Caduca el', type: 'date', value: s.cad || '', half: true},
      {id: 'note', label: 'Nota', value: s.note || '', ph: 'Marca, dónde está…', half: true}
    ],
    onSave: x => {
      const name = clean(x.name) || s.name;
      const dup = Object.entries(stock()).find(([i, v]) => i !== id && key(v.name) === key(name));
      if (dup) return toast(name + ' ya existe en casa');
      put(C.stock, id || uid(), {name, qty: r2(Math.max(0, x.qty ?? 0)), unit: x.unit, min: r2(Math.max(0, x.min ?? 0)),
        zone: x.zone, cad: validDay(x.cad) ? x.cad : '', note: x.note.slice(0, 120), at: Date.now()});
    },
    onDelete: id ? () => { del(C.stock, id); toast(s.name + ' eliminado', 'Deshacer', () => put(C.stock, id, s)); } : null
  });
}

function initStock(rr) {
  $('dAdd').addEventListener('submit', e => {
    e.preventDefault(); const name = clean($('dN').value); if (!name) return $('dN').focus();
    const ex = Object.entries(stock()).find(([, s]) => key(s.name) === key(name));
    $('dN').value = ''; renderStock(true);
    if (ex) return editStock(ex[0]);
    editStock(null, {name, qty: 1, unit: 'ud', min: 1, zone: CAT2ZONE[guess(name)]});
  });
  $('dN').addEventListener('input', () => renderStock(true));
  $('dAl').addEventListener('click', e => {
    const b = e.target.closest('[data-ed]'); if (b) return editStock(b.dataset.ed);
    if (e.target.closest('#dLow')) {
      const low = Object.values(stock()).filter(s => isLow(s) && !openOnList(s.name));
      const ids = low.map(s => addItem(s.name, '', guess(s.name), true)).filter(Boolean);
      toast(ids.length + ' añadido' + (ids.length > 1 ? 's' : '') + ' a la compra', 'Deshacer', () => ids.forEach(i => del(C.items, i)));
    }
  });
  $('dList').addEventListener('click', e => {
    const li = e.target.closest('.it'); if (!li) return; const id = li.dataset.id, s = stock()[id]; if (!s) return;
    if (e.target.closest('.mn,.pl')) {
      const plus = !!e.target.closest('.pl'), qty = r2(Math.max(0, (s.qty || 0) + (plus ? 1 : -1)));
      if (qty === s.qty) return;
      put(C.stock, id, {...s, qty, at: Date.now()});
      if (!plus && isLow({...s, qty}) && !isLow(s) && !openOnList(s.name)) toList(s, true);
    } else editStock(id);
  });
  on(C.stock, rr); on(C.items, () => renderStock(true));
}

/* =================== MANTENIMIENTO =================== */
const UNIT_T = [['dias','días'],['semanas','semanas'],['meses','meses'],['años','años']];
const unitTxt = (n, u) => n === 1 ? {dias:'día', semanas:'semana', meses:'mes', 'años':'año'}[u] : (UNIT_T.find(x => x[0] === u) || ['', u])[1];
const IDEAS = [['Limpiar filtro de la campana',3,'meses'],['Limpiar filtro de la lavadora',1,'meses'],['Limpiar el lavavajillas',1,'meses'],
  ['Descalcificar la cafetera',2,'meses'],['Revisión de la caldera',1,'años'],['Purgar radiadores',1,'años'],
  ['Limpiar filtros del aire acondicionado',6,'meses'],['Probar detector de humo',6,'meses'],['Cambiar cepillos de dientes',3,'meses'],
  ['Limpiar la nevera a fondo',3,'meses'],['Renovar seguro del hogar',1,'años'],['ITV del coche',1,'años'],['Cambiar sábanas',1,'semanas']];
// Personas del hogar: sus miembros, con el nombre de quien ya ha entrado alguna vez.
const people = () => {
  const reg = Object.values(data[C.people] || {}).filter(p => p.email);
  const mails = [...new Set([...(hogar.doc?.members || []), ...reg.map(p => p.email)])];
  return mails.map(e => ({email: e, name: (reg.find(p => p.email === e) || {}).name || e.split('@')[0]})).sort((a, b) => a.name.localeCompare(b.name, 'es'));
};
const isMail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || '');
const whoName = mail => { if (!mail) return ''; if (mail === user.email) return 'ti';
  const p = people().find(x => x.email === mail); return p ? p.name : mail.split('@')[0]; };
let mFilter = 'todas', mTab = 'pend';
const nextOf = t => validDay(t.last) ? addTime(t.last, t.every || 1, t.unit || 'meses') : today();
// Una tarea está "realizada" desde que se marca hasta que vuelve a tocar.
// Vuelve a "por realizar" unos días antes: 1/4 del periodo, entre 1 y 14 días.
const periodDays = t => (t.every || 1) * ({dias: 1, semanas: 7, meses: 30, 'años': 365}[t.unit] || 30);
const winOf = t => Math.max(1, Math.min(14, Math.round(periodDays(t) / 4)));
export const isDone = t => validDay(t.last) && daysUntil(nextOf(t)) > winOf(t);
const CHK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

function mantRow(id, t) {
  const done = isDone(t), n = nextOf(t), d = daysUntil(n);
  const cls = done ? 'ok' : d < 0 ? 'bad' : 'warn';
  const who = t.who ? `<span class="who${t.who === user.email ? ' mine' : ''}">Para ${esc(whoName(t.who))}</span>` : '';
  const every = (t.every || 1) === 1 ? 'cada ' + unitTxt(1, t.unit) : `cada ${t.every} ${unitTxt(t.every, t.unit)}`;
  let st, meta;
  if (done) {
    st = 'Hecha ' + (t.last === today() ? 'hoy' : 'el ' + fmtDay(t.last, false)) + (t.lastBy ? ' (' + t.lastBy + ')' : '');
    meta = `próxima ${fmtDay(n)} · ${every}` + (t.note ? ' · ' + t.note : '');
  } else {
    st = !validDay(t.last) ? 'Sin hacer aún' : d < 0 ? 'Atrasada ' + (-d) + ' día' + (d < -1 ? 's' : '') : d === 0 ? 'Toca hoy' : 'Toca ' + relDays(d);
    meta = every + (validDay(t.last) ? ' · última ' + fmtDay(t.last, false) + (t.lastBy ? ' (' + t.lastBy + ')' : '') : '') + (t.note ? ' · ' + t.note : '');
  }
  return `<li class="it${done ? ' tdone' : ''}" data-id="${esc(id)}" style="--c:var(--${cls})">
    <div class="tx"><span class="nm">${esc(t.name)}</span><span class="mt"><span class="${cls === 'ok' ? 'okt' : cls}">${esc(st)}</span> · ${esc(meta)}</span>${who}</div>
    ${done
      ? `<button class="hd on" aria-pressed="true" aria-label="Desmarcar ${esc(t.name)}">${CHK} Hecha</button>`
      : `<button class="hd" aria-pressed="false" aria-label="Marcar ${esc(t.name)} como hecha hoy">Hecho</button>`}</li>`;
}

function renderMant(ready) {
  const all = Object.entries(mant()).map(([id, t]) => [id, t, daysUntil(nextOf(t))]).sort((a, b) => a[2] - b[2] || a[1].name.localeCompare(b[1].name, 'es'));
  const names = new Set(all.map(([, t]) => key(t.name)));
  const ideas = IDEAS.filter(i => !names.has(key(i[0])));
  $('mIdeas').innerHTML = ideas.length ? `<span class="lb">Ideas</span>` + ideas.map(i => `<button type="button" class="chip" data-i="${esc(i[0])}">${esc(i[0])}</button>`).join('') : '';
  if (!all.length) {
    $('mList').innerHTML = ready ? `<div class="empty"><b>Sin tareas todavía</b>Añade las cosas que hay que hacer cada cierto tiempo. Al pulsar «Hecho» pasan a «Realizadas» y vuelven a «Por realizar» cuando toque otra vez.</div>` : '';
    return;
  }
  if (mFilter === 'mias' && !user.email) mFilter = 'todas';
  const byWho = all.filter(([, t]) => mFilter === 'mias' ? t.who === user.email : mFilter === 'nadie' ? !t.who : true);
  const pend = byWho.filter(([, t]) => !isDone(t)), done = byWho.filter(([, t]) => isDone(t));
  const mine = all.filter(([, t]) => user.email && t.who === user.email).length, none = all.filter(([, t]) => !t.who).length;
  let h = `<div class="tabs" role="tablist" aria-label="Tareas">
      <button role="tab" data-tab="pend" aria-selected="${mTab === 'pend'}">Por realizar <span>${pend.length}</span></button>
      <button role="tab" data-tab="done" aria-selected="${mTab === 'done'}">Realizadas <span>${done.length}</span></button></div>`;
  if (mine || none < all.length) h += `<div class="flt" role="group" aria-label="Filtrar tareas">${[['todas', 'Todas', all.length], user.email ? ['mias', 'Mías', mine] : null, ['nadie', 'Sin asignar', none]].filter(Boolean)
    .map(([k, l, n]) => `<button data-f="${k}" aria-pressed="${mFilter === k}">${l} <span>${n}</span></button>`).join('')}</div>`;
  const sec = (n, g) => g.length ? `<section class="grp"><div class="gh">${n}<span>${g.length}</span></div><ul>${g.map(([id, t]) => mantRow(id, t)).join('')}</ul></section>` : '';
  if (mTab === 'pend') {
    h += pend.length
      ? sec('Atrasadas', pend.filter(([, t, d]) => validDay(t.last) && d < 0)) + sec('Toca ya o muy pronto', pend.filter(([, t, d]) => validDay(t.last) && d >= 0)) + sec('Sin hacer aún', pend.filter(([, t]) => !validDay(t.last)))
      : `<div class="empty"><b>Todo hecho</b>No queda nada pendiente${mFilter !== 'todas' ? ' en este filtro' : ''}. Las tareas volverán aquí cuando toque repetirlas.</div>`;
  } else {
    h += done.length ? sec('Al día · ordenadas por la próxima vez', done)
      : `<div class="empty">Aún no hay tareas realizadas${mFilter !== 'todas' ? ' en este filtro' : ''}. Pulsa «Hecho» en una tarea para pasarla aquí.</div>`;
  }
  $('mList').innerHTML = h;
}

function editMant(id, preset) {
  const t = preset || mant()[id];
  sheet({
    title: id ? 'Editar tarea' : 'Nueva tarea',
    fields: [
      {id: 'name', label: 'Tarea', value: t.name || '', req: true, ph: 'p. ej. Limpiar filtro de la campana'},
      {id: 'every', label: 'Cada', type: 'number', value: t.every ?? 1, half: true},
      {id: 'unit', label: 'Periodo', type: 'select', value: t.unit || 'meses', options: UNIT_T, half: true},
      {id: 'last', label: 'Última vez que se hizo', type: 'date', value: t.last ?? '', half: true, hint: 'Déjalo vacío si aún no se ha hecho'},
      {id: 'note', label: 'Nota', value: t.note || '', half: true, ph: 'Teléfono del técnico, modelo de filtro…'},
      {id: 'who', label: 'Responsable', type: 'email', value: t.who || '', ph: 'Correo de la persona (opcional)'}
    ],
    extra: `<div class="whos" id="whos"><span class="lb">Elegir:</span>${people().map(p => `<button type="button" class="chip" data-w="${esc(p.email)}">${esc(p.email === user.email ? 'Yo (' + p.name + ')' : p.name)}</button>`).join('')}<button type="button" class="chip" data-w="">Nadie</button></div>`
      + (id && (t.hist || []).length ? `<p class="hist">Historial: ${t.hist.slice(-8).reverse().map(d => esc(fmtDay(d))).join(' · ')}</p>` : ''),
    onSave: x => {
      const who = x.who.toLowerCase();
      if (who && !isMail(who)) { toast('El correo del responsable no es válido'); return editMant(id, {...t, ...x, who}); }
      const last = validDay(x.last) ? x.last : '';
      let hist = [...(t.hist || [])]; if (last && !hist.includes(last)) hist = [...hist, last].sort().slice(-20);
      put(C.mant, id || uid(), {name: clean(x.name, 100) || t.name, every: Math.max(1, Math.round(x.every || 1)), unit: x.unit, last, note: x.note.slice(0, 160), hist, who, lastBy: t.lastBy || '', at: Date.now()});
    },
    onDelete: id ? () => { del(C.mant, id); toast('Tarea eliminada', 'Deshacer', () => put(C.mant, id, t)); } : null
  });
  $('whos').onclick = e => { const b = e.target.closest('[data-w]'); if (b) $('f_who').value = b.dataset.w; };
}

function initMant(rr) {
  $('mNew').onclick = () => editMant(null, {});
  $('mIdeas').addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return; const i = IDEAS.find(x => x[0] === b.dataset.i);
    if (i) editMant(null, {name: i[0], every: i[1], unit: i[2]});
  });
  $('mList').addEventListener('click', e => {
    const f = e.target.closest('[data-f]'); if (f) { mFilter = f.dataset.f; return renderMant(true); }
    const tb = e.target.closest('[data-tab]'); if (tb) { mTab = tb.dataset.tab; return renderMant(true); }
    const li = e.target.closest('.it'); if (!li) return; const id = li.dataset.id, t = mant()[id]; if (!t) return;
    const btn = e.target.closest('.hd');
    if (!btn) return editMant(id);
    if (btn.disabled) return;
    if (isDone(t)) {
      // Desmarcar: vuelve a como estaba antes de pulsar «Hecho».
      const hist = (t.hist || []).filter(x => x !== t.last);
      const prev = t.prev && t.prev.last !== t.last ? t.prev : {last: hist[hist.length - 1] || '', lastBy: ''};
      const {prev: _p, ...rest} = t;
      put(C.mant, id, {...rest, last: prev.last || '', lastBy: prev.lastBy || '', hist, at: Date.now()});
      toast('Desmarcada: vuelve a «Por realizar»', 'Deshacer', () => put(C.mant, id, t));
      return;
    }
    // Marcar: el botón se pone en verde un momento y la tarea pasa a «Realizadas».
    btn.disabled = true; btn.classList.add('on'); btn.innerHTML = CHK + ' Hecha'; li.classList.add('tdone');
    const d = today(), hist = [...new Set([...(t.hist || []), d])].sort().slice(-20);
    setTimeout(() => {
      put(C.mant, id, {...t, last: d, hist, lastBy: user.name, prev: {last: t.last || '', lastBy: t.lastBy || ''}, at: Date.now()});
      toast(`Hecha · próxima: ${fmtDay(addTime(d, t.every || 1, t.unit))}. Está en «Realizadas»`, 'Deshacer', () => put(C.mant, id, t));
    }, 550);
  });
  on(C.mant, rr); on(C.people, () => renderMant(true));
}

/* =================== OBJETOS =================== */
const ROOMS = ['Cocina','Salón','Dormitorio','Baño','Lavadero','Despacho','Infantil','Garaje','Exterior','Otro'];
const warInfo = o => {
  if (!validDay(o.warranty)) return {cls: 'mute', txt: 'Sin fecha de garantía'};
  const d = daysUntil(o.warranty);
  return d < 0 ? {cls: 'mute', txt: 'Garantía vencida'} : d <= 60 ? {cls: 'warn', txt: 'Garantía vence ' + relDays(d)} : {cls: 'ok', txt: 'Garantía hasta ' + fmtDay(o.warranty)};
};
const CAM = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h3l2-2h6l2 2h3v12H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

function objRow(id, o) {
  const w = warInfo(o), meta = [[o.brand, o.model].filter(Boolean).join(' '), validDay(o.bought) ? 'comprado ' + fmtDay(o.bought) : '',
    o.price ? fmtN(o.price) + ' €' : ''].filter(Boolean).join(' · ');
  return `<li class="it" data-id="${esc(id)}" style="--c:var(--${w.cls === 'mute' ? 'line' : w.cls})">
    <div class="tx"><span class="nm">${esc(o.name)} ${o.foto ? `<span class="cam" title="Tiene foto">${CAM}</span>` : ''}</span>${meta ? `<span class="mt">${esc(meta)}</span>` : ''}</div>
    <span class="pill ${w.cls}">${esc(w.txt)}</span>
    <button class="ed" aria-label="Editar ${esc(o.name)}">${DOTS}</button></li>`;
}

function renderObj(ready) {
  const q = norm($('oQ').value);
  let all = Object.entries(objs()).sort((a, b) => a[1].name.localeCompare(b[1].name, 'es'));
  if (q) all = all.filter(([, o]) => norm([o.name, o.brand, o.model, o.room, o.where, o.note].join(' ')).includes(q));
  let h = '';
  if (!Object.keys(objs()).length && ready) h = `<div class="empty"><b>Sin objetos todavía</b>Apunta electrodomésticos y aparatos con su fecha de compra: verás cuándo vence la garantía y tendrás la foto de la factura a mano.</div>`;
  else if (q && !all.length) h = `<div class="empty">Nada coincide con «${esc($('oQ').value)}».</div>`;
  for (const r of ROOMS) {
    const g = all.filter(([, o]) => (ROOMS.includes(o.room) ? o.room : 'Otro') === r); if (!g.length) continue;
    h += `<section class="grp"><div class="gh">${r}<span>${g.length}</span></div><ul>${g.map(([id, o]) => objRow(id, o)).join('')}</ul></section>`;
  }
  $('oList').innerHTML = h;
}

function editObj(id) {
  const o = id ? objs()[id] : {room: 'Cocina'};
  sheet({
    title: id ? o.name : 'Nuevo objeto',
    fields: [
      {id: 'name', label: 'Qué es', value: o.name || '', req: true, ph: 'p. ej. Lavadora'},
      {id: 'room', label: 'Habitación', type: 'select', value: o.room || 'Cocina', options: ROOMS.map(r => [r, r]), half: true},
      {id: 'price', label: 'Precio (€)', type: 'number', value: o.price ?? '', half: true},
      {id: 'brand', label: 'Marca', value: o.brand || '', half: true},
      {id: 'model', label: 'Modelo', value: o.model || '', half: true},
      {id: 'bought', label: 'Fecha de compra', type: 'date', value: o.bought || '', half: true},
      {id: 'warranty', label: 'Garantía hasta', type: 'date', value: o.warranty || '', half: true, hint: 'Vacío: 3 años desde la compra'},
      {id: 'where', label: 'Dónde está la factura o el manual', value: o.where || '', ph: 'Carpeta azul, correo de la tienda…'},
      {id: 'note', label: 'Notas', type: 'textarea', value: o.note || '', ph: 'Nº de serie, tienda, teléfono del servicio técnico…'},
      {id: 'foto', label: o.foto ? 'Cambiar foto de la factura' : 'Foto de la factura o garantía', type: 'image', hint: 'Se guarda reducida en la base de datos'}
    ],
    extra: o.foto ? '<button type="button" class="lnk" id="oFv">Ver la foto guardada</button>' : '',
    onSave: async x => {
      const oid = id || uid(), bought = validDay(x.bought) ? x.bought : '';
      let warranty = validDay(x.warranty) ? x.warranty : '';
      if (!warranty && bought && !id) warranty = addTime(bought, 3, 'años');
      const rec = {name: clean(x.name, 100) || o.name, room: x.room, price: x.price, brand: x.brand.slice(0, 60), model: x.model.slice(0, 80),
        bought, warranty, where: x.where.slice(0, 160), note: x.note.slice(0, 1000), foto: !!o.foto, at: Date.now()};
      if (x.foto) {
        toast('Guardando foto…');
        try { await put(C.foto, oid, {img: await compress(x.foto)}); rec.foto = true; toast('Foto guardada'); }
        catch (e) { toast('No se pudo guardar la foto'); }
      }
      put(C.obj, oid, rec);
    },
    onDelete: id ? () => { del(C.obj, id); if (o.foto) del(C.foto, id); toast(o.name + ' eliminado'); } : null
  });
  if (o.foto) $('oFv').onclick = async () => { try { const f = await getOne(C.foto, id); showPhoto(f && f.img); } catch (e) { toast('No se pudo abrir la foto'); } };
}

function initObj(rr) {
  $('oNew').onclick = () => editObj(null);
  $('oQ').addEventListener('input', () => renderObj(true));
  $('oList').addEventListener('click', e => { const li = e.target.closest('.it'); if (li && objs()[li.dataset.id]) editObj(li.dataset.id); });
  on(C.obj, rr);
}

/* =================== común =================== */
export function render(ready) { renderStock(ready); renderMant(ready); renderObj(ready); }
export function summary(sub) {
  if (sub === 'despensa') {
    const all = Object.values(stock()), low = all.filter(isLow).length, cad = all.filter(s => { const c = cadInfo(s); return c && c.d <= 7 && s.qty > 0; }).length;
    return all.length ? `<b>${all.length}</b> productos` + (low ? ` · <b>${low}</b> ${low > 1 ? 'quedan' : 'queda'} poco` : '') + (cad ? ` · <b>${cad}</b> ${cad > 1 ? 'caducan' : 'caduca'} pronto` : '') : 'Lo que hay en casa';
  }
  if (sub === 'mantenimiento') {
    const ts = Object.values(mant()); if (!ts.length) return 'Tareas que se repiten';
    const pend = ts.filter(t => !isDone(t)), late = pend.filter(t => validDay(t.last) && daysUntil(nextOf(t)) < 0).length;
    const mine = user.email ? pend.filter(t => t.who === user.email).length : 0, dn = ts.length - pend.length;
    if (!pend.length) return `Todo al día · <b>${dn}</b> realizada${dn > 1 ? 's' : ''}`;
    return [`<b>${pend.length}</b> por realizar`, late ? `<b>${late}</b> atrasada${late > 1 ? 's' : ''}` : '', mine ? `<b>${mine}</b> te toca${mine > 1 ? 'n' : ''} a ti` : '', dn ? `<b>${dn}</b> realizada${dn > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  }
  const os = Object.values(objs()), w = os.filter(o => warInfo(o).cls === 'warn').length;
  return os.length ? `<b>${os.length}</b> objetos` + (w ? ` · <b>${w}</b> ${w > 1 ? 'garantías' : 'garantía'} a punto de vencer` : '') : 'Aparatos y garantías';
}
export function init(rr) { initStock(rr); initMant(rr); initObj(rr); }
