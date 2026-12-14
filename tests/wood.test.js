import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {Terrain,plantTree} from 'living-forest';
import {barkGrain} from '../forest/bark-grain.js';
import {rootShell,stemMesh,stemSides} from '../forest/stem.js';
import {axisGrowth} from '../forest/axis-growth.js';
import {branchRail,reliefRail} from '../relief-stage.js';
import {drift} from '../drift.js';

test('Each added grain is deterministic, periodic around the shaft and distinct',()=>{
  const fingerprints=new Set();
  for(const kind of ['oak','birch','willow']){
    const a=barkGrain(kind,160),b=barkGrain(kind,160);
    assert.deepEqual(a.map.image.data,b.map.image.data);
    const series=[];
    for(let i=-110;i<110;i++){
      const u=i/71,v=i/19;
      const height=a.relief(u,v);
      assert.ok(Math.abs(height-a.relief(u+1,v))<1e-9);
      assert.equal(height,b.relief(u,v));
      series.push(height);
    }
    assert.ok(Math.max(...series)-Math.min(...series)>.02);
    fingerprints.add(series.join(','));
    a.map.dispose();b.map.dispose();
  }
  assert.equal(fingerprints.size,3);
});

const terrain=new Terrain({bounds:[-8,-8,8,8],columns:64,tileSize:32,
  height:(x,z)=>.5+.47*x-.17*z+.08*Math.sin(2*x+z)});

for(const species of drift.order){
  test(species+' keeps a welded collar, buried root edges and fixed attachments on a slope across four tiles',()=>{
    const tree=plantTree({species,surface:terrain});
    const g=Object.fromEntries('position normal uv index segment woodAxis ageShade barkSkin'.split(' ').map(k=>[k,[]]));
    const growth=axisGrowth(tree);
    stemMesh(tree,g,growth);
    const offset=new Vector3();
    for(const plan of growth.plans.filter(Boolean)){
      const last=new Vector3();
      for(const node of plan.chain){
        const span=growth.spans[node.id];
        assert.ok(span.offset(0,offset).distanceTo(last)<1e-9);
        span.offset(1,last);
        if(span.child)assert.ok(last.length()<1e-9);
      }
    }
    let original;
    for(const age of [1,.31,1]){
      tree.configure({age});
      const scale=tree.nodes[0].thickness;
      const m=rootShell(tree,scale);
      for(let i=0;i<3*(stemSides+1);i++)assert.ok(Math.abs(m.positions[i]-g.position[i])<1e-6);
      for(let i=m.shade.length-2*stemSides-1;i<m.shade.length;i++){
        const x=m.positions[3*i]*scale,z=m.positions[3*i+2]*scale;
        assert.ok(m.positions[3*i+1]*scale<tree.surface.heightAt(x,z));
        assert.equal(m.strength[i],0);
      }
      if(!original)original=m.positions;
      else if(age===1)assert.deepEqual(m.positions,original);
    }
  });

  test(species+' camera arcs stay smooth and clear of resting stems and limbs',()=>{
    const tree=plantTree({species,surface:terrain}),growth=axisGrowth(tree);
    const nearby=new Vector3(),curve=new Vector3();
    for(const rail of [drift.rail,reliefRail,branchRail]){
      const seconds=rail===drift.rail?drift.seconds:30;
      const camera=new PerspectiveCamera(39,16/9,.022,350);
      const prev=camera.position.clone(),rotation=camera.quaternion.clone();
      for(let f=0;f<=seconds*60;f++){
        const pose=rail(camera,f/60,tree,{});
        assert.ok(pose.focus>.21&&camera.position.y>.17);
        if(f>0){
          assert.ok(prev.distanceTo(camera.position)<.16);
          assert.ok(rotation.angleTo(camera.quaternion)<.016);
        }
        if(f%6===0)for(const n of tree.nodes){
          if(camera.position.distanceToSquared(n.rest)>2)continue;
          nearby.copy(camera.position).sub(n.rest);
          const t=Math.max(0,Math.min(1,1+nearby.dot(n.dir)/n.fullLength));
          nearby.addScaledVector(n.dir,(1-t)*n.fullLength);
          if(n.order)nearby.sub(growth.spans[n.id].offset(t,curve));
          assert.ok(nearby.length()>n.r0+.12,rail.name+' frame '+f+' node '+n.id);
        }
        prev.copy(camera.position);rotation.copy(camera.quaternion);
      }
    }
  });
}
