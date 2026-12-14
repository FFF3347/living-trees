import test from 'node:test';
import assert from 'node:assert/strict';
import {TreeSimulation,branchStudy,windSequence,snapshot,treeView} from 'living-forest';
import {BladeSurfaceSolver} from '../forest/blade-physics.js';
import {windState,orientInWind} from '../lib/orientation.js';
import {bladeMasks} from '../leaf.js';
import {laminaMasks,surfaceAudit} from '../lib/surface-audit.js';

function maple(){
  const tree=new TreeSimulation({wind:10,heading:-24});
  for(let k=0;k<138;k++)tree.step();
  return tree;
}

test('Branch 572 retains the original leaf ID, wind phase and holes',()=>{
  const tree=maple(),study=branchStudy(tree,572),g=study.geometry;
  assert.equal(g.instanceCount,513);
  assert.equal(study.axes.size,21);
  assert.equal(g.attributes.sourceId.getX(g.userData.focus.index),13808);
  const j=g.userData.focus.index,b=g.userData.contact.blades[j];
  const local={...b},full={...b,id:13808,sourceId:undefined};
  const w=windState(tree);
  assert.equal(orientInWind(tree.nodes[b.node],local,w),orientInWind(tree.nodes[b.node],full,w));
  assert.equal(local.twist,full.twist);
  const id=g.attributes.folio.getX(j);
  const masks=laminaMasks('maple',true);
  assert.equal(id,5);
  assert.equal(masks[id][(45*1024+80)*8],0);
  assert.equal(masks[id][(45*1024+75)*8],1);
  assert.equal(masks[id][126*8*1024+512],0);
  assert.equal(bladeMasks('maple',true)[id][126*8*1024+512],2);
  assert.equal(study.audit('surface',true,[106,109]).hits,0);
  assert.equal(study.audit('disk',true,[106,109]).hits,1);
  assert.equal(study.mode,'surface');
  const frame=snapshot(tree,g);
  assert.deepEqual(frame.arrays.curvature,g.attributes.curvature.array);
  study.dispose();study.dispose();
  assert.throws(()=>study.update(),/disposed/);
});

test('Real contours reduce crossings under the same gust and preserve the unmodified control',()=>{
  const tree=maple(),wind=windSequence(tree),study=branchStudy(tree,572);
  const a=study.geometry.attributes;
  let raw=0,corrected=0,sliding=0;
  for(let i=0;i<72;i++){
    wind.advance(1/60);study.update();
    assert.ok(Number.isFinite(study.stats.friction)&&study.stats.friction>=0);
    sliding+=study.stats.sliding;
    if(i%8===0){
      const before=a.hinge.array.slice(),bend=a.curvature.array.slice();
      study.select('disk');
      assert.ok(a.curvature.array.every(v=>v===0));
      raw+=study.audit().hits;
      study.select('surface');
      assert.deepEqual(a.hinge.array,before);
      assert.deepEqual(a.curvature.array,bend);
      corrected+=surfaceAudit(tree,study.geometry,{laminaOnly:true}).hits;
      assert.ok(bend.some(v=>Math.abs(v)>.03));
    }
  }
  assert.ok(sliding>0);
  assert.ok(corrected<raw*.55);
  study.dispose();
});

test('A contact history is deterministic, and friction changes relative movement',()=>{
  const tree=maple(),wind=windSequence(tree);
  const a=branchStudy(tree,576),b=branchStudy(tree,576),c=branchStudy(tree,576,{friction:0});
  let drag=0;
  for(let i=0;i<60;i++){
    wind.advance(1/60);
    for(const s of [a,b,c])s.update();
    drag+=a.stats.friction;
    assert.equal(c.stats.friction,0);
    for(const key of ['hinge','curvature','windTwist']){
      assert.deepEqual(a.geometry.attributes[key].array,b.geometry.attributes[key].array);
    }
  }
  assert.ok(drag>0);
  assert.notDeepEqual(a.geometry.attributes.curvature.array,c.geometry.attributes.curvature.array);
  assert.throws(()=>treeView(tree,{study:a,stream:true}),/synchronously/);
  for(const study of [a,b,c])study.dispose();
});

