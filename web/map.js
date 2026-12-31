import {risk,severity,TYPES} from './model.js';
const colors={critical:'#ff717d',high:'#f6b66a',medium:'#75a8fb',low:'#62dd9d'};
function world(lat,lon,z){let s=256*2**z;return {x:(lon+180)/360*s,y:(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*s}}
function unworld(x,y,z){let s=256*2**z;return {lon:x/s*360-180,lat:Math.atan(Math.sinh(Math.PI*(1-2*y/s)))*180/Math.PI}}
export function makeMap(canvas,opts){
let ctx=canvas.getContext('2d'),center={lat:36.897,lon:-76.266},z=11.7,w=0,h=0,pins=[],drag=null,tiles=new Map(),raf=0,dead=false;
const schedule=()=>{if(!raf&&!dead)raf=requestAnimationFrame(()=>{raf=0;draw()})};
function size(){let rect=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);w=rect.width;h=rect.height;canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);schedule()}
function project(lat,lon){let p=world(lat,lon,z),c=world(center.lat,center.lon,z);return {x:p.x-c.x+w/2,y:p.y-c.y+h/2}}
function path(coords,fill,stroke,width=1){ctx.beginPath();coords.forEach(([lat,lon],i)=>{let p=project(lat,lon);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function fallback(){
ctx.fillStyle='#142c3a';ctx.fillRect(0,0,w,h);
// Simplified Norfolk peninsula, not surveyed geography.
path([[36.817,-76.31],[36.84,-76.318],[36.86,-76.325],[36.887,-76.329],[36.908,-76.32],[36.927,-76.31],[36.942,-76.29],[36.96,-76.26],[36.957,-76.23],[36.946,-76.186],[36.92,-76.18],[36.892,-76.194],[36.864,-76.207],[36.835,-76.216],[36.82,-76.237]],'#202b34','#344956',1.5);
path([[36.78,-76.36],[36.834,-76.36],[36.85,-76.34],[36.839,-76.323],[36.82,-76.31],[36.81,-76.28],[36.818,-76.24],[36.798,-76.216],[36.76,-76.23]],'#202b34','#344956',1.5);
path([[36.843,-76.31],[36.86,-76.30],[36.878,-76.30],[36.898,-76.316],[36.92,-76.307]],null,'#40535e',2);
for(let lat=36.828;lat<36.95;lat+=.006){path([[lat,-76.306],[lat+.006,-76.28],[lat-.002,-76.25],[lat+.003,-76.215]],null,'#34414b',.65)}
for(let lon=-76.304;lon< -76.211;lon+=.008){path([[36.835,lon],[36.88,lon+.008],[36.92,lon-.003],[36.942,lon+.001]],null,'#34414b',.65)}
path([[36.835,-76.288],[36.858,-76.28],[36.882,-76.27],[36.913,-76.254],[36.944,-76.251]],null,'#65717a',2.4);
path([[36.85,-76.31],[36.865,-76.28],[36.865,-76.25],[36.88,-76.22],[36.902,-76.20]],null,'#65717a',2.4);
ctx.font='11px system-ui';ctx.textAlign='center';ctx.fillStyle='#9eb0bd';for(const [name,lat,lon] of [['OCEAN VIEW',36.957,-76.255],['NORFOLK',36.889,-76.265],['LARCHMONT',36.906,-76.311],['GHENT',36.867,-76.313],['DOWNTOWN',36.828,-76.279],['INGLESIDE',36.84,-76.23],['ELIZABETH RIVER',36.87,-76.345],['CHESAPEAKE BAY',36.976,-76.25]]){let p=project(lat,lon);ctx.fillText(name,p.x,p.y)}
}
function draw(){if(!w||!h)return;fallback();let c=world(center.lat,center.lon,z),left=c.x-w/2,top=c.y-h/2,loaded=0,expected=0, tz=Math.floor(z), scale=2**(z-tz), tileSize=256*scale;
for(let x=Math.floor(left/tileSize);x<=Math.floor((left+w)/tileSize);x++)for(let y=Math.floor(top/tileSize);y<=Math.floor((top+h)/tileSize);y++){if(y<0||y>=2**tz)continue;expected++;let wrap=((x%2**tz)+2**tz)%2**tz,key=tz+'/'+wrap+'/'+y;let t=tiles.get(key);if(!t){t={img:new Image,loaded:false};tiles.set(key,t);t.img.onload=()=>{t.loaded=true;schedule()};t.img.onerror=()=>{};t.img.src='https://tile.openstreetmap.org/'+key+'.png'}if(t.loaded){ctx.save();ctx.filter='invert(1) hue-rotate(180deg) saturate(0.45) brightness(0.75)';ctx.drawImage(t.img,Math.floor(x*tileSize-left),Math.floor(y*tileSize-top),Math.ceil(tileSize)+1,Math.ceil(tileSize)+1);ctx.restore();loaded++}}
opts.onTiles?.(loaded===expected&&expected>0);pins=[];let data=opts.getData();
if(data.showResources){for(const r of data.resources){if(r.status==='Offline')continue;let p=project(r.lat,r.lon);ctx.fillStyle=r.status==='Assigned'?'#75a8fb':'#53d7c7';ctx.strokeStyle='#14212f';ctx.lineWidth=2;ctx.fillRect(p.x-5,p.y-5,10,10);ctx.strokeRect(p.x-5,p.y-5,10,10)}}
for(const i of data.incidents){if(i.status==='Resolved'||(data.filter!=='all'&&severity(risk(i))!==data.filter))continue;let p=project(i.lat,i.lon),col=colors[severity(risk(i))],sel=i.id===data.selected;ctx.beginPath();ctx.arc(p.x,p.y,sel?30:22,0,2*Math.PI);ctx.fillStyle=col+'22';ctx.fill();ctx.strokeStyle=col+'77';ctx.lineWidth=1;ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,sel?14:11,0,2*Math.PI);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle=sel?'#fff':'#17232e';ctx.lineWidth=sel?2.5:1.5;ctx.stroke();ctx.fillStyle='#14212f';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(TYPES[i.type].icon,p.x,p.y);pins.push({i,p});if(sel){ctx.font='600 12px system-ui';let label=i.area+' · '+risk(i),tw=ctx.measureText(label).width+16;ctx.fillStyle='#101b28';ctx.fillRect(p.x-tw/2,p.y-48,tw,23);ctx.strokeStyle=col;ctx.strokeRect(p.x-tw/2,p.y-48,tw,23);ctx.fillStyle='#fff';ctx.fillText(label,p.x,p.y-36)}}
}
function zoom(delta){z=Math.max(10,Math.min(15,z+delta));schedule()}
function point(e){let r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
canvas.addEventListener('pointerdown',e=>{let p=point(e);drag={...p,c:world(center.lat,center.lon,z),moved:false};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!drag)return;let p=point(e),dx=p.x-drag.x,dy=p.y-drag.y;if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;if(drag.moved){center=unworld(drag.c.x-dx,drag.c.y-dy,z);schedule()}});
canvas.addEventListener('pointerup',e=>{if(!drag)return;let p=point(e);if(!drag.moved){let found=[...pins].reverse().find(x=>Math.hypot(p.x-x.p.x,p.y-x.p.y)<21);if(found)opts.onSelect(found.i.id)}drag=null});
canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1:-1)},{passive:false});
const ro=new ResizeObserver(size);ro.observe(canvas);size();
return {refresh:schedule,zoom,reset(){center={lat:36.897,lon:-76.266};z=11.7;schedule()},destroy(){dead=true;ro.disconnect();if(raf)cancelAnimationFrame(raf)}}
}
