const CACHE='habiction-shell-v8';
const PATHS=['./','./index.html','./css/style.css?v=8','./js/app.js?v=8','./js/google-config.js?v=8','./js/google.js?v=8','./js/coach-v3.js?v=8','./js/register.js?v=8','./fonts/fredoka.woff2','./manifest.webmanifest','./icons/icon.svg'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(PATHS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>/^habiction-/.test(key)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const {request}=event;
 if(request.method!=='GET'||request.headers.has('Authorization'))return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 if(request.mode==='navigate'&&url.pathname.startsWith(new URL('./',self.location.href).pathname)){
  event.respondWith(fetch(request).catch(()=>caches.match('./index.html')));return;
 }
 if(PATHS.some(path=>new URL(path,self.location.href).href===url.href))event.respondWith(caches.match(request).then(hit=>hit||fetch(request)));
});
