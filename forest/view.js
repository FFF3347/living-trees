import * as T from 'three';
import {groundUniforms} from './ground-gpu.js';
import {rootMesh} from './roots.js';
import {prototypes,buffers,V} from './geometry.js';
import {sprays,bark,shadowField,contactField} from './materials.js';
import {material} from './shaders.js';
import {groundCover} from './floor.js';
import {specimen} from './specimen.js';

export function terrainGeometry(tile){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(tile.positions,3));
  g.setIndex(new T.BufferAttribute(tile.indices,1));
  g.computeVertexNormals();
  return g;
}

// Compact the visible members of a spatial cell into shared geometry buffers.
// Attribute ranges are contiguous, so the upload excludes unused capacity.
class Batch {
  constructor(group,g,m,capacity){
    this.mesh=new T.Mesh(g,m);
    this.mesh.frustumCulled=false;
    this.mesh.name='Forest batch';
    group.add(this.mesh);
    this.attrs=['origin','form','life','wind'].map(name=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
      g.setAttribute(name,a);
      return a.setUsage(T.DynamicDrawUsage);
    });
    this.count=0;
  }
  add(t,m,d){
    const i=this.count++,[a,b,c,e]=this.attrs;
    a.setXYZW(i,t.x,t.y,t.z,t.height);
    b.setXYZW(i,t.width,t.radius,Math.cos(t.rotation),Math.sin(t.rotation));
    c.setXYZW(i,t.kind,t.variation,t.phase,d);
    e.setXYZW(i,m.x,m.z,m.pulse,m.flex);
  }
  flush(){
    this.mesh.geometry.instanceCount=this.count;
    this.mesh.visible=this.count>0;
    if(this.count)for(const a of this.attrs){
      a.clearUpdateRanges();a.addUpdateRange(0,this.count*4);a.needsUpdate=true;
    }
    this.count=0;
  }
  dispose(){
    this.mesh.geometry.dispose();this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}

