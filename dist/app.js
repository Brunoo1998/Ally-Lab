import { unmountGameVideo } from './videos.js?v=41';
import { mountCaptures } from './capturas.js?v=detail-preview-2';
import { mountSim } from './simulador.js?v=hardware-4';
import {hardwareModels,modelKey,modelLabel,hardwareChoice} from './hardware.js';
import { campoES, valorES } from './idioma.js?v=20261121';

const id = name => document.getElementById(name);
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
function anchor(text, href, cls = '', external = false) {
  const a = el('a',cls,text);
  a.href = href;
  if (external) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
  return a;
}
const fold = s => String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const units = s => String(s || '').replace(/(\d)\s*(GB|MB|W)\b/gi,(_,n,u) => n + ' ' + u.toUpperCase());
const asFPS = s => /fps/i.test(s) ? s : s + ' FPS';
const dateFmt = new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const prettyDate = s => dateFmt.format(new Date(s+'T12:00:00Z'));
const sortTitles = new Intl.Collator('es',{sensitivity:'base',numeric:true});
const pageSize = 36;
const months = new Map();
const dataVersion = new URL(import.meta.url).search;
let catalog;
let state = { query:'', order:'recientes', page:1 };
let lastHash = '#juegos', lastCard = '', savedScroll = 0, inDetail = false, routeId = 0;
let favorites=new Set();
try{const saved=JSON.parse(localStorage.getItem('ally-lab:favorites')||'[]');if(Array.isArray(saved))favorites=new Set(saved.filter(v=>typeof v==='string'));}catch{}
function toggleFavorite(game,control){
  if(favorites.has(game.id))favorites.delete(game.id);else favorites.add(game.id);
  try{localStorage.setItem('ally-lab:favorites',JSON.stringify([...favorites]));}catch{}
  paintFavorite(game,control);
  window.dispatchEvent(new CustomEvent('ally-favorite-changed',{detail:{game:game.id,enabled:favorites.has(game.id)}}));
}
function paintFavorite(game,control){const saved=favorites.has(game.id);control.textContent=saved?'★ Quitar de favoritos':'☆ Guardar en favoritos';control.setAttribute('aria-pressed',String(saved));}
function syncFavorites(value){
 if(!Array.isArray(value))return;favorites=new Set(value.filter(v=>typeof v==='string'));
 for(const control of document.querySelectorAll('[data-favorite-game]'))paintFavorite({id:control.dataset.favoriteGame},control);
 if(catalog&&!inDetail&&state.favorites)renderCatalog({...state},true);
}
window.addEventListener('ally-favorites-synced',e=>syncFavorites(e.detail));
window.addEventListener('storage',e=>{if(e.key==='ally-lab:favorites')try{syncFavorites(JSON.parse(e.newValue||'[]'));}catch{}});
let original = false;
try { original = localStorage.getItem('ally-lab-etiquetas') === 'original'; } catch {}

