// Domain functions are included in the build from web/model.js.
const SOURCE_URLS={alerts:'https://api.weather.gov/alerts/active?point=36.8508,-76.2859',observation:'https://api.weather.gov/stations/KORF/observations/latest'};
const HEADERS={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:HEADERS});
const stmt=(db,sql,...params)=>db.prepare(sql).bind(...params);
const insertIncident=(db,i,onlyIfUnseeded=false)=>stmt(db,'INSERT INTO incidents (id,type,title,area,lat,lon,impact,urgency,vulnerability,status,time,description) SELECT ?,?,?,?,?,?,?,?,?,?,?,?'+(onlyIfUnseeded?' WHERE NOT EXISTS (SELECT 1 FROM workspace_meta WHERE id=1)':''),i.id,i.type,i.title,i.area,i.lat,i.lon,i.impact,i.urgency,i.vulnerability,i.status,i.time,i.description);
const insertResource=(db,r,onlyIfUnseeded=false)=>stmt(db,'INSERT INTO resources (id,name,type,area,lat,lon,status,incident_id) SELECT ?,?,?,?,?,?,?,?'+(onlyIfUnseeded?' WHERE NOT EXISTS (SELECT 1 FROM workspace_meta WHERE id=1)':''),r.id,r.name,r.type,r.area,r.lat,r.lon,r.status,r.incidentId);
const audit=(db,action,detail,time,revision)=>stmt(db,'INSERT INTO audit_events(action,detail,time,revision) VALUES (?,?,?,?)',action,detail,time,revision);
async function ensureSeed(db){
 if(await db.prepare('SELECT revision FROM workspace_meta WHERE id=1').first())return;
 const seed=createState(),time=new Date().toISOString();
 await db.batch([...seed.incidents.map(i=>insertIncident(db,i,true)),...seed.resources.map(r=>insertResource(db,r,true)),stmt(db,'INSERT INTO audit_events(action,detail,time,revision) SELECT ?,?,?,0 WHERE NOT EXISTS(SELECT 1 FROM workspace_meta WHERE id=1)','Phase 2 initialized','6 synthetic incidents and 9 fictional resources seeded into SQL.',time),db.prepare('INSERT OR IGNORE INTO workspace_meta(id,revision) VALUES(1,0)')]);
}
async function getState(db){
 await ensureSeed(db);
 const out=await db.batch([db.prepare('SELECT revision FROM workspace_meta WHERE id=1'),db.prepare('SELECT * FROM incidents ORDER BY id'),db.prepare('SELECT id,name,type,area,lat,lon,status,incident_id AS incidentId FROM resources ORDER BY id'),db.prepare('SELECT action,detail,time,revision FROM audit_events ORDER BY id DESC LIMIT 300')]);
 return {version:2,revision:out[0].results[0].revision,incidents:out[1].results,resources:out[2].results,log:out[3].results,simulation:true};
}
class ApiError extends Error{constructor(message,status=400){super(message);this.status=status}}
const intScore=x=>Number.isInteger(x)&&x>=0&&x<=100;
function validatedIncident(state,p){
 const title=typeof p.title==='string'?p.title.trim():'';
 const area=initialIncidents.find(i=>i.area===p.area);
 if(!title||title.length>70||!Object.hasOwn(TYPES,p.type)||!area||![p.impact,p.urgency,p.vulnerability].every(intScore))throw new ApiError('Provide a valid title, type, neighborhood and integer scores in [0,100].');
 const id='INC-'+(Math.max(1042,...state.incidents.map(i=>Number(i.id.split('-')[1])))+1);
 return {id,title,type:p.type,area:p.area,lat:area.lat,lon:area.lon,impact:p.impact,urgency:p.urgency,vulnerability:p.vulnerability,status:'Open',time:new Date().toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'America/New_York'}),description:'User-created synthetic incident.'};
}
async function mutate(db,p){
 if(!p||typeof p!=='object'||!Number.isInteger(p.revision))throw new ApiError('A valid revision is required.');
 let state=await getState(db);if(p.revision!==state.revision)throw new ApiError('Workspace changed. Refresh and try again.',409);
 const stamp=new Date().toISOString(),revision=state.revision+1;
 // CHECK rejects -1 if another transaction wins between read and write.
 const statements=[stmt(db,'UPDATE workspace_meta SET revision=CASE WHEN revision=? THEN revision+1 ELSE -1 END WHERE id=1',p.revision)];
 let action,detail;
 try{switch(p.action){
 case 'assign':{
  const candidate=state.incidents.find(i=>i.id===p.incidentId);
  const rec=recommend(candidate,state.resources);
  if(!rec||rec.resource.id!==p.resourceId)throw new ApiError('Recommendation changed or unit is ineligible.',409);
  const {incident,resource}=assign(state,p.incidentId,p.resourceId);
  statements.push(stmt(db,'UPDATE incidents SET status=? WHERE id=?',incident.status,incident.id),stmt(db,'UPDATE resources SET status=?,incident_id=? WHERE id=?',resource.status,incident.id,resource.id));
  action='Simulated dispatch confirmed';detail=resource.name+' assigned to '+incident.id+' · '+incident.title;break;
 }
 case 'resolve':{
  const i=resolve(state,p.incidentId);
  statements.push(stmt(db,'UPDATE resources SET status=?,incident_id=NULL WHERE incident_id=?','Available',i.id),stmt(db,'UPDATE incidents SET status=? WHERE id=?','Resolved',i.id));
  action='Incident resolved';detail=i.id+' · '+i.title+'; assigned resources released.';break;
 }
 case 'toggleUnit':{
  const r=state.resources.find(x=>x.id===p.resourceId);if(!r||r.status==='Assigned')throw new ApiError('An assigned or unknown resource cannot be toggled.');
  r.status=r.status==='Available'?'Offline':'Available';statements.push(stmt(db,'UPDATE resources SET status=? WHERE id=?',r.status,r.id));
  action='Resource status changed';detail=r.name+' → '+r.status;break;
 }
 case 'create':{
  if(state.incidents.length>=500)throw new ApiError('Simulation supports at most 500 incident records.',409);
  const i=validatedIncident(state,p.incident||{});statements.push(insertIncident(db,i));action='Incident created';detail=i.id+' · '+i.title;break;
 }
 case 'reset':{
  const seed=createState();
  statements.push(db.prepare('DELETE FROM resources'),db.prepare('DELETE FROM incidents'),...seed.incidents.map(i=>insertIncident(db,i)),...seed.resources.map(r=>insertResource(db,r)));
  action='Simulation reset';detail='Seed records restored; earlier audit events retained.';break;
 }
 default:throw new ApiError('Unknown action.');
 }}catch(e){if(e instanceof ApiError)throw e;throw new ApiError(e.message);}
 statements.push(audit(db,action,detail,stamp,revision));
 try{await db.batch(statements)}catch(e){const after=await getState(db);if(after.revision!==p.revision)throw new ApiError('Workspace changed. Refresh and try again.',409);throw e}
 return {state:await getState(db),message:action};
}
function normalizeAlerts(doc){
 if(!Array.isArray(doc?.features))throw Error('Unexpected alert response.');
 return doc.features.filter(f=>f?.properties&&typeof f.properties.event==='string').slice(0,20).map(f=>{const p=f.properties;return {id:String(p.id||f.id||''),event:p.event,severity:p.severity||'Unknown',headline:p.headline||p.event,sent:p.sent||null,expires:p.expires||null,area:p.areaDesc||'',description:typeof p.description==='string'?p.description.slice(0,3500):''}});
}
function normalizeObservation(doc){
 let p=doc?.properties;if(!p||typeof p.timestamp!=='string')throw Error('Unexpected observation response.');
 const val=x=>typeof x?.value==='number'?x.value:null;
 return {station:'KORF',timestamp:p.timestamp,description:p.textDescription||null,temperatureC:val(p.temperature),windSpeedKmh:val(p.windSpeed),humidity:val(p.relativeHumidity)};
}
async function source(db,key,fetcher=fetch){
 const cached=await stmt(db,'SELECT fetched_at,payload FROM public_cache WHERE key=?',key).first();
 const base={source:'National Weather Service',url:SOURCE_URLS[key]};
 if(cached&&Date.now()-Date.parse(cached.fetched_at)<5*60*1000)return {...base,status:'cached',fetchedAt:cached.fetched_at,data:JSON.parse(cached.payload)};
 try{
  const res=await fetcher(SOURCE_URLS[key],{headers:{'User-Agent':'AEGIS-Norfolk educational portfolio','Accept':'application/geo+json'},signal:AbortSignal.timeout(7000)});
  if(!res.ok)throw Error('Upstream HTTP '+res.status);
  const doc=await res.json(),data=key==='alerts'?normalizeAlerts(doc):normalizeObservation(doc),now=new Date().toISOString();
  await stmt(db,'INSERT INTO public_cache(key,fetched_at,payload) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET fetched_at=excluded.fetched_at,payload=excluded.payload',key,now,JSON.stringify(data)).run();
  return {...base,status:'live',fetchedAt:now,data};
 }catch(e){return {...base,status:cached?'stale':'unavailable',fetchedAt:cached?.fetched_at||null,data:cached?JSON.parse(cached.payload):null,error:'Public source could not be refreshed.'}}
}
async function publicContext(db){const [alerts,observation]=await Promise.all([source(db,'alerts'),source(db,'observation')]);return {alerts,observation,notice:'Public context only. Data is not used to score or dispatch synthetic incidents.'}}
async function handleApi(request,env){
 const url=new URL(request.url),path=url.pathname,method=request.method;
 try{
  const access=accessPolicy(request,env);
  if(path==='/api/access'&&method==='GET')return json(access);
  if(!env.DB)throw new ApiError('Database binding unavailable.',503);
  if(path==='/api/health'&&method==='GET'){await env.DB.prepare('SELECT 1 FROM workspace_meta LIMIT 1').all();return json({status:'ok',database:'D1 SQLite',phase:5,simulation:true})}
  if(path==='/api/diagnostics'&&method==='GET'){if(!access.diagnostics)throw new ApiError('Administrator access required.',403);await env.DB.prepare('SELECT 1 FROM workspace_meta LIMIT 1').all();return json({database:'ok',phase:5,metrics:diagnostics()})}
  if(path==='/api/state'&&method==='GET')return json(await getState(env.DB));
  if(path==='/api/actions'&&method==='POST'){
   if(request.headers.get('origin')!==url.origin)throw new ApiError('Cross-origin mutations are not allowed.',403);
   if(!request.headers.get('content-type')?.startsWith('application/json'))throw new ApiError('JSON required.',415);
   const raw=await request.text();if(raw.length>16000)throw new ApiError('Request too large.',413);
   let p;try{p=JSON.parse(raw)}catch{throw new ApiError('Invalid JSON.')}
   if(!access.actions.includes(p?.action))throw new ApiError('Your role does not permit this action.',403);
   return json(await mutate(env.DB,p));
  }
  if(path==='/api/plan'&&method==='POST'){
   if(request.headers.get('origin')!==url.origin)throw new ApiError('Cross-origin planning requests are not allowed.',403);
   if(!request.headers.get('content-type')?.startsWith('application/json'))throw new ApiError('JSON required.',415);
   let text=await request.text();if(text.length>4000)throw new ApiError('Plan request too large.',413);
   let cfg;try{cfg=validateConfig(JSON.parse(text))}catch{throw new ApiError('Invalid planning configuration.')}
   const state=await getState(env.DB);if(state.incidents.length>500)throw new ApiError('Planning supports up to 500 incidents.');
   return json(planScenario(state,cfg));
  }
  if(path==='/api/assistant/config'&&method==='GET')return json({local:true,llmConfigured:!!(access.externalModel&&env.OPENAI_API_KEY&&env.AEGIS_OPENAI_MODEL),readOnly:true});
  if(path==='/api/assistant'&&method==='POST'){
   if(request.headers.get('origin')!==url.origin)throw new ApiError('Cross-origin assistant requests are not allowed.',403);
   if(!request.headers.get('content-type')?.startsWith('application/json'))throw new ApiError('JSON required.',415);
   const raw=await request.text();if(raw.length>5000)throw new ApiError('Assistant request too large.',413);
   let input;try{input=validateAssistantRequest(JSON.parse(raw))}catch{throw new ApiError('Enter a valid question and scenario context.')}
   if(input.mode==='llm'&&!access.externalModel)throw new ApiError('Administrator access required for external model routing.',403);
   const state=await getState(env.DB);
   return json(await answerQuestion(state,input,{env,publicData:()=>publicContext(env.DB)}));
  }
  if(path==='/api/context'&&method==='GET')return json(await publicContext(env.DB));
  return json({error:'Route or method not found.'},404);
 }catch(e){if(e instanceof ApiError)return json({error:e.message},e.status);console.error('AEGIS API unexpected error');return json({error:'Backend temporarily unavailable.'},503)}
}