test('Invalid selections fail before allocating a view',()=>{
  const tree=new TreeSimulation();
  for(const n of [-1,0,200000,1.2])assert.throws(()=>branchStudy(tree,n),RangeError);
  assert.throws(()=>branchStudy(tree,572,{friction:-1}),RangeError);
});

test('The edge shot stays responsive through the fourth gust without a hinge kick or a crossing',()=>{
  const tree=maple(),wind=windSequence(tree),s=branchStudy(tree,572);
  try{
    const {hinge,sourceId}=s.geometry.attributes;
    const edge=[13805,13808].map(id=>sourceId.array.indexOf(id));
    const dance=[14200,14205].map(id=>sourceId.array.indexOf(id));
    const changes=[[],[]],prev=edge.map(id=>hinge.getX(id)),velocity=[0,0];
    let whole=0,mins=Infinity,maxs=-Infinity,contacts=0,releases=0,prior=false;
    for(let frame=0;frame<600;frame++){
      wind.advance(1/60);s.update();
      for(const [k,id] of edge.entries()){
        const d=hinge.getX(id)-prev[k];
        if(frame)changes[k].push(Math.abs(d-velocity[k])*180/Math.PI);
        velocity[k]=d;prev[k]=hinge.getX(id);
      }
      mins=Math.min(mins,prev[0]);maxs=Math.max(maxs,prev[0]);
      assert.equal(s.audit('surface',false,edge).hits,0,'edge '+frame);
      assert.equal(s.audit('surface',false,dance).hits,0,'dance '+frame);
      const current=s.hasContact(...dance);
      assert.equal(current,s.hasContact(dance[1],dance[0]));
      if(current)contacts++;
      if(prior&&!current)releases++;
      prior=current;
      if(frame%6===0)whole+=s.audit().hits;
    }
    for(const a of changes){
      a.sort((x,y)=>x-y);
      assert.ok(a[Math.ceil(a.length*.95)-1]<.12);
      assert.ok(a.at(-1)<.35);
    }
    assert.ok(maxs-mins>.05,'the small blade must keep moving');
    assert.ok(contacts>50&&contacts<500&&releases>=3,'repeated contact and release');
    assert.ok(whole<=2828,'1.4.0 crossing count at the same 100 poses');
    assert.equal(s.hasContact(0,0),false);
    for(const i of [-1,.5,513,NaN])assert.throws(()=>s.hasContact(i,1),RangeError);
  }finally{s.dispose();}
  assert.throws(()=>s.hasContact(0,1),/disposed/);
});

test('Tighter bounds around opaque regions preserve the response of the full triangle search',()=>{
  const tree=maple(),wind=windSequence(tree),study=branchStudy(tree,572);
  // An independent instance keeps all twelve triangles at their full extent
  // and advances the cutout sampler one texel at a time, including empty space.
  const raw=new BladeSurfaceSolver(tree,study.geometry,.42);
  const bounds=new Float64Array(48);
  for(let k=3;k<bounds.length;k+=4)bounds[k]=1;
  raw.tiles=raw.tiles.map(mask=>Object.assign(mask.subarray(0),{bounds}));
  try{
    for(let step=0;step<=30;step++){
      const time=tree.time;
      if(step){wind.advance(1/60);study.update();}
      raw.step(tree,step?tree.time-time:Infinity);
      const {hinge,windTwist,curvature}=study.geometry.attributes;
      assert.deepEqual(raw.flex,hinge.array);
      assert.deepEqual(raw.bend,curvature.array);
      assert.deepEqual(raw.twist,windTwist.array);
      assert.equal(raw.contacts,study.stats.contacts);
    }
  }finally{raw.clear();study.dispose();}
});
