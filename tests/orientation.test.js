import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from '../lib/three.core.min.js';
import {TreeSimulation} from '../lib/tree.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {leafHabit,insertionFrames,attachment,shelterField,localWind,windState,orientInWind} from '../lib/orientation.js';
import {snapshot,auditSnapshot} from '../lib/snapshot.js';
import {refinePair,surfaceAudit} from '../lib/surface-audit.js';
import {applyResponse} from '../lib/leaf-stream.js';
import {LeafContacts} from '../lib/leaf-contact.js';

const V=(...args)=>new Vector3(...args);
const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' ≠ '+y);

test('Opposite paired maple buds and alternate buds share the transported branch frame',()=>{
  for(const [species,h] of Object.entries(leafHabit)){
    const t=new TreeSimulation({species}),frames=insertionFrames(t);
    const n=t.nodes.find(n=>n.leafCount>=4),frame=frames[n.id];
    const a=V(),b=V(),c=V();
    const f0=attachment(h,frame,n,0,a),f1=attachment(h,frame,n,1,b);
    attachment(h,frame,n,2,c);
    near(a.length(),1);near(a.dot(n.dir),0);near(b.dot(n.dir),0);
    if(species==='maple'){
      near(f0,f1);near(a.dot(b),-1);near(a.dot(c),0);
    }else{
      assert.ok(f1>f0);
      near(a.dot(b),Math.cos(h.step*Math.PI/180));
    }
  }
});
test('Upstream crowding changes the local wind. Gravity and flow act independently.',()=>{
  const points=[V(0,1,0)];
  for(let i=0;i<45;i++)points.push(V(-.56,1,0));
  const flow=shelterField(points);
  const tree={time:.51,speed:0,species:'maple',settings:{gravity:0,heading:0,foliage:1}};
  const n={end:points[0],frame:new Quaternion(),phase:.40};
  const blade={id:0,normal:V(.5,.8,.1).normalize(),L:.166};
  near(orientInWind(n,blade,windState(tree),flow),0);
  tree.settings.gravity=9.81;
  assert.ok(orientInWind(n,blade,windState(tree),flow)<0);
  tree.speed=14;
  const wind=windState(tree);
  const sheltered=localWind(wind,blade,flow);
  tree.settings.heading=180;
  assert.ok(localWind(windState(tree),blade,flow)>sheltered+.4);
  orientInWind(n,blade,windState(tree),flow);
  assert.ok(Number.isFinite(blade.twist)&&Math.abs(blade.twist)>0);
});
test('Angular feedback has a per-step rate limit while wind continues at display rate',()=>{
  const tree={time:0,speed:0,settings:{gravity:0,foliage:1},nodes:[{end:V(),frame:new Quaternion(),phase:0}]};
  const solver=new LeafContacts({segment:[1],baseOffset:[0,0,0],across:[.13,0,0],forward:[0,0,.13]});
  solver.blades[0].retained=0;
  for(let frame=0;frame<48;frame++){
    const previous=solver.blades[0].retained;
    tree.time+=1/60;
    applyResponse(tree,solver,[frame<24?.45:-.45,0],1/60);
    assert.ok(Math.abs(solver.blades[0].retained-previous)<=2.55/60+1e-9);
  }
});
test('The background solver receives the phase, orientation, shelter and gravity of every blade',async()=>{
  let packet;
  globalThis.self={postMessage:response=>{packet=response;}};
  await import('../lib/leaf-worker.js');
  const attrs={segment:[1,1],baseOffset:[0,0,0,.04,0,0],across:[.15,0,0,.15,0,0],forward:[0,0,.16,0,0,.16],
    petiole:[0,0,.05,0,0,.05],shelter:[1,.5,.6,.7,.8,.5,.2,1]};
  self.onmessage({data:{init:attrs,nodes:1,species:'oak',phases:[.3]}});
  self.onmessage({data:{time:.2,speed:5.7,heading:43,gravity:9.81,foliage:1,pose:[0,1,0,0,0,0,1,1,1],feedback:new Float32Array(4)}});
  assert.ok(packet.feedback.every(Number.isFinite));
  const local=new LeafContacts(attrs);
  local.update({species:'oak',time:.2,speed:5.7,settings:{heading:43,gravity:9.81,foliage:1},nodes:[
    {fullLength:1,length:1,thickness:1,end:V(0,1,0),frame:new Quaternion(),phase:.3}]});
  for(let i=0;i<2;i++)near(packet.feedback[i*2],local.blades[i].angle-local.blades[i].base,1e-6);
  delete globalThis.self;
});
test('A displayed-pose snapshot searches every deformed blade, including new crossings',()=>{
  const tree=new TreeSimulation();
  for(let i=0;i<138;i++)tree.step();
  const g=placeLeaves(tree),c=g.userData.contact;
  c.update(tree);
  const result=auditSnapshot(snapshot(tree,g));
  assert.equal(result.metrics.count,42438);
  assert.ok(result.metrics.hits>0&&result.metrics.hits<65000);
  assert.ok(result.wood.contacts<140);
  const pair={a:37905,b:37900};
  refinePair(tree,g,pair);
  assert.equal(pair.overlap,false);
  assert.equal(surfaceAudit(tree,g,{ids:[pair.a,pair.b]}).hits,0);
  assert.ok(Number.isFinite(c.twist[0]));
});
