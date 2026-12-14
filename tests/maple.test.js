import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {bladeMasks} from '../leaf.js';
import {PerspectiveCamera} from 'three';
import {TreeSimulation,treeView,flightPose,plantTree,Terrain,rootMesh} from 'living-forest';
import {TreeSimulation as Original} from '../lib/tree.js';
import {treeView as originalRenderer} from '../canopy.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {closeUpLens,displayDensity} from '../lens.js';
import {rail,lead,duration} from '../tree-flight.js';

test('The public API runs the original full maple through the macro and wide shots',()=>{
  assert.equal(TreeSimulation,Original);
  assert.equal(treeView,originalRenderer);
  const tree=new TreeSimulation({wind:10,heading:-24});
  const geometry=placeLeaves(tree);
  assert.equal(tree.nodes.length,6088);
  assert.equal(tree.leaves,42438);
  assert.equal(geometry.instanceCount,tree.leaves);
  for(const k of ['hinge','windTwist','petiole','stalk','shelter','segment']){
    assert.equal(geometry.attributes[k].count,tree.leaves);
  }
  const view={focus:geometry.userData.focus};
  assert.equal(view.focus.index,13808);
  const camera=new PerspectiveCamera(39,16/9,.022,350);
  const first=rail(camera,0,tree,view);
  assert.equal(first.macro,1);
  const start=camera.position.clone();
  tree.gust(10).advance(.1);
  rail(camera,.1,tree,view);
  assert.ok(start.distanceTo(camera.position)>1e-6);
  let previous=null;
  for(let i=0;i<=duration*60;i++){
    const t=i/60;
    const pose=rail(camera,t,tree,view);
    assert.ok(Number.isFinite(pose.focus)&&pose.focus>.45);
    if(previous)assert.ok(previous.distanceTo(camera.position)<.4,'Abrupt motion at '+t);
    previous=camera.position.clone();
    if(t>=lead){
      assert.equal(pose.macro,0);
      assert.ok(previous.equals(flightPose(t-lead,camera.aspect,tree).eye));
    }
  }
  geometry.dispose();
});

test('A planted tree follows the exact triangle surface in world space and rejects rocks',()=>{
  const surface=new Terrain({bounds:[-12,-12,12,12],columns:96,tileSize:12,
    height:(x,z)=>3+.42*x-.2*z+.23*Math.cos(z)});
  const x=3,z=-3;
  const model=plantTree({surface,x,z});
  assert.ok(model instanceof TreeSimulation);
  assert.equal(model.origin.y,surface.heightAt(x,z));
  assert.equal(model.surface.heightAt(0,0),0);
  for(const age of [1,.45,.1,.8,1]){
    model.configure({age});
    const radius=model.nodes[0].thickness*model.nodes[0].r0;
    const {rim}=rootMesh(model.surface,{radius,seed:model.seed});
    for(const {u,v,h} of rim){
      assert.ok(Math.abs(model.origin.y+h-surface.heightAt(x+u,z+v))<1e-6);
    }
  }
  const base=flightPose(0);
  const planted=flightPose(0,16/9,model);
  assert.ok(planted.eye.equals(base.eye.add(model.origin)));
  assert.throws(()=>plantTree({surface,x,z,rocks:[{x:x+1,z,radius:.7}]}),/Rock/);
  assert.throws(()=>plantTree({surface,x:-11.8,z}),/edge/);
  assert.throws(()=>plantTree({surface,x:-30,z}),/ground/);
});


test('Material detail preserves the four original cutout and contact masks per species',()=>{
  const baseline={
    maple:'b3a5fef904e601e8cf13c57c71688fa90c26efa29e9cbc61de7611f2b2514836',
    oak:'7e47e7868e96576d05469f957c9f53e65f7bfd98e1dd70a83f1f5e9df9c858ac',
    birch:'6437c3a9686d7d8e78baa626da4f2f8dec22217004629ee84acd94ced0ceac16',
    willow:'fff93354d33076ad66a00a14e4540d420afcbf1f2f422abbf95e560b5c70f346'
  };
  for(const [species,expected] of Object.entries(baseline)){
    const masks=bladeMasks(species);
    assert.equal(masks.length,4);
    const hash=createHash('sha256');
    for(const mask of masks){
      assert.ok(mask.subarray(0,1024).every(x=>x===0),'Clear top row for the texture seam');
      hash.update(mask);
    }
    assert.equal(hash.digest('hex'),expected,species);
  }
});

test('Full-screen and legacy macro shots retain native detail within the UHD budget',()=>{
  assert.equal(displayDensity(1920,1080,2,16384),2);
  assert.equal(displayDensity(3840,2160,1,16384),1);
  assert.equal(displayDensity(1080,1920,2,16384),2);
  assert.equal(displayDensity(2560,1440,2,16384),1.5);
  assert.equal(displayDensity(1920,1080,2,2048),2048/1920);
  const camera={},scene={},calls=[];
  const render=closeUpLens({render:(...args)=>calls.push(args)},1920,1080);
  render(scene,camera,.5,4.65);
  assert.deepEqual(calls,[[scene,camera]]);
});
