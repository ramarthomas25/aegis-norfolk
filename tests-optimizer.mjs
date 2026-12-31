import assert from 'node:assert/strict';
import {shortestPath,projectRisk,solveAllocation,planScenario,DEFAULT_CONFIG,LINKS,benchmarkState,validateConfig} from './web/optimizer.js';
import {createState} from './web/model.js';
assert.deepEqual(shortestPath('Ghent','Park Place'),{minutes:5,path:['Ghent','Park Place']});
assert.equal(shortestPath('Ghent','Park Place',['pp-gh']).minutes,14);
assert.equal(shortestPath('Ocean View','Ghent',['ov-lk','ov-eb']),null);
assert.equal(shortestPath('Ghent','Ghent').minutes,0);
const s=createState(),before=JSON.stringify(s),i=s.incidents[0];
assert.deepEqual(projectRisk(i,0,100),{base:89,mean:89,p10:89,p90:89,criticalShare:100});
assert.deepEqual(projectRisk(i,6,50),projectRisk(i,6,50));
assert.ok(projectRisk(i,6,100).mean>=projectRisk(i,3,100).mean);
assert.ok(projectRisk(i,6,100).p90<=100);
let p=planScenario(s,{...DEFAULT_CONFIG,dataset:'benchmark'});assert.equal(p.greedy.minutes,24);assert.equal(p.optimal.minutes,17);assert.equal(p.optimal.count,2);
let ws=planScenario(s,DEFAULT_CONFIG);assert.equal(ws.optimal.count,6);assert.equal(JSON.stringify(s),before);
assert.equal(new Set(ws.optimal.pairs.map(a=>a.resourceId)).size,ws.optimal.count);
let closed=planScenario(s,{...DEFAULT_CONFIG,closed:LINKS.map(e=>e.id)});assert.ok(closed.optimal.count<=ws.optimal.count);
assert.throws(()=>validateConfig({...DEFAULT_CONFIG,closed:['bad']}));
assert.throws(()=>validateConfig({...DEFAULT_CONFIG,hours:7}));
const fixture=benchmarkState();
const unreachable=(a,b)=> a.id==='BR-2'&&b.id==='B-02'?null:{path:[],minutes:a.id==='BR-1'&&b.id==='B-01'?1:5};
const priorities={'B-01':90,'B-02':75};
let test=solveAllocation(fixture.incidents,fixture.resources,unreachable,priorities);assert.equal(test.greedy.count,1);assert.equal(test.optimal.count,2);
const shortage=solveAllocation(fixture.incidents,[fixture.resources[0]],unreachable,priorities);assert.equal(shortage.optimal.coveredRisk,90);assert.equal(shortage.optimal.unserved.length,1);
assert.equal(shortage.optimal.pairs[0].incidentId,'B-01');
// Independent exhaustive enumeration of small matrices, verifying lexicographic optimum.
let count=0;
for(let seed=1;seed<=80;seed++){
 const rows=Array.from({length:3},(_,k)=>({id:'I'+k,title:'Incident '+k,type:'Flood',area:'Ghent',status:'Open'}));
 const units=Array.from({length:3},(_,k)=>({id:'R'+k,name:'Unit '+k,type:'Rescue',area:'Ghent',status:'Available'}));
 const costs=rows.map((i,k)=>units.map((r,j)=>{let x=(seed*13+k*17+j*29+k*j*7)%19;return x<4?null:x}));
 const scores=Object.fromEntries(rows.map((r,k)=>[r.id,30+(seed*9+k*17)%70]));
 let brute=[-1,-1,Infinity];
 const better=(a,b)=>a[0]>b[0]||a[0]===b[0]&&(a[1]>b[1]||a[1]===b[1]&&a[2]<b[2]);
 function enumerate(k,used,obj){if(k===3){if(better(obj,brute))brute=obj;return}enumerate(k+1,used,obj);for(let j=0;j<3;j++)if(!used.has(j)&&costs[k][j]!=null){let next=new Set(used);next.add(j);enumerate(k+1,next,[obj[0]+1,obj[1]+scores[rows[k].id],obj[2]+costs[k][j]])}}
 enumerate(0,new Set(),[0,0,0]);const v=solveAllocation(rows,units,(r,i)=>{let c=costs[Number(i.id[1])][Number(r.id[1])];return c===null?null:{minutes:c,path:[]}},scores).optimal;
 assert.deepEqual([v.count,v.coveredRisk,v.minutes],brute);count++;
}
console.log('Phase 3 tests passed: routes, disconnection, seeded forecasts, benchmark, capacity, input validation and '+count+' exhaustive optimality comparisons.');
