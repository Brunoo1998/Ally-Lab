import {createModel,kinds,labels,publicSource,qualities,qualityFields,qualityPreset,resolutions,scaleLabel,simulatorTarget} from './sim-model.js?v=ally-ai-2';
import {add,button,formatFPS,formatNumber,renderBars,renderLine} from './sim-chart.js?v=fps-studio-2';

import {hardwareModels,modelLabel,hardwareChoice,saveHardware,modelKey} from './hardware.js';
import {benchmarkSources,modelBenchmarks,measurementGroups,estimateGroup} from './model-benchmarks.js?v=2';
import {campoES,valorES} from './idioma.js?v=20261121';

const names={r:'Resolución',w:'TDP',q:'Calidad',scale:'Reescalado',gen:'Frame Generation'};
const powers=[7,13,17,25,30,35];
const axisOptions={w:['TDP','Potencia de la APU (W)'],r:['Resolución','Resolución de salida (p)'],q:['Calidad','Preajuste gráfico']};
const glyphs={
 fps:'M4 17a8 8 0 1 1 16 0M12 16l4-5M3 19h18',
 r:'M3 5h18v12H3zM8 21h8m-4-4v4',
 w:'m13 2-8 12h6l-1 8 9-12h-6z',
 q:'m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5',
 scale:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 16l8-8',
 gen:'M3 5h13v13H3zm5 0V2h13v13h-5',
 source:'M6 3h8l4 4v14H6zm3 9h6m-6 4h6'
};
function icon(parent,type){
 const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('fps-icon');
 const path=document.createElementNS(ns,'path');path.setAttribute('d',glyphs[type]);svg.append(path);parent.append(svg);
}
function estimatedRange(result){
 return result?.type.startsWith('Estimación')&&result.high!==null&&result.high!==result.low;
}

function headlineFPS(result){
 return estimatedRange(result)?'≈'+formatNumber.format(Math.round(result.center)):formatFPS(result);
}

function setting(k,value,rows=[]){
 if(value==='guide'&&(k==='q'||k==='scale')){
  const preset=k==='q'&&qualityPreset(rows);
  if(preset)return valorES(preset.trim());
  const fields=k==='q'
   ?[/^(?:texture(?: quality| resolution| detail)?|textures(?: quality)?|texturas|calidad de texturas)$/i,
     /^(?:shadow(?:s)?(?: quality| resolution| detail)?|sombras|calidad de sombras)$/i,
     /^(?:effects quality|lighting quality|calidad de efectos|calidad de iluminación)$/i]
   :[/^(?:(?:resolution )?upscal(?:ing|e|er)(?: (?:method|type|technology|technique))?|super resolution|reescalado)$/i,
     /^(?:upscal(?:ing|e|er) (?:mode|quality(?: mode)?)|(?:amd )?fsr(?: [0-9.]+)? (?:mode|quality|preset)|modo de reescalado)$/i];
  const settings=fields.map(pattern=>rows.find(([name,val])=>pattern.test(name.trim())&&val.trim())).filter(Boolean);
  if(settings.length)return settings.slice(0,2).map(([name,val])=>campoES(name.trim())+' '+valorES(val.trim())).join(' · ');
 }
 if(k==='r')return value?value+'p':'Sin indicar';
 if(k==='w')return value?value+' W':'Sin indicar';
 if(k==='scale')return scaleLabel(value);
 return labels[value]||'Sin indicar';
}
function heading(parent,title,sub){
 const head=add(parent,'header',null,'fps-panel-head');
 add(head,'h3',title);
 if(sub)add(head,'p',sub);
 return head;
}
function source(parent,url){
 const href=publicSource(url);
 if(href){const link=add(parent,'a','Consultar prueba');link.href=href;link.target='_blank';link.rel='noopener noreferrer'}
}

