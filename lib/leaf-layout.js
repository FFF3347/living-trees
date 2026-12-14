import * as T from './three.core.min.js';
import {LeafContacts,diskContact} from './leaf-contact.js';
import {leafHabit,insertionFrames,attachment,shelterField} from './orientation.js';
import {woodCells,shaftGap} from './petioles.js';
import {rng,clamp} from './tree.js';

const V=(...args)=>new T.Vector3(...args);
const fixed=V(0,1,0);
export function placeLeaves(sim,g=new T.InstancedBufferGeometry()){
  const s=sim.profile,random=rng(sim.seed+3361);
  const habit=leafHabit[sim.species],framesAt=insertionFrames(sim);
  const n=sim.nodes.reduce((sum,a)=>sum+a.leafCount,0);
  for(const name of ['baseOffset','across','forward','tint','segment','tile','stalk','petiole']){
    const width=name==='segment'||name==='stalk'?1:name==='tile'?2:3;
    g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(n*width),width));
  }
  const attr=g.attributes, variants=s.color.map(c=>new T.Color(c));
  let next=0;
  const frames=[],centers=[],grid=new Map();
  const maple=sim.species==='maple';
  const test=V(),sunward=V(12,-14,7).normalize();
  const wood=woodCells(sim.nodes,true);
  const index=[],probe={p:V(),n:V(),root:V(),r:0},contactInfo={};
  const ray=V(),span=V();
  function pierced(receiver,other) {
    ray.subVectors(other.root,receiver.p);
    const a=ray.dot(receiver.n);
    span.subVectors(other.p,other.root);
    const b=span.dot(receiver.n);
    if(Math.abs(b)<1e-6)return false;
    const t=-a/b;
    if(t<0||t>.72)return false;
    return ray.addScaledVector(span,t).lengthSq()<receiver.r*receiver.r;
  }
  const key=p=>Math.floor(p.x*6)+Math.floor(p.y*6)*257+Math.floor(p.z*6)*66049;
  const neighbours=[];
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)neighbours.push(x+257*y+66049*z);
  function crowd(q,cost,best) {
    const id=key(q.p);
    for(const offset of neighbours){
      const bucket=grid.get(id+offset);
      if(!bucket)continue;
      for(const i of bucket){
        const prev=index[i], r=q.r+prev.r;
        const d=prev.p.distanceToSquared(q.p);
        if(d>(r+.06)*(r+.06))continue;
        if(pierced(q,prev)||pierced(prev,q))cost+=2.1;
        if(cost>best)return cost;
        if(d>r*r)continue;
        const gap=1-d/(r*r);
        cost+=gap*gap*.3;
        if(diskContact(q,prev,contactInfo))cost+=2+contactInfo.depth*48;
        if(cost>best)return cost;
      }
    }
    return cost;
  }
  const trunkPoint=V(),radial=V(),unit=V(),lateral=V(),anchor=V(),root=V(),shaft=V();
  const pos=V(),side=V(),out=V(),stem=V(),light=V(),candidateStalk=V(),desired=V();
  for(const a of sim.nodes){
    const hue=random()*.43+.4*a.rest.y/s.height+.1*a.rest.x/s.spread;
    for(let j=0;j<a.leafCount;j++){
      random();
      const u=attachment(habit,framesAt[a.id],a,j,radial);
      const junction=a.parent?.branch!==a.branch;
      const heel=Math.min(.58,(junction?1.24*(a.parent?.r1||a.r0):.74*a.r0)/a.fullLength);
      const toe=Math.min(.16,.74*a.r1/a.fullLength);
      const t=toe+(1-heel-toe)*(1-u);
      const yaw=.22*(random()-.5);
      const full=s.leaf*(.53+random()*.82);
      // Smaller terminal spurs carry smaller blades. Retain petiole length
      // to avoid pulling the lamina back into a crowded junction.
      const size=.78+.22*clamp((a.r0-.0025)/.013,0,1);
      const L=full*size;
      const slope=(sim.species==='willow'?-.62:.105)+(random()-.5)*.20;
      const roll=(random()-.5)*.46;
      const width=s.aspect*L*(.78+.33*random());
      trunkPoint.copy(a.rest).addScaledVector(a.dir,-t*a.fullLength);
      const support=wood(trunkPoint);
      light.set(-.19+.14*a.rest.x/s.spread,1,.11+.12*a.rest.z/s.spread).normalize();
      desired.copy(radial).addScaledVector(a.dir,habit.lead).normalize();
      const initial=Math.atan2(desired.z,desired.x);
      const attachR=(a.r0*t+a.r1*(1-t))*.95;
      root.copy(trunkPoint).addScaledVector(radial,attachR);
      let best=Infinity,extension=0;
      // Test candidate petioles around the actual span. The first clear
      // candidate wins. In crowded forks keep the smallest overlap cost.
      for(let k=0;k<13;k++){
        const sweep=k===0?0:(k%2?1:-1)*(.16+.079*k);
        const phase=initial+yaw+sweep;
        const slopeY=slope+habit.pitch*desired.y+.13*Math.sin(k*2.61+a.phase);
        unit.set(Math.cos(phase),slopeY,Math.sin(phase)).normalize();
        lateral.crossVectors(unit,light).normalize().applyAxisAngle(unit,roll+.12*Math.sin(k));
        probe.n.crossVectors(lateral,unit).normalize().addScaledVector(unit,.118+habit.droop).normalize();
        const ext=.14+.235*(.5+.5*Math.sin(3.73*k+2.71*j+a.phase));
        candidateStalk.copy(radial).multiplyScalar(.84).addScaledVector(a.dir,habit.lead)
          .addScaledVector(unit,1.15).addScaledVector(light,.13).normalize();
        if(candidateStalk.dot(radial)<.24)candidateStalk.addScaledVector(radial,.62).normalize();
        shaft.copy(candidateStalk).multiplyScalar((ext+.24)*full);
        probe.root.copy(root);
        let cost=0;
        for(const other of support){
          const gap=shaftGap(root,shaft,other,width*.0091,other.id===a.id?.15:0);
          if(gap<0)cost+=60-gap*260;
          if(cost>best)break;
        }
        if(cost>best)continue;
        probe.p.copy(root).add(shaft).addScaledVector(unit,.37*L).addScaledVector(probe.n,-(.057+.37*habit.droop)*L);
        probe.r=.415*Math.min(width,L);
        cost=crowd(probe,cost,best);
        if(cost<best){
          best=cost;
          extension=ext;
          pos.copy(root).sub(a.rest);
          out.copy(unit);side.copy(lateral);stem.copy(shaft);
        }
        if(best<.008)break;
      }
      side.multiplyScalar(width);
      out.multiplyScalar(L);
      attr.stalk.setX(next,extension);
      attr.petiole.setXYZ(next,stem.x,stem.y,stem.z);
      const col=variants[clamp(Math.floor((hue+.50*random()-.18)*variants.length),0,variants.length-1)];
      const shade=(.53+.63*random())*clamp(.33+.72*a.rest.y/s.height,.3,1);
      const point=a.rest.clone().add(pos).add(stem).addScaledVector(out,.37);
      const normal=V().crossVectors(side,out).normalize();
      const id=key(point);
      if(!grid.has(id))grid.set(id,[]);
      grid.get(id).push(next);
      centers.push(point);
      index.push({root:root.clone(),p:point.clone().addScaledVector(normal,-(.057+.37*habit.droop)*L),n:normal.clone().addScaledVector(out,(.118+habit.droop)/L).normalize(),r:.415*Math.min(width,L)});
      if(normal.dot(sunward)<0)normal.negate();
      // Retain the studio's original maple. On pendant and denser crowns
      // prefer a bright peripheral blade with sky on the other side.
      const score=maple?point.z+.5*point.x+.18*point.y+normal.dot(sunward)*.6+L*4:
        .66*point.y+.83*Math.hypot(point.x,point.z)+2.6*col.g*shade-normal.y+L*5;
      const eligible=maple?t<.35&&normal.dot(sunward)>.72&&normal.y<-.36&&L>s.leaf:
        t<.47&&normal.y<-.5&&L>s.leaf*.95;
      if(a.order===4&&a.r1<.002&&eligible){
        frames.push({segment:a,base:pos.clone().add(stem),out:out.clone(),across:side.clone(),extension:-.24,normal,score,point,index:next});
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
  g.setAttribute('shelter',new T.InstancedBufferAttribute(shelterField(centers),4));
  const contact=new LeafContacts(Object.fromEntries(['baseOffset','across','forward','segment','stalk','petiole','shelter'].map(k=>[k,attr[k].array])));
  g.setAttribute('windTwist',new T.InstancedBufferAttribute(contact.twist,1).setUsage(T.DynamicDrawUsage));
  g.setAttribute('hinge',new T.InstancedBufferAttribute(contact.flex,2).setUsage(T.DynamicDrawUsage));
  g.userData.contact=contact;
  let quality=-Infinity;
  for(const f of frames.sort((a,b)=>b.score-a.score).slice(0,100)){
    let q=f.score;
    for(let k=0;k<centers.length;k++){
      if(k===f.index)continue;
      const delta=test.subVectors(centers[k],f.point);
      const u=delta.dot(f.normal);
      if(u<(maple?-.088:-1.25)||u>(maple?.7:1.25))continue;
      const r2=delta.lengthSq()-u*u;
      const width=maple?.029:(.78*s.leaf+.26*Math.abs(u))**2;
      if(r2<width)q-=(1-r2/width)*(u<0?(maple?.82:.75):3.9);
      if(q<quality)break;
    }
    if(q>quality){quality=q;g.userData.focus=f;}
  }
  return g;
}
