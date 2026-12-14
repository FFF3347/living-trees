import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PerspectiveCamera,Vector3} from 'three';
import {forestLight} from 'living-forest';
import {breeze,breezeOrder} from '../breeze.js';
import {sunlit} from '../sunlit.js';

test('Sunlit uses the Breeze mechanics and keeps turning through the backlit crowns',()=>{
  assert.equal(sunlit.settings,breeze.settings);
  assert.equal(sunlit.weather,breeze.weather);
  assert.equal(sunlit.clip*breezeOrder.length,22);
  const el=sunlit.light.elevation*Math.PI/180,b=sunlit.light.bearing*Math.PI/180;
  const sun=new Vector3(Math.sin(b)*Math.cos(el),Math.sin(el),Math.cos(b)*Math.cos(el));
  for(const species of breezeOrder){
    const camera=new PerspectiveCamera(32,16/9,.022,350);
    const tree={species,settings:{age:1}};
    let first,prev,angle=0,framed=0,nearest=Infinity,original=Infinity;
    for(let frame=0;frame<=60*sunlit.seconds;frame++){
      const t=frame/60,pose=sunlit.rail(camera,t,tree);
      const dir=pose.target.clone().sub(camera.position).setY(0).normalize();
      if(frame===0)first=camera.position.clone();
      else{
        const turning=dir.angleTo(prev);
        assert.ok(turning>.001&&turning<.005);
        angle+=turning;
      }
      prev=dir;
      if(frame<sunlit.clip*60){
        const p=sun.clone().transformDirection(camera.matrixWorldInverse);
        if(p.z<0){
          p.applyMatrix4(camera.projectionMatrix);
          if(Math.max(Math.abs(p.x),Math.abs(p.y))<1)framed++;
        }
        nearest=Math.min(nearest,pose.focus);
        original=Math.min(original,breeze.rail(camera.clone(),t,tree).focus);
      }
    }
    assert.ok(first.distanceTo(camera.position)<1e-9);
    assert.ok(Math.abs(angle-2*Math.PI)<1e-7);
    assert.ok(framed>=.8*60*sunlit.clip);
    assert.ok(nearest>7&&nearest<original*.6);
  }
});

test('Clouds use an independent clock and one owned texture per light',()=>{
  const cells=readFileSync(new URL('../forest/assets/cloud-cells.dat',import.meta.url));
  const sky=forestLight({lighting:'gold'}),dome=sky.group.children.at(-1).material;
  const state=sky.settings;
  assert.equal(sky.cloudy,false);
  assert.doesNotMatch(dome.fragmentShader,/sampler3D/);
  sky.setTime(2.75).setClouds(cells);
  assert.equal(sky.cloudy,true);
  assert.match(dome.fragmentShader,/sampler3D/);
  const tex=dome.uniforms.lfCells.value;
  let released=0;
  tex.addEventListener('dispose',()=>released++);
  assert.equal(tex.image.depth,96);
  assert.equal(dome.uniforms.lfSeconds.value,2.75);
  assert.throws(()=>sky.setTime(NaN),TypeError);
  assert.throws(()=>sky.setClouds(cells.subarray(0,8)),TypeError);
  assert.equal(sky.setClouds(cells).settings,state);
  assert.equal(dome.uniforms.lfCells.value,tex);
  assert.equal(released,0);
  sky.setClouds(null);
  assert.equal(released,1);
  assert.doesNotMatch(dome.fragmentShader,/sampler3D/);
  sky.setClouds(cells);
  dome.uniforms.lfCells.value.addEventListener('dispose',()=>released++);
  sky.dispose();
  sky.dispose();
  assert.equal(released,2);
  assert.throws(()=>sky.setClouds(cells),/disposed/);
});
