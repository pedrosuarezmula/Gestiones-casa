// Interpretar el texto de un ticket de supermercado (salida del OCR): tienda, fecha, total y líneas.
// Sin dependencias del navegador: se prueba con `node --test`.
import {norm, guess} from './texto.js';

const STORES = ['Mercadona', 'Lidl', 'Carrefour', 'Dia', 'Alcampo', 'Eroski', 'Aldi', 'Consum', 'Ahorramas', 'Bonarea', 'Hipercor', 'El Corte Ingles',
  'Supercor', 'Caprabo', 'Gadis', 'Froiz', 'Masymas', 'Coviran', 'Spar', 'Simply', 'Hiber', 'Lupa', 'Family Cash', 'Costco', 'Makro', 'Primaprix',
  'Ikea', 'Leroy Merlin', 'Decathlon', 'Primor', 'Druni', 'Condis', 'Bon Preu', 'Vegalsa', 'Herbolario', 'Farmacia'];
const PRICE = /(-?\d{1,4}[.,]\d{2})(?![\d%])/g;
const money = s => Math.round(parseFloat(s.replace(',', '.')) * 100) / 100;
const SKIP = /\b(total|subtotal|sub total|iva|base imponible|base|cuota|tarjeta|efectivo|cambio|entregado|devuelto|devolucion|nif|cif|n i f|telefono|tlf|tel|factura|ticket|op|caja|cajero|cajera|www|http|gracias|visa|mastercard|contactless|autorizacion|a pagar|saldo|puntos|club|acumulado|fecha|hora|tienda|s a|s l|s a u|calle|avda|avenida|plaza|descripcion|p unit|precio|importe|articulos|uds|cliente|vendedor|terminal|aid|arc|num|conserve|cambios|horario|socio)\b/;
const sentence = s => { s = s.toLowerCase().replace(/\s+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
const fixNums = l => l.replace(/(\d)[oO](?=[\d,.]|\b)/g, '$10').replace(/[oO](?=[.,]\d{2}\b)/g, '0').replace(/([.,])[oO](?=\d)/g, '$10').replace(/([.,]\d)[oO]\b/g, '$10').replace(/(\d)[lI|](?=\d)/g, '$11').replace(/(\d) ?, ?(\d{2})\b/g, '$1,$2').replace(/(\d)\. (\d{2})\b/g, '$1.$2');

export function parseTicket(raw) {
  const lines = String(raw).split(/\r?\n/).map(l => fixNums(l.replace(/[|_~]/g, ' ').replace(/\s+/g, ' ').trim())).filter(l => l.length > 1);
  // Tienda
  let store = ''; const head = norm(lines.slice(0, 8).join(' '));
  for (const s of STORES) if (new RegExp('\\b' + norm(s) + '\\b').test(head)) { store = s; break; }
  if (!store) {
    const l = lines.slice(0, 4).find(l => /[a-zñ]{3}/i.test(l) && !/\d{4}/.test(l));
    store = l ? sentence(l.replace(/[,\s]+s\.?\s?[alu]\.?(\s?u\.?)?\s*$/i, '').replace(/[^\wáéíóúñ .&'-]/gi, '')).slice(0, 40) : '';
  }
  // Fecha
  let date = '';
  for (const l of lines) {
    const m = l.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4}|\d{2})\b/);
    if (m) { const d = +m[1], mo = +m[2], y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && y > 2000 && y < 2100) { date = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; break; } }
  }
  // Total: la primera línea "TOTAL" que no sea de IVA, subtotal o artículos.
  let total = 0, tIdx = lines.length;
  for (let i = 0; i < lines.length; i++) {
    const n = norm(lines[i]);
    if (/\btota[l1i]\b/.test(n) && !/\b(iva|base|cuota|art|articulos|ahorro|puntos|subtotal|sub total|unidades)\b/.test(n)) {
      let p = lines[i].match(PRICE);
      if (!p && lines[i + 1] && !/[a-z]{3}/i.test(lines[i + 1])) p = lines[i + 1].match(PRICE);
      if (p) { total = Math.abs(money(p[p.length - 1])); tIdx = i; break; }
    }
  }
  // Dónde empiezan los productos: tras la cabecera de columnas, o tras la fecha.
  let start = 0;
  const hdr = lines.findIndex((l, i) => i < tIdx && /descripci|art[ií]culo|producto|p\.? ?unit|importe|^eur$/i.test(l));
  if (hdr >= 0) start = hdr + 1;
  else { const di = lines.findIndex(l => /\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b/.test(l)); if (di >= 0 && di < tIdx) start = di + 1; }
  const items = []; let carry = '';
  for (let i = start; i < tIdx; i++) {
    const l = lines[i], n = norm(l), prices = l.match(PRICE) || [];
    const letters = l.replace(PRICE, '').replace(/\b(kg|eur|x|uds?|u)\b/gi, '').replace(/[^a-záéíóúñü]/gi, '');
    // Línea de peso o de unidades que completa el producto anterior: "0,850 kg 1,99 €/kg 1,69", "2 x 0,79".
    const isQtyLine = /^\d+(?:[.,]\d+)?\s*(kg|g|uds?|u)?\s*[x×*]\s*\d/i.test(l) || /(eur|€)\s*\/\s*kg|\/kg\b/i.test(l) || /^\d+[.,]\d{3}\s*kg/i.test(l);
    if (isQtyLine && letters.length < 6) {
      const q = l.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g)?/i);
      const qty = q ? (q[2] ? q[1].replace('.', ',') + ' ' + q[2].toLowerCase() : q[1]) : '';
      const x = l.match(/^(\d+)\s*[x×*]\s*(\d{1,4}[.,]\d{2})/i);
      const last = items[items.length - 1];
      if (x && prices.length === 1) {
        // "2 x 0,79": ¿cuadra con el producto anterior o con el siguiente? (cada tienda lo pone en un sitio)
        const prod = Math.round(+x[1] * money(x[2]) * 100) / 100;
        const nextP = (lines[i + 1] || '').match(PRICE);
        const fitsPrev = last && Math.abs(last.price - prod) < .015, fitsNext = nextP && Math.abs(money(nextP[nextP.length - 1]) - prod) < .015;
        if (fitsNext && !fitsPrev) { carry = x[1]; continue; }
        if (last) { last.qty = x[1]; if (!last.price) last.price = prod; }
        continue;
      }
      if (!last) continue;
      if (qty) last.qty = qty;
      // Con dos precios, el último es el importe; con uno solo, suele ser el precio por kilo: solo se usa si falta el importe.
      if (prices.length > 1 || (prices.length === 1 && !last.price)) last.price = money(prices[prices.length - 1]);
      continue;
    }
    if (SKIP.test(n) || letters.length < 3) continue;
    let name = l.replace(PRICE, ' ').replace(/\s[A-E]\s*$/, ' ').replace(/[€*#]/g, ' ');
    let qty = '';
    const qm = name.match(/^\s*(\d{1,2})\s+(?=[a-záéíóúñ])/i); if (qm) { qty = qm[1]; name = name.slice(qm[0].length); }
    if (carry) { qty = carry; carry = ''; }
    name = name.replace(/\s+\d+\s*$/, '').replace(/^[^a-záéíóúñ0-9]+|[^a-záéíóúñ0-9)]+$/gi, '').replace(/\s+/g, ' ').trim();
    if (name.replace(/[^a-záéíóúñ]/gi, '').length < 3) continue;
    const price = prices.length ? money(prices[prices.length - 1]) : 0;
    const disc = /\b(descuento|dto|promo|promocion|cupon|ahorro|rebaja)\b/.test(n) || price < 0;
    items.push({name: sentence(name).slice(0, 60), qty: qty === '1' ? '' : qty, price: disc ? -Math.abs(price) : price, cat: disc ? 'otros' : guess(name)});
  }
  return {store, date, total, items};
}
