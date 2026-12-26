'use strict';
const $=id=>document.getElementById(id),cv=$('board'),ctx=cv.getContext('2d');
const N=5,M=10,TOTAL=N**3,idx=(x,y,z)=>x+N*y+N*N*z;
let cells=[],started=false,over=false,won=false,mode='dig',yaw=.65,pitch=.48,layer=-1,faces=[],drawn=[],hover=-1,focus=-1,focusEnabled=true,hintsEnabled=true,W=500,H=410,scale=43,down=null,analysis=null;
const adjacency=Array.from({length:TOTAL},(_,i)=>{
  const x=i%N,y=Math.floor(i/N)%N,z=Math.floor(i/(N*N)),out=[];
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
    if(!a&&!b&&!c)continue;
    const j=x+a,k=y+b,l=z+c;
    if(j>=0&&j<N&&k>=0&&k<N&&l>=0&&l<N)out.push(idx(j,k,l));
  }
  return out;
});
const neighbors=c=>adjacency[c.i].map(i=>cells[i]);
const marked=c=>c.flag||c.confirmed;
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
  cancelPending();hover=-1;hideTip();setFocus(-1,immediate);
}
function queueFocus(target){
  if(target===focus){cancelPending();return}
  if(target<0){cancelPending();setFocus(-1);return}
  if(pending===target)return;
  cancelPending();pending=target;
  hoverTimer=setTimeout(()=>{const next=pending;cancelPending();if(hover===next&&!down&&focusEnabled&&!over)setFocus(next)},reducedMotion.matches?0:100);
}
function recompute(){
  if(!started||over&&!won){analysis=null;return}
  // Only visible clue numbers and public geometry enter the deduction engine.
  analysis=solveMines(cells.map(c=>c.open?c.n:null),adjacency,M);
  for(const c of cells)c.confirmed=!!(hintsEnabled&&!c.open&&analysis?.proven.get(c.i)===1);
}
function reset(){
  cells=Array.from({length:TOTAL},(_,i)=>({i,x:i%N,y:Math.floor(i/N)%N,z:Math.floor(i/(N*N)),mine:false,open:false,flag:false,confirmed:false,n:0}));
  started=over=won=false;analysis=null;layer=-1;$('layer').value='-1';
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
    v.open=true;if(v.n===0)q.push(...neighbors(v));
  }
  if(cells.filter(v=>v.open&&!v.mine).length===TOTAL-M){
    over=won=true;
    if(!hintsEnabled)cells.forEach(v=>{if(v.mine)v.flag=true});
  }
  recompute();
}
function action(i,flag){
  if(i<0||over)return;
  const c=cells[i];
  if(flag){if(!c.open&&!c.confirmed)c.flag=!c.flag}
  else reveal(c);
  if(over)clearFocus(true);
  update();draw();
}
function update(){
  const count=cells.filter(marked).length,confirmed=cells.filter(c=>c.confirmed).length;
  $('stats').textContent='Mines left: '+(M-count)+'   |   Cleared: '+cells.filter(v=>v.open&&!v.mine).length+'/'+(TOTAL-M)+(hintsEnabled?'   |   Confirmed: '+confirmed:'')+'   |   Board: 5³';
  $('status').textContent=won?'Victory! All safe cells cleared.':over?'Mine hit! Start a new game.':started?'Find the remaining safe cells.':'Select any block to begin';
  $('status').style.color=over&&!won?'#fca5a5':'';
}
function setMode(m){mode=m;$('dig').classList.toggle('active',m==='dig');$('flag').classList.toggle('active',m==='flag')}
function rotate(p){let [x,y,z]=p,a=x*Math.cos(yaw)+z*Math.sin(yaw),b=-x*Math.sin(yaw)+z*Math.cos(yaw);return [a,y*Math.cos(pitch)-b*Math.sin(pitch),y*Math.sin(pitch)+b*Math.cos(pitch)]}
function project(p){const v=rotate(p);return [W/2+v[0]*scale,H/2-v[1]*scale,v[2]]}
const defs=[];for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){const n=[0,0,0];n[axis]=sign;const a=[[-1,-1],[1,-1],[1,1],[-1,1]].map(pair=>{const p=[0,0,0];p[axis]=sign;p[(axis+1)%3]=pair[0];p[(axis+2)%3]=pair[1];return p});defs.push({n,a})}
const sensorColors=['','#78a8b1','#83b4bc','#90c2c9','#a0d1d6','#afe0e3','#bfecee','#d0f5f4','#e2fffa'];
function geometry(){
  const out=[];
  for(const c of cells){
    if(layer>=0&&c.y!==layer)continue;
    const p=[c.x-2,c.y-2,c.z-2];
    if(c.open&&!c.mine){
      if(!c.n)continue;
      const [x,y,z]=project(p);out.push({kind:'sensor',x,y,z:z+.12,r:Math.max(7,.186*scale),c});continue;
    }
    for(const d of defs){
      const n=rotate(d.n);if(n[2]<=.001)continue;
      const poly=d.a.map(a=>project(a.map((v,i)=>p[i]+v*.465)));
      out.push({kind:'cube',poly,z:poly.reduce((s,v)=>s+v[2],0)/4,c,n});
    }
  }
  return out.sort((a,b)=>a.z-b.z);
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
  ctx.font='500 '+Math.max(12,scale*.29)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=2.5;ctx.strokeStyle='rgba(16,23,34,.94)';ctx.strokeText(String(c.n),x,y);
  ctx.fillStyle=sensorColors[Math.min(c.n,8)];ctx.fillText(String(c.n),x,y);
  ctx.globalAlpha=1;
}
// The connections are derived every frame from the visible game state.
function plexus(sum){
  if(over&&!won)return [];
  const edges=[];
  for(const c of cells){
    if(!c.open||c.mine||!c.n||(layer>=0&&c.y!==layer))continue;
    const strength=weights[c.i],unfocused=1-sum;
    if(unfocused+strength<.005)continue;
    const a=project([c.x-2,c.y-2,c.z-2]);
    for(const v of neighbors(c)){
      if(v.open||(layer>=0&&v.y!==layer))continue;
      const b=project([v.x-2,v.y-2,v.z-2]);
      // Split an edge for approximate depth occlusion by solid bricks.
      const steps=12;
      for(let i=0;i<steps;i++){
        const t=i/steps,u=(i+1)/steps;
        const p=a.map((x,k)=>x+(b[k]-x)*t),q=a.map((x,k)=>x+(b[k]-x)*u);
        edges.push({kind:'edge',p,q,z:(p[2]+q[2])/2,flag:v.flag,confirmed:v.confirmed,strength,unfocused});
      }
    }
  }
  return edges;
}
function drawEdge(e){
  const base=e.confirmed?'#6ee7b7':e.flag?'#fde08a':'#60c9dd';
  ctx.globalAlpha=clamp(((e.confirmed||e.flag) ? .42 : .25)*e.unfocused+.95*e.strength,0,1);
  ctx.beginPath();ctx.moveTo(e.p[0],e.p[1]);ctx.lineTo(e.q[0],e.q[1]);ctx.strokeStyle=base;
  ctx.lineWidth=.8+e.strength;ctx.lineCap='round';ctx.stroke();ctx.lineCap='butt';ctx.globalAlpha=1;
}
function draw(){
  sampleFocus(performance.now());
  const sum=clamp(weights.reduce((s,w)=>s+w,0),0,1),near=new Float32Array(TOTAL);
  for(let i=0;i<TOTAL;i++)if(weights[i]>.0001)for(const j of adjacency[i])near[j]+=weights[i];
  ctx.clearRect(0,0,W,H);faces=geometry();drawn=[];
  const clue=focus>=0?cells[focus]:null;
  const adj=clue?neighbors(clue):[];
  $('detail').textContent=clue?clue.n+' adjacent mines · '+adj.filter(c=>!c.open&&!marked(c)).length+' unmarked · '+adj.filter(c=>c.confirmed).length+' confirmed':over?'':focusEnabled?'Hover over a sensor to isolate its network.':'Focus mode is off.';
  const scene=faces.concat(plexus(sum)).sort((a,b)=>a.z-b.z);
  for(const f of scene){
    if(f.kind==='edge'){drawEdge(f);continue}
    const {poly,c,n}=f,selected=weights[c.i],neighbor=clamp(near[c.i],0,1),unrelated=clamp(sum-selected-neighbor,0,1);
    if(f.kind==='sensor'){
      const alpha=1-.98*clamp(sum-selected,0,1);
      if(alpha>.08)drawn.push(f);
      if(alpha>.025)sensor(f,selected,alpha);
      continue;
    }
    drawn.push(f);
    ctx.globalAlpha=1-(marked(c) ? .20 : .87)*unrelated;
    ctx.beginPath();poly.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();
    const shade=.76+.24*n[1]+.12*n[2];
    let base=over&&!won&&c.mine?[180,48,62]:c.confirmed?[42,137,110]:c.flag?[190,140,50]:c.i===hover?[86,190,183]:[76,132,151];
    if(!marked(c)&&!(over&&!won&&c.mine))base=mix(base,[45,186,166],neighbor);
    ctx.fillStyle='rgb('+base.map(v=>clamp(Math.round(v*shade),0,255)).join(',')+')';ctx.fill();
    const stroke=mix([24,46,59],[153,246,228],neighbor);
    ctx.strokeStyle='rgb('+stroke.map(Math.round).join(',')+')';ctx.lineWidth=1+.6*neighbor;ctx.stroke();
    if((marked(c)||over&&!won&&c.mine)&&n[2]>.35){
      const x=poly.reduce((s,p)=>s+p[0],0)/4,y=poly.reduce((s,p)=>s+p[1],0)/4;
      ctx.font='bold '+Math.max(11,scale*.39)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=c.confirmed?'#bbf7d0':c.flag?'#fde68a':'#fff';
      ctx.fillText(over&&!won&&c.mine?'✹':c.confirmed?'✓':'⚑',x,y);
    }
    ctx.globalAlpha=1;
  }
  if(!faces.length){ctx.fillStyle='#9aafc3';ctx.textAlign='center';ctx.font='15px system-ui';ctx.fillText('This layer is clear',W/2,H/2)}
  if(transitioning&&!frame)frame=requestAnimationFrame(()=>{frame=0;draw()});
}
function resize(){const r=cv.getBoundingClientRect();W=r.width||500;H=r.height||410;const dpr=Math.min(2,window.devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);scale=Math.min(W/8.1,H/8.1);draw()}
function contains(f,x,y){
  if(f.kind==='sensor')return Math.hypot(x-f.x,y-f.y)<=f.r;
  const p=f.poly;let inside=false;for(let a=0,b=p.length-1;a<p.length;b=a++){if((p[a][1]>y)!=(p[b][1]>y)&&x<(p[b][0]-p[a][0])*(y-p[a][1])/(p[b][1]-p[a][1])+p[a][0])inside=!inside}return inside;
}
function hit(x,y,list=drawn){for(let i=list.length-1;i>=0;i--)if(contains(list[i],x,y))return list[i].c.i;return -1}
function pos(e){const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function hideTip(){$('prob-tip').hidden=true}
function showTip(c,x,y){
  const tip=$('prob-tip');if(!hintsEnabled||over||!c||c.open){hideTip();return}
  const connected=neighbors(c).filter(v=>v.open&&v.n>0).length,p=analysis?.probabilities.get(c.i),proof=analysis?.proven.get(c.i);
  $('tip-coord').textContent='Block '+[c.x+1,c.y+1,c.z+1].join(' · ');
  $('tip-prob').textContent=!started?'First reveal is safe':p===undefined?'Probability unavailable':proof===1?'100%':proof===0?'0%':p<.005?'<1%':p>.995?'>99%':Math.round(p*100)+'%';
  $('tip-prob').style.color=proof===1?'#6ee7b7':proof===0?'#b3e9e7':'#e0f2fe';
  $('tip-label').textContent=!started?'Mines are placed after your first reveal.':proof===1?'Confirmed mine':proof===0?'Proven safe':p===undefined?'':analysis.exact?'Mine probability · exact':'Mine probability · estimate';
  $('tip-sensors').textContent=started?connected+' connected sensor'+(connected===1?'':'s')+(c.flag&&!c.confirmed?' · manual flag':''):'';
  tip.hidden=false;
  const w=tip.offsetWidth,h=tip.offsetHeight;
  tip.style.left=clamp(x+15,4,Math.max(4,W-w-4))+'px';tip.style.top=clamp(y+15,4,Math.max(4,H-h-4))+'px';
}
function inspect(e){
  const [x,y]=pos(e);
  // Hidden sensors must not intercept pointer selection.
  hover=hit(x,y);const c=cells[hover];
  const target=focusEnabled&&!over&&c&&c.open&&c.n>0&&!c.mine?hover:-1;
  queueFocus(target);showTip(c,x,y);draw();
}
cv.addEventListener('pointerdown',e=>{
  if(e.button===2)return;
  cancelPending();hideTip();down={x:e.clientX,y:e.clientY,yaw,pitch,moved:false};cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';
});
cv.addEventListener('pointermove',e=>{
  if(down){
    const dx=e.clientX-down.x,dy=e.clientY-down.y;
    if(Math.hypot(dx,dy)>5)down.moved=true;
    if(down.moved){yaw=down.yaw+dx*.012;pitch=down.pitch+dy*.012;clearFocus(true);draw()}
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
$('hints').classList.add('active');$('hints').onclick=()=>{
  hintsEnabled=!hintsEnabled;hideTip();
  if(!hintsEnabled)cells.forEach(c=>c.confirmed=false);else if(!over||won)recompute();
  $('hints').classList.toggle('active',hintsEnabled);$('hints').textContent=hintsEnabled?'Hints on':'Hints off';$('hints').setAttribute('aria-pressed',String(hintsEnabled));update();draw();
};
function turn(a,b){yaw+=a;pitch+=b;clearFocus(true);draw()}
$('left').onclick=()=>turn(-Math.PI/4,0);$('right').onclick=()=>turn(Math.PI/4,0);$('up').onclick=()=>turn(0,Math.PI/4);$('down').onclick=()=>turn(0,-Math.PI/4);$('reset').onclick=()=>{yaw=.65;pitch=.48;clearFocus(true);draw()};$('layer').onchange=e=>{layer=Number(e.target.value);clearFocus(true);draw()};
reset();resize();if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(cv);
