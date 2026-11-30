'use strict';
if('serviceWorker' in navigator&&location.protocol==='https:')window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}),{once:true});

(() => {
  const target = document.getElementById('mast-quick-actions');
  if (!target || document.getElementById('ally-install-app')) return;
  const modes = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].map(mode => matchMedia('(display-mode: '+mode+')'));
  const inApp = () => navigator.standalone === true || modes.some(mode => mode.matches);
  let installEvent = null, installed = false, busy = false;
  const style = document.createElement('style');
  style.textContent = `
    .mast-quick-actions > .ally-install-app {display:inline-flex;flex:0 0 auto;align-items:center;justify-content:center;gap:.35rem;min-width:44px;min-height:44px;padding:.35rem .55rem;border:1px solid transparent;border-radius:9px;background:transparent;color:#b9b6ce;font:inherit;font-size:.76rem;font-weight:600;white-space:nowrap;cursor:pointer}
    .mast-quick-actions > .ally-install-app[hidden]{display:none}
    .ally-install-app svg {width:18px;height:18px;flex-shrink:0}
    .mast-quick-actions > .ally-install-app:hover {background:#201a30;border-color:#51426b;color:#eee3ff}
    .ally-install-app:focus-visible,.ally-install-dialog button:focus-visible {outline:2px solid #a78bfa;outline-offset:2px}
    .ally-install-dialog {box-sizing:border-box;width:min(420px,calc(100% - 32px));max-height:85vh;padding:1.35rem;border:1px solid #51426b;border-radius:16px;background:#151821;color:#eee3ff;box-shadow:0 18px 60px #0009;font:inherit}
    .ally-install-dialog::backdrop {background:#080a10b8}
    .ally-install-dialog h2 {margin:0 0 .7rem;font-size:1.15rem;color:#f5f3ff}
    .ally-install-dialog p {margin:.6rem 0;font-size:.9rem;line-height:1.55;color:#d0ccdf}
    .ally-install-dialog button {margin-top:.65rem;min-height:44px;padding:.5rem 1rem;border:1px solid #51426b;border-radius:9px;background:#201a30;color:#eee3ff;font:inherit;cursor:pointer}
    @media(max-width:600px){.mast-quick-actions > .ally-install-app {padding:.25rem;gap:0}.ally-install-app span {display:none}}
  `;
  document.head.append(style);
  const button = document.createElement('button');
  button.id = 'ally-install-app';
  button.className = 'ally-install-app';
  button.type = 'button';
  button.title = 'Instalar Ally Lab';
  button.setAttribute('aria-label','Instalar Ally Lab');
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span>Instalar app</span>';
  const refresh = () => {button.hidden = installed || inApp();};
  refresh();
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installEvent = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    installed = true; installEvent = null; refresh();
  });
  modes.forEach(mode => {if (mode.addEventListener) mode.addEventListener('change', refresh);});
  function showInstructions() {
    const ua = navigator.userAgent;
    const appleMobile = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(ua);
    const text = appleMobile
      ? 'Abre Ally Lab en Safari, pulsa Compartir y elige Añadir a pantalla de inicio. Confirma la instalación.'
      : android
        ? 'Abre Ally Lab en Chrome, pulsa el menú de tres puntos y elige Instalar aplicación o Añadir a pantalla de inicio. Confirma la instalación.'
        : 'En Windows, abre el menú de Chrome o Edge y busca Instalar Ally Lab o Aplicaciones > Instalar este sitio como una aplicación. En macOS con Safari, usa Archivo > Añadir al Dock.';
    const extra = 'Si la opción no aparece, puede que tu navegador no admita la instalación o que Ally Lab ya esté instalada.';
    if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) {window.alert(text+'\n\n'+extra);return;}
    const dialog = document.createElement('dialog');
    dialog.className = 'ally-install-dialog';
    dialog.setAttribute('aria-labelledby','ally-install-title');
    const heading = document.createElement('h2'); heading.id = 'ally-install-title'; heading.textContent = 'Instalar Ally Lab';
    const description = document.createElement('p'); description.textContent = text;
    const note = document.createElement('p'); note.textContent = extra;
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Entendido';
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {dialog.remove();if (!button.hidden) button.focus();},{once:true});
    dialog.append(heading,description,note,close);
    document.body.append(dialog);
    dialog.showModal();
  }
  button.addEventListener('click', async () => {
    if (busy || inApp()) return;
    if (!installEvent) {showInstructions();return;}
    const event = installEvent; installEvent = null; busy = true;
    try {
      await event.prompt();
      await event.userChoice;
    } catch {showInstructions();}
    finally {busy = false;refresh();}
  });
  target.append(button);
})();

