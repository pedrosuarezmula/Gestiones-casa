// Casa › Tiempo › «Avisos por Telegram con Tasker»: prepara lo que hay que pegar en Tasker.
import {C, getOne, $, esc, toast, rawSheet, closeSheet} from './core.js';
import * as telegram from './telegram.js';

const LIB = new URL('../tasker/tendido.js', import.meta.url).href;
const copiar = async (txt, btn) => {
  try { await navigator.clipboard.writeText(txt); toast('Copiado ✓'); }
  catch (e) { const r = document.createRange(); r.selectNodeContents(btn.closest('.tkf').querySelector('pre')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Selecciónalo y cópialo a mano'); }
};

export async function sheet(loc) {
  let tg = null;
  try { tg = await getOne(C.cfg, 'telegram'); } catch (e) { tg = null; }
  if (!tg || !tg.token || !(tg.chats || []).length) {
    rawSheet(`<h2>Avisos con Tasker</h2>
      <p>Primero conecta el bot de Telegram: es por donde llegarán el parte de la mañana y los avisos.</p>
      <div class="acts"><button type="button" class="cn" id="tkX">Cancelar</button><button type="button" class="sv" id="tkTg">Configurar Telegram</button></div>`);
    $('tkX').onclick = closeSheet; $('tkTg').onclick = () => { closeSheet(); telegram.settings(); };
    return;
  }
  const web = location.origin + location.pathname;
  const codigo = hora => `tendido(${JSON.stringify({token: tg.token, chats: tg.chats.map(c => String(c.id)), lat: loc.lat, lon: loc.lon, lugar: loc.name.split(',')[0], hora, web})});`;
  rawSheet(`<h2>Avisos con Tasker</h2>
    <div class="tks2">
      <p class="hint">Tasker (Android) mirará el tiempo cada 15 minutos. Por la mañana os manda por Telegram si es buen día para tender y os pregunta <b>«¿Has tendido la ropa fuera?»</b>. Si respondéis <b>Sí</b>, avisa cuando venga lluvia, viento fuerte, mucha humedad o se acerque la puesta de sol. Si respondéis <b>No</b>, no avisa.</p>
      <div class="tkf"><label for="tkH">Hora del parte de la mañana</label>
        <div class="row"><select id="tkH">${[6, 7, 8, 9, 10, 11, 12].map(h => `<option value="${h}"${h === 8 ? ' selected' : ''}>${h}:00</option>`).join('')}</select></div></div>
      <ol>
        <li>En Tasker, pestaña <b>Tareas</b> → <b>+</b> → llámala <b>Tendido</b>.</li>
        <li>Añade la acción <b>Código → JavaScriptlet</b>. Pega el <b>código 1</b> en «Código» y el <b>enlace 2</b> en «Bibliotecas» (Libraries). Deja «Auto Exit» marcado y pon el tiempo de espera (Timeout) en 30 s.</li>
        <li>Pestaña <b>Perfiles</b> → <b>+</b> → <b>Hora</b>: desde 07:00 hasta 22:00, <b>Repetir cada 15 minutos</b>. Elige la tarea <b>Tendido</b>.</li>
        <li>Pulsa ▶ en la tarea para probarla. Si ya ha pasado la hora del parte, os llegará al momento.</li>
        <li>En los ajustes de Android, quita a Tasker la <b>optimización de batería</b> para que no lo duerma.</li>
      </ol>
      <div class="tkf"><label>1 · Código</label><pre id="tkC">${esc(codigo(8))}</pre>
        <button type="button" class="btn ghost2" id="tkCc">Copiar código</button></div>
      <div class="tkf"><label>2 · Bibliotecas</label><pre id="tkL">${esc(LIB)}</pre>
        <button type="button" class="btn ghost2" id="tkLc">Copiar enlace</button></div>
      <p class="hint">⚠️ El código lleva la clave de tu bot: no lo compartas. Los botones van a ${tg.chats.length > 1 ? 'todos los chats del bot y vale la última respuesta' : 'tu chat del bot'}. También podéis escribir al bot <b>/tiempo</b> para recibir el parte, <b>/tendido</b> o <b>/recogida</b>. Si cambias la localidad o los chats, vuelve a copiar el código.</p>
      <div class="acts"><button type="button" class="cn" id="tkX">Cerrar</button></div>
    </div>`);
  $('tkX').onclick = closeSheet;
  $('tkH').onchange = () => { $('tkC').textContent = codigo(+$('tkH').value); };
  $('tkCc').onclick = e => copiar(codigo(+$('tkH').value), e.target);
  $('tkLc').onclick = e => copiar(LIB, e.target);
}