export class ForestView {
  constructor(forest,{sun=[.36,.29,-.9],mist=[.65,.723,.74],haze=.008,understory,specimenId}={}){
    this.forest=forest;
    this.group=new T.Group();this.group.name='Living Forest';
    this.field=shadowField();
    this.shadowMap=this.field.map;
    this.contact=contactField();
    this.contactMap=this.contact.map;this.contactBounds=this.contact.bounds;
    const uniforms=this.uniforms={...groundUniforms(forest.surface),clock:{value:0},sun:{value:V(...sun).normalize()},mist:{value:V(...mist)},
      haze:{value:haze},grain:{value:bark()},atlas:{value:sprays()}};
    this.batches={};
    for(const [part,g] of Object.entries(prototypes())){
      this.batches[part]=new Batch(this.group,g,material(uniforms,part),forest.trees.length);
    }
    this.roots=new Map();
    this.rootMaterials=[0,1,2,3].map(kind=>material({...uniforms,kind:{value:kind}},'roots'));
    if(specimenId!=null){
      this.specimenId=specimenId;
      this.detail=specimen(forest,forest.trees[specimenId],uniforms);
      this.group.add(this.detail.group);
    }
    if(understory){
      this.cover=groundCover(forest,uniforms,this.shadowMap,understory);
      this.group.add(this.cover.cover);
    }
    this.frustum=new T.Frustum();
    this.vp=new T.Matrix4();
    this.visible=[];
    this.stats={visible:0,near:0,cells:0};
    this.motion={};this.sphere=new T.Sphere();
    this.refresh();
  }
  refresh(){
    const {forest}=this;
    this.version=forest.version;
    this.clearRoots();
    this.field.update(forest,this.uniforms.sun.value);
    this.cells=[];
    const size=new T.Vector3();
    for(const members of forest.cells.values()){
      const bounds=new T.Box3();
      for(const t of members){
        if(!t.height)continue;
        const r=Math.max(t.width*2,t.height*.55);
        bounds.expandByPoint(size.set(t.x-r,t.y-t.radius*3,t.z-r));
        bounds.expandByPoint(size.set(t.x+r,t.y+t.height*1.45,t.z+r));
      }
      if(!bounds.isEmpty())this.cells.push({members,bounds,center:bounds.getCenter(V()),distance:0});
    }
    this.detail?.resize();
  }
  addRoot(t){
    if(this.roots.has(t.id))return;
    const m=rootMesh(this.forest.surface,t);
    const g=buffers({position:[m.positions,3],uv:[m.uv,2],ao:[m.shade,1]},m.indices);
    g.computeVertexNormals();
    const root=new T.Mesh(g,this.rootMaterials[t.kind]);
    root.userData.contact=m.contact;
    root.position.set(t.x,t.y,t.z);root.name='Collar '+t.id;
    this.roots.set(t.id,root);this.group.add(root);
  }
  clearRoots(position){
    for(const [id,m] of this.roots){
      if(position&&m.position.distanceToSquared(position)<45*45)continue;
      m.geometry.dispose();m.removeFromParent();this.roots.delete(id);
    }
  }
  update(camera,seconds=this.forest.time){
    if(this.disposed)throw new Error('Disposed view');
    const {forest,batches:b,frustum,sphere,visible,stats}=this;
    if(this.version!==forest.version)this.refresh();
    forest.seek(seconds);
    camera.updateWorldMatrix(true,false);
    const eye=V().setFromMatrixPosition(camera.matrixWorld);
    frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    this.uniforms.clock.value=seconds;
    this.clearRoots(eye);
    visible.length=stats.cells=stats.near=0;
    // Front-to-back opaque submission limits overdraw on the alpha-tested crowns.
    const ordered=[];
    for(const cell of this.cells){
      if(!frustum.intersectsBox(cell.bounds))continue;
      cell.distance=eye.distanceToSquared(cell.center);
      ordered.push(cell);
    }
    ordered.sort((a,b)=>a.distance-b.distance);
    this.cover?.update(eye);
    for(const {members} of ordered){
      stats.cells++;
      for(const t of members){
        if(t.height<.001)continue;
        sphere.center.set(t.x,t.y+t.height*.57,t.z);
        sphere.radius=Math.max(t.height*.86,t.width*1.83);
        if(!frustum.intersectsSphere(sphere))continue;
        const d=eye.distanceTo(sphere.center);
        const detail=Math.max(0,Math.min(1,(34-d)*.08));
        const m=forest.motion(t,detail,this.motion);
        visible.push(t);
        if(d<101)b.stem.add(t,m,d);
        if(d>74)b.pole.add(t,m,d);
        if(d<152)b.infill.add(t,m,d);
        b.crown.add(t,m,d);
        if(d<97)b.limbs.add(t,m,d);
        if(d<44)b.fronds.add(t,m,d);
        if(d<37)b.twigs.add(t,m,d);
        if(detail>0)stats.near++;
        if((eye.x-t.x)**2+(eye.y-t.y)**2+(eye.z-t.z)**2<36**2)this.addRoot(t);
      }
    }
    this.contact.update(eye,this.roots,forest);
    stats.visible=visible.length;
    for(const batch of Object.values(b))batch.flush();
    this.detail?.update(eye);
    return stats;
  }
  // Conservative ellipsoids and tapered stem proxies permit a stable pick
  // across alpha holes in the sprays. maxDistance can clip to the terrain.
  pick(ray,maxDistance=Infinity){
    let hit=null;
    const caster=new T.Raycaster(ray.origin,ray.direction,0,maxDistance);
    for(const [id,m] of this.roots){
      const exact=caster.intersectObject(m,false)[0];
      if(exact&&exact.distance<maxDistance){
        maxDistance=exact.distance;
        hit={tree:this.forest.trees[id],distance:maxDistance,point:exact.point};
      }
    }
    if(this.detail?.group.visible){
      const exact=caster.intersectObject(this.detail.group,true)[0];
      if(exact&&exact.distance<maxDistance){
        maxDistance=exact.distance;
        hit={tree:this.forest.trees[this.specimenId],distance:maxDistance,point:exact.point};
      }
    }
    const scaled=new T.Ray(),v=V(),unit=new T.Sphere(V(),1);
    for(const t of this.visible){
      const motion=this.forest.motion(t,0,this.motion);
      const start=V(t.x,t.y,t.z),end=V(t.x,t.y+t.height*.52,t.z);
      const closest=V();
      const gap=ray.distanceSqToSegment(start,end,v,closest);
      const radius=t.radius*(1.12-.72*(closest.y-t.y)/t.height);
      if(gap<radius*radius){
        const d=Math.max(0,ray.origin.distanceTo(v)-Math.sqrt(radius*radius-gap));
        if(d<maxDistance){maxDistance=d;hit={tree:t,point:ray.at(d,V()),distance:d}}
      }
      {
        const w=t.width*1.15;
        const scale=V(w,t.height*.415,w);
        scaled.origin.set(t.x+motion.x*.55,t.y+t.height*.704,t.z+motion.z*.55);
        scaled.origin.subVectors(ray.origin,scaled.origin).divide(scale);
        scaled.direction.copy(ray.direction).divide(scale);
        const k=scaled.direction.length();
        scaled.direction.normalize();
        if(!scaled.intersectSphere(unit,v))continue;
        const d=scaled.origin.distanceTo(v)/k;
        if(d<maxDistance){maxDistance=d;hit={tree:t,point:ray.at(d,V()),distance:d}}
      }
    }
    return hit;
  }
  landmarks(){return this.detail?.landmarks()}
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.group.removeFromParent();this.clearRoots();
    for(const m of this.rootMaterials)m.dispose();
    for(const batch of Object.values(this.batches))batch.dispose();
    this.detail?.dispose();this.cover?.dispose();
    this.shadowMap.dispose();this.contactMap.dispose();
    this.uniforms.elevations.value.dispose();this.uniforms.grain.value.dispose();this.uniforms.atlas.value.dispose();
    this.visible.length=0;this.cells.length=0;
    this.group.clear();
  }
}
