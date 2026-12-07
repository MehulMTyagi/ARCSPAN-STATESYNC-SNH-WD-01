/* Service worker scope is the static storefront. Authentication traffic is never cached. */
const CACHE = "switchyard-state-__BUILD__";
const NEXT_ASSETS = /* NEXT_EXPORT_ASSETS */ [];
const SHELL = ["/", "/index.html", "/style.css", "/storefront.js", "/img/slider-brick.jpg", "/img/search.png", "/img/arcspan.svg", "/img/akatab-400.woff2", "/img/akatab-700.woff2", "/img/catalog/asus-zenbook-14-oled.webp"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...SHELL,...NEXT_ASSETS,"/style.css?v=__BUILD__","/storefront.js?v=__BUILD__"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key=>key.startsWith("switchyard-state-") && key!==CACHE)
    .map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request=event.request, url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin||url.pathname.startsWith("/api/")) return;
  if(request.mode==="navigate") {
    event.respondWith(fetch(request).catch(()=>caches.open(CACHE).then(cache=>cache.match("/index.html"))));
  } else if(SHELL.includes(url.pathname)||NEXT_ASSETS.includes(url.pathname)||url.pathname.startsWith("/img/")) {
    event.respondWith(caches.open(CACHE).then(async cache=>{
      const found=await cache.match(request);
      if(found) return found;
      const response=await fetch(request);
      if(response.ok) await cache.put(request,response.clone());
      return response;
    }));
  }
});
