import test from 'node:test';
import assert from 'node:assert/strict';
import {leafPlate} from 'living-forest';
import {Vector3} from 'three';
import {laminaTrack,sourceIds,frameCount,profile} from '../lamina-track.js';
import {foldedSurfaces,laminaMasks,testPair,bladeSection} from '../lib/surface-audit.js';

test('Sub-texel contact lies on both triangles in their shared opaque region',()=>{
  const {study,ids,next}=laminaTrack();
  const masks=laminaMasks('maple',true);
  const hit={},samples=[];
  // The comparison pose leaves crossings to test independently of the response.
  study.select('disk');
  for(let k=0;k<90;k++){
    next();
    const {vertices,planes,bounds,tiles}=foldedSurfaces(study.tree,study.geometry,ids,false);
    if(!testPair(vertices,planes,bounds,0,1,masks[tiles[0]],masks[tiles[1]],null,hit))continue;
    for(const i of [hit.ta,12+hit.tb]){
      const o=10*i;
      const n=new Vector3().fromArray(planes,o);
      const p=new Vector3(hit.px,hit.py,hit.pz);
      assert.ok(Math.abs(n.dot(p)+planes[o+3])<1e-11*n.length());
    }
    assert.equal(masks[tiles[0]][Math.floor(1024*hit.v)*1024+Math.floor(1024*hit.u)],1);
    samples.push(hit.ta);
  }
  assert.ok(samples.length>0);
  study.dispose();
});

test('A plane through the blade breaks at the hole and excludes the petiole',()=>{
  const vertices=Float64Array.from([0,.24,.62,1].flatMap(y=>[0,.5,1].flatMap(x=>[x,y,0])));
  const mask=new Uint8Array(1024*1024);
  for(let y=0;y<768;y++)mask.fill(1,y*1024,(y+1)*1024);
  mask.fill(0,256*1024,384*1024);
  const lines=bladeSection(vertices,mask,new Vector3(1,0,0),.44);
  let length=0;
  for(const [a,b] of lines){
    assert.ok(Math.abs(a.x-.44)<1e-10);
    assert.ok(Math.max(a.y,b.y)<.626||Math.min(a.y,b.y)>.749);
    length+=a.distanceTo(b);
  }
  assert.ok(Math.abs(length-.625)<.002);
});

test('Drift replay preserves the corrected surface, contact side, sliding and section',()=>{
  const {study,ids,next,sections}=laminaTrack(),frames=[];
  assert.equal(study.geometry.instanceCount,513);
  assert.throws(()=>study.sampleLeaf(-1),RangeError);
  assert.throws(()=>leafPlate(study,[ids[0],ids[0]]),RangeError);
  for(let f=0;f<frameCount;f++){
    const frame=next();
    const [a,b]=ids;
    assert.equal(!!frame.hit,study.hasContact(a,b));
    assert.deepEqual(frame.blades.map(x=>x.sourceId),sourceIds);
    assert.equal(study.audit('surface',false,ids).hits,0);
    if(f>=171&&f<=220)assert.ok(frame.hit?.sliding);
    if(f===170||f===221)assert.equal(frame.hit,null);
    if(frame.hit){
      const p=study.contactAt(a,b),q=study.contactAt(b,a);
      assert.ok(p.point.equals(q.point));
      assert.ok(Math.abs(p.normal.dot(q.normal)+1)<1e-10);
      p.point.set(0,0,0);
      assert.deepEqual(study.contactAt(a,b).point,q.point);
    }
    if(f%29===0){
      const s=study.sampleLeaf(a);
      const {vertices}=foldedSurfaces(study.tree,study.geometry,ids,false);
      assert.ok(s.vertices.every((v,k)=>Math.abs(v-vertices[k])<1e-6));
      s.vertices.fill(0);
      assert.notEqual(study.sampleLeaf(a).vertices[0],0);
    }
    frames.push(frame);
  }
  sections(frames);
  for(const {hit,cut,offset,surface,camber} of frames){
    assert.ok(surface.every(s=>s.subdivisions===12&&s.vertices.length===2775));
    assert.ok(camber.every(mm=>mm>0&&mm<6));
    if(hit)assert.ok(Math.abs(hit.point.dot(profile.axis)-offset)<1e-12);
    for(const segments of cut){
      assert.ok(segments.length>0);
      for(const v of segments.flat())assert.ok(Math.abs(v.dot(profile.axis)-offset)<1e-12);
    }
  }
  const repeat=laminaTrack();
  for(const frame of frames)assert.deepEqual(repeat.next().blades,frame.blades);
  repeat.study.dispose();
  study.dispose();study.dispose();
  assert.throws(()=>study.sampleLeaf(106),/disposed/);
  assert.throws(()=>study.contactAt(...ids),/disposed/);
  assert.throws(()=>study.section(frames[0].blades[0],profile.axis,0),/disposed/);
});
