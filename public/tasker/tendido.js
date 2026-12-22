// GENERADO por scripts/tasker.mjs: no lo edites a mano.
// Uso en Tasker (JavaScriptlet): tendido({token, chats, lat, lon, lugar, hora, web});

// ¿Se puede tender fuera? Decide con la previsión por horas de Open-Meteo.
// Sin dependencias del navegador: se prueba con `node --test`.
//
// hora: {t: 'YYYY-MM-DDTHH:MM' (hora local), temp °C, hum %, prob % lluvia, mm, viento km/h, vpd kPa, code}
// El vpd (déficit de presión de vapor) mide lo "sediento" que está el aire: cuanto más alto, antes se seca la ropa.

const SECADO = {desde: 9, hasta: 19};  // horas útiles para secar fuera (se recortan con la luz del día)
const NOCHE = 23;                     // la ropa tendida se queda fuera: se mira la lluvia hasta esta hora
const LLUVIA_PROB = 50, LLUVIA_MM = 0.3, DUDA_PROB = 30;

const h = x => +String(x.t).slice(11, 13);
const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
const r1 = n => Math.round(n * 10) / 10;
const hh = n => String(n).padStart(2, '0') + ':00';

const DESCRIPCION = code =>
  code === 0 ? 'Despejado' : code <= 2 ? 'Poco nuboso' : code === 3 ? 'Nublado' : code <= 48 ? 'Niebla'
  : code <= 57 ? 'Llovizna' : code <= 67 ? 'Lluvia' : code <= 77 ? 'Nieve' : code <= 82 ? 'Chubascos' : code <= 86 ? 'Chubascos de nieve' : 'Tormenta';
const llueve = x => (x.prob ?? 0) >= LLUVIA_PROB || (x.mm ?? 0) >= LLUVIA_MM || (x.code >= 51 && x.code <= 99 && (x.prob ?? 0) >= 35);

// Tramo más largo de horas buenas (sin lluvia probable y sin humedad alta) dentro de la ventana.
function mejorFranja(ventana) {
  let best = null, cur = null;
  for (const x of ventana) {
    const ok = (x.prob ?? 0) < 20 && (x.mm ?? 0) < 0.1 && (x.hum ?? 100) < 85;
    if (ok) { cur = cur ? {...cur, hasta: h(x) + 1, n: cur.n + 1} : {desde: h(x), hasta: h(x) + 1, n: 1}; if (!best || cur.n > best.n) best = cur; }
    else cur = null;
  }
  return best && best.n >= 2 ? {desde: best.desde, hasta: best.hasta, texto: `${hh(best.desde)}–${hh(best.hasta)}`} : null;
}

/**
 * Evalúa un día. horas = todas las horas de ese día; ahora = hora actual (solo para hoy, si no, null).
 * Devuelve {estado, titulo, detalle, franja, resumen}. estado: 'fuera' | 'despacio' | 'dentro' | 'lluvia' | 'tarde'
 */
