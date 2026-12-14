import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from '../lib/three.core.min.js';
import {TreeSimulation,branchStudy} from 'living-forest';
import {orientInWind,windState} from '../lib/orientation.js';
import {canopySettings,crosswind,firstBreeze} from '../crosswind.js';

test('Local air is opt-in and leaves the original branch mechanics intact',()=>{
  const a=new TreeSimulation(firstBreeze);
  const b=new TreeSimulation(canopySettings(new URLSearchParams()));
  assert.equal(a.settings.leafBreeze,0);
  assert.equal(b.settings.leafBreeze,1);
  assert.equal(canopySettings(new URLSearchParams('leafBreeze=0')).leafBreeze,0);
  assert.throws(()=>b.configure({leafBreeze:NaN}),/finite/);
  assert.equal(b.configure({leafBreeze:7}).settings.leafBreeze,2);
  assert.equal(b.configure({leafBreeze:-1}).settings.leafBreeze,0);
  b.configure({leafBreeze:1});
  const left=crosswind(a),right=crosswind(b);
  for(let i=0;i<72;i++){
    left.advance(1/60);
    right.advance(1/60);
    assert.equal(a.speed,b.speed);
  }
  for(const node of a.nodes){
    assert.ok(node.end.equals(b.nodes[node.id].end));
    assert.ok(node.frame.equals(b.nodes[node.id].frame));
  }
});

const origin=()=>({phase:.4,end:new Vector3(1,4,-2),frame:new Quaternion()});
const blade=(id=0,L=.15)=>({id,L,normal:new Vector3(.26,.87,-.41).normalize()});
function signal(tree,n,b,flow){
  const base=orientInWind(n,b,windState(tree),flow);
  return [base,b.twist];
}
const air=()=>({seed:19,time:1,species:'maple',speed:1.2,settings:{heading:-130,gravity:0,foliage:1,leafBreeze:1}});

test('No residual forcing in still air, stable identity in a branch subset and across a turn',()=>{
  const tree=air(),n=origin();
  tree.speed=0;
  assert.ok(signal(tree,n,blade()).every(value=>value===0));
  tree.speed=1.2;
  const full=signal(tree,n,blade(13808));
  const subset=signal(tree,n,{...blade(109),sourceId:13808});
  assert.deepEqual(full,subset);
  assert.notDeepEqual(full,signal({...tree,seed:20},n,blade(13808)));
  tree.settings.heading+=360;
  assert.ok(signal(tree,n,blade(13808)).every((v,i)=>Math.abs(v-full[i])<1e-12));
  const w=windState(tree),first=orientInWind(n,blade(),w);
  const other=origin();
  other.end.x+=1.3;
  assert.notEqual(orientInWind(other,blade(),w),first);
  assert.equal(orientInWind(n,blade(),w),first);
});

test('Small eddies form moving groups with individual variation and weaker motion in shelter',()=>{
  const tree=air(),n=origin(),next=origin(),far=origin();
  next.end.x+=.012;
  far.end.x+=1.4;
  const inside=new Float32Array(4).fill(.28);
  for(const species of ['oak','birch','maple','willow']){
    tree.species=species;
    let energy=0,shade=0,near=0,apart=0,different=0,largest=0,prev;
    for(let frame=0;frame<480;frame++){
      tree.time=frame/60;
      const w=windState(tree);
      const angle=orientInWind(n,blade(),w);
      energy+=angle**2;
      shade+=orientInWind(n,blade(),w,inside)**2;
      near+=(orientInWind(next,blade(),w)-angle)**2;
      apart+=(orientInWind(far,blade(),w)-angle)**2;
      different+=(orientInWind(n,blade(1,.18),w)-angle)**2;
      if(frame)largest=Math.max(largest,Math.abs(angle-prev));
      prev=angle;
    }
    assert.ok(energy>4&&shade<.55*energy);
    assert.ok(near<.01*apart&&apart>.2*energy&&different>.2*energy);
    assert.ok(largest<.18);
  }
});

test('A complete branch bends and slides through light air with a repeatable contact solve',()=>{
  const tree=new TreeSimulation({wind:1.4,leafBreeze:1,heading:-140});
  for(let i=0;i<138;i++)tree.step();
  const study=branchStudy(tree,572),replay=branchStudy(tree,572);
  const a=study.geometry.attributes,first=a.hinge.array.slice();
  let slides=0,raw=0,corrected=0;
  for(let i=0;i<60;i++){
    tree.step();
    study.update();replay.update();
    for(const key of ['hinge','curvature','windTwist']){
      assert.deepEqual(a[key].array,replay.geometry.attributes[key].array);
    }
    slides+=study.stats.sliding;
    if(i%6===0){
      raw+=study.audit('disk').hits;
      corrected+=study.audit('surface').hits;
    }
  }
  assert.ok(slides>0&&corrected<raw);
  const live=study.geometry.instanceCount;
  let moved=0;
  for(let i=0;i<live;i++)if(Math.abs(a.hinge.getX(i)-first[i*2])>.025)moved++;
  assert.ok(moved>.65*live);
  for(const key of ['hinge','curvature','windTwist'])assert.ok(a[key].array.every(Number.isFinite));
  study.dispose();replay.dispose();
});
