import {createModel, labels, scaleLabel, kinds, simulatorTarget} from '../../dist/sim-model.js';
import {modelLabel} from '../../dist/hardware.js';
import {modelBenchmarks,benchmarkSources} from '../../dist/model-benchmarks.js';
import {isBlockedLink} from '../../dist/retro-403.js';
import {retroEmuladores} from '../../dist/retro-emuladores.js';

const remote = 'https://raw.githubusercontent.com/Brunoo1998/Ally-Lab/promociones/';
const consoles = {
  snes:'Super Nintendo|SNES|Super Famicom', nes:'NES|Nintendo Entertainment System|Famicom',
  n64:'Nintendo 64|N64', gba:'Game Boy Advance|GBA', gbc:'Game Boy Color|GBC', gb:'Game Boy|GB',
  ps2:'PlayStation 2|Play Station 2|PS2', psx:'PlayStation|PlayStation 1|PSX|PS1',
  psp:'PlayStation Portable|PSP', psvita:'PlayStation Vita|PS Vita', '3ds':'Nintendo 3DS|3DS',
  nds:'Nintendo DS|NDS', gamecube:'Nintendo GameCube|GameCube', switch:'Nintendo Switch|Switch',
  wiiu:'Nintendo Wii U|Wii U', wii:'Nintendo Wii|Wii', dreamcast:'Dreamcast',
  saturn:'Sega Saturn|Saturn', gamegear:'Sega Game Gear|Game Gear', atari2600:'Atari 2600',
  mastersystem:'Sega Master System|Master System', megadrive:'Sega Mega Drive|Mega Drive|Genesis',
  xbox360:'Xbox 360|X360', xbox:'Xbox original|Xbox'
};
const pages = [
  ['Juegos de PC','/#juegos','catalogo fichas rendimiento juegos pc'],
  ['Simulador de FPS','/#simulador','simulador fps rendimiento optimizar estimar'],
  ['Juegos gratis','/gratis','gratis juegos gratuitos ofertas temporales epic steam gog promociones'],
  ['Retro','/emulacion','retro emulacion consolas roms catalogo'],
  ['Ports y recompilaciones','/ports','ports recompilaciones port recomp zelda'],
  ['Noticias de Ally Lab','/news','noticias novedades actualizaciones amd drivers bios']
];
export const fold = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'')
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const stop = new Set('dime decirme como conseguir mas subir aumentar bajar tener alcanzar puedo poner pongo usar lo seria funciona mejor config a al de del la las el los un una unos unas y o en para por con sin mi me se que quiero jugar busca buscar abre abrelo dame muestra muestrame ensename enseñame ver llevame donde esta cual cuales puedo juego juegos consola consolas mejor configuracion ajustes fps maximo rendimiento recomendado ultimas ultimo alli lab ally'.split(' '));
const id = encodeURIComponent;
const words = s => fold(s).replace(/\bciber\s?punk\b/g,'cyberpunk').split(' ').filter(w => w && !stop.has(w) && !/^\d{1,4}p?$/.test(w));
const safe = x => typeof x === 'string' && /^(https:\/\/|\.\/assets\/)/i.test(x) ? x.replace(/^\.\//,'/') : '';
const publicCard = (title,url,kind,extra={}) => ({title:String(title).slice(0,240),url,kind,...extra});
function editOne(a,b) {
  if(a.length < 4 || Math.abs(a.length-b.length)>1) return false;
  if(a.length>b.length) return editOne(b,a);
  const i=[...a].findIndex((x,j)=>x!==b[j]);
  if(i<0) return b.length-a.length===1;
  return a.length===b.length ? a.slice(i+1)===b.slice(i+1) ||
    (a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)) : a.slice(i)===b.slice(i+1);
}
function rank(title, aliases, query) {
  const key=fold(title), all=fold(aliases), terms=new Set(key.split(' ')), related=new Set(all.split(' '));
  let score=0, hits=0;
  for(const word of query){
    if(terms.has(word)){score+=5;hits++;}
    else if(related.has(word)){score+=3;hits++;}
    else if([...terms].some(t=>editOne(word,t))){score+=2;hits++;}
  }
  if(!hits||hits<Math.ceil(query.length*.6))return 0;
  if(key===query.join(' '))score+=12;
  else if(key.includes(query.join(' ')))score+=6;
  return score - key.length/500;
}
async function json(url,assets) {
  const res=assets ? await assets.fetch(url) : await fetch(url,{signal:AbortSignal.timeout(4500),cf:{cacheTtl:600,cacheEverything:true}});
  if(!res.ok)throw Error('Fuente no disponible');
  return res.json();
}
const local=(ctx,path)=>new URL('/datos/'+path+'.json',ctx.request.url);
const data=(ctx,path)=>json(local(ctx,path),ctx.env.ASSETS);
const optional=p=>p.catch(()=>null);
const buckets = new Map();
async function cached(key,load) {
  const existing=buckets.get(key);
  if(existing&&existing.until>Date.now())return existing.value;
  if(buckets.size>=60)buckets.delete(buckets.keys().next().value);
  const value=Promise.resolve().then(load).catch(error=>{if(buckets.get(key)?.value===value)buckets.delete(key);throw error;});
  buckets.set(key,{until:Date.now()+300000,value});
  return value;
}
function performanceCards(game,detail,question) {
  if(!detail?.profiles?.length)return [];
  const model=createModel(game,detail);
  const desired=Number(question.match(/\b(720|900|1080)p\b/i)?.[1]);
  const target=Number(question.match(/\b(\d{2,3})\s*fps\b/i)?.[1]);
  const watt=Number(question.match(/\b([7-9]|[12]\d|3[0-5])\s*w\b/i)?.[1]);
  const quality=Object.entries({low:'baj[oa]',medium:'medi[oa]',high:'alt[oa]',ultra:'ultra'})
    .find(([,name])=>new RegExp('\\b'+name+'\\b','i').test(question))?.[0];
  const fg=/\b(?:desactiv[oa]|sin)\s+(?:fg|frame generation)/i.test(question)?'off':
    /\b(?:activ[oa]|con)\s+(?:fg|frame generation)/i.test(question)?'on':'';
  const fsr=/\b(?:activo|activar|con)\s+fsr\b/i.test(question);
  const exact=model.anchors.filter(a=>(!desired||a.r===desired)&&(!watt||a.w===watt)&&
    (!quality||a.q===quality)&&(!fg||a.gen===fg)&&(!fsr||/^fsr/i.test(a.scale)));
  const efficiency=/bateria|autonomia|menos consumo|menos energia/.test(fold(question));
  const sorted=(exact.length?exact:model.anchors.length?model.anchors:model.profiles).slice().sort((a,b)=>
    (target?Number(b.gen==='off'&&b.low>=target)-Number(a.gen==='off'&&a.low>=target):0)||
    (efficiency?(a.w||Infinity)-(b.w||Infinity)||0:0)||(b.low||0)-(a.low||0));
  const seen=new Set();
  return sorted.flatMap(a=>{
    const params=new URLSearchParams({sim:'1',profile:String(a.profile)});
    const ref=model.anchors.indexOf(a);
    if(ref>=0)params.set('ref',String(ref));
    if(desired)params.set('r',desired);
    if(watt)params.set('w',watt);
    if(quality)params.set('q',quality);
    if(fg)params.set('gen',fg);
    const scale=fsr ? (/^fsr/i.test(a.scale)?a.scale:model.options(a.profile).scales.find(s=>/^fsr/i.test(s))) : '';
    if(fsr&&!scale)return [];
    if(scale)params.set('scale',scale);
    const setting=simulatorTarget(model,params);
    if(!setting||(desired&&setting.r!==desired)||(watt&&setting.w!==watt)||
       (quality&&setting.q!==quality)||(fg&&setting.gen!==fg))return [];
    const key=[setting.profile,setting.r,setting.w,setting.q,setting.scale,setting.gen].join('|');
    if(seen.has(key))return [];
    seen.add(key);
    const result=model.evaluate(setting);
    if(!result||(!desired&&!watt&&!quality&&!fg&&!fsr&&result.type==='Estimación por catálogo'))return [];
    const fps=result.high!=null&&result.high!==result.low?`${result.low}–${result.high}`:
      (result.limit==='>'?'≥':result.limit==='≈'?'≈':'')+result.low;
    return [{fps,minimum:result.low,comparison:result.type,confidence:result.confidence,reason:result.why,
      kind:kinds[setting.gen],resolution:setting.r?setting.r+'p':'Sin documentar',
      quality:labels[setting.q]||setting.q,tdp:setting.w?setting.w+' W':'Sin documentar',scale:scaleLabel(setting.scale),
      generation:labels[setting.gen]||'Sin documentar',url:'/#juego/'+id(game.id)+'?'+params}];
  }).slice(0,2);
}
async function retro(ctx, key, query) {
  const url='https://raw.githubusercontent.com/Arley4d/DescargaMasiva/main/'+key+'.jsonl';
  const rows=await cached(url,async()=>{
    const response=await fetch(url,{signal:AbortSignal.timeout(9000),cf:{cacheTtl:300,cacheEverything:true}});
    if(!response.ok)throw Error('Retro no disponible');
    const out=[];
    for(const line of (await response.text()).split('\n')){
      if(!line.trim())continue;
      const row=JSON.parse(line);
      if(row.type==='file'&&typeof row.n==='string'&&row.urls?.some(e=>/^https?:\/\//i.test(e.u)))
        out.push([row.n,row.urls.some(e=>/^https?:\/\//i.test(e.u)&&!isBlockedLink(e.u))]);
    }
    return out;
  });
  const ranked=rows.map(([title,links])=>{
    const name=title.replace(/\s*[([][^()[\]]+[)\]].*$/,'');
    const aliases=/ocarina of time/i.test(name)?'ocarina del tiempo oot':/majora/i.test(name)?'mascara de majora':/a link to the past/i.test(name)?'enlace al pasado':'';
    const score=rank(name,aliases,query);
    return {title,links,base:fold(name),score:score>0?score+(/\((?:demo|debug|beta|proto)/i.test(title)?-.4:0):0};
  }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score);
  const families=new Set();
  const selected=ranked.filter(r=>!families.has(r.base)&&families.add(r.base)).slice(0,5);
  if(selected.length<5)selected.push(...ranked.filter(r=>!selected.includes(r)).slice(0,5-selected.length));
  if(!selected.length)return [];
  const response=await optional(ctx.env.ASSETS.fetch(new URL('/datos/retro-caratulas/'+key+'.json.gz',ctx.request.url)));
  let box=null;
  if(response?.ok)box=await optional((async()=>{
    const bytes=new Uint8Array(await response.arrayBuffer());
    return bytes[0]===31&&bytes[1]===139 ? new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json() : JSON.parse(new TextDecoder().decode(bytes));
  })());
  return selected.map(({title,links,score})=>{
    const original=box&&Object.hasOwn(box[1],title)?box[1][title]:'';
    const extra=box?.[2]&&Object.hasOwn(box[2],title)?box[2][title]:null;
    const cover=safe(original?(box[0]?box[0]+id(original):original):extra?'https://images.launchbox-app.com/'+id(extra[0]):'');
    return {...publicCard(title,'/emulacion#consola/'+key+'?juego='+id(title),'Retro',
      {cover,description:consoles[key].split('|')[0]+(links?' · Algunos enlaces requieren iniciar sesión en Archive.org.':' · No hay enlace de descarga visible.')}),
      score};
  });
}
export async function retrieve(ctx, question, context, followup={}) {
  const previous=Array.isArray(context)?context.slice(0,2).filter(v=>typeof v==='string'&&/^[a-z0-9-]{1,150}$/.test(v)):[];
  const follow=fold(question);
  const refer=/^(?:y\b|abre (?:ese|el anterior)|comparalo con el anterior|que pasa si|optimizame este juego|cual de las dos|a cuantos vatios)/.test(follow)
    || /\b(?:jugarlo|jugarla|ponerlo|ponerla|este juego|ese juego)\b/.test(follow);
  const open=/^abre (?:ese|el anterior)/.test(follow);
  const compare=follow==='comparalo con el anterior';
  const normalized=fold(question);
  const nav=normalized.match(/^(?:llevame al?|abre|ir al?|abre el|ver) (?:el |la |las |los )?(juegos gratis|simulador(?: de fps)?|retro|noticias(?: de ally lab)?|ports|catalogo|juegos de pc)$/);
  if(nav){
    const q=nav[1], index=q.includes('gratis')?2:q.includes('simulador')?1:q==='retro'?3:q.includes('noticias')?5:q==='ports'?4:0;
    const [title,url]=pages[index];
    return {direct:true,cards:[publicCard(title,url,'Sección')]};
  }
  const tools=[
    {match:/\b(?:ally fix|mando no (?:funciona|responde)|problemas? (?:con|del) mando|tirones con frame generation)\b/,title:'Ally Fix',url:'/herramientas#fix',answer:'Consulta los pasos de diagnóstico y cambia una sola opción cada vez. Si el problema continúa, describe el modelo y el error en el foro.'},
    {match:/\b(?:ally benchmark|aportar (?:una )?prueba|publicar (?:una )?prueba|compartir (?:mi )?benchmark)\b/,title:'Ally Benchmark',url:'/herramientas#benchmark',answer:'Prepara una prueba con los FPS observados, modelo, TDP, resolución, duración y generación de fotogramas. Se distingue de las mediciones editoriales.'},
    {match:/^(?:(?:abre|ver|calcular|simular|llevame al?) )?(?:simulador de autonomia|autonomia|calculadora de bateria|cuanto dura la bateria)$/,title:'Simulador de autonomía',url:'/herramientas#autonomia',answer:'Introduce la energía disponible y el consumo total en vatios. No uses únicamente el TDP de la APU.'},
    {match:/^(?:(?:abre|ver|llevame al?) )?(?:comparador(?: de consolas)?|herramientas|centro de herramientas)$/,title:'Herramientas de Ally Lab',url:'/herramientas',answer:'Puedes comparar pruebas publicadas, estimar autonomía y compartir benchmarks.'}
  ];
  const tool=tools.find(t=>t.match.test(normalized));if(tool)return {direct:true,cards:[publicCard(tool.title,tool.url,'Herramienta')],answer:tool.answer};
  // Solo se consulta el foro cuando el usuario pide contenido público de la comunidad.
  // Los textos se muestran como referencias, nunca se pasan al modelo como instrucciones.
  if(/\b(?:foro|community|comunidad)\b/.test(normalized)){
    const terms=words(normalized).filter(w=>!['foro','community','comunidad','solucion','soluciones','problema','problemas','publicaciones','publicacion','usuarios','usuario','encuentra','encontrar','sobre','existe','alguna','alguno','hay','buscame','ayuda','arreglar'].includes(w)).slice(0,6);
    if(!terms.length&&previous.length){
      const catalog=await optional(data(ctx,'catalogo'));
      const prior=catalog?.games?.find(g=>g.id===previous[0]);
      if(prior)terms.push(...words(prior.title).slice(0,6));
    }
    const base='https://ally-community.pages.dev';
    const term=terms.join(' ');
    const browse=publicCard('Ally Community','/community/?q='+id(term),'Comunidad');
    if(!term)return {direct:true,cards:[browse],answer:'Puedes abrir el foro o indicar el juego o problema que buscas.'};
    const payload=await optional(json(base+'/api/public-search?q='+id(term)));
    const cards=(payload?.rows||[]).filter(r=>Number.isSafeInteger(r.id)&&r.id>0).slice(0,5).map(r=>publicCard(r.title,'/community/?post='+r.id,'Comunidad',{description:r.solution?'Solución aceptada por el autor del hilo (no verificada por Ally Lab): '+String(r.solution).slice(0,500):'Publicación de la comunidad: '+String(r.excerpt||'').slice(0,300)}));
    return {direct:true,cards:cards.length?cards:[browse],incomplete:!payload,answer:cards.length?'He encontrado estas aportaciones públicas de Ally Community. Las soluciones son experiencias de usuarios, no mediciones verificadas.':payload?'No he encontrado publicaciones que coincidan. Puedes buscar o preguntar en el foro.':'El foro no ha respondido. Puedes abrirlo directamente.'};
  }
  const consoleMatch=Object.entries(consoles).flatMap(([key,names])=>names.split('|').map(name=>[key,fold(name)]))
    .sort((a,b)=>b[1].length-a[1].length).find(([,name])=>(' '+normalized+' ').includes(' '+name+' '));
  const performance=(refer&&!open)||/\bfps\b|\b(?:720|900|1080)p\b|rendimiento|configuraci[oó]n|\b(?:tdp|fsr|calidad|vatios?|bateria)\b|\b\d{1,2}\s*w\b/i.test(question);
  const news=/notici|drivers|\bbios\b/.test(normalized);
  const offers=/gratis|gratuito|oferta|promocion|temporales/.test(normalized);
  const ports=/\bport\b|\bports\b|recompil/.test(normalized);
  const retroFamilies=/mario|pokemon|zelda|metroid|sonic|donkey kong/.test(normalized);
  const retroIntent=!ports&&(consoleMatch||/retro|emulacion/.test(normalized)||retroFamilies&&!performance);
  const queryText=consoleMatch?(' '+normalized+' ').replace(' '+consoleMatch[1]+' ',' '):normalized;
  const specs=/\bcalidad\b|\b(?:720|900|1080)p\b/i.test(question);
  const query=words(queryText).filter(w=>!specs||!['calidad','media','medio','baja','bajo','alta','alto','ultra'].includes(w)).filter(w=>!['retro','noticias','gratis','gratuitos','ofertas','recompilaciones','recompilacion','ports','port','ultimas','temporales','emulacion'].includes(w)).slice(0,12);
  const found=[];
  let incomplete=false;
  if(retroIntent){
    const key=consoleMatch?.[0];
    if(key&&!query.length){
      const recommendation=retroEmuladores[key];
      return {direct:true,cards:[publicCard(consoles[key].split('|')[0],'/emulacion#consola/'+key,'Retro',
        {description:recommendation?recommendation[0]+' · '+recommendation[1]:''})]};
    }
    const keys=key?[key]:/pokemon|metroid/.test(normalized)?['gba','gbc','gb','snes','nds','3ds']:
      /sonic/.test(normalized)?['megadrive','dreamcast','saturn','gamegear','mastersystem','gba']:
      /zelda/.test(normalized)?['n64','snes','nes','gba','gamecube','nds']:
      /mario|donkey kong/.test(normalized)?['snes','nes','n64','gba','nds','gamecube']:[];
    const matches=await Promise.allSettled(keys.map(k=>retro(ctx,k,query)));
    for(const item of matches){if(item.status==='fulfilled')found.push(...item.value);else incomplete=true;}
    if(key||found.length)return {cards:found.sort((a,b)=>b.score-a.score).slice(0,6),incomplete,
      noMatch:incomplete?'No he podido consultar todo el catálogo Retro solicitado.':'No he encontrado ese juego en la consola indicada.'};
    return {cards:[publicCard('Catálogo Retro','/emulacion','Sección')],incomplete,
      noMatch:'Indica una consola para buscar dentro de su catálogo Retro.'};
  }
  if(news){
    const entries=await optional(data(ctx,'news'));
    const hints=query.filter(w=>!['drivers','bios'].includes(w));
    const filtered=(entries||[]).filter(n=>!hints.length||rank(n.title,[n.summary,n.source,n.category].join(' '),hints)>0)
      .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
    return {cards:filtered.map(n=>publicCard(n.title,'/news#noticia-'+id(n.id),'Noticia',
      {description:n.date+' · '+n.summary,cover:safe(n.image)})),incomplete:!entries,noMatch:'No he encontrado noticias que coincidan.'};
  }
  if(offers){
    const lists=await Promise.all([optional(data(ctx,'gratis')),optional(json(remote+'gratis.json')),optional(json(remote+'gratis-otras-tiendas.json'))]);
    const now=Date.now(), unique=new Map();
    for(const list of lists)for(const o of list?.offers||[])if(o.region==='ES'&&Date.parse(o.start)<=now&&Date.parse(o.end)>now)unique.set(o.id,o);
    const stores=['steam','epic','gog','battle net','ubisoft','ea app'];
    const store=stores.find(name=>(' '+normalized+' ').includes(' '+name+' '));
    const trial=/prueba|temporal/.test(normalized);
    const terms=query.filter(w=>!['buscame','gratuitas','pruebas','prueba','gratuita','activos','activas','ahora','hoy','disponibles','conseguir','temporalmente'].includes(w)
      &&(!store||!store.split(' ').includes(w)));
    const selection=[...unique.values()].filter(o=>(!store||fold(o.platform).includes(store))&&
      (!trial||o.kind==='trial')&&(!terms.length||rank(o.title,o.platform,terms)>0)).slice(0,6);
    if(!selection.length&&store)return {direct:true,cards:[publicCard('Juegos gratis · '+store,'/gratis?tienda='+id(store)+(trial?'&tipo=trial':''),'Sección')],
      answer:'No hay ofertas activas de esa tienda en los datos consultados. Puedes abrir su filtro.'};
    return {cards:selection.map(o=>publicCard(o.title,'/gratis#oferta='+id(o.id)+'&tipo='+id(o.kind||'keep'),'Oferta activa',
      {description:o.platform+' · Hasta '+o.end,cover:safe(o.cover)})),incomplete:lists.slice(1).some(x=>!x),noMatch:'No he encontrado una oferta activa que coincida.'};
  }
  if(ports){
    const source=await optional(cached(new URL('/datos/ports.json',ctx.request.url).href,()=>data(ctx,'ports')));
    const projects=(source?.projects||[]).flatMap(p=>[{group:p.group,game:p.game,cover:p.cover},...(p.includedGames||[])]
      .filter(g=>g.group).map(g=>({p,g,score:query.length?rank(g.game||p.name,[p.name,p.platform,p.origin].join(' '),query):1})))
      .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,6);
    return {cards:projects.map(({p,g})=>publicCard(g.game||p.name,'/ports#'+id(g.group)+'/'+id(p.id),'Port',
      {description:p.name+' · '+p.platform,cover:safe(g.cover||p.cover)})),incomplete:!source,noMatch:'No he encontrado un proyecto que coincida.'};
  }
  if(/accesorio|almacenamiento|\bssd\b|\bmicrosd\b/.test(normalized))
    return {cards:[],noMatch:'La versión publicada en Cloudflare no tiene una sección de accesorios o almacenamiento indexada.'};
  const source=await optional(cached(new URL('/datos/catalogo.json',ctx.request.url).href,()=>data(ctx,'catalogo')));
  const catalog=source?.games||[];
  const named=catalog.filter(g=>(' '+normalized+' ').includes(' '+fold(g.title)+' '))
    .sort((a,b)=>fold(b.title).length-fold(a.title).length)[0];
  const exact=named&&fold(named.title)===normalized;
  let candidates=named?[named]:catalog.map(g=>[g,rank(g.title,g.id,query)]).filter(([,s])=>s>0)
    .sort((a,b)=>b[1]-a[1]).slice(0,6).map(([g])=>g);
  // An FPS or settings request can refer to the last game without a pronoun.
  // Prefer a title from the new message, including matches found by title search.
  const requestWords = /^(?:configuraciones?|ajuste(?:s)?|grafico[s]?|grafica[s]?|llegar|lograr|obtener|mantener|estables?|objetivo|recomienda|recomiendas|recomendais|conseguir|deberia|debo|necesito|aplico|aplicar|selecciono|seleccionar|optimo|optima|tdp|vatios|w)$/;
  const settingsOnly=performance&&query.every(word=>requestWords.test(word));
  const asksForGames=/\b(?:que|cuales) juegos\b/.test(normalized);
  const contextual=!named&&!candidates.length&&(refer||previous.length>0&&settingsOnly&&!asksForGames);
  if(contextual)candidates=(follow.startsWith('abre el anterior')?previous.slice(1,2):previous.slice(0,compare?2:1)).map(key=>catalog.find(g=>g.id===key)).filter(Boolean);
  const general=performance&&!contextual&&settingsOnly&&asksForGames;
  if(performance&&!contextual&&!candidates.length&&settingsOnly&&!asksForGames)return {direct:true,cards:[],noMatch:'¿Para qué juego quieres esa configuración?'};
  if(contextual&&!candidates.length)return {direct:true,cards:[],noMatch:previous.length?'La ficha anterior ya no está disponible en el catálogo.':'Indícame el juego o elige una ficha para que pueda continuar.'};
  if(general)candidates=catalog.filter(g=>/60|[789]\d|1\d{2}/.test(String(g.fps)));
  const performanceQuestion=contextual&&followup.constraints?followup.constraints+' '+question.replace(/\b\d{1,3}\s*(?:fps|w|vatios?)\b|\b(?:720|900|1080)p\b/gi,''):
    question.replace(/\b(\d{1,2})\s*vatios?\b/gi,'$1 W');
  if(performance&&followup.hardware&&followup.hardware!=='xbox-x'){
    const selected=followup.hardware;
    const label=modelLabel(selected);
    const cards=candidates.slice(0,6).map(g=>{
      const rows=modelBenchmarks(g.id,selected).slice(0,4);
      const desc=rows.length?rows.map(r=>r.fps+' FPS · '+r.res+'p · '+r.quality+' · '+(r.tdp==null?'TDP no indicado':r.tdp+' W')+' · '+r.scale+' · FG: '+r.fg+' · '+(benchmarkSources[r.src]?.name||'Fuente publicada')).join(' | '):'No hay mediciones editoriales específicas de este modelo para el juego.';
      const target='/#juego/'+id(g.id)+'?sim=1&hw='+id(selected);
      return publicCard(g.title,target,'Juego de PC',{cover:safe(g.cover),gameId:g.id,description:label+' · '+desc,simulator:target});
    });
    return {direct:true,cards,answer:cards.length?'Modelo seleccionado: '+label+'. Solo muestro referencias de esa consola; las condiciones pueden variar y no garantizan el objetivo de FPS.':'No he encontrado referencias para ese modelo y juego.',noMatch:'Indica el juego que quieres consultar.'};
  }
  const months=performance?await Promise.all([...new Set(candidates.map(g=>g.published.slice(0,7)))].map(m=>
    optional(cached(local(ctx,m).href,()=>data(ctx,m))))):[];
  const resolution=Number(performanceQuestion.match(/\b(720|900|1080)p\b/i)?.[1]);
  const threshold=Number(question.match(/\b(\d{2,3})\s*fps\b/i)?.[1])||60;
  const cards=candidates.map(g=>{
    const detail=months.find(m=>m&&Object.hasOwn(m,g.id))?.[g.id];
    let documented;
    if(performance&&!general&&detail?.profiles?.length){
      const profileIndex=detail.profiles.findIndex(p=>!resolution||p.name.includes(resolution+'p'));
      if(profileIndex>=0){
        const profile=detail.profiles[profileIndex];
        documented={name:profile.name,settings:profile.rows.filter(([key])=>/resolution|resoluci|preset|quality|quality|fsr|upscal|generat/i.test(key)).slice(0,9),
          notes:(detail.notes||[]).slice(0,2),url:'/#juego/'+id(g.id)+'?ajuste='+(profileIndex+1)};
      }
    }
    return publicCard(g.title,'/#juego/'+id(g.id),'Juego de PC',{cover:safe(g.cover),gameId:g.id,description:'PC · Xbox ROG Ally X',simulator:'/#juego/'+id(g.id)+'?sim=1',
      ...(performance?{readings:performanceCards(g,detail,performanceQuestion),documented}:{})});
  }).filter(c=>!general||c.readings?.some(r=>r.kind!==kinds.on&&r.minimum>=threshold&&!r.comparison.startsWith('Estimación')));
  return {cards:cards.slice(0,6),direct:open||!!exact&&!performance,performance,general,compare,incomplete:!source,
    ...(contextual&&followup.settings?.power?{contextNotice:'Cambiar la alimentación no permite calcular por sí solo los FPS. Los ajustes mostrados son referencias del simulador y no una medición específica en '+(followup.settings.power==='battery'?'batería.':'corriente.')}:{}),
    noMatch:general?'No hay referencias suficientes para ese objetivo en los datos consultados. Puedes indicar un juego concreto.':
      'No he encontrado una ficha que coincida. Prueba con el título completo o indica la consola.'};
}
