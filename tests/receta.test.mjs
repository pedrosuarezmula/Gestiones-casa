import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseIng, ingText, qtyText, baseName, separar} from '../public/js/lib/receta.js';

test('ingredientes: cantidad, unidad y nombre', () => {
  assert.deepEqual(parseIng('200 g de harina'), {qty: 200, unit: 'g', name: 'harina'});
  assert.deepEqual(parseIng('2 huevos'), {qty: 2, unit: '', name: 'huevos'});
  assert.deepEqual(parseIng('- 1 cucharada de pimentón'), {qty: 1, unit: 'cucharada', name: 'pimentón'});
  assert.deepEqual(parseIng('½ cucharadita de sal'), {qty: 0.5, unit: 'cucharadita', name: 'sal'});
  assert.deepEqual(parseIng('1 1/2 tazas de leche'), {qty: 1.5, unit: 'tazas', name: 'leche'});
  assert.deepEqual(parseIng('Sal al gusto'), {qty: 0, unit: '', name: 'Sal al gusto'});
  assert.equal(parseIng('   '), null);
});

test('ingredientes: texto y raciones', () => {
  const i = {qty: 200, unit: 'g', name: 'harina'};
  assert.equal(ingText(i), '200 g de harina');
  assert.equal(ingText(i, 1.5), '300 g de harina');
  assert.equal(qtyText({qty: 1, unit: 'ud', name: 'cebolla'}, 1.25), '1,25');
  assert.equal(baseName('patatas (en láminas finas)'), 'patatas');
  assert.equal(baseName('Nuez moscada al gusto'), 'Nuez moscada');
});

test('separar: receta con apartados', () => {
  const r = separar(`Lentejas de la abuela
Para 4 personas. Preparación: 10 min. Cocción: 45 min
Ingredientes:
- 300 g de lentejas pardinas
- 1 chorizo
- Sal al gusto
Elaboración:
1. Pon las lentejas en remojo.
2. Sofríe la verdura y añade el chorizo.
3. Cuece todo 45 minutos.`);
  assert.equal(r.name, 'Lentejas de la abuela');
  assert.equal(r.servings, 4);
  assert.equal(r.prep, 10);
  assert.equal(r.cook, 45);
  assert.deepEqual(r.ings.map(i => i.name), ['lentejas pardinas', 'chorizo', 'Sal al gusto']);
  assert.deepEqual(r.steps, ['Pon las lentejas en remojo.', 'Sofríe la verdura y añade el chorizo.', 'Cuece todo 45 minutos.']);
});

test('separar: copiada de una web, con líneas partidas y "horno a 180 ºC"', () => {
  const r = separar(`Bizcocho de yogur esponjoso
Tiempo total: 1 h 10 min
Raciones: 8
INGREDIENTES
1 yogur natural
3 huevos
PREPARACIÓN
Precalienta el horno a 180 ºC.
Bate los huevos con el azúcar hasta que
blanqueen.
Hornea 40 minutos.`);
  assert.equal(r.servings, 8);
  assert.equal(r.cook, 0, 'los 180 ºC del horno no son minutos');
  assert.equal(r.prep, 70, 'el tiempo total (1 h 10 min) va a preparación');
  assert.equal(r.cat, 'Postre');
  assert.equal(r.steps[1], 'Bate los huevos con el azúcar hasta que blanqueen.', 'une la línea partida');
  assert.equal(r.steps.length, 3);
});

test('separar: sin apartados (guiones y pasos numerados)', () => {
  const r = separar(`Gazpacho andaluz
- 1 kg de tomates maduros
- 1 diente de ajo
1. Trocea todas las verduras.
2. Tritura con el aceite y la sal
hasta que quede fino.
Para 4 personas`);
  assert.equal(r.ings.length, 2);
  assert.equal(r.steps.length, 2);
  assert.equal(r.steps[1], 'Tritura con el aceite y la sal hasta que quede fino.');
  assert.equal(r.servings, 4);
});

test('separar: guarda el texto que va tras "Consejo:"', () => {
  const r = separar('Croquetas\nIngredientes:\n- 1 litro de leche\nElaboración:\n1. Haz la bechamel.\nConsejo: congélalas ya rebozadas.');
  assert.equal(r.notes, 'congélalas ya rebozadas.');
});
