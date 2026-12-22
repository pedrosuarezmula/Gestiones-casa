# App de gestión de casa

[![Tests](https://github.com/pedrosuarezmula/app-gestion-casa/actions/workflows/tests.yml/badge.svg)](https://github.com/pedrosuarezmula/app-gestion-casa/actions/workflows/tests.yml)
[![Demo](https://github.com/pedrosuarezmula/app-gestion-casa/actions/workflows/pages.yml/badge.svg)](https://pedrosuarezmula.github.io/app-gestion-casa/)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-green.svg)](LICENSE)

Aplicación web para organizar una casa entre varias personas: **lista de la compra compartida**, **despensa**, **tareas de mantenimiento**, **inventario de aparatos con sus garantías**, **recetario** y **control de gastos con lector de tickets**. Funciona en el móvil como una app, se sincroniza en tiempo real entre los miembros del hogar y sigue funcionando sin cobertura en el supermercado.

**[▶ Probar la demo](https://pedrosuarezmula.github.io/app-gestion-casa/)**: sin registrarse. Los datos de ejemplo se guardan solo en tu navegador.

![Capturas de la app: compra, tareas, receta con análisis de ingredientes y gastos del mes](docs/capturas/portada.png)

La hice para usarla a diario en casa. Es JavaScript sin frameworks ni paso de compilación, sobre Firebase en su plan gratuito.

---

## Qué hace

### 🛒 Lista de la compra
- Los productos se colocan solos en su **pasillo** (fruta, lácteos, limpieza…) según su nombre.
- **«Lo de siempre»:** sugerencias de los productos que más compráis, para añadirlos con un toque.
- Tachar al meter en el carro. Los **pasillos se pliegan** para ir más rápido, y cada móvil recuerda cuáles ha plegado.
- **«Terminar compra»** pasa lo comprado a la despensa: suma la cantidad o crea el producto en su zona.
- **Aviso por Telegram** («Ve a revisar la lista, ya está completa»). Solo se envía si hay productos nuevos desde el último aviso.

### 🏠 Casa
- **Despensa:** qué hay y cuánto, fechas de caducidad y mínimos. Lo que baja del mínimo pasa solo a la lista de la compra.
- **Tareas que se repiten** (filtros, caldera, ITV…):
  - Listas «Por realizar» y «Realizadas».
  - Responsable asignado.
  - La siguiente fecha se calcula sola.
  - Se puede desmarcar si te equivocas.
- **Objetos:** aparatos con fecha de compra, garantía (3 años por defecto, la legal en España) y foto de la factura.
- **Tiempo:** previsión de hoy y mañana para tu localidad y si conviene **poner la lavadora y tender fuera o dentro**, según la lluvia (hasta la noche) y la humedad. Indica la mejor franja horaria (ajustada a la salida y la puesta de sol) y a qué hora hay que recoger la ropa si llueve después.
- **Avisos con Tasker (Android):** cada mañana llega por Telegram el parte con la pregunta «¿Has tendido la ropa fuera?». Si se responde *Sí*, avisa cuando se acerca lluvia, viento fuerte, mucha humedad o la puesta de sol; si se responde *No*, no avisa. La app prepara el código para pegar en Tasker.

### 📖 Recetas
- Se escriben o se pegan, y un **intérprete** reparte el texto en ingredientes, pasos, raciones y tiempos.
- Al adjuntar un **PDF**, se extrae su texto en el navegador.
- **«Analizar»** compara los ingredientes con la despensa:
  - Qué tienes, qué falta y cuánto (convierte g/kg y ml/l).
  - Lo que falta pasa a la compra con un botón.
- Las raciones son ajustables, se pueden tachar pasos y la pantalla no se apaga mientras cocinas.

### 🧾 Gastos
- **Lector de tickets:** foto del ticket → **OCR en el propio móvil** (Tesseract.js) → tienda, fecha, total y cada producto con precio y categoría.
- Pantalla de revisión que avisa si **la suma no cuadra con el total**.
- Resumen del mes: total, comparación con el mes anterior, reparto por categoría y por tienda.
- Buscador de precios: «¿cuánto me costó la leche y dónde?».

### 👨‍👩‍👧 Hogares
- Cada hogar tiene sus miembros (cuentas de Google) y sus propios datos. **La separación la imponen las reglas de seguridad de Firestore**, no solo la interfaz.

| Compra | Despensa | Tareas | Receta |
|---|---|---|---|
| <img src="docs/capturas/compra.png" width="200" alt="Lista de la compra por pasillos"> | <img src="docs/capturas/despensa.png" width="200" alt="Despensa por zonas con avisos"> | <img src="docs/capturas/tareas.png" width="200" alt="Tareas por realizar y realizadas"> | <img src="docs/capturas/receta-analisis.png" width="200" alt="Análisis de ingredientes de una receta"> |

| Gastos | Revisión del ticket | Hogares | Modo oscuro |
|---|---|---|---|
| <img src="docs/capturas/gastos.png" width="200" alt="Resumen de gastos del mes"> | <img src="docs/capturas/ticket-revision.png" width="200" alt="Revisión de un ticket leído con OCR"> | <img src="docs/capturas/hogares.png" width="200" alt="Selector de hogares y miembros"> | <img src="docs/capturas/modo-oscuro.png" width="200" alt="La app en modo oscuro"> |

---

## Tecnología

| | |
|---|---|
| **Interfaz** | HTML, CSS y JavaScript (módulos ES) sin frameworks ni compilación. Diseño *mobile first*, modo oscuro e instalable como app (manifest). |
| **Datos** | Cloud Firestore con caché local persistente: funciona sin conexión y sincroniza en tiempo real. |
| **Acceso** | Firebase Authentication con Google. |
| **Seguridad** | Reglas de Firestore por hogar (`firestore.rules`). |
| **OCR** | [Tesseract.js](https://github.com/naptha/tesseract.js) en el navegador, con preprocesado de imagen propio (escala de grises, estirado de contraste). |
| **PDF** | [PDF.js](https://mozilla.github.io/pdf.js/) para sacar el texto de recetas en PDF. |
| **Avisos** | API de bots de Telegram, llamada directamente desde el navegador. |
| **Tiempo** | [Open-Meteo](https://open-meteo.com) (previsión por horas y buscador de localidades, sin clave). La decisión de tender está en `public/js/lib/tiempo.js` y tiene tests. |
| **Tasker** | JavaScriptlet que carga `public/tasker/tendido.js`, generado con `npm run tasker` a partir de la misma lógica de la app y de `tasker/tendido-fuente.js`. Los tests simulan Tasker y Telegram durante un día entero. |
| **Alojamiento** | Firebase Hosting (producción) y GitHub Pages (demo). |
| **Calidad** | Tests con `node:test` y GitHub Actions: tests en cada *push* y publicación automática de la demo. |

## Arquitectura

```mermaid
flowchart LR
  subgraph Navegador
    UI["Pantallas<br/>compra · casa · recetas · gastos · hogares"]
    LIB["js/lib/<br/>intérpretes puros<br/>(tickets, recetas, cantidades, texto)"]
    CORE["core.js<br/>datos sincronizados · rutas por hogar"]
    OCR["Tesseract.js<br/>(OCR)"]
    PDF["PDF.js"]
    UI --> LIB
    UI --> CORE
    UI --> OCR
    UI --> PDF
  end
  CORE -->|"con configuración"| FB[("Firebase<br/>Auth + Firestore")]
  CORE -->|"sin configuración"| DEMO[("Modo demo<br/>localStorage")]
  UI -->|"aviso"| TG["API de Telegram"]
```

- **`public/js/core.js`**: punto único de acceso a los datos. Todas las colecciones viven en `hogares/{id}/…`, y cambiar de hogar es cambiar el prefijo de las rutas.
- **`public/js/lib/`**: la lógica «difícil» (interpretar tickets y recetas, convertir cantidades, adivinar el pasillo). No depende del navegador ni de Firebase, así que se prueba con Node.
- **`public/js/demo/`**: imitación mínima del SDK de Firestore sobre `localStorage`, con la misma API. Sin configuración de Firebase, `core.js` carga estos módulos en lugar de los oficiales. La app es la misma; solo cambia de dónde salen los datos.

## Decisiones técnicas

- **Sin frameworks ni compilación.** Cada archivo se sirve tal cual. El proyecto es pequeño, se despliega copiando una carpeta y cualquiera puede leer el código sin instalar nada.
- **Separación de hogares en la base de datos, no en la interfaz.** Las reglas solo dejan leer y escribir `hogares/{id}/…` a los correos que figuran en `members`. Crear hogares está limitado a una lista de «creadores». Aunque alguien manipulara la web, Firestore le negaría los datos de otro hogar.
- **OCR en el dispositivo en lugar de IA.** Primero probé Gemini con Firebase AI Logic, pero desde noviembre de 2026 exige App Check, lo que complicaba la configuración. Tesseract.js funciona sin servidor, sin coste y sin que la foto salga del móvil. A cambio, la interpretación del ticket es un **intérprete heurístico** que:
  - Corrige confusiones típicas del OCR («O» por «0», «l» por «1»).
  - Distingue el importe del precio por kilo.
  - Decide si una línea «2 x 0,79» pertenece al producto anterior o al siguiente, según con cuál cuadra la multiplicación.
  - Ignora las líneas de IVA y de pago.
  - Está cubierto con tests sobre texto real salido de Tesseract.
- **Fotos dentro de Firestore.** En los proyectos nuevos del plan gratuito no se puede usar Cloud Storage. Las fotos se reducen y comprimen en el navegador hasta caber en un documento (< 1 MB).
- **Telegram sin servidor.** El token del bot se guarda en Firestore, protegido por las reglas, y no en el código. Los avisos se envían como formulario simple, que el navegador siempre deja salir. Si Telegram no deja leer la respuesta, la app no reintenta, para no duplicar mensajes.
- **Sin conexión primero.** Firestore con `persistentLocalCache`: lo que marcas en el supermercado sin cobertura se envía al recuperarla.
- **Seguridad en la interfaz.** Todo dato que viene de la base de datos se escapa antes de pintarse (`esc()`), para evitar inyección de HTML.

## Estructura

```
public/                 ← lo que se publica (Firebase Hosting o GitHub Pages)
  index.html            ← estructura y estilos
  firebase-config.js    ← configuración; con null arranca en modo demo
  js/
    app.js              ← arranque, acceso, navegación
    core.js             ← datos, utilidades, ventanas
    compra.js · casa.js · recetas.js · gastos.js · hogares.js · telegram.js
    lib/                ← lógica pura, con tests
    demo/               ← base de datos local y datos de ejemplo
tests/                  ← node:test + textos reales de OCR
firestore.rules         ← reglas de seguridad por hogar
docs/                   ← instalación y capturas
```

## Ejecutar en local

Hace falta [Node.js](https://nodejs.org) 20 o superior.

```bash
git clone https://github.com/pedrosuarezmula/app-gestion-casa.git
cd app-gestion-casa
npm start          # abre la demo en http://localhost:8080
npm test           # 18 tests: intérpretes de tickets y recetas, cantidades, importaciones
```

Sin Node, sirve cualquier servidor estático: `python3 -m http.server 8080 -d public`.

## Usarla de verdad con tu propio Firebase

Todo cabe en el **plan gratuito (Spark)**. La guía paso a paso está en **[docs/instalacion.md](docs/instalacion.md)**. En resumen:

1. Crear un proyecto de Firebase, activar el acceso con Google y Firestore.
2. Pegar la configuración en `public/firebase-config.js`.
3. Poner tu correo como creador en `firestore.rules`.
4. Ejecutar `firebase deploy`.

## Limitaciones y siguientes pasos

- El lector de tickets está probado con tickets de supermercado españoles. Los tickets muy desteñidos o arrugados requieren corregir alguna línea a mano.
- Los avisos de Telegram se envían desde el navegador. Para recordatorios automáticos (por ejemplo, «mañana toca la caldera») haría falta una función en servidor (Cloud Functions, que requiere el plan de pago).
- Próximas ideas:
  - Lista de la compra generada a partir de un menú semanal.
  - Exportar los gastos a CSV.
  - Gráfica de la evolución de precios por producto.

## Licencia

[MIT](LICENSE)