async function fetchJson(name) {
  const res = await fetch('./datos/' + name + '.json' + dataVersion, { cache: 'no-cache' });
  if (!res.ok) throw new Error('No se han leído los datos.');
  return res.json();
}
function catalogHash(s) {
  const params = new URLSearchParams();
  if (s.query) params.set('q',s.query);
  if (s.order !== 'recientes') params.set('orden',s.order);
  if (s.page > 1) params.set('pagina',s.page);
  if(s.favorites)params.set('favoritos','1');
  return '#juegos' + (params.size ? '?' + params : '');
}
const gameRating = game => Number.isFinite(game.editorialRating) && game.editorialRating>0 && game.editorialRating<=5;
function editorialLabel(game) {
  return 'Valoración editorial: '+game.editorialRating.toLocaleString('es-ES')+' de 5';
}
function editorialStars(game) {
  const badge=el('div','editorial-stars');
  badge.setAttribute('aria-hidden','true');
  const stars=el('b','rating-stars','★★★★★');
  stars.style.setProperty('--rating-fill',game.editorialRating*20+'%');
  badge.append(stars,el('b','rating-number',game.editorialRating.toLocaleString('es-ES')+' / 5'));
  return badge;
}
function cover(g,eager = false) {
  const frame = el('div','cover');
  const initial = el('span','',g.title.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase());
  initial.setAttribute('aria-hidden','true');
  const img = el('img');
  img.alt = ''; img.loading = eager ? 'eager':'lazy'; img.width=600; img.height=900; img.decoding='async'; img.referrerPolicy='no-referrer';
  img.addEventListener('error',()=>img.remove(),{once:true});
  img.src = g.cover;
  frame.append(initial,img);
  if (gameRating(g)) frame.append(editorialStars(g));
  return frame;
}
function card(game,i) {
  const a = anchor('','#juego/'+game.id,'card');
  a.setAttribute('aria-label',game.title+(gameRating(game)?' · '+editorialLabel(game):''));
  const body = el('div','card-body');
  body.append(el('h3','',game.title));
  const metrics = el('div','card-meta');
  if (game.power) metrics.append(el('span','w',units(game.power)));
  if (game.fps) metrics.append(el('span','',asFPS(game.fps)));
  if (metrics.childElementCount) body.append(metrics);
  a.append(cover(game,i<4),body);
  a.addEventListener('click',() => {
    savedScroll = window.scrollY; lastCard = game.id;
  });
  return a;
}
function box(title,description) {
  const b = el('section','empty');
  b.append(el('h2','',title));
  if (description) b.append(el('p','',description));
  return b;
}
function button(text,handle,cls='btn') {
  const b=el('button',cls,text);
  b.type='button'; b.addEventListener('click',handle);
  return b;
}
function renderCatalog(next,replaceUrl=false) {
  const tokens = fold(next.query).split(' ').filter(Boolean);
  let games = tokens.length ? catalog.games.filter(g=>tokens.every(k=>g.key.includes(k))) : catalog.games;
  if(next.favorites)games=games.filter(g=>favorites.has(g.id));
  id('favorites-filter').setAttribute('aria-pressed',String(!!next.favorites));
  id('favorites-filter').textContent=next.favorites?'★ Solo favoritos':'☆ Favoritos';
  if (next.order !== 'recientes') {
    const direction = next.order === 'az' ? 1:-1;
    games = games.slice().sort((a,b)=>direction*sortTitles.compare(a.title,b.title));
  }
  const pages = Math.max(1,Math.ceil(games.length/pageSize));
  next.page = Math.min(next.page,pages);
  state=next; lastHash=catalogHash(next);
  if (replaceUrl || (location.hash.startsWith('#juegos?') && location.hash !== lastHash)) history.replaceState(null,'',lastHash);
  if (id('q').value !== next.query) id('q').value=next.query;
  id('orden').value=next.order;
  const start=(next.page-1)*pageSize; const list=games.slice(start,start+pageSize);
  id('resultados').textContent = games.length === 0 ? '0 juegos encontrados' : games.length === 1 ? '1 juego encontrado' : 'Mostrando '+(start+1)+'–'+(start+list.length)+' de '+games.length+' juegos';
  const grid=id('grid'); grid.replaceChildren(...list.map(card));
  const pager=id('pager'); pager.replaceChildren();
  if (!list.length) {
    const b=box('No hay coincidencias',next.favorites?'Guarda juegos desde sus fichas para verlos aquí.':'Prueba a escribir otra parte del título.');
    b.append(button('Borrar búsqueda',()=>{renderCatalog({...state,query:'',page:1},true); id('q').focus();}));
    grid.append(b);
  }
  if (pages === 1) return;
  if (next.page > 1) pager.append(anchor('Anterior',catalogHash({...next,page:next.page-1}),'btn'));
  const label=el('label','','Página');
  const select=el('select'); select.setAttribute('aria-label','Ir a la página');
  for(let n=1;n<=pages;n++){
    const option=el('option','',n+' de '+pages); option.value=String(n); select.append(option);
  }
  select.value=String(next.page);
  select.addEventListener('change',()=>{location.hash=catalogHash({...next,page:Number(select.value)});});
  label.append(select); pager.append(label);
  if (next.page < pages) pager.append(anchor('Siguiente',catalogHash({...next,page:next.page+1}),'btn'));
}
function header(game) {
  const h=el('header','game-head detail-hero'), copy=el('div','detail-identity');
  const backdrop=el('img','detail-backdrop');backdrop.src=game.cover;backdrop.alt='';backdrop.setAttribute('aria-hidden','true');backdrop.onerror=()=>backdrop.remove();
  const title=el('h1','',game.title); title.id='game-title'; title.tabIndex=-1;
  copy.append(el('span','detail-kicker','ALLY LAB / FICHA TÉCNICA'),title,
    el('p','detail-hardware','ROG Xbox Ally X · Ryzen AI Z2 Extreme'),
    el('p','detail-date','Guía del '+prettyDate(game.published)));
  const fav=button('',()=>toggleFavorite(game,fav),'btn');fav.dataset.favoriteGame=game.id;paintFavorite(game,fav);
  copy.append(fav,anchor('Enlace permanente de la guía','/guias/'+encodeURIComponent(game.id)+'/','btn'));
  h.append(backdrop,cover(game,true),copy);
  return h;
}
function detailSummary(game,data) {
  const grid=el('dl','detail-summary'),metrics=new Map(data.metrics),setup=new Map(data.setup.map(([k,v])=>[k.toUpperCase(),v]));
  const avg=metrics.get('AVERAGE FPS');
  const entries=[
    ['FPS medios de la guía',avg?asFPS(avg):'Sin indicar','Rendimiento publicado','fps'],
    ['TDP probado',units(metrics.get('TESTED TDP')||setup.get('TDP')||game.power)||'Sin indicar','Potencia de la APU','power'],
    ['VRAM de la guía',units(setup.get('VRAM'))||'Sin indicar','Memoria gráfica','memory'],
    ['Configuraciones',String(data.profiles.length),'Ajustes disponibles','profiles']
  ];
  for(const [label,value,help,kind] of entries){
    const item=el('div','detail-stat detail-stat-'+kind);
    item.append(el('dt','',label),el('dd','',value),el('span','detail-stat-note',help));grid.append(item);
  }
  return grid;
}
function detailWorkspace(host,game,data,selected) {
  const workspace=el('div','detail-workspace');
  const navigation=el('nav','detail-navigation');navigation.setAttribute('aria-label','Vistas de la ficha');
  const content=el('div','detail-content');
  const panes=new Map(),buttons=new Map();
  const views=[['settings','01','Ajustes'],['performance','02','Rendimiento'],['sim','03','Simulador FPS']];
  let active='',simReady=false;
  function activate(key) {
    if(!panes.has(key)||active===key)return;
    active=key;
    for(const [id,pane] of panes)pane.hidden=id!==key;
    for(const [id,control] of buttons)control.setAttribute('aria-pressed',String(id===key));
    if(key==='sim'&&!simReady){
      const target=panes.get(key);
      try{mountSim(target,catalog.games,game,data,slug=>{location.hash='juego/'+slug+'?sim=1'});simReady=true;}
      catch{target.replaceChildren(box('No se pudo abrir el simulador','Vuelve a intentarlo.'));target.append(button('Reintentar',()=>{target.replaceChildren();active='';activate('sim');}));}
    }

  }
  for(const [key,num,label] of views){
    const pane=el('section','detail-pane');pane.id='detail-'+key;pane.hidden=true;
    pane.setAttribute('aria-labelledby','detail-nav-'+key);
    const control=button('',()=>activate(key),'detail-view-button');control.id='detail-nav-'+key;
    control.setAttribute('aria-controls',pane.id);control.setAttribute('aria-pressed','false');
    control.append(el('span','detail-view-number',num),el('span','',label));
    navigation.append(control);content.append(pane);panes.set(key,pane);buttons.set(key,control);
  }
  const setup=panes.get('settings'),performance=panes.get('performance');
  const settingGrid=el('div','detail-settings-grid');
  const aside=el('aside','detail-aside');
  const guidance=panel('Datos de la prueba');
  const note=el('p','small','Los valores de la guía no garantizan el mismo rendimiento en todas las escenas o versiones del juego.');
  guidance.append(note);
  guidance.append(button('Ver rendimiento observado',()=>{activate('performance');buttons.get('performance').focus({preventScroll:true});},'btn detail-secondary'));
  guidance.append(button('Abrir simulador FPS',()=>{activate('sim');buttons.get('sim').focus({preventScroll:true});},'btn detail-primary'));
  aside.append(guidance);
  if(gameRating(game))aside.append(rating(game));
  settingGrid.append(settings(game,data,selected),aside);setup.append(settingGrid);
  const evidence=el('div','detail-performance-grid'),observations=el('div','detail-observations');
  notes(observations,'Rendimiento observado',data.notes);
  notes(observations,'Ajustes adicionales',data.extras);
  if(!observations.childElementCount)observations.append(box('Notas de rendimiento','La guía no incluye notas adicionales.'));
  const test=specs(data,game);
  try{const source=new URL(game.source);if(source.protocol==='https:')test.append(anchor('Consultar guía original ↗',source.href,'btn detail-secondary',true));}catch{}
  evidence.append(observations,test);performance.append(evidence);
  performance.append(benchmarkPanel(game));
  workspace.append(navigation,content);host.append(workspace);
  activate('settings');
  return workspace;
}
function benchmarkPanel(game){
  const section=panel('Ally Benchmarks · Rendimiento de la comunidad');
  section.classList.add('community-benchmarks');
  section.append(el('p','small','FPS comunicados por usuarios, no mediciones verificadas. Compara únicamente la misma consola, resolución y estado de Frame Generation.'));
  const actions=el('div','benchmark-actions'),link=new URL('/community/',location.origin);
  link.search=new URLSearchParams({game:game.id,title:game.title});
  const share=new URL(link);share.searchParams.set('share','1');share.searchParams.set('model',modelLabel(hardwareChoice()));
  const filterLabel=el('label','benchmark-model','Modelo de consola ');
  const filter=el('select');filter.setAttribute('aria-label','Filtrar aportaciones por consola');
  for(const [key,name] of [['all','Todos los modelos'],...hardwareModels]){const opt=el('option','',name);opt.value=key;filter.append(opt);}
  filter.value=hardwareChoice();filterLabel.append(filter);let loadedRows=null;
  const results=el('div','benchmark-results'),status=el('p','small','Consulta las aportaciones cuando quieras.');status.setAttribute('role','status');
  let busy=false;
  async function load(){
    if(busy)return;busy=true;refresh.disabled=true;status.textContent='Cargando aportaciones…';
    try{
      const response=await fetch('/community/api/benchmarks?game='+encodeURIComponent(game.id),{credentials:'omit',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('No disponible');
      const data=await response.json();if(!Array.isArray(data.rows))throw Error('Respuesta inválida');
      loadedRows=data.rows.slice(0,20);renderRows();
      refresh.textContent='Actualizar aportaciones';
    }catch{status.textContent='No se pudieron consultar las aportaciones. Puedes abrir el debate o reintentar.';}
    finally{busy=false;refresh.disabled=false;}
  }
  function renderRows(){
      results.replaceChildren();
      for(const row of (loadedRows||[]).filter(r=>filter.value==='all'||modelKey(r.model)===filter.value)){
        if(!Number.isSafeInteger(row.id)||row.id<1||!Number.isFinite(row.fps)||row.fps<1||row.fps>360)continue;
        const card=el('article','benchmark-card');card.append(el('strong','benchmark-fps',row.fps.toLocaleString('es-ES')+' FPS'),el('p','',String(row.model||'Modelo sin indicar')));
        const info=[row.resolution,row.tdp,row.quality,row.scaling,row.frameGeneration?'FG: '+row.frameGeneration:'',Number.isFinite(row.low1)?'1% lows: '+row.low1+' FPS':'',Number.isFinite(row.temperature)?row.temperature+' °C':'',Number.isFinite(row.duration)?row.duration+' min':''].filter(v=>typeof v==='string'&&v).join(' · ');
        card.append(el('p','small',info),el('p','small',row.completeness==='structured'?'Ficha estructurada · sin verificación independiente':'Aportación parcial · sin verificación independiente'),anchor('Ver publicación','/community/?post='+row.id,'btn detail-secondary'));results.append(card);
      }
      status.textContent=results.childElementCount?results.childElementCount+' aportaciones públicas del modelo seleccionado':'No hay aportaciones numéricas de ese modelo entre los resultados consultados.';
  }
  filter.onchange=()=>{share.searchParams.set('model',modelLabel(filter.value==='all'?hardwareChoice():filter.value));shareButton.href=share.href;if(loadedRows)renderRows();};
  const refresh=button('Ver aportaciones',load,'btn detail-secondary');
  const shareButton=anchor('Compartir una prueba',share.href,'btn detail-primary');
  actions.append(refresh,shareButton,anchor('Debate del juego',link.href,'btn detail-secondary'));
  section.append(filterLabel,actions,status,results);return section;
}
function panel(title) {
  const p=el('section','box'); p.append(el('h2','',title)); return p;
}
function specs(detail,game) {
  const p=panel('Datos de la prueba'),dl=el('dl','stats');
  function stat(label,val) {
    if (!val) return;
    const item=el('div'); item.append(el('dt','',label),el('dd','',val)); dl.append(item);
  }
  const parts=new Map(detail.setup.map(([label,value,hint])=>[label.toUpperCase(),[value,hint]]));
  const metrics=new Map(detail.metrics);
  const power = parts.get('TDP');
  const powerHint = power?.[1] === 'TURBO MODE' ? ' · Turbo' : '';
  stat('Potencia probada (TDP)',units(metrics.get('TESTED TDP') || game.power || power?.[0]) + powerHint);
  const vram=parts.get('VRAM');
  if (vram) stat('Memoria de GPU',units(vram[0])+(vram[1]==='OR ABOVE'?' o más':''));
  if (metrics.has('AVERAGE FPS')) stat('FPS medios de la guía',asFPS(metrics.get('AVERAGE FPS')));
  for(const [label,val] of detail.metrics) {
    if (!['TESTED TDP','AVERAGE FPS'].includes(label)) stat(({'INCLUDED WITH':'Incluido con','ALSO ON':'También en'})[label] || campoES(label),valorES(val));
  }
  for(const [label,val] of detail.setup) {
    if(!['TDP','VRAM'].includes(label.toUpperCase())) stat(campoES(label),units(val));
  }
  p.append(dl);
  if (detail.tested) p.append(el('p','small','Fecha de la prueba · '+prettyDate(detail.tested)));
  if (detail.mentionsX20) p.append(el('p','small','Esta prueba también menciona la X20.'));
  if (detail.stores?.length) p.append(el('p','small','Tiendas de la guía · '+detail.stores.join(' · ')));
  return p;
}
function notes(target,title,items) {
  if (!items?.length) return;
  const p=panel(title), list=el('ul','notes');
  for (const s of items) list.append(el('li','',s));
  p.append(list); target.append(p);
}
function labelForPreset(presets, index) {
  const choice = presets[index];
  const same = presets.filter(p => p.name === choice.name);
  const label = units(choice.name);
  if (choice.gameTitle) return choice.gameTitle + ' · ' + label;
  if (same.length === 1) return label;
  const alternatives = same.filter(p => p !== choice).map(p => new Map(p.rows));
  const difference = choice.rows.find(([key,value]) => /scal|resoluti|frame gen/i.test(key) && alternatives.every(other => other.has(key) && other.get(key) !== value));
  return label + ' · ' + (difference ? campoES(difference[0]) + ' ' + valorES(difference[1]) : 'Opción ' + (same.indexOf(choice) + 1));
}
function settings(game,detail,requested) {
  const p=panel('Configuración del juego'), presets=detail.profiles;
  if(!presets.length) throw new Error('La tabla no se ha cargado.');
  let current=requested>=1 && requested<=presets.length ? requested-1:0;
  const picker=el('div',presets.length>1?'presets':'solo');
  if(presets.length>1) {
    picker.setAttribute('role','group'); picker.setAttribute('aria-label','Configuraciones disponibles');
    presets.forEach((preset,i)=>{
      const btn=button(labelForPreset(presets,i),()=>{
        current=i; history.replaceState(null,'','#juego/'+game.id+(i?'?ajuste='+(i+1):'')); draw();
      },'preset');
      btn.setAttribute('aria-controls','ajustes'); picker.append(btn);
    });
  } else picker.textContent=units(presets[0].name);
  p.append(picker);
  const community = new URL('/community/',location.origin);
  community.search = new URLSearchParams({game:game.id,title:game.title});
  const links=el('div','hero-links');
  const share=anchor('Compartir mi configuración',community.href,'btn');
  links.append(anchor('Debate de la comunidad',community.href,'btn'),share);
  p.append(links);
  if(detail.fromText) p.append(el('p','small','Ajustes descritos en el texto de la guía.'));
  const controls=el('div','table-tools'), count=el('span');
  count.setAttribute('role','status'); controls.append(count);
  if(!detail.fromText) {
    const label=el('label'), check=el('input');
    check.type='checkbox'; check.checked=original;
    check.addEventListener('change',()=>{
      original=check.checked;
      try {localStorage.setItem('ally-lab-etiquetas',original?'original':'es');} catch {}
      draw();
    });
    label.append(check,document.createTextNode('Ver términos originales')); controls.append(label);
  }
  const table=el('table'); table.id='ajustes'; const caption=el('caption','sr');
  const thead=el('thead'),row=el('tr'),body=el('tbody');
  for(const title of ['Ajuste','Valor']) {const th=el('th','',title);th.scope='col';row.append(th);}
  thead.append(row); table.append(caption,thead,body); p.append(controls,table);
  function draw(){
    const preset=presets[current];
    const draft=new URL(community);
    draft.searchParams.set('share','1');
    draft.searchParams.set('model','Xbox ROG Ally X');
    const find=(pattern)=>preset.rows.find(([key])=>pattern.test(key))?.[1];
    const resolution=find(/^(?:output |screen |display )?resolution$/i)||preset.name.match(/\b(?:720|900|1080)p\b/i)?.[0];
    const known={resolution,quality:find(/^(?:graphic[s]? )?(?:quality|preset)$/i),scaling:find(/upscal|fsr/i),frameGeneration:find(/frame generation/i)};
    for(const [key,value] of Object.entries(known))if(value)draft.searchParams.set(key,String(value).slice(0,100));
    share.href=draft.href;
    if(presets.length>1) Array.from(picker.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)));
    caption.textContent='Configuración de '+game.title+' · '+preset.name;
    count.textContent=preset.rows.length+(preset.rows.length===1?' ajuste':' ajustes');
    const rows=preset.rows.map(([key,val])=>{
      const tr=el('tr'),translate=!original&&!detail.fromText;
      tr.append(el('td','',(translate?campoES(key):key)||'Sin etiqueta en la guía'),el('td','',(translate?valorES(val):val)||'Sin valor indicado'));
      return tr;
    });
    body.replaceChildren(...rows);
  }
  draw(); return p;
}
function rating(game) {
  const section=panel('Valoración');
  if (gameRating(game)) section.append(el('p','',editorialLabel(game)));
  return section;
}

