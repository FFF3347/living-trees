import * as T from '../lib/three.core.min.js';
import {rng} from '../lib/tree.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {LeafContacts} from '../lib/leaf-contact.js';
import {surfaceAudit,bladeSection} from '../lib/surface-audit.js';
import {BladeSurfaceSolver} from './blade-physics.js';

// Preserve the same positions, phyllotaxy, shelter and colour on an isolated
// branch as on its parent tree. Never re-roll the random stream on a subset.
export function assignSpecimens(tree,g){
  if(tree.species!=='maple')return;
  const rand=rng(tree.seed+8161);
  const ids=Float32Array.from({length:g.instanceCount},()=>Math.floor(rand()*16));
  if(g.userData.focus)ids[g.userData.focus.index]=5;
  g.setAttribute('folio',new T.InstancedBufferAttribute(ids,1));
}

export function branchStudy(tree,branch,{friction=.42}={}){
  const start=tree.branches[branch]?.[0];
  if(!start||!Number.isInteger(branch)||!start.order)throw new RangeError('Select a non-trunk branch');
  if(!Number.isFinite(friction)||friction<0)throw new RangeError('Expected nonnegative friction');
  const axes=new Set([branch]);
  for(const c of tree.branches)if(axes.has(c[0].parent?.branch))axes.add(c[0].branch);
  const g=placeLeaves(tree);
  assignSpecimens(tree,g);
  const ids=[];
  for(const b of g.userData.contact.blades)if(axes.has(tree.nodes[b.node].branch))ids.push(b.id);
  const n=ids.length;
  if(!n)throw new RangeError('Branch has no blades');
  for(const [name,a] of Object.entries(g.attributes)){
    const size=a.itemSize,buf=new Float32Array(size*n);
    for(let j=0;j<n;j++)for(let k=0;k<size;k++)buf[size*j+k]=a.array[size*ids[j]+k];
    g.setAttribute(name,new T.InstancedBufferAttribute(buf,size));
  }
  g.instanceCount=n;
  g.setAttribute('sourceId',new T.InstancedBufferAttribute(Float32Array.from(ids),1));
  g.setAttribute('curvature',new T.InstancedBufferAttribute(new Float32Array(n),1));
  const focus=g.userData.focus;
  g.userData.focus=focus&&ids.includes(focus.index)?{...focus,index:ids.indexOf(focus.index)}:null;
  const attr=g.attributes;
  const arrays=Object.fromEntries(Object.entries(attr).map(([name,a])=>[name,a.array]));
  const control=new LeafContacts(arrays);
  const contact=g.userData.contact=new LeafContacts(arrays);
  for(const model of [control,contact])for(const b of model.blades)b.sourceId=ids[b.id];
  for(const key of ['hinge','windTwist','curvature'])attr[key].setUsage(T.DynamicDrawUsage);
  const solver=new BladeSurfaceSolver(tree,g,friction);
  let mode='surface',time=-Infinity,settings,disposed=false;
  const stats={controlMs:0,surfaceMs:0,contacts:0,sliding:0,friction:0};
  function select(value){
    if(disposed)throw Error('Study disposed');
    if(value!=='surface'&&value!=='disk')throw new RangeError('Expected surface or disk');
    mode=value;
    const src=mode==='disk'?control:solver;
    arrays.hinge.set(src.flex);arrays.windTwist.set(src.twist);
    if(mode==='disk')arrays.curvature.fill(0);
    else arrays.curvature.set(solver.bend);
    for(const b of contact.blades){
      b.angle=arrays.hinge[2*b.id];b.twist=arrays.windTwist[b.id];
      contact.refreshBlade(tree,b.id);
    }
    contact.flex.set(arrays.hinge);contact.twist.set(arrays.windTwist);
    contact.pairs=mode==='disk'?control.pairs:solver.contacts;
    for(const key of ['hinge','windTwist','curvature'])attr[key].needsUpdate=true;
  }
  function update(){
    if(disposed)throw Error('Study disposed');
    if(tree.time===time&&settings===tree.settings)return;
    const t=performance.now();
    control.update(tree);
    const s=performance.now();
    solver.step(tree,tree.time-time);
    stats.controlMs=s-t;stats.surfaceMs=performance.now()-s;
    stats.contacts=solver.contacts;stats.sliding=solver.sliding;stats.friction=solver.drag;
    time=tree.time;settings=tree.settings;
    select(mode);
  }
  function validate(i,j){
    if(disposed)throw Error('Study disposed');
    if(!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<0||i>=n||j>=n)throw RangeError('Expected local leaf indices');
  }
  function hasContact(i,j){
    validate(i,j);
    return i!==j&&solver.hasContact(i,j);
  }
  // Read-only snapshots. Never expose the solver's reusable scratch vectors.
  function contactAt(i,j){
    if(!hasContact(i,j))return null;
    const m=solver.history.get(Math.min(i,j)*n+Math.max(i,j));
    return {point:m.point.clone(),normal:m.normal.clone().multiplyScalar(i<j?1:-1),sliding:m.sliding};
  }
  function sampleLeaf(i){
    validate(i,i);
    const b=solver.blades[i];
    if(!b.active)return null;
    return {sourceId:b.sourceId,node:b.node,angle:b.theta,target:b.free,curve:b.curve,twist:b.roll,
      vertices:solver.vertices.slice(36*i,36*(i+1))};
  }
  function section(sample,normal,offset){
    if(disposed)throw Error('Study disposed');
    const i=ids.indexOf(sample.sourceId);
    if(i<0)throw RangeError('Sample does not belong to the study');
    return bladeSection(sample.vertices,solver.tiles[i],normal,offset,sample.subdivisions);
  }
  function audit(value=mode,collect=false,ids=null){
    if(disposed)throw Error('Study disposed');
    const prior=mode;
    if(prior!==value)select(value);
    try{return surfaceAudit(tree,g,{laminaOnly:true,collect,ids});}
    finally{if(prior!==value)select(prior);}
  }
  update();
  return {tree,branch,geometry:g,axes,stats,update,select,hasContact,contactAt,sampleLeaf,section,audit,get mode(){return mode;},
    dispose(){if(disposed)return;disposed=true;solver.clear();g.dispose();}};
}
