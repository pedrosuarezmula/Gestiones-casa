// MODO DEMO: datos de ejemplo (personas, tiendas y hogares ficticios).
// Las fechas se calculan desde hoy para que la demo siempre parezca reciente.
import {key} from '../lib/texto.js';

const pad = n => String(n).padStart(2, '0');
const day = (n, base = new Date()) => { const d = new Date(base); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const prevMonth = n => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); d.setDate(n); return day(0, d); };
const years = (y, n = 0) => { const d = new Date(); d.setFullYear(d.getFullYear() + y); d.setDate(d.getDate() + n); return day(0, d); };
const T = Date.now(), H = 'casa-ejemplo', P = 'piso-playa';
const ANA = {by: 'demo-ana', byName: 'Ana'}, LUIS = {by: 'demo-luis', byName: 'Luis'};
const byId = (arr, f) => Object.fromEntries(arr.map((x, i) => [f ? f(x, i) : 'd' + i, x]));

function compra() {
  const items = [
    ['Leche', '2', 'lacteo', ANA], ['Huevos', '12', 'lacteo', LUIS], ['Yogures naturales', '', 'lacteo', ANA], ['Plátanos', '1 kg', 'fruta', ANA],
    ['Tomates', '', 'fruta', LUIS], ['Pan de molde', '', 'pan', ANA], ['Café molido', '', 'despensa', LUIS], ['Detergente', '', 'limpieza', ANA],
    ['Arroz', '', 'despensa', ANA, true], ['Pechuga de pollo', '', 'carne', LUIS, true]
  ].map(([name, qty, cat, who, done], i) => ({name, qty, note: name === 'Café molido' ? 'El de la oferta' : '', cat, done: !!done, ...who, at: T - (20 - i) * 60000}));
  const freq = [['Leche', 'lacteo', 9], ['Pan de molde', 'pan', 7], ['Huevos', 'lacteo', 6], ['Plátanos', 'fruta', 6], ['Tomates', 'fruta', 5], ['Café molido', 'despensa', 4],
    ['Aceite de oliva', 'despensa', 3], ['Yogures naturales', 'lacteo', 5], ['Arroz', 'despensa', 3], ['Papel higiénico', 'higiene', 3], ['Pasta', 'despensa', 4],
    ['Manzanas', 'fruta', 3], ['Queso rallado', 'lacteo', 2], ['Lejía', 'limpieza', 2], ['Cervezas', 'bebida', 2]]
    .map(([name, cat, n]) => ({name, cat, n, last: T - n * 86400000}));
  return {compra_items: byId(items), compra_frecuentes: byId(freq, x => key(x.name))};
}

