'use strict';
// Public offline content only. Never intercept community, AI, analytics or authenticated APIs.
const SHELL='ally-lab-offline-v2-shell', DATA='ally-lab-offline-v2-data', IMAGES='ally-lab-offline-v2-images';
const PREFIX='ally-lab-offline-';
const STATE='/__ally_offline_state__';
const PAGES=['/','/news','/ports','/emulacion','/gratis','/buscar','/herramientas','/deals'];
const pagePath=p=>p==='/index.html'?'/':p.replace(/\.html$/,'');
const CONSOLES='nes snes n64 gb gbc gba psx ps2 dreamcast atari2600 3ds nds gamecube switch wii wiiu psp psvita gamegear mastersystem megadrive saturn xbox xbox360'.split(' ');
const RETRO='https://raw.githubusercontent.com/Arley4d/DescargaMasiva/main/';
const FREE='https://raw.githubusercontent.com/Brunoo1998/Ally-Lab/promociones/';
const SHELL_FILES=[
'/offline.html','/manifest.webmanifest','/pwa.js','/herramientas.css','/herramientas.js','/tools-integrated.css?v=1','/mobile-nav.css?v=nav-8','/ally-ai.js?v=nav-8','/deals.css','/deals.js','/deals.css?v=media-1','/deals.css?v=integracion-1','/deals.js?v=media-1','/deals.css?v=integrado-2','/deals.js?v=integrado-2','/mobile-nav.css?v=deals-2','/lab-controls.js?v=deals-2','/ally-ai.js?v=deals-2',
'/style.css','/style.css?v=42','/style.css?v=21','/capturas.css?v=41','/app.js?v=account-3','/lab.css?v=82','/dashboard.css?v=82','/lab-controls.js?v=polish-1','/fps-lab.css?v=hardware-3','/mobile-nav.css?v=community-2','/ally-ai.css?v=9','/ally-ai.js?v=community-2','/game-detail.css?v=benchmarks-1','/buscar.css?v=compact-profile-1','/buscar-launch.js?v=2','/lab-account.js?v=3','/news.css?v=34','/news.js?v=rog-ally-updates','/ports.css','/ports.js?v=hardware-4','/emulacion.css?v=87','/descargamasiva.js?v=ally-ai-1','/gratis.css?v=55','/gratis.js?v=sin-itch-1','/buscar.js?v=retro-2',
'/videos.js?v=41','/capturas.js?v=detail-preview-2','/simulador.js?v=hardware-4','/hardware.js','/idioma.js?v=20261121','/sim-model.js?v=ally-ai-2','/sim-chart.js?v=fps-studio-2','/model-benchmarks.js?v=2','/retro-403.js?v=79','/retro-emuladores.js?v=83','/ally-sprites.js','/ally-microanimations.js?v=5','/ally-mascot.js?v=5',
'/assets/ally-mark.svg','/assets/nav-icons.svg','/assets/nav-icons.svg?v=71','/assets/consola.webp','/assets/fonts/inter.woff2','/assets/fonts/space-grotesk.woff2','/assets/ally-portrait.webp','/assets/ally-sprites.webp'];
const CORE_DATA=['/datos/catalogo.json','/datos/ports.json','/datos/news.json','/datos/gratis.json'];
const EXTRA_DATA=['/datos/capturas.json','/datos/videos.json','/datos/retro-busqueda.json',FREE+'gratis.json',FREE+'gratis-otras-tiendas.json'];
const local=u=>u.origin===self.location.origin;
const publicRemote=u=>u.origin==='https://raw.githubusercontent.com'&&!u.search&&(
  CONSOLES.some(k=>u.href===RETRO+k+'.jsonl')||u.href===FREE+'gratis.json'||u.href===FREE+'gratis-otras-tiendas.json');
