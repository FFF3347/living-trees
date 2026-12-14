import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {TreeSimulation,weatherAt,windSequence,windPulses} from 'living-forest';
import {mapleOutlines} from '../forest/maple.js';
import {bladeMasks} from '../leaf.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {windRail} from '../tree-flight.js';

test('Weather runs at the mechanical clock, including pulse launches between display frames',()=>{
  const a=new TreeSimulation(),b=new TreeSimulation();
  const left=windSequence(a,2.5),right=windSequence(b,2.5);
  for(let i=0;i<24;i++){
    left.advance(1/30);
    right.advance(1/60);right.advance(1/60);
  }
  assert.equal(left.time,right.time);
  assert.ok(Math.abs(a.pulseTime-.25)<1e-10);
  assert.equal(a.pulseSpeed,windPulses[1][1]);
  assert.equal(a.speed,b.speed);
  assert.equal(a.nodes.length,6088);
  for(const [i,n] of a.nodes.entries()){
    assert.ok(n.end.equals(b.nodes[i].end)&&n.frame.equals(b.nodes[i].frame));
  }
  assert.deepEqual(weatherAt(30),weatherAt(0));
  assert.throws(()=>windSequence(a,Infinity),TypeError);
});

test('The original maple and all sixteen additional silhouettes have stable contact masks',()=>{
  const shapes=mapleOutlines();
  assert.deepEqual(shapes,mapleOutlines());
  assert.equal(new Set(shapes.map(s=>JSON.stringify(s.contour))).size,16);
  assert.equal(shapes.filter(s=>s.holes.length).length,7);
  const legacy=bladeMasks('maple'),masks=bladeMasks('maple',true);
  assert.equal(legacy.length,4);
  assert.equal(masks.length,16);
  const mask=masks[5],pixel=(x,y)=>mask[Math.floor(x*8)+1024*Math.floor(y*8)];
  assert.equal(pixel(80,45),0);
  assert.equal(pixel(75,45),1);
  assert.equal(pixel(64,126),2);
  assert.equal(pixel(3,3),0);
  for(const tile of masks){
    const area=tile.reduce((total,x)=>total+(x===1),0);
    assert.ok(area>190000&&area<650000,'Area '+area);
  }
});

test('The wind flight joins its loop exactly and keeps the lens outside the main stem',()=>{
  const tree=new TreeSimulation({wind:10,heading:-24});
  const g=placeLeaves(tree),view={focus:g.userData.focus};
  const camera=new PerspectiveCamera(39,16/9,.022,350);
  let prev,atJoin;
  for(let i=0;i<=1800;i++){
    const pose=windRail(camera,i/60,tree,view);
    assert.ok(pose.focus>.39&&Number.isFinite(pose.focus));
    if(prev)assert.ok(prev.distanceTo(camera.position)<.4,'Camera leap at '+i);
    if(i===360)atJoin=camera.position.clone();
    if(i>440&&i<830){
      for(const s of tree.branches[0]){
        assert.ok(camera.position.distanceTo(s.end)>s.r0+.1,'Stem crossing at '+i);
      }
    }
    prev=camera.position.clone();
  }
  assert.ok(atJoin.distanceTo(camera.position)<1e-10);
  g.dispose();
});
