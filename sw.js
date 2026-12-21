const CACHE='swy-owner-shell-v4';
const SHELL=['./','./index.html','./styles.css','./app.js','./config.js','./manifest.json','./icon.svg'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key))))));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.pathname.includes('/v1/'))return;event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)))});
