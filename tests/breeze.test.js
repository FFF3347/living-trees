import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {TreeSimulation} from 'living-forest';
import {breeze,breezeOrder,breezeWeather} from '../breeze.js';

test('The four arcs form a continuous 360 degree turn with a moderate dolly toward the trunk',()=>{
  assert.equal(breeze.clip*breezeOrder.length,breeze.seconds);
  const camera=new PerspectiveCamera(32,16/9,.022,350);
  let last;
  for(const species of breezeOrder){
    const tree={species,settings:{age:1}};
    const sample=t=>{
      const pose=breeze.rail(camera,t,tree);
      return {dir:camera.position.clone().setY(0).normalize(),eye:camera.position.clone(),pose};
    };
    const start=sample(0),mid=sample(breeze.clip/2),end=sample(breeze.clip);
    if(last)assert.ok(start.dir.distanceTo(last.dir)<1e-10);
    assert.ok(Math.abs(start.dir.angleTo(end.dir)-Math.PI/2)<1e-10);
    assert.ok(mid.pose.focus>14&&mid.pose.focus<.82*start.pose.focus);
    assert.ok(mid.pose.target.y<start.pose.target.y);
    assert.ok(sample(breeze.seconds).eye.distanceTo(start.eye)<1e-10);
    last=end;
  }
});

test('Breeze leaves the original wood stiffness intact and never schedules a storm pulse',()=>{
  for(const kind of breezeOrder){
    const tree=new TreeSimulation({species:kind,...breeze.settings(new URLSearchParams(),kind)});
    assert.equal(tree.settings.trunkFlex,1);
    assert.equal(tree.settings.modulus,tree.profile.E);
    assert.equal(tree.settings.leafBreeze,1);
    const wind=breeze.weather(tree);
    let lo=Infinity,hi=0;
    for(let i=0;i<60*breeze.clip;i++){
      wind.advance(1/60);
      assert.equal(tree.pulseSpeed,0);
      assert.ok(tree.speed>7&&tree.speed<20);
      lo=Math.min(lo,tree.speed);
      hi=Math.max(hi,tree.speed);
    }
    assert.ok(hi-lo>2);
  }
  let previous=breezeWeather(0);
  for(let i=1;i<=60*breeze.seconds*2;i++){
    const next=breezeWeather(i/60);
    assert.ok(Math.abs(next.wind-previous.wind)<.07);
    assert.ok(Math.abs(next.heading-previous.heading)<.27);
    assert.ok(next.wind>9&&next.wind<17&&next.heading<0);
    previous=next;
  }
});
