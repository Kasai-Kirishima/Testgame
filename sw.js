const CACHE='zerobrick-static-v1';
const CORE=['./','./index.html','./styles.css','./manifest.webmanifest','./src/main.js','./src/config.js','./src/core/App.js','./src/world/WorldManager.js','./src/player/InputController.js','./src/player/PlayerController.js','./src/systems/PhysicsSystem.js','./src/systems/ToolSystem.js','./src/systems/NexbotSystem.js','./src/systems/SaveSystem.js','./src/systems/SoundSystem.js','./src/ui/UIManager.js','./icons/icon-192.png','./icons/icon-512.png','./icons/icon.svg','./icons/avatar.svg','./assets/models/Bocka.glb','./assets/models/Doska.glb','./assets/models/Kamen1.glb','./assets/models/Kamen2.glb','./assets/models/Kamen3.glb','./assets/models/Kamen4.glb','./assets/models/Kanistra.glb','./assets/models/Znak.glb','./assets/models/chertesh.glb','./assets/models/protochel.glb','./assets/textures/trava.jpg','./assets/textures/send.jpg','./assets/textures/sneg.avif'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{if(response.ok){const copy=response.clone();caches.open(CACHE).then(c=>c.put(event.request,copy));}return response;})));
});
