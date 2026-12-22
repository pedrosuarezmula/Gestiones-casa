// Comprueba, sin abrir el navegador, que cada nombre importado de core.js / compra.js / lib existe en el módulo exportador (sin ejecutar el navegador).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {join, dirname, resolve} from 'node:path';
const root = new URL("../public/js", import.meta.url).pathname; const files = [...readdirSync(root).filter(f => f.endsWith('.js')).map(f => join(root, f)), ...readdirSync(join(root, 'lib')).map(f => join(root, 'lib', f)), ...readdirSync(join(root, 'demo')).map(f => join(root, 'demo', f))];
const exportsOf = f => { const s = readFileSync(f, 'utf8'); const n = new Set();
  for (const m of s.matchAll(/export\s+(?:async\s+)?(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/g)) n.add(m[1]);
  for (const m of s.matchAll(/export\s*\{([^}]*)\}/g)) m[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()).filter(Boolean).forEach(x => n.add(x));
  return n; };
test('todas las importaciones entre módulos existen', () => {
const bad = [];
for (const f of files) { const s = readFileSync(f, 'utf8');
  for (const m of s.matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/g)) {
    const target = resolve(dirname(f), m[2]); let ex; try { ex = exportsOf(target); } catch { continue; }
    for (const name of m[1].split(',').map(x => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) if (!ex.has(name)) bad.push(`${f.split('/public/')[1]}: '${name}' no existe en ${m[2]}`);
  } }
assert.deepEqual(bad, []);
});
