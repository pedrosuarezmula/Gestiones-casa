import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluarDia, lavadora, porDias, horasDeLuz, solPorDias, vigilar} from '../public/js/lib/tiempo.js';

// Día sintético: f(hora) devuelve los valores de esa hora.
const dia = f => Array.from({length: 24}, (_, h) => ({t: `2026-12-22T${String(h).padStart(2, '0')}:00`, temp: 14, hum: 55, prob: 0, mm: 0, viento: 10, vpd: 1.0, code: 1, ...f(h)}));

test('día seco y templado: tender fuera, con franja', () => {
  const r = evaluarDia(dia(() => ({})));
  assert.equal(r.estado, 'fuera');
  assert.equal(r.franja.texto, '09:00–19:00');
  assert.equal(r.resumen.probMax, 0);
});

test('lluvia por la tarde dentro de la ventana: tender dentro y a qué hora llueve', () => {
  const r = evaluarDia(dia(h => h >= 15 ? {prob: 70, mm: 1.2, code: 61} : {}));
  assert.equal(r.estado, 'lluvia');
  assert.match(r.detalle, /15:00/);
});

test('lluvia por la noche: se puede tender, pero hay que recoger antes', () => {
  const r = evaluarDia(dia(h => h >= 21 ? {prob: 80, mm: 2, code: 63} : {}));
  assert.equal(r.estado, 'lluvia');
  assert.equal(r.recoger, true);
  assert.match(r.detalle, /antes de las 21:00/);
});

test('mucha humedad sin lluvia: dentro', () => {
  assert.equal(evaluarDia(dia(() => ({hum: 92, vpd: 0.1}))).estado, 'dentro');
});

test('fresco y algo húmedo: fuera pero despacio, y avisa de lluvia posible', () => {
  const r = evaluarDia(dia(h => ({temp: 9, hum: 75, vpd: 0.4, prob: h === 12 ? 35 : 5})));
  assert.equal(r.estado, 'despacio');
  assert.match(r.detalle, /35%/);
});

test('hoy a última hora: ya no da tiempo, y avisa si llueve por la noche', () => {
  const r = evaluarDia(dia(h => h >= 22 ? {prob: 60} : {}), 17);
  assert.equal(r.estado, 'tarde');
  assert.match(r.detalle, /22:00/);
});

test('hoy por la tarde con buen tiempo todavía: cuenta solo las horas que quedan', () => {
  const r = evaluarDia(dia(h => h < 12 ? {prob: 90, mm: 3} : {}), 12);
  assert.equal(r.estado, 'fuera', 'la lluvia de la mañana ya pasó');
  assert.equal(r.franja.desde, 13);
});

test('recomendación de lavadora', () => {
  const bueno = evaluarDia(dia(() => ({}))), lluvia = evaluarDia(dia(() => ({prob: 90, mm: 4, code: 63}))), humedo = evaluarDia(dia(() => ({hum: 95, vpd: 0.05})));
  assert.equal(lavadora(bueno, lluvia).estado, 'si');
  assert.equal(lavadora(lluvia, bueno).estado, 'manana');
  assert.equal(lavadora(humedo, lluvia).estado, 'dentro');
});

test('convierte la respuesta de Open-Meteo en días', () => {
  const d = porDias({time: ['2026-12-22T23:00', '2026-12-23T00:00'], temperature_2m: [5, 4], relative_humidity_2m: [80, 85], precipitation_probability: [10, 20],
    precipitation: [0, 0], wind_speed_10m: [5, 6], vapour_pressure_deficit: [0.2, 0.1], weather_code: [3, 3]});
  assert.deepEqual(Object.keys(d), ['2026-12-22', '2026-12-23']);
  assert.equal(d['2026-12-23'][0].hum, 85);
});

test('lluvia solo por la noche: la lavadora hoy, recogiendo antes', () => {
  const noche = evaluarDia(dia(h => h >= 21 ? {prob: 80, mm: 2} : {})), bueno = evaluarDia(dia(() => ({})));
  const r = lavadora(noche, bueno);
  assert.equal(r.estado, 'si');
  assert.match(r.detalle, /entre las 09:00 y las 19:00 y recógela antes de las 21:00/);
});

test('la luz del día recorta la ventana de secado', () => {
  assert.deepEqual(horasDeLuz({sale: '08:35', pone: '17:51'}), {desde: 10, hasta: 18});
  assert.deepEqual(horasDeLuz({sale: '06:40', pone: '21:30'}), {desde: 9, hasta: 19});
  assert.deepEqual(horasDeLuz(null), {desde: 9, hasta: 19});
  const r = evaluarDia(dia(() => ({})), null, {sale: '08:35', pone: '17:51'});
  assert.equal(r.franja.texto, '10:00–18:00');
  assert.equal(r.resumen.pone, '17:51');
});

test('sol por días desde Open-Meteo', () => {
  assert.deepEqual(solPorDias({time: ['2026-12-22'], sunrise: ['2026-12-22T08:35'], sunset: ['2026-12-22T17:51']}), {'2026-12-22': {sale: '08:35', pone: '17:51'}});
});

test('vigilar la ropa tendida: lluvia, viento, humedad y puesta de sol', () => {
  const claves = (f, ahora, sol) => vigilar(dia(f), ahora, sol).map(a => a.clave);
  assert.deepEqual(claves(() => ({}), {h: 11, min: 0}), []);
  const ll = vigilar(dia(h => h >= 13 ? {prob: 70, mm: 1} : {}), {h: 11, min: 10});
  assert.equal(ll[0].clave, 'lluvia'); assert.match(ll[0].texto, /13:00/);
  assert.match(vigilar(dia(h => h >= 11 ? {prob: 70, mm: 1} : {}), {h: 11, min: 10})[0].texto, /empezando/);
  assert.deepEqual(claves(h => h === 12 ? {rachas: 62} : {}, {h: 11, min: 0}), ['viento']);
  assert.deepEqual(claves(h => h >= 12 ? {hum: 93} : {}, {h: 11, min: 0}), ['humedad']);
  assert.deepEqual(claves(() => ({}), {h: 17, min: 15}, {pone: '17:51'}), ['sol']);
  assert.deepEqual(claves(() => ({}), {h: 16, min: 0}, {pone: '17:51'}), []);
});