function evaluar(horas, ahora = null, sol = null) {
  const luz = horasDeLuz(sol);
  const desde = Math.max(luz.desde, ahora === null ? 0 : ahora + 1);
  const ventana = horas.filter(x => h(x) >= desde && h(x) < luz.hasta);
  const hastaNoche = horas.filter(x => h(x) >= desde && h(x) <= NOCHE);
  const diurnas = horas.filter(x => h(x) >= luz.desde && h(x) < luz.hasta);
  const base = diurnas.length ? diurnas : horas;
  const resumen = {
    tmax: Math.round(Math.max(...horas.map(x => x.temp))), tmin: Math.round(Math.min(...horas.map(x => x.temp))),
    probMax: Math.round(Math.max(0, ...horas.map(x => x.prob ?? 0))), mm: r1(horas.reduce((s, x) => s + (x.mm ?? 0), 0)),
    hum: Math.round(avg(base.map(x => x.hum))), viento: Math.round(avg(base.map(x => x.viento ?? 0))),
    cielo: DESCRIPCION((horas.find(x => h(x) === 13) || horas[Math.floor(horas.length / 2)] || {code: 0}).code),
    sale: sol?.sale || '', pone: sol?.pone || ''
  };
  const franja = mejorFranja(ventana);
  // Hoy, a última hora: ya no da tiempo a secar fuera.
  if (ventana.length < 3) {
    const lluviaNoche = horas.filter(x => ahora !== null && h(x) > ahora && h(x) <= NOCHE).find(llueve);
    return {estado: 'tarde', titulo: 'Hoy ya no da tiempo a secar fuera',
      detalle: lluviaNoche ? `Y va a llover desde las ${hh(h(lluviaNoche))}: si tienes ropa fuera, recógela.` : 'Si la pones ahora, tiéndela dentro.', franja: null, resumen};
  }
  const lluvia = hastaNoche.find(llueve);
  if (lluvia) {
    const enVentana = h(lluvia) < SECADO.hasta;
    return {estado: 'lluvia', titulo: enVentana ? 'Va a llover: tiende dentro' : 'Lluvia por la tarde-noche',
      detalle: enVentana ? `Lluvia probable desde las ${hh(h(lluvia))} (${Math.round(lluvia.prob ?? 0)}%).`
        : `Puedes tender fuera, pero recógela antes de las ${hh(h(lluvia))}: después llueve (${Math.round(lluvia.prob ?? 0)}%).`,
      franja: enVentana ? null : franja, resumen, lluviaDesde: h(lluvia), recoger: !enVentana};
  }
  const hum = avg(ventana.map(x => x.hum)), vpd = avg(ventana.map(x => x.vpd ?? 0)), temp = avg(ventana.map(x => x.temp));
  const duda = Math.max(0, ...ventana.map(x => x.prob ?? 0));
  if (hum >= 85 || vpd < 0.25) return {estado: 'dentro', titulo: 'Mucha humedad: mejor dentro', detalle: `Humedad media del ${Math.round(hum)}%: fuera apenas secará.`, franja: null, resumen};
  const aviso = duda >= DUDA_PROB ? ` Ojo: hasta un ${Math.round(duda)}% de probabilidad de lluvia.` : '';
  if (vpd >= 0.8 && temp >= 12 && hum < 70) return {estado: 'fuera', titulo: 'Buen día para tender fuera', detalle: `Aire seco (humedad ${Math.round(hum)}%) y ${Math.round(temp)} °C de media.${aviso}`, franja, resumen};
  return {estado: 'despacio', titulo: 'Se puede tender fuera, pero secará despacio', detalle: `Humedad media del ${Math.round(hum)}% y ${Math.round(temp)} °C.${aviso || ' Si la necesitas pronto, mejor dentro.'}`, franja, resumen};
}

function evaluarDia(horas, ahora = null, sol = null) {
  return {...evaluar(horas, ahora, sol), ventana: horasDeLuz(sol)};
}

