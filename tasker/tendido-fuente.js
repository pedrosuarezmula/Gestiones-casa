/* ---------- Tasker: parte de la mañana y vigilancia de la ropa tendida ----------
 * Se ejecuta desde un JavaScriptlet de Tasker cada 15 minutos:
 *   tendido({token, chats, lat, lon, lugar, hora, web});
 * Guarda su estado en la variable global de Tasker %CasaTendido.
 */
function pedir(url) {
  const x = new XMLHttpRequest();
  x.open('GET', url, false);   // síncrono: el JavaScriptlet termina cuando acaba la función
  x.send(null);
  let j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* respuesta no JSON */ }
  if (x.status !== 200 || !j) throw new Error((j && j.description) || ('HTTP ' + x.status + ' en ' + url.split('?')[0].replace(/bot[^/]+/, 'bot…')));
  return j;
}
const qs = p => Object.entries(p).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => k + '=' + encodeURIComponent(typeof v === 'object' ? JSON.stringify(v) : v)).join('&');

function lineaDia(nombre, e) {
  const r = e.resumen;
  return `${nombre}: ${e.titulo}. ${e.detalle}${e.franja ? ` Mejor franja: ${e.franja.texto}.` : ''}\n` +
    `   ${r.tmin}–${r.tmax} °C · lluvia máx. ${r.probMax}% · humedad ${r.hum}%${r.sale ? ` · ☀️ ${r.sale}–${r.pone}` : ''}`;
}
const ICONO = {si: '✅', manana: '🕗', dentro: '🏠'};

function tendido(cfg) {
  const G = 'CasaTendido';
  const chats = (Array.isArray(cfg.chats) ? cfg.chats : String(cfg.chats || '').split(',')).map(c => String(c).trim()).filter(Boolean);
  const tg = (m, p) => pedir(`https://api.telegram.org/bot${cfg.token}/${m}?${qs(p || {})}`);
  const enviar = (texto, botones, solo) => (solo ? [solo] : chats).forEach(id => {
    try { tg('sendMessage', {chat_id: id, text: texto, disable_web_page_preview: true, reply_markup: botones ? {inline_keyboard: botones} : undefined}); }
    catch (e) { flash('Telegram: ' + e.message); }
  });

  let st = {}; try { st = JSON.parse(global(G) || '{}'); } catch (e) { st = {}; }

  const fc = pedir(`https://api.open-meteo.com/v1/forecast?latitude=${cfg.lat}&longitude=${cfg.lon}` +
    '&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,vapour_pressure_deficit' +
    '&daily=sunrise,sunset&timezone=auto&forecast_days=2');
  const local = new Date(Date.now() + (fc.utc_offset_seconds || 0) * 1000);
  const dia = local.toISOString().slice(0, 10), ahora = {h: local.getUTCHours(), min: local.getUTCMinutes()};
  if (st.dia !== dia) st = {dia, offset: st.offset || 0, informe: false, tendido: null, avisos: []};

  const dias = porDias(fc.hourly), sol = solPorDias(fc.daily), keys = Object.keys(dias).sort();
  const kM = keys[keys.indexOf(dia) + 1] || dia;
  const hoy = evaluarDia(dias[dia], ahora.h, sol[dia]), man = evaluarDia(dias[kM], null, sol[kM]), lav = lavadora(hoy, man);
  const lugar = cfg.lugar ? ' en ' + cfg.lugar : '';
  const parte = () => `🧺 ¿Tender hoy${lugar}?\n\n${ICONO[lav.estado] || ''} ${lav.titulo}\n${lav.detalle}\n\n${lineaDia('Hoy', hoy)}\n\n${lineaDia('Mañana', man)}` +
    `\n\n¿Has tendido la ropa fuera?${cfg.web ? '\n' + cfg.web + '#tiempo' : ''}`;
  const preguntar = [[{text: '🧺 Sí, he tendido', callback_data: 'si:' + dia}, {text: 'No', callback_data: 'no:' + dia}]];

  // 1. Respuestas a los botones y órdenes escritas al bot.
  let ups = [];
  try { ups = tg('getUpdates', {offset: st.offset || undefined, timeout: 0, allowed_updates: ['callback_query', 'message']}).result || []; }
  catch (e) { flash('Telegram: ' + e.message); }
  for (const u of ups) {
    st.offset = u.update_id + 1;
    const q = u.callback_query, msg = u.message;
    if (q && q.message && chats.includes(String(q.message.chat.id))) {
      const [tipo, d] = String(q.data || '').split(':'), quien = (q.from && q.from.first_name) || 'Alguien';
      let r = 'Ese aviso era de otro día.', todos = '';
      if (d === st.dia && tipo === 'si') { st.tendido = 'si'; r = 'Anotado: te aviso si cambia el tiempo.'; todos = `✅ ${quien} ha tendido la ropa. Os aviso si cambia el tiempo.`; }
      else if (d === st.dia && tipo === 'no') { st.tendido = 'no'; r = 'Vale, hoy no aviso.'; }
      else if (d === st.dia && tipo === 'rec') { st.tendido = 'recogida'; r = '¡Bien! Dejo de vigilar.'; todos = `👍 ${quien} ha recogido la ropa.`; }
      try { tg('answerCallbackQuery', {callback_query_id: q.id, text: r}); } catch (e) { /* caducada */ }
      try { tg('editMessageReplyMarkup', {chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: {inline_keyboard: []}}); } catch (e) { /* ya editado */ }
      if (todos && chats.length > 1) enviar(todos);
    } else if (msg && chats.includes(String(msg.chat.id))) {
      const t = String(msg.text || '').toLowerCase();
      if (/^\/(tiempo|parte)/.test(t)) enviar(parte(), preguntar, String(msg.chat.id));
      else if (/^\/tendido/.test(t)) { st.tendido = 'si'; enviar('✅ Anotado: os aviso si cambia el tiempo.'); }
      else if (/^\/recogid/.test(t)) { st.tendido = 'recogida'; enviar('👍 Anotado: ropa recogida.'); }
    }
  }

  // 2. Parte de la mañana (una vez al día, a partir de la hora elegida).
  const hora = Number(cfg.hora) || 8;
  if (!st.informe && ahora.h >= hora && ahora.h < 21) { enviar(parte(), preguntar); st.informe = true; }

  // 3. Con la ropa tendida, avisar de lo que cambie en las próximas 2 horas (cada aviso, una vez al día).
  if (st.tendido === 'si') {
    for (const a of vigilar(dias[dia], ahora, sol[dia])) {
      if (st.avisos.includes(a.clave)) continue;
      enviar(a.texto, [[{text: '👍 Ya la he recogido', callback_data: 'rec:' + dia}]]);
      st.avisos.push(a.clave);
    }
  }
  setGlobal(G, JSON.stringify(st));
  return st;
}
