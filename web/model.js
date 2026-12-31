export const TYPES={Flood:{icon:'≈',need:'Rescue'},'Power outage':{icon:'ϟ',need:'Utility'},'Road closure':{icon:'▰',need:'Public works'},'Medical surge':{icon:'✚',need:'EMS'}};
export const initialIncidents=[
{id:'INC-1042',type:'Flood',title:'Coastal flooding',area:'Ocean View',lat:36.9511,lon:-76.2525,impact:91,urgency:94,vulnerability:78,status:'Open',time:'08:42',description:'Simulated coastal inundation affecting residential streets and low-lying approaches.'},
{id:'INC-1041',type:'Medical surge',title:'Emergency department surge',area:'Ghent',lat:36.8611,lon:-76.302,impact:86,urgency:95,vulnerability:79,status:'Open',time:'08:28',description:'Simulated demand exceeds planned emergency transport capacity.'},
{id:'INC-1040',type:'Road closure',title:'Flooded road segment',area:'Downtown',lat:36.8469,lon:-76.2854,impact:79,urgency:77,vulnerability:66,status:'Open',time:'08:15',description:'Simulated water accumulation interrupts a primary road corridor.'},
{id:'INC-1039',type:'Power outage',title:'Localized power interruption',area:'Park Place',lat:36.8768,lon:-76.282,impact:69,urgency:72,vulnerability:80,status:'Open',time:'07:56',description:'Simulated utility outage affects a residential service area.'},
{id:'INC-1038',type:'Flood',title:'Stormwater accumulation',area:'Larchmont',lat:36.896,lon:-76.3082,impact:66,urgency:63,vulnerability:61,status:'Open',time:'07:38',description:'Simulated drainage overload in a low-elevation neighborhood.'},
{id:'INC-1037',type:'Road closure',title:'Debris obstruction',area:'Ingleside',lat:36.851,lon:-76.229,impact:43,urgency:46,vulnerability:42,status:'Open',time:'07:12',description:'Simulated debris obstructs one road segment; alternatives remain available.'}
];
export const initialResources=[
{id:'R-01',name:'Rescue Team Alpha',type:'Rescue',area:'Ocean View',lat:36.938,lon:-76.254,status:'Available',incidentId:null},
{id:'R-02',name:'Rescue Team Bravo',type:'Rescue',area:'Larchmont',lat:36.892,lon:-76.303,status:'Available',incidentId:null},
{id:'R-03',name:'EMS Unit 12',type:'EMS',area:'Ghent',lat:36.865,lon:-76.299,status:'Available',incidentId:null},
{id:'R-04',name:'EMS Unit 18',type:'EMS',area:'Downtown',lat:36.843,lon:-76.282,status:'Available',incidentId:null},
{id:'R-05',name:'Utility Crew 03',type:'Utility',area:'Park Place',lat:36.881,lon:-76.279,status:'Available',incidentId:null},
{id:'R-06',name:'Public Works Crew 07',type:'Public works',area:'Downtown',lat:36.851,lon:-76.292,status:'Available',incidentId:null},
{id:'R-07',name:'Public Works Crew 11',type:'Public works',area:'Ingleside',lat:36.859,lon:-76.231,status:'Available',incidentId:null},
{id:'R-08',name:'Utility Crew 09',type:'Utility',area:'Lakewood',lat:36.89,lon:-76.245,status:'Offline',incidentId:null},
{id:'R-09',name:'Rescue Team Charlie',type:'Rescue',area:'East Beach',lat:36.928,lon:-76.197,status:'Offline',incidentId:null}
];
export function risk(i){return Math.round(.45*i.impact+.35*i.urgency+.20*i.vulnerability)}
export function severity(n){return n>=85?'critical':n>=70?'high':n>=50?'medium':'low'}
export function distance(a,b){let rad=Math.PI/180, dlat=(b.lat-a.lat)*rad,dlon=(b.lon-a.lon)*rad;let h=Math.sin(dlat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dlon/2)**2;return 6371*2*Math.asin(Math.min(1,Math.sqrt(h)))}
export function recommend(i,resources){if(!i||i.status!=='Open')return null;let need=TYPES[i.type].need;return resources.filter(r=>r.status==='Available'&&r.type===need).map(r=>({resource:r,km:distance(i,r)})).sort((a,b)=>a.km-b.km||a.resource.id.localeCompare(b.resource.id))[0]??null}
export function ranked(incidents){return [...incidents].sort((a,b)=>risk(b)-risk(a)||a.id.localeCompare(b.id))}
export function active(incidents){return incidents.filter(i=>i.status!=='Resolved')}
export function nextRecommendation(incidents,resources){for(const i of ranked(active(incidents))){const rec=recommend(i,resources);if(rec)return {incident:i,...rec}}return null}
export function forecast(incidents,boost){return incidents.map(i=>({...i,impact:Math.min(100,i.impact+(i.type==='Flood'||i.type==='Road closure'?boost:Math.round(boost*.3))),urgency:Math.min(100,i.urgency+Math.round(boost*.5))}))}
export function assign(state,incidentId,resourceId){let i=state.incidents.find(x=>x.id===incidentId),r=state.resources.find(x=>x.id===resourceId);if(!i||!r||i.status!=='Open'||r.status!=='Available'||r.type!==TYPES[i.type].need)throw Error('Assignment violates availability, type, or incident status.');i.status='Responding';r.status='Assigned';r.incidentId=i.id;return {incident:i,resource:r}}
export function resolve(state,id){let i=state.incidents.find(x=>x.id===id);if(!i||i.status==='Resolved')throw Error('Incident already resolved or missing.');i.status='Resolved';for(const r of state.resources)if(r.incidentId===id){r.status='Available';r.incidentId=null}return i}
export function createState(){return {version:1,incidents:structuredClone(initialIncidents),resources:structuredClone(initialResources),log:[{action:'Simulation initialized',detail:'6 synthetic incidents and 9 fictional response units loaded.',time:new Date().toISOString()}]}}
