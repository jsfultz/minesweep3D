const assert=require('node:assert/strict'),solve=require('../deduction.js');
let seed=123456789;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32};
const N=5,A=Array.from({length:125},(_,i)=>{
 let x=i%5,y=(i/5|0)%5,z=i/25|0;
 return Array.from({length:125},(_,k)=>k).filter(j=>i!==j&&Math.abs(x-j%5)<=1&&Math.abs(y-(j/5|0)%5)<=1&&Math.abs(z-(j/25|0))<=1)
});
let exact=0,approx=0,max=0,proofCount=0;
for(let t=0;t<24;t++){
 const first=random()*125|0,safe=new Set([first,...A[first]]),pool=Array.from({length:125},(_,i)=>i).filter(i=>!safe.has(i)),mines=new Set();
 while(mines.size<10)mines.add(pool.splice(random()*pool.length|0,1)[0]);
 const n=A.map(a=>a.filter(i=>mines.has(i)).length),v=Array(125).fill(null);
 function reveal(i){const q=[i];while(q.length){const j=q.pop();if(v[j]!==null||mines.has(j))continue;v[j]=n[j];if(!n[j])q.push(...A[j])}}
 reveal(first);
 for(let step=0;step<6;step++){
  let start=performance.now(),r=solve(v,A,10);max=Math.max(max,performance.now()-start);assert(r);
  for(let [i,p] of r.proven){assert.equal(p,Number(mines.has(i)));proofCount++}
  for(let [i,p] of r.probabilities)assert(p>=0&&p<=1&&Number.isFinite(p));
  if(r.exact){exact++;assert(Math.abs([...r.probabilities.values()].reduce((a,b)=>a+b,0)-10)<1e-6)}else approx++;
  const candidates=v.flatMap((val,i)=>val===null&&!mines.has(i)?[i]:[]);if(!candidates.length)break;reveal(candidates[random()*candidates.length|0]);
 }
}
console.log({exact,approx,maxMillis:max,proofCount});
// Random tiny constraint systems, compare to brute force
for(let t=0;t<120;t++){
 const size=10,actual=Array.from({length:size},()=>random()<.25?1:0),total=actual.reduce((a,b)=>a+b,0);
 const adj=Array.from({length:size},(_,i)=>Array.from({length:size},(_,j)=>j).filter(j=>i!==j&&random()<.45));
 const vis=actual.map((v,i)=>!v&&random()<.4?adj[i].reduce((s,j)=>s+actual[j],0):null);
 const u=vis.flatMap((v,i)=>v===null?[i]:[]),hits=Array(size).fill(0);let combos=0;
 for(let mask=0;mask<2**u.length;mask++){
  const a=Array(size).fill(0);u.forEach((id,j)=>a[id]=mask>>j&1);
  if(a.reduce((p,q)=>p+q,0)!==total||vis.some((n,i)=>n!==null&&adj[i].reduce((s,j)=>s+a[j],0)!==n))continue;
  combos++;a.forEach((b,i)=>hits[i]+=b)
 }
 const r=solve(vis,adj,total);assert(r&&r.exact&&combos);
 for(let i of u){assert(Math.abs(r.probabilities.get(i)-hits[i]/combos)<1e-9);if(r.proven.has(i))assert.equal(r.proven.get(i),hits[i]/combos)}
}
console.log('120 brute-force comparisons passed');

const fallback=solve([1,null,null,null],[[1,2,3],[],[],[]],1,0);assert(!fallback.exact);assert.equal(fallback.proven.size,0);assert([...fallback.probabilities.values()].every(p=>p>0&&p<1));console.log('Bounded fallback never promotes estimates to proofs');

// Larger 10³ boards; include a forced search cutoff and disconnected prior.
const bigN=10,bigA=Array.from({length:1000},(_,i)=>{
 const x=i%10,y=(i/10|0)%10,z=i/100|0,out=[];
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
  const j=x+a,k=y+b,l=z+c;
  if((a||b||c)&&j>=0&&j<10&&k>=0&&k<10&&l>=0&&l<10)out.push(j+10*k+100*l);
 }return out;
});
let bigExact=0,bigApprox=0,bigMax=0;
for(let t=0;t<16;t++){
 const first=random()*1000|0,safe=new Set([first,...bigA[first]]),pool=Array.from({length:1000},(_,i)=>i).filter(i=>!safe.has(i)),mines=new Set();
 while(mines.size<80)mines.add(pool.splice(random()*pool.length|0,1)[0]);
 const n=bigA.map(a=>a.filter(i=>mines.has(i)).length),v=Array(1000).fill(null);
 function reveal(i){const q=[i];while(q.length){const j=q.pop();if(v[j]!==null||mines.has(j))continue;v[j]=n[j];if(!n[j])q.push(...bigA[j])}}
 reveal(first);
 for(let step=0;step<4;step++){
  const start=performance.now(),r=solve(v,bigA,80,75000,180);bigMax=Math.max(bigMax,performance.now()-start);assert(r);
  for(const [i,p] of r.proven)assert.equal(p,Number(mines.has(i)));
  for(const [i,p] of r.probabilities){assert.equal(v[i],null);assert(Number.isFinite(p)&&p>=0&&p<=1)}
  assert.equal(r.probabilities.size,v.filter(x=>x===null).length);
  if(r.exact){bigExact++;assert(Math.abs([...r.probabilities.values()].reduce((a,b)=>a+b,0)-80)<1e-6)}else bigApprox++;
  const candidates=v.flatMap((val,i)=>val===null&&!mines.has(i)?[i]:[]);if(!candidates.length)break;reveal(candidates[random()*candidates.length|0]);
 }
}
const blank=solve(Array(1000).fill(null),bigA,80,75000,180);
assert(blank.exact);assert(Math.abs(blank.probabilities.get(0)-.08)<1e-10);
console.log({bigExact,bigApprox,bigMaxMillis:bigMax});
