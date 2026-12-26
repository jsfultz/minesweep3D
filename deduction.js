// Constraint solver for the visible board. No hidden mine locations are inputs.
(function(root){
  'use strict';
  function solve(visible, adjacency, totalMines, maxNodes=150000, maxMillis=Infinity){
    const deadline=Date.now()+maxMillis;
    let comparisons=0;
    const known=new Map(), unknown=[];
    visible.forEach((n,i)=>{if(n===null)unknown.push(i)});
    const original=visible.flatMap((n,i)=>n===null?[]:[{ids:adjacency[i].filter(j=>visible[j]===null),k:n}]);
    original.push({ids:unknown,k:totalMines});
    const normalize=c=>{
      let k=c.k; const ids=[];
      for(const i of c.ids){if(known.has(i))k-=known.get(i);else ids.push(i)}
      return {ids:ids.sort((a,b)=>a-b),k};
    };
    // Sound unit and subset deductions. Flags are deliberately not constraints.
    let work=original.slice(), change=true;
    for(let pass=0; change&&pass<140&&Date.now()<deadline;pass++){
      change=false;const unique=new Map();
      for(const c of work){
        const d=normalize(c);
        if(d.k<0||d.k>d.ids.length) return null;
        if(!d.ids.length)continue;
        if(d.k===0||d.k===d.ids.length){
          for(const i of d.ids)if(!known.has(i)){known.set(i,d.k===0?0:1);change=true}
        }else{
          const key=d.ids.join(',');if(unique.has(key)&&unique.get(key).k!==d.k)return null;
          unique.set(key,d);
        }
      }
      work=[...unique.values()];
      if(change)continue;
      // Add differences A\B when B is a subset of A; bound auxiliary constraints.
      const base=work.slice();
      const sets=base.map(c=>new Set(c.ids));
      for(let a=0;a<base.length&&unique.size<400&&Date.now()<deadline&&comparisons<35000;a++){
        for(let b=0;b<base.length&&unique.size<400&&comparisons++<35000;b++){
          if(a===b||base[b].ids.length>=base[a].ids.length||!base[b].ids.every(i=>sets[a].has(i)))continue;
          const d={ids:base[a].ids.filter(i=>!sets[b].has(i)),k:base[a].k-base[b].k};
          if(d.k<0||d.k>d.ids.length)return null;
          const key=d.ids.join(',');
          if(unique.has(key)){if(unique.get(key).k!==d.k)return null;continue}
          unique.set(key,d);change=true;
          if(d.k===0||d.k===d.ids.length){
            for(const i of d.ids)known.set(i,d.k===0?0:1);
          }
        }
      }
      work=[...unique.values()];
    }
    const unresolved=unknown.filter(i=>!known.has(i));
    const constraints=original.map(normalize).filter(c=>c.ids.length);
    const probabilities=new Map(known);
    if(!unresolved.length)return {probabilities,proven:known,exact:true};
    // Cells with identical constraint memberships are exchangeable. Branch on the
    // number of mines in each group rather than on each individual cell.
    const membership=new Map(unresolved.map(i=>[i,[]]));
    constraints.forEach((c,j)=>c.ids.forEach(i=>membership.get(i).push(j)));
    const byKey=new Map();
    for(const i of unresolved){
      const js=membership.get(i),key=js.join(',');
      if(!byKey.has(key))byKey.set(key,{ids:[],js});
      byKey.get(key).ids.push(i);
    }
    const groups=[...byKey.values()].sort((a,b)=>b.js.length-a.js.length||a.ids.length-b.ids.length);
    const need=constraints.map(c=>c.k),left=constraints.map(c=>c.ids.length);
    const counts=groups.map(g=>{const n=g.ids.length,a=[1];for(let k=1;k<=Math.min(n,totalMines);k++)a.push(a[k-1]*(n-k+1)/k);return a});
    const values=new Array(groups.length), sums=groups.map(()=>0),mins=groups.map(g=>g.ids.length),maxs=groups.map(()=>0);
    let weightTotal=0,nodes=0,aborted=false;
    function visit(depth,weight){
      if(++nodes>maxNodes||(nodes%128===1&&Date.now()>=deadline)){aborted=true;return}
      if(depth===groups.length){
        if(need.some(k=>k!==0))return;
        weightTotal+=weight;
        for(let j=0;j<groups.length;j++){
          const k=values[j];sums[j]+=weight*k;mins[j]=Math.min(mins[j],k);maxs[j]=Math.max(maxs[j],k);
        }
        return;
      }
      const g=groups[depth],n=g.ids.length;let lo=0,hi=n;
      for(const j of g.js){left[j]-=n;lo=Math.max(lo,need[j]-left[j]);hi=Math.min(hi,need[j])}
      for(let k=lo;k<=hi&&!aborted;k++){
        values[depth]=k;for(const j of g.js)need[j]-=k;
        visit(depth+1,weight*counts[depth][k]);
        for(const j of g.js)need[j]+=k;
      }
      for(const j of g.js)left[j]+=n;
    }
    visit(0,1);
    if(!aborted){
      if(!weightTotal)return null;
      groups.forEach((g,j)=>{
        const p=sums[j]/(weightTotal*g.ids.length);
        for(const i of g.ids){
          if(mins[j]===g.ids.length){known.set(i,1);probabilities.set(i,1)}
          else if(maxs[j]===0){known.set(i,0);probabilities.set(i,0)}
          else probabilities.set(i,Math.min(1-1e-12,Math.max(1e-12,p)));
        }
      });
      return {probabilities,proven:known,exact:true};
    }
    // Bounded fallback: constraint-fitting estimates, never a source of proofs.
    const prior=(totalMines-[...known.values()].reduce((s,n)=>s+n,0))/unresolved.length;
    for(const i of unresolved)probabilities.set(i,prior);
    for(let iter=0;iter<24;iter++)for(const {ids,k} of constraints){
      const sum=ids.reduce((s,i)=>s+probabilities.get(i),0),delta=k-sum;
      const room=delta>=0?ids.length-sum:sum;
      if(room>1e-10)for(const i of ids){
        const p=probabilities.get(i);
        probabilities.set(i,Math.max(0,Math.min(1,p+delta*(delta>=0?1-p:p)/room)));
      }
    }
    for(const i of unresolved)probabilities.set(i,Math.min(.999,Math.max(.001,probabilities.get(i))));
    return {probabilities,proven:known,exact:false};
  }
  if(typeof module==='object'&&module.exports)module.exports=solve;
  else root.solveMines=solve;
})(typeof globalThis!=='undefined'?globalThis:this);