export function mountSim(host,games,game,detail,choose,verifiedPoints=null){
 const model=createModel(game,detail,verifiedPoints);
 const sim=add(host,'section',null,'sim fps-lab fps-redesign fps-studio');
 sim.id='simulador';
 const banner=add(sim,'header',null,'fps-banner');
 const identity=add(banner,'div',null,'fps-identity');
 if(game.cover){const art=add(banner,'img',null,'fps-banner-art');art.alt='';art.setAttribute('aria-hidden','true');art.src=game.cover;art.onerror=()=>art.remove();}
 if(game.cover){
  const cover=add(identity,'img',null,'fps-game-cover');
  cover.alt='';cover.decoding='async';cover.src=game.cover;
  cover.addEventListener('error',()=>cover.remove(),{once:true});
 }
 const title=add(identity,'div',null,'fps-hero-copy');
 add(title,'span','ALLY LAB  /  PERFORMANCE STUDIO','fps-eyebrow');
 add(title,'h2','Simulador FPS');
 add(title,'p',game.title,'fps-game-title');
 const hardware=add(banner,'div',null,'fps-hardware');
 const deviceName=add(hardware,'strong','Xbox ROG Ally X');
 const deviceChip=add(hardware,'span','AMD Ryzen Z2 Extreme');
 const hardwareSelect=add(hardware,'select');hardwareSelect.setAttribute('aria-label','Modelo de consola');
 for(const [id,name] of hardwareModels){const opt=add(hardwareSelect,'option',name);opt.value=id;}
 const requestedHardware=new URLSearchParams(location.hash.split('?')[1]).get('hw');
 hardwareSelect.value=hardwareModels.some(([id])=>id===requestedHardware)?requestedHardware:hardwareChoice();
 add(hardware,'span','SIMULACIÓN · NO TELEMETRÍA REAL','fps-engine-label');
 const layout=add(sim,'div',null,'fps-layout');
 const controls=add(layout,'section',null,'fps-panel fps-controls');
 heading(controls,'Ajustes de simulación','Selecciona una referencia y personaliza los valores.');
 const form=add(controls,'div',null,'fps-fields');
 function field(title,action,iconType,parent=form){
  const wrap=add(parent,'label');
  const label=add(wrap,'span',null,'fps-field-label');
  if(iconType)icon(label,iconType);
  label.append(title);
  const node=add(wrap,'select');
  node.setAttribute('aria-label',title);
  node.onchange=action;
  return node;
 }
 function setOptions(node,items){
  node.replaceChildren();
  for(const [id,name] of items){
   const option=add(node,'option',name);
   option.value=id;
  }
  node.disabled=items.length<=1;
 }
 const gameSelect=field('Juego',()=>choose(gameSelect.value));
 setOptions(gameSelect,games.slice().sort((a,b)=>a.title.localeCompare(b.title,'es')).map(g=>[g.id,g.title]));
 gameSelect.value=game.id;
 const profile=field('Configuración de partida',()=>apply(model.profiles[+profile.value]));
 gameSelect.parentElement.classList.add('fps-wide-field');
 profile.parentElement.classList.add('fps-wide-field');
 setOptions(profile,model.profiles.map(p=>[p.profile,p.name]));
 const res=field(names.r,manual,'r'),q=field(names.q,manual,'q');
 const w=field('Potencia de la APU (TDP)',manual,'w');
 setOptions(res,[[0,'Sin indicar'],...resolutions.map(n=>[n,setting('r',n)])]);
 setOptions(w,[[0,'Sin indicar'],...Array.from({length:29},(_,i)=>[i+7,setting('w',i+7)])]);
 const powerControl=add(form,'label',null,'fps-slider');
 const powerCaption=add(powerControl,'span','Ajustar TDP');
 powerControl.classList.add('fps-wide-field');
 const slider=add(powerControl,'input');slider.type='range';slider.min=7;slider.max=35;
 slider.oninput=()=>{w.value=slider.value;manual(true)};
 slider.onchange=()=>{if(secondaryTimer)flushSecondary()};
 const scale=field(names.scale,manual,'scale'),gen=field(names.gen,manual,'gen');
 const individual=add(controls,'fieldset',null,'fps-individual');
 add(individual,'legend','Ajustes gráficos individuales');
 const individualFields=add(individual,'div',null,'fps-fields');
 const overrides=Object.fromEntries(Object.entries(qualityFields).map(([id,[name]])=>[id,field(name,manual,'q',individualFields)]));
 const notes=add(controls,'details',null,'fps-values');
 add(notes,'summary','Ajustes de partida de la ficha');
 const rows=add(notes,'dl',null,'fps-value-list');
 const buttons=add(form,'div',null,'fps-actions fps-wide-field');
 const status=add(form,'p',null,'fps-status fps-wide-field');
 form.insertBefore(buttons,res.parentElement);
 form.insertBefore(status,res.parentElement);
 status.setAttribute('role','status');
 const output=add(layout,'div',null,'fps-output');
 const primary=add(sim,'section',null,'fps-panel fps-primary');
 sim.insertBefore(primary,layout);
 const gauge=add(primary,'div',null,'fps-gauge');
 add(gauge,'span','RENDIMIENTO DE LA SELECCIÓN','fps-eyebrow');
 const dial=add(gauge,'div',null,'fps-dial');
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 240 240');svg.setAttribute('aria-hidden','true');svg.classList.add('fps-instrument');dial.append(svg);
 function svgPart(tag,attrs){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n;}
 const point=(r,angle)=>[120+r*Math.cos(angle*Math.PI/180),120+r*Math.sin(angle*Math.PI/180)];
 const arc='M 49.29 190.71 A 100 100 0 1 1 190.71 190.71';
 svgPart('path',{d:arc,class:'fps-arc-track',pathLength:100});
 const arcValue=svgPart('path',{d:arc,class:'fps-arc-value',pathLength:100,'stroke-dasharray':'0 100'});
 for(let i=0;i<=30;i++){const angle=135+i*9;const [x1,y1]=point(i%5===0?83:88,angle),[x2,y2]=point(92,angle);svgPart('line',{x1,y1,x2,y2,class:i%5===0?'fps-tick fps-tick-major':'fps-tick'});}
 const marker=svgPart('line',{class:'fps-goal-marker',x1:0,y1:0,x2:0,y2:0});
 const scaleMarks=add(gauge,'div',null,'fps-scale-marks');
 add(scaleMarks,'span','0');const scaleMid=add(scaleMarks,'span','60');const scaleMax=add(scaleMarks,'span','120');
 const reading=add(dial,'div',null,'fps-reading');
 reading.setAttribute('aria-live','polite');
 const numeric=add(reading,'strong');
 const unit=add(reading,'span','FPS');
 const readingKind=add(gauge,'p','','fps-gauge-kind');
 const diagnostic=add(primary,'div',null,'fps-diagnostic');
 add(diagnostic,'span','RESULTADO DE LA CONFIGURACIÓN','fps-eyebrow');
 const type=add(diagnostic,'p',null,'fps-type');
 const headline=add(diagnostic,'h3');
 const context=add(diagnostic,'p');
 const provenance=add(diagnostic,'p',null,'fps-source');
 add(diagnostic,'span','Objetivo de rendimiento','fps-goal-label');
 const goals=add(diagnostic,'div',null,'fps-segments fps-goals');
 goals.setAttribute('role','group');goals.setAttribute('aria-label','Objetivo de FPS');
 const goalButtons=[30,60,120].map(n=>button(goals,n+' FPS','',()=>{goal=n;renderPrimary();drawChart()}));
 const telemetry=add(primary,'dl',null,'fps-telemetry');
 function tele(label){const row=add(telemetry,'div',null,'fps-telemetry-row');add(row,'dt',label);return add(row,'dd','—');}
 const rangeValue=tele('Rango de referencia');
 const goalValue=tele('Objetivo seleccionado');
 const confidenceValue=tele('Confianza del dato');
 const countValue=tele('Mediciones del juego');
 const goalTrack=add(primary,'div',null,'fps-goal-track');goalTrack.setAttribute('aria-hidden','true');
 const goalFill=add(goalTrack,'div',null,'fps-goal-fill');
 const stats=add(sim,'dl',null,'fps-stats');
 sim.insertBefore(stats,layout);
 const statNodes=[['fps','Rendimiento'],['r',names.r],['w','Potencia (TDP)'],['q',names.q],['scale',names.scale],['gen',names.gen],['source','Fiabilidad']].map(([key,label])=>{
  const panel=add(stats,'div',null,'fps-stat');
  const labelNode=add(panel,'dt',null,'fps-field-label');icon(labelNode,key);labelNode.append(label);
  return add(panel,'dd');
 });
 const linePanel=add(output,'section',null,'fps-panel fps-chart-panel');
 const analysisHead=heading(linePanel,'Curva de rendimiento','Cambia una variable y mantiene los demás ajustes.');
 const axes=add(analysisHead,'div',null,'fps-segments');
 axes.setAttribute('role','group');axes.setAttribute('aria-label','Variable de la gráfica');
 const axisButtons=Object.entries(axisOptions).map(([id,[label]])=>button(axes,label,'',()=>{axis=id;flushSecondary()}));
 const chart=add(linePanel,'div',null,'fps-line');
 const caption=add(linePanel,'p',null,'fps-point-detail');
 const legend=add(linePanel,'p','● Medición publicada　◇ Modelo　┆ Objetivo seleccionado','fps-legend');
 const compare=add(output,'section',null,'fps-panel fps-compare');
 heading(compare,'Comparar configuraciones');
 const comparisonActions=add(compare,'div',null,'fps-segments');
 const slot='ally-lab:fps-snapshot:'+game.id;
 let saved=null;
 try{const value=JSON.parse(localStorage.getItem(slot));if(model.profiles[value?.profile]&&Object.keys(names).every(k=>typeof value[k]===(['r','w'].includes(k)?'number':'string')))saved=value}catch{}
 function store(value){
  saved=value;
  try{if(value)localStorage.setItem(slot,JSON.stringify(value));else localStorage.removeItem(slot)}catch{}
  renderComparison();
 }
 const pin=button(comparisonActions,'Guardar para comparar','',()=>store({...current}));
 const remove=button(comparisonActions,'Quitar comparación','',()=>{store(null);pin.focus()});
 const comparison=add(compare,'div',null,'fps-comparison');
 const shareStatus=add(compare,'p',null,'fps-point-detail');shareStatus.setAttribute('role','status');
 button(comparisonActions,'Compartir configuración','',async()=>{
   if(!current)return;
   const url=new URL('/',location.origin);
   const p=new URLSearchParams({sim:'1',profile:String(current.profile),r:String(current.r),w:String(current.w),q:current.q,scale:current.scale,gen:current.gen});
   for(const k of Object.keys(qualityFields))if(current[k])p.set(k,current[k]);
   url.hash='juego/'+game.id+'?'+p;
   try{if(navigator.share){await navigator.share({title:game.title+' · Simulador FPS Ally Lab',url:url.href});shareStatus.textContent='Enlace compartido.';return;}}
   catch(e){if(e.name==='AbortError')return;}
   try{await navigator.clipboard.writeText(url.href);shareStatus.textContent='Enlace copiado.';}catch{shareStatus.replaceChildren();const a=add(shareStatus,'a','Abrir enlace para compartir');a.href=url.href;}
 });
 const battery=add(output,'section',null,'fps-panel');
 heading(battery,'Autonomía orientativa','Estimación por consumo total, no una medición de batería.');
 const wattsLabel=add(battery,'label','Consumo adicional al TDP de la APU (W)');
 const overhead=add(wattsLabel,'input');overhead.type='number';overhead.min='0';overhead.max='50';overhead.step='1';overhead.value='8';overhead.setAttribute('aria-label','Consumo adicional en vatios');
 const capacityLabel=add(battery,'label','Energía utilizable de batería (Wh)');
 const capacity=add(capacityLabel,'input');capacity.type='number';capacity.min='1';capacity.max='80';capacity.step='1';capacity.value='72';capacity.setAttribute('aria-label','Energía utilizable en vatios hora');
 const runtime=add(battery,'p','Selecciona un TDP.','fps-point-detail');runtime.setAttribute('role','status');
 add(battery,'p','Ejemplo editable: 72 Wh utilizables de una batería nominal de 80 Wh y 8 W adicionales como hipótesis, no como dato medido. El brillo, los periféricos y las pérdidas cambian el consumo. Si conoces el consumo total real, ajusta la diferencia respecto al TDP.');
 function renderBattery(){const w=Number(current?.w),extra=overhead.valueAsNumber,energy=capacity.valueAsNumber;if(!(w>0)||!Number.isFinite(extra)||extra<0||extra>50||!Number.isFinite(energy)||energy<1||energy>80){runtime.textContent='Introduce valores válidos y selecciona un TDP.';return;}const total=w+extra,mins=Math.round(60*energy/total);runtime.textContent='Consumo supuesto: '+total+' W · Autonomía orientativa: '+Math.floor(mins/60)+' h '+mins%60+' min';}
 overhead.addEventListener('input',renderBattery);capacity.addEventListener('input',renderBattery);
 const methods=add(sim,'details',null,'fps-methods');
 add(methods,'summary','Metodología, límites y pruebas');
 add(methods,'p','El TDP indica la potencia configurada de la APU. La fiabilidad describe la calidad de la referencia, y el rango orientativo no es un intervalo estadístico.');
 add(methods,'p','La interpolación usa pruebas del mismo juego y de la misma configuración. Si faltan mediciones comparables, el simulador usa cifras de la ficha o una horquilla de otros títulos del catálogo. Estas aproximaciones tienen confianza baja. Los cambios de preajuste, texturas o sombras sin ensayos equivalentes usan una sensibilidad genérica. Si la ficha no documenta el nivel de texturas o sombras, el modelo toma como base el preajuste seleccionado o Media si el preajuste es personalizado.');
 add(methods,'p','Con Frame Generation se muestra el total publicado. Los FPS renderizados con FG activo requieren una medición separada.');
 for(const note of detail.notes||[]) add(methods,'p',note);
 source(methods,game.source);
 if(model.anchors.length){
  const observations=add(sim,'details',null,'fps-methods');
  add(observations,'summary','Seleccionar una medición publicada');
  const picks=add(observations,'div',null,'fps-segments');
  for(const anchor of model.anchors){
   const label=[setting('r',anchor.r),setting('w',anchor.w),setting('q',anchor.q,model.profiles[anchor.profile]?.rows),
    formatFPS(model.evaluate(anchor))+' '+kinds[anchor.gen]].join(' · ');
   button(picks,label,'',()=>{apply(anchor);profile.focus()});
  }
 }
 let current,result,goal=60,axis='w',secondaryTimer=0;
 function flushSecondary(){
  clearTimeout(secondaryTimer);secondaryTimer=0;
  if(!sim.isConnected)return;
  drawChart();renderComparison();
 }
 const read=()=>({profile:+profile.value,r:+res.value,w:+w.value,q:q.value,scale:scale.value,gen:gen.value,...Object.fromEntries(Object.entries(overrides).map(([id,node])=>[id,node.value]))});
 const display=(key,value,profile)=>setting(key,value,model.profiles[profile]?.rows);
 const evaluations=(key,items)=>items.map(id=>({id,label:setting(key,id),value:model.evaluate({...current,[key]:id})}));
 function apply(target){
  profile.value=target.profile;
  const options=model.options(target.profile);
  for(const [id,node] of Object.entries(overrides)){
   const available=Object.hasOwn(options.adjustable,id);
   node.parentElement.hidden=!available;
   setOptions(node,available?[['','Heredar del preajuste'],...qualities.map(v=>[v,labels[v]])]:[]);
   node.value=target[id]||'';
  }
  setOptions(q,options.qualities.map(v=>[v,display('q',v,target.profile)]));
  setOptions(scale,options.scales.map(v=>[v,display('scale',v,target.profile)]));
  setOptions(gen,options.generation.map(v=>[v,setting('gen',v)]));
  res.value=target.r||(!verifiedPoints?current?.r||1080:0);w.value=target.w||(!verifiedPoints?current?.w||20:0);q.value=target.q;scale.value=target.scale;gen.value=target.gen;
  rows.replaceChildren();
  const base=model.profiles[target.profile];
  if(!base.rows.length)add(rows,'dd','Consulta las condiciones publicadas en la prueba enlazada.');
  for(const [label,value] of base.rows){
   const row=add(rows,'div');
   add(row,'dt',label);add(row,'dd',value);
  }
  manual();
 }
 function manual(defer=false){
  status.textContent='';
  current=read();
  result=model.evaluate(current);
  const base=model.profiles[current.profile];
  const adjustable=model.options(current.profile).adjustable;
  for(const [id,node] of Object.entries(overrides)){
   if(node.parentElement.hidden)continue;
   const documented=current.q===base.q?adjustable[id]:null;
   const inherited=documented||(qualities.includes(current.q)?current.q:null);
   node.options[0].textContent=documented?'Ficha: '+labels[documented]:inherited?'Heredar: '+labels[inherited]:'Automático (referencia Media)';
  }
  slider.disabled=!current.w;
  if(current.w)slider.value=current.w;
  slider.style.setProperty('--power-progress',current.w?(current.w-7)/28*100+'%':'0%');
  powerCaption.textContent=current.w?'Ajustar TDP · '+setting('w',current.w):'Selecciona una potencia';
  renderPrimary();renderBattery();
  if(defer===true){clearTimeout(secondaryTimer);secondaryTimer=setTimeout(flushSecondary,120);}
  else flushSecondary();
 }
 function renderPrimary(){
  const value=headlineFPS(result);
  numeric.textContent=result?value:'—';
  unit.textContent='FPS';readingKind.textContent=kinds[current.gen];
  const max=Math.max(120,Math.ceil(Math.max(goal,result?.high??result?.center??0)/30)*30);
  const fraction=Math.max(0,Math.min(1,(result?.center||0)/max));
  arcValue.setAttribute('stroke-dasharray',fraction*100+' 100');
  const ang=135+270*goal/max;const [x1,y1]=point(95,ang),[x2,y2]=point(112,ang);
  for(const [k,v] of Object.entries({x1,y1,x2,y2}))marker.setAttribute(k,v);
  scaleMid.textContent=formatNumber.format(max/2);scaleMax.textContent=formatNumber.format(max);
  rangeValue.textContent=result?formatFPS(result)+' FPS':'Sin datos';
  goalValue.textContent=goal+' FPS';confidenceValue.textContent=result?.confidence||'Sin referencia';
  countValue.textContent=String(model.anchors.length);
  primary.dataset.evidence=!result?'none':result.type==='Medición publicada'?'measured':result.type==='Interpolación'?'interpolated':'estimated';
  goalFill.style.width=Math.min(100,(result?.center||0)/goal*100)+'%';
  type.textContent=result?result.type+' · Confianza '+result.confidence.toLowerCase():'Datos insuficientes';
  const supportsGoal=result&&result.low>=goal;
  const couldReach=result&&(result.high===null||result.high>=goal);
  primary.dataset.goalState=!result?'none':supportsGoal?'reached':couldReach?'uncertain':'below';
  headline.textContent=!result?'Sin referencia para esta selección':supportsGoal?(result.confidence==='Baja'?'El modelo sitúa la selección sobre '+goal+' FPS':'Dentro del objetivo de '+goal+' FPS'):couldReach?'Objetivo de '+goal+' FPS incierto':'Por debajo de '+goal+' FPS';
  context.textContent=!result?'Prueba una configuración documentada o consulta los ajustes de la ficha.'
   :[estimatedRange(result)?'Rango orientativo: '+formatFPS(result)+' FPS.':'',result.why,result.limit==='>'?'La prueba publica un mínimo, representado como umbral.':result.high!==result.low&&result.type==='Medición publicada'?'Intervalo observado en la prueba.':'',
      current.gen==='on'?'Incluye fotogramas generados.':current.gen==='?'?'La prueba no separa el tipo de fotogramas.':''].filter(Boolean).join(' ');
  provenance.replaceChildren();if(result)source(provenance,result.source);
  goalButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String([30,60,120][i]===goal)));
  const values=[result?value+' FPS':'Datos insuficientes',...Object.keys(names).map(k=>display(k,current[k],current.profile)),
   result?result.type+' · '+result.confidence:'Sin referencia'];
  statNodes.forEach((node,i)=>node.textContent=values[i]);
 }
 function drawChart(){
  const values=axis==='w'?[...new Set([...powers,...model.anchors.filter(a=>a.profile===current.profile&&a.q===current.q&&a.gen===current.gen).map(a=>a.w),...(current.w?[current.w]:[])])].sort((a,b)=>a-b)
   :axis==='r'?resolutions:qualities;
  const series=evaluations(axis,values);
  legend.hidden=!series.some(p=>p.value);
  renderLine(chart,caption,series,...axisOptions[axis],current[axis],goal);
  axisButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(Object.keys(axisOptions)[i]===axis)));
 }
 function renderComparison(){
  comparison.replaceChildren();
  remove.hidden=!saved;
  if(!saved){add(comparison,'p','Guarda la selección y modifica los ajustes para compararlos.');return}
  const before=model.evaluate(saved),pair=add(comparison,'div',null,'fps-comparison-pair');
  for(const [label,config,value] of [['Guardada',saved,before],['Actual',current,result]]){
   const card=add(pair,'div',null,'fps-snapshot');
   add(card,'h4',label);
   add(card,'strong',value?headlineFPS(value)+' FPS':'Datos insuficientes');
   add(card,'p',[estimatedRange(value)?'Rango: '+formatFPS(value)+' FPS':null,kinds[config.gen],value?.type,value?'Confianza '+value.confidence.toLowerCase():null].filter(Boolean).join(' · '));
   const list=add(card,'dl',null,'fps-value-list');
   for(const k of Object.keys(names)){
    const row=add(list,'div');add(row,'dt',names[k]);add(row,'dd',display(k,config[k],config.profile));
   }
   for(const [id,[name]] of Object.entries(qualityFields)){
    if(config[id]){const row=add(list,'div');add(row,'dt',name);add(row,'dd',labels[config[id]]);}
   }
  }
  const comparable=before?.type!=='Estimación por catálogo'&&result?.type!=='Estimación por catálogo'&&saved.gen===current.gen&&(saved.gen!=='?'||saved.profile===current.profile);
  const delta=add(comparison,'p',null,'fps-delta');
  renderBars(add(comparison,'div',null,'fps-bars'),[{label:'Guardada',value:before},{label:'Actual',value:result,active:true}]);
  if(before?.type==='Estimación por catálogo'||result?.type==='Estimación por catálogo'){delta.textContent='La horquilla del catálogo sirve de orientación general y no permite cuantificar la mejora de este juego.';return}
  if(!comparable){delta.textContent='Los contadores no son directamente comparables. Para calcular una diferencia, usa el mismo estado conocido de Frame Generation.';return}
  if(!before||!result||before.limit==='>'||result.limit==='>'){
   delta.textContent='El cálculo de diferencias necesita dos valores comparables, más allá de un mínimo publicado.';return;
  }
  const diff=result.center-before.center,percent=100*diff/before.center;
  const signed=n=>(Math.round(n*10)>0?'+':'')+formatNumber.format(n);
  const range=before.low!==before.high||result.low!==result.high;
  const uncertain=range||before.type!=='Medición publicada'||result.type!=='Medición publicada'||before.limit||result.limit;
  delta.textContent=(uncertain?'Diferencia orientativa':'Diferencia')+' · '+signed(diff)+' FPS ('+signed(percent)+' %)'
   +(range?' · Calculada con los puntos medios.':'')+(range&&result.low<=before.high&&before.low<=result.high?' Los intervalos se solapan.':'');
 }
 function recommend(mode){
  if(mode==='60')goal=60;
  const candidates=[...model.anchors];
  for(const p of model.profiles){
   candidates.push(p);
   for(const quality of model.options(p.profile).qualities)for(const r of resolutions){
    candidates.push({...p,q:quality,r,w:current.w||p.w});
   }
  }
  const evaluated=candidates.map(t=>({t,value:model.evaluate(t)})).filter(x=>x.value);
  let options=evaluated;
  if(mode==='60'){
   const rendered=evaluated.filter(({t})=>t.gen==='off');
   const unknown=evaluated.filter(({t})=>t.gen==='?');
   options=rendered.length?rendered:unknown.length?unknown:evaluated;
  }
  const reliable=({t,value})=>t.gen==='off'&&value.low>=60&&value.confidence!=='Baja'&&value.limit!=='≈';
  const score=({value})=>value.low;
  const evidenceRank=({value})=>value.type==='Estimación por catálogo'?0:value.confidence==='Baja'?1:2;
  const rank=(a,b)=>{
   if(mode==='quality')return b.t.r-a.t.r||score(b)-score(a);
   if(mode==='battery')return a.t.w-b.t.w||score(b)-score(a);
   if(mode==='60')return Number(reliable(b))-Number(reliable(a))||(reliable(a)?a.t.w-b.t.w:evidenceRank(b)-evidenceRank(a)||score(b)-score(a));
   return score(b)-score(a)||a.t.w-b.t.w;
  };
  const best=options.sort(rank)[0];
  if(mode==='60'&&!best&&current.gen==='on'){
   status.textContent='Se necesita una referencia comparable para recomendar 60 FPS renderizados.';return;
  }
  const fallback=mode==='quality'||mode==='battery'
   ?model.profiles.filter(p=>p.r&&p.w).sort((a,b)=>mode==='quality'?b.r-a.r:a.w-b.w)[0]:null;
  const next=best?.t||fallback;
  if(!next){renderPrimary();status.textContent='No hay una configuración respaldada para este objetivo.';return}
  const changed=Object.keys(names).filter(k=>next[k]!==current[k]).map(k=>names[k]+' a '+display(k,next[k],next.profile));
  if(next.profile!==current.profile)changed.unshift(model.profiles[next.profile].name);
  apply(next);
  const outcome=mode==='60'?(reliable(best)?'La referencia alcanza 60 FPS renderizados.':'Mejor alternativa disponible. No hay respaldo suficiente para garantizar 60 FPS renderizados.'):'Perfil aplicado.';
  status.textContent=[outcome,result?headlineFPS(result)+' '+kinds[current.gen]+' · Confianza '+result.confidence.toLowerCase()+'.':'Sin cifra respaldada.',
   changed.length?'Cambios: '+changed.join(', ')+'.':'La selección ya coincide.'].join(' ');
 }
 for(const [id,label] of [['speed','Rendimiento'],['quality','Calidad'],['battery','Ahorro de batería'],['60','Optimizar para 60 FPS']]){
  const control=button(buttons,label,id==='60'?'fps-optimize':'',()=>recommend(id));
  control.dataset.profileMode=id;
 }
 const params=new URLSearchParams(location.hash.split('?')[1]);
 apply(simulatorTarget(model,params)||model.initial);
 const alternate=add(sim,'section',null,'fps-panel fps-hardware-alternate');
 const alternativeTitle=add(alternate,'h3','Datos del modelo seleccionado');
 const altGameLabel=add(alternate,'label','Juego ');
 const altGame=add(altGameLabel,'select');altGame.setAttribute('aria-label','Juego del modelo seleccionado');
 setOptions(altGame,games.slice().sort((a,b)=>a.title.localeCompare(b.title,'es')).map(g=>[g.id,g.title]));altGame.value=game.id;altGame.onchange=()=>choose(altGame.value);
 const message=add(alternate,'p','Referencias específicas del modelo. No se reutilizan los FPS de Xbox ROG Ally X.');
 const measured=add(alternate,'section',null,'fps-model-measured');
 function renderMeasured(selected){
   measured.replaceChildren();
   const rows=modelBenchmarks(game.id,selected);
   if(!rows.length){add(measured,'p','Datos editoriales insuficientes para este juego y modelo. Puedes aportar una prueba en la comunidad.');return;}
   heading(measured,'Mediciones publicadas',''+rows.length+' referencias. Son pruebas externas, no telemetría de tu dispositivo.');
   const groups=measurementGroups(rows);
   const label=add(measured,'label','Configuración de prueba ');
   const select=add(label,'select');select.setAttribute('aria-label','Configuración de prueba externa');
   groups.forEach((g,i)=>{const r=g[0],option=add(select,'option',r.res+'p · '+r.quality+' · '+benchmarkSources[r.src].name+' · '+r.power);option.value=i;});
   const result=add(measured,'div',null,'fps-model-result');
   function render(){
     result.replaceChildren();const group=groups[Number(select.value)]||groups[0],row=group[0],reference=benchmarkSources[row.src];
     add(result,'p','Reescalado: '+row.scale+' · FG: '+row.fg+' · Alimentación: '+row.power);
     const controls=add(result,'div',null,'fps-model-points');
     for(const r of group){const item=add(controls,'div',null,'benchmark-card');add(item,'strong',r.fps.toLocaleString('es-ES')+' FPS','benchmark-fps');add(item,'p',r.tdp===null?'TDP no especificado':r.tdp+' W nominales');}
     const points=group.filter(r=>r.interpolate);
     if(points.length>=2){
       const l=add(result,'label','Potencia nominal entre referencias (W) ');
       const input=add(l,'input');input.type='range';input.min=String(points[0].tdp);input.max=String(points.at(-1).tdp);input.step='1';input.value=String(points[0].tdp);
       const value=add(result,'p','');value.setAttribute('role','status');
       const show=()=>{const r=estimateGroup(group,input.valueAsNumber);value.textContent=input.value+' W · '+(r?r.fps.toLocaleString('es-ES')+' FPS · '+r.type:'Datos insuficientes');};
       input.oninput=show;show();
     }
     add(result,'p',reference.note);
     const a=add(result,'a','Consultar fuente: '+reference.name);a.href=reference.url;a.target='_blank';a.rel='noopener noreferrer';
   }
   select.onchange=render;render();
 }
 const communityPanel=add(sim,'section',null,'fps-panel');heading(communityPanel,'Ally Benchmark','Pruebas comunicadas por usuarios. No se incorporan automáticamente a las predicciones.');
 const communityLink=add(communityPanel,'a','Buscar o aportar pruebas en Ally Community');
 communityLink.className='btn';
 const reports=add(communityPanel,'div');
 const check=button(communityPanel,'Consultar pruebas de usuarios','btn',async()=>{
   const selected=hardwareSelect.value;check.disabled=true;reports.replaceChildren();add(reports,'p','Consultando…');
   try{
     const r=await fetch('/community/api/benchmarks?game='+encodeURIComponent(game.id),{credentials:'omit',signal:AbortSignal.timeout(8000)});
     if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();if(selected!==hardwareSelect.value)return;
     reports.replaceChildren();
     const rows=(data.rows||[]).filter(x=>modelKey(x.model)===selected&&Number.isFinite(x.fps)&&Number.isSafeInteger(x.id));
     if(!rows.length)add(reports,'p','No hay pruebas de usuarios disponibles para este modelo.');
     for(const row of rows){const a=add(reports,'a',row.fps+' FPS · '+[row.resolution,row.tdp,row.quality,row.frameGeneration,Number.isFinite(row.low1)?'1% lows: '+row.low1+' FPS':'',Number.isFinite(row.duration)?row.duration+' min':'',row.completeness==='structured'?'Ficha estructurada':'Ficha parcial'].filter(Boolean).join(' · '),'btn');a.href='/community/?post='+row.id;}
   }catch{if(selected===hardwareSelect.value){reports.replaceChildren();add(reports,'p','No se han podido consultar las pruebas.');}}finally{check.disabled=false;}
 });
 function applyHardware(){
   const selected=hardwareSelect.value,standard=selected==='xbox-x';
   saveHardware(selected);deviceName.textContent=modelLabel(selected);deviceChip.textContent=standard?'AMD Ryzen AI Z2 Extreme':'Referencias específicas del modelo';
   for(const node of [...sim.children])if(node!==banner&&node!==alternate&&node!==communityPanel)node.hidden=!standard;
   alternate.hidden=standard;alternativeTitle.textContent=modelLabel(selected)+' · Rendimiento de la comunidad';
   renderMeasured(selected);reports.replaceChildren();communityLink.href='/community/?'+new URLSearchParams({game:game.id,title:game.title,share:'1',model:modelLabel(selected)});
 }
 hardwareSelect.onchange=applyHardware;applyHardware();
}
