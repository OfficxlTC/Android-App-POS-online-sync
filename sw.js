/* Keeps a copy of the app screens so the app opens offline. Sales data is never stored here.
   The network copy is used first, so new uploads reach installed phones without renaming the cache. */
const CACHE='swy-owner-shell-v8';
const SHELL=['./','./index.html','./styles.css','./app.js','./config.js','./manifest.json','./icon.svg','./icon-192.png'];
const SHELL_URLS=new Set(SHELL.map(path=>new URL(path,self.registration.scope).href));
const SLOW_NETWORK_MS=4000;

self.addEventListener('install',event=>{
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)));
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url),key=url.origin+url.pathname;
  if(event.request.method!=='GET'||!SHELL_URLS.has(key))return;
  const network=fetch(event.request).then(async response=>{
    if(response.ok){const copy=response.clone(),cache=await caches.open(CACHE);event.waitUntil(cache.put(key,copy).catch(()=>{}))}
    return response;
  });
  event.waitUntil(network.catch(()=>{}));
  event.respondWith((async()=>{
    const cached=await (await caches.open(CACHE)).match(key);
    if(!cached)return network;
    const slow=new Promise(resolve=>setTimeout(()=>resolve(cached),SLOW_NETWORK_MS));
    return Promise.race([network.catch(()=>cached),slow]);
  })());
});