const publicData=u=>local(u)&&(/^\/datos\/(?:catalogo|ports|news|gratis|capturas|videos|retro-busqueda|\d{4}-\d{2})\.json$/.test(u.pathname)||/^\/datos\/retro-caratulas\/[a-z0-9-]+\.json\.gz$/.test(u.pathname));
const publicStatic=u=>local(u)&&(SHELL_FILES.some(p=>new URL(p,self.location.origin).pathname===u.pathname)||/^\/assets\/(?!.*\.\.)[^?]+\.(?:svg|webp|png|jpe?g|woff2?)$/i.test(u.pathname));
const dataKey=u=>local(u)?u.origin+u.pathname:u.href;
const keyFor=(u,kind)=>kind===DATA?dataKey(u):u.href;
const stateCache=()=>caches.open(DATA);
async function readState(){try{const r=await (await stateCache()).match(STATE);return r?await r.json():{};}catch{return {};}}
async function writeState(s){try{await (await stateCache()).put(STATE,new Response(JSON.stringify(s),{headers:{'Content-Type':'application/json'}}));}catch{}}
async function save(cacheName,key,response){
  try{const c=await caches.open(cacheName);await c.put(key,response.clone());
    if(cacheName===IMAGES){const keys=await c.keys();for(const k of keys.slice(0,Math.max(0,keys.length-120)))await c.delete(k);}
    return true;
  }catch{return false;}
}
const cacheable=r=>r.ok&&r.status!==206&&!/no-store|private/i.test(r.headers.get('Cache-Control')||'')&&!r.headers.has('Content-Range');
async function networkFirst(request,kind,key,{navigation=false}={}){
  const c=await caches.open(kind);
  try{
    const response=await fetch(request,{cache:'no-cache'});
    if(cacheable(response))await save(kind,key,response);
    if(response.status>=500){const old=await c.match(key);if(old)return old;}
    return response;
  }catch(error){
    const old=await c.match(key);
    if(old)return old;
    if(navigation)return (await caches.match('/offline.html'))||new Response('Ally Lab: sin conexión',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    return new Response('Sin conexión: recurso no guardado',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
}
async function imageResponse(request,key){
  const c=await caches.open(IMAGES);
  // Network-first keeps covers current; retain only a bounded set of viewed local covers.
  try{const r=await fetch(request);if(cacheable(r))await save(IMAGES,key,r);return r;}
  catch{return (await c.match(key))||new Response('',{status:503});}
}
self.addEventListener('install',event=>event.waitUntil(caches.open(SHELL).then(c=>c.add('/offline.html')).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(PREFIX)&&![SHELL,DATA,IMAGES].includes(k)).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url);
  if(r.method!=='GET'||r.headers.has('Authorization')||r.headers.has('Range'))return;
  if(r.mode==='navigate'&&local(u)&&PAGES.includes(pagePath(u.pathname))){
    event.respondWith(networkFirst(r,SHELL,u.origin+pagePath(u.pathname),{navigation:true}));return;
  }
  if(publicData(u)||publicRemote(u)){event.respondWith(networkFirst(r,DATA,dataKey(u)));return;}
  if(publicStatic(u)){
    const shellAsset=SHELL_FILES.some(p=>new URL(p,self.location.origin).pathname===u.pathname);
    if(r.destination==='image'&&!shellAsset){event.respondWith(imageResponse(r,u.href));return;}
    event.respondWith(networkFirst(r,SHELL,u.href));
  }
});
async function fetchForSync(url,kind){
  const u=new URL(url,self.location.origin);
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
  try{
    const response=await fetch(u.href,{cache:'no-cache',credentials:'omit',signal:controller.signal});
    if(!cacheable(response))return null;
    const key=keyFor(u,kind);
    if(!await save(kind,key,response))return null;
    return response;
  }catch{return null;}finally{clearTimeout(timer);}
}
async function pool(items,fn,workers=4){
  let next=0;const results=[];
  await Promise.all(Array.from({length:Math.min(workers,items.length)},async()=>{while(next<items.length){const i=next++;try{results[i]=await fn(items[i]);}catch{results[i]=null;}}}));
  return results;
}
let syncing=null;
async function broadcast(state){for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true}))client.postMessage({type:'ALLY_OFFLINE_STATUS',...state});}
async function sync(force,includeRetro=true){
  const old=await readState(), now=Date.now();
  if(old.schema===9&&old.retro===includeRetro&&old.lastAttempt&&now-old.lastAttempt<(force?60000:old.complete?6*3600000:5*60000))return old;
  const pending={...old,syncing:true,lastAttempt:now};
  await writeState({...pending,syncing:false});await broadcast(pending);
  const shellResults=await pool([...PAGES,...SHELL_FILES],url=>fetchForSync(url,SHELL));
  const catalog=await fetchForSync(CORE_DATA[0],DATA);
  let months=[],validCatalog=false;
  try{const parsed=await catalog.json();if(Array.isArray(parsed.games)&&parsed.games.length){months=[...new Set(parsed.games.map(g=>String(g.published||'').slice(0,7)).filter(m=>/^\d{4}-\d{2}$/.test(m)))];validCatalog=months.length>0;}}catch{}
  const core=[...CORE_DATA.slice(1),...months.map(m=>'/datos/'+m+'.json'),...(includeRetro?CONSOLES.map(k=>RETRO+k+'.jsonl'):[])];
  const coreResults=await pool(core,url=>fetchForSync(url,DATA));
  const extras=await pool(EXTRA_DATA,url=>fetchForSync(url,DATA));
  const required=shellResults.length+1+core.length;
  const saved=shellResults.filter(Boolean).length+Number(validCatalog)+coreResults.filter(Boolean).length;
  const complete=saved===required;
  const state={schema:9,retro:includeRetro,syncing:false,lastAttempt:now,lastSync:complete?Date.now():old.lastSync||null,lastPartial:saved>0?Date.now():old.lastPartial||null,complete,saved,required,extras:extras.filter(Boolean).length,extraTotal:extras.length};
  await writeState(state);await broadcast(state);return state;
}
self.addEventListener('message',event=>{
  if(!event.data||!['ALLY_OFFLINE_SYNC','ALLY_OFFLINE_GET_STATUS'].includes(event.data.type))return;
  event.waitUntil((async()=>{
    if(event.data.type==='ALLY_OFFLINE_GET_STATUS'){event.source?.postMessage({type:'ALLY_OFFLINE_STATUS',...(await readState()),syncing:!!syncing});return;}
    if(!syncing)syncing=sync(event.data.force===true,event.data.retro!==false).finally(()=>{syncing=null;});
    try{const state=await syncing;event.source?.postMessage({type:'ALLY_OFFLINE_STATUS',...state});}catch{event.source?.postMessage({type:'ALLY_OFFLINE_STATUS',...(await readState()),syncing:false});}
  })());
});
