// Utilidades de texto y categorías de la compra. Sin dependencias: se puede usar en el navegador y en Node (tests).

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
export const key = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'x';
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clean = (s, n = 80) => cap(String(s || '').trim().replace(/\s+/g, ' ')).slice(0, n);

/* ---------- pasillos y adivinar categoría ---------- */
export const CATS = [
  ['fruta','Fruta y verdura','#3f9d4a','manzana,pera,platano,naranja,limon,fresa,uva,melon,sandia,kiwi,aguacate,tomate,lechuga,cebolla,ajo,patata,zanahoria,pimiento,pepino,calabacin,berenjena,espinaca,brocoli,champinon,seta,fruta,verdura,perejil,mandarina,pina,mango,judia verde,calabaza,puerro,coliflor,cilantro,albahaca'],
  ['carne','Carne y pescado','#d2453a','pollo,pechuga,carne,ternera,cerdo,lomo,filete,hamburguesa,salchicha,chorizo,jamon,pavo,pescado,merluza,salmon,atun fresco,gamba,langostino,bacalao,sardina,mejillon,calamar,costilla,carne picada,fuet,salchichon'],
  ['lacteo','Lácteos y huevos','#4a8fd1','leche,yogur,queso,mantequilla,nata,huevo,kefir,batido,cuajada'],
  ['pan','Panadería','#c98a2b','pan,barra,baguette,tostada,bolleria,croissant,magdalena,galleta,bizcocho,pan de molde'],
  ['despensa','Despensa','#a0662f','arroz,pasta,macarron,espagueti,lenteja,garbanzo,alubia,aceite,vinagre,sal,azucar,harina,cafe,cacao,cereal,tomate frito,conserva,atun,especia,salsa,mayonesa,ketchup,miel,mermelada,caldo,levadura,pimienta,oregano,chocolate,patatas fritas,frutos secos'],
  ['congelado','Congelados','#55b3c4','congelado,helado,pizza,guisante,croqueta,hielo,verdura congelada'],
  ['bebida','Bebidas','#8a5cc2','agua,cerveza,vino,refresco,zumo,cola,tonica,gaseosa,leche de avena'],
  ['limpieza','Limpieza y hogar','#2f8f86','lejia,detergente,suavizante,friegasuelos,lavavajillas,estropajo,bayeta,bolsa de basura,bolsas de basura,papel de cocina,papel aluminio,film,servilleta,fregona,pila,bombilla,limpiacristales,ambientador'],
  ['higiene','Higiene','#d46aa0','champu,gel,jabon,pasta de dientes,cepillo de dientes,desodorante,papel higienico,compresa,tampon,panal,toallita,crema,colonia,cuchilla,algodon,bastoncillo,acondicionador'],
  ['otros','Otros','#7a7f87','']
].map(([k, n, c, w]) => ({k, n, c, w: w ? w.split(',') : []}));
export const CAT = Object.fromEntries(CATS.map(c => [c.k, c]));
// Dónde se guarda en casa cada categoría de la compra.
export const CAT2ZONE = {fruta:'nevera', carne:'nevera', lacteo:'nevera', pan:'despensa', despensa:'despensa', congelado:'congelador',
  bebida:'despensa', limpieza:'limpieza', higiene:'bano', otros:'despensa'};
export function guess(name) {
  const n = ' ' + norm(name) + ' '; let best = 'otros', len = 0;
  for (const c of CATS) for (const w of c.w)
    if (w.length > len && new RegExp('[^a-z]' + w + '(s|es)?[^a-z]').test(n)) { best = c.k; len = w.length; }
  return best;
}
