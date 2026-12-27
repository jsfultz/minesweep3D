'use strict';
const $=id=>document.getElementById(id),cv=$('board'),ctx=cv.getContext('2d');
const N=10,idx=(x,y,z)=>x+N*y+N*N*z; let M=80,TOTAL=1000,mission='freighter',blueprint=[],adjacency=[],pods=[],intro=0;
function buildBlueprint(){blueprint=[];for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){if(mission==='classic'||(z>=1&&z<=7&&x>=3&&x<=6&&y>=3&&y<=5)||(z>=8&&x>=4&&x<=5&&y===4)||(z>=2&&z<=5&&x>=1&&x<=8&&y===3)||(z<=1&&(x===2||x===7)&&y>=3&&y<=4))blueprint.push({x,y,z});}TOTAL=blueprint.length;M=mission==='classic'?80:Math.round(TOTAL*.08);const lookup=new Map(blueprint.map((p,i)=>[idx(p.x,p.y,p.z),i]));adjacency=blueprint.map(({x,y,z})=>{const out=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){if(!a&&!b&&!c)continue;const j=x+a,k=y+b,l=z+c;if(j>=0&&j<N&&k>=0&&k<N&&l>=0&&l<N){const id=lookup.get(idx(j,k,l));if(id!==undefined)out.push(id)}}return out});}
let cells=[],started=false,over=false,won=false,mode='dig',yaw=.65,pitch=.48,layer=-1,faces=[],drawn=[],hover=-1,focus=-1,focusEnabled=true,heatEnabled=true,W=500,H=410,scale=43,down=null,zoom=1;
const neighbors=c=>adjacency[c.i].map(i=>cells[i]);
const marked=c=>c.flag;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// Focus weights crossfade between sensors; moving off a sensor reverses the fade.
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let weights=new Float32Array(TOTAL),from=new Float32Array(TOTAL),transitionStart=0,transitioning=false,frame=0,hoverTimer=0,pending=-1;
function sampleFocus(now){
  if(!transitioning)return;
  const duration=reducedMotion.matches?0:400;
  const t=duration?clamp((now-transitionStart)/duration,0,1):1,e=t*t*(3-2*t);
  for(let i=0;i<TOTAL;i++)weights[i]=from[i]*(1-e)+(i===focus?e:0);
  if(t===1)transitioning=false;
}
function setFocus(target,immediate=false){
  if(target===focus&&!immediate)return;
  sampleFocus(performance.now());
  from=weights.slice();focus=target;
  transitionStart=performance.now();transitioning=!immediate;
  if(immediate){weights.fill(0);if(target>=0)weights[target]=1}
  draw();
}
function cancelPending(){clearTimeout(hoverTimer);hoverTimer=0;pending=-1}
function clearFocus(immediate=false){
  cancelPending();hover=-1;setFocus(-1,immediate);
}
function queueFocus(target){
  if(target===focus){cancelPending();return}
  if(target<0){cancelPending();setFocus(-1);return}
  if(pending===target)return;
  cancelPending();pending=target;
  hoverTimer=setTimeout(()=>{const next=pending;cancelPending();if(hover===next&&!down&&focusEnabled&&!over)setFocus(next)},reducedMotion.matches?0:100);
}

