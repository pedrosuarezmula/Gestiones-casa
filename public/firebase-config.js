// ================================================================
//  Configuración de Firebase
//
//  - Con `firebaseConfig = null` la app arranca en MODO DEMO:
//    sin cuenta y con datos de ejemplo guardados solo en el
//    navegador (es lo que se publica en GitHub Pages).
//  - Para usarla de verdad, pega aquí la configuración de tu
//    proyecto (Consola de Firebase > Configuración del proyecto >
//    Tus apps > SDK). Ver docs/instalacion.md.
//
//  Estos valores no son secretos: identifican el proyecto y van
//  en cualquier web que use Firebase. Lo que protege los datos
//  son las reglas de firestore.rules.
// ================================================================
export const firebaseConfig = null;
/* Ejemplo:
export const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "tu-proyecto.firebaseapp.com",
  projectId: "tu-proyecto",
  storageBucket: "tu-proyecto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
*/

// true = entrar sin iniciar sesión mientras configuras (necesita la
// regla de pruebas de firestore.rules). En producción: false.
export const MODO_PRUEBAS = false;
