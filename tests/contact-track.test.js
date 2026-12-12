import test from 'node:test';
import assert from 'node:assert/strict';
import {TreeSimulation} from '../lib/tree.js';
import {placeLeaves} from '../lib/leaf-layout.js';
import {contactPatch,surfaceAudit} from '../lib/surface-audit.js';
import {pairIds,advanceTree,stepPair,paired} from '../lib/contact-motion.js';

test('Contact film tracks actual shared lamina points before and after correction',()=>{
  const sim=new TreeSimulation({seed:19,wind:11,turbulence:.28});
  const g=placeLeaves(sim),ids=pairIds,pair={a:ids[0],b:ids[1]};
  let maxError=0,hits=0,post=0,min=Infinity,max=0;
  for(let f=-30;f<450;f++){
    advanceTree(sim,f);
    if(!paired(f))continue;
    stepPair(sim,g,pair);
    const patch=contactPatch(sim,g,ids);
    assert.equal(!!patch.point,!!surfaceAudit(sim,g,{ids,uncorrected:true}).hits);
    if(!patch.point)continue;
    hits++;
    post+=surfaceAudit(sim,g,{ids}).hits;
    for(const segment of patch.segments)for(const pt of [segment.first,segment.mid,segment.last,patch.point]){
      maxError=Math.max(maxError,pt.pre.distanceTo(pt.other));
    }
    const dist=patch.point.a.distanceTo(patch.point.b);
    min=Math.min(min,dist);max=Math.max(max,dist);
  }
  console.log({hits,post,min,max,maxError});
  assert.equal(hits,414);
  assert.equal(post,0);
  assert.ok(min>0&&max<.05);
  assert.ok(maxError<1e-8);
});
