const CACHE="cabin-drinks-v46";
const SHELL=["./","./index.html","./app.html","./faq.html","./faq.css","./legal.html","./legal.css","./landing.css","./history.css","./about.css","./support.css","./showcase.css","./install.css","./hype.css","./landing.js","./updater.js","./style.css","./multi-order.css","./help.css","./v7.css","./v8.css","./delivery-details.css","./v10.css","./food.css","./usability.css","./v13.css","./app.js","./drink-feedback.js","./hot-water.js","./manifest.json","./app-icon.svg","./app-seat-map.png","./app-prepare-orders.png","./A1C049B2-7FF4-41EC-9220-E4BF0FF22D71.png","./faq-scan-1-photo.png","./faq-scan-2-review.png","./faq-scan-3-confirmed.png","./scan-demo.mp4","./layover-larry-hero.jpg"];

// Safari refuses to fulfill a navigation with a redirected Response (e.g. Cloudflare Pages'
// automatic /app.html -> /app redirect), so responses are rebuilt without that flag before storage.
async function stripRedirect(response){
  if(!response.redirected)return response;
  const body=await response.arrayBuffer();
  return new Response(body,{status:response.status,statusText:response.statusText,headers:response.headers});
}

const REQUIRED=["./app.html","./app.js","./style.css","./multi-order.css","./help.css","./v7.css","./v8.css","./delivery-details.css","./v10.css","./food.css","./usability.css","./v13.css","./install.css","./updater.js","./hot-water.js","./drink-feedback.js"];
async function storeFile(cache,path){
  try{
    const response=await fetch(path,{cache:"no-store"});
    if(!response.ok || response.status===206)return false;
    const type=response.headers.get("content-type")||"";
    if(path.endsWith(".html")&&!type.includes("text/html"))return false;
    if(path.endsWith(".js")&&!/javascript|ecmascript/i.test(type))return false;
    if(path.endsWith(".css")&&!type.includes("text/css"))return false;
    await cache.put(path,await stripRedirect(response));
    return true;
  }catch{return false}
}

async function ensureApp(cache){
  const results=await Promise.all(REQUIRED.map(async path=>
    Boolean(await cache.match(path)) || await storeFile(cache,path)
  ));
  return results.every(Boolean);
}

self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    if(!await ensureApp(cache) && self.registration.active){
      throw new Error("Keep the installed version until the new app files are available");
    }
    await Promise.all(SHELL.filter(path=>!REQUIRED.includes(path)).map(path=>storeFile(cache,path)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>/^cabin-drinks-v\d+$/.test(key)&&key!==CACHE).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("message",event=>{
  if(event.data!=="check-cabin-offline"||!event.ports[0])return;
  event.waitUntil(caches.open(CACHE).then(ensureApp).catch(()=>false)
    .then(ready=>event.ports[0].postMessage(ready)));
});

self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET")return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;

  if(event.request.mode==="navigate"||url.pathname.endsWith("/landing.js")||url.pathname.endsWith("/updater.js")||url.pathname.endsWith("/about.css")||url.pathname.endsWith("/index.html")){
    event.respondWith((async()=>{
      try{
        const raw=await fetch(event.request,{cache:"no-store"});
        if(raw&&raw.ok){
          const clean=await stripRedirect(raw);
          const copy=clean.clone();
          event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));
          return clean;
        }
        return raw;
      }catch{
        if(event.request.mode==="navigate")return caches.match(/\/app(?:\.html)?\/?$/.test(url.pathname)?"./app.html":"./index.html");
        return caches.match(event.request,{ignoreSearch:true});
      }
    })());
    return;
  }

  event.respondWith((async()=>{
    const cached=await caches.match(event.request,{ignoreSearch:true});
    if(cached)return cached;
    const raw=await fetch(event.request);
    if(raw&&raw.ok){
      const clean=await stripRedirect(raw);
      const copy=clean.clone();
      event.waitUntil(caches.open(CACHE).then(cache=>cache.put(event.request,copy)));
      return clean;
    }
    return raw;
  })());
});