function casa() {
  const stock = [
    ['Leche', 1, 'brik', 2, 'nevera', day(9)], ['Huevos', 4, 'ud', 6, 'nevera', day(12)], ['Yogures naturales', 2, 'ud', 0, 'nevera', day(2)],
    ['Queso rallado', 1, 'bolsa', 1, 'nevera', day(1)], ['Pollo', 1, 'kg', 0, 'congelador', ''], ['Guisantes', 1, 'bolsa', 1, 'congelador', ''],
    ['Aceite de oliva', 1, 'botella', 1, 'despensa', ''], ['Arroz', 2, 'paquete', 1, 'despensa', ''], ['Pasta', 3, 'paquete', 2, 'despensa', ''],
    ['Tomate frito', 2, 'bote', 2, 'despensa', day(120)], ['Harina', 1, 'kg', 1, 'despensa', ''], ['Patatas', 2, 'kg', 1, 'despensa', ''],
    ['Lejía', 1, 'botella', 1, 'limpieza', ''], ['Lavavajillas', 0, 'bote', 1, 'limpieza', ''], ['Champú', 1, 'bote', 1, 'bano', ''], ['Papel higiénico', 6, 'rollo', 4, 'bano', '']
  ].map(([name, qty, unit, min, zone, cad]) => ({name, qty, unit, min, zone, cad, note: '', at: T}));
  const tasks = [
    ['Limpiar filtro de la campana', 3, 'meses', day(-100), 'ana@ejemplo.com', 'Ana'], ['Revisión de la caldera', 1, 'años', day(-358), 'luis@ejemplo.com', 'Luis', 'Técnico: 600 000 000'],
    ['Cambiar sábanas', 1, 'semanas', day(-2), 'luis@ejemplo.com', 'Luis'], ['Probar detector de humo', 6, 'meses', '', ''],
    ['Descalcificar la cafetera', 2, 'meses', day(-12), 'ana@ejemplo.com', 'Ana'], ['Limpiar filtro de la lavadora', 1, 'meses', day(-33), '', 'Ana'],
    ['Purgar radiadores', 1, 'años', day(-60), 'luis@ejemplo.com', 'Luis']
  ].map(([name, every, unit, last, who, lastBy, note]) => ({name, every, unit, last, who, lastBy: last ? lastBy : '', note: note || '', hist: last ? [last] : [], at: T}));
  const objs = [
    ['Lavadora', 'Lavadero', 'Marca A', 'Serie 6', years(-1, -40), 499, 'Carpeta azul del salón'], ['Frigorífico', 'Cocina', 'Marca B', 'Combi NoFrost', years(-4), 680, 'Correo de la tienda'],
    ['Televisor', 'Salón', 'Marca C', '55" 4K', years(-3, 35), 549, 'Caja en el trastero'], ['Aspiradora sin cable', 'Otro', 'Marca D', 'V8', years(-2, 100), 219, ''],
    ['Portátil', 'Despacho', 'Marca E', '14"', day(-90), 899, 'Factura en el correo']
  ].map(([name, room, brand, model, bought, price, where]) => {
    const w = new Date(bought); w.setFullYear(w.getFullYear() + 3);
    return {name, room, brand, model, bought, warranty: day(0, w), price, where, note: '', foto: false, at: T};
  });
  const people = {'demo-ana': {name: 'Ana', email: 'ana@ejemplo.com', at: T}, 'demo-luis': {name: 'Luis', email: 'luis@ejemplo.com', at: T}};
  return {casa_despensa: byId(stock), casa_mantenimiento: byId(tasks), casa_objetos: byId(objs), casa_personas: people};
}

function recetas() {
  const R = [
    {name: 'Tortilla de patatas', cat: 'Segundo', servings: 4, prep: 15, cook: 25, tags: ['clásica', 'sin gluten'], source: 'Receta de casa',
      ings: [[6, '', 'huevos'], [800, 'g', 'patatas (en láminas finas)'], [1, '', 'cebolla'], [200, 'ml', 'aceite de oliva'], [0, '', 'sal al gusto']],
      steps: ['Pela las patatas y la cebolla y córtalas en láminas finas.', 'Fríelas a fuego medio en el aceite unos 20 minutos, hasta que estén tiernas.', 'Bate los huevos con sal, escurre las patatas y mézclalo todo.', 'Cuaja la tortilla en la sartén 2-3 minutos por cada lado.'],
      notes: 'Deja reposar la mezcla 5 minutos antes de cuajar: queda más jugosa.'},
    {name: 'Lentejas con verduras', cat: 'Primero', servings: 4, prep: 10, cook: 45, tags: ['cuchara', 'vegetariana'], source: '',
      ings: [[300, 'g', 'lentejas pardinas'], [2, '', 'zanahorias'], [1, '', 'pimiento verde'], [1, '', 'cebolla'], [2, 'dientes', 'ajo'], [1, 'cucharadita', 'pimentón'], [0, '', 'sal al gusto']],
      steps: ['Pica la cebolla, el pimiento, el ajo y la zanahoria.', 'Sofríe la verdura 8 minutos y añade el pimentón.', 'Añade las lentejas y cúbrelas de agua.', 'Cuece a fuego suave unos 40 minutos y sala al final.'], notes: ''},
    {name: 'Bizcocho de yogur', cat: 'Postre', servings: 8, prep: 15, cook: 40, tags: ['horno', 'fácil'], source: 'Libro de la abuela',
      ings: [[1, '', 'yogur natural'], [3, '', 'huevos'], [2, 'vasos', 'azúcar'], [3, 'vasos', 'harina'], [1, 'sobre', 'levadura química'], [1, 'vaso', 'aceite de girasol']],
      steps: ['Precalienta el horno a 180 ºC.', 'Bate los huevos con el azúcar hasta que blanqueen.', 'Añade el yogur y el aceite, y después la harina con la levadura.', 'Hornea unos 40 minutos y comprueba con un palillo.'],
      notes: 'El vaso del yogur sirve de medida para todo lo demás.'}
  ].map(r => ({...r, ings: r.ings.map(([qty, unit, name]) => ({qty, unit, name})), file: null, ...ANA, at: T, upd: T}));
  return {recetas: byId(R)};
}

