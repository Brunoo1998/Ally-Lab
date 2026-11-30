// Public media for featured Windows games, loaded only when the user opens a detail.
const SOURCE='https://store.steampowered.com/api/featuredcategories?cc=es&l=spanish';
function asset(v){try{const u=new URL(v);return u.protocol==='https:'&&/(^|\.)steamstatic\.com$/.test(u.hostname)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':status===200?'public, max-age=21600':'no-store','X-Content-Type-Options':'nosniff'}});
async function fetchJSON(url,ttl){const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(6000),cf:{cacheTtl:ttl,cacheEverything:true}});if(!r.ok)throw Error('Steam no disponible');return r.json();}
export async function onRequestGet(ctx){
 const u=new URL(ctx.request.url),id=u.searchParams.get('app');
 if(!/^[1-9]\d{0,9}$/.test(id||''))return json({error:'Juego no válido.'},400);
 const cache=globalThis.caches?.default,key=new Request(new URL('/api/storefront-media?app='+id,ctx.request.url));
 const hit=cache&&await cache.match(key).catch(()=>null);if(hit)return hit;
 try{
  const featured=await fetchJSON(SOURCE,10800);
  const items=[...(featured?.specials?.items||[]),...(featured?.coming_soon?.items||[])];
  if(!items.some(x=>x.type===0&&x.windows_available===true&&String(x.id)===id))return json({error:'El juego ya no está en la selección destacada.'},404);
  const response=await fetchJSON('https://store.steampowered.com/api/appdetails?appids='+id+'&cc=es&l=spanish',21600);
  const d=response?.[id]?.data;if(!response?.[id]?.success||!d)return json({error:'La ficha oficial todavía no está disponible.'},404);
  const shots=(Array.isArray(d.screenshots)?d.screenshots:[]).slice(0,6).map(s=>({thumb:asset(s.path_thumbnail),full:asset(s.path_full)})).filter(s=>s.thumb||s.full);
  const movies=(Array.isArray(d.movies)?d.movies:[]).slice(0,12).map(m=>({name:String(m.name||'Tráiler oficial').slice(0,160),poster:asset(m.thumbnail),mp4:asset(m.mp4?.max)||asset(m.mp4?.['480']),webm:asset(m.webm?.max)||asset(m.webm?.['480']),hls:asset(m.hls_h264)})).filter(m=>m.mp4||m.webm||m.hls||m.poster);
  const trailer=movies.find(m=>m.mp4||m.webm||m.hls)||movies[0]||null;
  const result=json({id:Number(id),cover:asset(d.header_image),description:typeof d.short_description==='string'?d.short_description.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,1300):'',release:typeof d.release_date?.date==='string'?d.release_date.date.slice(0,100):null,shots,trailer});
  if(cache)ctx.waitUntil(cache.put(key,result.clone()).catch(()=>{}));return result;
 }catch{return json({error:'No se han podido consultar los contenidos de Steam.'},503);}
}