let clusterFilter=-1,clusterMembers=new Set(),clusterSensors=new Set(),clusterFade=0,clusterFrom=0,clusterStart=0,clusterAnimating=false;
function rebuildClusters(){clusterMembers=new Set();clusterSensors=new Set();if(clusterFilter<0)return;for(const c of cells){if(!c.open||c.mine||!c.n||!(clusterFilter===8?c.n>=8:c.n===clusterFilter))continue;clusterSensors.add(c.i);for(const j of adjacency[c.i])if(!cells[j].open)clusterMembers.add(j)}}
function setCluster(value){if(value>=0){clusterFilter=value;rebuildClusters()}else clusterFilter=-1;clusterFrom=clusterFade;clusterStart=performance.now();clusterAnimating=true;clearFocus(true);draw()}
function reset(){
  mission=$('mission').value;buildBlueprint();weights=new Float32Array(TOTAL);from=weights.slice();pods=[];intro=mission==='freighter'&&!reducedMotion.matches?performance.now()+6000:0;$('skip-intro').hidden=!intro;cells=blueprint.map((p,i)=>({i,...p,mine:false,open:false,flag:false,n:0}));
  started=over=won=false;layer=-1;clusterFilter=-1;clusterFade=0;clusterAnimating=false;$('cluster').value='-1';rebuildClusters();invalidateScene();refreshHeat();$('layer').value='-1';
  setMode('dig');clearFocus(true);update();draw();
}
function seed(c){
  const safe=new Set([c.i,...adjacency[c.i]]),pool=cells.filter(v=>!safe.has(v.i));
  for(let i=0;i<M;i++){const j=i+Math.floor(Math.random()*(pool.length-i));[pool[i],pool[j]]=[pool[j],pool[i]];pool[i].mine=true}
  cells.forEach(v=>v.n=neighbors(v).filter(n=>n.mine).length);started=true;
}
function reveal(c){
  if(c.open||marked(c)||over)return;
  if(!started)seed(c);
  if(c.mine){c.open=true;over=true;return}
  const q=[c];while(q.length){
    const v=q.pop();if(v.open||marked(v)||v.mine)continue;
    v.open=true;if(mission==='freighter'&&!reducedMotion.matches)pods.push({c:v,start:performance.now()+Math.min(pods.length,24)*45});if(v.n===0)q.push(...neighbors(v));
  }
  if(cells.filter(v=>v.open&&!v.mine).length===TOTAL-M){
    over=won=true;
    cells.forEach(v=>{if(v.mine)v.flag=true});
  }
  
}
function action(i,flag){
  if(i<0||over||intro)return;
  const c=cells[i];
  if(flag){if(c.open)return;c.flag=!c.flag}
  else {if(c.open||c.flag)return;reveal(c);rebuildClusters();invalidateScene();refreshHeat()}
  if(over)clearFocus(true);
  update();draw();
}
function update(){
  const count=cells.filter(marked).length;
  $('stats').textContent='Mines left: '+(M-count)+'   |   Rescued: '+cells.filter(v=>v.open&&!v.mine).length+'/'+(TOTAL-M)+'   |   '+(mission==='classic'?'Classic cube':'Cargo freighter');
  $('status').textContent=won?'Mission complete! All safe modules rescued.':over?'Sabotage device detonated. Restart mission.':intro?'Incoming hostile vessel…':started?'Evacuate remaining safe modules.':'Select a module to begin evacuation';
  $('status').style.color=over&&!won?'#fca5a5':'';
}
function setMode(m){mode=m;$('dig').classList.toggle('active',m==='dig');$('flag').classList.toggle('active',m==='flag')}
let cy,sy,cp,sp;
function rotate(p){let [x,y,z]=p,a=x*cy+z*sy,b=-x*sy+z*cy;return [a,y*cp-b*sp,y*sp+b*cp]}
function project(p){const v=rotate(p);return [W/2+v[0]*scale,H/2-v[1]*scale,v[2]]}
const defs=[];for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){const n=[0,0,0];n[axis]=sign;const a=[[-1,-1],[1,-1],[1,1],[-1,1]].map(pair=>{const p=[0,0,0];p[axis]=sign;p[(axis+1)%3]=pair[0];p[(axis+2)%3]=pair[1];return p});defs.push({n,a})}
const sensorColors=['','#78a8b1','#83b4bc','#90c2c9','#a0d1d6','#afe0e3','#bfecee','#d0f5f4','#e2fffa'];
const center=(N-1)/2;
let sceneCache=null,structureEnabled=true;
function invalidateScene(){sceneCache=null}
function geometry(centers){
  const out=[];
  const visibleDefs=defs.map(d=>({...d,normal:rotate(d.n)})).filter(d=>d.normal[2]>.001);
  for(const c of cells){
    if(layer>=0&&c.y!==layer)continue;
    const p=[c.x-center,c.y-center,c.z-center];
    if(c.open&&!c.mine){
      if(!c.n)continue;
      const [x,y,z]=centers[c.i];out.push({kind:'sensor',x,y,z:z+.12,r:Math.max(5,.186*scale),c});continue;
    }
    for(const d of visibleDefs){
      const n=d.normal;
      const poly=d.a.map(a=>project(a.map((v,i)=>p[i]+v*.465)));
      out.push({kind:'cube',poly,z:poly.reduce((s,v)=>s+v[2],0)/4,c,n});
    }
  }
  return out;
}
function sensor(f,strength,alpha){
  const {x,y,r,c}=f;
  ctx.globalAlpha=alpha;
  if(strength>.001){
    ctx.globalAlpha=alpha*strength;
    ctx.beginPath();ctx.arc(x,y,r+1,0,Math.PI*2);
    ctx.fillStyle='rgba(16,23,34,.75)';ctx.fill();
    ctx.strokeStyle='#5eead4';ctx.lineWidth=1.2;ctx.stroke();
  }
  ctx.globalAlpha=alpha;
  ctx.font='500 '+Math.max(10,scale*.29)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=2.5;ctx.strokeStyle='rgba(16,23,34,.94)';ctx.strokeText(String(c.n),x,y);
  ctx.fillStyle=sensorColors[Math.min(c.n,8)];ctx.fillText(String(c.n),x,y);
  ctx.globalAlpha=1;
}
// Geometry and depth-sorted plexus segments are cached until the camera or
// revealed board changes. Focus/heat/flags only change paint, not geometry.
function getScene(){
  if(sceneCache)return sceneCache;
  cy=Math.cos(yaw);sy=Math.sin(yaw);cp=Math.cos(pitch);sp=Math.sin(pitch);
  const centers=cells.map(c=>project([c.x-center,c.y-center,c.z-center]));
  faces=geometry(centers);
  const edges=[];
  for(const c of cells){if(layer>=0&&c.y!==layer)continue;for(const j of adjacency[c.i]){if(j<=c.i)continue;const v=cells[j];if(layer>=0&&v.y!==layer)continue;if(Math.abs(c.x-v.x)+Math.abs(c.y-v.y)+Math.abs(c.z-v.z)!==1)continue;if(!(c.open&&!c.mine)&&!(v.open&&!v.mine))continue;const a=centers[c.i],b=centers[j];for(let k=0;k<4;k++){const p=a.map((x,i)=>x+(b[i]-x)*k/4),q=a.map((x,i)=>x+(b[i]-x)*(k+1)/4);edges.push({kind:'structure',p,q,z:(p[2]+q[2])/2,source:c.i,target:j})}}}
  if(!over||won)for(const c of cells){
    if(!c.open||c.mine||!c.n||(layer>=0&&c.y!==layer))continue;
    const a=centers[c.i];
    for(const j of adjacency[c.i]){
      const v=cells[j];
      if(v.open||(layer>=0&&v.y!==layer))continue;
      const b=centers[j],steps=4;
      for(let i=0;i<steps;i++){
        const t=i/steps,u=(i+1)/steps;
        const p=a.map((x,k)=>x+(b[k]-x)*t),q=a.map((x,k)=>x+(b[k]-x)*u);
        edges.push({kind:'edge',p,q,z:(p[2]+q[2])/2,source:c.i,target:j});
      }
    }
  }
  sceneCache=faces.concat(edges).sort((a,b)=>a.z-b.z);
  return sceneCache;
}
function drawEdge(e,sum){
  const strength=weights[e.source],unfocused=1-sum,flag=cells[e.target].flag;
  if(unfocused+strength<.005)return;
  ctx.globalAlpha=clamp((flag?.42:.21)*unfocused+.95*strength,0,1)*(clusterSensors.has(e.source)?1:1-clusterFade);if(ctx.globalAlpha<.005){ctx.globalAlpha=1;return}
  ctx.beginPath();ctx.moveTo(e.p[0],e.p[1]);ctx.lineTo(e.q[0],e.q[1]);
  ctx.strokeStyle=flag?'#fde08a':'#60c9dd';
  ctx.lineWidth=.65+strength;ctx.stroke();ctx.globalAlpha=1;
}
const palette=[[65,105,151],[62,145,146],[190,171,92],[193,130,75],[174,69,78]];
const neutral=[76,132,151];
let risks=new Map(),frontier=new Set(),heatGeneration=0,worker=null,heatTimer=0,heatState='';
function heatStatus(message){
  heatState=message;
  $('heat-status').textContent=heatEnabled?message:'';
}
function refreshHeat(){
  const generation=++heatGeneration;
  clearTimeout(heatTimer);if(worker){worker.terminate();worker=null}
  risks=new Map();frontier=new Set();
  if(!heatEnabled){heatStatus('');return}
  if(!started||over){heatStatus(started?'':'Reveal a block to activate the heat map.');return}
  const visible=cells.map(c=>c.open?c.n:null);
  for(const c of cells)if(c.open&&c.n>0)for(const j of adjacency[c.i])if(visible[j]===null)frontier.add(j);
  if(!frontier.size){heatStatus('No connected clues yet.');return}
  heatStatus('Calculating risk…');
  function finish(result){
    if(generation!==heatGeneration)return;
    if(worker){worker.terminate();worker=null}
    if(!result){heatStatus('Risk estimate unavailable.');draw();return}
    risks=new Map(result.probabilities);
    heatStatus(result.exact?'Combined clue risks':'Combined clue risks · approximate');
    draw();
  }
  function fallback(){
    if(generation!==heatGeneration)return;
    heatTimer=setTimeout(()=>{try{finish(solveMines(visible,adjacency,M,12000,35))}catch{finish(null)}},0);
  }
  if(typeof Worker==='undefined'){fallback();return}
  try{
    worker=new Worker('heat-worker.js?v=heat10-1');
    worker.onmessage=e=>finish(e.data);
    worker.onerror=()=>{if(generation!==heatGeneration)return;worker.terminate();worker=null;fallback()};
    worker.postMessage({visible,adjacency,totalMines:M});
  }catch{fallback()}
}
function riskColor(i){
  if(!heatEnabled||!frontier.has(i)||!risks.has(i))return neutral;
  const t=clamp(risks.get(i),0,1)*4,k=Math.min(3,Math.floor(t));
  return mix(palette[k],palette[k+1],t-k);
}
function draw(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()});
}
function paint(){
  sampleFocus(performance.now());
  if(clusterAnimating){const t=reducedMotion.matches?1:clamp((performance.now()-clusterStart)/400,0,1);clusterFade=clusterFrom+((clusterFilter<0?0:1)-clusterFrom)*t*t*(3-2*t);if(t===1){clusterAnimating=false;if(clusterFilter<0)rebuildClusters();}}
  const sum=clamp(weights.reduce((s,w)=>s+w,0),0,1),near=new Float32Array(TOTAL);
  for(let i=0;i<TOTAL;i++)if(weights[i]>.0001)for(const j of adjacency[i])near[j]+=weights[i];
  ctx.clearRect(0,0,W,H);const scene=getScene();drawn=[];
  const clue=focus>=0?cells[focus]:null;
  const adj=clue?neighbors(clue):[];
  $('detail').textContent=clue?clue.n+' adjacent mines · '+adj.filter(c=>!c.open&&!marked(c)).length+' unmarked':over?'':focusEnabled?'Hover over a sensor to isolate its network.':'Focus mode is off.';
  for(const f of scene){
    if(f.kind==='structure'){if(structureEnabled){const related=clusterMembers.has(f.source)||clusterMembers.has(f.target)||clusterSensors.has(f.source)||clusterSensors.has(f.target);ctx.globalAlpha=.23*(related?1:1-clusterFade)*(1-.75*sum);ctx.strokeStyle='#7198aa';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(f.p[0],f.p[1]);ctx.lineTo(f.q[0],f.q[1]);ctx.stroke();ctx.globalAlpha=1}continue}
    if(f.kind==='edge'){drawEdge(f,sum);continue}
    const {poly,c,n}=f,selected=weights[c.i],neighbor=clamp(near[c.i],0,1),unrelated=clamp(sum-selected-neighbor,0,1);
    if(f.kind==='sensor'){
      const alpha=(1-.98*clamp(sum-selected,0,1))*(clusterSensors.has(c.i)?1:1-clusterFade);
      if(alpha>.08)drawn.push(f);
      if(alpha>.025)sensor(f,selected,alpha);
      continue;
    }
    const clusterAlpha=clusterMembers.has(c.i)?1:1-clusterFade;
    if(clusterAlpha<.025)continue;
    if(clusterAlpha>.08)drawn.push(f);
    ctx.globalAlpha=(1-(marked(c) ? .20 : .87)*unrelated)*clusterAlpha;
    ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();
    const shade=.76+.24*n[1]+.12*n[2];
    let base=over&&!won&&c.mine?[180,48,62]:c.flag?[190,140,50]:riskColor(c.i);
    if(!marked(c)&&!over&&!heatEnabled)base=mix(base,[45,186,166],neighbor);
    ctx.fillStyle='rgb('+base.map(v=>clamp(Math.round(v*shade),0,255)).join(',')+')';ctx.fill();
    const stroke=mix([24,46,59],[153,246,228],Math.max(neighbor,c.i===hover?.75:0));
    ctx.strokeStyle='rgb('+stroke.map(Math.round).join(',')+')';ctx.lineWidth=1+.6*neighbor;ctx.stroke();
    if((marked(c)||over&&!won&&c.mine)&&n[2]>.35){
      const x=poly.reduce((s,p)=>s+p[0],0)/4,y=poly.reduce((s,p)=>s+p[1],0)/4;
      ctx.font='bold '+Math.max(11,scale*.39)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=c.flag?'#fde68a':'#fff';
      ctx.fillText(over&&!won&&c.mine?'✹':'⚑',x,y);
    }
    ctx.globalAlpha=1;
  }
  if(!faces.length){ctx.fillStyle='#9aafc3';ctx.textAlign='center';ctx.font='15px system-ui';ctx.fillText('This layer is clear',W/2,H/2)}
  paintMissionEffects();if(transitioning||clusterAnimating||pods.length||intro)draw();
}
function paintMissionEffects(){
 const now=performance.now();
 pods=pods.filter(p=>now-p.start<1200);
 for(const p of pods){if(layer>=0&&p.c.y!==layer)continue;const t=clamp((now-p.start)/1200,0,1),[x,y]=project([p.c.x-center,p.c.y-center,p.c.z-center]),dy=H*1.2*t*t;
 ctx.globalAlpha=1-t;ctx.fillStyle='#5eead4';ctx.beginPath();ctx.moveTo(x-scale*.15,y-dy+scale*.35);ctx.lineTo(x,y-dy+scale*(.6+t));ctx.lineTo(x+scale*.15,y-dy+scale*.35);ctx.fill();
 for(const d of defs){const n=rotate(d.n);if(n[2]<=0)continue;const poly=d.a.map(a=>project(a.map((v,i)=>[p.c.x-center,p.c.y-center,p.c.z-center][i]+v*.465)));ctx.beginPath();poly.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]-dy):ctx.moveTo(q[0],q[1]-dy));ctx.closePath();ctx.fillStyle=n[1]>.3?'#83afbe':'#48798e';ctx.fill();ctx.strokeStyle='#182e3b';ctx.stroke()}ctx.globalAlpha=1;
 }
 if(intro){const t=1-(intro-now)/6000;if(t>=1){endIntro();return}const x=W*(-.15+1.3*t),y=H*.13;
 ctx.fillStyle='#78536c';ctx.strokeStyle='#bd7887';ctx.beginPath();ctx.moveTo(x-45,y-12);ctx.lineTo(x,y-22);ctx.lineTo(x+45,y-12);ctx.lineTo(x+22,y+12);ctx.lineTo(x-22,y+12);ctx.closePath();ctx.fill();ctx.stroke();
 for(let i=0;i<7;i++){const a=t*3-i*.14;if(a<0||a>1)continue;ctx.globalAlpha=1-a;ctx.fillStyle='#e18c82';ctx.beginPath();ctx.arc(x-i*12,y+20+a*H*.4,4,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;
 }
}
function endIntro(){intro=0;$('skip-intro').hidden=true;update();draw()}
function resize(){const r=cv.getBoundingClientRect();W=r.width||500;H=r.height||410;const dpr=Math.min(2,window.devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);scale=Math.min(W,H)/(N*1.62)*zoom;invalidateScene();draw()}
function contains(f,x,y){
  if(f.kind==='sensor')return Math.hypot(x-f.x,y-f.y)<=f.r;
  const p=f.poly;let inside=false;for(let a=0,b=p.length-1;a<p.length;b=a++){if((p[a][1]>y)!=(p[b][1]>y)&&x<(p[b][0]-p[a][0])*(y-p[a][1])/(p[b][1]-p[a][1])+p[a][0])inside=!inside}return inside;
}
function hit(x,y,list){if(!sceneCache)paint();list=list||drawn;for(let i=list.length-1;i>=0;i--)if(contains(list[i],x,y))return list[i].c.i;return -1}
function pos(e){const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function inspect(e){
  const [x,y]=pos(e);
  // Hidden sensors must not intercept pointer selection.
  hover=hit(x,y);const c=cells[hover];
  const target=focusEnabled&&!over&&c&&c.open&&c.n>0&&!c.mine?hover:-1;
  queueFocus(target);draw();
}
cv.addEventListener('pointerdown',e=>{
  if(e.button===2)return;
  cancelPending();down={x:e.clientX,y:e.clientY,yaw,pitch,moved:false};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';
});
cv.addEventListener('pointermove',e=>{
  if(down){
    const dx=e.clientX-down.x,dy=e.clientY-down.y;
    if(Math.hypot(dx,dy)>5)down.moved=true;
    if(down.moved){yaw=down.yaw+dx*.012;pitch=down.pitch+dy*.012;invalidateScene();clearFocus(true);draw()}
  }else if(e.pointerType!=='touch')inspect(e);
});
cv.addEventListener('pointerup',e=>{
  if(down&&!down.moved){
    const target=hit(...pos(e)),c=cells[target];
    if(e.pointerType==='touch'&&focusEnabled&&c&&c.open&&c.n>0&&!over)setFocus(focus===target?-1:target);
    else{action(target,mode==='flag');if(!over&&e.pointerType!=='touch')inspect(e)}
  }
  down=null;cv.style.cursor='grab';
});
cv.addEventListener('pointercancel',()=>{down=null;clearFocus();cv.style.cursor='grab'});
cv.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')clearFocus()});
cv.addEventListener('contextmenu',e=>{e.preventDefault();action(hit(...pos(e)),true);if(!over)inspect(e)});
$('dig').onclick=()=>setMode('dig');$('flag').onclick=()=>setMode('flag');$('new').onclick=reset;
$('focus').classList.add('active');$('focus').onclick=()=>{focusEnabled=!focusEnabled;clearFocus();$('focus').classList.toggle('active',focusEnabled);$('focus').textContent=focusEnabled?'Focus on':'Focus off';$('focus').setAttribute('aria-pressed',String(focusEnabled));draw()};
$('heat').classList.add('active');$('heat').onclick=()=>{
  heatEnabled=!heatEnabled;
  $('heat').classList.toggle('active',heatEnabled);
  $('heat').textContent=heatEnabled?'Heat map on':'Heat map off';
  $('heat').setAttribute('aria-pressed',String(heatEnabled));
  $('heat-legend').hidden=!heatEnabled;refreshHeat();draw();
};
function turn(a,b){yaw+=a;pitch+=b;invalidateScene();clearFocus(true);draw()}
function setZoom(value){
  zoom=clamp(value,.7,2.5);
  $('zoom-value').textContent=Math.round(zoom*100)+'%';
  $('zoom-in').disabled=zoom>=2.5;$('zoom-out').disabled=zoom<=.7;
  scale=Math.min(W,H)/(N*1.62)*zoom;invalidateScene();clearFocus(true);draw();
}
$('zoom-in').onclick=()=>setZoom(zoom*1.2);$('zoom-out').onclick=()=>setZoom(zoom/1.2);
cv.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*Math.exp(-e.deltaY*.0015))},{passive:false});
$('left').onclick=()=>turn(-Math.PI/4,0);$('right').onclick=()=>turn(Math.PI/4,0);$('up').onclick=()=>turn(0,Math.PI/4);$('down').onclick=()=>turn(0,-Math.PI/4);
$('reset').onclick=()=>{yaw=.65;pitch=.48;setZoom(1)};
$('layer').onchange=e=>{layer=Number(e.target.value);invalidateScene();clearFocus(true);draw()};
$('cluster').onchange=e=>setCluster(Number(e.target.value));
$('structure').onclick=()=>{structureEnabled=!structureEnabled;$('structure').textContent=structureEnabled?'Structure on':'Structure off';$('structure').classList.toggle('active',structureEnabled);$('structure').setAttribute('aria-pressed',String(structureEnabled));draw()};$('structure').classList.add('active');
$('mission').onchange=reset;$('skip-intro').onclick=endIntro;
reset();resize();if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(cv);
