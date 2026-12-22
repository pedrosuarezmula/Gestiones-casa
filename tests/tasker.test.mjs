// Simula Tasker (global/setGlobal/flash), Telegram y Open-Meteo para probar el script de tendido.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {generar} from '../scripts/tasker.mjs';

const SCRIPT = readFileSync(new URL('../public/tasker/tendido.js', import.meta.url), 'utf8');

function prevision(f) {  // f(h) -> valores de esa hora (hoy); mañana, día seco
  const time = [], o = {temperature_2m: [], relative_humidity_2m: [], precipitation_probability: [], precipitation: [], weather_code: [], wind_speed_10m: [], wind_gusts_10m: [], vapour_pressure_deficit: []};
  for (const d of ['2026-12-22', '2026-12-23']) for (let h = 0; h < 24; h++) {
    const v = {temp: 14, hum: 55, prob: 0, mm: 0, code: 1, viento: 10, rachas: 20, vpd: 1, ...(d === '2026-12-22' ? f(h) : {})};
    time.push(`${d}T${String(h).padStart(2, '0')}:00`);
    o.temperature_2m.push(v.temp); o.relative_humidity_2m.push(v.hum); o.precipitation_probability.push(v.prob); o.precipitation.push(v.mm);
    o.weather_code.push(v.code); o.wind_speed_10m.push(v.viento); o.wind_gusts_10m.push(v.rachas); o.vapour_pressure_deficit.push(v.vpd);
  }
  return {utc_offset_seconds: 3600, hourly: {time, ...o}, daily: {time: ['2026-12-22', '2026-12-23'], sunrise: ['2026-12-22T08:35', '2026-12-23T08:36'], sunset: ['2026-12-22T17:51', '2026-12-23T17:52']}};
}

function telefono(f) {
  const vars = {}, enviados = [], pendientes = [], llamadas = [];
  let reloj = 0, upd = 100;
  const ctx = {
    global: k => vars[k] ?? '', setGlobal: (k, v) => { vars[k] = v; }, flash: m => { throw new Error('flash: ' + m); },
    Date: class extends Date { constructor(...a) { super(...(a.length ? a : [reloj])); } static now() { return reloj; } },
    XMLHttpRequest: class {
      open(m, url) { this.url = url; }
      send() {
        const u = new URL(this.url), p = Object.fromEntries(u.searchParams), met = u.pathname.split('/').pop();
        llamadas.push(met); this.status = 200;
        let r;
        if (u.host === 'api.open-meteo.com') r = prevision(f);
        else if (met === 'getUpdates') { const off = +(p.offset || 0); r = {ok: true, result: pendientes.filter(x => x.update_id >= off)}; }
        else if (met === 'sendMessage') { enviados.push({chat: p.chat_id, text: p.text, botones: p.reply_markup ? JSON.parse(p.reply_markup).inline_keyboard.flat().map(b => b.callback_data) : []}); r = {ok: true, result: {}}; }
        else r = {ok: true, result: true};
        this.responseText = JSON.stringify(r);
      }
    }
  };
  vm.createContext(ctx); vm.runInContext(SCRIPT, ctx);
  const cfg = {token: '123:ABC', chats: ['11', '22'], lat: 37.98, lon: -1.13, lugar: 'Murcia', hora: 8, web: 'https://casa.web.app/'};
  return {
    vars, enviados, llamadas,
    a: hhmm => { reloj = Date.parse(`2026-12-22T${hhmm}:00+01:00`); return ctx.tendido(cfg); },
    pulsa: (chat, data) => pendientes.push({update_id: upd++, callback_query: {id: 'q' + upd, data, from: {first_name: 'Ana'}, message: {chat: {id: +chat}, message_id: 5}}}),
    escribe: (chat, text) => pendientes.push({update_id: upd++, message: {chat: {id: +chat}, text}})
  };
}

