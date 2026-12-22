// Avisos por Telegram: "Ve a revisar la lista, ya está completa" + enlace a la web.
// El token del bot se guarda en la base de datos (ajustes/telegram), protegida por las reglas,
// y no en el código de la web, que es público.
import {C, $, esc, toast, rawSheet, closeSheet, getOne, put, DEMO, MODO_PRUEBAS, data, user} from './core.js';

const MSG = 'Ve a revisar la lista, ya está completa';
const link = () => location.origin + location.pathname + '#compra';
const TOKEN_RE = /^\d{5,12}:[\w-]{30,}$/;
let cfg = null; // {token, bot, chats:[{id,name}]}

async function loadCfg() {
  if (cfg) return cfg;
  try { cfg = (await getOne(C.cfg, 'telegram')) || null; } catch (e) { cfg = null; }
  return cfg;
}
// Petición "simple" (formulario): el navegador la envía siempre, aunque luego no deje leer la respuesta.
async function tg(token, method, params) {
  if (DEMO) { // la demo no llama a Telegram: simula sus respuestas
    await new Promise(r => setTimeout(r, 400));
    if (method === 'getMe') return {username: 'casa_demo_bot'};
    if (method === 'getUpdates') return [{message: {chat: {id: 1, first_name: 'Ana'}}}, {message: {chat: {id: 2, first_name: 'Luis'}}}];
    return {message_id: 1};
  }
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {method: 'POST', body: new URLSearchParams(params || {})});
  const j = await r.json();
  if (!j.ok) { const e = new Error(j.description || 'Error de Telegram'); e.tg = true; e.code = j.error_code; throw e; }
  return j.result;
}
const isBlocked = e => e instanceof TypeError; // red caída o respuesta no legible desde la web

/* =================== ENVIAR (solo si hay algo nuevo) =================== */
// Tras cada aviso se guarda qué productos había pendientes (ajustes/telegram_aviso).
// "Nuevo" = pendiente ahora y que no estaba pendiente en el último aviso, o que se ha vuelto a apuntar después de comprarlo.
const ago = t => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'hace un momento'; if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
  return 'el ' + new Date(t).toLocaleDateString('es-ES', {day: 'numeric', month: 'short'}).replace('.', '');
};
const listNames = a => a.length <= 6 ? a.join(', ') : a.slice(0, 6).join(', ') + ` y ${a.length - 6} más`;

