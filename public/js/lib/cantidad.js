// Cantidades escritas en la lista de la compra -> número y unidad de la despensa.
// "2" -> 2 ud · "1 kg" -> 1 kg · "500 ml" -> 0,5 l · "" -> 1 ud
const r2 = n => Math.round(n * 100) / 100;
const U = {kg: 'kg', kilo: 'kg', kilos: 'kg', g: 'g', gr: 'g', gramos: 'g', l: 'l', litro: 'l', litros: 'l', ml: 'ml', ud: 'ud', uds: 'ud', unidad: 'ud', unidades: 'ud',
  paquete: 'paquete', paquetes: 'paquete', bote: 'bote', botes: 'bote', botella: 'botella', botellas: 'botella', brik: 'brik', briks: 'brik',
  lata: 'lata', latas: 'lata', bolsa: 'bolsa', bolsas: 'bolsa', rollo: 'rollo', rollos: 'rollo'};
export function parseAmount(q) {
  const m = String(q || '').trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*([a-záéíóú]+)?/);
  if (!m) return {n: 1, unit: 'ud'};
  let n = parseFloat(m[1].replace(',', '.')) || 1, unit = U[m[2]] || 'ud';
  if (unit === 'ml') { n = n / 1000; unit = 'l'; }
  return {n: r2(n), unit};
}
