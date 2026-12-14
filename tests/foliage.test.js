import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {Terrain,TreeSimulation,plantTree,windSequence,snapshot} from 'living-forest';
import {auditSnapshot} from '../lib/snapshot.js';
import {leafRail,specimen,groundRail} from '../leaf-flight.js';
import {clearance} from '../forest/terrain.js';
import {supportBlade} from '../forest/blade-ground.js';
import {placeLeaves} from '../lib/leaf-layout.js';

const seed={species:'willow',seed:19,wind:10,heading:-24};
const hill=()=>new Terrain({bounds:[-16,-16,16,16],columns:128,tileSize:4,height:(x,z)=>.25*x+.05*Math.sin(z*4)});

test('Dangling shoots stay above their receiver and keep their lengths and joints under wind',()=>{
  const normal=new Vector3(),axis=new Vector3(),tip=new Vector3(),delta=new Vector3();
  for(const tree of [new TreeSimulation(seed),plantTree({...seed,surface:hill()})]){
    const wind=windSequence(tree);
    const prev=tree.nodes.map(n=>n.end.clone()),speed=prev.map(()=>new Vector3());
    let loaded=0,worst=0;
    for(let k=-138;k<100;k++){
      if(k<0)tree.step();else wind.advance(1/60);
      for(const n of tree.nodes){
        if(!n.order||n.end.y>2.6)continue;
        const p=n.parent.end;
        const gap=clearance(tree.surface,n.end.x,n.end.y,n.end.z,n.r1*n.thickness,normal);
        assert.ok(gap>=-1e-6,'Span '+n.id+' crossed ground by '+(-gap));
        if(n.loadDepth>0){
          loaded++;
          assert.ok(Math.abs(n.frame.length()-1)<1e-9);
          assert.ok(Math.abs(n.vector.length()-n.length)<1e-9);
          axis.copy(n.dir).applyQuaternion(n.frame).multiplyScalar(n.length);
          assert.ok(axis.distanceTo(n.vector)<1e-9);
          assert.ok(tip.copy(p).add(axis).distanceTo(n.end)<1e-9);
        }
        delta.subVectors(n.end,prev[n.id]);
        if(k>=0&&gap<.25)worst=Math.max(worst,speed[n.id].distanceTo(delta));
        prev[n.id].copy(n.end);speed[n.id].copy(delta);
      }
    }
    assert.ok(loaded>0);
    assert.ok(worst<(tree.surface?.12:.05),'Contact jump '+worst);
    const camera=new PerspectiveCamera(39,16/9,.022,350);
    groundRail(camera,0,tree,{});
    const {x,y,z}=camera.position;
    const height=y-(tree.surface?.heightAt(x,z)??0);
    assert.ok(height>0&&height<.7,'Camera clearance above the local terrain '+height);
  }
});

test('A compressed blade rolls away from its petiole, with the apex free to curl',()=>{
  const heel=new Vector3(.2,.021,0),p=new Vector3(.29,-.077,.02);
  const length=p.distanceTo(heel);
  supportBlade(null,heel,p);
  assert.ok(p.y>.003&&p.x>.32&&Math.abs(p.distanceTo(heel)-length)<.0005);
  assert.ok(supportBlade(null,heel,heel.clone()).equals(heel));
  const grid=hill();
  for(let i=-100;i<100;i++){
    p.set(1+i/1000,.02,.02);
    supportBlade(grid,new Vector3(.83,.23,0),p);
    assert.ok(p.y>=grid.heightAt(p.x,p.z)+.00099);
  }
  const below=new Vector3(-3,-.28,0);
  assert.ok(supportBlade(grid,heel,below.clone()).equals(below));
});

test('The tour uses the articulated instance on every species and holds it in frame',()=>{
  const camera=new PerspectiveCamera(39,16/9,.022,350);
  for(const species of ['willow','maple','birch','oak']){
    const tree=new TreeSimulation({...seed,species}),g=placeLeaves(tree);
    const view={leafGeometry:g,focus:g.userData.focus};
    const pick=specimen(tree,view);
    assert.equal(g.attributes.segment.getX(pick.index)-1,pick.segment.id);
    assert.equal(g.instanceCount,tree.leaves);
    if(species==='maple')assert.equal(pick.index,13808);
    const before=g.attributes.hinge.array.slice();
    for(const aspect of [16/9,9/16]){
      camera.aspect=aspect;
      for(let k=0;k<=300;k++){
        const t=k/10;
        const pose=leafRail(camera,t,tree,view);
        assert.ok(Number.isFinite(pose.focus)&&pose.focus>.1);
        assert.ok(pose.target.clone().project(camera).lengthSq()<1);
        if(t>=1.8&&t<10){
          assert.equal(pose.anatomy.index,pick.index);
          assert.ok(pose.anatomy.progress>=0&&pose.anatomy.progress<=1);
        }else assert.equal(pose.anatomy,null);
      }
    }
    assert.deepEqual(g.attributes.hinge.array,before);
    g.dispose();
  }
});

test('A structured clone retains the local triangles under a translated tree',()=>{
  const shape=hill(),tree=plantTree({...seed,surface:shape,x:1.25,z:2.5});
  const g=placeLeaves(tree);
  const frame=structuredClone(snapshot(tree,g));
  const local=Object.assign(Object.create(Terrain.prototype),frame.ground);
  for(const p of [[0,0],[2.8,1.02],[2.91,.98],[-.75,-1.23]]){
    assert.ok(Math.abs(local.heightAt(...p)-tree.surface.heightAt(...p))<1e-6);
  }
  frame.foliage=0;
  assert.equal(auditSnapshot(frame).metrics.hits,0);
  g.dispose();
});
