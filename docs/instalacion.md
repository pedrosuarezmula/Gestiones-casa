# Instalación con tu propio Firebase

Unos 20 minutos, todo en el **plan gratuito (Spark)**, sin tarjeta.

## 1. Proyecto de Firebase

1. En <https://console.firebase.google.com>, pulsa **Crear un proyecto**. Google Analytics no hace falta.
2. **Authentication**
   1. Ve a **Compilación > Authentication > Comenzar**.
   2. En **Método de acceso**, elige **Google** y actívalo.
3. **Firestore**
   1. Ve a **Compilación > Firestore Database > Crear base de datos**.
   2. Elige una ubicación en Europa, por ejemplo `europe-southwest1` (Madrid).
   3. Elige **modo de producción**.
4. **App web**
   1. Ve a **Configuración del proyecto > Tus apps** y pulsa el icono web `</>`.
   2. Registra la app y copia el objeto `firebaseConfig`.

## 2. Configurar el código

1. En `public/firebase-config.js`, cambia `firebaseConfig = null` por tu configuración. Con eso la app deja el modo demo.
2. En `firestore.rules`, pon tu correo de Google en la lista de `creador()`. Son quienes pueden **crear** hogares. Para **usar** un hogar basta con ser miembro de él.
3. Copia `.firebaserc.example` como `.firebaserc` y pon el ID de tu proyecto.

## 3. Publicar

Necesitas [Node.js](https://nodejs.org):

```bash
npm install -g firebase-tools
firebase login
firebase deploy          # sube la web (public/) y las reglas
```

La app queda en `https://TU-PROYECTO.web.app`.

## 4. Primer uso

1. Entra con tu cuenta de Google y pulsa **Crear un hogar**.
2. Añade los correos de quienes vivan contigo y pásales el enlace.
3. Para tener otra casa separada (por ejemplo, la de tus padres), lo más privado es que la cree alguien de esa casa:
   1. Añade su correo a `creador()` y vuelve a publicar con `firebase deploy`.
   2. Esa persona entra en la app y crea su hogar.
   3. Quien crea un hogar siempre es miembro de él, así que tú no lo verás.

## Modo pruebas (opcional, solo mientras configuras)

Sirve para entrar sin iniciar sesión mientras configuras la app. Se activa con dos cambios:

1. En `public/firebase-config.js`: `MODO_PRUEBAS = true`.
2. En `firestore.rules`: una fecha **futura** en `modoPruebas()`.

> ⚠️ En modo pruebas la base de datos queda abierta a cualquiera que tenga el enlace y **no separa hogares**. Al terminar, vuelve a poner `false` y una fecha pasada, y ejecuta `firebase deploy`.

**Comprobación de seguridad:** abre la app en una ventana de incógnito con una cuenta de Google que no sea miembro de ningún hogar. Solo debe ver «todavía no pertenece a ningún hogar».

## Aviso por Telegram (opcional)

1. En Telegram, abre **@BotFather** y envía `/newbot`. Te dará un **token**.
2. En la app ve a **Compra**, pulsa **Avisar: lista completa**, pega el token y pulsa **Comprobar**.
3. Cada persona que quiera recibir avisos abre el bot y pulsa **Iniciar**. Para un grupo: añade el bot al grupo y escribe algo en él.
4. Pulsa **Buscar chats**, marca a quién avisar y guarda.

El token se guarda en Firestore, dentro del hogar, y no en el código. Si alguna vez se filtra, envía `/revoke` a @BotFather y pega el token nuevo.

Si «Buscar chats» falla porque el navegador no deja leer la respuesta de Telegram, la app ofrece añadir el chat a mano por su número. El envío funciona igual.

## Actualizar

Sustituye los archivos de `public/` **excepto `firebase-config.js`** y ejecuta `firebase deploy`.
