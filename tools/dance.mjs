// Compare hinge motion and geometric intersections for the close-up on branch 572.
// Pass an unpacked earlier npm package as the second argument to replay its solver.
import {foldedSurfaces,laminaMasks} from '../lib/surface-audit.js';
import {Vector3} from '../lib/three.core.min.js';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
const frames=Number(process.argv[2]||600);
if(!Number.isInteger(frames)||frames<2)throw Error('At least two frames required');
const root=process.argv[3]?pathToFileURL(resolve(process.argv[3])+'/'):new URL('../',import.meta.url);
const {version}=JSON.parse(readFileSync(new URL('package.json',root)));
const {TreeSimulation,windSequence}=await import(new URL('forest/simulation.js',root));
const {branchStudy}=await import(new URL('forest/branch.js',root));
const tree=new TreeSimulation({wind:10,heading:-24});
for(let i=0;i<138;i++)tree.step();
const wind=windSequence(tree),study=branchStudy(tree,572);
const g=study.geometry,{sourceId,hinge}=g.attributes;
const sources=[13805,13808],ids=sources.map(id=>sourceId.array.indexOf(id));
if(ids.includes(-1))throw Error('Missing leaf');
const poses=process.argv[4]?[]:null;
const last=hinge.array.slice(),velocity=new Float64Array(g.instanceCount);
const deg=180/Math.PI,round=x=>+x.toFixed(5);
function stats(a){
  a.sort((x,y)=>x-y);
  const q=p=>round(a[Math.ceil(a.length*p)-1]);
  return {median:q(.5),p95:q(.95),p99:q(.99),max:q(1)};
}
// Follow the same opaque texel at each blade tip in world space. Interpolate
// its actual triangle, including twist and bend, independently of the solver.
const masks=laminaMasks(tree.species,true);
function tipWeights(id){
  const m=masks[g.attributes.folio.getX(id)],pixel=m.indexOf(1);
  const y=1-((pixel>>10)+.5)/1024,x=((pixel&1023)+.5)/512;
  if(pixel<0||y<=.62)throw Error('No material at the apex');
  const i=6+Math.floor(x),u=x%1,v=(y-.62)/.38;
  return u+v>1?[[i+1,1-v],[i+4,u+v-1],[i+3,1-u]]:[[i,1-u-v],[i+1,u],[i+3,v]];
}
const tips=ids.map(tipWeights),paths=ids.map(()=>[]),vertex=new Vector3();
function motion(path){
  const differences=[],travel=[];
  for(let i=2;i<path.length;i++){
    differences.push(path[i].clone().addScaledVector(path[i-1],-2).add(path[i-2]).length()*1000);
    if(i>=30)travel.push(1000*path[i].distanceTo(path[i-30]));
  }
  return {tipSecondDifferenceMm:differences.length?stats(differences):null,
    halfSecondTravelMm:travel.length?stats(travel):null};
}
const deltas=ids.map(()=>[]),changes=ids.map(()=>[]),all=[],timing=[],branch=[],trace=[];
let pairCrossings=0;
for(let frame=0;frame<frames;frame++){
  wind.advance(1/60);study.update();
  timing.push(study.stats.surfaceMs);
  if(poses)poses.push(ids.flatMap(i=>[hinge.getX(i),hinge.getY(i),
    g.attributes.windTwist.getX(i),g.attributes.curvature.getX(i)]));
  for(let i=0;i<g.instanceCount;i++){
    const d=(hinge.getX(i)-last[2*i])*deg;
    const change=Math.abs(d-velocity[i]);
    if(frame)all.push(change);
    const k=ids.indexOf(i);
    if(k>=0){
      if(frame)changes[k].push(change);
      deltas[k].push(Math.abs(d));
    }
    last[2*i]=hinge.getX(i);
    velocity[i]=d;
  }
  if(frame>=536&&frame<=547)trace.push([frame,...ids.map(i=>round(velocity[i]))]);
  const {vertices}=foldedSurfaces(tree,g,ids,false);
  tips.forEach((weights,k)=>{
    const point=new Vector3();
    for(const [index,w] of weights)point.addScaledVector(vertex.fromArray(vertices,k*36+3*index),w);
    paths[k].push(point);
  });
  pairCrossings+=study.audit('surface',false,ids).hits;
  if(frame%6===0)branch.push(study.audit('surface').hits);
}
const pair=sources.map((id,k)=>({id,peakFrame:changes[k].indexOf(changes[k].reduce((a,b)=>Math.max(a,b)))+1,
  absStepDegrees:stats(deltas[k]),absSecondDifferenceDegrees:stats(changes[k]),...motion(paths[k])}));
const count=branch.reduce((s,n)=>s+n,0);
console.log(JSON.stringify({version,branch:study.branch,seed:tree.seed,leaves:g.instanceCount,frames,hz:60,
  pairCrossings,pair,branchSamples:branch.length,branchCrossings:count,branchMean:round(count/branch.length),
  allSecondDifferencesDegrees:stats(all),surfaceMs:stats(timing),frameAndStepsDegrees:trace},null,2));
if(poses)writeFileSync(process.argv[4],JSON.stringify({version,sources,poses})+'\n',{flag:'wx'});
study.dispose();
