import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {TreeSimulation,treeView,windSequence} from 'living-forest';
import {assignSpecimens} from '../forest/branch.js';
import {crownMotion} from '../forest/crown.js';
import {sampledContacts} from '../lib/leaf-stream.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {surfaceAudit} from '../lib/surface-audit.js';

test('A full crown keeps its original leaves and transfers precise contact between neighbourhoods',()=>{
  const sim=new TreeSimulation({wind:10,heading:-24});
  for(let k=0;k<138;k++)sim.step();
  const g=placeLeaves(sim),control=g.userData.contact;
  assignSpecimens(sim,g);
  const attrs=g.attributes,wind=windSequence(sim);
  const camera=new PerspectiveCamera(39,16/9,.01,100),group=new Group();
  group.position.set(7,2,-6);group.rotation.y=.4;
  const motion=crownMotion(sim,g,{budget:72}),stats=motion.stats;
  control.update(sim);
  const stream=sampledContacts(sim,control,motion);
  motion.reset();motion.update(camera,group,13808);
  const original=attrs.curvature.array.slice(),source=attrs.sourceId.array;
  const end=sim.nodes[control.blades[14200].node].end;
  assert.equal(source.length,42438);
  assert.ok(source.every((v,i)=>v===i));
  assert.equal(stats.count,72);
  assert.equal(stats.weight,1);
  let peakStep=0,contacts=0;
  function next(focus){
    const prev=stats.weight;
    wind.advance(1/60);motion.restore();stream.update(sim);
    motion.update(camera,group,focus);
    assert.ok(stats.count<=72);
    peakStep=Math.max(peakStep,Math.abs(prev-stats.weight));
  }
  for(let frame=0;frame<32;frame++){
    next(13808);
    if(motion.hasContact(13805,13808))contacts++;
    assert.equal(surfaceAudit(sim,g,{ids:[13805,13808],laminaOnly:true}).hits,0);
  }
  assert.ok(contacts>0);
  assert.ok(original.reduce((count,v,i)=>count+Number(v!==attrs.curvature.array[i]),0)>42000);
  camera.position.set(100,100,100);camera.lookAt(0,0,0);
  for(let frame=0;frame<26;frame++)next();
  assert.equal(stats.count,0);
  assert.equal(stats.weight,0);
  assert.equal(motion.hasContact(13805,13808),false);
  for(let frame=0;frame<38;frame++){
    const center=group.localToWorld(end.clone());
    camera.position.copy(center).add(new Vector3(.03,-.16,-.32));
    camera.lookAt(center);
    next();
  }
  assert.ok(stats.count>0&&stats.weight>0);
  for(let frame=0;frame<30;frame++)next(14200);
  assert.equal(stats.focus,14200);
  assert.equal(stats.weight,1);
  assert.ok(peakStep<.17);
  assert.ok(attrs.hinge.array.every(Number.isFinite));
  assert.ok(attrs.curvature.array.every(Number.isFinite));
  assert.ok(attrs.windTwist.array.every(Number.isFinite));
  assert.equal(g.instanceCount,42438);
  stream.dispose();motion.dispose();g.dispose();
  assert.equal(stats.count,0);
});

test('Invalid full crown options fail before allocating a renderer',()=>{
  for(const crown of [{budget:1},{budget:2.1},{friction:-1},{friction:Infinity}]){
    assert.throws(()=>treeView(null,{crown}),RangeError);
  }
  assert.throws(()=>treeView(null,{study:{},crown:true}),/whole crown/);
});
