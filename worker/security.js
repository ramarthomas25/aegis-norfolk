// Hosted identity is supplied by Sites dispatch, not by frontend code.
// Owner-private is valid ONLY while the site's audience is confirmed owner-only.
const ROLE_ACTIONS={viewer:[],operator:['assign','resolve','toggleUnit','create'],admin:['assign','resolve','toggleUnit','create','reset']};
export function accessPolicy(request,env={}){
 const id=request.headers.get('oai-authenticated-user-id')?.trim();
 const list=value=>String(value||'').split(',').map(x=>x.trim()).filter(Boolean);
 const admins=list(env.AEGIS_ADMIN_IDS),operators=list(env.AEGIS_OPERATOR_IDS),restricted=env.AEGIS_ACCESS_MODE==='restricted'||admins.length>0||operators.length>0;
 let role='viewer';
 if(id){if(restricted){if(admins.includes(id))role='admin';else if(operators.includes(id))role='operator'}else role='admin'}
 return {role,authenticated:!!id,policy:restricted?'restricted allowlists':'owner-private',actions:ROLE_ACTIONS[role],diagnostics:role==='admin',externalModel:role==='admin'};
}
const telemetry={total:0,errors:0,denied:0,samples:[],routes:{}};
const knownRoutes=new Set(['/api/health','/api/state','/api/access','/api/actions','/api/plan','/api/assistant','/api/assistant/config','/api/context','/api/diagnostics']);
export function observe(path,status,elapsed){
 const route=knownRoutes.has(path)?path:'/api/other';
 telemetry.total++;if(status>=500)telemetry.errors++;if(status===401||status===403)telemetry.denied++;
 telemetry.routes[route]=(telemetry.routes[route]||0)+1;
 telemetry.samples.push({ms:Math.max(0,elapsed),status});if(telemetry.samples.length>200)telemetry.samples.shift();
}
export function diagnostics(){
 const times=telemetry.samples.map(x=>x.ms).sort((a,b)=>a-b), quantile=p=>times.length?Math.round(times[Math.ceil(times.length*p)-1]*100)/100:null;
 return {scope:'current Worker isolate; resets on restart or cold start',requests:telemetry.total,serverErrors:telemetry.errors,denied:telemetry.denied,sampleCount:times.length,p50Ms:quantile(.5),p95Ms:quantile(.95),routes:{...telemetry.routes}};
}
const SECURITY_HEADERS={'x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','permissions-policy':'camera=(), microphone=(), geolocation=()','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"};
export function secureResponse(response,requestId,elapsed){
 const headers=new Headers(response.headers);for(const [k,v] of Object.entries(SECURITY_HEADERS))headers.set(k,v);
 if(requestId){headers.set('x-request-id',requestId);headers.set('server-timing','app;dur='+Math.max(0,elapsed).toFixed(2));}
 return new Response(response.body,{status:response.status,headers});
}
export async function measuredApi(request,env){
 const started=performance.now(),path=new URL(request.url).pathname,requestId=crypto.randomUUID();
 let response=await handleApi(request,env),elapsed=performance.now()-started;
 observe(path,response.status,elapsed);
 // No body, username, query string, credential, or incident details in logs.
 console.info(JSON.stringify({event:'aegis.api',requestId,method:request.method,route:knownRoutes.has(path)?path:'/api/other',status:response.status,durationMs:Math.round(elapsed*100)/100}));
 return secureResponse(response,requestId,elapsed);
}