/** Horas útiles para secar: de 9 a 19, recortadas por la salida y la puesta de sol ('HH:MM'). */
function horasDeLuz(sol) {
  const min = t => { const m = /(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const sale = min(sol?.sale), pone = min(sol?.pone);
  return {desde: sale === null ? SECADO.desde : Math.max(SECADO.desde, Math.ceil((sale + 60) / 60)),
    hasta: pone === null ? SECADO.hasta : Math.min(SECADO.hasta, Math.round(pone / 60))};
}

/** Salida y puesta de sol por día a partir de `daily` de Open-Meteo: {fecha: {sale:'HH:MM', pone:'HH:MM'}}. */
function solPorDias(daily) {
  const out = {};
  (daily?.time || []).forEach((d, i) => { out[d] = {sale: String(daily.sunrise?.[i] || '').slice(11, 16), pone: String(daily.sunset?.[i] || '').slice(11, 16)}; });
  return out;
}

/** Recomendación de lavadora con la evaluación de hoy y de mañana. */
function lavadora(hoy, manana) {
  const entre = f => f ? `, mejor entre las ${hh(f.desde)} y las ${hh(f.hasta)}` : '';
  const okMan = manana.estado === 'fuera' || manana.estado === 'despacio' || (manana.estado === 'lluvia' && manana.recoger);
  if (hoy.estado === 'fuera') return {estado: 'si', titulo: 'Pon la lavadora hoy', detalle: `Tiéndela fuera${entre(hoy.franja)}.`};
  if (hoy.estado === 'lluvia' && hoy.recoger) return {estado: 'si', titulo: 'Puedes poner la lavadora hoy', detalle: `Tiéndela fuera${entre(hoy.franja)} y recógela antes de las ${hh(hoy.lluviaDesde)}.`};
  if (okMan && (hoy.estado !== 'despacio' || manana.estado === 'fuera'))
    return {estado: 'manana', titulo: 'Mejor ponla mañana por la mañana', detalle: `Mañana: ${manana.titulo.toLowerCase()}${entre(manana.franja)}.`};
  if (hoy.estado === 'despacio') return {estado: 'si', titulo: 'Puedes poner la lavadora hoy', detalle: `Secará fuera, aunque despacio${entre(hoy.franja)}.`};
  return {estado: 'dentro', titulo: 'Si pones lavadora, tiende dentro', detalle: 'Ni hoy ni mañana hace buen tiempo para secar fuera.'};
}

/** Convierte la respuesta de Open-Meteo (hourly) en días {fecha: [horas]}. */
function porDias(hourly) {
  const dias = {};
  hourly.time.forEach((t, i) => {
    (dias[t.slice(0, 10)] ??= []).push({t, temp: hourly.temperature_2m[i], hum: hourly.relative_humidity_2m[i], prob: hourly.precipitation_probability?.[i] ?? 0,
      mm: hourly.precipitation?.[i] ?? 0, viento: hourly.wind_speed_10m?.[i] ?? 0, vpd: hourly.vapour_pressure_deficit?.[i] ?? 0, code: hourly.weather_code?.[i] ?? 0, rachas: hourly.wind_gusts_10m?.[i] ?? 0});
  });
  return dias;
}

/**
 * Con la ropa tendida: qué cambia en las próximas 2 horas. Devuelve avisos [{clave, texto}];
 * cada clave se avisa una sola vez al día (lo controla quien llama).
 * horas = horas de hoy; ahora = {h, min}; sol = {sale, pone}.
 */
function vigilar(horas, ahora, sol = null) {
  const prox = horas.filter(x => h(x) >= ahora.h && h(x) <= ahora.h + 2), out = [];
  const lluvia = prox.find(llueve);
  if (lluvia) out.push({clave: 'lluvia', texto: h(lluvia) === ahora.h
    ? `🌧️ Está empezando a llover (${Math.round(lluvia.prob ?? 0)}%). ¡Recoge la ropa!`
    : `🌧️ Va a llover hacia las ${hh(h(lluvia))} (${Math.round(lluvia.prob ?? 0)}%). Recoge la ropa antes.`});
  const viento = prox.find(x => (x.rachas ?? 0) >= 50);
  if (viento) out.push({clave: 'viento', texto: `💨 Rachas de hasta ${Math.round(viento.rachas)} km/h hacia las ${hh(h(viento))}: sujeta bien la ropa o recógela.`});
  const humeda = !lluvia && prox.find(x => (x.hum ?? 0) >= 90);
  if (humeda) out.push({clave: 'humedad', texto: `💧 La humedad sube al ${Math.round(humeda.hum)}% hacia las ${hh(h(humeda))}: fuera ya no secará más.`});
  const m = /(\d{1,2}):(\d{2})/.exec(sol?.pone || '');
  if (m) {
    const falta = (+m[1] * 60 + +m[2]) - (ahora.h * 60 + ahora.min);
    if (falta <= 45 && falta > -60) out.push({clave: 'sol', texto: `🌇 El sol se pone a las ${sol.pone}: con la noche sube la humedad. Buen momento para recoger la ropa.`});
  }
  return out;
}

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
