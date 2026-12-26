/* Service worker Kasir Scan (versi offline). Hanya menangani kasir-offline.html,
   ikon, dan pustaka CDN. kasir-scan.html (versi online) tidak disentuh. */
var VER='kasir-offline-v3';
var CORE=['./kasir-offline.html','./manifest.json','./icon-192.png','./icon-512.png'];
var LIBS=[
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap'
];
var HOSTS=['cdnjs.cloudflare.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',function(e){
  e.waitUntil(caches.open(VER).then(function(c){
    return c.addAll(CORE).then(function(){return c.add('./config.js').catch(function(){})}).then(function(){
      /* pustaka CDN dicoba satu per satu; gagal satu tidak membatalkan pemasangan */
      return Promise.all(LIBS.map(function(u){return fetch(u).then(function(r){if(r.ok)return c.put(u,r)}).catch(function(){})}));
    });
  }).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){
    return Promise.all(ks.filter(function(k){return k!==VER&&k.indexOf('kasir-offline-')===0}).map(function(k){return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});
function timeout(ms){return new Promise(function(_,rej){setTimeout(function(){rej(new Error('timeout'))},ms)})}
self.addEventListener('fetch',function(e){
  var req=e.request;if(req.method!=='GET')return;
  var url=new URL(req.url);
  var mine=url.origin===self.location.origin&&/\/(kasir-offline\.html|config\.js|manifest\.json|icon-192\.png|icon-512\.png)$/.test(url.pathname);
  var isHtml=mine&&/(kasir-offline\.html|config\.js)$/.test(url.pathname);
  if(isHtml){
    /* utamakan versi terbaru saat ada internet; kalau lambat atau mati, pakai simpanan */
    var key=url.origin+url.pathname;
    e.respondWith(
      Promise.race([fetch(req),timeout(3500)]).then(function(r){
        if(r&&r.ok){var cp=r.clone();caches.open(VER).then(function(c){c.put(key,cp)})}
        return r;
      }).catch(function(){return caches.match(key).then(function(m){return m||Response.error()})})
    );
    return;
  }
  if(mine||HOSTS.indexOf(url.hostname)>-1){
    e.respondWith(caches.match(req).then(function(m){
      if(m)return m;
      return fetch(req).then(function(r){
        if(r&&(r.ok||r.type==='opaque')){var cp=r.clone();caches.open(VER).then(function(c){c.put(req,cp)})}
        return r;
      });
    }));
  }
});
