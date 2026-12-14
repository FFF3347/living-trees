import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {drift} from '../drift.js';
import {glint} from '../glint.js';
import {breezeWeather} from '../breeze.js';

test('Drift keeps the wide silhouette and brings each crown closer on a fixed lens',()=>{
  assert.deepEqual(drift.order,['maple','oak','birch','willow']);
  assert.equal(drift.order.length*drift.clip,28);
  assert.equal(drift.clouds,true);
  for(const [index,species] of drift.order.entries())for(const aspect of [16/9,9/16]){
    const tree={species,settings:{age:1}};
    const a=new PerspectiveCamera(32,aspect),b=a.clone();
    const offset=(index%2)*drift.clip;
    const near=drift.clip-offset;
    const close=drift.rail(a,near,tree),old=glint.rail(b,7,tree);
    const gain=old.focus/close.focus;
    assert.ok(gain>1.18&&gain<1.24);
    assert.equal(a.fov,b.fov);
    assert.ok(a.quaternion.angleTo(b.quaternion)<1e-7);
    drift.rail(a,offset,tree);
    glint.rail(b,offset*2,tree);
    assert.ok(a.position.distanceTo(b.position)<1e-9);
    drift.rail(a,0,tree);
    drift.rail(b,drift.seconds,tree);
    assert.ok(a.position.distanceTo(b.position)<1e-9&&a.quaternion.angleTo(b.quaternion)<1e-7);
    drift.rail(b,drift.seconds-1/60,tree);
    assert.ok(a.position.distanceTo(b.position)<.16*Math.max(1,1.54/aspect));
  }
});

test('The new shot clocks continue through the four cuts at the original wind strength',()=>{
  let tick=0;
  for(const species of drift.order){
    const tree={species,time:138/60,advance(dt,update){update();this.time+=dt;},
      configure(settings){assert.deepEqual(settings,breezeWeather(tick/60));}};
    const settings=drift.settings(new URLSearchParams(),species);
    assert.equal(settings.windRipple,glint.settings(new URLSearchParams(),species).windRipple);
    assert.equal(settings.wind,breezeWeather((tick-138)/60).wind);
    const driver=drift.weather(tree);
    for(let j=0;j<drift.clip*60;j++,tick++){
      assert.equal(driver.time,tick/60);
      assert.ok(Math.abs(drift.skyTime(tree)-(tick+138)/60)<1e-9);
      driver.advance(1/60);
    }
  }
  assert.equal(tick,1680);
});