export async function sendSheet() {
  cfg = null; // leer siempre la configuración actual (puede haberla cambiado la otra persona)
  const c = await loadCfg();
  if (!c || !c.token || !(c.chats || []).length) return settings();
  let last = null;
  try { last = await getOne(C.cfg, 'telegram_aviso'); } catch (e) { last = null; }
  const open = Object.entries(data[C.items]).filter(([, v]) => !v.done);
  const before = new Set((last && last.ids) || []);
  const fresh = open.filter(([id, v]) => !before.has(id) || (last && (v.re || 0) > (last.at || 0))).sort((a, b) => (a[1].re || a[1].at || 0) - (b[1].re || b[1].at || 0));
  const names = fresh.map(([, v]) => v.name);
  const text = () => MSG + (names.length ? '\nNuevo: ' + listNames(names) : '') + '\n' + link();
  const since = last && last.at ? `desde el último aviso (${ago(last.at)}${last.byName ? ', ' + last.byName : ''})` : '';
  const status = !open.length ? `<div class="tgst warn"><b>La lista está vacía</b><span>No hay nada que avisar.</span></div>`
    : names.length ? `<div class="tgst ok"><b>${names.length} producto${names.length > 1 ? 's' : ''} nuevo${names.length > 1 ? 's' : ''}${since ? ' ' + esc(since) : ''}</b><span>${esc(listNames(names))}</span></div>`
    : `<div class="tgst warn"><b>No hay nada nuevo ${esc(since)}</b><span>No se enviará el aviso. Añade algo a la lista y vuelve a pulsar.</span></div>`;
  const can = names.length > 0;
  rawSheet(`<h2>Avisar por Telegram</h2>
    ${status}
    <div class="tgm"${can ? '' : ' hidden'} id="tgPrev"><b>${esc(c.bot ? '@' + c.bot : 'Tu bot')}</b><p id="tgTxt"></p></div>
    <p class="hint"${can ? '' : ' hidden'} id="tgTo">¿A quién se lo mando?</p>
    <div class="tgc" id="tgC"${can ? '' : ' hidden'}>${c.chats.map((ch, i) => `<label><input type="checkbox" data-i="${i}" checked><span>${esc(ch.name || ch.id)}</span></label>`).join('')}</div>
    ${!can && open.length ? '<button type="button" class="lnk" id="tgForce">Enviar de todos modos</button>' : ''}
    <div class="acts"><button type="button" class="cn" id="tgS">Ajustes</button><button type="button" class="cn" id="tgX">${can ? 'Cancelar' : 'Cerrar'}</button>${can ? '<button type="button" class="sv" id="tgGo">Enviar</button>' : ''}</div>`);
  const showText = () => { const t = text().split('\n'); $('tgTxt').innerHTML = t.map((l, i) => i === t.length - 1 ? `<span class="tgl">${esc(l)}</span>` : esc(l)).join('<br>'); };
  showText();
  $('tgX').onclick = closeSheet;
  $('tgS').onclick = settings;
  const doSend = async btn => {
    const to = [...document.querySelectorAll('#tgC input:checked')].map(x => c.chats[+x.dataset.i]);
    if (!to.length) return toast('Elige al menos un destinatario');
    btn.disabled = true; btn.textContent = 'Enviando…';
    let ok = 0, unsure = 0; const bad = [];
    for (const ch of to) {
      try { await tg(c.token, 'sendMessage', {chat_id: ch.id, text: text()}); ok++; }
      catch (e) { if (isBlocked(e)) unsure++; else bad.push((ch.name || ch.id) + (e.code === 403 ? ' (no ha iniciado el bot o lo ha bloqueado)' : e.code === 400 ? ' (chat no encontrado)' : e.code === 401 ? ' (token no válido)' : '')); }
    }
    // Si ha salido hacia alguien, se apunta qué había en la lista para el próximo aviso.
    if (ok || unsure) put(C.cfg, 'telegram_aviso', {at: Date.now(), ids: open.map(([id]) => id).slice(0, 500), byName: user.name || ''}).catch(() => {});
    closeSheet();
    if (bad.length) toast('No se pudo enviar a: ' + bad.join(', '));
    else if (unsure && !ok) toast('Aviso enviado, pero Telegram no ha confirmado la entrega. Comprueba que ha llegado.');
    else toast(DEMO ? 'Demo: aquí se enviaría el aviso por Telegram ✓ (no sale nada de verdad)' : `Aviso enviado por Telegram${to.length > 1 ? ' a ' + to.length + ' chats' : ''} ✓`);
  };
  if ($('tgGo')) $('tgGo').onclick = () => doSend($('tgGo'));
  if ($('tgForce')) $('tgForce').onclick = () => {
    // Sin novedades: se avisa con el mensaje de siempre, sin la línea "Nuevo".
    ['tgPrev', 'tgTo', 'tgC'].forEach(i => $(i).hidden = false); showText();
    $('tgForce').remove();
    document.querySelector('#sh .acts').insertAdjacentHTML('beforeend', '<button type="button" class="sv" id="tgGo">Enviar</button>');
    $('tgGo').onclick = () => doSend($('tgGo'));
  };
}