function gastos() {
  const G = [
    ['Supermercados El Puerto', day(-1), [['Leche entera', 0.89, 'lacteo'], ['Huevos L', 1.65, 'lacteo', '6'], ['Pan barra', 0.9, 'pan', '2'], ['Tomate frito', 0.75, 'despensa'], ['Plátano', 1.69, 'fruta', '0,850 kg'], ['Detergente líquido', 5.5, 'limpieza'], ['Yogur natural x6', 1.2, 'lacteo']]],
    ['Frescolisto', day(-4), [['Pan de molde integral', 1.29, 'pan'], ['Queso rallado', 1.85, 'lacteo'], ['Pechuga de pollo', 4.99, 'carne'], ['Manzana golden', 2.1, 'fruta', '1,050 kg'], ['Agua mineral 6x1,5 l', 1.74, 'bebida'], ['Descuento cupón', -0.5, 'otros'], ['Patatas fritas', 0.99, 'despensa']]],
    ['Frutería La Huerta', day(-6), [['Tomates', 2.4, 'fruta', '1,2 kg'], ['Naranjas', 3.2, 'fruta', '2 kg'], ['Lechuga', 0.9, 'fruta']]],
    ['Ultramarinos La Esquina', day(-9), [['Arroz redondo 1 kg', 1.15, 'despensa'], ['Aceite oliva virgen', 8.95, 'despensa'], ['Cerveza lata', 1.58, 'bebida', '2'], ['Café molido natural', 3.49, 'despensa'], ['Papel higiénico 12 rollos', 4.75, 'higiene']]],
    ['Supermercados El Puerto', prevMonth(8), [['Leche entera', 0.89, 'lacteo', '6'], ['Pasta', 0.95, 'despensa', '3'], ['Merluza', 7.8, 'carne'], ['Champú', 2.5, 'higiene'], ['Fregasuelos', 1.9, 'limpieza'], ['Manzanas', 2.3, 'fruta']]],
    ['Frescolisto', prevMonth(15), [['Pollo entero', 6.4, 'carne'], ['Patatas 3 kg', 2.99, 'fruta'], ['Yogures', 1.1, 'lacteo'], ['Galletas', 1.45, 'pan'], ['Zumo de naranja', 1.6, 'bebida']]],
    ['Frutería La Huerta', prevMonth(22), [['Fresas', 3.5, 'fruta'], ['Aguacates', 2.8, 'fruta'], ['Pimientos', 1.7, 'fruta']]]
  ].map(([store, date, its], i) => {
    const items = its.map(([name, price, cat, qty]) => ({name, price, cat, qty: qty || ''}));
    return {store, date, total: Math.round(items.reduce((a, x) => a + x.price, 0) * 100) / 100, items, foto: false, ...(i % 2 ? LUIS : ANA), at: T - i * 1000};
  });
  return {gastos: byId(G)};
}

export function seed() {
  const s = {
    hogares: {
      [H]: {name: 'Casa de ejemplo', owner: 'demo-ana', ownerEmail: 'ana@ejemplo.com', members: ['ana@ejemplo.com', 'luis@ejemplo.com'], created: T},
      [P]: {name: 'Piso de la playa', owner: 'demo-ana', ownerEmail: 'ana@ejemplo.com', members: ['ana@ejemplo.com'], created: T}
    }
  };
  const put = (hid, cols) => Object.entries(cols).forEach(([c, v]) => s[`hogares/${hid}/${c}`] = v);
  put(H, {...compra(), ...casa(), ...recetas(), ...gastos()});
  put(H, {ajustes: {telegram: {token: 'demo', bot: 'casa_demo_bot', chats: [{id: '1', name: 'Ana'}, {id: '2', name: 'Luis'}]}, tiempo: {name: 'Madrid, Comunidad de Madrid', lat: 40.4165, lon: -3.7026}}});
  put(P, {compra_items: byId([['Crema solar', 'lacteo'], ['Agua', 'bebida'], ['Hielo', 'congelado']].map(([name], i) => ({name, qty: '', note: '', cat: name === 'Crema solar' ? 'higiene' : name === 'Agua' ? 'bebida' : 'congelado', done: false, ...ANA, at: T + i})))});
  put(P, {casa_mantenimiento: byId([{name: 'Revisar el aire acondicionado', every: 1, unit: 'años', last: '', who: '', lastBy: '', note: 'Antes del verano', hist: [], at: T}])});
  return s;
}
