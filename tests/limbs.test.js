import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {TreeSimulation} from 'living-forest';
import {placeLeaves} from '../lib/leaf-layout.js';
import {axisGrowth} from '../forest/axis-growth.js';
import {mapleLimbs,limbNormals,bindPetioles} from '../forest/limbs.js';
import {mapleStem} from '../forest/stem.js';
import {branchRail} from '../relief-stage.js';

const tree=new TreeSimulation();
const growth=axisGrowth(tree);
const empty=()=>Object.fromEntries('position normal uv index segment woodAxis ageShade barkSkin'.split(' ').map(k=>[k,[]]));
const V=()=>new Vector3();

test('Woody curves keep every mechanical fork, with more freedom before the first lateral',()=>{
  const tmp=V(),dir=V();
  const plan=growth.plans.filter(Boolean);
  assert.equal(plan.length,1776);
  let bows=0,open=0,dark=0;
  for(const {chain,sky,load,order} of plan){
    if(sky<.25)dark++;
    if(sky>.8)open++;
    assert.ok(sky>0&&sky<=1&&load>=0&&load<=1);
    const prev=V();
    for(const n of chain){
      const span=growth.spans[n.id];
      assert.ok(span.offset(0,tmp).distanceTo(prev)<1e-12);
      span.offset(1,prev);
      if(span.child){
        assert.ok(prev.length()<1e-10);
        assert.equal(span.child.parent,n);
        assert.ok(span.share>0&&span.share<=1);
      }
      if(order===1&&span.i===0&&prev.length()>.02)bows++;
      for(const t of [0,.16,.53,.86,1]){
        assert.ok(Math.abs(span.direction(t,dir).length()-1)<1e-9);
        assert.ok(dir.dot(n.dir)>.42);
      }
    }
  }
  assert.ok(bows>=8&&open>20&&dark>20);
  assert.equal(tree.leaves,42438);
  assert.equal(tree.nodes.length,6088);
});

test('Growth planning depends on seed and resting structure, independent of the wind, age and camera',()=>{
  const fingerprint=t=>axisGrowth(t).spans.filter(Boolean).map(s=>
    [s.plan.sky,s.plan.load,s.start,s.share,...s.offset(.38,V()).toArray()]);
  const trial=new TreeSimulation();
  const original=fingerprint(trial);
  trial.gust(20).advance(.1).configure({age:.39,foliage:0});
  assert.deepEqual(fingerprint(trial),original);
  assert.notDeepEqual(fingerprint(new TreeSimulation({seed:34})).slice(0,3),original.slice(0,3));
});

test('Carved rings wrap, terminal leaders meet the parent, and every limb uses the correct pose pair',()=>{
  const g=empty();
  const shaft=mapleStem(tree,g,growth);
  const mesh=mapleLimbs(tree,g,growth,null,shaft);
  assert.deepEqual(mesh.stats.axes,[12,84,420,1260]);
  assert.equal(mesh.stats.leaders,517);
  assert.ok(mesh.stats.buds>=3*1260&&mesh.stats.shoots>200&&mesh.stats.scars>84);
  assert.equal(mesh.joints.length,2*(g.segment.length-mesh.first));
  assert.equal(g.index.length%3,0);
  assert.ok(g.index.every(i=>i>=0&&i<g.segment.length&&Number.isInteger(i)));
  // Include displacement in the weld test. The edges have distinct UVs.
  for(let i=mesh.first;i<g.segment.length;i++){
    const m=2*(i-mesh.first),n=tree.nodes[mesh.joints[m]-1];
    assert.equal(g.segment[i],n.parent.id+1);
    assert.ok(g.barkSkin[i*2]>=0&&g.barkSkin[i*2]<=1);
    if(mesh.joints[m+1])assert.notEqual(n.branch,n.parent.branch);
    const h=.09*Math.sin(i*2.14)*g.barkSkin[2*i+1];
    for(let j=i*3;j<i*3+3;j++)g.position[j]+=h*g.normal[j];
  }
  limbNormals(mesh,g.position,g.normal);
  for(const k of ['uv','normal','position','ageShade','barkSkin'])assert.ok(g[k].every(Number.isFinite),k);
  for(const {start,sides} of mesh.rows){
    for(const a of [g.position,g.normal]){
      for(let i=0;i<3;i++)assert.equal(a[3*start+i],a[3*(start+sides)+i]);
    }
  }
  for(const {edge,start,sides} of mesh.joins){
    for(let j=0;j<=sides;j++){
      assert.equal(g.segment[start+j],g.segment[edge+j]);
      assert.equal(g.barkSkin[2*(start+j)],g.barkSkin[2*(edge+j)]);
      for(const a of [g.position,g.normal]){
        for(let i=0;i<3;i++)assert.equal(a[(edge+j)*3+i],a[(start+j)*3+i]);
      }
    }
  }
});

test('Only the buried ends of 42,438 petioles move to the curved wood',()=>{
  const geometry=placeLeaves(tree);
  const a=geometry.attributes;
  const original=Object.keys(a).map(k=>[k,a[k].array.slice()]);
  bindPetioles(geometry,growth);
  for(const [key,array] of original)assert.deepEqual(a[key].array,array);
  const local=V(),radial=V(),heel=V(),join=V();
  assert.equal(a.woodJoin.count,42438);
  for(let i=0;i<a.woodJoin.count;i++){
    const span=growth.spans[a.segment.getX(i)-1],n=span.n;
    local.fromBufferAttribute(a.baseOffset,i);
    radial.fromBufferAttribute(a.woodRadial,i);
    join.fromBufferAttribute(a.woodJoin,i);
    const d=local.dot(n.dir),t=1+d/n.fullLength;
    assert.ok(t>0&&t<1&&Math.abs(radial.dot(n.dir))<1e-7);
    heel.copy(local).sub(radial).addScaledVector(n.dir,-d);
    assert.ok(heel.length()<1e-7);
    assert.ok(join.distanceTo(span.offset(t,heel))<.52*(n.r0*(1-t)+n.r1*t));
  }
  geometry.dispose();
});

test('The branch shot is continuous for 30 seconds and clears the resting wood in both orientations',()=>{
  for(const aspect of [16/9,9/16]){
    const camera=new PerspectiveCamera(39,aspect,.022,350);
    let previous,rotation;
    const delta=V(),curve=V();
    for(let i=0;i<=1800;i++){
      const {focus}=branchRail(camera,i/60,tree,{});
      assert.ok(focus>.5&&camera.position.y>1.45);
      if(i){
        assert.ok(previous.distanceTo(camera.position)<.13);
        assert.ok(rotation.angleTo(camera.quaternion)<.011);
      }
      if(i%6===0)for(const n of tree.nodes){
        if(camera.position.distanceToSquared(n.rest)>2)continue;
        delta.copy(camera.position).sub(n.rest);
        const t=Math.max(0,Math.min(1,1+delta.dot(n.dir)/n.fullLength));
        delta.addScaledVector(n.dir,(1-t)*n.fullLength);
        if(n.order)delta.sub(growth.spans[n.id].offset(t,curve));
        assert.ok(delta.length()>n.r0+.26);
      }
      previous=camera.position.clone();
      rotation=camera.quaternion.clone();
    }
  }
});
