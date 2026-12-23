const CACHE='amazon-erp-v4-6-0-2-static';
const APP_SHELL='./index.html';
self.addEventListener('install',event=>{self.skipWaiting();});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    // 只清理 v4 自己的旧缓存，绝不删除仍在使用的 v3 网站缓存。
    await Promise.all(keys.filter(k=>k.startsWith('amazon-erp-v4-')&&k!==CACHE).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(!/^https?:$/.test(url.protocol))return;
  // 云端业务 JSON 永远走网络，不能由旧缓存覆盖新数据。
  if(/(?:manifest|users|config|actions|data_\d+)\.json(?:$|\?)/.test(url.pathname+url.search)||url.hostname==='raw.githubusercontent.com')return;
  if(req.mode==='navigate'){
    event.respondWith((async()=>{
      try{
        const res=await fetch(req);
        if(res.ok){const cache=await caches.open(CACHE);await cache.put(APP_SHELL,res.clone());}
        return res;
      }catch(e){
        const cached=await caches.match(APP_SHELL);
        if(cached)return cached;
        throw e;
      }
    })());
    return;
  }
  // 固定版本的 Vue/ECharts/SheetJS 与本地图标可缓存；HTML 不在这里做缓存优先。
  if(url.origin===self.location.origin||url.hostname==='cdn.jsdelivr.net'){
    event.respondWith((async()=>{
      const cached=await caches.match(req);
      if(cached)return cached;
      const res=await fetch(req);
      if(res.ok){const cache=await caches.open(CACHE);await cache.put(req,res.clone());}
      return res;
    })());
  }
});
