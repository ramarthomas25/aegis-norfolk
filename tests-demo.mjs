// Executes the embedded public demo script against a minimal DOM harness.
// This checks UI wiring and solver results, not browser layout or accessibility.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const html=readFileSync('docs/index.html','utf8'),template=readFileSync('demo/index.template.html','utf8');
const core=['web/model.js','web/optimizer.js'].map(p=>readFileSync(p,'utf8').replace(/^import [^\n]*\n/gm,'').replace(/^export /gm,'')).join('\n');
assert.equal(html,template.replace('/*__AEGIS_CORE__*/',()=>core),'Demo must match current source. Run npm run build:demo.');
assert.doesNotMatch(html,/<script[^>]+src=|\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b/);
let els=new Map(),checks=[],handlers={};
function el(id){
 if(!els.has(id))els.set(id,{value:({dataset:'benchmark',hours:'3',stress:'35'})[id]??'',textContent:'',innerHTML:'',style:{},addEventListener(type,fn){handlers[id+':'+type]=fn},scrollIntoView(){}});
 return els.get(id)
}
const context=vm.createContext({document:{getElementById:el,querySelectorAll(s){return s.endsWith(':checked')?checks.filter(x=>x.checked):checks}},structuredClone,console});
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(script,context);
checks=[...el('closures').innerHTML.matchAll(/value="([^"]+)"/g)].map(m=>({value:m[1],checked:false}));
assert.equal(el('coverage').textContent,'2/2');assert.equal(el('greedyTime').textContent,'24 min');assert.equal(el('exactTime').textContent,'17 min');assert.match(el('comparison').textContent,/29\.2%/);
assert.match(el('assignments').innerHTML,/Benchmark rescue 2/);assert.match(el('graph').innerHTML,/Ocean View/);
el('dataset').value='workspace';handlers['dataset:change']();assert.equal(el('coverage').textContent,'6/6');
el('hours').value='6';el('stress').value='100';handlers['calculate:click']();assert.equal(el('hoursValue').textContent,'6 h');assert.equal(el('stressValue').textContent,'100%');assert.match(el('risks').innerHTML,/Coastal flooding/);
handlers['reset:click']();assert.equal(el('exactTime').textContent,'17 min');checks.forEach(x=>x.checked=true);handlers['calculate:click']();assert.equal(el('coverage').textContent,'0/2');assert.match(el('unserved').innerHTML,/No open route/);assert.match(el('graph').innerHTML,/stroke-dasharray/);
handlers['resetHero:click']();assert.equal(el('exactTime').textContent,'17 min');assert.ok(checks.every(x=>!x.checked));
console.log('Phase 6 offline demo tests passed: exact fixture, workspace switch, scenario recalculation, blocked network, reset, and source consistency.');
