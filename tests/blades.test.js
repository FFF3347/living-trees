import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '../lib/three.core.min.js';
import {TreeSimulation,rng} from '../lib/tree.js';
import {diskContact,LeafContacts} from '../lib/leaf-contact.js';
import {placeLeaves} from '../lib/leaf-layout.js';

const v=(x,y,z)=>new Vector3(x,y,z);
function fakeNode(end) {
  return {end,length:1,fullLength:1,frame:new Quaternion(),thickness:1};
}
function patch(count) {
  const random=rng(757),nodes=[];
  const attributes={baseOffset:[],segment:[],forward:[],across:[]};
  for(let i=0;i<count;i++){
    const a=random()*Math.PI*2;
    const end=v(random()-.5,(random()-.5)*.43,random()-.5);
    nodes.push(fakeNode(end));
    attributes.baseOffset.push(0,0,0);
    attributes.segment.push(i+1);
    attributes.forward.push(.17*Math.sin(a),.06,.17*Math.cos(a));
    attributes.across.push(.16*Math.cos(a),0,-.16*Math.sin(a));
  }
  return {solver:new LeafContacts(attributes),tree:{nodes,time:.37,speed:4,settings:{foliage:1}}};
}
test('Finite oriented disks have chord, radial and plane separation checks',()=>{
  const a={p:v(0,0,0),n:v(0,1,0),r:.05};
  const b={p:v(0,0,.03),n:v(1,0,0),r:.05};
  assert.ok(diskContact(a,b,{}));
  b.p.set(.04,.04,.068);
  assert.ok(!diskContact(a,b,{}),'planes cross outside both finite chords');
  b.n.copy(a.n);
  b.p.set(.019,.0004,.01);
  assert.ok(diskContact(a,b,{}));
  b.p.y=.03;
  assert.ok(!diskContact(a,b,{}));
  b.p.set(.2,0,.1);
  assert.ok(!diskContact(a,b,{}));
});
test('The spatial hash finds exactly the same blade pairs as exhaustive search',()=>{
  const {solver,tree}=patch(480);
  const observed=new Set(),exact=new Set();
  solver.observe=(i,j)=>observed.add(i*480+j);
  solver.update(tree);
  const b=solver.blades;
  for(const blade of b){
    blade.n.copy(blade.normal);
    solver.poseBlade(blade,blade.base);
  }
  for(let i=0;i<b.length;i++)for(let j=0;j<i;j++)
    if(diskContact(b[i],b[j],{}))exact.add(i*480+j);
  assert.ok(exact.size>100);
  assert.deepEqual(observed,exact);
  assert.equal(solver.pairs,exact.size);
  assert.ok(solver.tests<480*479/30);
  console.log('480 leaves,',solver.tests,'finite disk tests,',exact.size,'contacts, no misses.');
});
test('Two coplanar blades rotate apart with their pivots fixed as the branch moves',()=>{
  const tree={time:0,speed:0,settings:{foliage:1},nodes:[fakeNode(v(0,0,0)),fakeNode(v(.04,0,0))]};
  const solver=new LeafContacts({baseOffset:[0,0,0,0,0,0],segment:[1,2],
    forward:[0,0,.18,0,0,.18],across:[.18,0,0,.18,0,0]});
  for(let step=0;step<5;step++){
    for(const n of tree.nodes)n.end.y+=.17;
    solver.update(tree);
    assert.equal(solver.pairs,1);
    assert.equal(solver.corrected,2);
    const [a,b]=solver.blades;
    assert.ok((a.angle-a.base)*(b.angle-b.base)<0);
    assert.ok(!diskContact(a,b,{}));
    assert.equal(a.origin.distanceTo(tree.nodes[0].end),0);
    assert.equal(b.origin.distanceTo(tree.nodes[1].end),0);
  }
  tree.nodes[1].end.x+=1;
  solver.update(tree);
  assert.equal(solver.pairs,0);
  assert.equal(solver.corrected,0);
});
test('A full seeded crown responds to local collisions. Rotations and leaf counts stay bounded.',()=>{
  const tree=new TreeSimulation();
  const c=placeLeaves(tree).userData.contact;
  const pairs=[];
  c.observe=(i,j)=>pairs.push([i,j]);
  tree.step();
  c.update(tree);
  assert.equal(c.blades.length,tree.leaves);
  assert.ok(c.maxAngle<=.47+1e-10);
  assert.ok(c.corrected>0&&c.corrected<c.blades.length);
  const cleared=pairs.filter(([i,j])=>!diskContact(c.blades[i],c.blades[j],{})).length;
  console.log(c.blades.length,'leaves,',c.tests,'tests,',c.pairs,'contacts,',c.corrected,'blades adjusted,',cleared,'original pairs separated.');
  assert.equal(c.separated,cleared);
  assert.ok(cleared>c.pairs*.25);
  const before=c.flex.slice();
  tree.gust();
  for(let i=0;i<43;i++)tree.step();
  c.update(tree);
  assert.notDeepEqual(c.flex,before);
  assert.ok(c.flex.every(Number.isFinite));
  tree.configure({foliage:0});
  c.update(tree);
  assert.equal(c.pairs,0);
  assert.ok(c.flex.every(x=>x===0));
});
test('All species expose an inspectable twig and make bounded contact corrections',()=>{
  for(const species of ['maple','birch','oak','willow']){
    const s=new TreeSimulation({species});
    s.step();
    const g=placeLeaves(s),c=g.userData.contact;
    c.update(s);
    assert.ok(g.userData.focus);
    assert.ok(c.best,species+' lacks an inspectable pair');
    assert.equal(c.blades[c.best.a].node,c.blades[c.best.b].node);
    assert.ok(c.pairs>0&&c.corrected>0&&c.separated>0);
    assert.ok(c.maxAngle<=.47+1e-10);
  }
});
