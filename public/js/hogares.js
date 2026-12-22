// Hogares: cada uno con sus miembros (correos de Google) y sus propios datos.
// La separación la imponen las reglas de Firestore: solo los miembros pueden leer o escribir un hogar.
import {hogar, user, MODO_PRUEBAS, listHogares, saveHogar, removeHogar, watchHogar, legacyCount, migrateLegacy,
  $, esc, toast, rawSheet, closeSheet, uid} from './core.js';

let list = [], unwatch = null, onChange = () => {};
const LS = () => 'hogar:' + (user.uid || 'pruebas');
const mail = s => String(s || '').trim().toLowerCase();
const isMail = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const isOwner = d => !!d && (MODO_PRUEBAS || d.owner === user.uid || d.ownerEmail === user.email);
const memberOf = d => !!d && (MODO_PRUEBAS || (d.members || []).includes(user.email));

/* ---------- arranque y cambio de hogar ---------- */
export async function boot(cb) {
  onChange = cb;
  try { list = await listHogares(MODO_PRUEBAS ? null : user.email); }
  catch (e) { console.error(e); list = []; toast('No se pudieron cargar los hogares (' + (e.code || 'error') + ')'); }
  let id = ''; try { id = localStorage.getItem(LS()) || ''; } catch (e) {}
  const h = list.find(x => x.id === id) || list[0];
  h ? select(h.id) : (stop(), onChange(null));
}
function stop() { unwatch && unwatch(); unwatch = null; hogar.id = ''; hogar.doc = null; chip(); }
export function select(id) {
  try { localStorage.setItem(LS(), id); } catch (e) {}
  unwatch && unwatch();
  hogar.id = id; hogar.doc = list.find(x => x.id === id) || null; chip();
  unwatch = watchHogar(id, d => {
    if (!memberOf(d)) { toast('Ya no tienes acceso a ese hogar'); return boot(onChange); }
    hogar.doc = d; const i = list.findIndex(x => x.id === id); if (i >= 0) list[i] = {id, ...d}; chip();
  }, () => boot(onChange));
  onChange(id);
}
function chip() {
  const b = $('hg'); if (!b) return;
  b.hidden = !hogar.doc; $('hgN').textContent = hogar.doc ? hogar.doc.name : '';
}

/* ---------- pantalla sin hogar ---------- */
export function noHogar() {
  $('lgM').textContent = MODO_PRUEBAS ? 'Todavía no hay ningún hogar. Crea el primero.'
    : `Tu cuenta (${user.email}) todavía no pertenece a ningún hogar. Crea uno o pide a alguien de tu casa que te añada con este correo.`;
  $('lgM').classList.remove('err');
  $('lgB').hidden = true;
  $('lgX').innerHTML = `<button class="btn wide" id="lgNew">Crear un hogar</button><button class="btn wide ghost" id="lgRe">Ya me han añadido: volver a comprobar</button>`;
  $('lgX').hidden = false;
  $('lgNew').onclick = createSheet;
  $('lgRe').onclick = () => boot(onChange);
}

