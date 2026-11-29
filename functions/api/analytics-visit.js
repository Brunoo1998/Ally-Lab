// Store only the site, Madrid calendar day and aggregate count.
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const hosts=["ally-lab.pages.dev"];
// Reuse the existing, authenticated account link only when present.
async function isLinkedAdmin(request) {
  const key=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-ally_lab_link=([a-f0-9]{64})(?=;|$)/)?.[1];
  if(!key)return false;
  const response=await fetch('https://ally-community.pages.dev/api/lab-link/state',{
    method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Origin':'https://ally-lab.pages.dev','Accept':'application/json','User-Agent':'AllyLab-Account/1.1'},
    body:'{}',redirect:'manual',signal:AbortSignal.timeout(7000)
  });
  if(response.status===401)return false;
  if(!response.ok||!response.headers.get('Content-Type')?.toLowerCase().includes('application/json'))throw Error('Account verification unavailable');
  const profile=await response.json();
  if(typeof profile.username!=='string')throw Error('Invalid account response');
  return profile.role==='admin'||profile.username.toLowerCase()==='fulanitoletal';
}
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export async function onRequest({request,env}) {
  const url=new URL(request.url);
  if (!hosts.includes(url.hostname) || request.method!=='POST' || request.headers.get('Origin')!==url.origin || (request.headers.has('Sec-Fetch-Site') && request.headers.get('Sec-Fetch-Site')!=='same-origin')) return new Response(null,{status:403,headers});
  if (request.cf?.botManagement?.verifiedBot || /bot\b|crawler|spider|headless|curl\b|wget\b/i.test(request.headers.get('User-Agent')||'')) return new Response(null,{status:204,headers});
  if (!env.ALLY_ANALYTICS) return new Response(null,{status:503,headers});
  try {
    if(await isLinkedAdmin(request))return new Response(null,{status:204,headers});
    await env.ALLY_ANALYTICS.prepare("INSERT INTO daily_visits(site,day,visits) VALUES(?,?,1) ON CONFLICT(site,day) DO UPDATE SET visits=visits+1").bind('lab',day()).run();
    return new Response(null,{status:204,headers});
  } catch { return new Response(null,{status:503,headers}); }
}
