// Same-origin view of the existing forum. No database or credentials are duplicated.
const PREFIX='/community', LAB='https://ally-lab.pages.dev', UPSTREAM='https://ally-community-foro.pages.dev';
const pages=new Set(['/','/index.html','/admin','/admin.html','/normas','/normas.html','/condiciones','/condiciones.html','/privacidad','/privacidad.html','/contacto','/contacto.html']);
const scripts=new Set(['/app.js','/admin.js','/mascot.js','/mascot-motion.js','/gamepad.js','/analytics-visit.js']);
const assets=new Set(['/style.css','/community-ui.css','/analytics-admin.css','/mark.svg','/ally.webp','/ally-handheld.svg']);
const privateCookies={'__Secure-ally_forum_session':'__Host-ally_session','__Secure-ally_forum_visitor':'__Host-ally_visitor'};
const security={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, follow','Referrer-Policy':'no-referrer'};
function failure(status,message){return new Response(message,{status,headers:{...security,'Content-Type':'text/plain; charset=utf-8'}});}
function mapped(value){return value&&value.startsWith('/')&&!value.startsWith('//')?PREFIX+value:value;}
function rewriteScript(path,source){
  // Only rewrite known local URL literals, not public share URLs or API subroutes.
  source=source.replace(/(['"])(\/(?:api\/|ally\.webp|ally-handheld\.svg|contacto\.html|admin\.html|\?post=))/g,'$1'+PREFIX+'$2');
  if(path==='/app.js'){
    source=source.replace(/location\.href=(['"])\/\1/g,"location.href='/community/'");
    source=source.replace(/(link\(thread,[^\n]*,)(['"])\/\2/g,"$1'/community/'");
  }
  if(path==='/analytics-visit.js')source=source.replace("'ally-analytics-counted-v1'","'ally-community-integrated-counted-v1'");
  return source;
}
async function sign(headers,request,target,secret){
  const ip=request.headers.get('CF-Connecting-IP')||'';
  if(!secret||!/^[a-f0-9:.]{3,45}$/i.test(ip))return false;
  const stamp=String(Math.floor(Date.now()/1000)),bytes=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',bytes.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig=await crypto.subtle.sign('HMAC',key,bytes.encode([request.method,target.pathname+target.search,stamp,ip].join('\n')));
  headers.set('X-Ally-Proxy-Time',stamp);headers.set('X-Ally-Proxy-IP',ip);
  headers.set('X-Ally-Proxy-Signature',Array.from(new Uint8Array(sig),b=>b.toString(16).padStart(2,'0')).join(''));
  return true;
}
export async function onRequest({request,env}){
  const url=new URL(request.url),method=request.method;
  if(url.origin!==LAB)return failure(404,'Accede desde Ally Lab.');
  if(url.pathname===PREFIX)return new Response(null,{status:308,headers:{...security,Location:PREFIX+'/'+url.search}});
  if(!url.pathname.startsWith(PREFIX+'/'))return failure(404,'Ruta no disponible.');
  const path=url.pathname.slice(PREFIX.length);
  const api=/^\/api\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+){0,3}$/.test(path);
  const html=pages.has(path),script=scripts.has(path),asset=assets.has(path);
  if(!api&&!html&&!script&&!asset)return failure(404,'Ruta no disponible.');
  if(!['GET','HEAD','POST'].includes(method)||(!api&&method==='POST'))return failure(405,'Método no permitido.');
  if(method==='POST'&&(request.headers.get('Origin')!==LAB||request.headers.get('Sec-Fetch-Site')==='cross-site'))return failure(403,'Origen no autorizado.');
  // The account linking server-to-server endpoints are not exposed through the UI proxy.
  if(path.startsWith('/api/lab-link/')&&!['/api/lab-link/authorize','/api/lab-link/revoke'].includes(path))return failure(404,'Ruta no disponible.');
  const target=new URL(UPSTREAM);target.pathname=path==='/index.html'?'/':path;target.search=url.search;
  const headers=new Headers();
  for(const name of ['Accept','Content-Type','User-Agent','Accept-Language','Authorization'])if(request.headers.has(name))headers.set(name,request.headers.get(name));
  if(!api)headers.delete('Authorization');
  if(api){
    const cookies=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim());
    const selected=[];
    for(const [browser,server] of Object.entries(privateCookies)){
      const match=cookies.find(s=>s.startsWith(browser+'='));
      const value=match?.slice(browser.length+1);
      if(value&&/^[a-f0-9]{64}$/.test(value))selected.push(server+'='+value);
    }
    if(selected.length)headers.set('Cookie',selected.join('; '));
    if(method==='POST')headers.set('Origin',UPSTREAM);
    if(!await sign(headers,request,target,env.ALLY_FORUM_PROXY_SECRET))return failure(503,'Conexión segura con la comunidad temporalmente no disponible.');
  }
  let upstream;
  try{
    upstream=await fetch(target.href,{method,headers,body:method==='POST'?request.body:undefined,redirect:'manual',signal:AbortSignal.timeout(20000),cf:api||html?{cacheEverything:false,cacheTtl:0}:undefined});
  }catch{return failure(503,'Ally Community no está disponible. Vuelve a intentarlo con conexión.');}
  const out=new Headers(upstream.headers);
  for(const name of ['Set-Cookie','Access-Control-Allow-Origin','Access-Control-Allow-Credentials','Access-Control-Allow-Headers','Access-Control-Allow-Methods','Content-Length','X-Frame-Options','Content-Security-Policy-Report-Only'])out.delete(name);
  for(const [name,value] of Object.entries(security))out.set(name,value);
  if(!api&&!html&&upstream.ok)out.set('Cache-Control',url.search?'public, max-age=3600':'public, max-age=300');
  if(api){
    const cookies=typeof upstream.headers.getSetCookie==='function'?upstream.headers.getSetCookie():typeof upstream.headers.getAll==='function'?upstream.headers.getAll('Set-Cookie'):[upstream.headers.get('Set-Cookie')].filter(Boolean);
    for(const cookie of cookies){
      for(const [browser,server] of Object.entries(privateCookies)){
        if(!cookie.startsWith(server+'='))continue;
        const value=cookie.slice(server.length+1).split(';')[0];
        const maxAge=cookie.match(/(?:^|;\s*)Max-Age=(\d+)/i)?.[1];
        if((value===''||/^[a-f0-9]{64}$/.test(value))&&maxAge!==undefined)out.append('Set-Cookie',browser+'='+value+'; Path=/community/; Max-Age='+maxAge+'; Secure; HttpOnly; SameSite=Lax');
      }
    }
  }
  const redirect=upstream.headers.get('Location');
  if(redirect){
    const next=new URL(redirect,target);
    if(next.origin!==UPSTREAM)return failure(502,'Redirección no autorizada.');
    out.set('Location',PREFIX+next.pathname+next.search+next.hash);
  }
  if(method==='HEAD'||upstream.status===204||upstream.status===304||upstream.status>=300&&upstream.status<400)return new Response(null,{status:upstream.status,headers:out});
  const type=upstream.headers.get('Content-Type')||'';
  if(html&&type.includes('text/html')){
    out.set('Content-Security-Policy',"default-src 'self'; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; img-src 'self' blob:; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    out.delete('Content-Encoding');out.delete('ETag');
    const rw=new HTMLRewriter();
    for(const attr of ['href','src','action','poster'])rw.on('['+attr+']',{element(el){const v=el.getAttribute(attr);if(v&&mapped(v)!==v)el.setAttribute(attr,mapped(v));}});
    return rw.transform(new Response(upstream.body,{status:upstream.status,headers:out}));
  }
  if(script&&upstream.ok){
    if(!/javascript|ecmascript/.test(type))return failure(502,'Recurso del foro no válido.');
    const body=rewriteScript(path,await upstream.text());out.delete('Content-Encoding');out.delete('ETag');
    out.set('Content-Type','text/javascript; charset=utf-8');
    return new Response(body,{status:upstream.status,headers:out});
  }
  // Do not turn upstream HTML fallback responses into active content at the Lab origin.
  if(!html&&type.includes('text/html'))return failure(502,'Recurso del foro no disponible.');
  return new Response(upstream.body,{status:upstream.status,headers:out});
}
