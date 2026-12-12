import * as T from '../../lib/three.core.min.js';
import {LeafContacts} from './leaf-contact.js';
import {rng,clamp} from '../../lib/tree.js';

const V=(...args)=>new T.Vector3(...args);
const fixed=V(0,1,0);
export function placeLeaves(sim,g=new T.InstancedBufferGeometry()){
  const s=sim.profile,random=rng(sim.seed+3361);
  const n=sim.nodes.reduce((sum,a)=>sum+a.leafCount,0);
  for(const name of ['baseOffset','across','forward','tint','segment','tile']){
    const width=name==='segment'?1:name==='tile'?2:3;
    g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(n*width),width));
  }
  const attr=g.attributes, variants=s.color.map(c=>new T.Color(c));
  let next=0;
  const frames=[],centers=[],grid=new Map();
  const candidate=V(),test=V(),sunward=V(12,-14,7).normalize();
  const key=p=>Math.floor(p.x*6)+Math.floor(p.y*6)*257+Math.floor(p.z*6)*66049;
  // Keep large blades off one another at rest. Test alternate azimuths in
  // a local spatial hash before settling on a petiole direction.
  function clearance(q) {
    const id=key(q);
    let closest=.2;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
      const bucket=grid.get(id+dx+dy*257+dz*66049);
      if(!bucket)continue;
      for(const i of bucket)closest=Math.min(closest,centers[i].distanceToSquared(q));
    }
    return closest;
  }
  const pos=V(),side=V(),out=V();
  for(const a of sim.nodes){
    const hue=random()*.43+.4*a.rest.y/s.height+.1*a.rest.x/s.spread;
    for(let j=0;j<a.leafCount;j++){
      const t=(j+random())/a.leafCount;
      const yaw=j*2.399963+a.phase+.25*(random()-.5);
      let L=s.leaf*(.53+random()*.82);
      pos.copy(a.dir).multiplyScalar(-t*a.fullLength);
      out.set(Math.cos(yaw), sim.species==='willow'?-1.9+random():random()*1.9-.79, Math.sin(yaw)).addScaledVector(a.dir,.57).normalize();
      // Keep petioles outside the twig. Avoid leaves running axially into wood.
      out.addScaledVector(a.dir,-.77*out.dot(a.dir)).normalize();
      let best=-1;
      for(let k=0;k<4;k++){
        test.copy(out).applyAxisAngle(a.dir,k*1.84);
        const distance=clearance(candidate.copy(a.rest).add(pos).addScaledVector(test,L*.6));
        if(distance>best){best=distance;side.copy(test);}
        if(distance>.0028)break;
      }
      if(best<.0015)L*=.81;
      out.copy(side);
      pos.addScaledVector(out,(a.r0*t+a.r1*(1-t))*.78);
      side.crossVectors(out,fixed).normalize().applyAxisAngle(out,(random()-.5)*1.94);
      side.multiplyScalar(s.aspect*L*(.78+.33*random()));
      out.multiplyScalar(L);
      const col=variants[clamp(Math.floor((hue+.50*random()-.18)*variants.length),0,variants.length-1)];
      const shade=(.53+.63*random())*clamp(.33+.72*a.rest.y/s.height,.3,1);
      const point=a.rest.clone().add(pos).addScaledVector(out,.61);
      const normal=V().crossVectors(side,out).normalize();
      const id=key(point);
      if(!grid.has(id))grid.set(id,[]);
      grid.get(id).push(next);
      centers.push(point);
      if(normal.dot(sunward)<0)normal.negate();
      const score=point.z+.5*point.x+.18*point.y+normal.dot(sunward)*.6+L*4;
      if(a.order===4&&a.r1<.002&&t<.35&&normal.dot(sunward)>.72&&normal.y<-.36&&L>s.leaf){
        frames.push({segment:a,base:pos.clone(),out:out.clone(),across:side.clone(),normal,score,point,index:next});
      }
      attr.tile.setXY(next,Math.floor(random()*2),Math.floor(random()*2));
      attr.segment.setX(next,a.id+1);
      attr.tint.setXYZ(next,col.r*shade,col.g*shade,col.b*shade);
      attr.baseOffset.setXYZ(next,pos.x,pos.y,pos.z);
      attr.forward.setXYZ(next,out.x,out.y,out.z);
      attr.across.setXYZ(next,side.x,side.y,side.z);
      next++;
    }
  }
  g.instanceCount=next;
  const contact=new LeafContacts(Object.fromEntries(['baseOffset','across','forward','segment'].map(k=>[k,attr[k].array])));
  g.setAttribute('hinge',new T.InstancedBufferAttribute(contact.flex,2).setUsage(T.DynamicDrawUsage));
  g.userData.contact=contact;
  let quality=-Infinity;
  for(const f of frames.sort((a,b)=>b.score-a.score).slice(0,100)){
    let q=f.score;
    for(let k=0;k<centers.length;k++){
      if(k===f.index)continue;
      const delta=test.subVectors(centers[k],f.point);
      const u=delta.dot(f.normal);
      if(u<-.088||u>.7)continue;
      const r2=delta.lengthSq()-u*u;
      if(r2<.029)q-=Math.max(0,1-r2/.029)*(u<0?.82:3.9);
      if(q<quality)break;
    }
    if(q>quality){quality=q;g.userData.focus=f;}
  }
  return g;
}
