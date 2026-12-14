import {TreeSimulation,plantTree,windSequence,Terrain} from 'living-forest';
import {BladeSurfaceSolver} from '../forest/blade-physics.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {foldedSurfaces} from '../lib/surface-audit.js';
import {Vector3} from 'three';
import assert from 'node:assert/strict';

const opts={species:'willow',wind:10,heading:-24,seed:19};
const g=placeLeaves(new TreeSimulation(opts));
const state=g.userData.contact;
g.setAttribute('curvature',new g.attributes.windTwist.constructor(new Float32Array(g.instanceCount),1));
const ids=state.blades.filter(b=>b.node>=76&&b.node<=82).map(b=>b.id);
const summary=[];
for(const slope of [0,.25]){
  const surface=new Terrain({bounds:[-16,-16,16,16],columns:128,height:(x,z)=>slope*(x+.2*Math.sin(4*z))});
  const tree=slope?plantTree({surface,...opts}):new TreeSimulation(opts);
  const solver=new BladeSurfaceSolver(tree,g,.42,ids);
  const w=windSequence(tree),p=new Vector3(),q=new Vector3(),r=new Vector3();
  let min=Infinity,interior=Infinity,contacts=0,checked=0,match=0,tipMin=Infinity,tipTravel=0;
  const prev=tree.nodes[82].end.clone();
  for(let j=0;j<138;j++)tree.step();
  for(let k=0;k<360;k++){
    w.advance(1/60);
    solver.step(tree,k?1/60:Infinity);
    const tip=tree.nodes[82].end;
    if(k)tipTravel+=tip.distanceTo(prev);
    prev.copy(tip);
    tipMin=Math.min(tipMin,tip.y-surface.heightAt(tip.x,tip.z));
    for(let i=0;i<ids.length;i++){
      const id=ids[i],b=state.blades[id];
      b.angle=solver.flex[2*i];
      g.attributes.windTwist.array[id]=solver.twist[i];
      g.attributes.curvature.array[id]=solver.bend[i];
    }
    const v=foldedSurfaces(tree,g,ids).vertices;
    const gap=p=>p.y-surface.heightAt(p.x,p.z);
    for(let j=0;j<v.length;j+=3){
      p.fromArray(v,j);
      const d=gap(p);
      if(d<.016)contacts++;
      min=Math.min(min,d);
      checked++;
      match=Math.max(match,p.distanceTo(q.fromArray(solver.vertices,j)));
      if(j%9!==6&&j%36<27){
        q.fromArray(v,j+3);r.fromArray(v,j+9);
        interior=Math.min(interior,gap(p.add(q).add(r).divideScalar(3)));
        p.fromArray(v,j+12);
        interior=Math.min(interior,gap(p.add(q).add(r).divideScalar(3)));
      }
    }
  }
  summary.push({slope,blades:ids.length,steps:360,checked,contacts,min,interior,match,tipMin,tipTravel});
  assert.ok(match<1e-6&&min>=0&&interior>=0&&contacts>0);
}
console.log(JSON.stringify(summary,null,2));