/* ---------- ventana de hogares ---------- */
export async function sheet() {
  const d = hogar.doc; if (!d) return;
  const own = isOwner(d), members = d.members || [];
  rawSheet(`<h2>Hogares</h2>
    <div class="hgl">${list.map(h => `<button type="button" class="hgi${h.id === hogar.id ? ' on' : ''}" data-h="${esc(h.id)}"><b>${esc(h.name)}</b><span>${(h.members || []).length} miembro${(h.members || []).length === 1 ? '' : 's'}${h.id === hogar.id ? ' · abierto' : ''}</span></button>`).join('')}</div>
    <button type="button" class="lnk" id="hgNew">+ Crear otro hogar</button>
    <h3 class="hgt">Miembros de «${esc(d.name)}»</h3>
    <p class="hint">Solo estas cuentas de Google pueden ver y cambiar este hogar. Para invitar a alguien, añade su correo y pásale el enlace de la web.</p>
    <ul class="hgm">${members.map(m => `<li><span>${esc(m)}${m === d.ownerEmail ? ' <small>creador</small>' : ''}${m === user.email ? ' <small>tú</small>' : ''}</span>${m !== d.ownerEmail && m !== user.email ? `<button type="button" class="x" data-rm="${esc(m)}" aria-label="Quitar ${esc(m)}">×</button>` : ''}</li>`).join('') || '<li><span class="mt">Sin miembros</span></li>'}</ul>
    <div class="row"><input id="hgE" type="email" placeholder="correo@gmail.com" aria-label="Correo del nuevo miembro" autocomplete="off"><button type="button" class="btn" id="hgAdd">Añadir</button></div>
    <div class="row"><input id="hgR" value="${esc(d.name)}" aria-label="Nombre del hogar"><button type="button" class="btn ghost2" id="hgRen">Renombrar</button></div>
    <div id="hgLeg"></div>
    <div class="acts">${own ? '<button type="button" class="dl" id="hgDel">Eliminar hogar</button>' : '<button type="button" class="dl" id="hgOut">Salir del hogar</button>'}<button type="button" class="sv" id="hgX">Cerrar</button></div>`);
  $('hgX').onclick = closeSheet;
  $('hgNew').onclick = createSheet;
  document.querySelector('.hgl').onclick = e => { const b = e.target.closest('[data-h]'); if (b && b.dataset.h !== hogar.id) { closeSheet(); select(b.dataset.h); toast('Hogar: ' + (list.find(x => x.id === b.dataset.h) || {}).name); } };
  const update = async (patch, msg) => {
    try { await saveHogar(hogar.id, {...hogar.doc, ...patch}); hogar.doc = {...hogar.doc, ...patch}; const i = list.findIndex(x => x.id === hogar.id); if (i >= 0) list[i] = {id: hogar.id, ...hogar.doc}; chip(); toast(msg); sheet(); }
    catch (e) { toast('No se pudo guardar (' + (e.code || 'error') + ')'); }
  };
  $('hgAdd').onclick = () => {
    const m = mail($('hgE').value); if (!isMail(m)) return toast('Escribe un correo válido');
    if (members.includes(m)) return toast('Ya es miembro');
    update({members: [...members, m]}, m + ' añadido. Ya puede entrar con ese correo.');
  };
  document.querySelector('.hgm').onclick = e => {
    const b = e.target.closest('[data-rm]'); if (!b) return; const m = b.dataset.rm;
    toast('¿Quitar a ' + m + '?', 'Quitar', () => update({members: members.filter(x => x !== m)}, m + ' ya no tiene acceso'));
  };
  $('hgRen').onclick = () => { const n = $('hgR').value.trim().slice(0, 40); if (n && n !== d.name) update({name: n}, 'Hogar renombrado'); };
  if ($('hgDel')) $('hgDel').onclick = () => toast(`¿Eliminar «${d.name}» y dejar de ver sus datos?`, 'Eliminar', async () => {
    try { await removeHogar(hogar.id); closeSheet(); toast('Hogar eliminado'); boot(onChange); } catch (e) { toast('No se pudo eliminar (' + (e.code || 'error') + ')'); }
  });
  if ($('hgOut')) $('hgOut').onclick = () => toast(`¿Salir de «${d.name}»?`, 'Salir', async () => {
    try { await saveHogar(hogar.id, {...d, members: members.filter(x => x !== user.email)}); closeSheet(); toast('Has salido del hogar'); boot(onChange); }
    catch (e) { toast('No se pudo salir (' + (e.code || 'error') + ')'); }
  });
  // Datos de antes de los hogares: se ofrece moverlos aquí (solo si existen y se pueden leer).
  legacyCount().then(n => {
    if (!(n > 0) || !$('hgLeg')) return;
    $('hgLeg').innerHTML = `<div class="tgst warn"><b>Hay ${n} dato${n > 1 ? 's' : ''} de antes de crear los hogares</b><span>Compra, despensa, tareas, recetas, gastos… Puedes moverlos a «${esc(d.name)}».</span></div><button type="button" class="btn wide" id="hgMig">Mover los datos a este hogar</button>`;
    $('hgMig').onclick = async () => {
      const b = $('hgMig'); b.disabled = true;
      try { const c = await migrateLegacy(hogar.id, k => b.textContent = `Moviendo… ${k} de ${n}`); closeSheet(); toast(`${c} datos movidos a «${d.name}»`); select(hogar.id); }
      catch (e) { b.disabled = false; b.textContent = 'Reintentar'; toast('No se pudo terminar (' + (e.code || 'error') + '). Lo ya movido está a salvo: vuelve a pulsar.'); }
    };
  }).catch(() => {});
}

/* ---------- crear hogar ---------- */
function createSheet() {
  rawSheet(`<h2>Nuevo hogar</h2>
    <p class="hint">Cada hogar tiene su propia compra, despensa, tareas, recetas, gastos y bot de Telegram. Nadie de otro hogar puede verlos.</p>
    <label class="fl"><span>Nombre</span><input id="hgNm" placeholder="Casa de los García" maxlength="40"></label>
    <label class="fl"><span>Otros miembros (opcional)</span><input id="hgMs" placeholder="correo1@gmail.com, correo2@gmail.com"><small>${MODO_PRUEBAS ? 'En modo pruebas no hay sesión: añade los correos de quienes usarán este hogar.' : 'Tú ya estás incluido. Separa los correos con comas.'}</small></label>
    <div class="acts"><button type="button" class="cn" id="hgX">Cancelar</button><button type="button" class="sv" id="hgOk">Crear</button></div>`);
  setTimeout(() => $('hgNm').focus(), 50);
  $('hgX').onclick = closeSheet;
  $('hgOk').onclick = async () => {
    const name = $('hgNm').value.trim().slice(0, 40); if (!name) return toast('Ponle un nombre al hogar');
    const extra = $('hgMs').value.split(/[,;\s]+/).map(mail).filter(Boolean);
    const bad = extra.filter(m => !isMail(m)); if (bad.length) return toast('Correo no válido: ' + bad[0]);
    const members = [...new Set([user.email, ...extra].filter(Boolean))];
    const id = uid(), doc = {name, owner: user.uid, ownerEmail: user.email || '', members, created: Date.now()};
    $('hgOk').disabled = true;
    try { await saveHogar(id, doc); }
    catch (e) {
      $('hgOk').disabled = false;
      return toast(e.code === 'permission-denied' ? 'Tu cuenta no puede crear hogares. Pide al administrador que añada tu correo en firestore.rules.' : 'No se pudo crear (' + (e.code || 'error') + ')');
    }
    list = [...list, {id, ...doc}];
    $('lgX').hidden = true; $('lgB').hidden = false;
    closeSheet(); toast(`Hogar «${name}» creado`); select(id);
  };
}