(() => {
  if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
  const footer=document.querySelector('.foot')||document.querySelector('footer');
  const main=document.querySelector('main');
  if(!footer&&!main)return;
  const style=document.createElement('style');
  style.textContent=`
    .ally-offline-status {color:#b9b6ce;font:inherit;font-size:.73rem;line-height:1.45;display:flex;align-items:center;gap:.45rem;flex-wrap:wrap}
    .ally-offline-status::before {content:'';width:7px;height:7px;border-radius:50%;background:#a78bfa;flex-shrink:0}
    .ally-offline-status[data-ready="true"]::before {background:#b6ff36}
    .ally-offline-banner {margin:.75rem 0;padding:.65rem .85rem;border:1px solid #51426b;border-radius:10px;background:#201a30;color:#eee3ff;font-size:.83rem;line-height:1.45}
    .ally-offline-banner[hidden]{display:none}
    .ally-offline-status button {color:#b9b6ce;background:transparent;border:0;text-decoration:underline;text-underline-offset:3px;font:inherit;cursor:pointer;padding:.25rem}
    .ally-offline-status button:focus-visible {outline:2px solid #a78bfa}
  `;
  document.head.append(style);
  const status=document.createElement('div');status.className='ally-offline-status';status.setAttribute('role','status');
  const label=document.createElement('span');status.append(label);
  const retry=document.createElement('button');retry.type='button';retry.textContent='Sincronizar';status.append(retry);
  const banner=document.createElement('div');banner.className='ally-offline-banner';banner.hidden=true;banner.setAttribute('role','status');
  if(main)main.prepend(banner);
  (footer||main).append(status);
  let state={},worker=null;
  let prefs={retro:true,wifi:false};try{const p=JSON.parse(localStorage.getItem('ally-offline-prefs')||'{}');prefs={retro:p.retro!==false,wifi:p.wifi===true};}catch{}
  const settings=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Ajustes sin conexión';settings.append(summary);
  function toggle(text,key){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.checked=prefs[key];l.append(i,document.createTextNode(' '+text));l.style.display='block';settings.append(l);i.addEventListener('change',()=>{prefs[key]=i.checked;try{localStorage.setItem('ally-offline-prefs',JSON.stringify(prefs));}catch{}paint();send();});}
  toggle('Incluir catálogos completos Retro', 'retro');toggle('Sincronizar automáticamente solo por Wi-Fi detectado', 'wifi');
  const usage=document.createElement('p');usage.textContent='Espacio local: calculando…';settings.append(usage);const note=document.createElement('p');note.textContent='Si el navegador no identifica el tipo de red, la opción Wi-Fi requiere sincronización manual. Los catálogos ya guardados se conservan.';settings.append(note);(footer||main).append(settings);
  async function storage(){try{const s=await navigator.storage.estimate();usage.textContent='Almacenamiento del sitio (aprox.): '+Math.round(s.usage/1048576)+' MB';}catch{usage.textContent='Espacio local no disponible.';}}storage();
  const autoAllowed=()=>!prefs.wifi||navigator.connection?.type==='wifi';
  const date=t=>new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short'}).format(t);
  function paint(){
    const online=navigator.onLine;
    status.dataset.ready=String(Boolean(state.complete&&state.retro===prefs.retro));
    retry.hidden=!online||!!state.syncing;
    const when=state.lastSync?' · '+date(state.lastSync):state.lastPartial?' · guardado parcial '+date(state.lastPartial):'';
    label.textContent=state.syncing?'Preparando datos sin conexión…':state.complete?'Datos sin conexión listos'+when:state.lastAttempt?'Sin conexión: guardado parcial'+when:'Preparando modo sin conexión…';
    if(!online)label.textContent='Sin conexión'+when;else if(!autoAllowed()&&!state.syncing)label.textContent='Sincronización automática pausada por ajuste Wi-Fi'+when;else if(state.retro!==prefs.retro&&!state.syncing)label.textContent='Preferencias de descarga pendientes de sincronizar';
    banner.hidden=online;
    banner.textContent='Modo sin conexión. '+(state.lastSync?'Última sincronización: '+date(state.lastSync)+'. ':state.lastPartial?'Solo se han guardado algunos datos. ':'La descarga inicial aún no se ha completado. ')+'Ally AI, la comunidad, las descargas y las comprobaciones en directo necesitan Internet.';
  }
  async function send(force=false,manual=false){
    try{
      const reg=await navigator.serviceWorker.ready;
      worker=navigator.serviceWorker.controller||reg.active;
      if(!worker)return;
      worker.postMessage({type:'ALLY_OFFLINE_GET_STATUS'});
      if(navigator.onLine&&(manual||autoAllowed()))worker.postMessage({type:'ALLY_OFFLINE_SYNC',force,retro:prefs.retro});
    }catch{label.textContent='No se ha podido preparar el modo sin conexión';}
  }
  navigator.serviceWorker.addEventListener('message',event=>{
    if(event.data?.type!=='ALLY_OFFLINE_STATUS')return;
    state=event.data;paint();if(!state.syncing)storage();
  });
  navigator.serviceWorker.addEventListener('controllerchange',()=>send());
  window.addEventListener('online',()=>{paint();send(true);});
  window.addEventListener('offline',paint);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&navigator.onLine)send();});
  retry.addEventListener('click',()=>send(true,true));
  paint();send();
})();
