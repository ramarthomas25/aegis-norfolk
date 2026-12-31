import {TYPES,risk} from './model.js';
// All nodes, connection times and closures are fictional planning assumptions.
export const NODES=['Ocean View','East Beach','Lakewood','Park Place','Larchmont','Ghent','Downtown','Ingleside'];
export const LINKS=[
{id:'ov-lk',a:'Ocean View',b:'Lakewood',minutes:9},{id:'ov-eb',a:'Ocean View',b:'East Beach',minutes:10},
{id:'eb-lk',a:'East Beach',b:'Lakewood',minutes:12},{id:'lk-pp',a:'Lakewood',b:'Park Place',minutes:7},
{id:'lk-in',a:'Lakewood',b:'Ingleside',minutes:11},{id:'pp-la',a:'Park Place',b:'Larchmont',minutes:8},
{id:'pp-gh',a:'Park Place',b:'Ghent',minutes:5},{id:'la-gh',a:'Larchmont',b:'Ghent',minutes:6},
{id:'gh-dt',a:'Ghent',b:'Downtown',minutes:7},{id:'dt-in',a:'Downtown',b:'Ingleside',minutes:12},
{id:'pp-in',a:'Park Place',b:'Ingleside',minutes:13}
];
export const DEFAULT_CONFIG={dataset:'workspace',hours:3,stress:35,closed:[]};
export function validateConfig(c){
 if(!c||!['workspace','benchmark'].includes(c.dataset)||!Number.isInteger(c.hours)||c.hours<0||c.hours>6||!Number.isInteger(c.stress)||c.stress<0||c.stress>100||!Array.isArray(c.closed)||c.closed.length>LINKS.length||c.closed.some(k=>!LINKS.some(e=>e.id===k)))throw Error('Invalid planning configuration.');
 return {...c,closed:[...new Set(c.closed)].sort()};
}
// Dijkstra: nonnegative link travel times; disconnected nodes return null.
export function shortestPath(start,end,closed=[]){
 if(!NODES.includes(start)||!NODES.includes(end))return null;
 const dist=Object.fromEntries(NODES.map(n=>[n,Infinity])),prev={},remaining=new Set(NODES);dist[start]=0;
 while(remaining.size){let u=[...remaining].sort((a,b)=>dist[a]-dist[b]||a.localeCompare(b))[0];if(!Number.isFinite(dist[u]))break;remaining.delete(u);if(u===end)break;
  for(const e of LINKS){if(closed.includes(e.id))continue;let v=e.a===u?e.b:e.b===u?e.a:null;if(!v||!remaining.has(v))continue;let alt=dist[u]+e.minutes;if(alt<dist[v]){dist[v]=alt;prev[v]=u}}
 }
 if(!Number.isFinite(dist[end]))return null;
 let path=[end];while(path[0]!==start)path.unshift(prev[path[0]]);return {minutes:dist[end],path};
}
const quantile=(arr,p)=>arr[Math.floor((arr.length-1)*p)];
const clamp=x=>Math.max(0,Math.min(100,x));
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function rng(seed){let n=seed||1;return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296}}
export function projectRisk(i,hours,stress,samples=256){
 const random=rng(hash(i.id+'-AEGIS-v3')),scores=[],base=risk(i);
 for(let k=0;k<samples;k++){
  // Synthetic uncertainty: uniformly sampled growth factor, type exposure, capped component scores.
  const factor=.5+random(),exposure=i.type==='Flood'||i.type==='Road closure'?1:.35;
  const growth=(hours/6)*(stress/100)*40*factor*exposure;
  scores.push(risk({...i,impact:clamp(i.impact+growth),urgency:clamp(i.urgency+growth*.55),vulnerability:clamp(i.vulnerability+growth*.12)}));
 }
 scores.sort((a,b)=>a-b);return {base,mean:Math.round(scores.reduce((a,b)=>a+b,0)/samples),p10:quantile(scores,.1),p90:quantile(scores,.9),criticalShare:Math.round(100*scores.filter(x=>x>=85).length/samples)};
}
function better(a,b){return !b||a.count>b.count||(a.count===b.count&&(a.coveredRisk>b.coveredRisk||(a.coveredRisk===b.coveredRisk&&a.minutes<b.minutes)))}
const empty=()=>({count:0,coveredRisk:0,minutes:0,pairs:[]});
function extend(plan,i,r,route,priority){return {count:plan.count+1,coveredRisk:plan.coveredRisk+priority,minutes:plan.minutes+route.minutes,pairs:[...plan.pairs,{incidentId:i.id,incident:i.title,area:i.area,resourceId:r.id,resource:r.name,resourceArea:r.area,minutes:route.minutes,path:route.path,risk:priority}]}}
export function solveAllocation(incidents,resources,routeFn,priorities){
 const eligible=resources.filter(r=>r.status==='Available').sort((a,b)=>a.id.localeCompare(b.id));
 if(eligible.length>12)throw Error('Exact solver supports at most 12 available resources.');
 const ordered=incidents.filter(i=>i.status==='Open').sort((a,b)=>priorities[b.id]-priorities[a.id]||a.id.localeCompare(b.id));
 const routes=ordered.map(i=>eligible.map(r=>TYPES[i.type]?.need===r.type?routeFn(r,i):null));
 // Greedy: high projected risk first, nearest eligible route next.
 let greedy=empty(),used=new Set();
 ordered.forEach((i,k)=>{const choices=eligible.map((r,j)=>({r,j,route:routes[k][j]})).filter(x=>x.route&&!used.has(x.j)).sort((a,b)=>a.route.minutes-b.route.minutes||a.r.id.localeCompare(b.r.id));const x=choices[0];if(x){used.add(x.j);greedy=extend(greedy,i,x.r,x.route,priorities[i.id])}});
 // A mask tracks which resources are reserved. For each incident, either skip it
 // or use one compatible, reachable, unreserved unit. Retain the best objective per mask.
 let dp=new Map([[0,empty()]]);
 ordered.forEach((i,k)=>{const next=new Map(dp);for(const [mask,plan] of dp)for(let j=0;j<eligible.length;j++){const route=routes[k][j];if((mask&(1<<j))||!route)continue;const nm=mask|(1<<j),candidate=extend(plan,i,eligible[j],route,priorities[i.id]);if(better(candidate,next.get(nm)))next.set(nm,candidate)}dp=next});
 let optimal=empty();for(const p of dp.values())if(better(p,optimal))optimal=p;
 const finish=p=>({...p,unserved:ordered.filter(i=>!p.pairs.some(x=>x.incidentId===i.id)).map(i=>({id:i.id,title:i.title,area:i.area,risk:priorities[i.id],reason:eligible.some(r=>TYPES[i.type]?.need===r.type)?eligible.some((r,j)=>routes[ordered.indexOf(i)][j])?'Competing demand':'No open route':'No matching available unit'}))});
 return {greedy:finish(greedy),optimal:finish(optimal),openCount:ordered.length,availableCount:eligible.length};
}
export function benchmarkState(){
 // Controlled two-by-two counterexample: Ghent unit is closest to priority A,
 // but it is much more valuable for the second incident in Larchmont.
 const incident=(id,title,area,score)=>({id,title,area,type:'Flood',status:'Open',impact:score,urgency:score,vulnerability:score});
 return {incidents:[incident('B-01','Benchmark flood A','Park Place',90),incident('B-02','Benchmark flood B','Larchmont',75)],resources:[{id:'BR-1',name:'Benchmark rescue 1',area:'Ghent',type:'Rescue',status:'Available'},{id:'BR-2',name:'Benchmark rescue 2',area:'Lakewood',type:'Rescue',status:'Available'}]};
}
export function planScenario(state,config){
 const c=validateConfig(config),data=c.dataset==='benchmark'?benchmarkState():state;
 const incidents=data.incidents.filter(i=>i.status==='Open'),resources=data.resources;
 const forecasts=incidents.map(i=>({id:i.id,title:i.title,area:i.area,...projectRisk(i,c.hours,c.stress)})).sort((a,b)=>b.mean-a.mean);
 const priorities=Object.fromEntries(forecasts.map(f=>[f.id,f.mean]));
 const routeCache=new Map(),route=(r,i)=>{let key=r.area+'|'+i.area;if(!routeCache.has(key))routeCache.set(key,shortestPath(r.area,i.area,c.closed));const p=routeCache.get(key);return p?{...p,minutes:p.minutes+2}:null}; // fixed fictional mobilization time
 const result=solveAllocation(incidents,resources,route,priorities);
 return {...result,forecasts,config:c,simulation:true,revision:state.revision??null,model:'Exact bitmask dynamic programming',routeModel:'Synthetic neighborhood graph + 2 min mobilization',trials:256};
}
