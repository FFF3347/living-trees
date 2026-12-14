import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {TreeSimulation} from 'living-forest';
import {canopyRail,canopyShot,canopyWeather,crosswind,firstBreeze} from '../crosswind.js';

test('The wide shot opens by default and keeps the previous cameras selectable',()=>{
  assert.equal(canopyShot(new URLSearchParams()),true);
  assert.equal(canopyShot(new URLSearchParams('flight=canopy&species=willow')),true);
  for(const query of ['flight=leaves','flight=branches','flight=wind','flight=classic','ground','slope']){
    assert.equal(canopyShot(new URLSearchParams(query)),false);
  }
});

test('Crosswind reverses in light air, includes quiet intervals and repeats after 30 seconds',()=>{
  let prev=firstBreeze,turns=0,quiet=0;
  for(let k=1;k<=1800;k++){
    const state=canopyWeather(k/60);
    assert.ok(Math.abs(state.wind-prev.wind)<.32);
    assert.ok(Math.abs(state.heading-prev.heading)<3);
    if(Math.sin(state.heading*Math.PI/180)*Math.sin(prev.heading*Math.PI/180)<0){
      assert.ok(state.wind<5);
      turns++;
    }
    if(state.wind<4)quiet++;
    prev=state;
  }
  assert.equal(turns,4);
  assert.ok(quiet>360);
  assert.deepEqual(prev,firstBreeze);
});

test('A travelling gust reaches the same articulated tree pose at 30 and 60 fps',()=>{
  const a=new TreeSimulation(firstBreeze),b=new TreeSimulation(firstBreeze);
  const left=crosswind(a),right=crosswind(b);
  for(let i=0;i<66;i++){
    left.advance(1/30);
    right.advance(1/60);right.advance(1/60);
  }
  assert.equal(a.pulseSpeed,13);
  assert.equal(left.time,right.time);
  for(const n of a.nodes){
    assert.ok(n.end.equals(b.nodes[n.id].end));
    assert.ok(n.frame.equals(b.nodes[n.id].frame));
  }
});

test('The lens moves continuously around a fixed target, even in portrait',()=>{
  for(const species of ['maple','birch','oak','willow']){
    const tree=new TreeSimulation({species,...firstBreeze});
    for(const aspect of [16/9,9/16]){
      const camera=new PerspectiveCamera(39,aspect,.022,350);
      const {target}=canopyRail(camera,0,tree),prev=camera.position.clone();
      for(let k=1;k<=1800;k++){
        const pose=canopyRail(camera,k/60,tree);
        assert.ok(pose.target.equals(target));
        assert.ok(camera.position.distanceTo(prev)<.048);
        assert.ok(camera.position.distanceTo(target)>17);
        assert.equal(pose.macro,0);
        prev.copy(camera.position);
      }
    }
  }
});
