import test from 'node:test';
import assert from 'node:assert/strict';
import {flightPose,period,opening} from '../lib/canopy-flight.js';
import {TreeSimulation} from '../lib/tree.js';
import {Vector3} from '../lib/three.core.min.js';

test('Continuous camera motion and matching loop tangents in both orientations',()=>{
  for(const aspect of [16/9,9/19.5]){
    const at=t=>flightPose(t,aspect);
    const dt=.0001, zero=at(0);
    assert.deepEqual(at(period),zero);
    for(const key of ['eye','target']){
      const before=zero[key].clone().sub(at(-dt)[key]).divideScalar(dt);
      const after=at(dt)[key].sub(zero[key]).divideScalar(dt);
      assert.ok(before.distanceTo(after)<.005);
    }
    let prev=zero.eye;
    for(let i=1;i<=period*60;i++){
      const {eye,focus,bank,fov}=at(i/60);
      assert.ok(eye.distanceTo(prev)>1e-6 && eye.distanceTo(prev)<.4);
      assert.ok(focus>1 && Number.isFinite(bank) && fov>20 && fov<90);
      prev=eye;
    }
  }
});

test('The opening shot clears every woody span on the animated default tree',()=>{
  const tree=new TreeSimulation({wind:10,heading:-24});
  const delta=new Vector3(),p=new Vector3();
  for(let i=0;i<138;i++)tree.step();
  let gap=Infinity;
  for(let f=0;f<Math.round(opening*30);f++){
    if(f===0||f===125||f===194)tree.gust(10);
    tree.step();tree.step();
    const {eye}=flightPose(f/30,16/9,tree);
    for(const n of tree.nodes){
      const u=Math.min(1,Math.max(0,delta.subVectors(n.end,eye).dot(n.vector)/Math.max(1e-15,n.vector.lengthSq())));
      gap=Math.min(gap,p.copy(n.end).addScaledVector(n.vector,-u).distanceTo(eye)-n.r0);
    }
  }
  assert.ok(gap>.1,'Minimum wood clearance in metres was '+gap);
});
