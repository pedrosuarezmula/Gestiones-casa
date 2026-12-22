// Genera public/tasker/tendido.js (script clásico para Tasker) a partir de la lógica de la app
// y de tasker/tendido-fuente.js. Uso: npm run tasker
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const raiz = new URL('..', import.meta.url);
export function generar() {
  const lib = readFileSync(new URL('public/js/lib/tiempo.js', raiz), 'utf8').replace(/^export (const|function) /gm, '$1 ');
  const parte = readFileSync(new URL('tasker/tendido-fuente.js', raiz), 'utf8');
  return `// GENERADO por scripts/tasker.mjs: no lo edites a mano.\n// Uso en Tasker (JavaScriptlet): tendido({token, chats, lat, lon, lugar, hora, web});\n\n${lib}\n${parte}`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(new URL('public/tasker/', raiz), {recursive: true});
  writeFileSync(new URL('public/tasker/tendido.js', raiz), generar());
  console.log('public/tasker/tendido.js actualizado');
}
