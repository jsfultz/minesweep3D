const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const nodes=new Map(),events={},frames=[];
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{})});
function el(id){if(!nodes.has(id))nodes.set(id,{style:{},classList:{add(){},toggle(){}},setAttribute(){},addEventListener(k,fn){events[k]=fn},getContext(){return ctx},getBoundingClientRect(){return {width:900,height:650,left:0,top:0}},setPointerCapture(){}});return nodes.get(id)}
let now=0;const context=vm.createContext({console,document:{getElementById:el},window:{matchMedia:()=>({matches:false}),devicePixelRatio:1},performance:{now:()=>now},requestAnimationFrame:fn=>{frames.push(fn);return frames.length},setTimeout,clearTimeout,solveMines:require('../deduction.js')});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'..','game.js'),'utf8'),context);
const run=s=>vm.runInContext(s,context),tick=(ms=16)=>{now+=ms;const batch=frames.splice(0);batch.forEach(fn=>fn())};
(async()=>{
 tick();assert.equal(run('TOTAL'),1000);assert.equal(run('M'),80);assert.equal(run('adjacency[555].length'),26);assert.equal(run('adjacency[0].length'),7);
 run('action(555,false)');tick();
 assert.equal(run('cells.filter(c=>c.mine).length'),80);
 assert(run('cells[555].open&&cells[555].n===0&&adjacency[555].every(i=>cells[i].open)'));
 assert(run('cells.every(c=>!c.flag)'));
 await new Promise(r=>setTimeout(r,100));tick();
 assert(run('frontier.size>0&&risks.size>0'));
 assert(run('cells.filter(c=>!c.open&&!frontier.has(c.i)).every(c=>riskColor(c.i)===neutral)'));
 const f=run('cells.find(c=>!c.open).i');const gen=run('heatGeneration');run('action('+f+',true)');tick();
 assert(run('cells['+f+'].flag'));assert.equal(run('heatGeneration'),gen);run('action('+f+',true)');
 const target=run('cells.find(c=>c.open&&c.n>0).i');run('setFocus('+target+')');tick(200);assert(run('weights['+target+']>0&&weights['+target+']<1'));tick(220);assert.equal(run('weights['+target+']'),1);
 const scene=run('sceneCache');run('clearFocus()');tick(420);assert.equal(run('sceneCache'),scene);assert(run('weights.every(x=>x===0)'));
 el('heat').onclick();tick();assert(run('!heatEnabled&&risks.size===0'));assert(el('heat-legend').hidden);
 el('heat').onclick();tick();assert(run('heatEnabled'));
 el('layer').onchange({target:{value:'9'}});tick();assert(run('faces.every(f=>f.c.y===9)'));
 const old=run('scale');el('zoom-in').onclick();tick();assert(run('scale')>old);el('reset').onclick();tick();assert.equal(run('zoom'),1);
 el('new').onclick();tick();assert(run('!started&&!over&&cells.every(c=>!c.flag&&!c.open)&&layer===-1&&risks.size===0'));
 run('action(555,false)');tick();run('action(cells.find(c=>c.mine).i,false)');tick();assert(run('over&&!won&&cells.every(c=>!c.flag)'));
 el('new').onclick();tick();
 console.log('Game checks passed: 1000 cells, first reveal, flood, flags, heat, cache, focus, layer, zoom, reset and loss.');
})().catch(e=>{console.error(e);process.exitCode=1});
