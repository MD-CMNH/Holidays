// แคชเฉพาะไฟล์หน้าแอปไว้เปิดเร็ว/เปิดได้ตอนเน็ตไม่ดี ไม่แคชข้อมูลจาก Google Apps Script
const CACHE='cmnh-app-v33';
const SHELL=['home.html','staff.html','guide.html','index.html','hrx.js','forms.js','forms/tql-logo.jpg','forms/cmnh-logo.png','forms/cmcc-logo.png','vendor/qrcode.js','vendor/html2canvas.min.js','apply.html','phone.html','phone.js','app.css','theme.css','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('.mp4'))return; // API calls go straight to the network
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
