// Lector de tickets: los textos de `fixtures/` son la salida real de Tesseract.js
// sobre fotos de tickets de tiendas ficticias (torcidas, con sombra y ruido).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseTicket} from '../public/js/lib/ticket.js';

const fx = name => readFileSync(new URL(`./fixtures/ticket-${name}.txt`, import.meta.url), 'utf8');
const sum = t => Math.round(t.items.reduce((a, i) => a + i.price, 0) * 100) / 100;
const names = t => t.items.map(i => i.name);

test('formato con cabecera de columnas y producto a peso en la línea siguiente', () => {
  const t = parseTicket(fx('puerto'));
  assert.equal(t.store, 'Supermercados el puerto');
  assert.equal(t.date, '2026-12-11');
  assert.equal(t.total, 12.58);
  assert.deepEqual(names(t), ['Leche entera', 'Huevos l', 'Pan barra', 'Tomate frito', 'Platano', 'Detergente liquido', 'Yogur natural x6']);
  const platano = t.items.find(i => i.name === 'Platano');
  assert.equal(platano.price, 1.69, 'usa el importe, no el precio por kilo');
  assert.equal(platano.qty, '0,850 kg');
  assert.equal(t.items.find(i => i.name === 'Pan barra').qty, '2');
  assert.equal(sum(t), t.total, 'la suma de las líneas cuadra con el total');
});

test('formato con letra de IVA al final, precio por kilo y descuento', () => {
  const t = parseTicket(fx('frescolisto'));
  assert.equal(t.date, '2026-12-05', 'fecha con puntos al final del ticket');
  assert.equal(t.total, 12.46);
  const manzana = t.items.find(i => i.name === 'Manzana golden');
  assert.equal(manzana.price, 2.10, 'el precio por kilo de la línea siguiente no pisa el importe');
  assert.equal(manzana.qty, '1,050 kg');
  const dto = t.items.find(i => /descuento/i.test(i.name));
  assert.equal(dto.price, -0.5);
  assert.equal(sum(t), t.total);
});

test('formato con "2 x 0,79" ANTES del producto', () => {
  const t = parseTicket(fx('esquina'));
  assert.equal(t.store, 'Ultramarinos la esquina');
  assert.equal(t.date, '2026-12-02', 'año de dos cifras');
  assert.equal(t.total, 19.92, 'TOTAL A PAGAR, no SUBTOTAL ni EFECTIVO');
  assert.equal(t.items.find(i => i.name === 'Cerveza lata').qty, '2', 'la multiplicación va al producto con el que cuadra');
  assert.equal(t.items.find(i => i.name === 'Aceite oliva virgen').qty, '');
  assert.ok(!names(t).some(n => /efectivo|cambio|gracias|subtotal/i.test(n)), 'no mete líneas de pago');
  assert.equal(sum(t), t.total);
});

test('categorías de los productos leídos', () => {
  const cats = Object.fromEntries(parseTicket(fx('esquina')).items.map(i => [i.name, i.cat]));
  assert.equal(cats['Papel higienico 12r'], 'higiene');
  assert.equal(cats['Cerveza lata'], 'bebida');
  assert.equal(cats['Arroz redondo 1kg'], 'despensa');
});

test('reconoce cadenas conocidas por su nombre', () => {
  assert.equal(parseTicket('LIDL SUPERMERCADOS\n01/02/2026\nLeche 0,89\nTOTAL 0,89').store, 'Lidl');
});

test('corrige errores típicos del OCR en los números', () => {
  const t = parseTicket('TIENDA\n01/02/2026\nLeche entera 0,8O\nPan 1, 20\nTOTAL 2,O0');
  assert.deepEqual(t.items.map(i => i.price), [0.8, 1.2]);
  assert.equal(t.total, 2);
});

test('texto sin productos no rompe', () => {
  assert.deepEqual(parseTicket(''), {store: '', date: '', total: 0, items: []});
});
