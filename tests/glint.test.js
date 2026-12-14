import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3,MeshStandardMaterial} from 'three';
import {TreeSimulation,forestLight} from 'living-forest';
import {windState,orientInWind} from '../lib/orientation.js';
import {rippleAt} from '../lib/ripple.js';
import {breezeOrder} from '../breeze.js';
import {sunlit} from '../sunlit.js';
import {glint,glintTime} from '../glint.js';

test('Glint eases along the same rail and closes a lap without retiming the weather',()=>{
  assert.equal(glint.weather,sunlit.weather);
  assert.equal(glint.clip,14);
  for(const species of breezeOrder){
    const tree={species,settings:{age:1}},a=new PerspectiveCamera(32,16/9),b=a.clone();
    const start=glint.rail(a,0,tree);
    glint.rail(b,glint.seconds,tree);
    assert.ok(a.position.distanceTo(b.position)<1e-10&&a.quaternion.angleTo(b.quaternion)<1e-7);
    const near=glint.rail(a,7,tree);
    assert.ok(start.focus>near.focus*2);
    const offset=['maple','birch'].includes(species)?0:sunlit.clip;
    for(let frame=225;frame<615;frame++){
      const t=frame/60;
      assert.ok(Math.abs(60*(glintTime(t+1/60)-glintTime(t))-.6)<1e-10);
      glint.rail(a,t,tree);
      sunlit.rail(b,glintTime(t)-offset,tree);
      assert.ok(a.position.equals(b.position)&&a.fov===b.fov);
    }
  }
});

test('A travelling ripple bends neighbouring branches in sequence at unchanged reference wind',()=>{
  const tree=new TreeSimulation({species:'maple',wind:11,heading:-71,leafBreeze:1});
  const old=new TreeSimulation({species:'maple',wind:11,heading:-71,leafBreeze:1});
  assert.equal(tree.settings.windRipple,0);
  assert.throws(()=>tree.configure({windRipple:NaN}),/finite/);
  assert.equal(tree.configure({windRipple:2}).settings.windRipple,1);
  const n=tree.nodes.find(n=>n.leafCount);
  const blade={id:3,L:.16,normal:new Vector3(0,1,0)};
  const hinge=()=>orientInWind(n,blade,windState(tree));
  const active=hinge();
  tree.configure({windRipple:0});
  assert.notEqual(active,hinge());
  tree.configure({windRipple:1});
  assert.equal(active,hinge());
  for(let i=0;i<45;i++){
    old.advance(1/60);tree.advance(1/60);
    assert.equal(tree.speed,old.speed);
  }
  assert.ok(tree.nodes.some(n=>n.end.distanceTo(old.nodes[n.id].end)>.001));
  const near=new Vector3(0,4,0),far=new Vector3(1,4,0);
  let best=Infinity,tick=0;
  for(let lag=0;lag<45;lag++){
    let error=0;
    for(let i=0;i<240;i++)error+=(rippleAt(near,1,0,i/60)-rippleAt(far,1,0,(i+lag)/60))**2;
    if(error<best){best=error;tick=lag;}
  }
  assert.ok(tick>=12&&tick<=17);
  tree.configure({gravity:0,wind:0});tree.evaluate();
  assert.equal(hinge(),0);
});

test('The opt-in air volume follows the light target, shares one clock and releases its buffers once',()=>{
  assert.throws(()=>forestLight({pollen:-1}),RangeError);
  assert.throws(()=>forestLight({pollen:1.1}),RangeError);
  assert.throws(()=>forestLight({backlight:1}),TypeError);
  const a=forestLight(),b=forestLight(glint.air),c=forestLight(glint.air);
  const scene=new Group(),host=new MeshStandardMaterial(),other=new MeshStandardMaterial();
  a.applyTo(host);b.applyTo(other);
  assert.notEqual(host.customProgramCacheKey(),other.customProgramCacheKey());
  assert.equal(a.group.children.length,4);
  scene.add(b.group);
  const p=b.group.children.find(n=>n.isPoints),q=c.group.children.find(n=>n.isPoints);
  assert.deepEqual(p.geometry.attributes.position.array,q.geometry.attributes.position.array);
  assert.ok(p.material.depthTest&&!p.material.depthWrite);
  b.setTarget(new Vector3(17,5,21)).setTime(8.5);
  const u=p.material.uniforms;
  assert.ok(u.lfCenter.value.equals(new Vector3(17,5,21)));
  assert.equal(u.lfSeconds,b.group.children[3].material.uniforms.lfSeconds);
  assert.equal(u.lfSeconds.value,8.5);
  assert.equal(q.material.uniforms.lfSeconds.value,0);
  assert.equal(u.lfShadow.value,b.group.children[0].shadow.matrix);
  let freed=0;
  for(const resource of [p.geometry,p.material])resource.addEventListener('dispose',()=>freed++);
  b.dispose();b.dispose();
  assert.equal(freed,2);
  assert.ok(!p.parent&&!b.group.parent);
  a.dispose();c.dispose();host.dispose();other.dispose();
});