test('el script generado está al día con la lógica de la app', () => {
  assert.equal(SCRIPT, generar(), 'ejecuta: npm run tasker');
});

test('antes de la hora no manda nada; a las 8 manda el parte con la pregunta a los dos chats, una sola vez', () => {
  const t = telefono(() => ({}));
  t.a('07:30'); assert.equal(t.enviados.length, 0);
  t.a('08:00'); t.a('08:15');
  assert.equal(t.enviados.length, 2);
  assert.match(t.enviados[0].text, /Tender hoy en Murcia/);
  assert.match(t.enviados[0].text, /☀️ 08:35–17:51/);
  assert.match(t.enviados[0].text, /¿Has tendido la ropa fuera\?/);
  assert.deepEqual(t.enviados[0].botones, ['si:2026-12-22', 'no:2026-12-22']);
});

test('si dice que sí: avisa de la lluvia una vez y deja de vigilar al recogerla', () => {
  const t = telefono(h => h >= 14 ? {prob: 80, mm: 2, code: 63} : {});
  t.a('08:00'); t.pulsa('11', 'si:2026-12-22'); t.a('08:15');
  assert.equal(t.vars.CasaTendido && JSON.parse(t.vars.CasaTendido).tendido, 'si');
  assert.match(t.enviados.at(-1).text, /Ana ha tendido/);
  const n = t.enviados.length;
  t.a('11:00'); assert.equal(t.enviados.length, n, 'a las 11 la lluvia (14h) aún queda a más de 2 horas');
  t.a('12:00'); assert.equal(t.enviados.length, n + 2);
  assert.match(t.enviados.at(-1).text, /Va a llover hacia las 14:00/);
  assert.deepEqual(t.enviados.at(-1).botones, ['rec:2026-12-22']);
  t.a('12:15'); assert.equal(t.enviados.length, n + 2, 'no repite el mismo aviso');
  t.pulsa('22', 'rec:2026-12-22'); t.a('12:30');
  assert.equal(JSON.parse(t.vars.CasaTendido).tendido, 'recogida');
  const m = t.enviados.length; t.a('17:15'); assert.equal(t.enviados.length, m, 'recogida: sin más avisos');
});

test('si dice que no: no avisa aunque llueva ni al ponerse el sol', () => {
  const t = telefono(h => h >= 12 ? {prob: 80, mm: 2} : {});
  t.a('08:00'); t.pulsa('22', 'no:2026-12-22'); t.a('08:15');
  const n = t.enviados.length; t.a('11:00'); t.a('17:15');
  assert.equal(t.enviados.length, n);
});

test('sin lluvia: avisa al acercarse la puesta de sol', () => {
  const t = telefono(() => ({}));
  t.a('08:00'); t.pulsa('11', 'si:2026-12-22'); t.a('10:00');
  const n = t.enviados.length; t.a('17:15');
  assert.match(t.enviados.at(-1).text, /El sol se pone a las 17:51/);
  assert.equal(t.enviados.length, n + 2);
});

test('al día siguiente empieza de cero; un botón de ayer no cuenta; /tiempo manda el parte solo a quien lo pide', () => {
  const t = telefono(() => ({}));
  t.a('08:00'); t.pulsa('11', 'si:2026-12-21'); t.a('09:00');
  assert.equal(JSON.parse(t.vars.CasaTendido).tendido, null);
  t.escribe('22', '/tiempo'); const n = t.enviados.length; t.a('09:15');
  assert.equal(t.enviados.length, n + 1); assert.equal(t.enviados.at(-1).chat, '22');
  t.vars.CasaTendido = JSON.stringify({...JSON.parse(t.vars.CasaTendido), dia: '2026-12-21', tendido: 'si', informe: true});
  t.a('09:30'); const st = JSON.parse(t.vars.CasaTendido);
  assert.equal(st.dia, '2026-12-22'); assert.equal(st.tendido, null); assert.equal(st.informe, true, 'el parte de hoy se vuelve a mandar');
});