/* =================== AJUSTES =================== */
export async function settings() {
  const c = await loadCfg() || {token: '', bot: '', chats: []};
  let chats = [...(c.chats || [])], bot = c.bot || '';
  rawSheet(`<h2>Conectar Telegram</h2>
    ${DEMO ? '<p class="tgw">Demo: no se conecta con Telegram de verdad. Con tu propio bot, estos pasos son los mismos.</p>' : MODO_PRUEBAS ? '<p class="tgw">Estás en modo pruebas: mientras dure, cualquiera con el enlace podría leer el token del bot. Si lo configuras ahora, cuando quites el modo pruebas genera un token nuevo en @BotFather (/revoke) y vuelve a pegarlo aquí.</p>' : ''}
    <ol class="tgsteps">
      <li>En Telegram abre <b>@BotFather</b>, envía <b>/newbot</b> y sigue los pasos (nombre y usuario del bot, que acabe en «bot»).</li>
      <li>Te dará un <b>token</b> (parecido a <code>123456789:AAH…</code>). Pégalo aquí y pulsa «Comprobar».</li>
      <li>Cada persona que quiera recibir avisos abre el bot y pulsa <b>Iniciar</b>. Si queréis un grupo, añadid el bot al grupo y escribid algo en él.</li>
      <li>Pulsa <b>Buscar chats</b>, marca a quién avisar y guarda.</li>
    </ol>
    <div class="row"><input id="tgT" placeholder="Token del bot" value="${esc(c.token || '')}" autocomplete="off" spellcheck="false" aria-label="Token del bot"><button type="button" class="btn" id="tgChk">Comprobar</button></div>
    <p class="hint" id="tgInfo">${bot ? `Bot: <a href="https://t.me/${esc(bot)}" target="_blank" rel="noopener">@${esc(bot)}</a> (ábrelo y pulsa Iniciar)` : ''}</p>
    <button type="button" class="btn wide ghost" id="tgFind">Buscar chats</button>
    <div class="tgc" id="tgL"></div>
    <details class="paste" id="tgMan"><summary>Añadir un chat a mano (por su número)</summary>
      <p class="hint" id="tgManH">Abre este enlace después de escribir al bot y busca <code>"chat":{"id":</code> seguido de un número (en grupos empieza por -).</p>
      <div class="row"><input id="tgId" placeholder="Número de chat" inputmode="numeric" aria-label="Número de chat"><input id="tgNm" placeholder="Nombre (Ana, Luis…)" aria-label="Nombre del chat"><button type="button" class="btn" id="tgAdd">+</button></div>
    </details>
    <div class="acts"><button type="button" class="cn" id="tgX">Cancelar</button><button type="button" class="sv" id="tgOk">Guardar</button></div>`);
  const token = () => $('tgT').value.trim();
  const manualLink = () => { const t = token(); $('tgManH').innerHTML = t ? `Abre <a href="https://api.telegram.org/bot${encodeURIComponent(t)}/getUpdates" target="_blank" rel="noopener">este enlace</a> después de escribir al bot y busca <code>"chat":{"id":</code> seguido de un número (en grupos empieza por -).` : 'Pega primero el token.'; };
  const drawChats = () => {
    $('tgL').innerHTML = chats.length ? chats.map((ch, i) => `<label><input type="checkbox" data-i="${i}"${ch.on !== false ? ' checked' : ''}><span>${esc(ch.name || ch.id)} <small>${esc(String(ch.id))}</small></span></label>`).join('') : '';
  };
  drawChats(); manualLink();
  $('tgT').addEventListener('input', manualLink);
  $('tgL').addEventListener('change', e => { const x = e.target.closest('[data-i]'); if (x) chats[+x.dataset.i].on = x.checked; });
  $('tgX').onclick = closeSheet;
  $('tgChk').onclick = async () => {
    const t = token(); if (!TOKEN_RE.test(t)) return ($('tgInfo').textContent = 'Ese token no tiene el formato correcto: copia el texto completo que te dio @BotFather.');
    $('tgInfo').textContent = 'Comprobando…';
    try { const me = await tg(t, 'getMe'); bot = me.username || ''; $('tgInfo').innerHTML = `Bot correcto: <a href="https://t.me/${esc(bot)}" target="_blank" rel="noopener">@${esc(bot)}</a>. Ábrelo y pulsa Iniciar en cada móvil.`; }
    catch (e) {
      if (isBlocked(e)) { $('tgInfo').textContent = 'Tu navegador no puede leer la respuesta de Telegram. No pasa nada: añade los chats a mano (abajo).'; $('tgMan').open = true; }
      else $('tgInfo').textContent = e.code === 401 || e.code === 404 ? 'Telegram dice que el token no es válido.' : 'Error de Telegram: ' + e.message;
    }
  };
  $('tgFind').onclick = async () => {
    const t = token(); if (!TOKEN_RE.test(t)) return toast('Pega primero el token del bot');
    $('tgFind').disabled = true; $('tgFind').textContent = 'Buscando…';
    try {
      const ups = await tg(t, 'getUpdates', {limit: 100});
      const found = new Map();
      for (const u of ups) {
        const ch = (u.message || u.edited_message || u.channel_post || u.my_chat_member || {}).chat; if (!ch) continue;
        found.set(String(ch.id), ch.title || [ch.first_name, ch.last_name].filter(Boolean).join(' ') || ch.username || String(ch.id));
      }
      let added = 0;
      for (const [id, name] of found) if (!chats.some(c => String(c.id) === id)) { chats.push({id, name, on: true}); added++; }
      drawChats();
      toast(found.size ? (added ? `${added} chat${added > 1 ? 's' : ''} encontrado${added > 1 ? 's' : ''}` : 'No hay chats nuevos') : 'Ningún chat todavía: abre el bot, pulsa Iniciar y vuelve a buscar');
    } catch (e) {
      if (isBlocked(e)) { toast('No se pudo leer la respuesta de Telegram: añade el chat a mano'); $('tgMan').open = true; }
      else toast(e.code === 409 ? 'El bot tiene un webhook activo: añade el chat a mano' : 'Error de Telegram: ' + e.message);
    }
    $('tgFind').disabled = false; $('tgFind').textContent = 'Buscar chats';
  };
  $('tgAdd').onclick = () => {
    const id = $('tgId').value.trim(); if (!/^-?\d{3,20}$/.test(id)) return toast('El número de chat no es válido');
    if (!chats.some(c => String(c.id) === id)) chats.push({id, name: $('tgNm').value.trim().slice(0, 40) || id, on: true});
    $('tgId').value = ''; $('tgNm').value = ''; drawChats();
  };
  $('tgOk').onclick = async () => {
    const t = token(); if (!TOKEN_RE.test(t)) return toast('Falta el token del bot o no es válido');
    const on = chats.filter(c => c.on !== false).map(({id, name}) => ({id: String(id), name: String(name).slice(0, 40)}));
    if (!on.length) return toast('Marca al menos un chat (o añádelo a mano)');
    cfg = {token: t, bot, chats: on, upd: Date.now()};
    try { await put(C.cfg, 'telegram', cfg); } catch (e) { return; }
    toast('Telegram conectado ✓'); sendSheet();
  };
}
