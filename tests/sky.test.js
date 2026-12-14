import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3,MeshStandardMaterial,ShaderLib} from 'three';
import {forestLight,lightingPresets,lightRanges} from 'living-forest';

test('All seven Cloud Lab rigs use the original angles, direct light and sky terms',()=>{
  const light=forestLight();
  const [sun,target,sky,dome]=light.group.children;
  assert.equal(light.settings.lighting,'gold');
  const angles={alpine:[73,38],silver:[-11,12.4],dawn:[-54,7],gold:[56,13],ember:[-19,2],storm:[32,9],moon:[21,11.5]};
  assert.deepEqual(Object.keys(lightingPresets),Object.keys(angles));
  const u=dome.material.uniforms;
  for(const [id,p] of Object.entries(lightingPresets)){
    light.configure({lighting:id});
    const {bearing,elevation}=light.settings;
    assert.deepEqual([bearing,elevation],angles[id]);
    const ray=sun.position.clone().sub(target.position).normalize();
    assert.ok(Math.abs(Math.atan2(ray.x,ray.z)*180/Math.PI-bearing)<1e-8);
    assert.ok(Math.abs(Math.asin(ray.y)*180/Math.PI-elevation)<1e-8);
    assert.deepEqual(sun.color.toArray(),p.direct);
    assert.deepEqual(sky.color.toArray(),p.sky);
    assert.deepEqual(u.lfZenith.value.toArray(),p.zenith);
    assert.deepEqual(u.lfHorizon.value.toArray(),p.horizon);
    assert.deepEqual(u.lfBelow.value.toArray(),p.below);
    assert.equal(u.lfHaze.value,p.mist);
    assert.equal(u.lfHalo.value,p.halo);
    assert.equal(u.lfShadow.value,sun.shadow.matrix);
  }
  assert.equal(dome.material.fragmentShader.includes('sampler3D'),false);
  light.dispose();
});

test('Control changes are atomic and independent across hosts. Positioning follows a translated tree.',()=>{
  const a=forestLight({lighting:'dawn',resolution:1024,span:12});
  const b=forestLight({lighting:'silver'});
  const [key,target]=a.group.children;
  const dir=key.position.clone().sub(target.position).normalize();
  const t=new Vector3(100,1,-60);
  a.setTarget(t);
  assert.deepEqual(target.position.toArray(),t.toArray());
  assert.ok(Math.abs(key.position.distanceTo(t)-30)<1e-8);
  assert.ok(key.position.clone().sub(t).normalize().distanceTo(dir)<1e-10);
  assert.equal(key.shadow.mapSize.width,1024);
  assert.equal(key.shadow.camera.left,-12);
  const old=a.settings;
  assert.throws(()=>a.configure({exposure:1,haze:NaN}),TypeError);
  assert.throws(()=>a.configure({lighting:'invalid'}),RangeError);
  assert.throws(()=>a.configure({density:1}),TypeError);
  assert.throws(()=>forestLight({span:0}),RangeError);
  assert.equal(a.settings,old);
  for(const [name,[min,max]] of Object.entries(lightRanges)){
    a.configure({[name]:min-1});
    assert.equal(a.settings[name],min);
    a.configure({[name]:max+1});
    assert.equal(a.settings[name],max);
  }
  a.reset();
  assert.equal(a.settings.lighting,'gold');
  assert.equal(b.settings.lighting,'silver');
  a.dispose();b.dispose();
});

test('A supplied ground material keeps its shader hook. Detaching a light releases its owned resources once.',()=>{
  const light=forestLight({lighting:'moon'});
  const scene=new Scene(),ground=new MeshStandardMaterial();
  scene.add(light.group);
  let builds=0,freed=0;
  ground.onBeforeCompile=()=>builds++;
  light.applyTo(ground);
  const shader={fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
  ground.onBeforeCompile(shader);
  assert.equal(builds,1);
  assert.ok(shader.fragmentShader.includes('lfAir('));
  assert.equal(shader.uniforms.lfEnabled.value,true);
  light.enabled=false;
  assert.ok(!light.group.visible&&!shader.uniforms.lfEnabled.value);
  light.enabled=true;
  light.configure({exposure:1.25,scattering:.75,elevation:-12,rays:0});
  assert.equal(shader.uniforms.lfExposure.value,1.25);
  assert.equal(shader.uniforms.lfDirect.value.length(),0);
  const dome=light.group.children.at(-1);
  for(const obj of [dome.material,dome.geometry])obj.addEventListener('dispose',()=>freed++);
  light.dispose();light.dispose();
  assert.equal(freed,2);
  assert.ok(!light.group.parent&&!shader.uniforms.lfEnabled.value);
  assert.throws(()=>light.configure({haze:0}),/disposed/);
  ground.dispose();
});
