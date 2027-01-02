const V='gites-depo-v11';
const SHELL=[
  './',
  'index.html',
  'style.css?v=11',
  'app.js?v=11',
  'angel-3kb-bg.png?v=11',
  'firebase-config.js',
  'manifest.webmanifest?v=5',
  'g.svg?v=5',
  'icon-192.png?v=5',
  'apple-touch-icon.png?v=5'
];
self.addEventListener('install',e=>{
  e.waitUntil(
    caches.open(V).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u))))
  );
  self.skipWaiting();
});
self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x))))
  );
  self.clients.claim();
});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!(u.origin===location.origin||u.hostname==='www.gstatic.com'))return;
  e.respondWith(
    fetch(e.request).then(r=>{
      if(r&&r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c));}
      return r;
    }).catch(()=>caches.match(e.request))
  );
});
