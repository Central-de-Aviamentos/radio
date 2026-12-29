/* Rádio Central de Aviamentos
   Guarda a página e os áudios para a rádio abrir e continuar tocando mesmo se a internet cair.
   Página e ajustes: sempre a versão da rede; sem rede, a última cópia. Áudios: a cópia guardada, inclusive em pedaços. */
const SHELL='radio-pagina-v1',AUDIO='radio-audio-v1';
const BASE=['./','index.html','radio.json','manifest.json','logo.png','marca.png','nome.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();
  /* guarda a página já na primeira visita, para ela abrir sem internet a partir de então */
  e.waitUntil(caches.open(SHELL).then(c=>Promise.all(BASE.map(async f=>{try{const u=new URL(f,self.registration.scope),r=await fetch(u,{cache:'no-cache'});if(r.ok)await c.put(u.origin+u.pathname,r)}catch(err){}}))).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('radio-pagina-')&&k!==SHELL)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);if(u.origin!==location.origin)return;
  e.respondWith(u.pathname.includes('/audio/')?audio(r,u):page(r,u));
});
async function page(req,u){
  const key=u.origin+u.pathname;
  try{
    const res=await fetch(req);
    if(res&&res.ok&&res.type==='basic'){const c=await caches.open(SHELL);c.put(key,res.clone()).catch(()=>{})}
    return res;
  }catch(err){
    const c=await caches.open(SHELL),hit=await c.match(key);
    if(hit)return hit;
    throw err;
  }
}
async function audio(req,u){
  const c=await caches.open(AUDIO),hit=await c.match(u.origin+u.pathname);
  if(!hit)return fetch(req);
  const range=req.headers.get('range'),m=range&&/bytes=(\d*)-(\d*)/.exec(range);
  if(!m)return hit;
  const b=await hit.blob(),size=b.size;
  const start=m[1]===''?Math.max(0,size-(+m[2]||0)):+m[1];
  const end=m[1]!==''&&m[2]!==''?Math.min(+m[2],size-1):size-1;
  if(start>=size||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
  return new Response(b.slice(start,end+1),{status:206,statusText:'Partial Content',headers:{
    'Content-Type':hit.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${start}-${end}/${size}`,
    'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
}
