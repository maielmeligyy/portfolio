const prefix='driveguard-shell-'+self.registration.scope
const version=prefix+'-v1'
const files=['./','./index.html','./style.css','./app.js','./core.js','./scene.js','./model.js']
const paths=new Set(files.map(f=>new URL(f,self.registration.scope).href))
self.addEventListener('install',e=>e.waitUntil(
  caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting())
))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const key of await caches.keys())
    if(key.startsWith(prefix+'-v') && key!==version) await caches.delete(key)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method==='GET' && paths.has(e.request.url))
    e.respondWith(caches.open(version).then(async c=>(await c.match(e.request))||fetch(e.request)))
})
