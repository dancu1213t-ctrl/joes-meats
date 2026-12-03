const cacheName='joes-demo-v29';
const shell=['./','./index.html','./style.css','./app.js','./manifest.webmanifest',...['logo','hero','ribeye','strip','filet','pork','chicken'].map(name=>'./assets/'+name+'.jpg'),'./assets/icon-192.png','./assets/icon-512.png','./assets/qr.js','./assets/logo.png','./assets/rewards-banner.png','./assets/grill-banner.png','./assets/club-banner.png','./assets/ribeye-banner.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('joes-demo-')&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET'||new URL(event.request.url).origin!==location.origin)return;
 event.respondWith(fetch(event.request).catch(async()=>await caches.match(event.request)||(event.request.mode==='navigate'?await caches.match('./index.html'):Response.error())));
});
self.addEventListener('push',event=>{
 let payload;
 try{payload=event.data?.json();}catch{return;}
 if(!payload?.title)return;
 event.waitUntil(self.registration.showNotification(payload.title,{
  body:payload.body||'',icon:'./assets/icon-192.png',badge:'./assets/icon-192.png',data:{url:'/#rewards'}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const url=new URL('/#rewards',self.location.origin).href;
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=windows.find(item=>new URL(item.url).origin===self.location.origin);
  if(client){await client.navigate(url);await client.focus();}else await self.clients.openWindow(url);
 })());
});
