// Recetas: ingredientes (texto <-> estructura) y separar una receta escrita en sus partes.
// Sin dependencias del navegador: se prueba con `node --test`.
import {norm, clean} from './texto.js';

/* ---------- ingredientes: texto <-> estructura ---------- */
const UNITS = 'kg|g|gr|grs|gramos?|mg|l|litros?|ml|cl|dl|cucharadas?|cucharaditas?|cdas?|cdtas?|cda|cdta|tazas?|vasos?|dientes?|pizcas?|pellizcos?|unidades?|uds?|ud|latas?|sobres?|ramas?|ramitas?|hojas?|rodajas?|lonchas?|chorritos?|chorro|puñados?|botes?|paquetes?|piezas?|filetes?|tarros?|manojos?';
const FR = {'½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3};
export const ING_RE = new RegExp('^((?:\\d+\\s+)?\\d+(?:[.,]\\d+)?(?:/\\d+)?|[½¼¾⅓⅔])\\s*(?:(' + UNITS + ')\\.?\\s+)?(?:de\\s+)?(.+)$', 'i');
function parseQty(s) {
  s = s.replace(',', '.').trim(); if (FR[s]) return FR[s];
  let m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/); if (m) return +m[1] + m[2] / m[3];
  m = s.match(/^(\d+)\/(\d+)$/); if (m) return m[1] / m[2];
  return parseFloat(s) || 0;
}
const tidy = s => String(s).trim().replace(/\s+/g, ' ').slice(0, 140);
export function parseIng(line) {
  line = String(line).replace(/^[-•*·–\s]+/, '').trim(); if (!line) return null;
  const m = line.match(ING_RE);
  if (!m) return {qty: 0, unit: '', name: tidy(line)};
  return {qty: parseQty(m[1]), unit: (m[2] || '').toLowerCase(), name: tidy(m[3])};
}
export const fmtQty = n => !n ? '' : String(n >= 10 ? Math.round(n) : Math.round(n * 100) / 100).replace('.', ',');
export const qtyText = (i, f = 1) => [fmtQty(i.qty * f), i.unit === 'ud' ? '' : i.unit].filter(Boolean).join(' ');
export const ingText = (i, f = 1) => { const q = qtyText(i, f); return q ? q + (i.unit && i.unit !== 'ud' ? ' de ' : ' ') + i.name : i.name; };
export const baseName = n => n.replace(/\s*\(.*?\)\s*/g, ' ').replace(/,.*$/, '').replace(/\b(al gusto|opcional)\b/gi, '').trim();
/* ---------- separar una receta escrita (sin IA) ---------- */
const H_ING = /^(ingredientes?|necesitas|lo que necesitas)\b/;
const H_STEP = /^(elaboracion|preparacion|pasos|instrucciones|modo de (preparacion|hacerlo)|procedimiento|como se hace|como hacerlo|receta)\b/;
const H_NOTE = /^(notas?|consejos?|trucos?|sugerencias?|variantes?|presentacion)\b/;
const isHead = (n, re) => re.test(n) && n.length < 60;
const looksIng = l => ING_RE.test(l.replace(/^[-•*·–]\s*/, '')) || /^[-•*·–]\s*\S/.test(l) || /\b(al gusto|c\/n|cantidad necesaria)\b/i.test(l);
const numbered = l => /^(\d+|paso \d+)\s*[.):\-–]\s*\S/i.test(l);
// Minutos que siguen a una etiqueta: "Preparación: 1 h 20 min", "Tiempo de cocción 45 minutos".
function minutesAfter(text, label) {
  const m = text.match(new RegExp('(?:' + label + ')[^\\n\\d]{0,25}([\\d\\s,.]*(?:h|horas?|min|minutos?|\\d)[\\w\\s,.]{0,20})', 'i'));
  if (!m) return 0;
  const t = m[1]; let n = 0;
  const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:h\b|horas?)/i); if (h) n += parseFloat(h[1].replace(',', '.')) * 60;
  const mi = t.match(/(\d+)\s*(?:min|minutos?|')/i); if (mi) n += +mi[1];
  if (!h && !mi) { const d = t.match(/^\s*(\d+)/); if (d) n = +d[1]; }
  return Math.round(n);
}
export function separar(raw) {
  const text = String(raw).replace(/\u00a0/g, ' '), nt = norm(text);
  const lines = text.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim());
  const t0 = lines.findIndex(l => l && !isHead(norm(l).replace(/[:#*]/g, '').trim(), H_ING) && !isHead(norm(l).replace(/[:#*]/g, '').trim(), H_STEP));
  const name = (lines[t0] || 'Receta').replace(/^#+\s*/, '').replace(/[*_]/g, '');
  let sec = '', ings = [], steps = [], notes = [], stepNum = false, last = '';
  for (const l of lines.slice(t0 + 1)) {
    if (!l) continue;
    const n = norm(l).replace(/[:#*_]/g, '').trim();
    const rest = (l.match(/^[^:]{2,40}:\s*(.+)$/) || [])[1];
    if (isHead(n, H_ING)) { sec = 'i'; if (rest && !/^\(?(para )?\d+ (personas|raciones)/i.test(rest)) ings.push(rest); continue; }
    if (isHead(n, H_STEP) && !(rest && rest.length > 40 && sec === 's')) { sec = 's'; if (rest) steps.push(rest); continue; }
    if (isHead(n, H_NOTE)) { sec = 'n'; if (rest) notes.push(rest); continue; }
    if (/^(tiempo|preparacion|coccion|raciones|porciones|comensales|dificultad|para \d+)\b/.test(n) && l.length < 70 && sec !== 's') continue; // datos sueltos
    let s = sec;
    if (!s) s = numbered(l) ? 's' : looksIng(l) ? 'i' : last === 's' && (/^[a-záéíóúñ]/.test(l) || !/[.!?:)]$/.test(steps[steps.length - 1])) ? 's' : 'n';
    last = s;
    if (s === 'i') {
      if (sec === 'i' && numbered(l) && !ING_RE.test(l)) { sec = 's'; s = 's'; }
      else if (ings.length && /^[a-záéíóúñ(]/.test(l) && !ING_RE.test(l) && !/^[-•*·–]/.test(l) && sec !== 'i') { ings[ings.length - 1] += ' ' + l; continue; }
      else { ings.push(l); continue; }
    }
    if (s === 's') {
      const isNew = numbered(l) || /^[-•*·–]\s/.test(l);
      if (isNew) stepNum = true;
      const prev = steps[steps.length - 1];
      if (prev && !isNew && (stepNum || !/[.!?:)]$/.test(prev))) steps[steps.length - 1] = prev + ' ' + l;
      else steps.push(l.replace(/^(paso\s*)?\d+\s*[.)\-:–]\s*/i, '').replace(/^[-•*·–]\s*/, ''));
      continue;
    }
    notes.push(l);
  }
  let prep = minutesAfter(text, 'tiempo de preparaci[oó]n|preparaci[oó]n:|prep\\.:?'), cook = minutesAfter(text, 'tiempo de cocci[oó]n|cocci[oó]n:?|tiempo de horno|horneado:');
  const total = minutesAfter(text, 'tiempo total|tiempo:|duraci[oó]n');
  if (!prep && !cook && total) prep = total;
  const sv = nt.match(/(?:para|raciones|porciones|comensales|personas)\D{0,6}(\d{1,2})\b/) || nt.match(/\b(\d{1,2})\s*(?:raciones|personas|comensales|porciones)/);
  const cat = /postre|tarta|bizcocho|galleta|helado|flan|natillas/.test(nt.slice(0, 200)) ? 'Postre' : 'Otro';
  return {name: clean(name, 100), cat, servings: sv ? +sv[1] : 0, prep, cook,
    ings: ings.map(parseIng).filter(Boolean), steps, notes: notes.join('\n'), tags: [], source: ''};
}

