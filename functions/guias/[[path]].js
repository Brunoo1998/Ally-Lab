// Crawlable guide pages. The interactive catalog remains unchanged.
const SITE='https://ally-lab.pages.dev';
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const idOk=s=>/^[a-z0-9][a-z0-9-]{0,180}$/.test(s);
const urlFor=id=>'/guias/'+encodeURIComponent(id)+'/';
const validSource=s=>{try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='rogallylife.com'?u.href:'';}catch{return '';}};
const cover=g=>/^\.\/assets\/portadas\/\d+\.webp$/.test(g.cover||'')?g.cover.slice(1):'/assets/ally-mark.svg';
async function assetJSON(env,path){const r=await env.ASSETS.fetch(new Request(SITE+path));if(!r.ok)throw Error('Missing data');return r.json();}
function render(title,desc,canonical,body,extra=''){
return '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#080a10"><title>'+esc(title)+'</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+esc(canonical)+'"><meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+esc(canonical)+'">'+extra+'<link rel="icon" href="/assets/ally-mark.svg"><link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/herramientas.css"></head><body><a class="skip" href="#contenido">Saltar al contenido</a><header class="top"><a class="brand" href="/">ALLY <b>LAB</b></a><nav aria-label="Principal"><a href="/">Juegos</a><a href="/herramientas">Herramientas</a><a href="/community/">Comunidad</a></nav></header><main id="contenido" class="wrap">'+body+'</main><footer><a href="/">Ally Lab</a> · Proyecto independiente · Datos de fuentes identificadas</footer></body></html>';
}
function response(html,status=200){return new Response(html,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':status===200?'public, max-age=300':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'Referrer-Policy':'strict-origin-when-cross-origin',...(status===200?{}:{'X-Robots-Tag':'noindex'})}});}
export async function onRequestGet({request,env}){
const u=new URL(request.url),parts=u.pathname.split('/').filter(Boolean),id=parts[1]||'';
if(parts.length>2||parts[0]!=='guias'||(id&&!idOk(id)))return response('Ficha no encontrada',404);
if(u.pathname!==(id?urlFor(id):'/guias/'))return new Response(null,{status:308,headers:{Location:id?urlFor(id):'/guias/'}});
try{
const catalog=await assetJSON(env,'/datos/catalogo.json');const games=catalog.games.filter(g=>idOk(g.id));
if(!id){return response(render('Guías de juegos ROG Ally · Ally Lab','Configuraciones y pruebas de rendimiento para ROG Xbox Ally X.',SITE+'/guias/','<h1>Guías de juegos</h1><p>'+games.length+' juegos del catálogo. Selecciona una ficha para consultar la referencia y abrir sus herramientas.</p><div class="guide-list">'+games.map(g=>'<a href="'+urlFor(g.id)+'">'+esc(g.title)+'</a>').join('')+'</div>'));}
const g=games.find(x=>x.id===id);if(!g)return response(render('Ficha no encontrada · Ally Lab','Ficha no disponible',SITE+urlFor(id),'<h1>Ficha no encontrada</h1><a href="/guias/">Volver a las guías</a>'),404);
const month=String(g.published||'').slice(0,7);let d=null;
if(/^\d{4}-\d{2}$/.test(month)){try{d=(await assetJSON(env,'/datos/'+month+'.json'))[id]}catch{}}
const src=validSource(g.source),desc=g.title+' en Xbox ROG Ally X: configuraciones gráficas y datos de rendimiento publicados, con acceso al simulador.';
const metrics=(d?.metrics||[]).filter(x=>Array.isArray(x)&&x.length>=2).map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('');
const profiles=(d?.profiles||[]).map(p=>'<section class="panel"><h2>'+esc(p.name)+'</h2><dl class="specs">'+(p.rows||[]).filter(x=>Array.isArray(x)&&x.length>=2).map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl></section>').join('');
const body='<a href="/guias/">← Todas las guías</a><section class="panel guide-hero"><img width="144" height="192" src="'+esc(cover(g))+'" alt="Carátula de '+esc(g.title)+'"><div><p class="eyebrow">XBOX ROG ALLY X</p><h1>'+esc(g.title)+'</h1><p>Referencia publicada: '+esc(g.published)+'</p><p>Las cifras dependen de la configuración y condiciones de cada prueba; no son una garantía.</p><a class="button" href="/#juego/'+id+'">Abrir ficha interactiva</a> <a class="button secondary" href="/#juego/'+id+'?sim=1">Simular FPS</a></div></section><section class="panel"><h2>Datos de referencia</h2><dl class="specs">'+(metrics||'<dt>TDP indicado</dt><dd>'+esc(g.power||'No indicado')+'</dd><dt>FPS indicados en el catálogo</dt><dd>'+esc(g.fps||'No indicado')+'</dd>')+'</dl>'+(src?'<p>Fuente original: <a href="'+esc(src)+'" rel="noopener noreferrer">ROG Ally Life</a></p>':'')+'</section>'+profiles+'<section class="panel"><h2>Comparte tu experiencia</h2><p>¿Has probado este juego? Comparte tus resultados con la comunidad.</p><a class="button secondary" href="/herramientas#benchmark">Preparar una prueba</a> <a href="/community/">Ir al foro</a></section>';
return response(render(g.title+' · Configuración para ROG Ally X | Ally Lab',desc,SITE+urlFor(id),body,'<meta property="og:image" content="'+SITE+esc(cover(g))+'">'));
}catch{return response('Guías temporalmente no disponibles. Vuelve a intentarlo.',503);}
}