async function detailView(game,selected,token,standalone){
  const host=id('ficha');
  host.classList.toggle('lab-page',standalone);
  host.classList.toggle('detail-redesign',!standalone);
  const load=el('p','info','Cargando configuración…');load.setAttribute('role','status');
  let gallery;
  if(!standalone){
    gallery=panel('Galería del juego');
    gallery.classList.add('game-captures','detail-media');gallery.hidden=true;
    host.append(header(game),gallery);
  }
  host.append(load);
  function loadGallery(){
    if(!gallery||!gallery.isConnected)return;
    void mountCaptures(gallery,game,()=>fetchJson('capturas'),()=>fetchJson('videos'),{videoFirst:true}).catch(()=>{gallery.hidden=true;});
  }
  try{
    const month=game.published.slice(0,7);
    if(!months.has(month))months.set(month,fetchJson(month).catch(err=>{months.delete(month);throw err;}));
    const data=(await months.get(month))[game.id];
    if(token!==routeId)return;
    if(!data)throw new Error('Falta la ficha.');
    if(standalone){
      load.remove();
      mountSim(host,catalog.games,game,data,slug=>{location.hash='juego/'+slug+'?sim=1'});
      return;
    }
    const summary=detailSummary(game,data);load.replaceWith(summary);
    detailWorkspace(host,game,data,selected);
    loadGallery();
  }catch{
    if(token!==routeId)return;
    const b=box('No se pudo cargar la ficha','Puedes volver a intentarlo.');
    b.append(button('Reintentar',()=>route()));
    if(load.isConnected)load.replaceWith(b);else host.append(b);
    loadGallery();
  }
}

