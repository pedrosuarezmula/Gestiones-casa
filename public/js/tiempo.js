// Casa › Tiempo: previsión de hoy y mañana (Open-Meteo, sin clave) y si se puede tender fuera.
// La localidad se guarda por hogar en ajustes/tiempo.
import {C, getOne, put, hogar, $, esc, toast, rawSheet, closeSheet} from './core.js';
import {evaluarDia, lavadora, porDias, solPorDias} from './lib/tiempo.js';
import * as tasker from './tasker.js';

const API = 'https://api.open-meteo.com/v1/forecast', GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const VARS = 'temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,vapour_pressure_deficit';
let loc = null, locFor = null, fc = null, fcAt = 0, fcKey = '', ev = null, loading = false, err = '', active = false, onChange = () => {};

/* ---------- datos ---------- */
async function loadLoc() {
  if (locFor === hogar.id) return;
  locFor = hogar.id; loc = null; fc = null; ev = null; err = '';
  try { loc = await getOne(C.cfg, 'tiempo'); } catch (e) { loc = null; }
}
async function loadForecast(force) {
  if (!loc) return;
  const k = loc.lat + ',' + loc.lon;
  if (loading || (!force && fc && fcKey === k && Date.now() - fcAt < 30 * 60e3)) return;
  loading = true; err = ''; paint();
  try {
    const r = await fetch(`${API}?latitude=${loc.lat}&longitude=${loc.lon}&hourly=${VARS}&daily=sunrise,sunset&timezone=auto&forecast_days=2`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    fc = await r.json(); fcAt = Date.now(); fcKey = k; compute();
  } catch (e) { err = 'No se pudo cargar la previsión. Comprueba la conexión y pulsa «Actualizar».'; }
  loading = false; paint(); onChange();
}
function compute() {
  const dias = porDias(fc.hourly), sol = solPorDias(fc.daily), keys = Object.keys(dias).sort();
  // Hora actual en la localidad (puede no ser la del móvil).
  const local = new Date(Date.now() + (fc.utc_offset_seconds || 0) * 1000);
  const hoyKey = local.toISOString().slice(0, 10), i = Math.max(0, keys.indexOf(hoyKey));
  const kM = keys[i + 1] || keys[i];
  const hoy = evaluarDia(dias[keys[i]], local.getUTCHours(), sol[keys[i]]), man = evaluarDia(dias[kM], null, sol[kM]);
  ev = {hoy, man, lav: lavadora(hoy, man), horas: {hoy: dias[keys[i]], man: dias[keys[i + 1]] || []}, ahora: local.getUTCHours()};
}

/* ---------- pintar ---------- */
const CORTO = e => ({fuera: 'tender fuera', despacio: 'seca despacio', dentro: 'tender dentro', lluvia: 'lluvia', tarde: 'ya no seca fuera'}[e.estado] + (e.recoger ? ' (recoger pronto)' : ''));
export function summary() {
  if (!loc) return 'Elige tu localidad para ver el tiempo';
  if (!ev) return esc(loc.name) + ' · cargando previsión…';
  return `Hoy: <b>${esc(CORTO(ev.hoy))}</b> · Mañana: <b>${esc(CORTO(ev.man))}</b>`;
}
const LAV = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="2.5"/><circle cx="12" cy="13" r="5"/><path d="M9.5 13.5c1.2.8 3.8.8 5 0"/><circle cx="7.5" cy="5.5" r=".8" fill="currentColor"/><path d="M11 5.5h5"/></svg>';
function strip(horas, ahora, v) {
  const hs = horas.filter(x => +x.t.slice(11, 13) >= 7 && +x.t.slice(11, 13) <= 23);
  return `<div class="wst" role="img" aria-label="Probabilidad de lluvia por horas">${hs.map(x => {
    const H = +x.t.slice(11, 13), p = Math.round(x.prob || 0), past = ahora !== null && H < ahora, win = H >= v.desde && H < v.hasta;
    return `<div class="wh${win ? ' win' : ''}${past ? ' past' : ''}" title="${H}:00 · lluvia ${p}% · humedad ${Math.round(x.hum)}%"><i style="height:${Math.max(3, p)}%" class="${p >= 50 ? 'hi' : p >= 30 ? 'md' : ''}"></i><span>${H % 3 === 0 ? H : ''}</span></div>`;
  }).join('')}</div>`;
}
const SOL_SALE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M17 18a5 5 0 0 0-10 0M12 2v7M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M8 6l4-4 4 4"/></svg>';
const SOL_PONE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M17 18a5 5 0 0 0-10 0M12 9V2M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M16 5l-4 4-4-4"/></svg>';
function dayCard(label, e, horas, ahora) {
  const r = e.resumen;
  return `<section class="wd">
    <div class="wdh"><b>${label}</b><span>${esc(r.cielo)} · ${r.tmin}–${r.tmax} °C</span></div>
    ${r.sale ? `<div class="wsun"><span>${SOL_SALE}Sale a las <b>${esc(r.sale)}</b></span><span>${SOL_PONE}Se pone a las <b>${esc(r.pone)}</b></span></div>` : ''}
    <div class="wv ${e.estado}">${esc(e.titulo)}</div>
    <p class="wdt">${esc(e.detalle)}</p>
    ${e.franja ? `<p class="wfr">Mejor franja para tender: <b>${esc(e.franja.texto)}</b></p>` : ''}
    <div class="wn"><span><b>${r.probMax}%</b>lluvia máx.</span><span><b>${r.hum}%</b>humedad</span><span><b>${r.viento}</b>km/h viento</span>${r.mm ? `<span><b>${String(r.mm).replace('.', ',')}</b>mm</span>` : ''}</div>
    ${strip(horas, ahora, e.ventana)}
  </section>`;
}
function paint() {
  if (!active || !$('wBox')) return;
  $('wLoc').innerHTML = loc ? `<span class="wln"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>${esc(loc.name)}</span><button type="button" class="btn ghost2" id="wChg">Cambiar</button>`
    : `<button type="button" class="btn" id="wChg" style="flex:1">Elegir localidad</button>`;
  $('wChg').onclick = locSheet;
  let h = '';
  if (!loc) h = `<div class="empty"><b>¿Dónde está tu casa?</b>Elige tu localidad y la app te dirá cada día si puedes poner la lavadora y tender fuera, según la lluvia y la humedad de hoy y de mañana.</div>`;
  else if (err) h = `<div class="empty">${esc(err)}</div>`;
  else if (!ev) h = `<div class="empty">Cargando la previsión…</div>`;
  else h = `<div class="wrec ${ev.lav.estado}">${LAV}<div><b>${esc(ev.lav.titulo)}</b><span>${esc(ev.lav.detalle)}</span></div></div>
    ${dayCard('Hoy', ev.hoy, ev.horas.hoy, ev.ahora)}${dayCard('Mañana', ev.man, ev.horas.man, null)}
    <p class="wsrc">Barras: probabilidad de lluvia por horas (en verde, las horas de luz para secar). Datos de <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a> · actualizado a las ${new Date(fcAt).toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit'})} · <button type="button" class="lnk" id="wRef">Actualizar</button></p>
    <button type="button" class="btn wide ghost2 wtk" id="wTk">Avisos por Telegram con Tasker</button>`;
  if (loading && ev) h = h.replace('<button type="button" class="lnk" id="wRef">Actualizar</button>', 'actualizando…');
  $('wBox').innerHTML = h;
  if ($('wRef')) $('wRef').onclick = () => loadForecast(true);
  if ($('wTk')) $('wTk').onclick = () => tasker.sheet(loc);
}

/* ---------- elegir localidad ---------- */
function locSheet() {
  rawSheet(`<h2>¿Dónde está tu casa?</h2>
    <div class="row"><input id="wQ" type="search" placeholder="Localidad o código postal" aria-label="Buscar localidad" autocomplete="off"><button type="button" class="btn" id="wGo">Buscar</button></div>
    <div class="wres" id="wRes"></div>
    <button type="button" class="btn wide ghost2" id="wGeo">Usar mi ubicación actual</button>
    <p class="hint">Se guarda para todo el hogar.</p>
    <div class="acts"><button type="button" class="cn" id="wX">Cancelar</button></div>`);
  setTimeout(() => $('wQ').focus(), 50);
  $('wX').onclick = closeSheet;
  const choose = async (name, lat, lon) => {
    loc = {name: String(name).slice(0, 80), lat: Math.round(lat * 1e4) / 1e4, lon: Math.round(lon * 1e4) / 1e4, upd: Date.now()};
    fc = null; ev = null; closeSheet(); paint(); onChange();
    put(C.cfg, 'tiempo', loc).catch(() => toast('No se pudo guardar la localidad'));
    loadForecast(true);
  };
  const search = async () => {
    const q = $('wQ').value.trim(); if (q.length < 2) return;
    $('wRes').innerHTML = '<p class="hint">Buscando…</p>';
    try {
      const j = await (await fetch(`${GEO}?name=${encodeURIComponent(q)}&count=8&language=es`)).json();
      const rs = j.results || [];
      $('wRes').innerHTML = rs.length ? rs.map((r, i) => `<button type="button" class="hgi" data-i="${i}"><b>${esc(r.name)}</b><span>${esc([r.admin2, r.admin1, r.country].filter(Boolean).join(', '))}</span></button>`).join('')
        : '<p class="hint">No se ha encontrado. Prueba con otro nombre o el código postal.</p>';
      $('wRes').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; const r = rs[+b.dataset.i]; choose(r.name + (r.admin1 ? ', ' + r.admin1 : ''), r.latitude, r.longitude); };
    } catch (e) { $('wRes').innerHTML = '<p class="hint">No se pudo buscar. Comprueba la conexión.</p>'; }
  };
  $('wGo').onclick = search;
  $('wQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); search(); } });
  $('wGeo').onclick = () => {
    if (!navigator.geolocation) return toast('Este navegador no da la ubicación');
    $('wGeo').textContent = 'Buscando tu ubicación…';
    navigator.geolocation.getCurrentPosition(p => choose('Mi ubicación', p.coords.latitude, p.coords.longitude),
      () => { $('wGeo').textContent = 'Usar mi ubicación actual'; toast('No se pudo obtener la ubicación: búscala por nombre'); }, {timeout: 10000, maximumAge: 600000});
  };
}

/* ---------- ciclo de vida ---------- */
export async function show(on) {
  active = on; if (!on) return;
  const nuevo = locFor !== hogar.id;
  if (nuevo) { await loadLoc(); onChange(); }
  paint();
  if (loc) loadForecast(false);
}
export function init(cb) { onChange = cb; }
