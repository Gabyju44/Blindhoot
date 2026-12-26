/* Réseau d'abord, copie locale si la connexion lâche. Les extraits audio ne sont jamais gardés. */
const C="blindhoot-8";
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(["./","design/structure.css","design/da.js","design/rideau.js","design/da/musichall.css","design/da/musichall/rideau.webp","design/da/musichall/feston.webp","design/da/musichall/disque.webp","design/da/musichall/disque-note.webp","design/da/musichall/casque.webp","design/ecrans.js","design/peluches.js","jsqr.js","reseau.js","moteur.js","avatars/couronne.webp"])).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith("blindhoot-")).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin&&!/^fonts\./.test(u.hostname))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||Response.error()))});
