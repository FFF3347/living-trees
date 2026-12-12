import test from 'node:test';
import assert from 'node:assert/strict';
import {studyShots,shotAt,createTrack} from '../lib/study-motion.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {pairIds,stepPair} from '../lib/contact-motion.js';
import {surfaceAudit} from '../lib/surface-audit.js';

test('Study has eleven shots, with 70 leaf frames and no test load',()=>{
  const tracks=new Set();
  let leafFrames=0;
  assert.equal(studyShots.length,11);
  for(const [i,[at,kind,...subjects]] of studyShots.entries()){
    const n=(studyShots[i+1]?.[0]??720)-at;
    assert.ok(n>=30&&n<=120);
    for(let f=at;f<at+n;f++)assert.equal(shotAt(f)[1],kind);
    if(['macro','pair'].includes(kind))leafFrames+=n;
    for(const key of subjects)tracks.add(key);
  }
  assert.equal(leafFrames,70);
  for(const key of tracks)assert.equal(createTrack(key).sim.settings.payload,0);
});

test('Study shows only separated meshes throughout the paired closeup',()=>{
  const track=createTrack('opening');
  const g=placeLeaves(track.sim),ids=pairIds;
  const pair={a:ids[0],b:ids[1]};
  let frames=0;
  while(track.frame<139){
    track.tick();
    if(track.frame<0||shotAt(track.frame)[1]!=='pair')continue;
    stepPair(track.sim,g,pair);
    assert.equal(surfaceAudit(track.sim,g,{ids,uncorrected:true}).hits,1);
    assert.equal(surfaceAudit(track.sim,g,{ids}).hits,0);
    assert.equal(pair.overlap,false);
    for(const id of ids)assert.ok(Math.abs(g.attributes.hinge.getX(id)-g.userData.contact.blades[id].angle)<1e-6);
    frames++;
  }
  assert.equal(frames,30);
});

test('Same maple topology, shared bearing, distinct speed and stress histories',()=>{
  const a=createTrack('low'),b=createTrack('high');
  const rest=tree=>tree.nodes.map(v=>[v.parent?.id,v.leafCount,...v.rest.toArray()]);
  assert.deepEqual(rest(a.sim),rest(b.sim));
  assert.equal(a.sim.leaves,b.sim.leaves);
  while(a.frame<379){
    a.tick();b.tick();
    const f=a.frame;
    assert.equal(a.sim.settings.heading,b.sim.settings.heading);
    assert.equal(a.sim.settings.payload,0);
    assert.equal(b.sim.settings.payload,0);
    if(f<140)continue;
    assert.ok(Math.abs(a.history.wind[f]*6-b.history.wind[f])<.00001);
    assert.ok(b.history.base[f]>a.history.base[f]&&b.history.base[f]<20);
    assert.ok(b.history.wind[f]<32&&b.history.motion[f]>0);
  }
});
