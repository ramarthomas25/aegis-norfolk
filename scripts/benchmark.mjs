import {performance} from 'node:perf_hooks';
import {createState} from '../web/model.js';
import {planScenario,DEFAULT_CONFIG} from '../web/optimizer.js';
const seed=createState();
const expanded={...seed,incidents:Array.from({length:60},(_,i)=>({...seed.incidents[i%seed.incidents.length],id:'LOAD-'+i})),resources:Array.from({length:10},(_,i)=>({...seed.resources.filter(r=>r.status==='Available')[i%7],id:'LOAD-R-'+i}))};
function bench(name,state,config,runs){
 for(let i=0;i<3;i++)planScenario(state,config);
 let times=[],last;for(let i=0;i<runs;i++){let t=performance.now();last=planScenario(state,config);times.push(performance.now()-t)}
 times.sort((a,b)=>a-b);const p=n=>Number(times[Math.ceil(times.length*n)-1].toFixed(2));
 return {name,runs,incidents:last.openCount,available:last.availableCount,p50Ms:p(.5),p95Ms:p(.95),greedyMinutes:last.greedy.minutes,exactMinutes:last.optimal.minutes,covered:last.optimal.count};
}
const output={runtime:process.version,measurement:'Local Node.js planning function only, excludes HTTP, SQL, network, browser and hosting. Results vary by machine.',results:[bench('controlled benchmark',seed,{...DEFAULT_CONFIG,dataset:'benchmark'},100),bench('seed workspace',seed,DEFAULT_CONFIG,100),bench('expanded synthetic workload',expanded,DEFAULT_CONFIG,10)]};
console.log(JSON.stringify(output,null,2));
