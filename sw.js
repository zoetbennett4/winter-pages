const CACHE='winter-pages-v3';
const ASSETS=['./','./index.html','./styles.css?v=3','./app.js?v=3','./planner.js','./pomodoro.js','./manifest.webmanifest','./icon.svg','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(ASSETS);await self.skipWaiting();})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('winter-pages-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  const root=new URL('./',self.location.href);
  const allowed=ASSETS.some(p=>new URL(p,root).pathname===url.pathname);
  if(!allowed)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(event.request);
      if(response.ok&&!response.redirected&&new URL(response.url).origin===url.origin)await cache.put(event.request,response.clone());
      return response;
    }catch(error){
      const cached=await cache.match(event.request,{ignoreSearch:true});
      if(cached)return cached;
      if(event.request.mode==='navigate'){const index=await cache.match(new URL('./index.html',root));if(index)return index;}
      throw error;
    }
  })());
});
