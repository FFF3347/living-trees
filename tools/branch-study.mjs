// All measurements use the same 60 Hz poses. Run the measurement of
// intersections after each timed solve so the independent audit is excluded.
import {TreeSimulation,windSequence,branchStudy} from 'living-forest';
import {createHash} from 'node:crypto';
const frames=Number(process.argv[2]||1800),index=Number(process.argv[3]||572);
const friction=Number(process.argv[4]??.42),stride=Number(process.argv[5]||10);
const tree=new TreeSimulation({wind:10,heading:-24});
for(let i=0;i<138;i++)tree.step();
const study=branchStudy(tree,index,{friction}),weather=windSequence(tree);
const attrs=study.geometry.attributes,hash=createHash('sha256'),hits=[],disk=[],surface=[];
let prev=attrs.hinge.array.slice(),peakStep=0,peakBend=0,drag=0,sliding=0;
const counts=new Map();
for(let i=0;i<frames;i++){
  weather.advance(1/60);
  study.update();
  const state=study.stats;
  if(i>=Math.min(60,frames/3)){
    disk.push(state.controlMs);surface.push(state.surfaceMs);
  }
  for(const key of ['hinge','curvature','windTwist'])hash.update(attrs[key].array);
  for(let k=0;k<study.geometry.instanceCount;k++){
    const angle=attrs.hinge.array[2*k];
    peakStep=Math.max(peakStep,Math.abs(angle-prev[2*k]));
    peakBend=Math.max(peakBend,Math.abs(attrs.curvature.array[k]));
    if(!Number.isFinite(angle+attrs.curvature.array[k]+attrs.windTwist.array[k]))throw Error('Nonfinite blade');
  }
  prev.set(attrs.hinge.array);
  drag+=state.friction;sliding+=state.sliding;
  if(i%stride===0){
    const ref=study.audit('disk',true),next=study.audit('surface',true);
    for(const k of ref.pairs)if(!next.pairs.has(k))counts.set(k,(counts.get(k)||0)+1);
    hits.push([i,ref.hits,next.hits]);
  }
}
const sum=k=>hits.reduce((s,v)=>s+v[k],0);
function report(a){
  a.sort((x,y)=>x-y);
  const q=t=>+a[Math.ceil(t*a.length)-1].toFixed(3);
  return {median:q(.50),p95:q(.95),peak:q(1)};
}
const ids=attrs.sourceId.array;
const topPairs=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,count])=>{
  const a=k%1e6,b=Math.floor(k/1e6);
  return {a,b,source:[ids[a],ids[b]],samples:count};
});
const summary={branch:index,count:ids.length,frames,seed:tree.seed,friction,stride,
  samples:hits.length,diskPairs:sum(1),surfacePairs:sum(2),reduction:+(1-sum(2)/sum(1)).toFixed(4),
  timingsMs:{disk:report(disk),surface:report(surface)},peakStep,peakBend,sliding,drag,
  hash:hash.digest('hex'),topPairs,hits};
study.dispose();
console.log(JSON.stringify(summary,null,2));
