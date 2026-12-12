import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from '../lib/three.core.min.js';
import {TreeSimulation, species} from '../lib/tree.js';
import {spanGap,pairGap} from '../lib/contact.js';

function segment(a,b,r=.1){
  const start=new Vector3(...a),end=new Vector3(...b);
  return {parent:{end:start},end,vector:end.clone().sub(start),thickness:1,r0:r,r1:r};
}
function near(a,b,epsilon=1e-8){
  assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b);
}
test('Finite capsule contact handles endpoints, parallel spans, crossings and tangency',()=>{
  const line=segment([0,0,0],[0,2,0]);
  const parallel=segment([1,.2,0],[1,1,0]);
  const crossing=segment([1,1,0],[-1,1,0]);
  const end=segment([0,3,0],[1,3,0]);
  near(pairGap(line,parallel),.8);
  near(pairGap(line,crossing),-.2);
  near(pairGap(end,line),.8);
  near(pairGap(line,end),.8);
  near(spanGap(new Vector3(.2048,1,0),line,.1),0);
  assert.ok(spanGap(new Vector3(0,-.9,0),line,.1)>.68);
});
test('A moving tether stays attached, clears the trunk and registers real impacts on every species',()=>{
  for(const kind of Object.keys(species)){
    const sim=new TreeSimulation({species:kind,payload:2.5,wind:3,turbulence:0});
    const rope=sim.contacts;
    sim.step();
    const initial=rope.anchor.clone();
    rope.strike();
    let count=0;
    for(let i=0;i<84;i++){
      if(i===18)sim.gust(9);
      sim.step(1/30);
      assert.ok(rope.active);
      if(rope.hit)count++;
      near(rope.ball.distanceTo(rope.anchor),rope.tether,5e-5);
      const pivot=rope.anchor.clone();
      near(pivot.distanceTo(rope.anchorPose()),0);
      assert.ok(rope.ball.y>=rope.radius);
      for(const span of rope.pool){
        assert.ok(spanGap(rope.ball,span,rope.radius)>-.0005);
      }
    }
    assert.ok(initial.distanceTo(rope.anchor)>1e-5);
    assert.ok(count>0,kind+' never contacted the stem');
  }
});
test('The sleeve detaches during juvenile growth and remounts on the same span',()=>{
  const sim=new TreeSimulation({payload:4});
  sim.step();
  const c=sim.contacts,arm=c.arm;
  assert.ok(c.active);
  sim.configure({age:.12}).step();
  assert.ok(!c.active);
  sim.configure({age:1}).step();
  assert.ok(c.active&&c.arm===arm);
  sim.configure({payload:0}).step();
  assert.ok(!c.active);
});
test('The load affects bending at the support and the root',()=>{
  const params={wind:0,gravity:9.81};
  const a=new TreeSimulation({...params,payload:0}),b=new TreeSimulation({...params,payload:7});
  for(let i=0;i<43;i++){a.step();b.step();}
  assert.ok(b.contacts.arm.end.distanceTo(a.contacts.arm.end)>1e-7);
  assert.ok(Math.abs(a.baseStress-b.baseStress)>1);
  assert.ok(b.nodes[0].force.y<a.nodes[0].force.y);
});
test('Internal contact forces cancel at the root and are active during a gust',()=>{
  const sim=new TreeSimulation({wind:8});
  sim.gust(17);
  let pairs=0;
  for(let i=0;i<66;i++){
    sim.step();
    pairs=Math.max(pairs,sim.contacts.pairs);
    if(sim.contacts.floor===0)near(sim.nodes[0].force.y,-sim.mass*sim.settings.gravity,.001);
  }
  assert.ok(pairs>0);
});
