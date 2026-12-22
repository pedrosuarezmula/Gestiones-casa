// MODO DEMO: imitación de firebase/auth. En la demo no hay inicio de sesión.
export const getAuth = () => ({currentUser: null});
export class GoogleAuthProvider { setCustomParameters() {} }
export const signInWithPopup = async () => {};
export const signInWithRedirect = async () => {};
export const signOut = async () => {};
export const onAuthStateChanged = (auth, cb) => { setTimeout(() => cb(null), 0); return () => {}; };
