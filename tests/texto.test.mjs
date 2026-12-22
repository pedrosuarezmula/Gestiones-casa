import {test} from 'node:test';
import assert from 'node:assert/strict';
import {norm, key, clean, esc, guess} from '../public/js/lib/texto.js';
import {parseAmount} from '../public/js/lib/cantidad.js';

test('normalizar texto', () => {
  assert.equal(norm('  Plátanos   de Canarias '), 'platanos de canarias');
  assert.equal(key('Leche entera (1 L)'), 'leche-entera-1-l');
  assert.equal(clean('  pan   de molde '), 'Pan de molde');
});

test('escapar HTML de los datos', () => {
  assert.equal(esc('<img src=x onerror="a">'), '&lt;img src=x onerror=&quot;a&quot;&gt;');
});

test('adivinar el pasillo de un producto', () => {
  assert.equal(guess('Huevos camperos'), 'lacteo');
  assert.equal(guess('Tomates'), 'fruta');
  assert.equal(guess('Tomate frito'), 'despensa', 'gana la coincidencia más larga');
  assert.equal(guess('Leche de avena'), 'bebida');
  assert.equal(guess('Papel higiénico'), 'higiene');
  assert.equal(guess('Pilas AA'), 'limpieza');
  assert.equal(guess('Regalo cumpleaños'), 'otros');
});

test('cantidades de la lista para la despensa', () => {
  assert.deepEqual(parseAmount('2'), {n: 2, unit: 'ud'});
  assert.deepEqual(parseAmount('1 kg'), {n: 1, unit: 'kg'});
  assert.deepEqual(parseAmount('1,5 litros'), {n: 1.5, unit: 'l'});
  assert.deepEqual(parseAmount('500 ml'), {n: 0.5, unit: 'l'});
  assert.deepEqual(parseAmount('3 latas'), {n: 3, unit: 'lata'});
  assert.deepEqual(parseAmount(''), {n: 1, unit: 'ud'});
  assert.deepEqual(parseAmount('unos cuantos'), {n: 1, unit: 'ud'});
});
