'use strict';
const $=id=>document.getElementById(id),cv=$('board'),ctx=cv.getContext('2d');
const N=5,M=10,idx=(x,y,z)=>x+5*y+25*z;
let cells=[],started=false,over=false,won=false,mode='dig',yaw=.65,pitch=.48,layer=-1,faces=[],drawn=[],hover=-1,focus=-1,focusEnabled=true,W=500,H=410,scale=43,down=null;
function neighbors(c){let a=[];for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){if(!x&&!y&&!z)continue;let i=c.x+x,j=c.y+y,k=c.z+z;if(i>=0&&i<N&&j>=0&&j<N&&k>=0&&k<N)a.push(cells[idx(i,j,k)])}return a}
function clearFocus(){hover=focus=-1}
function reset(){cells=Array.from({length:125},(_,i)=>({i,x:i%5,y:Math.floor(i/5)%5,z:Math.floor(i/25),mine:false,open:false,flag:false,n:0}));started=over=won=false;clearFocus();layer=-1;$('layer').value='-1';setMode('dig');update();draw()}
function seed(c){let safe=new Set([c.i,...neighbors(c).map(v=>v.i)]),pool=cells.filter(v=>!safe.has(v.i));for(let i=0;i<M;i++){let j=i+Math.floor(Math.random()*(pool.length-i));[pool[i],pool[j]]=[pool[j],pool[i]];pool[i].mine=true}cells.forEach(v=>v.n=neighbors(v).filter(n=>n.mine).length);started=true}
function reveal(c){if(c.open||c.flag||over)return;if(!started)seed(c);if(c.mine){c.open=true;over=true;return}let q=[c];while(q.length){let v=q.pop();if(v.open||v.flag||v.mine)continue;v.open=true;if(v.n===0)q.push(...neighbors(v))}if(cells.filter(v=>v.open&&!v.mine).length===115){over=won=true;cells.forEach(v=>{if(v.mine)v.flag=true})}}
function action(i,flag){if(i<0||over)return;let c=cells[i];if(flag){if(!c.open)c.flag=!c.flag}else reveal(c);if(over)clearFocus();update();draw()}
function update(){$('stats').textContent='Mines left: '+(M-cells.filter(v=>v.flag).length)+'   |   Cleared: '+cells.filter(v=>v.open&&!v.mine).length+'/115   |   Board: 5³';$('status').textContent=won?'Victory! All safe cells cleared.':over?'Mine hit! Start a new game.':started?'Find the remaining safe cells.':'Select any block to begin'}
function setMode(m){mode=m;$('dig').classList.toggle('active',m==='dig');$('flag').classList.toggle('active',m==='flag')}
function rotate(p){let [x,y,z]=p,a=x*Math.cos(yaw)+z*Math.sin(yaw),b=-x*Math.sin(yaw)+z*Math.cos(yaw);return [a,y*Math.cos(pitch)-b*Math.sin(pitch),y*Math.sin(pitch)+b*Math.cos(pitch)]}
function project(p){let v=rotate(p);return [W/2+v[0]*scale,H/2-v[1]*scale,v[2]]}
const defs=[];for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){let n=[0,0,0];n[axis]=sign;let a=[[-1,-1],[1,-1],[1,1],[-1,1]].map(pair=>{let p=[0,0,0];p[axis]=sign;p[(axis+1)%3]=pair[0];p[(axis+2)%3]=pair[1];return p});defs.push({n,a})}
const colors=['','#93c5fd','#86efac','#fde047','#fdba74','#fca5a5','#f0abfc','#c4b5fd','#f9fafb'];
function geometry(){let out=[];for(let c of cells){if(layer>=0&&c.y!==layer)continue;let p=[c.x-2,c.y-2,c.z-2];if(c.open&&!c.mine){if(!c.n)continue;let [x,y,z]=project(p);out.push({kind:'sphere',x,y,z:z+.186,r:.186*scale,c});continue}for(let d of defs){let n=rotate(d.n);if(n[2]<=.001)continue;let poly=d.a.map(a=>project(a.map((v,i)=>p[i]+v*.465)));out.push({kind:'cube',poly,z:poly.reduce((s,v)=>s+v[2],0)/4,c,n})}}return out.sort((a,b)=>a.z-b.z)}
function sphere(f,selected){let {x,y,r,c}=f,g=ctx.createRadialGradient(x-r*.32,y-r*.34,r*.04,x,y,r);g.addColorStop(0,selected?'rgba(194,255,248,.65)':'rgba(203,236,251,.48)');g.addColorStop(.55,'rgba(117,174,198,.22)');g.addColorStop(1,'rgba(74,143,170,.08)');ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=selected?'#99f6e4':'rgba(154,205,226,.58)';ctx.lineWidth=selected?2:.9;ctx.stroke();ctx.font='bold '+Math.max(11,r*1.45)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2;ctx.strokeStyle='#101722';ctx.strokeText(String(c.n),x,y);ctx.fillStyle=colors[Math.min(c.n,8)]||'#fff';ctx.fillText(String(c.n),x,y)}
// Sensor plexus: derive edges from current board state, never hidden mine data.
function plexus(clue){
 if(over&&!won)return [];
 const edges=[];
 for(const c of cells){
  if(!c.open||c.mine||!c.n||(clue&&c.i!==clue.i)||(layer>=0&&c.y!==layer))continue;
  const a=project([c.x-2,c.y-2,c.z-2]);
  for(const v of neighbors(c)){
   if(v.open||(layer>=0&&v.y!==layer))continue;
   const b=project([v.x-2,v.y-2,v.z-2]);
   // Split edges into depth-sorted segments so solid cubes occlude them.
   const steps=12;
   for(let i=0;i<steps;i++){
    const t=i/steps,u=(i+1)/steps;
    const p=a.map((x,k)=>x+(b[k]-x)*t),q=a.map((x,k)=>x+(b[k]-x)*u);
    edges.push({kind:'edge',p,q,z:(p[2]+q[2])/2,flag:v.flag,focused:!!clue});
   }
  }
 }
 return edges;
}
function drawEdge(e){
 ctx.globalAlpha=1;
 ctx.beginPath();ctx.moveTo(e.p[0],e.p[1]);ctx.lineTo(e.q[0],e.q[1]);
 ctx.strokeStyle=e.flag?(e.focused?'rgba(253,224,138,.95)':'rgba(213,165,76,.42)'):(e.focused?'rgba(94,234,212,.95)':'rgba(96,201,221,.25)');
 ctx.lineWidth=e.focused?1.8:.8;ctx.lineCap='round';ctx.stroke();ctx.lineCap='butt';
}
function draw(){ctx.clearRect(0,0,W,H);faces=geometry();drawn=[];let clue=focusEnabled&&!over&&focus>=0&&cells[focus].open&&cells[focus].n>0?cells[focus]:null,adj=clue?neighbors(clue):[],near=new Set(adj.map(c=>c.i));$('detail').textContent=clue?clue.n+' adjacent mines · '+adj.filter(c=>!c.open&&!c.flag).length+' unflagged neighbors · '+adj.filter(c=>c.flag).length+' flags':over?'':focusEnabled?'Hover over a clue sphere to focus.':'Focus mode is off.';
const scene=faces.concat(plexus(clue)).sort((a,b)=>a.z-b.z);
for(let f of scene){if(f.kind==='edge'){drawEdge(f);continue}let {poly,c,n}=f;if(clue&&f.kind==='sphere'&&c.i!==clue.i)continue;let selected=clue&&c.i===clue.i,neighbor=clue&&!c.open&&near.has(c.i),dim=clue&&!selected&&!neighbor&&!c.flag;drawn.push(f);if(f.kind==='sphere'){ctx.globalAlpha=1;sphere(f,selected);continue}ctx.globalAlpha=dim?.13:clue&&c.flag&&!neighbor?.8:1;ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();let shade=.76+.24*n[1]+.12*n[2],base=over&&c.mine?[180,48,62]:c.flag?[190,140,50]:neighbor?[45,186,166]:c.i===hover?[86,190,183]:[76,132,151];ctx.fillStyle='rgb('+base.map(v=>Math.min(255,Math.max(0,Math.round(v*shade)))).join(',')+')';ctx.fill();ctx.strokeStyle=neighbor?'#99f6e4':'#182e3b';ctx.lineWidth=neighbor?1.6:1;ctx.stroke();if((c.flag||over&&c.mine)&&n[2]>.35){let x=poly.reduce((s,p)=>s+p[0],0)/4,y=poly.reduce((s,p)=>s+p[1],0)/4;ctx.font='bold '+Math.max(11,scale*.39)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=c.flag?'#fde68a':'#fff';ctx.fillText(over&&c.mine&&!won?'✹':'⚑',x,y)}ctx.globalAlpha=1}if(!faces.length){ctx.fillStyle='#9aafc3';ctx.textAlign='center';ctx.font='15px system-ui';ctx.fillText('This layer is clear',W/2,H/2)}}
function resize(){let r=cv.getBoundingClientRect();W=r.width||500;H=r.height||410;let dpr=Math.min(2,window.devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);scale=Math.min(W/8.1,H/8.1);draw()}
function contains(f,x,y){if(f.kind==='sphere')return Math.hypot(x-f.x,y-f.y)<=Math.max(f.r,7);let p=f.poly,inside=false;for(let a=0,b=p.length-1;a<p.length;b=a++){if((p[a][1]>y)!=(p[b][1]>y)&&x<(p[b][0]-p[a][0])*(y-p[a][1])/(p[b][1]-p[a][1])+p[a][0])inside=!inside}return inside}
function hit(x,y,list=drawn){for(let i=list.length-1;i>=0;i--)if(contains(list[i],x,y))return list[i].c.i;return -1}
function pos(e){let r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function inspect(e){hover=hit(...pos(e),faces);let c=cells[hover];focus=focusEnabled&&!over&&c&&c.open&&c.n>0&&!c.mine?hover:-1;draw()}
cv.addEventListener('pointerdown',e=>{if(e.button===2)return;down={x:e.clientX,y:e.clientY,yaw,pitch,moved:false};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing'});
cv.addEventListener('pointermove',e=>{if(down){let dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.hypot(dx,dy)>5)down.moved=true;if(down.moved){yaw=down.yaw+dx*.012;pitch=down.pitch+dy*.012;clearFocus();draw()}}else inspect(e)});
cv.addEventListener('pointerup',e=>{if(down&&!down.moved){let target=hit(...pos(e)),c=cells[target];if(e.pointerType==='touch'&&focusEnabled&&c&&c.open&&c.n>0&&!over){focus=focus===target?-1:target;draw()}else{action(target,mode==='flag');if(!over&&e.pointerType!=='touch')inspect(e)}}down=null;cv.style.cursor='grab'});
cv.addEventListener('pointercancel',()=>{down=null;clearFocus();draw();cv.style.cursor='grab'});cv.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'){clearFocus();draw()}});cv.addEventListener('contextmenu',e=>{e.preventDefault();action(hit(...pos(e)),true);if(!over)inspect(e)});
$('dig').onclick=()=>setMode('dig');$('flag').onclick=()=>setMode('flag');$('new').onclick=reset;$('focus').classList.add('active');$('focus').onclick=()=>{focusEnabled=!focusEnabled;clearFocus();$('focus').classList.toggle('active',focusEnabled);$('focus').textContent=focusEnabled?'Focus on':'Focus off';draw()};
function turn(a,b){yaw+=a;pitch+=b;clearFocus();draw()}
$('left').onclick=()=>turn(-Math.PI/4,0);$('right').onclick=()=>turn(Math.PI/4,0);$('up').onclick=()=>turn(0,Math.PI/4);$('down').onclick=()=>turn(0,-Math.PI/4);$('reset').onclick=()=>{yaw=.65;pitch=.48;clearFocus();draw()};$('layer').onchange=e=>{layer=Number(e.target.value);clearFocus();draw()};reset();resize();if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(cv);