function route(initial=false){
  if(!catalog)return;
  unmountGameVideo();
  const token=++routeId, wasDetail=inDetail;
  let [path,raw='']=location.hash.slice(1).split('?');
  if(path==='simulador'){
    const demo=catalog.games.find(g=>g.id==='cyberpunk-2077-rog-xbox-ally-x')||catalog.games[0];
    path='juego/'+demo.id;raw='sim=1';
  }
  const params=new URLSearchParams(raw), standalone=path.startsWith('juego/')&&params.has('sim');
  document.querySelector('.mast a[href="#juegos"]').classList.toggle('active',!standalone);
  id('sim-link').classList.toggle('active',standalone);
  for(const item of [document.querySelector('.mast a[href="#juegos"]'),id('sim-link')]){
    if(item.classList.contains('active'))item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');
  }
  inDetail=path.startsWith('juego/');
  id('catalog').hidden=inDetail;const article=id('ficha');article.hidden=!inDetail;
  if(inDetail){
    const game=catalog.games.find(g=>g.id===path.slice(6));
    const back=el('p','back');back.append(anchor(standalone?'← Ver ficha del juego':'← Volver al catálogo',standalone?'#'+path:lastHash));article.replaceChildren(back);
    if(game){document.title=game.title+' · Ally Lab';detailView(game,Number(params.get('ajuste')),token,standalone);if(!initial&&!standalone)id('game-title').focus({preventScroll:true});}
    else{document.title='Ficha no encontrada · Ally Lab';article.append(box('Ficha no encontrada','Vuelve al catálogo para buscar el juego por su título.'));}
    window.scrollTo(0,0);return;
  }
  document.title='Ally Lab · Catálogo de juegos';
  const lastPage=state.page,order=params.get('orden'),page=Number(params.get('pagina'));
  renderCatalog({query:params.get('q')||'',order:['az','za'].includes(order)?order:'recientes',favorites:params.get('favoritos')==='1',page:Number.isSafeInteger(page)&&page>0?page:1});
  if(wasDetail) {
    window.scrollTo(0,savedScroll);
    const focus=Array.from(id('grid').children).find(a=>a.hash==='#juego/'+lastCard);
    (focus || id('library-heading')).focus({preventScroll:true});
  }
  else if(!initial && state.page!==lastPage){id('library-heading').scrollIntoView();id('library-heading').focus({preventScroll:true});}
}
id('favorites-filter').addEventListener('click',()=>{if(catalog)renderCatalog({...state,favorites:!state.favorites,page:1},true);});
id('q').addEventListener('input',()=>{if(catalog)renderCatalog({...state,query:id('q').value,page:1},true);});
id('orden').addEventListener('change',()=>{if(catalog)renderCatalog({...state,order:id('orden').value,page:1},true);});
window.addEventListener('hashchange',()=>route());
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();id('contenido').focus();id('contenido').scrollIntoView();});
async function boot(){
  try{
    const data=await fetchJson('catalogo');
    for(const game of data.games) game.key=fold(game.title);
    data.games.sort((a,b)=>b.published.localeCompare(a.published));catalog=data;
    id('total').hidden=false;id('total').textContent=data.games.length;
    id('revision').textContent='Catálogo revisado el '+prettyDate(data.checked);route(true);
  }catch{
    id('resultados').textContent='No se pudo cargar el catálogo.';
    id('grid').replaceChildren(button('Reintentar',boot));
  }
}
boot();

id('browse-games').addEventListener('click',event=>{event.preventDefault();id('q').focus({preventScroll:true});id('biblioteca').scrollIntoView({block:'start'})});
