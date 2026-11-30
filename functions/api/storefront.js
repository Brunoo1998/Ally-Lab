// Public regional storefront snapshot; no account, token or personal data.
const SOURCE='https://store.steampowered.com/api/featuredcategories?cc=es&l=spanish';
const valid=x=>x&&x.type===0&&x.windows_available===true&&Number.isSafeInteger(x.id)&&x.id>0&&typeof x.name==='string'&&x.name.trim();
function asset(v){try{const u=new URL(v);return u.protocol==='https:'&&/(^|\.)steamstatic\.com$/.test(u.hostname)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
const clean=x=>({cover:asset(x.large_capsule_image)||asset(x.header_image)||asset(x.small_capsule_image),id:x.id,title:x.name.trim().slice(0,200),url:'https://store.steampowered.com/app/'+x.id+'/?cc=es&l=spanish',controller:x.controller_support==='full'?'Completo':x.controller_support==='partial'?'Parcial':null});
async function fetchJSON(url,ttl=10800){
 const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(6000),cf:{cacheTtl:ttl,cacheEverything:true}});
 if(!r.ok)throw Error('Steam no disponible');
 return r.json();
}
export async function onRequestGet(ctx){
 const cache=globalThis.caches?.default;
 const key=new Request(new URL('/api/storefront?schema=2',ctx.request.url).href);
 const hit=cache&&await cache.match(key).catch(()=>null);
 if(hit)return hit;
 try{
  const data=await fetchJSON(SOURCE);
  if(!Array.isArray(data?.specials?.items)||!Array.isArray(data?.coming_soon?.items))throw Error('Formato inválido');
  const now=Date.now();
  const deals=data.specials.items.filter(x=>valid(x)&&x.currency==='EUR'&&x.discounted===true&&Number.isInteger(x.original_price)&&Number.isInteger(x.final_price)&&x.final_price>0&&x.final_price<x.original_price&&Number.isInteger(x.discount_percent)&&x.discount_percent>0&&x.discount_percent<=100&&(!x.discount_expiration||x.discount_expiration*1000>now)).slice(0,20).map(x=>({...clean(x),price:x.final_price,original:x.original_price,discount:x.discount_percent,until:Number.isSafeInteger(x.discount_expiration)&&x.discount_expiration>0?x.discount_expiration:null}));
  const candidates=data.coming_soon.items.filter(valid).slice(0,10);
  // Only a bounded number of extra lookups, using IDs returned by Steam.
  const upcoming=(await Promise.all(candidates.map(async (x,i)=>{
   const item=clean(x);let release=null;
   if(i<6)try{
    const details=await fetchJSON('https://store.steampowered.com/api/appdetails?appids='+x.id+'&cc=es&l=spanish',21600);
    const d=details?.[String(x.id)];
    if(d?.success&&d.data?.release_date?.coming_soon===false)return null;
    if(d?.success&&typeof d.data?.release_date?.date==='string')release=d.data.release_date.date.slice(0,100);
   }catch{}
   return {...item,release};
  }))).filter(Boolean);
  const response=Response.json({checked:new Date().toISOString(),region:'ES',source:SOURCE,deals,upcoming},{headers:{'Cache-Control':'public, max-age=10800','X-Content-Type-Options':'nosniff'}});
  if(cache)ctx.waitUntil(cache.put(key,response.clone()).catch(()=>{}));
  return response;
 }catch{return Response.json({error:'Steam no responde. Confirma los datos en la tienda oficial.'},{status:503,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
}
